import { logger } from "./logger";
/**
 * cxpayClient.ts — CXPay payment integration via Cybersource REST API
 *
 * Required environment variables:
 *   CXPAY_MERCHANT_ID            — Merchant ID from CXPay Business Center
 *   CXPAY_REST_KEY_ID            — REST API Key ID (primary)
 *   CXPAY_REST_SHARED_SECRET     — REST API Shared Secret (primary)
 *   CXPAY_REST_KEY_ID_BACKUP     — REST API Key ID (backup)
 *   CXPAY_REST_SHARED_SECRET_BACKUP — REST API Shared Secret (backup)
 *   CXPAY_API_KEY                — Legacy NMI security key (fallback)
 *   CXPAY_TOKENIZATION_KEY       — Tokenization key for frontend card form
 *
 * Uses Cybersource REST API with HTTP Signature authentication.
 * Falls back to legacy NMI transact.php if REST credentials are not available.
 */

import crypto from 'crypto';

export interface CXPayResponse {
  configured: boolean;
  message?: string;
  success?: boolean;
  transactionId?: string;
  vaultId?: string;
  error?: string;
}

/** Billing address used for AVS (Address Verification Service) on card charges. */
export interface BillingAddress {
  firstName?: string;
  lastName?: string;
  address1?: string;
  address2?: string;
  locality?: string;            // city
  administrativeArea?: string;  // state / province
  postalCode?: string;
  country?: string;             // ISO 3166-1 alpha-2 (e.g. "US")
  email?: string;
  phoneNumber?: string;
}

/** Reference to a completed 3-D Secure (Payer Authentication) transaction. */
export interface PayerAuthReference {
  authenticationTransactionId?: string;
}

/** Optional security data passed into createCharge / chargeVault. */
export interface ChargeOptions {
  billingAddress?: BillingAddress;
  payerAuth?: PayerAuthReference;
  /** Issuing country already determined by a prior BIN lookup (avoids a duplicate call). */
  binCountry?: string;
}

export interface BinLookupResult {
  configured: boolean;
  success: boolean;
  country?: string;
  cardType?: string;
  error?: string;
}

export interface PayerAuthSetupResult {
  configured: boolean;
  success: boolean;
  accessToken?: string;
  deviceDataCollectionUrl?: string;
  referenceId?: string;
  error?: string;
}

export interface PayerAuthResult {
  configured: boolean;
  success: boolean;
  status?: string;
  challengeRequired?: boolean;
  stepUpUrl?: string;
  accessToken?: string;
  authenticationTransactionId?: string;
  error?: string;
}

/** Discriminated payment source: a one-time Collect.js token or a saved vault id. */
export type PaymentSource = { token: string } | { vaultId: string };

function paymentInfoForSource(src: PaymentSource): Record<string, any> {
  if ('vaultId' in src) {
    return { customer: { id: src.vaultId } };
  }
  return { card: { number: src.token } };
}

/**
 * AVS-override policy: only US/CA/UK-issued cards have reliable AVS data. Caribbean
 * (and other non-US/CA/UK) issuers frequently lack AVS support, so submitting AVS
 * for them causes false declines. We therefore only apply AVS for these countries.
 */
const AVS_APPLY_COUNTRIES = new Set(['US', 'CA', 'GB', 'UK']);

export function shouldApplyAvs(country?: string | null): boolean {
  if (!country) return false; // unknown/failed BIN lookup → conservatively omit AVS
  return AVS_APPLY_COUNTRIES.has(country.trim().toUpperCase());
}

function mapBillTo(addr: BillingAddress): Record<string, string> {
  const billTo: Record<string, string> = {};
  if (addr.firstName) billTo.firstName = addr.firstName;
  if (addr.lastName) billTo.lastName = addr.lastName;
  if (addr.address1) billTo.address1 = addr.address1;
  if (addr.address2) billTo.address2 = addr.address2;
  if (addr.locality) billTo.locality = addr.locality;
  if (addr.administrativeArea) billTo.administrativeArea = addr.administrativeArea;
  if (addr.postalCode) billTo.postalCode = addr.postalCode;
  if (addr.country) billTo.country = addr.country.trim().toUpperCase();
  if (addr.email) billTo.email = addr.email;
  if (addr.phoneNumber) billTo.phoneNumber = addr.phoneNumber;
  return billTo;
}

