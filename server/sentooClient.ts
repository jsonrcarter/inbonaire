/**
 * sentooClient.ts — Sentoo local bank payment integration (Bonaire BES islands)
 *
 * Required environment variables (set in Replit Secrets when you have your merchant account):
 *   SENTOO_MERCHANT_KEY   — Bearer token from your Sentoo merchant dashboard
 *   SENTOO_MERCHANT_ID    — Merchant ID from Sentoo dashboard
 *   SENTOO_CALLBACK_URL   — Your app's Sentoo return URL, e.g. https://yourdomain.com/payment/bank-return
 *   SENTOO_WEBHOOK_SECRET — (Optional) If set, webhook signature verification is enforced.
 *                          When absent, webhooks are accepted without signature checks.
 *
 * Without these keys the client returns { configured: false } and the app shows a graceful fallback.
 */

export interface SentooResponse {
  configured: boolean;
  message?: string;
  success?: boolean;
  paymentUrl?: string;
  transactionId?: string;
  status?: 'Issued' | 'Pending' | 'Success' | 'Failed';
  error?: string;
}

export async function createTransaction(amount: number, description: string): Promise<SentooResponse> {
  const merchantKey = process.env.SENTOO_MERCHANT_KEY;
  const merchantId = process.env.SENTOO_MERCHANT_ID;

  if (!merchantKey || !merchantId) {
    return { 
      configured: false, 
      message: 'Local Bank payments being set up. Please try Card or contact support.' 
    };
  }

  // NOTE: This is a placeholder for the actual Sentoo API call structure.
  // Sentoo usually requires a signature and specific headers.
  // For now, we implement the structure ready for the API integration.
  try {
    // Replace with actual Sentoo endpoint
    const response = await fetch('https://api.sentoo.io/v1/transactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${merchantKey}`,
        'X-Merchant-Id': merchantId
      },
      body: JSON.stringify({
        amount: amount.toFixed(2),
        description,
        currency: 'USD', // Bonaire uses USD (BES islands)
        callbackUrl: process.env.SENTOO_CALLBACK_URL || '',
      }),
    });

    if (!response.ok) {
        throw new Error(`Sentoo API error: ${response.statusText}`);
    }

    const data = await response.json();
    return {
      configured: true,
      success: true,
      paymentUrl: data.paymentUrl,
      transactionId: data.transactionId,
      status: 'Issued'
    };
  } catch (error) {
    console.error('Sentoo createTransaction error:', error);
    return { configured: true, success: false, error: 'Internal connection error' };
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

  try {
    // Replace with actual Sentoo endpoint
    const response = await fetch(`https://api.sentoo.io/v1/transactions/${transactionId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${merchantKey}`,
        'X-Merchant-Id': merchantId
      }
    });

    if (!response.ok) {
        throw new Error(`Sentoo API error: ${response.statusText}`);
    }

    const data = await response.json();
    return {
      configured: true,
      success: true,
      status: data.status, // Issued/Pending/Success/Failed
      transactionId
    };
  } catch (error) {
    console.error('Sentoo getTransactionStatus error:', error);
    return { configured: true, success: false, error: 'Internal connection error' };
  }
}
