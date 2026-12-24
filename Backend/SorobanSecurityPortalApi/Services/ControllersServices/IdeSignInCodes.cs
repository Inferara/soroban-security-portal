using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.IdentityModel.Tokens;
using SorobanSecurityPortalApi.Authorization;

namespace SorobanSecurityPortalApi.Services.ControllersServices
{
    // One-time codes that tell the IDE's server who is signed in to the portal.
    //
    // A code is 256 random bits, is kept only as a hash, lives for a minute and can be tried once:
    // the first attempt takes it out, whether or not the rest of the request fits. It is tied to the
    // audience it was made for and to the caller's S256 challenge.
    //
    // Codes and counters live in memory, like ApiRateLimiter's: the API runs as a single replica, and
    // taking a code out is atomic. A restart loses the codes of the last minute, and the IDE then shows
    // its sign-in buttons. If the API is ever scaled out, back this class with Redis (GETDEL).
    public sealed class IdeSignInCodes : IIdeSignInCodes, IDisposable
    {
        public const string Audience = "stellar-ide";
        public static readonly TimeSpan Lifetime = TimeSpan.FromSeconds(60);
        public const int CodesPerLoginPerMinute = 20;
        // The IDE's server asks for everybody from one address, about four times an hour for each person.
        public const int ExchangesPerAddressPerMinute = 300;
        public const int MaxCodes = 20_000;

        private sealed record Entry(int LoginId, string Audience, string Challenge, DateTimeOffset Expires);

        private readonly ConcurrentDictionary<string, Entry> _codes = new();
        private readonly PartitionedRateLimiter<int> _perLogin = PerMinute<int>(CodesPerLoginPerMinute);
        private readonly PartitionedRateLimiter<string> _perAddress = PerMinute<string>(ExchangesPerAddressPerMinute);
        private readonly TimeProvider _time;

        public IdeSignInCodes() : this(TimeProvider.System) { }

        public IdeSignInCodes(TimeProvider time)
        {
            _time = time;
        }

        // An S256 challenge: 32 bytes in base64url, without padding.
        public static bool IsChallenge(string? value) =>
            value is { Length: 43 } && value.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_');

        public bool MayIssue(int loginId) => Acquire(_perLogin, loginId);

        public bool MayRedeem(string address) => Acquire(_perAddress, address);

        public string? Issue(int loginId, string audience, string challenge)
        {
            var now = _time.GetUtcNow();
            foreach (var (key, entry) in _codes)
                if (entry.Expires <= now)
                    _codes.TryRemove(key, out _);
            if (_codes.Count >= MaxCodes)
                return null;
            var code = Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(32));
            _codes[Hash(code)] = new Entry(loginId, audience, challenge, now + Lifetime);
            return code;
        }

        public int? Redeem(string? code, string? audience, string? verifier)
        {
            if (string.IsNullOrEmpty(code) || !_codes.TryRemove(Hash(code), out var entry))
                return null;
            if (entry.Expires <= _time.GetUtcNow() || entry.Audience != audience || string.IsNullOrEmpty(verifier))
                return null;
            var matches = CryptographicOperations.FixedTimeEquals(
                Encoding.ASCII.GetBytes(Pkce.GenerateCodeChallenge(verifier)), Encoding.ASCII.GetBytes(entry.Challenge));
            return matches ? entry.LoginId : null;
        }

        // What is kept, for the test that no code is.
        internal IEnumerable<string> StoredKeys => _codes.Keys;

        public void Dispose()
        {
            _perLogin.Dispose();
            _perAddress.Dispose();
        }

        private static string Hash(string code) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(code)));

        private static bool Acquire<T>(PartitionedRateLimiter<T> limiter, T who)
        {
            using var lease = limiter.AttemptAcquire(who);
            return lease.IsAcquired;
        }

        private static PartitionedRateLimiter<T> PerMinute<T>(int permits) where T : notnull =>
            PartitionedRateLimiter.Create<T, T>(who => RateLimitPartition.GetFixedWindowLimiter(who,
                _ => new FixedWindowRateLimiterOptions { PermitLimit = permits, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
    }

    public interface IIdeSignInCodes
    {
        bool MayIssue(int loginId);
        bool MayRedeem(string address);
        // Null when too many codes are waiting.
        string? Issue(int loginId, string audience, string challenge);
        // The login the code was made for, or null: unknown, used, expired, or not this caller's.
        int? Redeem(string? code, string? audience, string? verifier);
    }
}
