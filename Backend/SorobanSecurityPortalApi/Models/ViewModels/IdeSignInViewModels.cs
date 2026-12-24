namespace SorobanSecurityPortalApi.Models.ViewModels
{
    public class IdeCodeRequest
    {
        public string? ClientId { get; set; }
        public string? CodeChallenge { get; set; }
        public string? CodeChallengeMethod { get; set; }
    }

    public class IdeIdentityRequest
    {
        public string? ClientId { get; set; }
        public string? Code { get; set; }
        public string? CodeVerifier { get; set; }
    }

    // Who is signed in, for the IDE. No token and no email address.
    public class IdeIdentityViewModel
    {
        public int LoginId { get; set; }
        public string FullName { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public bool IsEnabled { get; set; }
    }
}
