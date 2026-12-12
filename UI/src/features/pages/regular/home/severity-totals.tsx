import { FC } from 'react';
import { Box, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useTheme } from '../../../../contexts/ThemeContext';
import { VulnerabilityStatisticsState } from './hooks';
import { SeverityDot } from './severity-dot';

const SEVERITIES = ['Critical', 'High', 'Medium', 'Low', 'Note'] as const;

/** How many findings of each severity there are, each a link to them. */
export const SeverityTotals: FC<Pick<VulnerabilityStatisticsState, 'statistics' | 'loading'>> = ({ statistics, loading }) => {
  const { tokens } = useTheme();
  const loaded = statistics.total > 0;
  if (!loaded && !loading) return null;

  return (
    <Box
      component="nav"
      aria-label="Findings by severity"
      sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
        mt: { xs: 4, md: 5 },
        width: '100%',
        boxSizing: 'border-box',
        maxWidth: 640,
        borderRadius: 4,
        overflow: 'hidden',
        backgroundColor: tokens.surface,
        border: '1px solid',
        borderColor: tokens.surfaceBorder,
        backdropFilter: 'blur(8px)',
        // It keeps its place while it loads, so that nothing moves when the numbers come.
        visibility: loaded ? 'visible' : 'hidden',
      }}
    >
      {SEVERITIES.map((severity) => (
        <Box
          key={severity}
          component={RouterLink}
          to={`/vulnerabilities?severity=${severity}`}
          sx={{
            py: 1.5,
            textAlign: 'center',
            color: 'text.primary',
            textDecoration: 'none',
            '&:hover, &:focus-visible': { backgroundColor: 'action.hover' },
            '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
            '& + &': { borderLeft: '1px solid', borderColor: tokens.surfaceBorder },
          }}
        >
          <Typography component="span" sx={{ display: 'block', fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 800, lineHeight: 1.2 }}>
            {statistics[severity.toLowerCase() as Lowercase<typeof severity>]}
          </Typography>
          <Typography component="span" sx={{ fontSize: { xs: '0.75rem', sm: '0.875rem' }, color: 'text.secondary' }}>
            <SeverityDot severity={severity} sx={{ mr: 0.5, width: 8, height: 8 }} />
            {severity}
          </Typography>
        </Box>
      ))}
    </Box>
  );
};
