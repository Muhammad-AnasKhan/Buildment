import { afterEach, expect, it, vi } from "vitest";
import { InterviewAudio } from "@/app/(learn)/(main)/interviews/audio";
import { ApiError, apiFetch } from "@/lib/api-client";

vi.mock("@/lib/api-client", () => ({
  apiFetch: vi.fn(),
  ApiError: class extends Error {
    constructor(message: string, readonly status: number, readonly code?: string) {
      super(message);
    }
  },
}));

function stubAudioGlobals() {
  const stop = vi.fn();
  const close = vi.fn();
  const port = { onmessage: (_event: { data: ArrayBuffer }) => {} };
  vi.stubGlobal("navigator", { mediaDevices: {
    getUserMedia: async () => ({ getTracks: () => [{ stop }] }),
  } });
  vi.stubGlobal("AudioContext", class {
    audioWorklet = { addModule: vi.fn() };
    currentTime = 0;
    resume = vi.fn();
    close = close;
    createMediaStreamSource() { return { connect: (node: unknown) => node }; }
  });
  vi.stubGlobal("AudioWorkletNode", class { port = port; connect = vi.fn(); });
  return { stop, close, port };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("keeps the mic closed during the opening, sends PCM during the answer and releases audio", async () => {
  vi.useFakeTimers();
  const { stop, close, port } = stubAudioGlobals();
  const capture = () => port.onmessage({ data: new Uint8Array([1, 2, 3, 4]).buffer });
  const audio = new InterviewAudio();
  await audio.prepare();
  const request = vi.mocked(apiFetch);
  request.mockReset();
  const frame = { audio: [], attempt: { status: "ACTIVE" } };
  request.mockResolvedValueOnce({ ...frame, listening: false })
    .mockResolvedValueOnce({ ...frame, listening: true })
    .mockRejectedValueOnce(Object.assign(new ApiError("Offline", 503, "API_UNAVAILABLE"), { code: "API_UNAVAILABLE" }))
    .mockResolvedValueOnce({ ...frame, listening: false, attempt: { status: "ABANDONED" } });
  const reconnect = vi.fn();
  const loop = audio.run("abc", capture, reconnect);
  await vi.advanceTimersByTimeAsync(2000);
  await loop;
  expect(request.mock.calls.map(([, args]) => (args?.json as { pcm?: string }).pcm)).toEqual([undefined, undefined, "AQIDBA==", "AQIDBA=="]);
  expect(reconnect).toHaveBeenCalledOnce();
  expect(request.mock.calls[2][1]?.json).toEqual(request.mock.calls[3][1]?.json);
  audio.stop();
  expect(stop).toHaveBeenCalledOnce();
  expect(close).toHaveBeenCalledOnce();
});

it("retries transient 5xx responses during an active interview and stops immediately on 4xx or initial 502", async () => {
  vi.useFakeTimers();
  stubAudioGlobals();
  const request = vi.mocked(apiFetch);
  const frame = { audio: [], listening: true, attempt: { status: "ACTIVE" } };

  const audio = new InterviewAudio();
  await audio.prepare();
  const reconnect = vi.fn();
  request
    .mockResolvedValueOnce(frame)
    .mockRejectedValueOnce(new ApiError("Temporary error", 503, "UNAVAILABLE"))
    .mockResolvedValueOnce({ ...frame, attempt: { status: "FINISHED" } });
  const loop = audio.run("abc", vi.fn(), reconnect);
  await vi.advanceTimersByTimeAsync(2000);
  await loop;
  expect(reconnect).toHaveBeenCalledOnce();
  audio.stop();

  const initialFail = new InterviewAudio();
  await initialFail.prepare();
  const initialReconnect = vi.fn();
  request.mockRejectedValueOnce(new ApiError("Gemini unavailable", 502, "GEMINI_UNAVAILABLE"));
  await expect(initialFail.run("abc", vi.fn(), initialReconnect)).rejects.toThrow("Gemini unavailable");
  expect(initialReconnect).not.toHaveBeenCalled();
  initialFail.stop();

  const conflictFail = new InterviewAudio();
  await conflictFail.prepare();
  const conflictReconnect = vi.fn();
  request
    .mockResolvedValueOnce(frame)
    .mockRejectedValueOnce(new ApiError("Interview ended.", 409, "CONFLICT"));
  const conflictLoop = conflictFail.run("abc", vi.fn(), conflictReconnect);
  const caught = conflictLoop.catch((err: unknown) => err);
  await vi.advanceTimersByTimeAsync(1000);
  expect((await caught) as Error).toMatchObject({ message: "Interview ended.", status: 409 });
  expect(conflictReconnect).not.toHaveBeenCalled();
  conflictFail.stop();
});
