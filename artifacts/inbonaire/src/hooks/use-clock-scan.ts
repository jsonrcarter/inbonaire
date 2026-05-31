import { useState, useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';

export interface ClockScanResult {
  action: 'CLOCK_IN' | 'CLOCK_OUT';
  message: string;
  session?: {
    id: number;
    clockInTime?: string;
  };
  businessName?: string;
  portalAccess?: boolean;
  totalMinutes?: number;
}

export interface OrphanedSessionData {
  sessionId: number;
  clockedInAt: string;
  businessName: string;
  message: string;
}

export type ClockScanState =
  | 'idle'
  | 'processing'
  | 'success-in'
  | 'success-out'
  | 'error'
  | 'orphaned-session';

export function useClockScan(onClose?: () => void) {
  const [state, setState] = useState<ClockScanState>('idle');
  const [result, setResult] = useState<ClockScanResult | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [orphanedData, setOrphanedData] = useState<OrphanedSessionData | null>(null);
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const [isResolvingOrphan, setIsResolvingOrphan] = useState(false);

  const clockScanMutation = useMutation({
    mutationFn: async (token: string) => {
      const response = await fetch('/api/teams/clock-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token }),
      });
      const data = await response.json();
      if (!response.ok) {
        const err = new Error(data.message || data.error || 'Scan failed') as Error & { code?: string; sessionData?: OrphanedSessionData };
        err.code = data.error;
        err.sessionData = data;
        throw err;
      }
      return data as ClockScanResult;
    },
    onSuccess: (data) => {
      if (data.action === 'CLOCK_IN') {
        setState('success-in');
      } else {
        setState('success-out');
      }
      setResult(data);
      queryClient.invalidateQueries({ queryKey: ['/api/teams/clock-status'] });
    },
    onError: (error: unknown) => {
      const typedErr = error as Error & { code?: string; sessionData?: OrphanedSessionData };
      if (typedErr.code === 'ORPHANED_SESSION' && typedErr.sessionData) {
        setOrphanedData(typedErr.sessionData);
        setState('orphaned-session');
        return;
      }
      setErrorMessage(typedErr.message || 'An error occurred. Please try again.');
      setState('error');
    },
  });

  const performClockScan = useCallback((token: string) => {
    setPendingToken(token);
    setState('processing');
    clockScanMutation.mutate(token);
  }, [clockScanMutation]);

  const handleEndOrphanedShiftAndRetry = useCallback(async () => {
    if (!orphanedData) return;
    setIsResolvingOrphan(true);
    try {
      const res = await fetch('/api/teams/orphaned-session/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'end_shift' }),
      });
      if (!res.ok) {
        const data = await res.json();
        setErrorMessage(data.error || 'Failed to end previous shift. Please try again.');
        setState('error');
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['/api/teams/clock-status'] });
      if (pendingToken) {
        setState('processing');
        setOrphanedData(null);
        clockScanMutation.mutate(pendingToken);
      } else {
        reset();
      }
    } catch {
      setErrorMessage('Failed to end previous shift. Please try again.');
      setState('error');
    } finally {
      setIsResolvingOrphan(false);
    }
  }, [orphanedData, pendingToken, clockScanMutation]);

  const handleResumeOrphanedShift = useCallback(async () => {
    if (!orphanedData) return;
    setIsResolvingOrphan(true);
    try {
      await fetch('/api/teams/orphaned-session/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'resume' }),
      });
      queryClient.invalidateQueries({ queryKey: ['/api/teams/clock-status'] });
    } catch {
    } finally {
      setIsResolvingOrphan(false);
      onClose?.();
    }
  }, [orphanedData, onClose]);

  const reset = useCallback(() => {
    setState('idle');
    setResult(null);
    setErrorMessage('');
    setOrphanedData(null);
    setPendingToken(null);
    clockScanMutation.reset();
  }, [clockScanMutation]);

  return {
    state,
    result,
    errorMessage,
    orphanedData,
    isResolvingOrphan,
    performClockScan,
    handleEndOrphanedShiftAndRetry,
    handleResumeOrphanedShift,
    reset,
  };
}
