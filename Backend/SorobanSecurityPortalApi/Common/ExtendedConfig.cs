using SorobanSecurityPortalApi.Data.Processors;
using SorobanSecurityPortalApi.Models.DbModels;
using Json.Schema.Generation;
using Json.Schema.Generation.Intents;
using System.Collections.Concurrent;
using DescriptionAttribute = Json.Schema.Generation.DescriptionAttribute;
using Newtonsoft.Json.Linq;

namespace SorobanSecurityPortalApi.Common;

public interface IExtendedConfig
{
    string Proxy { get; }
    int TokenExpirationTimeMinutes { get; }
    int PermanentTokenExpirationTimeDays { get; }
    string AuthIssuer { get; }
    string AuthAudience { get; }
    string AuthSecurityKey { get; }
    string GoogleClientId { get; }
    string GoogleClientSecret { get; }
    string DiscordClientId { get; }
    string DiscordClientSecret { get; }
    bool AllowBasicAuth { get; }
    bool IdeSignInEnabled { get; }
    string GeminiEmbeddingModel { get; }
    string GeminiApiKey { get; }
    string GeminiGenerativeModel { get; }
    double TrigramNameWeight { get; }
    double TrigramContentWeight { get; }
    double VectorContentWeight { get; }
    double MinRelevanceForSearch { get; }
    bool ProfanityFilterEnabled { get; }
    List<string> ProfanityWords { get; }
    List<string> TrustedDomains { get; }
    int MaxLinksPerFinding { get; }
    string ReportImageCacheDir { get; }
    string AgentIngestionPreamble { get; }
    string AgentIngestionInstructions { get; }
    string AgentIngestionExamplesGuidance { get; }
    bool PublicApiEnabled { get; }
    int PublicApiRateLimitPerMinute { get; }
    int PublicApiRateLimitPerDay { get; }
    int PublicApiGlobalRateLimitPerMinute { get; }
    string DevToolsUrl { get; }
    int RetRateLimitPerMinute { get; }
    int RetRateLimitPerDay { get; }
    int RetMaxWasmBytes { get; }
    int RetRequestTimeoutSeconds { get; }
    void Reset();
}

public class ExtendedConfig : IExtendedConfig
{
    private DateTime _nextRefresh = DateTime.MinValue;
    private ConcurrentDictionary<string, string> _configValues = new();
    private readonly ISettingsProcessor _settingsProcessor;
    private const int RefreshTimeSec = 15;
    private readonly object _lock = new();

    private readonly string _appSettings = File.ReadAllText("appsettings.json");

    public ExtendedConfig(ISettingsProcessor settingsProcessor)
    {
        _settingsProcessor = settingsProcessor;
    }

    public void Reset()
    {
        lock (_lock)
        {
            if (DateTime.Now > _nextRefresh)
            {
                _configValues = new ConcurrentDictionary<string, string>(_settingsProcessor.Get(SettingType.Common));
                _nextRefresh = DateTime.Now.AddSeconds(RefreshTimeSec);
            }
        }
    }

    private T GetValue<T>(string key) => GetValue(key, default(T)!);
    private T GetValue<T>(string key, T defaultValue)
    {
        if (DateTime.Now > _nextRefresh)
            Reset();

        if (!_configValues.TryGetValue(key, out var value))
        {
            value = Environment.GetEnvironmentVariable(key.ToUpper());
        }
        if (value != null)
            return (T)Convert.ChangeType(value, typeof(T));

        var val = JObject.Parse(_appSettings).SelectToken(key);
        if (val != null)
            return val.ToObject<T>()!;
        if (defaultValue != null)
            return defaultValue;
        return default!;
    }

    [Category(CategoryAttribute.ConfigCategoryEnum.Common)]
    [Description("Proxy")]
    [Tooltip("Proxy is used to route all requests through a proxy server. Can be used for debug purposes, i.e. to use Fiddler. Sample: http://host.docker.internal:8888")]
    public string Proxy => GetValue<string>("Proxy");

    [Category(CategoryAttribute.ConfigCategoryEnum.Common)]
    [Description("Report image on-disk cache directory")]
    [Tooltip("Directory where rendered report cover images are cached on disk to avoid re-reading them from the database. Ephemeral; rebuilt from the database on miss. Defaults to a folder under the system temp path.")]
    public string ReportImageCacheDir =>
        GetValue<string>("ReportImageCacheDir", Path.Combine(Path.GetTempPath(), "soroban-report-image-cache"));