const REQUEST_TIMEOUT_MS = 30000;

function getCybersourceHost(): string {
  const baseUrl = process.env.CXPAY_BASE_URL;
  if (baseUrl) {
    return baseUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
  }
  return 'api.cybersource.com';
}

function getNmiUrl(): string {
  return process.env.CXPAY_NMI_URL || 'https://cxpay.transactiongateway.com/api/transact.php';
}

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1000;

export function ensureDollarAmount(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Invalid payment amount');
  }
  if (amount > 100000) {
    throw new Error('Payment amount exceeds maximum allowed ($100,000)');
  }
  return Math.round(amount * 100) / 100;
}

interface CybersourceCredentials {
  merchantId: string;
  keyId: string;
  sharedSecret: string;
}

const CYBERSOURCE_ERROR_MAP: Record<string, string> = {
  INVALID_ACCOUNT: 'The card number is invalid. Please check and try again.',
  EXPIRED_CARD: 'This card has expired. Please use a different card.',
  INSUFFICIENT_FUND: 'Insufficient funds. Please use a different payment method.',
  STOLEN_LOST_CARD: 'This card cannot be used. Please contact your bank.',
  PROCESSOR_DECLINED: 'Your card was declined. Please try a different card.',
  INVALID_MERCHANT_CONFIGURATION: 'Payment system configuration error. Please try again later.',
  SYSTEM_ERROR: 'A temporary system error occurred. Please try again.',
  SERVER_TIMEOUT: 'The payment processor is temporarily unavailable. Please try again.',
  SERVICE_UNAVAILABLE: 'Payment service is temporarily unavailable. Please try again shortly.',
  INVALID_DATA: 'Invalid payment information. Please check your card details.',
  DUPLICATE_REQUEST: 'This payment was already processed. Please check your transaction history.',
  CVN_NOT_MATCH: 'The security code (CVV) does not match. Please check and try again.',
  CONTACT_PROCESSOR: 'Please contact your bank to authorize this transaction.',
  EXCEEDS_CREDIT_LIMIT: 'This transaction exceeds your credit limit. Please use a different card.',
  NOT_SUPPORTED: 'This card type is not supported. Please use a Visa, Mastercard, or Amex.',
  UNAUTHORIZED_CARD: 'This card is not authorized for online transactions. Please contact your bank.',
};

function mapCybersourceError(reason?: string, message?: string): string {
  if (reason && CYBERSOURCE_ERROR_MAP[reason]) {
    return CYBERSOURCE_ERROR_MAP[reason];
  }
  if (message && !message.includes('Cybersource') && !message.includes('NMI') && message.length < 200) {
    return message;
  }
  return 'Your payment could not be processed. Please try again or use a different payment method.';
}

const NMI_RESPONSE_MAP: Record<string, string> = {
  'DECLINE': 'Your card was declined. Please try a different card.',
  'INVALID CARD': 'The card number is invalid. Please check and try again.',
  'EXPIRED CARD': 'This card has expired. Please use a different card.',
  'INSUFFICIENT FUNDS': 'Insufficient funds. Please use a different payment method.',
  'CVV MISMATCH': 'The security code (CVV) does not match. Please check and try again.',
  'DO NOT HONOR': 'Your card was declined. Please contact your bank or try a different card.',
};

function mapNmiError(responseText?: string): string {
  if (!responseText) return 'Your payment could not be processed. Please try again.';
  const upper = responseText.toUpperCase();
  for (const [key, message] of Object.entries(NMI_RESPONSE_MAP)) {
    if (upper.includes(key)) return message;
  }
  if (responseText.length < 150 && !responseText.includes('security_key') && !responseText.includes('api')) {
    return responseText;
  }
  return 'Your payment could not be processed. Please try again or use a different payment method.';
}

function isTransientError(status: number): boolean {
  return status === 408 || status === 429 || status === 502 || status === 503 || status === 504;
}

