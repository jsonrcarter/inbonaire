import { createRoot } from 'react-dom/client';
import { Suspense } from 'react';
import App from './App';
import { AnimatedLoadingScreen } from './components/loading-fallback';
import './index.css';

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <Suspense fallback={<AnimatedLoadingScreen />}>
      <App />
    </Suspense>
  );
}
