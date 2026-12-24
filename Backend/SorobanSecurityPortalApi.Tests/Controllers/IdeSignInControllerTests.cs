using System;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using FluentAssertions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;
using SorobanSecurityPortalApi.Authorization;
using SorobanSecurityPortalApi.Common;
using SorobanSecurityPortalApi.Controllers;
using SorobanSecurityPortalApi.Data.Processors;
using SorobanSecurityPortalApi.Models.DbModels;
using SorobanSecurityPortalApi.Models.ViewModels;
using SorobanSecurityPortalApi.Services.ControllersServices;
using Xunit;

namespace SorobanSecurityPortalApi.Tests.Controllers
{
    public class IdeSignInControllerTests
    {
        private sealed class FakeTime : TimeProvider
        {
            public DateTimeOffset Now = new(2026, 12, 24, 12, 0, 0, TimeSpan.Zero);
            public override DateTimeOffset GetUtcNow() => Now;
        }

        private readonly FakeTime _time = new();
        private readonly IdeSignInCodes _codes;
        private readonly Mock<ILoginProcessor> _logins = new();
        private readonly Mock<IUserContextAccessor> _user = new();
        private readonly Mock<IExtendedConfig> _config = new();
        private readonly LoginModel _login = new() { LoginId = 7, FullName = "Ada", Login = "ada@example.com", Email = "ada@example.com", IsEnabled = true, Role = RoleEnum.User };
        private readonly string _verifier = Pkce.GenerateCodeVerifier(64);

        public IdeSignInControllerTests()
        {
            _codes = new IdeSignInCodes(_time);
            _config.SetupGet(c => c.IdeSignInEnabled).Returns(true);
            _user.Setup(u => u.GetLoginIdOrNullAsync()).ReturnsAsync(7);
            _logins.Setup(l => l.GetById(7)).ReturnsAsync(() => _login);
        }

        private IdeSignInController Controller(string? forwardedFor = null)
        {
            var context = new DefaultHttpContext();
            if (forwardedFor != null) context.Request.Headers["X-Forwarded-For"] = forwardedFor;
            return new IdeSignInController(_codes, _logins.Object, _user.Object, _config.Object)
            {
                ControllerContext = new ControllerContext { HttpContext = context },
            };
        }

        private Task<IActionResult> AskForCode(string? challenge = null, string method = "S256", string client = IdeSignInCodes.Audience) =>
            Controller().Code(new IdeCodeRequest { ClientId = client, CodeChallenge = challenge ?? Pkce.GenerateCodeChallenge(_verifier), CodeChallengeMethod = method });

        private async Task<string> GetCode()
        {
            var value = (await AskForCode()).Should().BeOfType<OkObjectResult>().Subject.Value!;
            value.GetType().GetProperty("loginId")!.GetValue(value).Should().Be(7);
            return (string)value.GetType().GetProperty("code")!.GetValue(value)!;
        }

        private Task<IActionResult> Trade(string? code, string? verifier = null, string client = IdeSignInCodes.Audience, string? forwardedFor = null) =>
            Controller(forwardedFor).Identity(new IdeIdentityRequest { ClientId = client, Code = code, CodeVerifier = verifier ?? _verifier });

        private static void ShouldBeTheOneRefusal(IActionResult result) =>
            result.Should().BeOfType<UnauthorizedObjectResult>().Subject.Value.Should().BeEquivalentTo(new { error = "invalid_code" });

        [Fact]
        public async Task A_Code_Gives_The_Person_Once_And_No_Token_Or_Email()
        {
            var code = await GetCode();
            var identity = (await Trade(code)).Should().BeOfType<OkObjectResult>().Subject.Value.Should().BeOfType<IdeIdentityViewModel>().Subject;
            identity.Should().BeEquivalentTo(new { LoginId = 7, FullName = "Ada", Role = "User", IsEnabled = true });
            typeof(IdeIdentityViewModel).GetProperties().Select(p => p.Name).Should().BeEquivalentTo("LoginId", "FullName", "Role", "IsEnabled");
            ShouldBeTheOneRefusal(await Trade(code));
        }

        [Fact]
        public async Task A_Code_Is_256_Bits_And_Only_Its_Hash_Is_Kept()
        {
            var code = await GetCode();
            Microsoft.IdentityModel.Tokens.Base64UrlEncoder.DecodeBytes(code).Should().HaveCount(32);
            _codes.StoredKeys.Should().ContainSingle().Which.Should().NotContain(code).And.HaveLength(64);
            (await GetCode()).Should().NotBe(code);
        }

