import { createRoot } from 'react-dom/client';
import { Suspense } from 'react';
import App from './App';
import { AnimatedLoadingScreen } from './components/loading-fallback';
import './index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js').catch(() => {});
  });
}

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <Suspense fallback={<AnimatedLoadingScreen />}>
      <App />
    </Suspense>
  );
}
