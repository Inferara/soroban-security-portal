import { FC } from 'react';
import { Chip, ChipProps } from '@mui/material';
import { getSeverityColor } from '../../../../utils/color-utils';

interface SeverityChipProps extends Omit<ChipProps, 'label' | 'sx'> {
  severity: string;
  /** False for an outline only: a filter that isn't on. */
  filled?: boolean;
}

export const SeverityChip: FC<SeverityChipProps> = ({ severity, filled = true, ...chip }) => {
  const color = getSeverityColor(severity);
  // Faint enough to read the text on it in both themes.
  const tint = `color-mix(in srgb, ${color} 45%, transparent)`;
  return (
    <Chip
      size="small"
      label={severity}
      {...chip}
      sx={{
        border: '1px solid',
        borderColor: color,
        backgroundColor: filled ? tint : 'transparent',
        color: 'text.primary',
        fontWeight: 600,
        '& .MuiChip-icon': { color: 'inherit' },
        '&.MuiChip-clickable:hover': { backgroundColor: tint },
        '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
      }}
    />
  );
};