        [Fact]
        public async Task A_Failed_Attempt_Uses_The_Code_Up()
        {
            var code = await GetCode();
            ShouldBeTheOneRefusal(await Trade(code, Pkce.GenerateCodeVerifier(64)));
            ShouldBeTheOneRefusal(await Trade(code));

            code = await GetCode();
            ShouldBeTheOneRefusal(await Trade(code, client: "SorobanSecurityPortal"));
            ShouldBeTheOneRefusal(await Trade(code));
        }

        [Fact]
        public async Task Wrong_And_Expired_Codes_Get_The_Same_Answer_As_Used_Ones()
        {
            ShouldBeTheOneRefusal(await Trade(null));
            ShouldBeTheOneRefusal(await Trade("nonsense"));
            var code = await GetCode();
            _time.Now += IdeSignInCodes.Lifetime;
            ShouldBeTheOneRefusal(await Trade(code));
        }

        [Fact]
        public async Task Of_Many_Attempts_At_Once_Only_One_Gets_The_Person()
        {
            var code = await GetCode();
            var results = await Task.WhenAll(Enumerable.Range(0, 50).Select(_ => Task.Run(() => Trade(code))));
            results.OfType<OkObjectResult>().Should().ContainSingle();
        }

        [Fact]
        public async Task A_Disabled_Or_Deleted_Login_Gets_Nothing_At_Either_Step()
        {
            var early = await GetCode();
            _login.IsEnabled = false;
            (await AskForCode()).Should().BeOfType<UnauthorizedResult>();
            ShouldBeTheOneRefusal(await Trade(early));

            _login.IsEnabled = true;
            early = await GetCode();
            _logins.Setup(l => l.GetById(7)).ReturnsAsync((LoginModel?)null);
            (await AskForCode()).Should().BeOfType<UnauthorizedResult>();
            ShouldBeTheOneRefusal(await Trade(early));

            _user.Setup(u => u.GetLoginIdOrNullAsync()).ReturnsAsync((int?)null);
            (await AskForCode()).Should().BeOfType<UnauthorizedResult>();
        }

        [Fact]
        public async Task The_Role_Is_The_One_In_The_Database_Now()
        {
            var code = await GetCode();
            _login.Role = RoleEnum.Admin;
            var result = (await Trade(code)).Should().BeOfType<OkObjectResult>().Subject;
            ((IdeIdentityViewModel)result.Value!).Role.Should().Be("Admin");
        }

        [Theory]
        [InlineData(null, "plain", IdeSignInCodes.Audience)]
        [InlineData(null, "s256", IdeSignInCodes.Audience)]
        [InlineData("", "S256", IdeSignInCodes.Audience)]
        [InlineData("short", "S256", IdeSignInCodes.Audience)]
        [InlineData("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw+cM", "S256", IdeSignInCodes.Audience)]
        [InlineData(null, "S256", "SorobanSecurityPortal")]
        public async Task Only_S256_And_The_Ide_Are_Accepted(string? challenge, string method, string client)
        {
            (await AskForCode(challenge, method, client)).Should().BeOfType<BadRequestObjectResult>();
            _codes.StoredKeys.Should().BeEmpty();
        }

        [Fact]
        public async Task Both_Endpoints_Are_Off_With_The_Setting()
        {
            var code = await GetCode();
            _config.SetupGet(c => c.IdeSignInEnabled).Returns(false);
            (await AskForCode()).Should().BeOfType<NotFoundResult>();
            (await Trade(code)).Should().BeOfType<NotFoundResult>();
        }

        [Fact]
        public async Task Both_Endpoints_Are_Rate_Limited()
        {
            for (var i = 0; i < IdeSignInCodes.CodesPerLoginPerMinute; i++) await GetCode();
            (await AskForCode()).Should().BeOfType<StatusCodeResult>().Which.StatusCode.Should().Be(429);

            // The caller's own part of X-Forwarded-For makes no difference; the ingress's does.
            for (var i = 0; i < IdeSignInCodes.ExchangesPerAddressPerMinute; i++)
                ShouldBeTheOneRefusal(await Trade("nonsense", forwardedFor: $"10.0.0.{i}, 203.0.113.9"));
            (await Trade("nonsense", forwardedFor: "198.51.100.1, 203.0.113.9")).Should().BeOfType<StatusCodeResult>().Which.StatusCode.Should().Be(429);
            ShouldBeTheOneRefusal(await Trade("nonsense", forwardedFor: "203.0.113.10"));
        }

        [Fact]
        public void A_Code_Needs_A_Signed_In_Portal_User_And_No_Answer_Is_Stored()
        {
            var type = typeof(IdeSignInController);
            type.GetCustomAttribute<AllowAnonymousAttribute>().Should().BeNull();
            type.GetMethod(nameof(IdeSignInController.Code))!.GetCustomAttribute<AuthorizeAttribute>().Should().NotBeNull();
            type.GetCustomAttribute<ResponseCacheAttribute>()!.NoStore.Should().BeTrue();
        }
    }
}
