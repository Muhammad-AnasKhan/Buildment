import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { requireVerified } from "../../middlewares/require-verified.js";
import { listInterviewTracks } from "../../services/ai/interview/catalog.js";
import { ok } from "../../utils/responses.js";

const router = Router();
router.use(authenticate, requireVerified);
router.get("/tracks", async (_req, res) => {
  ok(res, await listInterviewTracks());
});

export default router;
