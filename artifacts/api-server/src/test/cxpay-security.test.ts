import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../logger', () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    http: vi.fn(),
    debug: vi.fn(),
  },
}));

import {
  shouldApplyAvs,
  createCharge,
  binLookup,
  setupPayerAuth,
  checkPayerAuthEnrollment,
  validatePayerAuthResults,
  type BillingAddress,
} from '../cxpayClient';

const REST_ENV = {
  CXPAY_MERCHANT_ID: 'test_merchant',
  CXPAY_REST_KEY_ID: 'test_key_id',
  CXPAY_REST_SHARED_SECRET: Buffer.from('test_shared_secret').toString('base64'),
};

const BILLING: BillingAddress = {
  firstName: 'Jane',
  lastName: 'Doe',
  address1: '123 Main St',
  locality: 'Kralendijk',
  postalCode: '00000',
  country: 'BQ',
};

/**
 * Captures every fetch call and replies with a queue of canned CyberSource
 * responses. Each entry mirrors what cybersourceRequest expects: a Response-like
 * object exposing `.status` and `.text()` (the raw JSON body).
 */
let fetchCalls: Array<{ url: string; method: string; body: any }>;
let responseQueue: Array<{ status: number; data: any }>;

function enqueue(status: number, data: any) {
  responseQueue.push({ status, data });
}

function lastChargeBody(): any {
  const charge = fetchCalls.find((c) => c.url.includes('/pts/v2/payments'));
  if (!charge) throw new Error('no /pts/v2/payments call captured');
  return charge.body;
}

