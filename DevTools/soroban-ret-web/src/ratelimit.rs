//! A per-client limit on the endpoints that decompile or compile.
//!
//! Each client gets a bucket of `per_minute` requests that refills evenly over a minute, so a
//! person who decompiles a contract now and then never meets it, while a script that drives the
//! decompiler in a loop is held to that rate. The cheap endpoints (health, versions, fixtures)
//! are not limited.
//!
//! The client is the TCP peer, unless that peer is one of the proxies in `trusted` (the portal's
//! own nginx, in the cluster's pod network): then it is the last entry of `X-Real-Ip`, the header
//! the ingress in front of it sets. A client can't choose its key by sending that header itself,
//! because a peer outside `trusted` is never asked for it. IPv6 clients are grouped by /64.
//!
//! A trusted peer that sends no `X-Real-Ip` at all is a caller inside the cluster, not a browser:
//! the portal's API, whose MCP tools call the decompiler for many users and keep each user's own
//! daily allowance. It is not limited here, or its users would share one bucket. Browser traffic
//! always comes through the ingress, which sets the header.
//!
//! The map of buckets is bounded: past `MAX_TRACKED` clients, buckets that have filled up again
//! are dropped, and if that frees nothing (a burst of that many new addresses), the
//! `EVICT_BATCH` clients seen least recently go. A client being held to the limit keeps calling,
//! so it is among the most recent and keeps its bucket: no number of new addresses resets it.
//! And no request scans a full map twice in a row.

use axum::extract::{ConnectInfo, Request, State};
use axum::http::{HeaderMap, HeaderValue, StatusCode};
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};
use std::collections::HashMap;
use std::net::{IpAddr, Ipv6Addr, SocketAddr};
use std::sync::{Arc, Mutex};
use std::time::Instant;

/// Above this many clients, buckets that have filled up again are dropped.
const MAX_TRACKED: usize = 10_000;

/// How far below `MAX_TRACKED` a full map is brought, so a scan happens at most once per this
/// many new clients.
const EVICT_BATCH: usize = MAX_TRACKED / 10;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Cidr {
    network: IpAddr,
    prefix: u8,
}

impl Cidr {
    fn parse(text: &str) -> Option<Self> {
        let text = text.trim();
        let (address, prefix) = match text.split_once('/') {
            Some((a, p)) => (a, Some(p.parse::<u8>().ok()?)),
            None => (text, None),
        };
        let network = normalize(address.parse::<IpAddr>().ok()?);
        let max = if network.is_ipv4() { 32 } else { 128 };
        let prefix = prefix.unwrap_or(max);
        (prefix <= max).then_some(Self { network, prefix })
    }

    fn contains(&self, ip: IpAddr) -> bool {
        match (self.network, normalize(ip)) {
            (IpAddr::V4(net), IpAddr::V4(ip)) => {
                let mask = if self.prefix == 0 { 0 } else { u32::MAX << (32 - self.prefix) };
                u32::from(net) & mask == u32::from(ip) & mask
            }
            (IpAddr::V6(net), IpAddr::V6(ip)) => {
                let mask = if self.prefix == 0 { 0 } else { u128::MAX << (128 - self.prefix) };
                u128::from(net) & mask == u128::from(ip) & mask
            }
            _ => false,
        }
    }
}

/// An IPv4 address written as IPv6 (::ffff:a.b.c.d) is the IPv4 address.
fn normalize(ip: IpAddr) -> IpAddr {
    match ip {
        IpAddr::V6(v6) => v6.to_ipv4_mapped().map_or(ip, IpAddr::V4),
        v4 => v4,
    }
}

/// The key a client is counted under: its address, or its /64 for IPv6.
fn key_of(ip: IpAddr) -> IpAddr {
    match normalize(ip) {
        IpAddr::V6(v6) => IpAddr::V6(Ipv6Addr::from(u128::from(v6) & (u128::MAX << 64))),
        v4 => v4,
    }
}

struct Bucket {
    tokens: f64,
    at: Instant,
}

pub struct RateLimiter {
    per_minute: u32,
    trusted: Vec<Cidr>,
    buckets: Mutex<HashMap<IpAddr, Bucket>>,
    /// How many times a full map was scanned; the tests check it stays amortized.
    #[cfg(test)]
    scans: std::sync::atomic::AtomicUsize,
}

