import { FC } from 'react';
import Box from '@mui/material/Box';
import { useTheme } from '../../../../../contexts/ThemeContext';
import { useReducedMotion } from '../../../../../hooks/useReducedMotion';

// Looks random, but is the same each time.
const scatter = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const FLAKES = Array.from({ length: 70 }, (_, i) => {
  const seconds = 9 + scatter(i, 1) * 10;
  return {
    left: `${scatter(i, 2) * 100}%`,
    top: `${scatter(i, 3) * 100}%`,
    size: 3 + scatter(i, 4) * 5,
    opacity: 0.45 + scatter(i, 5) * 0.4,
    duration: `${seconds}s`,
    // Negative, so that the snow already fills the screen when it starts.
    delay: `-${scatter(i, 6) * seconds}s`,
  };
});

/** Snow over the whole window. It never takes a click, and it stays still when the system asks for reduced motion. */
export const Snow: FC = () => {
  const { themeMode } = useTheme();
  const reduced = useReducedMotion();

  return (
    <Box
      aria-hidden
      data-testid="snow"
      sx={{
        position: 'fixed',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        // Above the page, below the top bar, menus and dialogs.
        zIndex: (theme) => theme.zIndex.appBar - 1,
        '& span': {
          position: 'absolute',
          borderRadius: '50%',
          // White can't be seen on the light theme.
          backgroundColor: themeMode === 'dark' ? '#fff' : '#7fa6dc',
        },
        '@keyframes snowFall': {
          '0%': { transform: 'translate3d(0, -2vh, 0)' },
          '50%': { transform: 'translate3d(24px, 50vh, 0)' },
          '100%': { transform: 'translate3d(0, 102vh, 0)' },
        },
      }}
    >
      {FLAKES.map(({ left, top, size, opacity, duration, delay }, i) => (
        <span
          key={i}
          style={{
            left,
            top: reduced ? top : 0,
            width: size,
            height: size,
            opacity,
            animation: reduced ? 'none' : `snowFall ${duration} linear ${delay} infinite`,
          }}
        />
      ))}
    </Box>
  );
};
