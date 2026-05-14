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

export async function createCharge(rawAmount: number, token: string, description: string): Promise<CXPayResponse> {
  const amount = ensureDollarAmount(rawAmount);
  if (hasRestCredentials()) {
    try {
      const body = {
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

export async function chargeVault(vaultId: string, rawAmount: number, description: string): Promise<CXPayResponse> {
  const amount = ensureDollarAmount(rawAmount);
  if (hasRestCredentials()) {
    try {
      const body = {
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