    [Category(CategoryAttribute.ConfigCategoryEnum.Authentication)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Int)]
    [Description("Token expiration time in minutes")]
    [Tooltip("The regular token expiration time specifies the duration in minutes after which the token becomes invalid. Once expired, the user must log in again. Each time a new access token is obtained using a refresh token, session lifetime is renewed.")]
    public int TokenExpirationTimeMinutes => GetValue<int>("TokenExpirationTimeMinutes");

    [Category(CategoryAttribute.ConfigCategoryEnum.Authentication)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Int)]
    [Description("Permanent Refresh Token expiration time in days")]
    [Tooltip("The permanent refresh token expiration time determines the number of days before a permanent refresh token becomes invalid. This is used in scenarios requiring long-lived tokens, such as external applications using OIDC for login. Each time the new access token generated, the refresh token lifetime is extended.")]
    public int PermanentTokenExpirationTimeDays => GetValue<int>("PermanentTokenExpirationTimeDays", 365);
    
    [Category(CategoryAttribute.ConfigCategoryEnum.Authentication)]
    [Description("Auth Issuer")]
    [Tooltip("The Auth Issuer is used to specify the issuer of the authentication token. This is used to verify the token.")]
    public string AuthIssuer => GetValue<string>("AuthIssuer");

    [Category(CategoryAttribute.ConfigCategoryEnum.Authentication)]
    [Description("Auth Audience")]
    [Tooltip("The Auth Audience is used to specify the audience of the authentication token. This is used to verify the token.")]
    public string AuthAudience => GetValue<string>("AuthAudience");

    [Category(CategoryAttribute.ConfigCategoryEnum.Authentication)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Password)]
    [Description("Auth security key")]
    [Tooltip("The Auth Security Key serves as a security key for the SHA-256 hashing algorithm during the creation of access tokens to sign-in JWT token.")]
    public string AuthSecurityKey => GetValue<string>("AuthSecurityKey");

    [Category(CategoryAttribute.ConfigCategoryEnum.Authentication)]
    [Description("Google App Client Id (Google SSO)")]
    [Tooltip("The Google Client Id is used to authenticate the application with the Google SSO service.")]
    public string GoogleClientId => GetValue<string>("GoogleClientId");

    [Category(CategoryAttribute.ConfigCategoryEnum.Authentication)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Password)]
    [Description("Google App Client Secret (Google SSO)")]
    [Tooltip("The Google Client Secret is used to authenticate the application with the Google SSO service.")]
    public string GoogleClientSecret => GetValue<string>("GoogleClientSecret");

    [Category(CategoryAttribute.ConfigCategoryEnum.Authentication)]
    [Description("Discord App Client Id (Discord SSO)")]
    [Tooltip("The Discord Client Id is used to authenticate the application with the Discord SSO service.")]
    public string DiscordClientId => GetValue<string>("DiscordClientId");

    [Category(CategoryAttribute.ConfigCategoryEnum.Authentication)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Password)]
    [Description("Discord App Secret (Discord SSO)")]
    [Tooltip("The Discord Client Secret is used to authenticate the application with the Discord SSO service.")]
    public string DiscordClientSecret => GetValue<string>("DiscordClientSecret");

    [Category(CategoryAttribute.ConfigCategoryEnum.Authentication)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Boolean)]
    [Description("Allow Basic Auth for Chat / Search")]
    [Tooltip("Specifies if Basic Authentication is allowed for Chat and Search. When enabled, the user can log in using a username and password. Only a few endpoints are available with Basic auth.")]
    public bool AllowBasicAuth => GetValue<bool>("AllowBasicAuth", true);

    [Category(CategoryAttribute.ConfigCategoryEnum.Authentication)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Boolean)]
    [Description("Sign people in to the IDE from the portal")]
    [Tooltip("When on, somebody who is signed in to the portal is signed in to the IDE as the same person. When off, the IDE shows its own sign-in buttons. Turning it off takes effect within a minute for new sign-ins; people already signed in this way are signed out of the IDE within an hour.")]
    public bool IdeSignInEnabled => GetValue<bool>("IdeSignInEnabled", false);

    [Category(CategoryAttribute.ConfigCategoryEnum.Search)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.String)]
    [Description("Embedding Model")]
    [Tooltip("The Embedding Model is used to generate embeddings for the text. This is used for search and chat features. Supported models: `text-embedding-3-small`, `text-embedding-3-large`, `gemini-embedding-text-v1`")]
    public string GeminiEmbeddingModel => GetValue<string>("GeminiEmbeddingModel", "");

    [Category(CategoryAttribute.ConfigCategoryEnum.Search)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Password)]
    [Description("Gemini API Key")]
    [Tooltip("The Gemini API Key is used to authenticate the application with the Gemini API service. This is required for using the Gemini embedding model and other Gemini features.")]
    public string GeminiApiKey => GetValue<string>("GeminiApiKey", "");

    [Category(CategoryAttribute.ConfigCategoryEnum.Search)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.String)]
    [Description("Gemini Generative Model")]
    [Tooltip("The Gemini Generative Model used for AI-powered vulnerability extraction from audit reports. Supports models like 'gemini-2.0-flash', 'gemini-1.5-pro'.")]
    public string GeminiGenerativeModel => GetValue<string>("GeminiGenerativeModel", "gemini-3-flash-preview");

    [Category(CategoryAttribute.ConfigCategoryEnum.Search)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Double)]
    [Description("Name Weight via Trigram Search")]
    [Tooltip("The Name Weight via Trigram Search is used to specify the weight of the name field in the trigram search. This is used to improve search results by giving more weight to the name field when searching for reports and vulnerabilities.")]
    public double TrigramNameWeight => GetValue<double>("TrigramNameWeight", 5);

    [Category(CategoryAttribute.ConfigCategoryEnum.Search)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Double)]
    [Description("Content Weight via Trigram Search")]
    [Tooltip("The Content Weight via Trigram Search is used to specify the weight of the content field in the trigram search. This is used to improve search results by giving more weight to the content field when searching for reports and vulnerabilities.")]
    public double TrigramContentWeight => GetValue<double>("TrigramContentWeight", 3);

    [Category(CategoryAttribute.ConfigCategoryEnum.Search)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Double)]
    [Description("Name Weight via Vector Search")]
    [Tooltip("The Name Weight via Vector Search is used to specify the weight of the name field in the vector search. This is used to improve search results by giving more weight to the name field when searching for reports and vulnerabilities.")]
    public double VectorContentWeight => GetValue<double>("VectorContentWeight", 10);

    [Category(CategoryAttribute.ConfigCategoryEnum.Search)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Double)]
    [Description("Min Relevance for Search")]
    [Tooltip("The Min Relevance for Search is used to specify the minimum relevance score for search results. This is used to filter out low-relevance results from search queries.")]
    public double MinRelevanceForSearch => GetValue<double>("MinRelevanceForSearch", 6);

    [Category(CategoryAttribute.ConfigCategoryEnum.ContentFilter)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Boolean)]
    [Description("Enable Profanity Filter")]
    [Tooltip("Enables the profanity filter for user-generated content. When enabled, content containing profane words will be flagged for moderation.")]
    public bool ProfanityFilterEnabled => GetValue<bool>("ProfanityFilterEnabled", false);

    // H-3: stored/displayed as a raw string so the settings UI never serialises a List<T>.
    // The persisted setting key MUST remain "ProfanityWords" (the key PR #115 introduced and the
    // settings screen reads/writes); the property is named accordingly so reflection keys it the same.
    [Category(CategoryAttribute.ConfigCategoryEnum.ContentFilter)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Multiline)]
    [Description("Custom Profanity Words (one per line)")]
    [Tooltip("Additional words to filter beyond the default dictionary. Enter one word per line. Words are matched case-insensitively. The system will notify you if a word already exists in the default dictionary.")]
    public string ProfanityWords => GetValue<string>("ProfanityWords", "");

    // Parsed list for ContentFilterService — exposed only via IExtendedConfig (explicit impl is
    // invisible to the settings reflection), so the UI shows/saves the raw string above.
    List<string> IExtendedConfig.ProfanityWords =>
        ProfanityWords.Split('\n', StringSplitOptions.RemoveEmptyEntries)
                      .Select(w => w.Trim())
                      .Where(w => !string.IsNullOrWhiteSpace(w))
                      .ToList();

    [Category(CategoryAttribute.ConfigCategoryEnum.ContentFilter)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Link)]
    [Description("View Default Profanity Dictionary")]
    [Tooltip("Click to view the built-in profanity words that are always active. These words cannot be modified, but you can add custom words above.")]
    public string DefaultProfanityWordsLink => "/api/v1/settings/default-profanity-words";

    // H-3: stored/displayed as a raw string; persisted key stays "TrustedDomains".
    [Category(CategoryAttribute.ConfigCategoryEnum.ContentFilter)]
    [Description("Trusted Domains")]
    [Tooltip("Comma-separated list of trusted domains for URLs in content (e.g., github.com,stellar.org). If empty, all HTTPS URLs are allowed but flagged for moderation.")]
    public string TrustedDomains => GetValue<string>("TrustedDomains", "");

    // Parsed list for ContentFilterService — exposed only via IExtendedConfig.
    List<string> IExtendedConfig.TrustedDomains =>
        TrustedDomains.Split(',', StringSplitOptions.RemoveEmptyEntries)
                      .Select(d => d.Trim())
                      .Where(d => !string.IsNullOrWhiteSpace(d))
                      .ToList();

    [Category(CategoryAttribute.ConfigCategoryEnum.ContentFilter)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Int)]
    [Description("Max links per finding (contributors)")]
    [Tooltip("How many links a Contributor may put in the description of a finding they submit. A submission with more links is refused. Admins and Moderators are not limited. Comments and reviews keep their own fixed limit of 10 links.")]
    public int MaxLinksPerFinding => GetValue<int>("MaxLinksPerFinding", 20);

    [Category(CategoryAttribute.ConfigCategoryEnum.AgentIngestion)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Multiline)]
    [Description("Prompt — Preamble (role & safety)")]
    [Tooltip("The opening of every agent-ingestion prompt: the agent's role and the anti-prompt-injection guard. Served to the worker; edit to change how the agent is framed. Leave blank to fall back to the built-in default.")]
    public string AgentIngestionPreamble => GetValue<string>("AgentIngestionPreamble", AgentIngestionPromptDefaults.Preamble);

    [Category(CategoryAttribute.ConfigCategoryEnum.AgentIngestion)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Multiline)]
    [Description("Prompt — Output instructions (article + result.json schema)")]
    [Tooltip("The core contract the agent must follow: the article.md structure and the result.json schema, including the severity vocabulary, category meanings, and how rich each finding description / the article must be. This is the main lever for tuning extraction quality. Leave blank to fall back to the built-in default.")]
    public string AgentIngestionInstructions => GetValue<string>("AgentIngestionInstructions", AgentIngestionPromptDefaults.Instructions);

    [Category(CategoryAttribute.ConfigCategoryEnum.AgentIngestion)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Multiline)]
    [Description("Prompt — Examples & de-duplication guidance")]
    [Tooltip("Appended to the prompt only when example content exists. Tells the agent to read the example articles/vulnerabilities for house style and to avoid duplicating existing findings/reports. Leave blank to fall back to the built-in default.")]
    public string AgentIngestionExamplesGuidance => GetValue<string>("AgentIngestionExamplesGuidance", AgentIngestionPromptDefaults.ExamplesGuidance);

    [Category(CategoryAttribute.ConfigCategoryEnum.PublicApi)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Boolean)]
    [Description("Enable public API and MCP server")]
    [Tooltip("Master switch for the public surface: the MCP endpoint (/api/mcp) and the REST API (/api/public/v1). When off, every tool call and API request is refused with a clear error; existing API keys are kept.")]
    public bool PublicApiEnabled => GetValue<bool>("PublicApiEnabled", true);

    [Category(CategoryAttribute.ConfigCategoryEnum.PublicApi)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Int)]
    [Description("Calls per minute, per user (service keys: per key)")]
    [Tooltip("How many public API / MCP calls one user may make per minute, across all of their personal keys. A service key is counted on its own and can carry its own value.")]
    public int PublicApiRateLimitPerMinute => GetValue<int>("PublicApiRateLimitPerMinute", 60);

    [Category(CategoryAttribute.ConfigCategoryEnum.PublicApi)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Int)]
    [Description("Calls per day, per user (service keys: per key)")]
    [Tooltip("How many public API / MCP calls one user may make per UTC day, across all of their personal keys. A service key is counted on its own and can carry its own value.")]
    public int PublicApiRateLimitPerDay => GetValue<int>("PublicApiRateLimitPerDay", 2000);

    [Category(CategoryAttribute.ConfigCategoryEnum.PublicApi)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Int)]
    [Description("Calls per minute, all API keys together")]
    [Tooltip("Upper bound on public API / MCP calls per minute across all keys. Protects the server (and the embedding budget) from a flood spread over many keys. A text search scores every finding, and the server is a single small node, so keep this modest.")]
    public int PublicApiGlobalRateLimitPerMinute => GetValue<int>("PublicApiGlobalRateLimitPerMinute", 120);

    [Category(CategoryAttribute.ConfigCategoryEnum.PublicApi)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.String)]
    [Description("Decompiler (soroban-ret-web) URL")]
    [Tooltip("Base URL of the Dev Tools backend that runs soroban-ret, for example http://prod-soroban-ret-web-ip:8787. The MCP tools ret_decompile_address and ret_decompile_wasm call it; /compile is never used. Leave empty to turn the decompiler tools off.")]
    public string DevToolsUrl => GetValue<string>("DevToolsUrl", "");

    [Category(CategoryAttribute.ConfigCategoryEnum.PublicApi)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Int)]
    [Description("Decompiler calls per minute, per user")]
    [Tooltip("How many ret_decompile_address / ret_decompile_wasm calls one user (all their personal keys together) may make per minute. Decompiling is CPU heavy, so this is much stricter than the general limit. Counts on top of the general limit.")]
    public int RetRateLimitPerMinute => GetValue<int>("RetRateLimitPerMinute", 6);

    [Category(CategoryAttribute.ConfigCategoryEnum.PublicApi)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Int)]
    [Description("Decompiler calls per day, per user")]
    [Tooltip("How many decompiler calls one user may make per UTC day. Start strict and raise it once the load on the server is known.")]
    public int RetRateLimitPerDay => GetValue<int>("RetRateLimitPerDay", 100);

    [Category(CategoryAttribute.ConfigCategoryEnum.PublicApi)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Int)]
    [Description("Largest WASM accepted by ret_decompile_wasm, in bytes")]
    [Tooltip("Larger modules are refused before anything is decoded. Soroban contracts are limited to 128 KB on the network, so the default of 512 KB is generous.")]
    public int RetMaxWasmBytes => GetValue<int>("RetMaxWasmBytes", 524288);

    [Category(CategoryAttribute.ConfigCategoryEnum.PublicApi)]
    [DataType(DataTypeAttribute.ConfigDataTypeEnum.Int)]
    [Description("Decompiler request timeout, in seconds")]
    [Tooltip("How long one decompiler call may take, between 5 and 170 seconds. Large contracts can need over half a minute.")]
    public int RetRequestTimeoutSeconds => GetValue<int>("RetRequestTimeoutSeconds", 120);

}

