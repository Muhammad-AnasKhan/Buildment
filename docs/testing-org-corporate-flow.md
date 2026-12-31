# Testing the corporate organization flow

`server/scripts/verify-org-corporate.ts` runs a company organization end to end through the real API:
create the organization, invite people, build a team, set deadlines, learn, report, assign seats,
remove people, check roles and approvals. It prints `PASS` or `FAIL` per expectation and exits 1 if
any fail. A `FAIL` describes behaviour we want and do not have yet, so expect some until they are fixed.

## Run it

It writes throwaway rows and leaves them, so it refuses any database that is not local and named `*_orgtest`.

```bash
docker exec buildment-postgres-1 createdb -U buildment buildment_orgtest
cd server
export DATABASE_URL=postgresql://buildment:buildment@localhost:5432/buildment_orgtest
pnpm exec prisma migrate deploy
pnpm org:verify-corporate
```

Run `unset DATABASE_URL` afterwards, or `pnpm dev` in the same shell will use the test database.

## What it does not cover

- **Buying seats.** Checkout needs Polar, so the script inserts the seat pool directly.
- **Email delivery.** It counts rows in `EmailOutbox`; nothing is sent.
- **The UI**, SSO/SCIM, CSV upload of invites, and the weekly report email.

## Gotchas

- When checking the UI in an embedded browser pane, keep the pane visible. In a hidden pane the
  Reports, Audit log and Analytics tabs stay on "Loading" although the API has answered.
- A course only becomes completed after the learner writes a review. Before that it stays at 99%.
