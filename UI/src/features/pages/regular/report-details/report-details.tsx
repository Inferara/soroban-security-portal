import { FC, ReactNode, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  CircularProgress,
  Link,
  Stack,
  List,
  ListItem,
  ListItemText,
  Divider,
  Chip,
  ListItemButton,
} from '@mui/material';
import {
  OpenInNew,
  Business,
  Assessment,
  InfoOutlined,
  Grading,
  BugReport,
  CheckCircle,
  Error as ErrorIcon,
  Person,
  GetApp,
  Description,
  Dashboard,
  Forum,
} from '@mui/icons-material';
import { ViewCountLabel } from '../../../../components/common/ViewCountLabel';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { useReportDetails } from './hooks/report-details.hook';
import { showMessage } from '../../../dialog-handler/dialog-handler';
import ReactGA from 'react-ga4';
import { SeverityColors } from '../../../../contexts/ThemeContext';
import {
  getCategoryColor,
  getCategoryLabel,
  Vulnerability,
  VulnerabilityCategory,
} from '../../../../api/soroban-security-portal/models/vulnerability';
import { BookmarkButton } from '../../../../components/BookmarkButton';
import { FlagButton } from '../../../../components/FlagButton';
import { BookmarkType } from '../../../../api/soroban-security-portal/models/bookmark';
import { useBookmarks } from '../../../../contexts/BookmarkContext';
import { downloadReportPDF, getCommentCountCall } from '../../../../api/soroban-security-portal/soroban-security-portal-api';
import { DiscussionPanel } from '../../../comments/DiscussionPanel';
import { CommentEntityType } from '../../../../api/soroban-security-portal/models/comment';
import { useAppAuth } from '../../../authentication/useAppAuth';
import { canEdit } from '../../../authentication/authPermissions';
import { EntityAvatar } from '../../../../components/EntityAvatar';
import {
  DetailPageLayout,
  DetailPageHeader,
  StatisticsCards,
  DetailTabs,
  EntityListCard,
  useDetailTabs,
  SeverityPieChart,
  transformSeverityBreakdown,
  transformCategoryBreakdown,
} from '../../../../components/details';
import { formatDateLong } from '../../../../utils';
import { getSeverityColor } from '../../../../utils/color-utils';
import { SeoHead } from '../../../../components/common/SeoHead';
import { ShareButtons } from '../../../../components/common/ShareButtons';
import { usePageViewTracking } from '../../../../hooks/usePageViewTracking';
import { PageViewEntityType } from '../../../../api/soroban-security-portal/models/analytics';

const SEVERITIES = ['critical', 'high', 'medium', 'low', 'note'];

// The worst first, and any we don't know last.
const severityRank = (severity: string | number | undefined) => {
  const rank = SEVERITIES.indexOf(String(severity).toLowerCase());
  return rank < 0 ? SEVERITIES.length : rank;
};

// Shorter than getCategoryLabel's, which don't fit beside the chart.
const STATUS_LABELS: Partial<Record<VulnerabilityCategory, string>> = {
  [VulnerabilityCategory.Valid]: 'Fixed',
  [VulnerabilityCategory.ValidNotFixed]: 'Not fixed',
  [VulnerabilityCategory.ValidPartiallyFixed]: 'Partially fixed',
  [VulnerabilityCategory.Acknowledged]: 'Acknowledged',
};
const statusLabel = (category: VulnerabilityCategory) => STATUS_LABELS[category] ?? getCategoryLabel(category);

const NOT_FIXED = [VulnerabilityCategory.ValidNotFixed, VulnerabilityCategory.ValidPartiallyFixed];

/** The most frequent tags, with the number of findings that have each. */
const commonTags = (vulnerabilities: Vulnerability[]) => {
  const counts = new Map<string, number>();
  vulnerabilities.forEach((v) => new Set(v.tags).forEach((tag) => counts.set(tag, (counts.get(tag) ?? 0) + 1)));
  return [...counts].sort(([a, m], [b, n]) => n - m || a.localeCompare(b)).slice(0, 6);
};

export const ReportDetails: FC = () => {
  // Another report starts afresh: its first tab, no filter, its own PDF.
  const { id } = useParams<{ id: string }>();
  return <ReportPage key={id} />;
};

