/** Why a page did not open: no connection, trouble on the server, or nothing at that address. */
export type PageProblem = "connection" | "server" | "missing";

/** What the learner reads about it. */
export const PROBLEM_WORDS: Record<PageProblem, string> = {
  connection: "Check your connection and try again.",
  server: "Edorax could not open it just now. Try again in a minute.",
  missing: "It is not on Edorax any more, or it moved.",
};