impl RateLimiter {
    /// `per_minute` 0 turns the limit off. `trusted` is a comma-separated list of addresses or
    /// CIDR ranges; an entry that doesn't parse is skipped with a warning.
    pub fn new(per_minute: u32, trusted: &str) -> Self {
        let trusted = trusted
            .split(',')
            .filter(|entry| !entry.trim().is_empty())
            .filter_map(|entry| {
                let parsed = Cidr::parse(entry);
                if parsed.is_none() {
                    log::warn!("DEVTOOLS_TRUSTED_PROXIES: {:?} is not an address or a range; skipped", entry.trim());
                }
                parsed
            })
            .collect();
        Self {
            per_minute,
            trusted,
            buckets: Mutex::new(HashMap::new()),
            #[cfg(test)]
            scans: Default::default(),
        }
    }

    /// The client a request comes from, or `None` for a caller inside the cluster (a trusted
    /// peer that sends no `X-Real-Ip`), which is not limited here.
    pub fn client(&self, peer: IpAddr, headers: &HeaderMap) -> Option<IpAddr> {
        if !self.trusted.iter().any(|cidr| cidr.contains(peer)) {
            return Some(key_of(peer));
        }
        let header = headers.get("x-real-ip")?;
        Some(
            header
                .to_str()
                .ok()
                .and_then(|value| value.rsplit(',').next())
                .and_then(|last| last.trim().parse::<IpAddr>().ok())
                .map_or_else(|| key_of(peer), key_of),
        )
    }

    /// Takes one request for `client`, or answers how many seconds until there is room.
    pub fn take(&self, client: IpAddr, now: Instant) -> Result<(), u64> {
        if self.per_minute == 0 {
            return Ok(());
        }
        let capacity = f64::from(self.per_minute);
        let per_second = capacity / 60.0;
        let mut buckets = self.buckets.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        if buckets.len() >= MAX_TRACKED && !buckets.contains_key(&client) {
            #[cfg(test)]
            self.scans.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
            buckets.retain(|_, b| b.tokens + now.duration_since(b.at).as_secs_f64() * per_second < capacity);
            // Then, if that left the map near full, the clients seen longest ago go, down to a
            // batch below the cap, so the next new ones don't scan a full map again (a few
            // refilled buckets freed would otherwise buy only a few new clients before the next
            // scan). Never the whole map: that would hand every client, the ones being held to the
            // limit too, a fresh minute for the price of enough addresses.
            let keep = MAX_TRACKED - EVICT_BATCH;
            if buckets.len() > keep {
                let excess = buckets.len() - keep;
                evict_least_recent(&mut buckets, excess);
            }
        }
        let bucket = buckets.entry(client).or_insert(Bucket { tokens: capacity, at: now });
        bucket.tokens = (bucket.tokens + now.duration_since(bucket.at).as_secs_f64() * per_second).min(capacity);
        bucket.at = now;
        if bucket.tokens >= 1.0 {
            bucket.tokens -= 1.0;
            Ok(())
        } else {
            Err(((1.0 - bucket.tokens) / per_second).ceil().max(1.0) as u64)
        }
    }
}

/// Drops the `count` buckets whose clients were seen least recently.
fn evict_least_recent(buckets: &mut HashMap<IpAddr, Bucket>, count: usize) {
    let count = count.min(buckets.len());
    if count == 0 {
        return;
    }
    let mut seen: Vec<(Instant, IpAddr)> = buckets.iter().map(|(client, bucket)| (bucket.at, *client)).collect();
    seen.select_nth_unstable_by_key(count - 1, |(at, _)| *at);
    for (_, client) in &seen[..count] {
        buckets.remove(client);
    }
}

/// The middleware on the heavy routes.
pub async fn limit(
    State(limiter): State<Arc<RateLimiter>>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    request: Request,
    next: Next,
) -> Response {
    let Some(client) = limiter.client(peer.ip(), request.headers()) else {
        return next.run(request).await;
    };
    match limiter.take(client, Instant::now()) {
        Ok(()) => next.run(request).await,
        Err(wait) => too_many(wait),
    }
}

