import { getAuth } from "@clerk/express";
import type { RequestHandler } from "express";

declare global {
  namespace Express {
    interface Request {
      collegePrepUserId?: string;
    }
  }
}

export const requireAuth: RequestHandler = (req, res, next) => {
  const userId = getAuth(req).userId;
  if (!userId) {
    res.status(401).json({ error: "sign_in_required" });
    return;
  }
  req.collegePrepUserId = userId;
  next();
};
