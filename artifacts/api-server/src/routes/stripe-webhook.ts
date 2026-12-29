import { Router } from "express";
import express from "express";
import {
  ReceiveStripeWebhookHeader,
  ReceiveStripeWebhookResponse,
} from "@workspace/api-zod";
import { WebhookHandlers } from "../lib/webhookHandlers";
import { apiError } from "../lib/responses";

const router = Router();

router.post("/stripe/webhook", express.raw({ type: "application/json", limit: "1mb" }), async (req, res): Promise<void> => {
  const signatureHeader = req.headers["stripe-signature"];
  const parsedHeader = ReceiveStripeWebhookHeader.safeParse({
    "stripe-signature": Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader,
  });
  if (!parsedHeader.success) {
    res.status(400).json(apiError("missing_signature"));
    return;
  }

  if (!Buffer.isBuffer(req.body)) {
    res.status(400).json(apiError("invalid_webhook_body"));
    return;
  }

  try {
    await WebhookHandlers.processWebhook(req.body, parsedHeader.data["stripe-signature"]);
    res.status(200).json(ReceiveStripeWebhookResponse.parse({ received: true }));
  } catch {
    req.log.warn("Stripe webhook could not be processed.");
    res.status(400).json(apiError("webhook_processing_failed"));
  }
});

export default router;
