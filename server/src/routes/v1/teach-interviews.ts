import { Router } from "express";
import { z } from "zod";
import * as teachInterviews from "../../controllers/teach-interviews.js";
import { authenticate } from "../../middlewares/authenticate.js";
import { requireClassTeacher } from "../../middlewares/require-class-teacher.js";
import { requireVerified } from "../../middlewares/require-verified.js";
import { validate, validateBody, validateParams } from "../../middlewares/validate.js";
import {
  CreateAssignedInterviewSchema,
  UpdateAssignedInterviewSchema,
} from "../../shared/api/assigned-interviews.js";

const interviewIdParams = z.object({
  id: z.string().trim().min(1).max(64),
});

// Mentor & organisation teacher routes for assigning custom persona mock interviews.
const router = Router();
router.use(authenticate, requireVerified, requireClassTeacher);

router.get("/", teachInterviews.list);
router.post("/", validateBody(CreateAssignedInterviewSchema), teachInterviews.create);
router.get("/:id", validateParams(interviewIdParams), teachInterviews.getOne);
router.patch("/:id", validate({ params: interviewIdParams, body: UpdateAssignedInterviewSchema }), teachInterviews.update);

export default router;
