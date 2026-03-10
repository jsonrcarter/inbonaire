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

const CYBERSOURCE_HOST = 'api.cybersource.com';

interface CybersourceCredentials {
  merchantId: string;
  keyId: string;
  sharedSecret: string;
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
  const date = new Date().toUTCString();
  const payload = body ? JSON.stringify(body) : '';
  const digest = body ? generateDigest(payload) : null;

  const signature = generateSignature(
    method, resource, CYBERSOURCE_HOST, date, digest,
    creds.merchantId, creds.keyId, creds.sharedSecret
  );

  const headers: Record<string, string> = {
    'Host': CYBERSOURCE_HOST,
    'Date': date,
    'v-c-merchant-id': creds.merchantId,
    'Signature': signature,
    'Content-Type': 'application/json',
  };

  if (digest) {
    headers['Digest'] = digest;
  }

  const url = `https://${CYBERSOURCE_HOST}${resource}`;
  const response = await fetch(url, {
    method,
    headers,
    body: body ? payload : undefined,
  });

  const responseText = await response.text();
  let responseData: any;
  try {
    responseData = JSON.parse(responseText);
  } catch {
    responseData = { rawResponse: responseText };
  }

  return { status: response.status, data: responseData };
}

async function cybersourceRequestWithFallback(
  method: string,
  resource: string,
  body: any
): Promise<{ status: number; data: any } | null> {
  const primaryCreds = getCybersourceCredentials(false);
  if (primaryCreds) {
    try {
      const result = await cybersourceRequest(method, resource, body, primaryCreds);
      if (result.status !== 401 && result.status !== 403) {
        return result;
      }
      console.warn('CXPay: Primary key auth failed, trying backup...');
    } catch (error) {
      console.warn('CXPay: Primary key request failed, trying backup...', error);
    }
  }

  const backupCreds = getCybersourceCredentials(true);
  if (backupCreds) {
    try {
      return await cybersourceRequest(method, resource, body, backupCreds);
    } catch (error) {
      console.error('CXPay: Backup key request also failed:', error);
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
  const response = await fetch('https://cxpay.transactiongateway.com/api/transact.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      security_key: apiKey,
      type: 'sale',
      amount: amount.toFixed(2),
      payment_token: token,
      order_description: description,
    }).toString(),
  });

  const text = await response.text();
  const params = new URLSearchParams(text);
  if (params.get('response') === '1') {
    return { configured: true, success: true, transactionId: params.get('transactionid') || undefined };
  }
  return { configured: true, success: false, error: params.get('responsetext') || 'Transaction failed' };
}

async function legacyCreateCustomerVault(token: string): Promise<CXPayResponse> {
  const apiKey = process.env.CXPAY_API_KEY!;
  const response = await fetch('https://cxpay.transactiongateway.com/api/transact.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      security_key: apiKey,
      type: 'add_customer',
      payment_token: token,
    }).toString(),
  });

  const text = await response.text();
  const params = new URLSearchParams(text);
  if (params.get('response') === '1') {
    return { configured: true, success: true, vaultId: params.get('customer_vault_id') || undefined };
  }
  return { configured: true, success: false, error: params.get('responsetext') || 'Failed to create vault' };
}

async function legacyChargeVault(vaultId: string, amount: number, description: string): Promise<CXPayResponse> {
  const apiKey = process.env.CXPAY_API_KEY!;
  const response = await fetch('https://cxpay.transactiongateway.com/api/transact.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      security_key: apiKey,
      type: 'sale',
      amount: amount.toFixed(2),
      customer_vault_id: vaultId,
      order_description: description,
    }).toString(),
  });

  const text = await response.text();
  const params = new URLSearchParams(text);
  if (params.get('response') === '1') {
    return { configured: true, success: true, transactionId: params.get('transactionid') || undefined };
  }
  return { configured: true, success: false, error: params.get('responsetext') || 'Transaction failed' };
}

export async function createCharge(amount: number, token: string, description: string): Promise<CXPayResponse> {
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
          error: data.message || data.reason || data.status || 'Payment failed'
        };
      }
    } catch (error) {
      console.error('CXPay REST createCharge error:', error);
    }
  }

  if (hasLegacyKey()) {
    try {
      return await legacyCreateCharge(amount, token, description);
    } catch (error) {
      console.error('CXPay legacy createCharge error:', error);
      return { configured: true, success: false, error: 'Internal connection error' };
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
          error: data.message || data.reason || 'Failed to create vault'
        };
      }
    } catch (error) {
      console.error('CXPay REST createCustomerVault error:', error);
    }
  }

  if (hasLegacyKey()) {
    try {
      return await legacyCreateCustomerVault(token);
    } catch (error) {
      console.error('CXPay legacy createCustomerVault error:', error);
      return { configured: true, success: false, error: 'Internal connection error' };
    }
  }

  return {
    configured: false,
    message: 'Card payments being set up. Please try Local Bank or contact support.'
  };
}

export async function chargeVault(vaultId: string, amount: number, description: string): Promise<CXPayResponse> {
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
          error: data.message || data.reason || data.status || 'Transaction failed'
        };
      }
    } catch (error) {
      console.error('CXPay REST chargeVault error:', error);
    }
  }

  if (hasLegacyKey()) {
    try {
      return await legacyChargeVault(vaultId, amount, description);
    } catch (error) {
      console.error('CXPay legacy chargeVault error:', error);
      return { configured: true, success: false, error: 'Internal connection error' };
    }
  }

  return {
    configured: false,
    message: 'Card payments being set up. Please try Local Bank or contact support.'
  };
}
