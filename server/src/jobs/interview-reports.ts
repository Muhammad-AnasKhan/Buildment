import { env, isTest } from "../config/env.js";
import { processNextReport } from "../services/ai/interview/reports.js";
import { logger } from "../utils/logger.js";

// The queue lives in PostgreSQL. Never hold a transaction open during a provider call.
export function startInterviewReports() {
  if (isTest || !env.JOBS_ENABLED) return () => undefined;
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await processNextReport();
    } catch {
      logger.warn("Could not poll interview reports");
    } finally {
      running = false;
    }
  };
  const timer = setInterval(() => void tick(), 2500);
  timer.unref();
  void tick();
  return () => clearInterval(timer);
}
