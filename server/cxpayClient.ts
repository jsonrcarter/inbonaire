export interface CXPayResponse {
  configured: boolean;
  message?: string;
  success?: boolean;
  transactionId?: string;
  vaultId?: string;
  error?: string;
}

export async function createCharge(amount: number, token: string, description: string): Promise<CXPayResponse> {
  const apiKey = process.env.CXPAY_API_KEY;
  if (!apiKey) {
    return { 
      configured: false, 
      message: 'Card payments being set up. Please try Local Bank or contact support.' 
    };
  }

  try {
    const response = await fetch('https://cxpay.transactiongateway.com/api/transact.php', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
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
    const responseCode = params.get('response');

    if (responseCode === '1') {
      return { 
        configured: true, 
        success: true, 
        transactionId: params.get('transactionid') || undefined 
      };
    } else {
      return { 
        configured: true, 
        success: false, 
        error: params.get('responsetext') || 'Transaction failed' 
      };
    }
  } catch (error) {
    console.error('CXPay createCharge error:', error);
    return { configured: true, success: false, error: 'Internal connection error' };
  }
}

export async function createCustomerVault(token: string): Promise<CXPayResponse> {
  const apiKey = process.env.CXPAY_API_KEY;
  if (!apiKey) {
    return { 
      configured: false, 
      message: 'Card payments being set up. Please try Local Bank or contact support.' 
    };
  }

  try {
    const response = await fetch('https://cxpay.transactiongateway.com/api/transact.php', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        security_key: apiKey,
        type: 'add_customer',
        payment_token: token,
      }).toString(),
    });

    const text = await response.text();
    const params = new URLSearchParams(text);
    const responseCode = params.get('response');

    if (responseCode === '1') {
      return { 
        configured: true, 
        success: true, 
        vaultId: params.get('customer_vault_id') || undefined 
      };
    } else {
      return { 
        configured: true, 
        success: false, 
        error: params.get('responsetext') || 'Failed to create vault' 
      };
    }
  } catch (error) {
    console.error('CXPay createCustomerVault error:', error);
    return { configured: true, success: false, error: 'Internal connection error' };
  }
}

export async function chargeVault(vaultId: string, amount: number, description: string): Promise<CXPayResponse> {
  const apiKey = process.env.CXPAY_API_KEY;
  if (!apiKey) {
    return { 
      configured: false, 
      message: 'Card payments being set up. Please try Local Bank or contact support.' 
    };
  }

  try {
    const response = await fetch('https://cxpay.transactiongateway.com/api/transact.php', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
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
    const responseCode = params.get('response');

    if (responseCode === '1') {
      return { 
        configured: true, 
        success: true, 
        transactionId: params.get('transactionid') || undefined 
      };
    } else {
      return { 
        configured: true, 
        success: false, 
        error: params.get('responsetext') || 'Transaction failed' 
      };
    }
  } catch (error) {
    console.error('CXPay chargeVault error:', error);
    return { configured: true, success: false, error: 'Internal connection error' };
  }
}