const ReportPage: FC = () => {
  const navigate = useNavigate();
  const { auth } = useAppAuth();

  const {
    report,
    protocol,
    auditor,
    company,
    protocolReports,
    auditorReports,
    vulnerabilities,
    statistics,
    loading,
    error,
    reportId,
    // PDF handling from hook
    pdfBlobUrl,
    pdfLoading,
    pdfLoadError,
    fetchPdfForViewing,
    retryPdfLoad,
  } = useReportDetails();

  const { tabValue, tabProps } = useDetailTabs(0);
  const { isBookmarked, toggleBookmark } = useBookmarks();

  const views = usePageViewTracking(PageViewEntityType.Report, report?.id);

  const [commentCount, setCommentCount] = useState<number | null>(null);
  useEffect(() => {
    if (reportId > 0) {
      getCommentCountCall(CommentEntityType.Report, reportId)
        .then(setCommentCount)
        .catch(() => {});
    }
  }, [reportId]);

  // Acknowledged findings are neither fixed nor waiting for a fix.
  const { fixed, notFixed, acknowledged, fixRate } = useMemo(() => {
    const count = (category: VulnerabilityCategory) => statistics?.vulnerabilitiesByCategory?.[category] ?? 0;
    const fixed = count(VulnerabilityCategory.Valid);
    const total = statistics?.totalVulnerabilities ?? 0;
    return {
      fixed,
      notFixed: NOT_FIXED.reduce((sum, category) => sum + count(category), 0),
      acknowledged: count(VulnerabilityCategory.Acknowledged),
      fixRate: total > 0 ? Math.round((fixed / total) * 100) : 0,
    };
  }, [statistics]);

  // Prepare chart data (memoized)
  const severityChartData = useMemo(
    () =>
      transformSeverityBreakdown(statistics?.severityBreakdown).sort(
        (a, b) => severityRank(a.id) - severityRank(b.id)
      ),
    [statistics?.severityBreakdown]
  );

  const vulnCategoryData = useMemo(
    () =>
      transformCategoryBreakdown(
        statistics?.vulnerabilitiesByCategory,
        statusLabel,
        getCategoryColor
      ),
    [statistics?.vulnerabilitiesByCategory]
  );

  const tags = useMemo(() => commonTags(vulnerabilities), [vulnerabilities]);

  // The list's filter
  const [activeFilter, setActiveFilter] = useState<{
    type: 'all' | 'fixed' | 'not_fixed' | 'category' | 'severity' | 'tag';
    value?: string | number;
    label?: string;
  }>({ type: 'all' });

  const handleToggleFilter = (
    type: 'fixed' | 'not_fixed' | 'category' | 'severity' | 'tag',
    value?: string | number,
    label?: string
  ) => {
    setActiveFilter((prev) => {
      // Toggle off to 'all' if user clicks the currently active filter
      if (prev.type === type && (value === undefined || prev.value === value)) {
        return { type: 'all' };
      }
      return { type, value, label };
    });
  };

  const handleClearFilter = () => {
    setActiveFilter({ type: 'all' });
  };

  // Filter and sort vulnerabilities by severity (memoized)
  const filteredVulnerabilities = useMemo(() => {
    const list = vulnerabilities.filter((vuln) => {
      if (activeFilter.type === 'fixed') {
        return vuln.category === VulnerabilityCategory.Valid;
      }
      if (activeFilter.type === 'not_fixed') {
        return NOT_FIXED.includes(vuln.category);
      }
      if (activeFilter.type === 'category') {
        return vuln.category === activeFilter.value;
      }
      if (activeFilter.type === 'severity') {
        return vuln.severity?.toLowerCase() === String(activeFilter.value).toLowerCase();
      }
      if (activeFilter.type === 'tag') {
        return vuln.tags?.includes(String(activeFilter.value));
      }
      return true;
    });

    return list.sort((a, b) => severityRank(a.severity) - severityRank(b.severity));
  }, [vulnerabilities, activeFilter]);

  const handleReportDownload = async (reportName: string, reportId: number) => {
    try {
      await downloadReportPDF(reportName, reportId);
      ReactGA.event({
        category: 'Report',
        action: 'download',
        label: `Downloaded report ${reportId}`,
      });
    } catch (err) {
      showMessage(err instanceof Error ? err.message : 'Failed to download report');
      ReactGA.event({
        category: 'Report',
        action: 'download_error',
        label: `Failed to download report ${reportId}`,
      });
    }
  };

  // Fetch PDF when tab changes to Full Report or when report/auth changes
  useEffect(() => {
    if (tabValue === 1 && report && !pdfBlobUrl && !pdfLoading) {
      fetchPdfForViewing();
    }
  }, [tabValue, report, auth.user?.access_token, pdfBlobUrl, pdfLoading, fetchPdfForViewing]);

  // Configure statistics cards with filtering capability
  const statsCards = [
    {
      icon: <BugReport sx={{ fontSize: 40 }} />,
      iconColor: SeverityColors['medium'],
      value: statistics?.totalVulnerabilities || 0,
      label: 'Total Vulnerabilities',
      onClick: handleClearFilter,
      selected: activeFilter.type === 'all',
      tooltip: 'Click to show all vulnerabilities',
    },
    {
      icon: <CheckCircle sx={{ fontSize: 40 }} />,
      iconColor: SeverityColors['low'],
      value: fixed,
      label: 'Fixed',
      onClick: () => handleToggleFilter('fixed', undefined, 'Fixed'),
      selected: activeFilter.type === 'fixed',
      tooltip: 'Click to filter by fixed vulnerabilities',
    },
    {
      icon: <ErrorIcon sx={{ fontSize: 40 }} />,
      iconColor: SeverityColors['critical'],
      value: notFixed,
      label: 'Not Fixed',
      onClick: () => handleToggleFilter('not_fixed', undefined, 'Not Fixed'),
      selected: activeFilter.type === 'not_fixed',
      tooltip: 'Not fixed, or only partially. Click to show them',
    },
    ...(acknowledged > 0
      ? [
          {
            icon: <InfoOutlined sx={{ fontSize: 40 }} />,
            iconColor: SeverityColors['note'],
            value: acknowledged,
            label: 'Acknowledged',
            onClick: () => handleToggleFilter('category', VulnerabilityCategory.Acknowledged, 'Acknowledged'),
            selected: activeFilter.type === 'category' && activeFilter.value === VulnerabilityCategory.Acknowledged,
            tooltip: 'Known, and left as is by design. Click to show them',
          },
        ]
      : []),
    {
      icon: <Grading sx={{ fontSize: 40 }} />,
      iconColor: SeverityColors['note'],
      value: `${fixRate}%`,
      label: 'Fixed Rate',
      tooltip: 'Percentage of vulnerabilities that have been fixed',
    },
  ];

  // Configure tabs
  const tabs = [
    { id: 'overview', label: 'Overview', icon: <Dashboard /> },
    { id: 'full-report', label: 'Full Report', icon: <Description /> },
    { id: 'discussion', label: commentCount != null ? `Discussion (${commentCount})` : 'Discussion', icon: <Forum /> },
  ];

  return (
    <DetailPageLayout
      loading={loading}
      error={error}
      entity={report}
      entityName="Report"
      fallbackPath="/reports"
    >
      {report && (
        <>
          <SeoHead
            title={report.name}
            description={`Security audit report for ${report.name}`}
            url={window.location.href}
          />
          {/* Header */}
          <Box sx={{ mb: 3 }}>
            <DetailPageHeader
              entityType="report"
              entityId={report.id}
              title={report.name}
              subtitle={auditor ? `by ${auditor.name}` : undefined}
              description={`Published: ${formatDateLong(report.date)}`}
              metaInline={views ? <ViewCountLabel count={views} /> : undefined}
              actions={
                <>
                  <Button
                    variant="contained"
                    startIcon={<GetApp />}
                    onClick={() => handleReportDownload(report.name, report.id)}
                  >
                    Download PDF
                  </Button>
                  {canEdit(auth) && (
                    <Button
                      variant="contained"
                      startIcon={<BugReport />}
                      onClick={() =>
                        navigate(
                          `/vulnerabilities/add?report=${encodeURIComponent(report.name)}&protocol=${protocol ? encodeURIComponent(protocol.name) : ''}&auditor=${auditor ? encodeURIComponent(auditor.name) : ''}`
                        )
                      }
                    >
                      Add Vulnerability
                    </Button>
                  )}
                </>
              }
              headerExtra={
                <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                  <ShareButtons title={report.name} url={window.location.href} />
                  {auth.isAuthenticated && (
                    <>
                      <FlagButton contentType="report" contentId={report.id ?? 0} />
                      <BookmarkButton
                        itemId={report.id ?? 0}
                        bookmarkType={BookmarkType.Report}
                        isBookmarked={isBookmarked(report.id ?? 0, BookmarkType.Report)}
                        onToggle={toggleBookmark}
                      />
                    </>
                  )}
                </Stack>
              }
            />
          </Box>

          {/* Tabs */}
          <DetailTabs tabs={tabs} {...tabProps} />

          {/* Overview Tab Content */}
          {tabValue === 0 && (
            <Box
              sx={{
                display: 'flex',
                flexDirection: { xs: 'column', lg: 'row' },
                gap: 3,
              }}
            >
              {/* Statistics and Charts */}
              <Box sx={{ flex: 1 }}>
                {/* Overview Statistics */}
                <StatisticsCards cards={statsCards} columns={{ xs: 2, md: statsCards.length }} />

                {/* Charts */}
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
                    gap: 3,
                    mb: 3,
                  }}
                >
                  {/* Severity Breakdown Chart */}
                  <SeverityPieChart
                    legendBelow
                    data={severityChartData}
                    height={200}
                    title="Vulnerabilities by Severity"
                    emptyMessage="No vulnerability data available"
                    onItemClick={(item) =>
                      handleToggleFilter('severity', String(item.id), `${item.label} Severity`)
                    }
                  />

                  {/* Fix Status Chart */}
                  <SeverityPieChart
                    legendBelow
                    data={vulnCategoryData}
                    height={200}
                    title="Fix Status"
                    emptyMessage="No vulnerability data available"
                    onItemClick={(item) =>
                      handleToggleFilter('category', Number(item.id), item.label)
                    }
                  />
                </Box>

                {/* Vulnerabilities List */}
                <Card>
                  <CardContent>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        mb: 2,
                        flexWrap: 'wrap',
                        gap: 1,
                      }}
                    >
                      <Typography variant="h6" sx={{ fontWeight: 600 }}>
                        <BugReport sx={{ mr: 1, verticalAlign: 'middle' }} />
                        Vulnerabilities ({filteredVulnerabilities.length}
                        {activeFilter.type !== 'all' ? ` of ${vulnerabilities.length}` : ''})
                      </Typography>
                      {activeFilter.type !== 'all' && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Chip
                            label={`Filtered: ${activeFilter.label || activeFilter.type}`}
                            onDelete={handleClearFilter}
                            color="primary"
                            variant="outlined"
                            size="small"
                          />
                          <Button size="small" onClick={handleClearFilter}>
                            Clear Filter
                          </Button>
                        </Box>
                      )}
                    </Box>

                    {(severityChartData.length > 1 || tags.length > 1) && (
                      <Stack spacing={1} sx={{ mb: 2 }}>
                        <FilterChips
                          name="Severity"
                          chips={severityChartData.map(({ id, label, value }) => ({ id: String(id), label, count: value }))}
                          isOn={(severity) => activeFilter.type === 'severity' && activeFilter.value === severity}
                          onClick={({ id, label }) => handleToggleFilter('severity', id, `${label} Severity`)}
                        />
                        <FilterChips
                          name="Common issues"
                          chips={tags.map(([tag, count]) => ({ id: tag, label: tag, count }))}
                          isOn={(tag) => activeFilter.type === 'tag' && activeFilter.value === tag}
                          onClick={({ id }) => handleToggleFilter('tag', id, id)}
                        />
                      </Stack>
                    )}

                    {filteredVulnerabilities.length > 0 ? (
                      <List>
                        {filteredVulnerabilities.map((vulnerability, index) => (
                          <Box key={vulnerability.id} component="li">
                            <ListItem component="div" disablePadding>
                              <ListItemButton
                                component={RouterLink}
                                to={`/vulnerability/${vulnerability.id}`}
                                sx={{ px: 1, borderRadius: 1, color: 'text.primary' }}
                              >
                                <ListItemText
                                  disableTypography
                                  primary={
                                    <>
                                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 0.5 }}>
                                        <Chip
                                          label={vulnerability.severity}
                                          size="small"
                                          variant="outlined"
                                          sx={{ borderColor: getSeverityColor(vulnerability.severity), fontWeight: 600 }}
                                        />
                                        <Typography variant="body2">{statusLabel(vulnerability.category)}</Typography>
                                      </Box>
                                      <Typography variant="subtitle1" sx={{ fontWeight: 600, wordBreak: 'break-word' }}>
                                        {vulnerability.title}
                                      </Typography>
                                    </>
                                  }
                                  secondary={
                                    <Typography
                                      variant="body2"
                                      color="text.secondary"
                                      sx={{
                                        mt: 0.5,
                                        display: '-webkit-box',
                                        WebkitLineClamp: 2,
                                        WebkitBoxOrient: 'vertical',
                                        overflow: 'hidden',
                                        overflowWrap: 'anywhere',
                                      }}
                                    >
                                      {vulnerability.description?.replace(/[#*`]/g, '').substring(0, 300)}
                                    </Typography>
                                  }
                                />
                              </ListItemButton>
                            </ListItem>
                            {index < filteredVulnerabilities.length - 1 && <Divider />}
                          </Box>
                        ))}
                      </List>
                    ) : (
                      <Box sx={{ textAlign: 'center', py: 4 }}>
                        <Typography color="text.secondary" sx={{ mb: 1 }}>
                          {activeFilter.type !== 'all'
                            ? `No vulnerabilities found matching "${activeFilter.label || activeFilter.type}"`
                            : 'No vulnerabilities found in this report'}
                        </Typography>
                        {activeFilter.type !== 'all' && (
                          <Button variant="outlined" size="small" onClick={handleClearFilter}>
                            Show all vulnerabilities
                          </Button>
                        )}
                      </Box>
                    )}
                  </CardContent>
                </Card>
              </Box>

              {/* Sidebar */}
              <Box sx={{ flex: { lg: 0.4 }, minWidth: 0 }}>
                {protocol && (
                  <RelatedCard
                    icon={<Business sx={{ mr: 1, verticalAlign: 'middle' }} />}
                    title="Protocol"
                    entityType="protocol"
                    entity={protocol}
                    note={
                      company && (
                        <>
                          by{' '}
                          <Link component={RouterLink} to={`/company/${company.id}`} color="inherit">
                            {company.name}
                          </Link>
                        </>
                      )
                    }
                  />
                )}
                {protocol && protocolReports.length > 0 && (
                  <EntityListCard
                    title={`More audits of ${protocol.name}`}
                    headerIcon={<Assessment sx={{ mr: 1, verticalAlign: 'middle' }} />}
                    items={protocolReports}
                    entityType="report"
                    navigationPattern="/report/{id}"
                    maxItems={5}
                    renderSecondary={(r) => `${r.auditorName} · ${formatDateLong(r.date)}`}
                  />
                )}
                {auditor && (
                  <RelatedCard
                    icon={<Person sx={{ mr: 1, verticalAlign: 'middle' }} />}
                    title="Auditor"
                    entityType="auditor"
                    entity={auditor}
                  />
                )}
                {auditor && auditorReports.length > 0 && (
                  <EntityListCard
                    title={`More audits by ${auditor.name}`}
                    headerIcon={<Assessment sx={{ mr: 1, verticalAlign: 'middle' }} />}
                    items={auditorReports}
                    entityType="report"
                    navigationPattern="/report/{id}"
                    maxItems={5}
                    renderSecondary={(r) => `${r.protocolName} · ${formatDateLong(r.date)}`}
                  />
                )}
              </Box>
            </Box>
          )}

          {/* Discussion Tab Content */}
          {tabValue === 2 && (
            <DiscussionPanel
              entityType={CommentEntityType.Report}
              entityId={reportId}
            />
          )}

          {/* Second Tab - Full Report */}
          {tabValue === 1 && (
            <Box>
              <Card>
                <CardContent sx={{ p: 0 }}>
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      p: 2,
                      borderBottom: 1,
                      borderColor: 'divider',
                    }}
                  >
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>
                      Full Report (PDF)
                    </Typography>
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<GetApp />}
                      onClick={() => handleReportDownload(report.name, report.id)}
                    >
                      Download
                    </Button>
                  </Box>

                  <Box sx={{ height: '80vh', width: '100%' }}>
                    {pdfLoading ? (
                      <Box
                        sx={{
                          p: 4,
                          textAlign: 'center',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Box>
                          <CircularProgress size={60} sx={{ mb: 2 }} />
                          <Typography variant="h6" color="text.secondary">
                            Loading PDF...
                          </Typography>
                        </Box>
                      </Box>
                    ) : pdfLoadError ? (
                      <Box
                        sx={{
                          p: 4,
                          textAlign: 'center',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Box>
                          <Typography variant="h6" color="text.secondary" sx={{ mb: 2 }}>
                            Unable to Load PDF Preview
                          </Typography>
                          <Typography color="text.secondary" sx={{ mb: 3 }}>
                            The PDF preview failed to load. You can still download the report.
                          </Typography>
                          <Stack direction="row" spacing={2} sx={{ justifyContent: 'center' }}>
                            <Button
                              variant="contained"
                              color="primary"
                              startIcon={<GetApp />}
                              onClick={() => handleReportDownload(report.name, report.id)}
                            >
                              Download Report
                            </Button>
                            <Button variant="outlined" onClick={retryPdfLoad}>
                              Retry
                            </Button>
                          </Stack>
                        </Box>
                      </Box>
                    ) : pdfBlobUrl ? (
                      <iframe
                        src={`${pdfBlobUrl}#toolbar=1&navpanes=1&scrollbar=1`}
                        width="100%"
                        height="100%"
                        style={{
                          border: 'none',
                          borderRadius: 0,
                        }}
                        title="Report PDF Viewer"
                      />
                    ) : (
                      <Box
                        sx={{
                          p: 4,
                          textAlign: 'center',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Typography variant="h6" color="text.secondary">
                          Click on the &quot;Full Report (PDF)&quot; tab to load the document
                        </Typography>
                      </Box>
                    )}
                  </Box>
                </CardContent>
              </Card>
            </Box>
          )}
        </>
      )}
    </DetailPageLayout>
  );
};

