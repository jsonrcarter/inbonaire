import { useState, useEffect, useCallback, useRef } from 'react';

function buildKey(userId: number, formType: string): string {
  return `draft_${userId}_${formType}`;
}

interface UseDraftStateOptions<T> {
  userId: number | undefined;
  formType: string;
  isOpen: boolean;
  onRestore?: (draft: Partial<T>) => void;
}

interface UseDraftStateReturn<T> {
  hasDraft: boolean;
  saveDraft: (data: Partial<T>) => void;
  clearDraft: () => void;
}

function hasUserContent(data: Record<string, unknown>): boolean {
  return Object.values(data).some((v) => {
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'string') return v.trim().length > 0;
    return false;
  });
}

export function useDraftState<T extends Record<string, unknown>>(
  options: UseDraftStateOptions<T>
): UseDraftStateReturn<T> {
  const { userId, formType, isOpen, onRestore } = options;
  const key = userId != null && userId > 0 ? buildKey(userId, formType) : null;
  const [hasDraft, setHasDraft] = useState(false);
  const restoredRef = useRef(false);

  const saveDraft = useCallback(
    (data: Partial<T>) => {
      if (!key) return;
      try {
        if (hasUserContent(data as Record<string, unknown>)) {
          localStorage.setItem(key, JSON.stringify(data));
          setHasDraft(true);
        }
      } catch {
        // ignore storage errors
      }
    },
    [key]
  );

  const clearDraft = useCallback(() => {
    if (!key) return;
    localStorage.removeItem(key);
    setHasDraft(false);
  }, [key]);

  useEffect(() => {
    if (!isOpen) {
      restoredRef.current = false;
      return;
    }
    if (!key || restoredRef.current) return;
    restoredRef.current = true;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const draft = JSON.parse(raw) as Partial<T>;
      if (hasUserContent(draft as Record<string, unknown>)) {
        setHasDraft(true);
        onRestore?.(draft);
      }
    } catch {
      // ignore parse errors
    }
  }, [isOpen, key]);

  return { hasDraft, saveDraft, clearDraft };
}