function getCybersourceCredentials(useBackup = false): CybersourceCredentials | null {
  const merchantId = process.env.CXPAY_MERCHANT_ID;
  const keyId = useBackup ? process.env.CXPAY_REST_KEY_ID_BACKUP : process.env.CXPAY_REST_KEY_ID;
  const secret = useBackup ? process.env.CXPAY_REST_SHARED_SECRET_BACKUP : process.env.CXPAY_REST_SHARED_SECRET;

  if (!merchantId || !keyId || !secret) return null;
  return { merchantId, keyId, sharedSecret: secret };
}

function generateDigest(payload: string): string {
  const hash = crypto.createHash('sha256').update(payload, 'utf8').digest('base64');
  return `SHA-256=${hash}`;
}

function generateSignature(
  method: string,
  resource: string,
  host: string,
  date: string,
  digest: string | null,
  merchantId: string,
  keyId: string,
  sharedSecret: string
): string {
  const headerNames = method === 'GET'
    ? 'host date (request-target) v-c-merchant-id'
    : 'host date (request-target) digest v-c-merchant-id';

  let sigString = `host: ${host}\ndate: ${date}\n(request-target): ${method.toLowerCase()} ${resource}`;
  if (digest) {
    sigString += `\ndigest: ${digest}`;
  }
  sigString += `\nv-c-merchant-id: ${merchantId}`;

  const decodedSecret = Buffer.from(sharedSecret, 'base64');
  const hmac = crypto.createHmac('sha256', decodedSecret).update(sigString).digest('base64');

  return `keyid="${keyId}", algorithm="HmacSHA256", headers="${headerNames}", signature="${hmac}"`;
}

async function cybersourceRequest(
  method: string,
  resource: string,
  body: any,
  creds: CybersourceCredentials
): Promise<any> {
  const host = getCybersourceHost();
  const date = new Date().toUTCString();
  const payload = body ? JSON.stringify(body) : '';
  const digest = body ? generateDigest(payload) : null;

  const signature = generateSignature(
    method, resource, host, date, digest,
    creds.merchantId, creds.keyId, creds.sharedSecret
  );

  const headers: Record<string, string> = {
    'Host': host,
    'Date': date,
    'v-c-merchant-id': creds.merchantId,
    'Signature': signature,
    'Content-Type': 'application/json',
  };

  if (digest) {
    headers['Digest'] = digest;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const url = `https://${host}${resource}`;
    const response = await fetch(url, {
      method,
      headers,
      body: body ? payload : undefined,
      signal: controller.signal,
    });

    const responseText = await response.text();
    let responseData: any;
    try {
      responseData = JSON.parse(responseText);
    } catch {
      responseData = { rawResponse: responseText };
    }

    return { status: response.status, data: responseData };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function cybersourceRequestWithFallback(
  method: string,
  resource: string,
  body: any
): Promise<{ status: number; data: any } | null> {
  const primaryCreds = getCybersourceCredentials(false);
  if (primaryCreds) {
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const result = await cybersourceRequest(method, resource, body, primaryCreds);
        if (result.status === 401 || result.status === 403) {
          logger.warn('CXPay: Primary key auth failed, trying backup...');
          break;
        }
        if (isTransientError(result.status) && attempt < MAX_RETRIES) {
          logger.warn(`CXPay: Transient error (${result.status}), retrying in ${RETRY_DELAY_MS}ms...`);
          await sleep(RETRY_DELAY_MS * (attempt + 1));
          continue;
        }
        return result;
      } catch (error: any) {
        if (error.name === 'AbortError') {
          logger.warn(`CXPay: Request timed out (attempt ${attempt + 1}/${MAX_RETRIES + 1})`);
          if (attempt < MAX_RETRIES) {
            await sleep(RETRY_DELAY_MS * (attempt + 1));
            continue;
          }
        }
        logger.warn('CXPay: Primary key request failed, trying backup...', { error: error?.message });
        break;
      }
    }
  }

  const backupCreds = getCybersourceCredentials(true);
  if (backupCreds) {
    try {
      return await cybersourceRequest(method, resource, body, backupCreds);
    } catch (error) {
      logger.error('CXPay: Backup key request also failed:', error);
    }
  }

  return null;
}

function hasRestCredentials(): boolean {
  return !!(process.env.CXPAY_MERCHANT_ID && process.env.CXPAY_REST_KEY_ID && process.env.CXPAY_REST_SHARED_SECRET);
}

function hasLegacyKey(): boolean {
  return !!process.env.CXPAY_API_KEY;
}

