import type { BillingAddress, CardPaymentExtra } from "@/components/ui/card-payment-form";

/**
 * Reusable 3-D Secure (Payer Authentication) flow for SAVED (vault) cards.
 *
 * Unlike CardPaymentForm — which runs 3DS for a freshly tokenized Collect.js
 * card — this helper drives the flow for the authenticated user's stored vault
 * card via `useSavedCard: true`. It is fully DOM-based (no React) so one-click
 * flows (saved-card subscription, one-click wallet top-up) can call it directly.
 *
 * Steps: setup → device-data collection → enrollment check → (challenge) → validate.
 * Degrades gracefully: if 3DS is not configured (503) it resolves with just the
 * billing address so the charge can still proceed with BIN/AVS only.
 */

async function postJson<T>(url: string, body: unknown): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  let data: any = {};
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  return { ok: res.ok, status: res.status, data };
}

function runDeviceDataCollection(url: string, jwt: string): Promise<void> {
  return new Promise((resolve) => {
    const iframe = document.createElement("iframe");
    iframe.style.display = "none";
    iframe.name = "cxpay-ddc-iframe-saved";
    document.body.appendChild(iframe);

    const form = document.createElement("form");
    form.method = "POST";
    form.action = url;
    form.target = "cxpay-ddc-iframe-saved";
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = "JWT";
    input.value = jwt;
    form.appendChild(input);
    document.body.appendChild(form);

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.removeEventListener("message", onMessage);
      clearTimeout(timer);
      form.remove();
      iframe.remove();
      resolve();
    };
    const onMessage = (e: MessageEvent) => {
      try {
        const data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (data && (data.MessageType === "profile.completed" || data.Status !== undefined)) {
          finish();
        }
      } catch {
        /* ignore non-JSON messages from other frames */
      }
    };
    window.addEventListener("message", onMessage);
    const timer = setTimeout(finish, 10000);
    form.submit();
  });
}

/**
 * Renders a modal overlay with the bank step-up iframe, submits the step-up form
 * into it, and resolves once the challenge completes (or the user cancels).
 */
function runChallenge(stepUpUrl: string, accessToken: string): Promise<boolean> {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.6);padding:16px;";

    const panel = document.createElement("div");
    panel.style.cssText =
      "background:#fff;border-radius:12px;width:100%;max-width:440px;height:560px;max-height:90vh;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,0.3);";

    const header = document.createElement("div");
    header.style.cssText =
      "padding:12px 16px;font:600 14px system-ui,sans-serif;border-bottom:1px solid #eee;display:flex;justify-content:space-between;align-items:center;";
    const title = document.createElement("span");
    title.textContent = "Verify your card";
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Cancel";
    cancelBtn.style.cssText =
      "border:none;background:none;color:#666;font:500 13px system-ui,sans-serif;cursor:pointer;";
    header.appendChild(title);
    header.appendChild(cancelBtn);

    const iframe = document.createElement("iframe");
    iframe.name = "cxpay-stepup-iframe";
    iframe.style.cssText = "border:none;flex:1;width:100%;";

    panel.appendChild(header);
    panel.appendChild(iframe);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    const form = document.createElement("form");
    form.method = "POST";
    form.action = stepUpUrl;
    form.target = "cxpay-stepup-iframe";
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = "JWT";
    input.value = accessToken;
    form.appendChild(input);
    document.body.appendChild(form);

    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      window.removeEventListener("message", onMessage);
      cancelBtn.removeEventListener("click", onCancel);
      form.remove();
      overlay.remove();
      resolve(ok);
    };
    const onMessage = (e: MessageEvent) => {
      try {
        const data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (
          data &&
          (data.MessageType === "authentication.completed" || data.Status !== undefined || data.stepUpComplete)
        ) {
          finish(true);
        }
      } catch {
        /* ignore unrelated messages */
      }
    };
    const onCancel = () => finish(false);

    window.addEventListener("message", onMessage);
    cancelBtn.addEventListener("click", onCancel);
    form.submit();
  });
}

export async function run3dsSavedCard(
  amount: number,
  billingAddress?: BillingAddress
): Promise<CardPaymentExtra> {
  const base: CardPaymentExtra = billingAddress ? { billingAddress } : {};
  if (!amount || amount <= 0) {
    return base;
  }

  // Step 1: setup (device data collection) for the saved vault card.
  const setup = await postJson<{
    configured: boolean;
    accessToken?: string;
    deviceDataCollectionUrl?: string;
    referenceId?: string;
  }>("/api/payment/3ds/setup", { useSavedCard: true });

  if (setup.status === 503 || !setup.data?.configured) {
    return base; // 3DS not configured — proceed with BIN/AVS only.
  }
  if (!setup.ok) {
    throw new Error((setup.data as any)?.error || "Card authentication failed.");
  }

  if (setup.data.deviceDataCollectionUrl && setup.data.accessToken) {
    await runDeviceDataCollection(setup.data.deviceDataCollectionUrl, setup.data.accessToken);
  }

  // Step 2: enrollment check (also returns the BIN country for the AVS decision).
  const auth = await postJson<{
    configured: boolean;
    challengeRequired?: boolean;
    stepUpUrl?: string;
    accessToken?: string;
    authenticationTransactionId?: string;
    binCountry?: string;
    error?: string;
  }>("/api/payment/3ds/authenticate", {
    useSavedCard: true,
    amount,
    billingAddress,
    referenceId: setup.data.referenceId,
    returnUrl: window.location.origin,
  });

  if (auth.status === 503 || !auth.data?.configured) {
    return base;
  }
  if (!auth.ok) {
    throw new Error(auth.data?.error || "Card authentication failed.");
  }

  const result: CardPaymentExtra = { ...base, binCountry: auth.data.binCountry };

  // Step 3: challenge (if required), then validate.
  if (auth.data.challengeRequired && auth.data.stepUpUrl && auth.data.accessToken) {
    const completed = await runChallenge(auth.data.stepUpUrl, auth.data.accessToken);
    if (!completed) {
      throw new Error("Card authentication was cancelled.");
    }
    if (auth.data.authenticationTransactionId) {
      const validate = await postJson<{ error?: string }>("/api/payment/3ds/validate", {
        authenticationTransactionId: auth.data.authenticationTransactionId,
      });
      if (!validate.ok) {
        throw new Error(validate.data?.error || "Card authentication could not be verified.");
      }
    }
  }

  if (auth.data.authenticationTransactionId) {
    result.payerAuth = { authenticationTransactionId: auth.data.authenticationTransactionId };
  }
  return result;
}
