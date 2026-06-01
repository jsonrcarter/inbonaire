import { useState, useEffect, type ReactNode, type CSSProperties } from "react";
import { Link } from "wouter";
import { ChevronDown, ChevronUp } from "lucide-react";

const CONSENT_KEY = "inbonaire_cookie_consent_v2";

// EU/EEA language prefixes that trigger GDPR cookie consent requirements.
// https://en.wikipedia.org/wiki/European_Economic_Area#Member_states
const EU_EEA_PREFIXES = new Set([
  "bg", "cs", "da", "de", "el", "en-gb", "et", "fi", "fr", "ga", "hr",
  "hu", "it", "lt", "lv", "mt", "nl", "pl", "pt", "ro", "sk", "sl",
  "sv", "is", "lb", "nb", "nn", "no",
]);

function requiresConsentBanner(): boolean {
  if (import.meta.env.VITE_FORCE_COOKIE_CONSENT === "true") return true;
  const lang = (navigator.language || "").toLowerCase();
  const prefix = lang.split("-").slice(0, 2).join("-");
  const primary = lang.split("-")[0];
  return EU_EEA_PREFIXES.has(prefix) || EU_EEA_PREFIXES.has(primary ?? "");
}

interface ConsentChoices {
  essential: true;
  analytics: boolean;
  marketing: boolean;
}

function getStoredConsent(): ConsentChoices | null {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ConsentChoices;
  } catch {
    return null;
  }
}

function storeConsent(choices: ConsentChoices) {
  localStorage.setItem(CONSENT_KEY, JSON.stringify(choices));
}

export function getConsentChoices(): ConsentChoices | null {
  return getStoredConsent();
}

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [analytics, setAnalytics] = useState(true);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    if (!requiresConsentBanner()) return;
    const stored = getStoredConsent();
    if (!stored) {
      const timer = setTimeout(() => setVisible(true), 800);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, []);

  function acceptAll() {
    storeConsent({ essential: true, analytics: true, marketing: true });
    setVisible(false);
  }

  function declineAll() {
    storeConsent({ essential: true, analytics: false, marketing: false });
    setVisible(false);
  }

  function saveChoices() {
    storeConsent({ essential: true, analytics, marketing });
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      className="bg-background border border-border rounded-2xl shadow-xl"
      style={{
        position: "fixed",
        bottom: 72,
        left: "50%",
        transform: "translateX(-50%)",
        width: "min(580px, calc(100vw - 24px))",
        padding: "18px 20px",
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        <span style={{ fontSize: 22, lineHeight: 1 }}>🍪</span>
        <div style={{ flex: 1 }}>
          <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 4, color: "var(--foreground, #111)" }}>
            We use cookies
          </p>
          <p style={{ fontSize: 13, color: "var(--muted-foreground, #6b7280)", lineHeight: 1.5 }}>
            inBonaire uses cookies to keep you signed in, remember your preferences, and improve your experience. We never sell your data.{" "}
            <Link href="/privacy" style={{ color: "#C9943A", fontWeight: 600, textDecoration: "underline" }}>
              Privacy Policy
            </Link>
            {" · "}
            <Link href="/cookies" style={{ color: "#C9943A", fontWeight: 600, textDecoration: "underline" }}>
              Cookie Notice
            </Link>
          </p>
        </div>
      </div>

      {expanded && (
        <div
          style={{
            background: "var(--muted, #f9fafb)",
            borderRadius: 10,
            padding: "12px 14px",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <CategoryRow
            label="Essential"
            description="Required for login, session management, and security. Cannot be disabled."
            checked={true}
            locked={true}
            onChange={() => {}}
          />
          <CategoryRow
            label="Analytics"
            description="Help us understand how you use the app so we can improve it (anonymous)."
            checked={analytics}
            locked={false}
            onChange={setAnalytics}
          />
          <CategoryRow
            label="Marketing"
            description="Allow personalised offers and promotions based on your activity."
            checked={marketing}
            locked={false}
            onChange={setMarketing}
          />
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <button
          onClick={() => setExpanded((v) => !v)}
          style={{
            padding: "7px 14px",
            borderRadius: 999,
            border: "1px solid var(--border, #e5e7eb)",
            background: "transparent",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
            color: "var(--foreground, #111)",
            display: "flex",
            alignItems: "center",
            gap: 4,
          }}
        >
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          {expanded ? "Hide options" : "Manage preferences"}
        </button>

        <div style={{ flex: 1 }} />

        <button
          onClick={declineAll}
          style={{
            padding: "7px 16px",
            borderRadius: 999,
            border: "1px solid var(--border, #e5e7eb)",
            background: "transparent",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
            color: "var(--foreground, #111)",
          }}
        >
          Decline
        </button>

        {expanded ? (
          <button
            onClick={saveChoices}
            style={{
              padding: "7px 18px",
              borderRadius: 999,
              border: "none",
              background: "#C9943A",
              color: "#fff",
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Save choices
          </button>
        ) : (
          <button
            onClick={acceptAll}
            style={{
              padding: "7px 18px",
              borderRadius: 999,
              border: "none",
              background: "#C9943A",
              color: "#fff",
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: "0 2px 8px rgba(201,148,58,0.35)",
            }}
          >
            Accept All
          </button>
        )}
      </div>
    </div>
  );
}

function CategoryRow({
  label,
  description,
  checked,
  locked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  locked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
      <div style={{ marginTop: 2, flexShrink: 0 }}>
        <input
          type="checkbox"
          checked={checked}
          disabled={locked}
          onChange={(e) => onChange(e.target.checked)}
          style={{ width: 16, height: 16, accentColor: "#C9943A", cursor: locked ? "not-allowed" : "pointer" }}
        />
      </div>
      <div>
        <p style={{ fontSize: 13, fontWeight: 600, color: "var(--foreground, #111)", marginBottom: 2 }}>
          {label}
          {locked && (
            <span style={{ fontSize: 11, marginLeft: 6, color: "var(--muted-foreground, #9ca3af)", fontWeight: 400 }}>
              (always on)
            </span>
          )}
        </p>
        <p style={{ fontSize: 12, color: "var(--muted-foreground, #6b7280)", lineHeight: 1.4 }}>
          {description}
        </p>
      </div>
    </div>
  );
}

export function CookiePreferencesButton({ children, style, className }: { children?: ReactNode; style?: CSSProperties; className?: string } = {}) {
  function reopenConsent() {
    localStorage.removeItem(CONSENT_KEY);
    window.location.reload();
  }
  return (
    <button
      onClick={reopenConsent}
      className={className}
      style={{
        background: "none",
        border: "none",
        cursor: "pointer",
        fontSize: "inherit",
        color: "inherit",
        textDecoration: "underline",
        padding: 0,
        ...style,
      }}
    >
      {children ?? "Cookie preferences"}
    </button>
  );
}
