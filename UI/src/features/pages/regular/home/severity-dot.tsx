import { FC } from 'react';
import { Box, SxProps } from '@mui/material';
import { SeverityColors } from '../../../../contexts/ThemeContext';

/** A dot in the severity's color, to go beside its name. */
export const SeverityDot: FC<{ severity: string; sx?: SxProps }> = ({ severity, sx }) => (
  <Box
    component="span"
    sx={[
      {
        display: 'inline-block',
        width: 10,
        height: 10,
        borderRadius: '50%',
        backgroundColor: SeverityColors[severity.toLowerCase()] ?? 'text.disabled',
      },
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}
  />
);
