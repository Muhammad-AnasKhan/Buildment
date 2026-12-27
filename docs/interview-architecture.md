# Interview tracks in Edorax

## Audit baseline

This audit was checked against `main` at `b9750c8c`.

| Area | Found in the repository |
|---|---|
| Layout | Independent pnpm apps: `server/` and `frontend/`, plus `packages/learning-ui` and `desktop/`. pnpm 12.11.2. Root `engines.node` is 24.x, the API accepts `>=20.19`. |
| Web | Next.js 16.4.5 (App Router), React 19.2.4, TypeScript, Tailwind 4, shadcn/ui |
| API | Express 5, TypeScript, Zod 4, Prisma 7 on PostgreSQL through `adapter-pg` |
| Tests | Vitest and Supertest (API, serial, real Postgres), Vitest and Playwright (web) |
| Contracts | Source in `server/src/shared`, copied to `frontend/src/shared` with `pnpm sync-shared` |

## Where the feature belongs

Put learner pages under `frontend/src/app/(learn)` and teaching tools under `(teach)/workspace`. Reuse `components/ui` Card, Button, Badge and Input, the profile's `AiKeySettings`, and `components/voice/VoiceAiWidget` for transport patterns. The text interview block client lives in `frontend/src/blocks/ai-interview` with presentation code in `packages/learning-ui`.

The API owns sessions and data. Follow `server/src/routes/v1/blocks.ts` through `controllers/ai-interview.ts` to `services/ai/interview/service.ts`. `authenticate` resolves cookie or bearer sessions and device state. Validate params and bodies with Zod, apply rate limits, and respond with `ok` and `AppError`. Derive identity from `req.user` and scope every attempt query to its owner. Use `services/auth/access-rules.ts` `canAccessTeachSurface` for platform MENTOR and ADMIN writes. `requireInstructor` also admits organization teachers, which is too broad for platform defaults.

## Existing interview features

### Text interview block

The four POST actions (start, answer, finish, abandon) check block access. Active sessions resume by user and block. Turns live in the transcript JSON. Finish validates feedback and writes a Response and block stats in one transaction. `shared/blocks/ai-interview/grade.ts` and `report.ts` describe completion, and the private rubric stays in `Block.config`. This flow must keep working unchanged.

### Voice mock interview

`main` already ships a Gemini Live voice mock interview, separate from the block above:

- `VoiceSession` stores mode, transcript, summary, `maxTurns` and `maxDurationSeconds`.
- `shared/voice/modes.ts` sets 8 minutes and 20 turns. A 25-minute limit was tried and set back to 8 in #498.
- `INTERVIEW_SILENCE_TIMEOUT_SECONDS` is 60. `components/voice/interview-silence.ts` decides on the client, and the widget then abandons the session. No cancellation reason is stored, and the server does not enforce it.
- `services/ai/voice/live.ts` mints short-lived Gemini Live tokens.
- `/mock-interviews` is the page for this flow and its past reports.

PR 7 must extend this, not build a second voice stack.

## Reuse plan

| PR | Reuse | Add or change |
|---|---|---|
| 2 | Prisma migrations and seed | `InterviewTrack`, `InterviewTopic` |
| 3 | `AiInterviewSession`, `canAccessTeachSurface` | `InterviewSettings`, timing snapshot |
| 4 | Route, controller, service pattern; UI components | Public track projection without rubric fields |
| 5 | `AiInterviewSession` statuses | Idempotency key, cancellation reason and time, expiry |
| 6 | `AiCredential`, `credential-crypto.ts`, `AiKeySettings` | Possibly one key per provider |
| 7 | `VoiceSession`, `live.ts`, silence helper | Attempt binding, server deadlines, BYOK-only tokens |
| 8 to 11 | `prompts.ts`, feedback validation | Report model, server-side scoring |
| 12 | Course catalog and access rules | Curated topic mappings |

## Data decisions

1. Tracks and topics are versioned data. Private guidance and criteria stay out of the public projection. `server/scripts/seed-interview-tracks.ts` seeds only the catalog, because the general development seed also updates seeded users' passwords.
2. An `AiInterviewSession` references exactly one block or one track. Track attempts store resolved duration and silence window once, set by a database trigger. Block sessions have no timer. A single settings row supplies global timing, and only duration has a per-track override. Mentor-level overrides are not implemented.
3. PR 5 should resume by owner and idempotency key, use `ACTIVE` for in progress, `ABANDONED` with a reason and timestamp for cancellation, and `FINISHED` for submission. Record expiry and evaluation state separately so retries never reopen a session.
4. PRs 8 to 11 should add one report per eligible attempt and persist rubric and scoring versions. Score on the server from validated 0 to 100 evidence and weights. Exclude cancelled sessions and incompatible versions from comparisons.

## Credentials and voice

The learner `ai-credential` routes already support save, test, model selection and removal behind `/settings/profile#ai-interviews`. `services/ai/credentials.ts` validates OpenRouter, Gemini and Anthropic keys. `AiCredential.userId` is unique, so switching provider replaces the saved key. If both keys must coexist, PR 6 needs provider-scoped uniqueness, explicit selection and a migration of every single-key lookup. Keep AES-256-GCM with user-bound associated data, expose only masked status, and never log keys or token URLs.

`resolveLiveGeminiKey` can fall back to the server's `GEMINI_API_KEY`. The new interview path must require the learner's own Gemini key before issuing a token and fail closed. Check current provider constraints before shipping. No live provider call was made for this audit.

PR 7 should bind `VoiceSession` to the attempt, cap reconnects at the original deadline and close transport on all terminal paths. Start the silence window after interviewer output ends and reset it only on meaningful candidate speech. A direct browser stream needs trustworthy activity signals and a way to enforce termination. Verify these before choosing direct streaming over a server relay.

## Catalog and rollout

`Course` has slug, tags, category, publication and pricing metadata, organization visibility and enrollments. Production catalog coverage and the private `devweekends/Edorax-core` content were not available to this audit. PR 12 should resolve curated topic mappings through existing access rules, use real slugs, and show an empty state when nothing matches.

A developer database that already applied an older `20261227090000_interview_tracks` migration (not on `main`) has conflicting interview tables. Do not deploy the new migrations on top of it. Use a fresh database, or reconcile a copy first.

## Risks

- Cost: a 25-minute track attempt is about three times the current 8-minute voice limit, and `maxTurns` 20 was sized for 8 minutes.
- Silence detection is client-side today, so a modified client can keep a session open.
- One key per user can make a Gemini setup replace an OpenRouter key.
- Timing values are only checked to be positive. PR 15 should add sensible minimum and maximum bounds before exposing them in a UI.

## Verification

Run `db:ready` before tests. Edit wire contracts under `server/src/shared`, then run `pnpm sync-shared` and `pnpm --dir server sync-shared:check`. PRs 1 to 3 have no wire changes.
