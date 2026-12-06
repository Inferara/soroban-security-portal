import { FC, ReactNode } from 'react';
import { Box, Link, Skeleton, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useTheme } from '../../../../contexts/ThemeContext';
import { formatDateLong } from '../../../../utils/date-utils';
import { SeverityDot } from './severity-dot';
import { useLatest } from './hooks';

interface Row {
  id: number;
  title: string;
  detail: string;
  severity?: string;
}

interface LatestListProps {
  title: string;
  /** Undefined while they load. */
  rows?: Row[];
  path: string;
  all: { to: string; label: string };
}

// Some are stored in lower case.
const capitalized = (text?: string) => text && text.charAt(0).toUpperCase() + text.slice(1);
const joined = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(' · ');

/** The newest critical and high findings, and the newest reports. */
export const Latest: FC = () => {
  const { findings, reports } = useLatest();

  return (
    <Box
      sx={{
        maxWidth: 1200,
        mx: 'auto',
        px: { xs: 2, md: 3 },
        display: 'grid',
        gap: { xs: 2, md: 3 },
        // Side by side from md up; one alone takes the whole width.
        gridAutoFlow: { xs: 'row', md: 'column' },
        gridAutoColumns: 'minmax(0, 1fr)',
      }}
    >
      <LatestList
        title="Latest critical and high findings"
        rows={findings?.map(f => ({ id: f.id, title: f.title, severity: f.severity, detail: joined(capitalized(f.severity), f.protocolName) }))}
        path="/vulnerability"
        all={{ to: '/vulnerabilities', label: 'All findings' }}
      />
      <LatestList
        title="Latest reports"
        rows={reports?.map(r => ({ id: r.id, title: r.name, detail: joined(r.auditorName, formatDateLong(r.date)) }))}
        path="/report"
        all={{ to: '/reports', label: 'All reports' }}
      />
    </Box>
  );
};

const LatestList: FC<LatestListProps> = ({ title, rows, path, all }) => {
  const { tokens } = useTheme();
  if (rows?.length === 0) return null;

  return (
    <Box
      component="section"
      aria-label={title}
      sx={{
        p: { xs: 2, md: 3 },
        borderRadius: 4,
        backgroundColor: tokens.surface,
        border: '1px solid',
        borderColor: tokens.surfaceBorder,
        boxShadow: tokens.surfaceShadow,
      }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 2, mb: 1 }}>
        <Typography variant="h6" component="h2" sx={{ fontWeight: 700 }}>
          {title}
        </Typography>
        <Link component={RouterLink} to={all.to} variant="body2" color="inherit">
          {all.label}
        </Link>
      </Box>
      <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }} aria-busy={!rows}>
        {rows
          ? rows.map(({ id, title, detail, severity }) => (
              <Item key={id}>
                <Box
                  component={RouterLink}
                  to={`${path}/${id}`}
                  sx={{
                    display: 'block',
                    px: 1,
                    py: 1.25,
                    borderRadius: 1,
                    color: 'text.primary',
                    textDecoration: 'none',
                    '&:hover': { backgroundColor: 'action.hover' },
                  }}
                >
                  <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{title}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {severity && <SeverityDot severity={severity} sx={{ mr: 0.75 }} />}
                    {detail}
                  </Typography>
                </Box>
              </Item>
            ))
          : Array.from({ length: 5 }, (_, i) => (
              <Item key={i}>
                <Box sx={{ px: 1, py: 1.25 }}>
                  <Skeleton width="80%" />
                  <Skeleton width="40%" />
                </Box>
              </Item>
            ))}
      </Box>
    </Box>
  );
};

const Item: FC<{ children: ReactNode }> = ({ children }) => (
  <Box component="li" sx={{ '& + &': { borderTop: '1px solid', borderColor: 'divider' } }}>
    {children}
  </Box>
);
