import type { Express, Request } from "express";
import { z } from "zod";
import { storage } from "../storage";
import { authMiddleware } from "../rbac";
import { logRouteError } from "./shared";
import {
  setupPayerAuth,
  checkPayerAuthEnrollment,
  validatePayerAuthResults,
  binLookup,
  type PaymentSource,
  type BillingAddress,
} from "../cxpayClient";

const billingAddressSchema = z
  .object({
    firstName: z.string().max(60).optional(),
    lastName: z.string().max(60).optional(),
    address1: z.string().max(120).optional(),
    address2: z.string().max(120).optional(),
    locality: z.string().max(60).optional(),
    administrativeArea: z.string().max(60).optional(),
    postalCode: z.string().max(20).optional(),
    country: z.string().max(3).optional(),
    email: z.string().email().max(120).optional(),
    phoneNumber: z.string().max(40).optional(),
  })
  .strip();

const sourceSchema = z.object({
  paymentToken: z.string().min(1).max(4096).optional(),
  useSavedCard: z.boolean().optional(),
});

/**
 * Resolves the payment source for the authenticated user — either a one-time
 * Collect.js token from the request, or the user's saved vault card. Vault ids are
 * never accepted from the client directly; they are read from the stored user record.
 */
async function resolveSource(
  req: Request,
  paymentToken?: string,
  useSavedCard?: boolean
): Promise<PaymentSource | null> {
  if (useSavedCard) {
    const user = await storage.getUser(req.user!.id);
    if (user?.cxpayVaultId) return { vaultId: user.cxpayVaultId };
    return null;
  }
  if (paymentToken) return { token: paymentToken };
  return null;
}

export function registerPaymentSecurityRoutes(app: Express): void {
  // 3DS step 1: Payer-authentication setup (device data collection details).
  app.post("/api/payment/3ds/setup", authMiddleware, async (req, res) => {
    try {
      const parsed = sourceSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request" });
      }
      const src = await resolveSource(req, parsed.data.paymentToken, parsed.data.useSavedCard);
      if (!src) {
        return res.status(400).json({ error: "Payment method required" });
      }

      const result = await setupPayerAuth(src);
      if (!result.configured) {
        return res.status(503).json({ configured: false });
      }
      if (!result.success) {
        return res.status(400).json({ error: result.error || "Could not initialize card authentication" });
      }
      return res.json({
        configured: true,
        accessToken: result.accessToken,
        deviceDataCollectionUrl: result.deviceDataCollectionUrl,
        referenceId: result.referenceId,
      });
    } catch (error) {
      logRouteError("3DS setup error", error, req);
      return res.status(500).json({ error: "Failed to initialize card authentication" });
    }
  });

  // 3DS step 2: enrollment check (+ BIN lookup for the AVS decision).
  app.post("/api/payment/3ds/authenticate", authMiddleware, async (req, res) => {
    try {
      const schema = sourceSchema.extend({
        amount: z.coerce.number().positive(),
        referenceId: z.string().max(200).optional(),
        returnUrl: z.string().url().max(2048).optional(),
        billingAddress: billingAddressSchema.optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request" });
      }
      const { paymentToken, useSavedCard, amount, referenceId, returnUrl, billingAddress } = parsed.data;

      const src = await resolveSource(req, paymentToken, useSavedCard);
      if (!src) {
        return res.status(400).json({ error: "Payment method required" });
      }

      // BIN lookup drives the AVS decision; surfaced so the charge call can reuse it.
      const bin = await binLookup(src);
      const binCountry = bin.success ? bin.country : undefined;

      const result = await checkPayerAuthEnrollment(src, amount, {
        referenceId,
        returnUrl,
        billingAddress: billingAddress as BillingAddress | undefined,
      });

      if (!result.configured) {
        return res.status(503).json({ configured: false });
      }
      if (!result.success) {
        return res.status(400).json({ error: result.error || "Card authentication failed" });
      }

      return res.json({
        configured: true,
        status: result.status,
        challengeRequired: !!result.challengeRequired,
        stepUpUrl: result.stepUpUrl,
        accessToken: result.accessToken,
        authenticationTransactionId: result.authenticationTransactionId,
        binCountry,
      });
    } catch (error) {
      logRouteError("3DS authenticate error", error, req);
      return res.status(500).json({ error: "Failed to authenticate card" });
    }
  });

  // 3DS step 3: validate the result of a completed challenge.
  app.post("/api/payment/3ds/validate", authMiddleware, async (req, res) => {
    try {
      const schema = z.object({
        authenticationTransactionId: z.string().min(1).max(200),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request" });
      }

      const result = await validatePayerAuthResults(parsed.data.authenticationTransactionId);
      if (!result.configured) {
        return res.status(503).json({ configured: false });
      }
      if (!result.success) {
        return res.status(400).json({ error: result.error || "Card authentication could not be verified" });
      }

      return res.json({
        configured: true,
        status: result.status,
        authenticationTransactionId: result.authenticationTransactionId,
      });
    } catch (error) {
      logRouteError("3DS validate error", error, req);
      return res.status(500).json({ error: "Failed to verify card authentication" });
    }
  });
}
