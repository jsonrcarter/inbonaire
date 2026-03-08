import Stripe from 'stripe';

let cachedClient: Stripe | null = null;
let cachedPublishableKey: string | null = null;
let connectorSucceeded = false;

async function fetchConnectorCredentials(): Promise<{ secretKey: string; publishableKey: string } | null> {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY
    ? 'repl ' + process.env.REPL_IDENTITY
    : process.env.WEB_REPL_RENEWAL
      ? 'depl ' + process.env.WEB_REPL_RENEWAL
      : null;

  if (!xReplitToken || !hostname) return null;

  const connectorName = 'stripe';
  const isProduction = process.env.REPLIT_DEPLOYMENT === '1';
  const targetEnvironment = isProduction ? 'production' : 'development';

  const url = new URL(`https://${hostname}/api/v2/connection`);
  url.searchParams.set('include_secrets', 'true');
  url.searchParams.set('connector_names', connectorName);
  url.searchParams.set('environment', targetEnvironment);

  const response = await fetch(url.toString(), {
    headers: {
      'Accept': 'application/json',
      'X-Replit-Token': xReplitToken
    }
  });

  if (!response.ok) return null;

  const data = await response.json();
  const connectionSettings = data.items?.[0];

  if (!connectionSettings?.settings?.secret) return null;

  return {
    secretKey: connectionSettings.settings.secret,
    publishableKey: connectionSettings.settings.publishable || '',
  };
}

async function initializeStripe(): Promise<void> {
  if (connectorSucceeded) return;

  try {
    const connectorCreds = await fetchConnectorCredentials();
    if (connectorCreds) {
      cachedClient = new Stripe(connectorCreds.secretKey);
      cachedPublishableKey = connectorCreds.publishableKey;
      connectorSucceeded = true;
      const isProduction = process.env.REPLIT_DEPLOYMENT === '1';
      console.log(`Stripe initialized via Replit connector (${isProduction ? 'production' : 'development'})`);
      return;
    }
  } catch (error) {
    console.error('Stripe connector fetch failed, will retry on next call:', error);
  }

  if (!cachedClient && process.env.STRIPE_SECRET_KEY) {
    cachedClient = new Stripe(process.env.STRIPE_SECRET_KEY);
    cachedPublishableKey = process.env.VITE_STRIPE_PUBLIC_KEY || null;
    connectorSucceeded = true;
    console.log('Stripe initialized via STRIPE_SECRET_KEY env var');
  }
}

export async function getStripeClient(): Promise<Stripe | null> {
  await initializeStripe();
  return cachedClient;
}

export async function getStripePublishableKey(): Promise<string | null> {
  await initializeStripe();
  return cachedPublishableKey;
}
