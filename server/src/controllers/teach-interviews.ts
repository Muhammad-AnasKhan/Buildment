import type { Request, Response } from "express";
import type {
  CreateAssignedInterviewInput,
  UpdateAssignedInterviewInput,
} from "../shared/api/assigned-interviews.js";
import {
  createMentorAssignedInterview,
  getMentorAssignedInterview,
  listMentorAssignedInterviews,
  updateMentorAssignedInterview,
} from "../services/ai/voice/assigned.js";
import { created, ok } from "../utils/responses.js";

export async function list(req: Request, res: Response) {
  const interviews = await listMentorAssignedInterviews(req.user!);
  ok(res, { interviews });
}

export async function create(req: Request, res: Response) {
  const body = req.body as CreateAssignedInterviewInput;
  const interview = await createMentorAssignedInterview(req.user!, body);
  created(res, { interview });
}

export async function getOne(req: Request, res: Response) {
  const interview = await getMentorAssignedInterview(req.user!, String(req.params.id));
  ok(res, { interview });
}

export async function update(req: Request, res: Response) {
  const body = req.body as UpdateAssignedInterviewInput;
  const interview = await updateMentorAssignedInterview(req.user!, String(req.params.id), body);
  ok(res, { interview });
}
