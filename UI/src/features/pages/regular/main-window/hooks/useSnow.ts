import { useState } from 'react';

const STORAGE_KEY = 'snow';

/** Falling snow over the portal: off until somebody turns it on, then remembered in this browser. */
export const useSnow = () => {
  const [snowing, setSnowing] = useState(() => localStorage.getItem(STORAGE_KEY) === 'on');

  const toggleSnow = () => {
    localStorage.setItem(STORAGE_KEY, snowing ? 'off' : 'on');
    setSnowing(!snowing);
  };

  return { snowing, toggleSnow };
};
