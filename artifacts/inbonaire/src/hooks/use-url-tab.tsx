import { useSyncExternalStore } from 'react';

const EVENT_NAME = 'urlchange';

const _originalPushState = history.pushState.bind(history);
const _originalReplaceState = history.replaceState.bind(history);

history.pushState = function(...args) {
  _originalPushState(...args);
  window.dispatchEvent(new Event(EVENT_NAME));
};

history.replaceState = function(...args) {
  _originalReplaceState(...args);
  window.dispatchEvent(new Event(EVENT_NAME));
};

function getTabFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  return params.get('tab') || 'overview';
}

function subscribe(callback: () => void): () => void {
  window.addEventListener('popstate', callback);
  window.addEventListener(EVENT_NAME, callback);
  return () => {
    window.removeEventListener('popstate', callback);
    window.removeEventListener(EVENT_NAME, callback);
  };
}

export function useUrlTab(): string {
  return useSyncExternalStore(subscribe, getTabFromUrl, getTabFromUrl);
}
