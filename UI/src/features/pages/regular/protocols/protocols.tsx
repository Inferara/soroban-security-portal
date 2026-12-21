import { FC, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  InputAdornment,
  Autocomplete,
  Chip,
  Button,
  Stack,
  CircularProgress,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import SwapVertIcon from '@mui/icons-material/SwapVert';
import { useNavigate } from 'react-router-dom';
import ReactGA from 'react-ga4';
import { useProtocols } from './hooks/protocols.hook';
import { CompanyItem } from '../../../../api/soroban-security-portal/models/company';
import { EntityAvatar } from '../../../../components/EntityAvatar';
import { useTheme } from '../../../../contexts/ThemeContext';

type SortBy = 'name' | 'reports' | 'findings';

export const Protocols: FC = () => {
  const navigate = useNavigate();
  const { themeMode } = useTheme();
  const { items, loading, error, companies } = useProtocols();

  const [searchText, setSearchText] = useState('');
  const [company, setCompany] = useState<CompanyItem | null>(null);
  const [sortBy, setSortBy] = useState<SortBy>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  useEffect(() => {
    ReactGA.send({ hitType: 'pageview', page: '/protocols', title: 'Protocols Page' });
  }, []);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    let list = items.filter((it) => {
      const matchesSearch =
        !q ||
        it.protocol.name.toLowerCase().includes(q) ||
        it.companyName.toLowerCase().includes(q);
      const matchesCompany = !company || it.protocol.companyId === company.id;
      return matchesSearch && matchesCompany;
    });

    list = [...list].sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'name') {
        cmp = a.protocol.name.localeCompare(b.protocol.name);
      } else if (sortBy === 'reports') {
        cmp = a.reportsCount - b.reportsCount;
      } else {
        cmp = a.vulnerabilitiesCount - b.vulnerabilitiesCount;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [items, searchText, company, sortBy, sortDir]);

  const toggleSort = (next: SortBy) => {
    if (sortBy === next) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(next);
      setSortDir(next === 'name' ? 'asc' : 'desc');
    }
  };

  return (
    <Box sx={{ padding: '24px' }}>
      <Box sx={{ mb: 3, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField
          size="small"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search protocols or companies"
          sx={{ minWidth: { xs: 260, sm: 340, md: 420 } }}
          slotProps={{
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  <SearchIcon />
                </InputAdornment>
              ),
            },
          }}
        />
        <Autocomplete
          options={companies}
          value={company}
          onChange={(_, newValue) => setCompany(newValue as CompanyItem | null)}
          getOptionLabel={(option) => (option as CompanyItem).name}
          renderInput={(params) => (
            <TextField {...params} label="Company" size="small" sx={{ minWidth: 260 }} />
          )}
          renderValue={(selected) =>
            selected ? (
              <Chip
                label={(selected as CompanyItem).name}
                size="small"
                sx={{ bgcolor: '#2b7fa2', color: '#F2F2F2' }}
              />
            ) : null
          }
          clearOnEscape
        />
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="body2" color="text.secondary">Sort by</Typography>
          <Button
            size="small"
            variant={sortBy === 'name' ? 'contained' : 'outlined'}
            onClick={() => toggleSort('name')}
            endIcon={sortBy === 'name' ? <SwapVertIcon sx={{ transform: sortDir === 'asc' ? 'rotate(180deg)' : 'none' }} /> : undefined}
          >
            Name
          </Button>
          <Button
            size="small"
            variant={sortBy === 'reports' ? 'contained' : 'outlined'}
            onClick={() => toggleSort('reports')}
            endIcon={sortBy === 'reports' ? <SwapVertIcon sx={{ transform: sortDir === 'asc' ? 'rotate(180deg)' : 'none' }} /> : undefined}
          >
            Reports
          </Button>
          <Button
            size="small"
            variant={sortBy === 'findings' ? 'contained' : 'outlined'}
            onClick={() => toggleSort('findings')}
            endIcon={sortBy === 'findings' ? <SwapVertIcon sx={{ transform: sortDir === 'asc' ? 'rotate(180deg)' : 'none' }} /> : undefined}
          >
            Findings
          </Button>
        </Stack>
      </Box>

      <Typography
        variant="h3"
        sx={{ fontWeight: 600, pb: 3, mb: 1, color: themeMode === 'light' ? '#1A1A1A' : '#F2F2F2' }}
      >
        PROTOCOLS
      </Typography>

      {loading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      )}

      {error && !loading && (
        <Typography color="error" sx={{ py: 4 }}>{error}</Typography>
      )}

      {!loading && !error && filtered.length === 0 && (
        <Typography color="text.secondary" sx={{ py: 4 }}>No protocols found.</Typography>
      )}

      {!loading && !error && filtered.length > 0 && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: 3,
            pb: 3,
          }}
        >
          {filtered.map(({ protocol, companyName, reportsCount, vulnerabilitiesCount }) => (
            <Card
              key={protocol.id}
              onMouseMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
                e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
              }}
              onClick={() => navigate(`/protocol/${protocol.id}`)}
              sx={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                borderRadius: '20px',
                backgroundColor: themeMode === 'light' ? '#fafafa' : '#13131c',
                border: '1px solid',
                borderColor: 'divider',
                position: 'relative',
                overflow: 'hidden',
                cursor: 'pointer',
                transition: 'transform .25s ease, box-shadow .25s ease, border-color .25s ease',
                '&::after': {
                  content: '""',
                  position: 'absolute',
                  inset: 0,
                  borderRadius: 'inherit',
                  background: 'radial-gradient(240px circle at var(--mx, 50%) var(--my, 0%), rgba(212,162,60,0.18), transparent 60%)',
                  opacity: 0,
                  transition: 'opacity .25s ease',
                  pointerEvents: 'none',
                  zIndex: 2,
                },
                '&:hover': {
                  transform: 'translateY(-4px)',
                  borderColor: 'rgba(212,162,60,0.55)',
                  boxShadow: '0 0 0 1px rgba(212,162,60,0.35), 0 14px 40px rgba(45,78,255,0.25)',
                  '@media (prefers-reduced-motion: reduce)': { transform: 'none' },
                },
                '&:hover::after': { opacity: 1 },
              }}
            >
              <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <EntityAvatar
                    entityType="protocol"
                    entityId={protocol.id}
                    size={64}
                    fallbackText={protocol.name}
                  />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography
                      variant="h6"
                      sx={{
                        fontWeight: 700,
                        lineHeight: 1.2,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                      }}
                      title={protocol.name}
                    >
                      {protocol.name}
                    </Typography>
                    {companyName && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }} noWrap title={companyName}>
                        {companyName}
                      </Typography>
                    )}
                  </Box>
                </Box>

                <Stack direction="row" spacing={1} sx={{ mt: 'auto', pt: 1, flexWrap: 'wrap' }}>
                  <Chip
                    size="small"
                    label={`${reportsCount} ${reportsCount === 1 ? 'report' : 'reports'}`}
                    sx={{ fontWeight: 600 }}
                  />
                  <Chip
                    size="small"
                    label={`${vulnerabilitiesCount} ${vulnerabilitiesCount === 1 ? 'finding' : 'findings'}`}
                    sx={{ fontWeight: 600 }}
                  />
                </Stack>
              </CardContent>
            </Card>
          ))}
        </Box>
      )}
    </Box>
  );
};
