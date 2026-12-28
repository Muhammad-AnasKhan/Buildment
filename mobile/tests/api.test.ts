import { describe, expect, it, vi } from "vitest";
import { ApiError, createApi, isMissingRoute, OFFLINE } from "../src/lib/api";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

function setup(reply: () => Response | Promise<Response>, token: string | null = "tok") {
  const send = vi.fn(async (_url: string, _init: RequestInit) => reply());
  const onSignedOut = vi.fn();
  const api = createApi({ baseUrl: "https://x.test/api/v1", token: () => token, onSignedOut, fetch: send as unknown as typeof fetch });
  return { api, send, onSignedOut };
}

describe("talking to the server", () => {
  it("sends the session and unwraps the answer", async () => {
    const { api, send } = setup(() => json(200, { success: true, data: { user: { id: "1" } } }));
    expect(await api.me()).toEqual({ user: { id: "1" } });
    const [url, init] = send.mock.calls[0]!;
    expect(url).toBe("https://x.test/api/v1/auth/me");
    expect(init.headers).toMatchObject({ Authorization: "Bearer tok" });
  });

  it("signs the phone out when the session is no longer accepted", async () => {
    const { api, onSignedOut } = setup(() => json(401, { success: false, code: "AUTH_REQUIRED", message: "Not signed in" }));
    await expect(api.dashboard()).rejects.toMatchObject({ status: 401, code: "AUTH_REQUIRED" });
    expect(onSignedOut).toHaveBeenCalledWith("tok");
  });

  it("does not treat a wrong password as a sign-out", async () => {
    const { api, onSignedOut } = setup(() => json(401, { success: false, code: "INVALID_CREDENTIALS", message: "no" }), null);
    await expect(api.signIn({ email: "a@b.c", password: "x" })).rejects.toBeInstanceOf(ApiError);
    expect(onSignedOut).not.toHaveBeenCalled();
  });

  it("stays signed in when the phone is offline or the server is down", async () => {
    const offline = setup(() => Promise.reject(new TypeError("Network request failed")));
    await expect(offline.api.dashboard()).rejects.toMatchObject({ code: OFFLINE });
    expect(offline.onSignedOut).not.toHaveBeenCalled();
    const down = setup(() => new Response("<html>bad gateway</html>", { status: 502 }));
    await expect(down.api.dashboard()).rejects.toMatchObject({ status: 502 });
    expect(down.onSignedOut).not.toHaveBeenCalled();
  });

  it("knows a server that does not have the one-time code yet", async () => {
    const { api } = setup(() => json(404, { success: false, code: "NOT_FOUND", message: "Not found" }));
    const error = await api.webHandoff().catch((caught: unknown) => caught);
    expect(isMissingRoute(error)).toBe(true);
    expect(isMissingRoute(new Error("x"))).toBe(false);
  });
});