async function legacyCreateCharge(amount: number, token: string, description: string): Promise<CXPayResponse> {
  const apiKey = process.env.CXPAY_API_KEY!;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(getNmiUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        security_key: apiKey,
        type: 'sale',
        amount: amount.toFixed(2),
        payment_token: token,
        order_description: description,
      }).toString(),
      signal: controller.signal,
    });

    const text = await response.text();
    const params = new URLSearchParams(text);
    if (params.get('response') === '1') {
      return { configured: true, success: true, transactionId: params.get('transactionid') || undefined };
    }
    return { configured: true, success: false, error: mapNmiError(params.get('responsetext') || undefined) };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function legacyCreateCustomerVault(token: string): Promise<CXPayResponse> {
  const apiKey = process.env.CXPAY_API_KEY!;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(getNmiUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        security_key: apiKey,
        type: 'add_customer',
        payment_token: token,
      }).toString(),
      signal: controller.signal,
    });

    const text = await response.text();
    const params = new URLSearchParams(text);
    if (params.get('response') === '1') {
      return { configured: true, success: true, vaultId: params.get('customer_vault_id') || undefined };
    }
    return { configured: true, success: false, error: mapNmiError(params.get('responsetext') || undefined) };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function legacyChargeVault(vaultId: string, amount: number, description: string): Promise<CXPayResponse> {
  const apiKey = process.env.CXPAY_API_KEY!;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(getNmiUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        security_key: apiKey,
        type: 'sale',
        amount: amount.toFixed(2),
        customer_vault_id: vaultId,
        order_description: description,
      }).toString(),
      signal: controller.signal,
    });

    const text = await response.text();
    const params = new URLSearchParams(text);
    if (params.get('response') === '1') {
      return { configured: true, success: true, transactionId: params.get('transactionid') || undefined };
    }
    return { configured: true, success: false, error: mapNmiError(params.get('responsetext') || undefined) };
  } finally {
    clearTimeout(timeoutId);
  }
}

export function verifyCxpayWebhookSignature(rawBody: string, signature: string, secret: string): boolean {
  const expected = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}

/**
 * BIN Lookup — determines the card's issuing country (used to drive the AVS decision).
 * Best-effort: returns success:false (without an error) when the lookup cannot be
 * completed so callers can proceed conservatively rather than blocking the payment.
 */
export async function binLookup(src: PaymentSource): Promise<BinLookupResult> {
  if (!hasRestCredentials()) {
    return { configured: false, success: false };
  }
  try {
    const body = { paymentInformation: paymentInfoForSource(src) };
    const result = await cybersourceRequestWithFallback('POST', '/risk/v1/bin-lookups', body);
    if (result) {
      const { status, data } = result;
      if (status >= 200 && status < 300) {
        const country =
          data?.issuerInformation?.country ||
          data?.paymentAccountInformation?.card?.issuerCountry ||
          undefined;
        return {
          configured: true,
          success: true,
          country: country ? String(country).toUpperCase() : undefined,
          cardType: data?.paymentAccountInformation?.card?.type,
        };
      }
      return { configured: true, success: false, error: mapCybersourceError(data?.reason, data?.message) };
    }
  } catch (error: any) {
    logger.warn('CXPay BIN lookup failed', { error: error?.message });
  }
  return { configured: true, success: false };
}

/**
 * Applies CVV-verification intent, BIN-driven AVS, and 3DS payer-auth results to a
 * /pts/v2/payments request body. Shared by createCharge and chargeVault.
 */
async function applyChargeSecurity(
  body: any,
  src: PaymentSource,
  options: ChargeOptions
): Promise<void> {
  // CVV: ensure CyberSource performs the CVN check and honors the result.
  body.processingInformation = { ...body.processingInformation, ignoreCvResult: false };

  // BIN-driven AVS decision: only attach billTo for US/CA/UK-issued cards.
  if (options.billingAddress) {
    let country = options.binCountry;
    if (!country) {
      const bin = await binLookup(src);
      if (bin.success) country = bin.country;
    }
    if (shouldApplyAvs(country)) {
      body.orderInformation = { ...body.orderInformation, billTo: mapBillTo(options.billingAddress) };
    } else {
      // Non-US/CA/UK or unknown issuer: override/ignore AVS so legitimate
      // Caribbean cards are not declined for an address mismatch.
      body.processingInformation.ignoreAvsResult = true;
    }
  }

  // 3-D Secure: reference the completed payer-authentication transaction.
  if (options.payerAuth?.authenticationTransactionId) {
    body.consumerAuthenticationInformation = {
      authenticationTransactionId: options.payerAuth.authenticationTransactionId,
    };
  }
}

