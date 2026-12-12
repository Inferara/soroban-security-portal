using System.Net.Http;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using SorobanSecurityPortalApi.Controllers;
using SorobanSecurityPortalApi.Data.Processors;
using SorobanSecurityPortalApi.Common;
using SorobanSecurityPortalApi.Models.ViewModels;
using SorobanSecurityPortalApi.Services.AgentServices;
using SorobanSecurityPortalApi.Services.ControllersServices;
using Xunit;

namespace SorobanSecurityPortalApi.Tests.Controllers
{
    public class ReportsControllerWasmHashTests
    {
        private readonly Mock<IReportService> _reports = new();
        private readonly ReportsController _controller;

        public ReportsControllerWasmHashTests()
        {
            _reports.Setup(s => s.Update(It.IsAny<ReportViewModel>())).ReturnsAsync(new ReportViewModel());
            _controller = new ReportsController(
                _reports.Object,
                Mock.Of<IVulnerabilityExtractionService>(),
                new UserContextAccessor(Mock.Of<IHttpContextAccessor>(), Mock.Of<ILoginProcessor>()),
                Mock.Of<IHttpClientFactory>(),
                Mock.Of<ILogger<ReportsController>>(),
                Mock.Of<IReportImageService>());
        }

        [Theory]
        [InlineData("abc")]
        [InlineData("zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz")]
        public async Task An_Edit_With_A_Malformed_Wasm_Hash_Is_Refused_And_Not_Saved(string hash)
        {
            var result = await _controller.Update(1, new ReportViewModel { WasmHashes = { hash } });

            Assert.IsType<BadRequestObjectResult>(result);
            _reports.Verify(s => s.Update(It.IsAny<ReportViewModel>()), Times.Never);
        }

        [Fact]
        public async Task An_Edit_With_A_Valid_Wasm_Hash_Is_Saved()
        {
            var result = await _controller.Update(1, new ReportViewModel { WasmHashes = { " " + new string('A', 64) } });

            Assert.IsType<OkObjectResult>(result);
            _reports.Verify(s => s.Update(It.IsAny<ReportViewModel>()), Times.Once);
        }
    }
}
