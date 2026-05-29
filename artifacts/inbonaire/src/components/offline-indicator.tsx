import { useState, useEffect, useCallback } from "react";
import { WifiOff, Wifi, RefreshCw } from "lucide-react";

type NetworkState = "online" | "offline" | "reconnecting";

export function OfflineIndicator() {
  const [state, setState] = useState<NetworkState>(navigator.onLine ? "online" : "offline");
  const [visible, setVisible] = useState(!navigator.onLine);

  const handleOnline = useCallback(() => {
    setState("reconnecting");
    setVisible(true);
    // Brief "reconnecting" state before clearing
    const t = setTimeout(() => {
      setState("online");
      // Auto-hide the "back online" confirmation after 2.5s
      const t2 = setTimeout(() => setVisible(false), 2500);
      return () => clearTimeout(t2);
    }, 800);
    return () => clearTimeout(t);
  }, []);

  const handleOffline = useCallback(() => {
    setState("offline");
    setVisible(true);
  }, []);

  useEffect(() => {
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [handleOnline, handleOffline]);

  if (!visible) return null;

  if (state === "online") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed top-0 left-0 right-0 z-[100] bg-green-600 text-white px-4 py-2 text-center text-sm font-medium flex items-center justify-center gap-2 shadow-lg animate-in slide-in-from-top-2 duration-300"
      >
        <Wifi className="h-4 w-4" />
        <span>You're back online.</span>
      </div>
    );
  }

  if (state === "reconnecting") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed top-0 left-0 right-0 z-[100] bg-amber-500 text-white px-4 py-2 text-center text-sm font-medium flex items-center justify-center gap-2 shadow-lg"
      >
        <RefreshCw className="h-4 w-4 animate-spin" />
        <span>Reconnecting…</span>
      </div>
    );
  }

  // Offline state — persistent banner with retry
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed top-0 left-0 right-0 z-[100] bg-red-600 text-white px-4 py-2 text-center text-sm font-medium flex items-center justify-center gap-3 shadow-lg"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>You're offline. Some features may be unavailable.</span>
      <button
        onClick={() => window.location.reload()}
        className="ml-2 underline hover:no-underline text-white/90 hover:text-white text-xs font-normal"
        aria-label="Retry connection"
      >
        Retry
      </button>
    </div>
  );
}
