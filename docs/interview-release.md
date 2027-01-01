# Interview tracks release checklist

Use this checklist after the interview settings change. This release adds no database objects or dependencies. Earlier changes require PostgreSQL migrations for tracks, timing, attempts, credentials, voice leases, reports and history.

## Preflight

1. Install the locked server and frontend dependencies in a clean checkout, including the matching local learning-ui package. Use Node 24 and the repository’s pnpm version. Install the Playwright Chromium binary for the frontend test runner.
2. Use a new, isolated PostgreSQL database for integration tests. Point DATABASE_URL and TEST_DATABASE_URL to the same test database. Keep other API instances and report workers off that database. The worker tests claim pending reports and exercise stalled-job recovery. Never point these tests at production or a shared development database.
3. Run these checks from the repository root, stopping on errors.

```powershell
pnpm --dir server db:ready
pnpm --dir server exec prisma validate
pnpm --dir server exec prisma migrate status
pnpm --dir server db:seed:interview-tracks
node server/scripts/sync-shared.mjs --check
pnpm --dir server typecheck
pnpm --dir server lint
pnpm --dir server build
pnpm --dir server exec vitest run tests/unit/services/ai/interview tests/unit/interview-activity tests/unit/services/ai/openrouter tests/unit/services/ai/credential-crypto tests/unit/shared/blocks/ai-interview tests/unit/ai/voice-prompts tests/unit/services/voice-tts tests/unit/services/voice-personalization
pnpm --dir server exec vitest run tests/api/interview- tests/api/ai-credential tests/api/ai-interview tests/api/voice
pnpm --dir frontend typecheck
pnpm --dir frontend lint
pnpm --dir frontend exec vitest run interview-
pnpm --dir frontend build
```

4. For Playwright, seed the isolated development database with the repository's demo users using `pnpm --dir server db:seed`. Seed interview tracks again and check that the demo learner has no active session. Keep the development login shortcut restricted to local development. Run `pnpm --dir frontend exec playwright test interviews.spec.ts` and then the full suite with `pnpm --dir frontend exec playwright test`. The configured servers run on localhost ports 3000 and 4000. Ensure any servers already on those ports use the isolated database.
5. The lifecycle test uses simulated Gemini feedback and the transcript shape persisted by the relay. The relay test simulates the live socket. The browser cancellation case supplies a test attempt. These checks cannot establish microphone quality, real quota charges or provider availability.

## Access, privacy and costs

- Keep AI_KEY_ENCRYPTION_KEY stable across instances and deployments. It must be a secret containing 32 random bytes encoded as base64. Losing it prevents existing keys from being decrypted. Never put this setting in public frontend variables.
- The interview credential must be the learner’s own Gemini key. Confirm that saving, replacing or deleting it leaves course OpenRouter credentials intact. Only the masked key suffix should be visible after saving.
- Use HTTPS and allow microphone access on the intended origin. Disable request body logging and redact authorization headers, provider key headers, socket token URLs and transcripts in proxy, error and application logs. Do not attach raw browser traces from a real learner session to tickets.
- Confirm access checks with two verified learners. A second learner must not see the first learner’s report, transcript, history, recommendations or scores. Only mentors and admins may read and change timing settings.
- Voice and evaluation consume the learner’s quota. Reloading a report must not start another evaluation. An interrupted provider call may still incur charges. A failed evaluation should wait for an explicit retry. Track provider failures and usage without collecting answer text.

## Deployment order

1. Back up PostgreSQL and confirm restore procedures. Run `pnpm --dir server exec prisma migrate deploy` once against the deployment database, followed by migration status. Use `pnpm --dir server db:seed:interview-tracks` for catalog initialization. It preserves existing track edits. Never run demo seeding in production.
2. Generate the Prisma client during the server build. Confirm VOICE_AI_ENABLED and VOICE_LIVE_ENABLED are enabled, and verify GEMINI_INTERVIEW_LIVE_MODEL is available to the test account. Use JOBS_ENABLED=true on a report worker. The live relay keeps sockets in memory. Route each session to one API instance with sticky routing or use a single instance.
3. Deploy the API before the web app. Verify the health endpoint, report worker, disconnected-session monitor and authenticated track list. Roll out the web app only after API checks pass. Check that API_URL targets the correct server.
4. In staging, start a fresh session on each track. Confirm the default 25-minute duration and 60-second silence timeout on an unmodified database. Change one track’s override and confirm an existing session retains its timing. Clear the override and confirm the next session inherits the default.

## Manual acceptance

- With an approved test key and budget, verify microphone denial, audio playback and speech recognition. Remain silent through the first question. The response timer starts after playback. Background noise, speaker echo and model speech must not reset it. Speak near the timeout and check that only meaningful learner speech renews it.
- Test a short disconnect, a longer interruption, refresh, cancellation and hard expiration. Check that answers stay attached to a single attempt. A repeated audio packet must not duplicate playback or an answer. An interrupted attempt must never become scored automatically.
- Submit once, refresh, reopen the same report and verify scores, topic coverage and feedback. Check recommendation links with an unenrolled learner and a public course, plus a topic with no match. Confirm that cancelled attempts keep their reasons. Compare two compatible reports and a pair with different rubric versions.
- Check mobile and desktop, light and dark mode, keyboard focus after track changes, Escape in the cancellation dialog, 200% zoom, reduced motion and screen-reader announcements. Confirm no sensitive content appears on the wrong account.

## Rollback

If errors rise, pause new interviews at the application gateway and allow active sessions to finish. Drain or pause report workers before reverting the web and API builds to compatible versions. Keep additive database changes and existing keys intact. Check pending reports before restarting workers and avoid manually replaying provider calls. Resume traffic after validating ownership, timing, audio and report reads.
