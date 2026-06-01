# PCI DSS Scope — inBonaire

## Summary

inBonaire processes card payments exclusively through **CyberSource Flex Microform v2** (a CXPay-hosted field solution). Because the card number and CVV are tokenised inside an iframe served from CyberSource's domain before they ever touch inBonaire's servers or network, the merchant qualifies for the **SAQ A** (Self-Assessment Questionnaire A) reduced scope.

> **The inBonaire server never receives, stores, processes, or transmits raw Primary Account Number (PAN), CVV, or magnetic stripe data.**

---

## How Flex Microform Reduces Scope

| Step | Who handles it | inBonaire in scope? |
|---|---|---|
| Card number entry | CyberSource-hosted iframe (Flex Microform) | No |
| CVV entry | CyberSource-hosted iframe (Flex Microform) | No |
| Tokenisation | CyberSource servers | No |
| Token submission to inBonaire API | inBonaire server (single-use opaque token only) | Minimal |
| Charge creation with token | inBonaire → CyberSource REST API | Yes — see below |
| Customer vault storage | CyberSource vault | No |

The only in-scope element on the inBonaire server side is the REST API call from the backend to CyberSource using the single-use token. No raw card data crosses this call.

---

## SAQ A Obligations

Under SAQ A, inBonaire must ensure:

1. **HTTPS everywhere** — All pages that reference card payment are served over TLS 1.2+. Replit deployments enforce this automatically.
2. **No card data in logs** — The server must never log tokens, PANs, or CVVs. The `cxpayClient.ts` implementation scrubs these fields, and the Sentry `beforeSend` hook filters them.
3. **Outsourced all card storage** — CyberSource Customer Vault holds saved card references. inBonaire stores only the vault ID (opaque reference).
4. **Iframe integrity** — The Flex Microform iframe `src` must load from `flex.cybersource.com`. Any Content Security Policy must allow this origin.
5. **Access control** — Only authenticated business-owner and superadmin accounts may initiate refunds or view payment references. This is enforced by the API middleware.
6. **Patch management** — Dependencies are audited regularly (`pnpm audit`). See `docs/dependency-audit.md`.
7. **Webhook verification** — Inbound CXPay webhooks are verified with HMAC-SHA256 using `CXPAY_WEBHOOK_SECRET`. Unverified requests are rejected with HTTP 401.

---

## Remaining Operator Actions

- [ ] **Complete and file the SAQ A** with your acquiring bank annually (or when significant changes are made to the payment flow).
- [ ] **Obtain an Attestation of Compliance (AOC)** if required by your acquirer.
- [ ] **Confirm with CyberSource** that your merchant account is using Flex Microform v2 (not an older hosted payment page that might expand scope).
- [ ] **Review CSP headers** to ensure `flex.cybersource.com` and `apitest.cybersource.com` / `api.cybersource.com` are whitelisted.

---

## Payment Data Flow Diagram

```
Consumer browser
  └─► CyberSource Flex Microform iframe (flex.cybersource.com)
        └─► CyberSource tokenisation servers
              └─► Single-use token returned to browser
                    └─► Browser POSTs token to inBonaire API
                          └─► inBonaire server ──► CyberSource REST API
                                                      └─► Charge / Vault
```

**Card data path: Consumer → CyberSource only.** inBonaire never sees raw card data.

---

## References

- PCI DSS v4.0 SAQ A guidance: https://www.pcisecuritystandards.org/document_library/
- CyberSource Flex Microform v2 documentation: https://developer.cybersource.com/docs/cybs_dev/api-reference/api_reference/flex-microform.html
- CyberSource Business Center: https://businesscenter.cybersource.com

---

_Last reviewed: June 2026. Update this document when the payment integration changes._
