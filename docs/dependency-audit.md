# Dependency Security Audit — inBonaire

## Status

**Last run:** June 2026  
**Tool:** `pnpm audit`  
**Critical vulnerabilities:** 0  
**High vulnerabilities:** 0  

All critical and high advisories have been resolved or were never present. No further action is required at this time.

---

## Process

Dependency audits are run manually before each production deployment:

```bash
pnpm audit
```

If critical vulnerabilities are found that have an available fix, apply patches immediately:

```bash
pnpm audit --fix
```

For vulnerabilities without an upstream fix, document them below with a risk justification before deploying.

---

## Accepted / Deferred Items

_None at this time._

When a vulnerability cannot be patched (e.g. no upstream fix, or the fix introduces breaking changes), add an entry here:

| Package | Advisory | Severity | Reason accepted | Reviewed by | Date |
|---|---|---|---|---|---|
| _(none)_ | — | — | — | — | — |

---

## Notes

- `pnpm audit` checks all workspace packages including `artifacts/api-server`, `artifacts/inbonaire`, and any shared `lib/*` packages.
- Build-time-only packages (bundlers, TypeScript compiler, test frameworks) are checked but have no runtime exposure path.
- Transitive dependency vulnerabilities in `devDependencies` that are not bundled into the production build are lower risk but should still be tracked.

---

_Update this document after each audit run._
