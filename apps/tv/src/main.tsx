import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { isAndroid } from './platform';
import './styles.css';

const root = document.getElementById('root')!;

if (isAndroid) {
  document.documentElement.classList.add('firetv');
} else {
  // Browser: fit the 1920×1080 stage into the window.
  const fit = () => {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    root.style.transform = `scale(${s})`;
  };
  fit();
  addEventListener('resize', fit);
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
