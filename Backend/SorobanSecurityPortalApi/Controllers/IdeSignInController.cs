using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SorobanSecurityPortalApi.Common;
using SorobanSecurityPortalApi.Data.Processors;
using SorobanSecurityPortalApi.Models.ViewModels;
using SorobanSecurityPortalApi.Services.ControllersServices;

namespace SorobanSecurityPortalApi.Controllers
{
    // Signs somebody who is signed in to the portal in to the IDE as well (setting IdeSignInEnabled).
    // The portal's own page UI/public/ide-signin.html asks for a one-time code, and the IDE's server
    // trades it for who that is. No portal token is made or handed over.
    [ApiController]
    [Route("api/v1/connect")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public class IdeSignInController : ControllerBase
    {
        private readonly IIdeSignInCodes _codes;
        private readonly ILoginProcessor _logins;
        private readonly IUserContextAccessor _user;
        private readonly IExtendedConfig _config;

        public IdeSignInController(IIdeSignInCodes codes, ILoginProcessor logins, IUserContextAccessor user, IExtendedConfig config)
        {
            _codes = codes;
            _logins = logins;
            _user = user;
            _config = config;
        }

        [Authorize]
        [HttpPost("ide-code")]
        public async Task<IActionResult> Code([FromBody] IdeCodeRequest request)
        {
            if (!_config.IdeSignInEnabled)
                return NotFound();
            if (request.ClientId != IdeSignInCodes.Audience)
                return BadRequest("Invalid clientId");
            if (request.CodeChallengeMethod != "S256" || !IdeSignInCodes.IsChallenge(request.CodeChallenge))
                return BadRequest("Invalid codeChallenge, S256 is the only supported method");

            // The token may be up to an hour old, so what counts is the login as it is now.
            var loginId = await _user.GetLoginIdOrNullAsync();
            var login = loginId == null ? null : await _logins.GetById(loginId.Value);
            if (login is not { IsEnabled: true })
                return Unauthorized();
            if (!_codes.MayIssue(login.LoginId))
                return StatusCode(StatusCodes.Status429TooManyRequests);

            var code = _codes.Issue(login.LoginId, IdeSignInCodes.Audience, request.CodeChallenge!);
            return code == null
                ? StatusCode(StatusCodes.Status503ServiceUnavailable)
                : Ok(new { code, loginId = login.LoginId });
        }

        [AllowAnonymous]
        [HttpPost("ide-identity")]
        public async Task<IActionResult> Identity([FromBody] IdeIdentityRequest request)
        {
            if (!_config.IdeSignInEnabled)
                return NotFound();
            if (!_codes.MayRedeem(Address()))
                return StatusCode(StatusCodes.Status429TooManyRequests);

            var loginId = _codes.Redeem(request.Code, request.ClientId, request.CodeVerifier);
            var login = loginId == null ? null : await _logins.GetById(loginId.Value);
            // One answer for every reason.
            if (login is not { IsEnabled: true })
                return Unauthorized(new { error = "invalid_code" });
            return Ok(new IdeIdentityViewModel
            {
                LoginId = login.LoginId,
                FullName = login.FullName,
                Role = login.Role.ToString(),
                IsEnabled = login.IsEnabled,
            });
        }

        // The last address in X-Forwarded-For is the one the ingress saw; the ones before it are
        // whatever the caller sent.
        private string Address()
        {
            var last = Request.Headers["X-Forwarded-For"].ToString().Split(',')[^1].Trim();
            return last.Length is > 0 and <= 45 ? last : HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        }
    }
}
