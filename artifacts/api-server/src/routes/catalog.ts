import { Router } from "express";
import curatedCatalogCsv from "../../../college-prep-app/src/data/college-prep-scholarships.csv";
import { GetStarterCatalogResponse } from "@workspace/api-zod";
import { requireAuth } from "../middlewares/requireAuth";
import { ensureCollegePrepUser, requirePaidAccess } from "../lib/college-prep-access";
import { apiError } from "../lib/responses";

const router = Router();

router.get("/catalog/starter", requireAuth, async (req, res): Promise<void> => {
  try {
    await ensureCollegePrepUser(req.collegePrepUserId!);
    if (!(await requirePaidAccess(req.collegePrepUserId!))) {
      res.status(402).json(apiError("subscription_required"));
      return;
    }

    res.set("Cache-Control", "private, no-store").json(
      GetStarterCatalogResponse.parse({ csv: curatedCatalogCsv }),
    );
  } catch {
    req.log.warn("Private starter catalog could not be loaded.");
    res.status(503).json(apiError("catalog_unavailable"));
  }
});

export default router;
