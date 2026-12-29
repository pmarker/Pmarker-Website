import Stripe from "stripe";

const APPLICATION = "college-prep-app";
const MONTHLY_AMOUNT = 1499;

/** True when a saved Stripe ID does not exist in the connected account (e.g. test ID used live). */
export function isMissingStripeResource(error: unknown): boolean {
  return error instanceof Stripe.errors.StripeInvalidRequestError && error.code === "resource_missing";
}

/**
 * Price IDs differ between Stripe test and live accounts, so find the $14.99
 * monthly price by its product instead of storing an ID in configuration.
 */
export async function findMonthlyPriceId(stripe: Stripe): Promise<string | null> {
  const prices = stripe.prices.list({
    active: true,
    currency: "usd",
    type: "recurring",
    limit: 100,
    expand: ["data.product"],
  });
  for await (const price of prices) {
    const product = price.product;
    if (
      price.unit_amount === MONTHLY_AMOUNT
      && price.recurring?.interval === "month"
      && price.recurring.interval_count === 1
      && typeof product !== "string"
      && !product.deleted
      && product.active
      && product.metadata.application === APPLICATION
    ) {
      return price.id;
    }
  }
  return null;
}