/**
 * 3DS step 1 — Payer Authentication setup. Returns device-data-collection (DDC)
 * details the frontend uses to fingerprint the device before enrollment.
 */
export async function setupPayerAuth(src: PaymentSource): Promise<PayerAuthSetupResult> {
  if (!hasRestCredentials()) {
    return { configured: false, success: false };
  }
  try {
    const body = {
      clientReferenceInformation: { code: `pa_setup_${Date.now()}` },
      paymentInformation: paymentInfoForSource(src),
    };
    const result = await cybersourceRequestWithFallback('POST', '/risk/v1/authentication-setups', body);
    if (result) {
      const { status, data } = result;
      if (status >= 200 && status < 300 && data?.status === 'COMPLETED') {
        const cai = data.consumerAuthenticationInformation || {};
        return {
          configured: true,
          success: true,
          accessToken: cai.accessToken,
          deviceDataCollectionUrl: cai.deviceDataCollectionUrl,
          referenceId: cai.referenceId,
        };
      }
      return { configured: true, success: false, error: mapCybersourceError(data?.reason, data?.message) };
    }
  } catch (error: any) {
    if (error.name === 'AbortError') {
      return { configured: true, success: false, error: 'Payment request timed out. Please try again.' };
    }
    logger.error('CXPay setupPayerAuth error:', error);
  }
  return { configured: true, success: false };
}

/**
 * 3DS step 2 — enrollment check. Returns AUTHENTICATION_SUCCESSFUL (frictionless),
 * PENDING_AUTHENTICATION (a challenge is required — surfaces stepUpUrl + accessToken),
 * or a failure. The returned authenticationTransactionId is later passed to the charge.
 */
export async function checkPayerAuthEnrollment(
  src: PaymentSource,
  rawAmount: number,
  options: { referenceId?: string; returnUrl?: string; billingAddress?: BillingAddress } = {}
): Promise<PayerAuthResult> {
  if (!hasRestCredentials()) {
    return { configured: false, success: false };
  }
  const amount = ensureDollarAmount(rawAmount);
  try {
    const body: any = {
      clientReferenceInformation: { code: `pa_check_${Date.now()}` },
      paymentInformation: paymentInfoForSource(src),
      orderInformation: {
        amountDetails: { totalAmount: amount.toFixed(2), currency: 'USD' },
      },
      consumerAuthenticationInformation: {
        ...(options.referenceId ? { referenceId: options.referenceId } : {}),
        ...(options.returnUrl ? { returnUrl: options.returnUrl } : {}),
      },
    };
    if (options.billingAddress) {
      body.orderInformation.billTo = mapBillTo(options.billingAddress);
    }
    const result = await cybersourceRequestWithFallback('POST', '/risk/v1/authentications', body);
    if (result) {
      const { status, data } = result;
      if (status >= 200 && status < 300) {
        const cai = data.consumerAuthenticationInformation || {};
        const authStatus = data.status;
        const challengeRequired = authStatus === 'PENDING_AUTHENTICATION';
        const authenticated = authStatus === 'AUTHENTICATION_SUCCESSFUL';
        return {
          configured: true,
          success: authenticated || challengeRequired,
          status: authStatus,
          challengeRequired,
          stepUpUrl: cai.stepUpUrl,
          accessToken: cai.accessToken,
          authenticationTransactionId: cai.authenticationTransactionId,
          error: !authenticated && !challengeRequired ? mapCybersourceError(data.reason, data.message) : undefined,
        };
      }
      return { configured: true, success: false, error: mapCybersourceError(data?.reason, data?.message) };
    }
  } catch (error: any) {
    if (error.name === 'AbortError') {
      return { configured: true, success: false, error: 'Payment request timed out. Please try again.' };
    }
    logger.error('CXPay checkPayerAuthEnrollment error:', error);
  }
  return { configured: true, success: false };
}

