import { FC, useEffect, useState } from 'react';
import { Box, Card, CardActionArea, CardContent, Divider, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import ReactGA from 'react-ga4';
import { EntityAvatar } from '../../../../components/EntityAvatar';
import { EntityDirectory } from '../../../../components/directory/EntityDirectory';
import { RatingStars } from '../../../../components/ratings/RatingStars';
import {
  getAuditorListDataCall,
  getRatingSummaryCall,
  getReportsCall,
  getVulnerabilitiesTotalCall,
} from '../../../../api/soroban-security-portal/soroban-security-portal-api';
import { AuditorItem } from '../../../../api/soroban-security-portal/models/auditor';
import { RatingEntityType, RatingSummary } from '../../../../api/soroban-security-portal/models/rating';

interface AuditorMetrics {
  findings: number | null;
  rating: RatingSummary | null;
}

const Metric: FC<{ label: string; value: number | string }> = ({ label, value }) => (
  <Box>
    <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{value}</Typography>
    <Typography variant="body2" color="text.secondary">{label}</Typography>
  </Box>
);

export const Auditors: FC = () => {
  const [auditors, setAuditors] = useState<AuditorItem[]>([]);
  const [reportCounts, setReportCounts] = useState<Record<number, number> | null>(null);
  const [metrics, setMetrics] = useState<Record<number, AuditorMetrics>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ReactGA.send({ hitType: 'pageview', page: '/auditors', title: 'Auditors Page' });
    let active = true;

    const load = async () => {
      try {
        const list = await getAuditorListDataCall();
        if (!active) return;
        setAuditors([...list].sort((a, b) => a.name.localeCompare(b.name)));
        setLoading(false);

        void getReportsCall().then((reports) => {
          if (!active) return;
          const counts: Record<number, number> = {};
          for (const report of reports) counts[report.auditorId] = (counts[report.auditorId] ?? 0) + 1;
          setReportCounts(counts);
        }).catch(() => { /* Leave counts unavailable if the reports request fails. */ });

        const entries = await Promise.all(list.map(async (auditor) => {
          const [findings, rating] = await Promise.allSettled([
            getVulnerabilitiesTotalCall({ auditorIds: [auditor.id] }),
            getRatingSummaryCall(RatingEntityType.Auditor, auditor.id),
          ]);
          return [auditor.id, {
            findings: findings.status === 'fulfilled' ? findings.value : null,
            rating: rating.status === 'fulfilled' ? rating.value : null,
          }] as const;
        }));
        if (active) setMetrics(Object.fromEntries(entries));
      } catch {
        if (active) {
          setError('Could not load the auditors. Please try again later.');
          setLoading(false);
        }
      }
    };

    void load();
    return () => { active = false; };
  }, []);

  return (
    <EntityDirectory
      title="Auditors"
      description="Explore the auditors behind security reports and findings across the Stellar ecosystem."
      itemName="auditors"
      items={auditors}
      loading={loading}
      error={error}
      getKey={(auditor) => auditor.id}
      getSearchText={(auditor) => `${auditor.name} ${auditor.description ?? ''}`}
      renderItem={(auditor) => {
        const rating = metrics[auditor.id]?.rating;
        const hasRating = rating != null && rating.totalReviews > 0;
        return (
          <Card variant="outlined" sx={{ height: '100%', borderRadius: 3 }}>
            <CardActionArea component={RouterLink} to={`/auditor/${auditor.id}`} sx={{ height: '100%' }}>
              <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                  <EntityAvatar entityType="auditor" entityId={auditor.id} size="large" fallbackText={auditor.name} alt={`${auditor.name} logo`} />
                  <Typography variant="h6" component="h2" sx={{ fontWeight: 700 }}>{auditor.name}</Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ minHeight: 40 }}>
                  {auditor.description || 'View auditor profile and reports.'}
                </Typography>
                <Divider />
                <Stack direction="row" spacing={4} sx={{ mt: 'auto' }}>
                  <Metric label="Reports" value={reportCounts === null ? '—' : (reportCounts[auditor.id] ?? 0)} />
                  <Metric label="Findings" value={metrics[auditor.id]?.findings ?? '—'} />
                </Stack>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <RatingStars value={hasRating ? rating.averageScore : 0} precision={0.1} size="small" readOnly />
                  <Typography variant="body2" color="text.secondary">
                    {hasRating ? `${rating.averageScore.toFixed(1)} (${rating.totalReviews})` : rating === undefined ? 'Loading rating' : rating === null ? 'Rating unavailable' : 'No ratings yet'}
                  </Typography>
                </Stack>
              </CardContent>
            </CardActionArea>
          </Card>
        );
      }}
    />
  );
};