[AttributeUsage(AttributeTargets.Property)]
public class DataTypeAttribute : Attribute, IAttributeHandler
{
    public DataTypeAttribute() { }

    public ConfigDataTypeEnum DataType { get; }
    public string[]? Options { get; }
    public DataTypeAttribute(ConfigDataTypeEnum dataType)
    {
        DataType = dataType;
    }

    public DataTypeAttribute(ConfigDataTypeEnum dataType, string[] options) : this(dataType)
    {
        Options = options;
    }

    void IAttributeHandler.AddConstraints(SchemaGenerationContextBase context, Attribute attribute)
    {
        context.Intents.Add(new DescriptionIntent(DataType.ToString()));
    }

    public enum ConfigDataTypeEnum
    {
        String,
        Password,
        Int,
        Boolean,
        Double,
        Url,
        Color,
        Hidden,
        Link,
        Dropdown,
        Multiline
    }
}

[AttributeUsage(AttributeTargets.Property)]
public class TooltipAttribute : Attribute, IAttributeHandler
{
    public string TooltipText { get; }
    public TooltipAttribute(string tooltipText)
    {
        TooltipText = tooltipText;
    }

    void IAttributeHandler.AddConstraints(SchemaGenerationContextBase context, Attribute attribute)
    {
        context.Intents.Add(new DescriptionIntent(TooltipText));
    }
}

[AttributeUsage(AttributeTargets.Property)]
public class CategoryAttribute : Attribute, IAttributeHandler
{
    public CategoryAttribute() { }

    public ConfigCategoryEnum Category { get; }
    public CategoryAttribute(ConfigCategoryEnum category)
    {
        Category = category;
    }

    void IAttributeHandler.AddConstraints(SchemaGenerationContextBase context, Attribute attribute)
    {
        context.Intents.Add(new DescriptionIntent(Category.ToString()));
    }

    public enum ConfigCategoryEnum
    {
        [System.ComponentModel.Description("Common settings")]
        Common,
        [System.ComponentModel.Description("Authentication")]
        Authentication,
        [System.ComponentModel.Description("Search")]
        Search,
        [System.ComponentModel.Description("Content Filter")]
        ContentFilter,
        [System.ComponentModel.Description("Agent Ingestion")]
        AgentIngestion,
        [System.ComponentModel.Description("Public API & MCP")]
        PublicApi,
    }
}