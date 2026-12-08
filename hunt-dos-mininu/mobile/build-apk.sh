#!/bin/sh
# Builds the Android APK: copies ../app in, syncs Capacitor, sets icons, runs Gradle. Output: dist/HuntDosMininu-<ver>.apk
set -e
cd "$(dirname "$0")"
A="$LOCALAPPDATA/Android"
export JAVA_HOME="$(cygpath -w "$A/jdk-21.0.13.1+2")" ANDROID_HOME="$(cygpath -w "$A/Sdk")"
echo "sdk.dir=$(cygpath -m "$A/Sdk")" > android/local.properties
node sync.js
npx cap sync android
powershell -NoProfile -ExecutionPolicy Bypass -File icons.ps1
(cd android && ./gradlew.bat assembleDebug --no-daemon -q)
V=$(node -p "require('../package.json').version")
mkdir -p ../dist && cp android/app/build/outputs/apk/debug/app-debug.apk "../dist/HuntDosMininu-$V.apk"
echo "APK: dist/HuntDosMininu-$V.apk"
