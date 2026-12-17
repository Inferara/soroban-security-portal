import { FC, useEffect, useState } from 'react';
import { Box, Button, LinearProgress, MenuItem, Pagination, Stack, TextField, Typography, useMediaQuery } from '@mui/material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useVulnerabilities, useVulnerabilityOptions } from './hooks';
import { Vulnerability } from '../../../../api/soroban-security-portal/models/vulnerability';
import { showMessage } from '../../../dialog-handler/dialog-handler';
import 'katex/dist/katex.min.css';
import './katex.css';
import ReactGA from 'react-ga4';
import { VulnerabilityCard } from './vulnerability-card';
import { VulnerabilityFilterBar } from './vulnerability-filter-bar';
import { VulnerabilityListCard } from './vulnerability-list-card';
import { NO_FILTERS, PAGE_SIZES, readFilters, VulnerabilityFilters, writeFilters } from './vulnerability-filters';
import { downloadReportPDF, getVulnerabilityDescriptionCall } from '../../../../api/soroban-security-portal/soroban-security-portal-api';
import { useAppAuth } from '../../../authentication/useAppAuth';
import { canEdit } from '../../../authentication/authPermissions';

const names = (items: { name: string }[]) => items.map(item => item.name);

export const Vulnerabilities: FC = () => {
  const { auth } = useAppAuth();
  const navigate = useNavigate();
  const isOnSmallScreen = useMediaQuery('(max-width:649.95px)');

  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readFilters(searchParams);
  const { vulnerabilitiesList, totalItems, failed, isLoading, retry } = useVulnerabilities(filters);
  const options = useVulnerabilityOptions();

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [descriptions, setDescriptions] = useState<Record<number, string>>({});
  const selected = vulnerabilitiesList.find(v => v.id === selectedId);

  const pageCount = Math.ceil(totalItems / filters.pageSize);

  useEffect(() => {
    ReactGA.send({ hitType: "pageview", page: "/vulnerabilities", title: "Vulnerabilities Page" });
  }, [])

  // Any change but a page turn goes back to the first page.
  const changeFilters = (change: Partial<VulnerabilityFilters>) => {
    setSelectedId(null);
    const params = writeFilters({ ...filters, page: 1, ...change });
    // The same again would only add a step for Back.
    if (params.toString() !== writeFilters(filters).toString()) setSearchParams(params);
  };

  const turnPage = (page: number) => {
    changeFilters({ page });
    window.scrollTo({ top: 0 });
  };

  // A link can name a page that's no longer there.
  const pastTheEnd = !isLoading && pageCount > 0 && filters.page > pageCount;
  useEffect(() => {
    if (pastTheEnd) {
      setSearchParams(writeFilters({ ...filters, page: pageCount }), { replace: true });
    }
  }, [pastTheEnd]);

  const handleCardClick = async (vulnerability: Vulnerability) => {
    if (vulnerability.id === selectedId) {
      setSelectedId(null);
      return;
    }
    setSelectedId(vulnerability.id);
    ReactGA.event({ category: "Vulnerability", action: "view", label: "Open Vulnerability Preview" });
    // The list payload omits Description for performance; fetch it lazily on first expand.
    if (!vulnerability.description && !descriptions[vulnerability.id]) {
      try {
        const description = await getVulnerabilityDescriptionCall(vulnerability.id);
        setDescriptions(prev => ({ ...prev, [vulnerability.id]: description }));
      } catch {
        // Leave description empty; the card still renders every other field.
      }
    }
  };

  const handleDownloadReport = async (reportName: string, reportId: number) => {
    try {
      await downloadReportPDF(reportName, reportId);
      ReactGA.event({ category: "Report", action: "view", label: `Downloaded report ${reportId}` });
    } catch (error) {
      showMessage(error instanceof Error ? error.message : "Failed to download report");
      ReactGA.event({ category: "Report", action: "download_error", label: `Failed to download report ${reportId}` });
    }
  };

  // A chip on the open card shows every finding with the same severity, company and so on.
  const handleChipClick = (filterType: string, value: string) => {
    const only: Record<string, Partial<VulnerabilityFilters>> = {
      severity: { severities: [value] },
      source: { reports: [value] },
      company: { companies: [value] },
      protocol: { protocols: [value] },
    };
    changeFilters({ ...NO_FILTERS, oldestFirst: filters.oldestFirst, pageSize: filters.pageSize, ...only[filterType] });
  };

  const preview = selected && (
    <VulnerabilityCard
      selectedVulnerability={{ ...selected, description: selected.description || descriptions[selected.id] || '' }}
      reportsList={options.reportsList}
      protocolsList={options.protocolsList}
      handleCloseProfile={() => setSelectedId(null)}
      handleChipClick={handleChipClick}
      handleDownloadReport={handleDownloadReport}
      isModal={isOnSmallScreen} />
  );

  return (
    <Box sx={{ p: { xs: 0, md: 3 } }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 600 }}>
            Vulnerabilities
          </Typography>
          <Typography color="text.secondary">
            Findings from security audits of Soroban projects
          </Typography>
        </Box>
        {canEdit(auth) && (
          <Button variant="contained" onClick={() => navigate('/vulnerabilities/add')}>
            Add Vulnerability
          </Button>
        )}
      </Box>

      <VulnerabilityFilterBar
        filters={filters}
        options={{
          severities: names(options.severitiesList),
          tags: names(options.tagsList),
          protocols: names(options.protocolsList),
          companies: names(options.companiesList),
          auditors: names(options.auditorsList),
          reports: names(options.sourceList),
        }}
        onChange={changeFilters}
      />

      <Typography role="status" sx={{ mt: 3, mb: 1, fontWeight: 600 }}>
        {isLoading && 'Loading findings…'}
        {!isLoading && !failed && `${totalItems.toLocaleString()} ${totalItems === 1 ? 'finding' : 'findings'}`}
      </Typography>
      <Box sx={{ height: 4, mb: 1 }}>{isLoading && <LinearProgress aria-hidden />}</Box>

      {!isLoading && failed && (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <Typography variant="h6" component="p" sx={{ mb: 2 }}>
            The findings couldn't be loaded
          </Typography>
          <Button variant="outlined" onClick={retry}>
            Try again
          </Button>
        </Box>
      )}
      {!isLoading && !failed && totalItems === 0 && (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <Typography variant="h6" component="p">
            No findings match
          </Typography>
          <Typography color="text.secondary">
            Try another search, or remove a filter.
          </Typography>
        </Box>
      )}

      <Box sx={{ display: 'flex', alignItems: 'flex-start' }}>
        <Stack spacing={2} aria-busy={isLoading} sx={{ flex: 1, minWidth: 0, opacity: isLoading ? 0.5 : 1 }}>
          {vulnerabilitiesList.map(vulnerability => (
            <VulnerabilityListCard
              key={vulnerability.id}
              vulnerability={vulnerability}
              tags={options.tagsList}
              selected={vulnerability.id === selectedId}
              onClick={() => void handleCardClick(vulnerability)}
            />
          ))}
        </Stack>
        {isOnSmallScreen ? preview : preview && (
          // The open card stays on screen, below the top bar, while the list scrolls.
          <Box
            sx={{
              width: '50%',
              position: 'sticky',
              top: 100,
              '&& > *': { width: '100%' },
              '&& .MuiCardContent-root': { height: 'calc(100vh - 140px)' },
            }}
          >
            {preview}
          </Box>
        )}
      </Box>

      {totalItems > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', justifyContent: 'space-between', mt: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {`${(filters.page - 1) * filters.pageSize + 1}-${Math.min(filters.page * filters.pageSize, totalItems)} of ${totalItems}`}
            </Typography>
            <TextField
              select
              size="small"
              label="Items per page"
              value={filters.pageSize}
              onChange={e => changeFilters({ pageSize: Number(e.target.value) })}
              sx={{ minWidth: 120 }}
            >
              {PAGE_SIZES.map(size => <MenuItem key={size} value={size}>{size}</MenuItem>)}
            </TextField>
          </Box>
          {pageCount > 1 && (
            <Pagination
              count={pageCount}
              page={filters.page}
              onChange={(_, page) => turnPage(page)}
              siblingCount={isOnSmallScreen ? 0 : 1}
              color="primary"
              showFirstButton={!isOnSmallScreen}
              showLastButton={!isOnSmallScreen}
            />
          )}
        </Box>
      )}
    </Box>
  );
};
