# EduAI Smart TV — Android TV / Google TV (`.apk`) Guide

Uses the exact same `dist-tv/` web bundle as the LG webOS app, wrapped with Capacitor (`capacitor.tv.config.ts`).

## Build & Sync
```bash
npm run build:tv
npm run sync:android-tv
```

## Enable Android TV Launcher Tile
Before generating the APK in Android Studio, merge the entries from [AndroidManifest-tv-snippet.xml](./AndroidManifest-tv-snippet.xml) into `android/app/src/main/AndroidManifest.xml`:
- `android.software.leanback` (`required="false"`)
- `android.hardware.touchscreen` (`required="false"`)
- `LEANBACK_LAUNCHER` intent filter on `MainActivity`
- `android:screenOrientation="landscape"` and `android:keepScreenOn="true"`
- Optional 320×180 banner drawable (`android:banner="@drawable/tv_banner"`)

## Compile APK
```bash
cd android
./gradlew assembleRelease
```
Sideload onto Android TV / Google TV / Fire TV via `adb install app-release.apk` (or upload to Google Play Console with the Android TV form factor enabled).
