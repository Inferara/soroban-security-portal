// See ide-signin.html. The IDE's page (frontend/js/portal-sign-in.js there) asks, this page answers:
//   { type: 'who' }                      ->  { type: 'user', id }          id is null when signed out
//   { type: 'code', request, challenge } ->  { type: 'code', request, id, code }   code is null on failure
// It also sends { type: 'user', id } by itself when somebody signs in to or out of the portal in any
// window. The portal's token is used here only, to ask the portal's own API for a one-time code; it is
// never part of a message.
(function () {
  var env = window.env || {};
  var ideOrigin;
  try {
    ideOrigin = new URL(env.IDE_URL).origin;
  } catch (error) {
    return;
  }
  if (window.parent === window) return; // Opened by itself, it has nobody to answer.

  var userKey = 'oidc.user:' + env.API_URL + '/api/v1/connect:' + env.CLIENT_ID;
  var ASK_MS = 6000;

  // The portal's sign-in as the portal's page keeps it (main.tsx, userStore), or null.
  function signedIn() {
    try {
      var user = JSON.parse(window.localStorage.getItem(userKey));
      var id = user && user.profile && String(user.profile.id || '');
      if (!user || !user.access_token || !/^[0-9]+$/.test(id)) return null;
      if (user.expires_at && user.expires_at <= Date.now() / 1000) return null;
      return { id: id, token: user.access_token };
    } catch (error) {
      return null; // No storage here, or something else under that name.
    }
  }

  function tell(message) {
    window.parent.postMessage(message, ideOrigin);
  }

  var told; // The id the IDE heard last.
  function tellUser() {
    var user = signedIn();
    told = user ? user.id : null;
    tell({ type: 'user', id: told });
  }

  function askForCode(message) {
    var user = signedIn();
    var answer = { type: 'code', request: message.request, id: user ? user.id : null, code: null };
    if (!user) return tell(answer);
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, ASK_MS);
    fetch(env.API_URL + '/api/v1/connect/ide-code', {
      method: 'POST',
      cache: 'no-store',
      credentials: 'omit',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + user.token },
      body: JSON.stringify({ clientId: 'stellar-ide', codeChallenge: message.challenge, codeChallengeMethod: 'S256' }),
    })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (given) {
        if (given && typeof given.code === 'string') {
          answer.code = given.code;
          answer.id = String(given.loginId);
        }
      })
      .catch(function () { /* No code: the IDE shows its buttons. */ })
      .then(function () {
        clearTimeout(timer);
        tell(answer);
      });
  }

  window.addEventListener('message', function (event) {
    if (event.origin !== ideOrigin || event.source !== window.parent) return;
    var message = event.data;
    if (!message || typeof message !== 'object') return;
    if (message.type === 'who') tellUser();
    if (message.type === 'code' && typeof message.challenge === 'string') askForCode(message);
  });

  // Fires for a change made in another window or frame. A renewed token is the same person: nothing to
  // say. key is null when the whole storage was cleared.
  window.addEventListener('storage', function (event) {
    if (event.key !== userKey && event.key !== null) return;
    var user = signedIn();
    if (told !== undefined && (user ? user.id : null) !== told) tellUser();
  });
})();
