import { useSyncExternalStore } from "react";
import { API_URL } from "@/lib/config";
import { createSessionStore } from "@/lib/session-store";
import { secrets } from "./storage";

export const session = createSessionStore({ baseUrl: API_URL, secrets });
export const api = session.api;
export const useSession = () => useSyncExternalStore(session.subscribe, session.get, session.get);
