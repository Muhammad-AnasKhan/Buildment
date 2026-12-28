#!/usr/bin/env bash
# Installs the app on a fresh Android emulator and fails unless the sign-in screen shows. For GitHub's Linux machines.
set -euo pipefail
apk="$1"
out="$(dirname "$apk")/screens"
mkdir -p "$out"
sdk="${ANDROID_HOME:?}"
tools="$sdk/cmdline-tools/latest/bin"
image="system-images;android-35;google_apis;x86_64"
adb="$sdk/platform-tools/adb"

sudo chmod 666 /dev/kvm
(yes || true) | "$tools/sdkmanager" --install emulator platform-tools "$image" > /dev/null
echo no | "$tools/avdmanager" create avd --force --name test --package "$image" --device pixel_6
"$sdk/emulator/emulator" -avd test -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 3072 > "$out/emulator.txt" 2>&1 &
trap '"$adb" emu kill > /dev/null 2>&1 || true' EXIT

"$adb" wait-for-device
for _ in $(seq 1 120); do
  [ "$("$adb" shell getprop sys.boot_completed 2> /dev/null | tr -d '\r')" = 1 ] && break
  sleep 3
done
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
