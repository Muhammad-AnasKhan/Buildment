import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../../db/prisma.js";

// The phone app keeps its session token itself, but shows lessons, puzzles and calls in a web page that reads the session
// cookie. A one-time code carries that same session from the app to the page. It never makes a second
// session, so signing out in the app signs the page out too.

const PREFIX = "web-handoff:";
const TTL_MS = 60_000;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

/** The pages the app shows: a course or a lesson, a puzzle, a mock interview or a tutor. Never checkout or another part of the site. */
const APP_PAGES = [
  /^\/courses\/[a-z0-9][a-z0-9-]*(?:\/(?!checkout$)[a-z0-9][a-z0-9-]*)?$/i,
  /^\/puzzles\/[a-z0-9][a-z0-9-]*$/,
  /^\/mock-interviews(?:\?(?:topic|report)=[a-z0-9_-]+)?$/i,
  /^\/interviews(?:\/(?:history|past\/[a-z0-9_-]+|a\/[a-z0-9_-]+|[a-z0-9_-]+\/report))?(?:\?topic=[a-z0-9-]+)?$/i,
  /^\/voice(?:\?(?:mode|report)=[a-z0-9-]+)?$/i,
];
export const isAppPage = (path: string) => APP_PAGES.some((page) => page.test(path));

/** A single-use code for one minute. Only its hash is stored. */
export async function createWebHandoff(sessionId: string) {
  const code = randomBytes(32).toString("base64url");
  await prisma.verificationToken.deleteMany({ where: { identifier: { startsWith: PREFIX }, expires: { lt: new Date() } } });
  await prisma.verificationToken.create({
    data: { identifier: `${PREFIX}${sessionId}`, token: hash(code), expires: new Date(Date.now() + TTL_MS) },
  });
  return { code };
}

/** The session behind the code, or null when the code is wrong, old, already used, or the session ended. */
export async function consumeWebHandoff(code: string) {
  const token = hash(code);
  const row = await prisma.verificationToken.findUnique({ where: { token } });
  if (!row?.identifier.startsWith(PREFIX)) return null;
  // The conditional delete lets only one of two parallel requests use the code.
  const used = await prisma.verificationToken.deleteMany({ where: { token, expires: { gt: new Date() } } });
  if (used.count !== 1) return null;

  const session = await prisma.session.findUnique({
    where: { id: row.identifier.slice(PREFIX.length) },
    select: { sessionToken: true, expires: true, user: { select: { suspendedAt: true } } },
  });
  if (!session || session.expires <= new Date() || session.user.suspendedAt) return null;
  return { token: session.sessionToken, expires: session.expires };
}
