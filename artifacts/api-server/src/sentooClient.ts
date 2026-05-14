/**
 * sentooClient.ts — Sentoo local bank payment integration (Bonaire BES islands)
 *
 * Required environment variables (set in Replit Secrets when you have your merchant account):
 *   SENTOO_MERCHANT_KEY   — Bearer token from your Sentoo merchant dashboard
 *   SENTOO_MERCHANT_ID    — Merchant ID from Sentoo dashboard
 *   SENTOO_CALLBACK_URL   — Your app's Sentoo return URL, e.g. https://yourdomain.com/payment/bank-return
 *   SENTOO_WEBHOOK_SECRET — Required. Inbound webhook requests are verified with HMAC-SHA256
 *                          against this secret. Requests with a missing or invalid
 *                          x-sentoo-signature header are rejected with 401.
 *   SENTOO_API_SECRET     — (Optional) HMAC signing key for outgoing API requests.
 *                          Sentoo's current API uses Bearer token auth; if they add request
 *                          signing in the future, set this key to enable HMAC signatures.
 *   SENTOO_BASE_URL       — (Optional) Override the Sentoo API base URL.
 *                          Default: https://api.sentoo.io. Set to sandbox URL for testing.
 *
 * Without SENTOO_MERCHANT_KEY/SENTOO_MERCHANT_ID the client returns { configured: false }
 * and the app shows a graceful fallback.
 */

import crypto from 'crypto';
import { logger } from './logger';

export interface SentooResponse {
  configured: boolean;
  message?: string;
  success?: boolean;
  paymentUrl?: string;
  transactionId?: string;
  status?: 'Issued' | 'Pending' | 'Success' | 'Failed';
  error?: string;
}

const REQUEST_TIMEOUT_MS = 30000;

function getSentooBaseUrl(): string {
  const baseUrl = process.env.SENTOO_BASE_URL;
  if (baseUrl) return baseUrl.replace(/\/$/, '');
  return 'https://api.sentoo.io';
}

function mapSentooError(statusCode: number, statusText: string, body?: any): string {
  if (statusCode === 401 || statusCode === 403) {
    return 'Bank payment authorization failed. Please contact support.';
  }
  if (statusCode === 429) {
    return 'Too many payment requests. Please wait a moment and try again.';
  }
  if (statusCode >= 500) {
    return 'The bank payment service is temporarily unavailable. Please try again shortly.';
  }
  if (body?.error && typeof body.error === 'string' && body.error.length < 200) {
    return body.error;
  }
  if (body?.message && typeof body.message === 'string' && body.message.length < 200) {
    return body.message;
  }
  return 'Unable to process bank payment. Please try again or use a different payment method.';
}

function generateHmacSignature(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
}

function ensureDollarAmount(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Invalid payment amount');
  }
  return Math.round(amount * 100) / 100;
}

export async function createTransaction(rawAmount: number, description: string): Promise<SentooResponse> {
  const amount = ensureDollarAmount(rawAmount);
  const merchantKey = process.env.SENTOO_MERCHANT_KEY;
  const merchantId = process.env.SENTOO_MERCHANT_ID;

  if (!merchantKey || !merchantId) {
    return { 
      configured: false, 
      message: 'Local Bank payments being set up. Please try Card or contact support.' 
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const requestBody = JSON.stringify({
      amount: amount.toFixed(2),
      description,
      currency: 'USD',
      callbackUrl: process.env.SENTOO_CALLBACK_URL || '',
    });

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${merchantKey}`,
      'X-Merchant-Id': merchantId,
    };

    const apiSecret = process.env.SENTOO_API_SECRET;
    if (apiSecret) {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const signaturePayload = `${timestamp}.${requestBody}`;
      headers['X-Signature'] = generateHmacSignature(signaturePayload, apiSecret);
      headers['X-Timestamp'] = timestamp;
    }

    const response = await fetch(`${getSentooBaseUrl()}/v1/transactions`, {
      method: 'POST',
      headers,
      body: requestBody,
      signal: controller.signal,
    });

    if (!response.ok) {
      let body: any = null;
      try { body = await response.json(); } catch {}
      const userMessage = mapSentooError(response.status, response.statusText, body);
      logger.error(`Sentoo createTransaction error: HTTP ${response.status}`, { body });
      return { configured: true, success: false, error: userMessage };
    }

    const data = await response.json() as { paymentUrl?: string; transactionId?: string };
    return {
      configured: true,
      success: true,
      paymentUrl: data.paymentUrl,
      transactionId: data.transactionId,
      status: 'Issued'
    };
  } catch (error: any) {
    if (error.name === 'AbortError') {
      logger.error('Sentoo createTransaction timed out');
      return { configured: true, success: false, error: 'Bank payment request timed out. Please try again.' };
    }
    logger.error('Sentoo createTransaction error:', { error: error?.message });
    return { configured: true, success: false, error: 'Unable to connect to bank payment service. Please try again.' };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function getTransactionStatus(transactionId: string): Promise<SentooResponse> {
  const merchantKey = process.env.SENTOO_MERCHANT_KEY;
  const merchantId = process.env.SENTOO_MERCHANT_ID;

  if (!merchantKey || !merchantId) {
    return { 
      configured: false, 
      message: 'Local Bank payments being set up. Please try Card or contact support.' 
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const headers: Record<string, string> = {
      'Authorization': `Bearer ${merchantKey}`,
      'X-Merchant-Id': merchantId,
    };

    const apiSecret = process.env.SENTOO_API_SECRET;
    if (apiSecret) {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const signaturePayload = `${timestamp}.GET./v1/transactions/${transactionId}`;
      headers['X-Signature'] = generateHmacSignature(signaturePayload, apiSecret);
      headers['X-Timestamp'] = timestamp;
    }

    const response = await fetch(`${getSentooBaseUrl()}/v1/transactions/${transactionId}`, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      let body: any = null;
      try { body = await response.json(); } catch {}
      const userMessage = mapSentooError(response.status, response.statusText, body);
      logger.error(`Sentoo getTransactionStatus error: HTTP ${response.status}`, { body });
      return { configured: true, success: false, error: userMessage };
    }

    const data = await response.json() as { status?: SentooResponse['status'] };
    return {
      configured: true,
      success: true,
      status: data.status,
      transactionId
    };
  } catch (error: any) {
    if (error.name === 'AbortError') {
      logger.error('Sentoo getTransactionStatus timed out');
      return { configured: true, success: false, error: 'Status check timed out. Please try again.' };
    }
    logger.error('Sentoo getTransactionStatus error:', { error: error?.message });
    return { configured: true, success: false, error: 'Unable to check payment status. Please try again.' };
  } finally {
    clearTimeout(timeoutId);
  }
}

export function verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
  const expected = crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}