interface FilterChip {
  id: string;
  label: string;
  count: number;
}

interface FilterChipsProps {
  name: string;
  chips: FilterChip[];
  isOn: (id: string) => boolean;
  onClick: (chip: FilterChip) => void;
}

const FilterChips: FC<FilterChipsProps> = ({ name, chips, isOn, onClick }) =>
  chips.length > 1 && (
    <Box role="group" aria-label={name} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
      <Typography variant="body2" color="text.secondary">
        {name}:
      </Typography>
      {chips.map((chip) => (
        <Chip
          key={chip.id}
          label={`${chip.label} (${chip.count})`}
          size="small"
          variant={isOn(chip.id) ? 'filled' : 'outlined'}
          color={isOn(chip.id) ? 'primary' : 'default'}
          aria-pressed={isOn(chip.id)}
          onClick={() => onClick(chip)}
        />
      ))}
    </Box>
  );

interface RelatedCardProps {
  icon: ReactNode;
  title: string;
  entityType: 'auditor' | 'protocol';
  entity: { id: number; name: string; description?: string; url?: string };
  note?: ReactNode;
}

/** The protocol or auditor of the report, with a link to its page. */
const RelatedCard: FC<RelatedCardProps> = ({ icon, title, entityType, entity, note }) => (
  <Card sx={{ mb: 3 }}>
    <CardContent>
      <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>
        {icon}
        {title}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <EntityAvatar
          entityType={entityType}
          entityId={entity.id}
          size="medium"
          fallbackText={entity.name}
          sx={{ mr: 2 }}
        />
        <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          <Link component={RouterLink} to={`/${entityType}/${entity.id}`} variant="subtitle1" color="inherit" sx={{ fontWeight: 600 }}>
            {entity.name}
          </Link>
          {note && (
            <Typography variant="body2" color="text.secondary">
              {note}
            </Typography>
          )}
        </Box>
      </Box>
      {entity.description && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{
            mt: 2,
            whiteSpace: 'pre-wrap',
            lineHeight: 1.6,
            display: '-webkit-box',
            WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {entity.description}
        </Typography>
      )}
      {entity.url && (
        <Button
          variant="outlined"
          color="inherit"
          size="small"
          startIcon={<OpenInNew />}
          href={entity.url}
          target="_blank"
          rel="noopener noreferrer"
          sx={{ mt: 2 }}
        >
          Website
        </Button>
      )}
    </CardContent>
  </Card>
);