beforeEach(() => {
  fetchCalls = [];
  responseQueue = [];
  Object.assign(process.env, REST_ENV);

  vi.stubGlobal('fetch', vi.fn(async (url: string, init: any) => {
    fetchCalls.push({
      url: String(url),
      method: init?.method,
      body: init?.body ? JSON.parse(init.body) : undefined,
    });
    const next = responseQueue.shift();
    if (!next) throw new Error(`unexpected fetch to ${url} (response queue empty)`);
    return {
      status: next.status,
      text: async () => JSON.stringify(next.data),
    } as any;
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  delete process.env.CXPAY_MERCHANT_ID;
  delete process.env.CXPAY_REST_KEY_ID;
  delete process.env.CXPAY_REST_SHARED_SECRET;
});

describe('shouldApplyAvs', () => {
  it('applies AVS for US/CA/UK issuers (case/whitespace insensitive)', () => {
    expect(shouldApplyAvs('US')).toBe(true);
    expect(shouldApplyAvs('CA')).toBe(true);
    expect(shouldApplyAvs('GB')).toBe(true);
    expect(shouldApplyAvs('UK')).toBe(true);
    expect(shouldApplyAvs(' us ')).toBe(true);
    expect(shouldApplyAvs('gb')).toBe(true);
  });

  it('omits AVS for Caribbean/other issuers and unknown country', () => {
    expect(shouldApplyAvs('BQ')).toBe(false);
    expect(shouldApplyAvs('CW')).toBe(false);
    expect(shouldApplyAvs(null)).toBe(false);
    expect(shouldApplyAvs(undefined)).toBe(false);
    expect(shouldApplyAvs('')).toBe(false);
  });
});

describe('createCharge — CVV + AVS handling', () => {
  it('always requests CVN verification (ignoreCvResult=false)', async () => {
    enqueue(201, { status: 'AUTHORIZED', id: 'pay_1' });
    const res = await createCharge(10, 'tok_visa', 'order', {});
    expect(res.success).toBe(true);
    expect(res.transactionId).toBe('pay_1');
    expect(lastChargeBody().processingInformation.ignoreCvResult).toBe(false);
  });

  it('applies billTo (AVS) for a US-issued card and does NOT set ignoreAvsResult', async () => {
    enqueue(201, { status: 'AUTHORIZED', id: 'pay_us' });
    const res = await createCharge(25, 'tok_us', 'order', {
      billingAddress: { ...BILLING, country: 'US' },
      binCountry: 'US',
    });
    expect(res.success).toBe(true);
    const body = lastChargeBody();
    expect(body.orderInformation.billTo).toBeDefined();
    expect(body.orderInformation.billTo.country).toBe('US');
    expect(body.processingInformation.ignoreAvsResult).toBeUndefined();
    // binCountry supplied → no extra BIN lookup call
    expect(fetchCalls.some((c) => c.url.includes('/risk/v1/bin-lookups'))).toBe(false);
  });

  it('overrides AVS (ignoreAvsResult=true, no billTo) for a Caribbean BIN', async () => {
    enqueue(201, { status: 'AUTHORIZED', id: 'pay_bq' });
    const res = await createCharge(25, 'tok_bq', 'order', {
      billingAddress: BILLING,
      binCountry: 'BQ',
    });
    expect(res.success).toBe(true);
    const body = lastChargeBody();
    expect(body.orderInformation?.billTo).toBeUndefined();
    expect(body.processingInformation.ignoreAvsResult).toBe(true);
  });

  it('falls back to a BIN lookup when binCountry is absent, then applies AVS for US', async () => {
    enqueue(200, { issuerInformation: { country: 'US' } }); // bin-lookups
    enqueue(201, { status: 'AUTHORIZED', id: 'pay_lookup' }); // payments
    const res = await createCharge(40, 'tok_lookup', 'order', { billingAddress: { ...BILLING, country: 'US' } });
    expect(res.success).toBe(true);
    expect(fetchCalls.some((c) => c.url.includes('/risk/v1/bin-lookups'))).toBe(true);
    expect(lastChargeBody().orderInformation.billTo.country).toBe('US');
  });

  it('attaches the 3DS authenticationTransactionId to the charge', async () => {
    enqueue(201, { status: 'AUTHORIZED', id: 'pay_3ds' });
    const res = await createCharge(50, 'tok_3ds', 'order', {
      payerAuth: { authenticationTransactionId: 'auth_txn_123' },
    });
    expect(res.success).toBe(true);
    expect(lastChargeBody().consumerAuthenticationInformation.authenticationTransactionId).toBe('auth_txn_123');
  });

  it('surfaces a friendly CVV-mismatch message when the processor declines on CVN', async () => {
    enqueue(201, { status: 'DECLINED', reason: 'CVN_NOT_MATCH' });
    const res = await createCharge(15, 'tok_cvv', 'order', {});
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/security code/i);
  });
});

describe('binLookup', () => {
  it('returns the issuing country on success', async () => {
    enqueue(200, { issuerInformation: { country: 'us' } });
    const res = await binLookup({ token: 'tok' });
    expect(res).toMatchObject({ configured: true, success: true, country: 'US' });
  });

  it('degrades gracefully (configured:false) when REST creds are absent', async () => {
    delete process.env.CXPAY_REST_KEY_ID;
    const res = await binLookup({ token: 'tok' });
    expect(res).toEqual({ configured: false, success: false });
    expect(fetchCalls.length).toBe(0);
  });
});

describe('3DS Payer Authentication', () => {
  it('setupPayerAuth returns DDC details on COMPLETED', async () => {
    enqueue(201, {
      status: 'COMPLETED',
      consumerAuthenticationInformation: {
        accessToken: 'jwt_ddc',
        deviceDataCollectionUrl: 'https://centinelapi.cardinalcommerce.com/V1/Cruise/Collect',
        referenceId: 'ref_1',
      },
    });
    const res = await setupPayerAuth({ token: 'tok' });
    expect(res).toMatchObject({
      configured: true,
      success: true,
      accessToken: 'jwt_ddc',
      referenceId: 'ref_1',
    });
  });

  it('checkPayerAuthEnrollment — frictionless flow (AUTHENTICATION_SUCCESSFUL)', async () => {
    enqueue(201, {
      status: 'AUTHENTICATION_SUCCESSFUL',
      consumerAuthenticationInformation: { authenticationTransactionId: 'auth_ok' },
    });
    const res = await checkPayerAuthEnrollment({ token: 'tok' }, 30, { referenceId: 'ref_1' });
    expect(res.success).toBe(true);
    expect(res.challengeRequired).toBe(false);
    expect(res.authenticationTransactionId).toBe('auth_ok');
  });

  it('checkPayerAuthEnrollment — challenge flow (PENDING_AUTHENTICATION)', async () => {
    enqueue(201, {
      status: 'PENDING_AUTHENTICATION',
      consumerAuthenticationInformation: {
        stepUpUrl: 'https://centinelapi.cardinalcommerce.com/V2/Cruise/StepUp',
        accessToken: 'jwt_stepup',
        authenticationTransactionId: 'auth_challenge',
      },
    });
    const res = await checkPayerAuthEnrollment({ token: 'tok' }, 30, { referenceId: 'ref_1', returnUrl: 'https://app/return' });
    expect(res.success).toBe(true);
    expect(res.challengeRequired).toBe(true);
    expect(res.stepUpUrl).toContain('StepUp');
    expect(res.accessToken).toBe('jwt_stepup');
    expect(res.authenticationTransactionId).toBe('auth_challenge');
  });

  it('validatePayerAuthResults — succeeds only for AUTHENTICATION_SUCCESSFUL', async () => {
    enqueue(201, { status: 'AUTHENTICATION_SUCCESSFUL' });
    const ok = await validatePayerAuthResults('auth_challenge');
    expect(ok.success).toBe(true);

    enqueue(201, { status: 'AUTHENTICATION_FAILED', reason: 'PROCESSOR_DECLINED' });
    const bad = await validatePayerAuthResults('auth_challenge');
    expect(bad.success).toBe(false);
    expect(bad.error).toBeTruthy();
  });
});
