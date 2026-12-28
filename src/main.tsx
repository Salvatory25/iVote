import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { triggerSafeChunkReload } from '@/components/feedback/RouteErrorBoundary';
import '@/styles/index.css';

// Automatically recover when a new deployment invalidates cached lazy chunk filenames
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  triggerSafeChunkReload();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