/**
 * 3DS step 3 — validate the result of a completed challenge before charging.
 */
export async function validatePayerAuthResults(authenticationTransactionId: string): Promise<PayerAuthResult> {
  if (!hasRestCredentials()) {
    return { configured: false, success: false };
  }
  try {
    const body = {
      clientReferenceInformation: { code: `pa_val_${Date.now()}` },
      consumerAuthenticationInformation: { authenticationTransactionId },
    };
    const result = await cybersourceRequestWithFallback('POST', '/risk/v1/authentication-results', body);
    if (result) {
      const { status, data } = result;
      if (status >= 200 && status < 300) {
        const authStatus = data.status;
        const authenticated = authStatus === 'AUTHENTICATION_SUCCESSFUL';
        return {
          configured: true,
          success: authenticated,
          status: authStatus,
          authenticationTransactionId,
          error: authenticated ? undefined : mapCybersourceError(data.reason, data.message),
        };
      }
      return { configured: true, success: false, error: mapCybersourceError(data?.reason, data?.message) };
    }
  } catch (error: any) {
    if (error.name === 'AbortError') {
      return { configured: true, success: false, error: 'Payment request timed out. Please try again.' };
    }
    logger.error('CXPay validatePayerAuthResults error:', error);
  }
  return { configured: true, success: false };
}

export async function createCharge(rawAmount: number, token: string, description: string, options: ChargeOptions = {}): Promise<CXPayResponse> {
  const amount = ensureDollarAmount(rawAmount);
  if (hasRestCredentials()) {
    try {
      const body: any = {
        clientReferenceInformation: {
          code: `inbonaire_${Date.now()}`
        },
        processingInformation: {
          capture: true
        },
        paymentInformation: {
          card: {
            number: token
          }
        },
        orderInformation: {
          amountDetails: {
            totalAmount: amount.toFixed(2),
            currency: 'USD'
          }
        }
      };

      await applyChargeSecurity(body, { token }, options);

      const result = await cybersourceRequestWithFallback('POST', '/pts/v2/payments', body);
      if (result) {
        const { status, data } = result;
        if (status >= 200 && status < 300 && data.status === 'AUTHORIZED') {
          return {
            configured: true,
            success: true,
            transactionId: data.id || data.reconciliationId || undefined
          };
        }
        return {
          configured: true,
          success: false,
          error: mapCybersourceError(data.reason, data.message)
        };
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        logger.error('CXPay REST createCharge timed out');
        return { configured: true, success: false, error: 'Payment request timed out. Please try again.' };
      }
      logger.error('CXPay REST createCharge error:', error);
    }
  }

  if (hasLegacyKey()) {
    try {
      return await legacyCreateCharge(amount, token, description);
    } catch (error: any) {
      if (error.name === 'AbortError') {
        logger.error('CXPay legacy createCharge timed out');
        return { configured: true, success: false, error: 'Payment request timed out. Please try again.' };
      }
      logger.error('CXPay legacy createCharge error:', error);
      return { configured: true, success: false, error: 'Unable to connect to payment processor. Please try again.' };
    }
  }

  return {
    configured: false,
    message: 'Card payments being set up. Please try Local Bank or contact support.'
  };
}

export async function createCustomerVault(token: string): Promise<CXPayResponse> {
  if (hasRestCredentials()) {
    try {
      const body = {
        clientReferenceInformation: {
          code: `vault_${Date.now()}`
        },
        paymentInformation: {
          card: {
            number: token
          }
        }
      };

      const result = await cybersourceRequestWithFallback('POST', '/tms/v2/customers', body);
      if (result) {
        const { status, data } = result;
        if (status >= 200 && status < 300) {
          return {
            configured: true,
            success: true,
            vaultId: data.id || data.tokenInformation?.customer?.id || undefined
          };
        }
        return {
          configured: true,
          success: false,
          error: mapCybersourceError(data.reason, data.message)
        };
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        return { configured: true, success: false, error: 'Request timed out. Please try again.' };
      }
      logger.error('CXPay REST createCustomerVault error:', error);
    }
  }

  if (hasLegacyKey()) {
    try {
      return await legacyCreateCustomerVault(token);
    } catch (error: any) {
      if (error.name === 'AbortError') {
        return { configured: true, success: false, error: 'Request timed out. Please try again.' };
      }
      logger.error('CXPay legacy createCustomerVault error:', error);
      return { configured: true, success: false, error: 'Unable to connect to payment processor. Please try again.' };
    }
  }

  return {
    configured: false,
    message: 'Card payments being set up. Please try Local Bank or contact support.'
  };
}

