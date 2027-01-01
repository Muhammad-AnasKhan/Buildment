#!/usr/bin/env bash
# Installs the app on a fresh Android emulator and fails unless the sign-in screen shows. For GitHub's Linux machines.
# With a second file, built for the made-up server in e2e/, it then walks through the whole app signed in.
set -euo pipefail
apk="$1"
walk="${2:-}"
out="$(dirname "$apk")/screens"
mkdir -p "$out"
sdk="${ANDROID_HOME:?}"
tools="$sdk/cmdline-tools/latest/bin"
image="system-images;android-35;google_apis;x86_64"
adb="$sdk/platform-tools/adb"
# The tool that makes the emulator and the one that runs it look in different folders unless told.
export ANDROID_AVD_HOME="$HOME/.android/avd"
mkdir -p "$ANDROID_AVD_HOME"

sudo chmod 666 /dev/kvm
(yes || true) | "$tools/sdkmanager" --install emulator platform-tools "$image" > /dev/null
echo no | "$tools/avdmanager" create avd --force --name test --package "$image" --device pixel_6
"$sdk/emulator/emulator" -avd test -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 3072 > "$out/emulator.txt" 2>&1 &
emulator=$!
trap '"$adb" emu kill > /dev/null 2>&1 || true' EXIT

booted=""
for _ in $(seq 1 120); do
  kill -0 "$emulator" 2> /dev/null || { cat "$out/emulator.txt"; echo "The emulator stopped."; exit 1; }
  if [ "$(timeout 10 "$adb" shell getprop sys.boot_completed 2> /dev/null | tr -d '\r')" = 1 ]; then booted=yes; break; fi
  sleep 3
done
[ -n "$booted" ] || { tail -20 "$out/emulator.txt"; echo "The emulator did not start in time."; exit 1; }
echo "The emulator is running."
"$adb" install -r "$apk"
"$adb" logcat -c
"$adb" shell monkey -p com.edorax.app -c android.intent.category.LAUNCHER 1 > /dev/null

seen=""
for _ in $(seq 1 30); do
  sleep 4
  "$adb" shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || continue
  "$adb" shell cat /sdcard/ui.xml > "$out/ui.xml" || continue
  if grep -q "Pick up where you left off" "$out/ui.xml"; then seen=yes; break; fi
done
"$adb" exec-out screencap -p > "$out/sign-in.png" || true
"$adb" logcat -d '*:E' > "$out/errors.txt" || true
grep -A 20 "FATAL EXCEPTION" "$out/errors.txt" || true
"$adb" shell pidof com.edorax.app || { echo "The app closed by itself."; exit 1; }
[ -n "$seen" ] || { echo "The sign-in screen did not show."; exit 1; }
echo "The app opened and showed the sign-in screen."

# STEPS=scroll measures how smoothly the pages scroll instead.
[ -z "$walk" ] || node "$(dirname "$0")/../e2e/${STEPS:-walk}.mjs" "$walk" "$out/${STEPS:-walk}"
