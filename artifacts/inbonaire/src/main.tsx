// ⚠️  Sentry must be imported before React or App so it instruments the page load.
import { Sentry } from "./instrument";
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
    <Sentry.ErrorBoundary
      fallback={({ error, resetError }) => (
        <div
          role="alert"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100vh',
            padding: '2rem',
            textAlign: 'center',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <h1 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>Something went wrong</h1>
          <p style={{ color: '#666', marginBottom: '1.5rem' }}>
            {(error as Error)?.message || 'An unexpected error occurred.'}
          </p>
          <button
            onClick={resetError}
            style={{
              padding: '0.5rem 1.5rem',
              background: '#2563eb',
              color: '#fff',
              border: 'none',
              borderRadius: '0.375rem',
              cursor: 'pointer',
              fontSize: '1rem',
            }}
          >
            Try again
          </button>
        </div>
      )}
    >
      <Suspense fallback={<AnimatedLoadingScreen />}>
        <App />
      </Suspense>
    </Sentry.ErrorBoundary>
  );
}