export async function chargeVault(vaultId: string, rawAmount: number, description: string, options: ChargeOptions = {}): Promise<CXPayResponse> {
  const amount = ensureDollarAmount(rawAmount);
  if (hasRestCredentials()) {
    try {
      const body: any = {
        clientReferenceInformation: {
          code: `inbonaire_${Date.now()}`
        },
        processingInformation: {
          capture: true
        },
        paymentInformation: {
          customer: {
            id: vaultId
          }
        },
        orderInformation: {
          amountDetails: {
            totalAmount: amount.toFixed(2),
            currency: 'USD'
          }
        }
      };

      await applyChargeSecurity(body, { vaultId }, options);

      const result = await cybersourceRequestWithFallback('POST', '/pts/v2/payments', body);
      if (result) {
        const { status, data } = result;
        if (status >= 200 && status < 300 && data.status === 'AUTHORIZED') {
          return {
            configured: true,
            success: true,
            transactionId: data.id || data.reconciliationId || undefined
          };
        }
        return {
          configured: true,
          success: false,
          error: mapCybersourceError(data.reason, data.message)
        };
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        return { configured: true, success: false, error: 'Payment request timed out. Please try again.' };
      }
      logger.error('CXPay REST chargeVault error:', error);
    }
  }

  if (hasLegacyKey()) {
    try {
      return await legacyChargeVault(vaultId, amount, description);
    } catch (error: any) {
      if (error.name === 'AbortError') {
        return { configured: true, success: false, error: 'Payment request timed out. Please try again.' };
      }
      logger.error('CXPay legacy chargeVault error:', error);
      return { configured: true, success: false, error: 'Unable to connect to payment processor. Please try again.' };
    }
  }

  return {
    configured: false,
    message: 'Card payments being set up. Please try Local Bank or contact support.'
  };
}

/**
 * Generates a CyberSource Flex Microform v2 capture context (JWT).
 * The frontend loads this JWT into the Flex JS library to render secure
 * card-number + CVV iframes and receive a transient token on tokenization.
 * The transient token is fully compatible with the existing REST charge endpoints.
 *
 * @param targetOrigin - The page origin hosting the form (CyberSource uses this
 *   to restrict where the JWT may be used, e.g. "https://inbonaire.com").
 */
export async function generateFlexMicroformKey(targetOrigin: string): Promise<{
  configured: boolean;
  captureContext?: string;
  isSandbox?: boolean;
  error?: string;
}> {
  if (!hasRestCredentials()) {
    return { configured: false };
  }

  const body = { encryptionType: 'RsaOaep256', targetOrigin };

  let result: { status: number; data: any } | null = null;
  try {
    result = await cybersourceRequestWithFallback('POST', '/flex/v2/tokens/keys?format=JWT', body);
  } catch (err) {
    logger.error('CXPay Flex: Exception generating capture context', { error: (err as Error)?.message });
    return { configured: true, error: 'Payment system temporarily unavailable.' };
  }

  if (!result) {
    return { configured: true, error: 'Payment system temporarily unavailable.' };
  }

  if (result.status !== 200) {
    logger.error('CXPay Flex: Non-200 response generating capture context', { status: result.status, data: result.data });
    return { configured: true, error: 'Failed to initialise payment form.' };
  }

  // CyberSource returns the capture context as a plain JWT string (content-type: application/jwt).
  // Our cybersourceRequest helper wraps non-JSON responses in { rawResponse: '...' }.
  const captureContext: string | undefined =
    typeof result.data === 'string'
      ? result.data
      : (result.data?.rawResponse as string | undefined);

  if (!captureContext) {
    logger.error('CXPay Flex: Empty capture context in response', { data: result.data });
    return { configured: true, error: 'Unexpected response from payment processor.' };
  }

  const host = getCybersourceHost();
  const isSandbox = /apitest|sandbox|\btest\b/i.test(host);

  return { configured: true, captureContext, isSandbox };
}
