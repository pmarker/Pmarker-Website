import { ReplitConnectors } from "@replit/connectors-sdk";
import Stripe from "stripe";
import { StripeSync } from "stripe-replit-sync";

type StripeConnectionSettings = {
  secret?: string;
  secret_key?: string;
  webhook_secret?: string;
};

type ConnectionResponse = {
  items?: Array<{ settings?: StripeConnectionSettings }>;
};

async function getStripeCredentials(): Promise<{ secretKey: string; webhookSecret?: string }> {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  if (!hostname) {
    throw new Error("Stripe integration is not available in this server environment.");
  }

  const headers = await new ReplitConnectors().getProxyHeaders("stripe");
  const response = await fetch(
    `https://${hostname}/api/v2/connection?include_secrets=true&connector_names=stripe`,
    { headers, signal: AbortSignal.timeout(10_000) },
  );
  if (!response.ok) {
    throw new Error(`Stripe credentials could not be loaded (HTTP ${response.status}).`);
  }

  const data = (await response.json()) as ConnectionResponse;
  const settings = data.items?.[0]?.settings;
  const secretKey = settings?.secret ?? settings?.secret_key;
  if (!secretKey) {
    throw new Error("Stripe is not connected or its secret key is unavailable.");
  }

  return { secretKey, webhookSecret: settings?.webhook_secret };
}

export async function getUncachableStripeClient(): Promise<Stripe> {
  const { secretKey } = await getStripeCredentials();
  return new Stripe(secretKey);
}

export async function getStripeSync(): Promise<StripeSync> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required for Stripe synchronization.");

  const { secretKey, webhookSecret } = await getStripeCredentials();
  return new StripeSync({
    poolConfig: { connectionString: databaseUrl },
    stripeSecretKey: secretKey,
    stripeWebhookSecret: webhookSecret ?? "",
  });
}
