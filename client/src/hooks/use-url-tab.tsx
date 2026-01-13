import { useSyncExternalStore, useCallback } from 'react';

function getTabFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  return params.get('tab') || 'overview';
}

function subscribe(callback: () => void): () => void {
  const handleChange = () => callback();
  
  window.addEventListener('popstate', handleChange);
  
  const originalPushState = history.pushState;
  const originalReplaceState = history.replaceState;
  
  history.pushState = function(...args) {
    originalPushState.apply(this, args);
    handleChange();
  };
  
  history.replaceState = function(...args) {
    originalReplaceState.apply(this, args);
    handleChange();
  };
  
  return () => {
    window.removeEventListener('popstate', handleChange);
    history.pushState = originalPushState;
    history.replaceState = originalReplaceState;
  };
}

export function useUrlTab(): string {
  return useSyncExternalStore(subscribe, getTabFromUrl, getTabFromUrl);
}
