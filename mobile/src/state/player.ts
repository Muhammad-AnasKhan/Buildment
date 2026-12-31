import AsyncStorage from "@react-native-async-storage/async-storage";
import { isRunningInExpoGo } from "expo";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { useSyncExternalStore } from "react";
import { AppState, Platform } from "react-native";
import { SKIP_BACK, SKIP_FORWARD } from "@/lib/listening";
import { createPlayerStore, type PlayerState, type Sound, type SoundStatus } from "@/lib/player-store";
import { downloads } from "./downloads";

/** The phone's audio. One player for the whole app, made the first time something plays. */
function phoneSound(): Sound {
  let player: AudioPlayer | null = null;
  let listener: (status: SoundStatus) => void = () => undefined;

  function get(): AudioPlayer {
    if (player) return player;
    void setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: "doNotMix" }).catch(() => undefined);
    player = createAudioPlayer(null, { updateInterval: 500 });
    player.addListener("playbackStatusUpdate", (status) => listener(status));
    return player;
  }

  return {
    // A recording on the phone plays from there, with or without internet.
    load: (src) => get().replace({ uri: downloads.recording(src) ?? src }),
    play: () => get().play(),
    pause: () => player?.pause(),
    seekTo: (seconds) => void get().seekTo(seconds).catch(() => undefined),
    // Speech stays at its own pitch when it is faster.
    setSpeed: (speed) => player?.setPlaybackRate(speed, "high"),
    describe(track) {
      // Expo Go on Android has no lock screen controls, and says so in a banner over the mini player.
      if (Platform.OS === "android" && isRunningInExpoGo()) return;
      if (!track) return player?.clearLockScreenControls();
      get().setActiveForLockScreen(
        true,
        { title: track.title, artist: "Edorax", albumTitle: track.course },
        { showSeekBackward: true, showSeekForward: true, seekBackwardIntervalSeconds: SKIP_BACK, seekForwardIntervalSeconds: SKIP_FORWARD },
      );
    },
    onStatus: (next) => void (listener = next),
  };
}

export const player = createPlayerStore({
  sound: phoneSound(),
  storage: { get: (key) => AsyncStorage.getItem(key), set: (key, value) => AsyncStorage.setItem(key, value) },
});
void player.restoreSpeed();
AppState.addEventListener("change", (next) => {
  if (next !== "active") player.keepPlace();
});

/** One thing about the player. It reports twice a second, so a screen asks only for what it shows. */
export function usePlayer<T extends string | number | boolean | null | PlayerState["book"] | PlayerState["sleep"]>(pick: (state: PlayerState) => T): T {
  const get = () => pick(player.get());
  return useSyncExternalStore(player.subscribe, get, get);
}
