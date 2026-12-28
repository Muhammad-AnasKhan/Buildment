// Checked by `pnpm typecheck`, never run. Each line fails to compile when the API's real answer no longer
// fits the shape the app reads (src/lib/api-types.ts).
import type { AuthSession } from "../../server/src/shared/api/auth";
import type { CourseOverview } from "../../server/src/shared/api/catalog";
import type { MenteeDashboardViewModel } from "../../server/src/shared/api/learner";
import type * as App from "../src/lib/api-types";

type Fits<Server extends App, App> = Server;

export type Checks = [
  Fits<AuthSession, App.AuthSession>,
  Fits<MenteeDashboardViewModel, App.Dashboard>,
  Fits<CourseOverview, App.CourseOverview>,
];