fn too_many(wait: u64) -> Response {
    let body = serde_json::json!({
        "error": format!(
            "Too many requests to the decompiler from your address. Please wait {wait} seconds and try again."
        ),
        "kind": "rate_limited",
    });
    let mut response = (StatusCode::TOO_MANY_REQUESTS, axum::Json(body)).into_response();
    if let Ok(value) = HeaderValue::from_str(&wait.to_string()) {
        response.headers_mut().insert("retry-after", value);
    }
    response
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    fn ip(text: &str) -> IpAddr {
        text.parse().unwrap()
    }

    fn headers(real_ip: &str) -> HeaderMap {
        let mut headers = HeaderMap::new();
        headers.insert("x-real-ip", HeaderValue::from_str(real_ip).unwrap());
        headers
    }

    #[test]
    fn a_client_gets_its_minute_and_then_waits() {
        let limiter = RateLimiter::new(3, "");
        let start = Instant::now();
        for _ in 0..3 {
            assert_eq!(limiter.take(ip("203.0.113.7"), start), Ok(()));
        }
        assert_eq!(limiter.take(ip("203.0.113.7"), start), Err(20));
        // Another client is counted on its own.
        assert_eq!(limiter.take(ip("203.0.113.8"), start), Ok(()));
        // The bucket refills evenly: one request every 20 s at 3 a minute.
        assert_eq!(limiter.take(ip("203.0.113.7"), start + Duration::from_secs(21)), Ok(()));
        assert!(limiter.take(ip("203.0.113.7"), start + Duration::from_secs(22)).is_err());
    }

    #[test]
    fn zero_turns_the_limit_off() {
        let limiter = RateLimiter::new(0, "");
        let now = Instant::now();
        for _ in 0..1000 {
            assert_eq!(limiter.take(ip("203.0.113.7"), now), Ok(()));
        }
    }

    #[test]
    fn the_header_counts_only_from_a_trusted_proxy() {
        let limiter = RateLimiter::new(10, "10.42.0.0/16, not-a-range");
        // From the portal's nginx in the pod network: the address the ingress set, last entry.
        assert_eq!(limiter.client(ip("10.42.0.17"), &headers("198.51.100.4")), Some(ip("198.51.100.4")));
        assert_eq!(limiter.client(ip("10.42.0.17"), &headers("192.0.2.1, 198.51.100.4")), Some(ip("198.51.100.4")));
        // A broken header: the proxy itself.
        assert_eq!(limiter.client(ip("10.42.0.17"), &headers("nonsense")), Some(ip("10.42.0.17")));
        // From anywhere else the header is ignored, so a client can't pick its own key.
        assert_eq!(limiter.client(ip("203.0.113.7"), &headers("198.51.100.4")), Some(ip("203.0.113.7")));
        assert_eq!(limiter.client(ip("203.0.113.7"), &HeaderMap::new()), Some(ip("203.0.113.7")));
        let untrusting = RateLimiter::new(10, "");
        assert_eq!(untrusting.client(ip("10.42.0.17"), &headers("198.51.100.4")), Some(ip("10.42.0.17")));
        assert_eq!(untrusting.client(ip("10.42.0.17"), &HeaderMap::new()), Some(ip("10.42.0.17")));
    }

    #[test]
    fn a_caller_inside_the_cluster_is_not_limited_here() {
        // The portal's API calls the decompiler directly, for many users at once, and keeps each
        // user's own allowance: no header, from the pod network.
        let limiter = RateLimiter::new(10, "10.42.0.0/16");
        assert_eq!(limiter.client(ip("10.42.0.31"), &HeaderMap::new()), None);
    }

    #[test]
    fn ipv6_clients_are_grouped_by_their_64() {
        let limiter = RateLimiter::new(10, "");
        assert_eq!(limiter.client(ip("2001:db8:1:2:aaaa::1"), &HeaderMap::new()), Some(ip("2001:db8:1:2::")));
        assert_eq!(limiter.client(ip("::ffff:203.0.113.7"), &HeaderMap::new()), Some(ip("203.0.113.7")));
    }

    #[test]
    fn full_buckets_are_dropped_when_too_many_clients_are_tracked() {
        let limiter = RateLimiter::new(2, "");
        let start = Instant::now();
        for n in 0..MAX_TRACKED as u32 {
            let _ = limiter.take(IpAddr::V4(std::net::Ipv4Addr::from(0x0A00_0000 + n)), start);
        }
        let later = start + Duration::from_secs(120);
        assert_eq!(limiter.take(ip("203.0.113.7"), later), Ok(()));
        assert!(limiter.buckets.lock().unwrap().len() < 10);
    }

    fn v4(n: u32) -> IpAddr {
        IpAddr::V4(std::net::Ipv4Addr::from(n))
    }

    #[test]
    fn a_burst_of_new_clients_drops_the_least_recent_ones_and_no_more() {
        let limiter = RateLimiter::new(2, "");
        let start = Instant::now();
        // Every bucket still partly spent, so none can be dropped as refilled; each client seen
        // a moment after the one before.
        for n in 0..MAX_TRACKED as u32 {
            let _ = limiter.take(v4(0x0A00_0000 + n), start + Duration::from_micros(u64::from(n)));
        }
        let now = start + Duration::from_millis(100);
        assert_eq!(limiter.take(ip("203.0.113.7"), now), Ok(()));
        let buckets = limiter.buckets.lock().unwrap();
        assert_eq!(buckets.len(), MAX_TRACKED - EVICT_BATCH + 1);
        // The oldest batch went, everyone seen after it stayed.
        assert!((0..EVICT_BATCH as u32).all(|n| !buckets.contains_key(&v4(0x0A00_0000 + n))));
        assert!((EVICT_BATCH as u32..MAX_TRACKED as u32).all(|n| buckets.contains_key(&v4(0x0A00_0000 + n))));
    }

    #[test]
    fn a_few_refilled_buckets_still_leave_room_for_a_batch() {
        let limiter = RateLimiter::new(2, "");
        let start = Instant::now();
        // Ten clients long refilled, the rest still spent.
        for n in 0..10u32 {
            let _ = limiter.take(v4(0x0B00_0000 + n), start);
        }
        let later = start + Duration::from_secs(120);
        for n in 0..(MAX_TRACKED - 10) as u32 {
            let _ = limiter.take(v4(0x0A00_0000 + n), later + Duration::from_micros(u64::from(n)));
        }
        let now = later + Duration::from_millis(100);
        assert_eq!(limiter.take(ip("203.0.113.7"), now), Ok(()));
        // Not just the ten: a whole batch of room, so the next new clients don't scan again.
        assert_eq!(limiter.buckets.lock().unwrap().len(), MAX_TRACKED - EVICT_BATCH + 1);
    }

    #[test]
    fn a_steady_stream_of_new_clients_scans_once_per_batch() {
        let limiter = RateLimiter::new(2, "");
        let start = Instant::now();
        let step = Duration::from_millis(3);
        // A full map, one client every 3 ms for 30 s: each bucket refills 30 s after its client
        // came, so from then on about one bucket has refilled for every new client that arrives.
        for n in 0..MAX_TRACKED as u32 {
            let _ = limiter.take(v4(0x0A00_0000 + n), start + step * n);
        }
        let stream = 3 * EVICT_BATCH as u32;
        for m in 0..stream {
            let _ = limiter.take(v4(0x0C00_0000 + m), start + step * (MAX_TRACKED as u32 + m));
            assert!(limiter.buckets.lock().unwrap().len() <= MAX_TRACKED);
        }
        // Dropping just the one refilled bucket each time would scan for every new client.
        let scans = limiter.scans.load(std::sync::atomic::Ordering::Relaxed);
        assert!(scans <= 4, "{scans} scans for {stream} new clients");
    }

    #[test]
    fn a_burst_of_new_clients_does_not_reset_one_being_limited() {
        let limiter = RateLimiter::new(2, "");
        let start = Instant::now();
        let busy = ip("203.0.113.7");
        assert_eq!(limiter.take(busy, start), Ok(()));
        assert_eq!(limiter.take(busy, start), Ok(()));
        assert!(limiter.take(busy, start).is_err());
        // Twice the map's size in new addresses, all inside the same few seconds, while the
        // limited client keeps trying: it never gets a fresh minute.
        for n in 0..(2 * MAX_TRACKED) as u32 {
            let at = start + Duration::from_micros(u64::from(n) * 100);
            let _ = limiter.take(v4(0x0A00_0000 + n), at);
            if n % 500 == 0 {
                assert!(limiter.take(busy, at).is_err(), "reset after {n} new clients");
            }
            assert!(limiter.buckets.lock().unwrap().len() <= MAX_TRACKED);
        }
    }

    #[test]
    fn the_refusal_says_how_long_to_wait() {
        let response = too_many(20);
        assert_eq!(response.status(), StatusCode::TOO_MANY_REQUESTS);
        assert_eq!(response.headers().get("retry-after").unwrap(), "20");
    }
}
