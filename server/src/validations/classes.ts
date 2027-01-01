import { z } from "zod";
import { email, id, params } from "./common.js";

const name = z.string().trim().min(2, "Give the class a name.").max(120);
const when = z.string().datetime({ offset: true }).nullable();
const courseIds = z.array(id).min(1, "Pick at least one course.").max(20);

/** A class cannot end before it starts. Applied to bodies that carry both dates. */
const datesInOrder = (value: { startsAt?: string | null; endsAt?: string | null }) =>
  !value.startsAt || !value.endsAt || new Date(value.endsAt) > new Date(value.startsAt);
const datesMessage = { message: "The end date must be after the start date.", path: ["endsAt"] };

export const classIdParams = params("classId");
export const classMemberParams = z.object({ classId: id, userId: id });
/** Join codes are stored in upper case; accept whatever the learner typed. */
export const classCodeParams = z.object({ code: z.string().trim().min(4).max(16).transform((value) => value.toUpperCase()) });

export const createClassBody = z
  .object({ name, courseIds, startsAt: when.optional(), endsAt: when.optional(), organizationId: id.nullable().optional() })
  .refine(datesInOrder, datesMessage);

export const updateClassBody = z
  .object({
    name: name.optional(),
    courseIds: courseIds.optional(),
    startsAt: when.optional(),
    endsAt: when.optional(),
    archived: z.boolean().optional(),
    /** Organization admins only: hand the class to another mentor or admin of the organization. */
    teacherId: id.optional(),
  })
  .refine(datesInOrder, datesMessage);

/** The organisation's learners to add, by id (picked from the list) and/or email (pasted). */
export const addClassLearnersBody = z
  .object({
    userIds: z.array(id).max(200).default([]),
    emails: z.array(email).max(200).default([]),
  })
  .refine((value) => value.userIds.length + value.emails.length > 0, { message: "Choose at least one learner.", path: ["userIds"] });

export const classLearnerCandidatesQuery = z.object({
  q: z.string().trim().max(100).optional(),
  offset: z.coerce.number().int().min(0).max(10_000).default(0),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/** Module due dates in `items`, whole-course ones in `courses`. `dueAt: null` clears a due date. */
export const classDueDatesBody = z
  .object({
    items: z.array(z.object({ moduleId: id, dueAt: when })).max(500).default([]),
    courses: z.array(z.object({ courseId: id, dueAt: when })).max(20).default([]),
  })
  .refine((body) => body.items.length + body.courses.length > 0, { message: "Send at least one due date.", path: ["items"] });
