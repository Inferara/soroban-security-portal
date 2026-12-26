import { FC } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Theme } from '@mui/material/styles';

export const ROLES_SECTION_ID = 'roles';

type Permission = 'read' | 'download' | 'create' | 'approve';

const PERMISSION_COLUMNS: { key: Permission; label: string }[] = [
  { key: 'read', label: 'Read' },
  { key: 'download', label: 'Download' },
  { key: 'create', label: 'Create / Edit' },
  { key: 'approve', label: 'Approve' },
];

const ROLES: { name: string; permissions: Permission[]; description: string }[] = [
  {
    name: 'Guest',
    permissions: ['read', 'download'],
    description: 'Everyone can read the portal and download approved reports, without logging in',
  },
  {
    name: 'User (logged in)',
    permissions: ['read', 'download'],
    description: 'Logged-in users can also comment, rate, and keep bookmarks and private notes',
  },
  {
    name: 'Contributor',
    permissions: ['read', 'download', 'create'],
    description: 'Contributors are SCF Navigators and SCF Projects (see the handbook) or those who expressed interest in contributing',
  },
  {
    name: 'Moderator',
    permissions: ['read', 'download', 'create', 'approve'],
    description: 'Granted to SCF Pilots and active community members who are looking after the content integrity and quality',
  },
];

const cell = { p: 1, borderBottom: '1px solid', borderColor: 'divider' } as const;

export const RolesBreakdown: FC = () => {
  const isCompact = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'));

  return (
    <Box
      component="section"
      id={ROLES_SECTION_ID}
      aria-labelledby="roles-heading"
      // The app bar is fixed, so keep the heading clear of it when the page jumps here.
      sx={{ scrollMarginTop: { xs: 72, sm: 88 } }}
    >
      <Typography id="roles-heading" variant="h5" component="h3" sx={{ pt: 2 }}>
        Roles breakdown
      </Typography>
      <Typography variant="body1" component="div" sx={{ pt: 2 }}>
        Roles are granted automatically according to the{' '}
        <a
          href="https://stellarcommunityfund.gitbook.io/scf-handbook/governance/verified-members/how-to-become-verified"
          target="_blank"
          rel="noopener noreferrer"
        >
          Stellar Community Fund Handbook
        </a>
        . Each role has the permissions of the one above it.
      </Typography>

      {isCompact ? (
        <Stack component="dl" sx={{ pt: 2, m: 0, textAlign: 'left' }}>
          {ROLES.map((role) => (
            <Box key={role.name} sx={{ ...cell, py: 2 }}>
              <Typography component="dt" sx={{ fontWeight: 600 }}>{role.name}</Typography>
              <Box component="dd" sx={{ m: 0, pt: 0.5 }}>
                <Typography variant="body2">{role.permissions.join(', ')}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ pt: 0.5 }}>{role.description}</Typography>
              </Box>
            </Box>
          ))}
        </Stack>
      ) : (
        <Box sx={{ overflowX: 'auto', pt: 2 }}>
          <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <Box component="thead">
              <Box component="tr">
                <Box component="th" scope="col" sx={cell}>Role</Box>
                {PERMISSION_COLUMNS.map((column) => (
                  <Box component="th" scope="col" key={column.key} sx={{ ...cell, textAlign: 'center' }}>{column.label}</Box>
                ))}
                <Box component="th" scope="col" sx={cell}>Description</Box>
              </Box>
            </Box>
            <Box component="tbody">
              {ROLES.map((role) => (
                <Box component="tr" key={role.name}>
                  <Box component="th" scope="row" sx={{ ...cell, fontWeight: 'normal' }}>{role.name}</Box>
                  {PERMISSION_COLUMNS.map((column) => {
                    const allowed = role.permissions.includes(column.key);
                    return (
                      <Box component="td" key={column.key} sx={{ ...cell, textAlign: 'center' }}>
                        <span role="img" aria-label={allowed ? 'Yes' : 'No'}>{allowed ? '✅' : '❌'}</span>
                      </Box>
                    );
                  })}
                  <Box component="td" sx={{ ...cell, width: '40%' }}>{role.description}</Box>
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
      )}
    </Box>
  );
};
