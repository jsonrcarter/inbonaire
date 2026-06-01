import type { Page } from "@playwright/test";
import crypto from "crypto";

const BASE_URL = process.env.E2E_BASE_URL || "http://localhost:80";

export function uniqueEmail(prefix = "e2e") {
  return `${prefix}-${crypto.randomBytes(4).toString("hex")}@test.inbonaire.local`;
}

export async function registerConsumer(
  page: Page,
  opts?: { email?: string; password?: string; username?: string }
): Promise<{ email: string; password: string; username: string }> {
  const email = opts?.email ?? uniqueEmail("consumer");
  const password = opts?.password ?? "E2eTest!Pass99";
  const username = opts?.username ?? `e2e_${crypto.randomBytes(3).toString("hex")}`;

  const res = await page.request.post(`${BASE_URL}/api/register`, {
    data: { email, password, username, role: "CUSTOMER" },
  });

  if (res.status() === 409 || res.status() === 429) {
    // 409 = account already exists from a previous test run — fine, just verify & login.
    // 429 = rate-limited; fixed test accounts from prior runs still exist — proceed.
  } else if (res.status() === 400) {
    // Some servers return 400 with "Email already exists" instead of 409.
    const body = await res.text().catch(() => "");
    if (!body.toLowerCase().includes("already")) {
      throw new Error(`Registration failed (400): ${body}`);
    }
    // Email already registered — treat same as 409.
  } else if (!res.ok()) {
    const body = await res.text();
    throw new Error(`Registration failed (${res.status()}): ${body}`);
  }

  // Auto-verify email in dev so tests can log in without the verification step.
  await forceVerifyEmail(page, email);

  return { email, password, username };
}

/**
 * Force-verify an email address using the dev-only bypass endpoint.
 * Only available when NODE_ENV !== 'production' on the server.
 */
export async function forceVerifyEmail(page: Page, email: string): Promise<void> {
  const res = await page.request.post(`${BASE_URL}/api/_dev/verify-email`, {
    data: { email },
  });
  if (!res.ok()) {
    const body = await res.text().catch(() => "");
    throw new Error(`Email verify failed (${res.status()}): ${body}`);
  }
}

export async function loginViaApi(
  page: Page,
  email: string,
  password: string
): Promise<void> {
  const res = await page.request.post(`${BASE_URL}/api/login`, {
    data: { username: email, password },
  });

  if (!res.ok()) {
    const body = await res.text();
    throw new Error(`Login failed (${res.status()}): ${body}`);
  }
}
