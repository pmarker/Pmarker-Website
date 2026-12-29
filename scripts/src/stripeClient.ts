import { ReplitConnectors } from "@replit/connectors-sdk";
import Stripe from "stripe";

type StripeConnectionSettings = {
  secret?: string;
  secret_key?: string;
};

type ConnectionResponse = {
  items?: Array<{ settings?: StripeConnectionSettings }>;
};

export async function getUncachableStripeClient(): Promise<Stripe> {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  if (!hostname) {
    throw new Error("Stripe integration is not available in this script environment.");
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
  const secretKey = data.items?.[0]?.settings?.secret
    ?? data.items?.[0]?.settings?.secret_key;
  if (!secretKey) throw new Error("Stripe is not connected or its secret key is unavailable.");
  return new Stripe(secretKey);
}
