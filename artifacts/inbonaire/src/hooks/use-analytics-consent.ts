import { useState, useEffect } from "react";
import { getConsentChoices } from "@/components/cookie-consent-banner";

interface AnalyticsConsentState {
  analyticsAllowed: boolean;
  marketingAllowed: boolean;
  consentDecided: boolean;
}

/**
 * Hook that reads the user's cookie consent choices and returns whether
 * analytics and marketing tracking are permitted. Use this to gate any
 * third-party analytics, tracking pixels, or event reporting.
 *
 * Example:
 *   const { analyticsAllowed } = useAnalyticsConsent();
 *   if (analyticsAllowed) initGoogleAnalytics();
 */
export function useAnalyticsConsent(): AnalyticsConsentState {
  const [state, setState] = useState<AnalyticsConsentState>(() => {
    const choices = getConsentChoices();
    return {
      analyticsAllowed: choices?.analytics ?? false,
      marketingAllowed: choices?.marketing ?? false,
      consentDecided: choices !== null,
    };
  });

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key === "inbonaire_cookie_consent_v2") {
        const choices = getConsentChoices();
        setState({
          analyticsAllowed: choices?.analytics ?? false,
          marketingAllowed: choices?.marketing ?? false,
          consentDecided: choices !== null,
        });
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return state;
}
