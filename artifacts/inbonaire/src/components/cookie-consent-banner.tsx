import { useState, useEffect } from "react";
import { Link } from "wouter";

const CONSENT_KEY = "inbonaire_cookie_consent";

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(CONSENT_KEY);
    if (!stored) {
      const timer = setTimeout(() => setVisible(true), 800);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, []);

  function accept() {
    localStorage.setItem(CONSENT_KEY, "accepted");
    setVisible(false);
  }

  function decline() {
    localStorage.setItem(CONSENT_KEY, "declined");
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      style={{
        position: "fixed",
        bottom: 72,
        left: "50%",
        transform: "translateX(-50%)",
        width: "min(560px, calc(100vw - 24px))",
        background: "#fff",
        border: "1px solid #e5e7eb",
        borderRadius: 16,
        boxShadow: "0 8px 32px rgba(0,0,0,0.18)",
        padding: "18px 20px",
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        <span style={{ fontSize: 22, lineHeight: 1 }}>🍪</span>
        <div>
          <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>
            We use cookies
          </p>
          <p style={{ fontSize: 13, color: "var(--muted-foreground, #6b7280)", lineHeight: 1.5 }}>
            inBonaire uses cookies to keep you signed in, remember your preferences, and improve your experience. We never sell your data.{" "}
            <Link
              href="/privacy"
              style={{ color: "#C9943A", fontWeight: 600, textDecoration: "underline" }}
            >
              Privacy Policy
            </Link>
            {" · "}
            <Link
              href="/cookies"
              style={{ color: "#C9943A", fontWeight: 600, textDecoration: "underline" }}
            >
              Cookie Notice
            </Link>
          </p>
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button
          onClick={decline}
          style={{
            padding: "8px 18px",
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
        <button
          onClick={accept}
          style={{
            padding: "8px 20px",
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
      </div>
    </div>
  );
}
