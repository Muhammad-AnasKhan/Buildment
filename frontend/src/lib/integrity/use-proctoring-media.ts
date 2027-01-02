"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PROCTORED_LIMITS } from "@/shared/api/integrity";
import { PictureWatcher, type PictureState } from "./proctoring";

// The devices a proctored quiz needs: a working camera picture, the whole screen, and only one screen.

const SAMPLE_MS = 250;

/** Watches a camera stream and says whether the picture is real, black or frozen. */
export function useCameraPicture(stream: MediaStream | null): PictureState {
  const [found, setFound] = useState<{ stream: MediaStream; state: PictureState } | null>(null);
  useEffect(() => {
    if (!stream) return;
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 48;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const watcher = new PictureWatcher(Date.now());
    const timer = window.setInterval(() => {
      // Browsers stop painting video in a hidden tab, which would read as a frozen camera.
      if (!context || document.hidden) return;
      let frame: Uint8ClampedArray | null = null;
      if (video.readyState >= 2) {
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        frame = context.getImageData(0, 0, canvas.width, canvas.height).data;
      }
      const state = watcher.next(frame, Date.now());
      setFound((current) => (current?.stream === stream && current.state === state ? current : { stream, state }));
    }, SAMPLE_MS);
    return () => {
      window.clearInterval(timer);
      video.srcObject = null;
    };
  }, [stream]);
  return stream && found?.stream === stream ? found.state : "checking";
}

/** True or false where the browser can tell (Chrome and Edge), null where it cannot. */
export function useSecondScreen(): boolean | null {
  const [extended, setExtended] = useState<boolean | null>(readExtended);
  useEffect(() => {
    const update = () => setExtended(readExtended());
    window.addEventListener("resize", update);
    const timer = window.setInterval(update, 3_000);
    return () => {
      window.removeEventListener("resize", update);
      window.clearInterval(timer);
    };
  }, []);
  return extended;
}

function readExtended(): boolean | null {
  const value = (window.screen as Screen & { isExtended?: boolean }).isExtended;
  return typeof value === "boolean" ? value : null;
}

export type ScreenProblem = "denied" | "wrong-surface" | "stopped";

/** The learner's whole screen. A shared tab or window is refused, because the rest would go unseen. */
export function useScreenShare(onEvent: (type: "SCREEN_SHARE_STOPPED" | "SCREEN_WRONG_SURFACE", meta?: Record<string, string>) => void) {
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ScreenProblem | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const unmounted = useRef(false);

  const release = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    unmounted.current = false;
    return () => {
      unmounted.current = true;
      release();
    };
  }, [release]);

  const start = useCallback(async (): Promise<boolean> => {
    setBusy(true);
    try {
      const options = {
        video: { displaySurface: "monitor", frameRate: { max: 5 } },
        audio: false,
        // Hints for Chrome and Edge: offer whole screens, and no switching to a tab later.
        monitorTypeSurfaces: "include",
        surfaceSwitching: "exclude",
        selfBrowserSurface: "exclude",
      } as DisplayMediaStreamOptions;
      const stream = await navigator.mediaDevices.getDisplayMedia(options);
      const track = stream.getVideoTracks()[0];
      const surface = track?.getSettings().displaySurface;
      if (!track || unmounted.current || (surface && surface !== "monitor")) {
        stream.getTracks().forEach((item) => item.stop());
        if (track && !unmounted.current) {
          setProblem("wrong-surface");
          onEvent("SCREEN_WRONG_SURFACE", { surface: surface ?? "unknown" });
        }
        return false;
      }
      release();
      track.addEventListener("ended", () => {
        if (streamRef.current !== stream) return;
        setLive(false);
        setProblem("stopped");
        onEvent("SCREEN_SHARE_STOPPED");
      });
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      void video.play().catch(() => undefined);
      videoRef.current = video;
      streamRef.current = stream;
      setProblem(null);
      setLive(true);
      return true;
    } catch {
      setProblem("denied");
      return false;
    } finally {
      setBusy(false);
    }
  }, [onEvent, release]);

  /** One JPEG of the shared screen, or null when there is nothing to take. */
  const takePicture = useCallback(async (): Promise<Blob | null> => {
    const video = videoRef.current;
    const track = streamRef.current?.getVideoTracks()[0];
    if (!video || track?.readyState !== "live" || video.readyState < 2 || !video.videoWidth) return null;
    const scale = Math.min(1, PROCTORED_LIMITS.screenMaxWidth / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.6, 0.35, 0.15]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= PROCTORED_LIMITS.screenMaxBytes) return blob;
    }
    return null;
  }, []);

  return { live, busy, problem, start, takePicture };
}
