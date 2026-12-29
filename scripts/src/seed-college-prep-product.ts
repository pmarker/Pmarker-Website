import { getUncachableStripeClient } from "./stripeClient";

const PRODUCT_NAME = "College Prep App Monthly";
const MONTHLY_AMOUNT = 1499;

async function seedSubscriptionPrice(): Promise<void> {
  const stripe = await getUncachableStripeClient();
  const found = await stripe.products.search({
    query: "metadata['application']:'college-prep-app' AND active:'true'",
  });
  const product = found.data.find((item) => item.name === PRODUCT_NAME)
    ?? await stripe.products.create({
      name: PRODUCT_NAME,
      description: "Monthly access to the College Prep App family scholarship workspace.",
      metadata: { application: "college-prep-app" },
    }, { idempotencyKey: "college-prep-app-monthly-product-v1" });

  const prices = await stripe.prices.list({ product: product.id, active: true, limit: 100 });
  const price = prices.data.find((item) =>
    item.currency === "usd"
    && item.unit_amount === MONTHLY_AMOUNT
    && item.recurring?.interval === "month"
    && item.recurring?.interval_count === 1,
  ) ?? await stripe.prices.create({
    product: product.id,
    unit_amount: MONTHLY_AMOUNT,
    currency: "usd",
    recurring: { interval: "month" },
    metadata: { application: "college-prep-app" },
  }, { idempotencyKey: "college-prep-app-monthly-price-1499-v1" });

  console.log(`College Prep product ready. Product ID: ${product.id}`);
  console.log(`Monthly price ready: $14.99 USD. Set STRIPE_MONTHLY_PRICE_ID to ${price.id}.`);
}

seedSubscriptionPrice().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Stripe product setup failed.");
  process.exitCode = 1;
});
