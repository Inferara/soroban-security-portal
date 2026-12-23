import { ReactNode, useState } from 'react';
import { Alert, Box, CircularProgress, InputAdornment, TextField, Typography } from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';

interface EntityDirectoryProps<T> {
  title: string;
  description: string;
  itemName: string;
  items: T[];
  loading: boolean;
  error: string | null;
  getKey: (item: T) => number | string;
  getSearchText: (item: T) => string;
  renderItem: (item: T) => ReactNode;
}

export function EntityDirectory<T>({
  title,
  description,
  itemName,
  items,
  loading,
  error,
  getKey,
  getSearchText,
  renderItem,
}: EntityDirectoryProps<T>) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLocaleLowerCase();
  const visibleItems = query
    ? items.filter((item) => getSearchText(item).toLocaleLowerCase().includes(query))
    : items;

  return (
    <Box sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 1, md: 2 }, py: { xs: 3, md: 5 } }}>
      <Typography component="h1" variant="h3" sx={{ fontWeight: 800, mb: 1 }}>
        {title}
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 4, maxWidth: 720 }}>
        {description}
      </Typography>

      <TextField
        fullWidth
        label={`Search ${itemName}`}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        sx={{ maxWidth: 520, mb: 3 }}
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchRoundedIcon /></InputAdornment> } }}
      />

      {error ? <Alert severity="error">{error}</Alert> : loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress aria-label={`Loading ${itemName}`} />
        </Box>
      ) : (
        <>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            {visibleItems.length} {query ? `of ${items.length} ` : ''}{itemName}
          </Typography>
          {visibleItems.length === 0 ? (
            <Typography color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
              {query ? `No ${itemName} match your search.` : `No ${itemName} are available yet.`}
            </Typography>
          ) : (
            <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' } }}>
              {visibleItems.map((item) => <Box key={getKey(item)} sx={{ minWidth: 0 }}>{renderItem(item)}</Box>)}
            </Box>
          )}
        </>
      )}
    </Box>
  );
}
