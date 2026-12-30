# Android development

## Toolchain

- Node.js 24 or newer (required by Capacitor 9).
- Bun 1.4.4.
- JDK 21.
- Android SDK Platform 37 and Build Tools 37.0.0.
- Android Studio 2026.1.4 or newer.

## Build a debug APK

From the repository root:

```bash
bun install --frozen-lockfile
bun run android:sync
bun run android:verify
bun run android:debug
```

The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

On Windows, run the sync and verification commands above, then build with:

```powershell
cd android
.\gradlew.bat :app:assembleDebug --no-daemon
```

To open the native project in Android Studio:

```bash
bun run android:open
```

Always run `android:sync` after changing web dependencies, Capacitor plugins, or the Vite build. The Android app embeds the local `dist/` output. The Capacitor configuration intentionally has no `server.url`; do not point the native shell at the production website.

## Application identity and data

- Display name: **Helm Almanac**.
- Provisional application ID: `com.helmology.almanac`. Confirm this before a public release; changing it after publication creates a different Android application.
- Minimum Android SDK: 26.
- Compile/target SDK: 37.
- Orientation is not locked; portrait and landscape are supported.
- Android system auto-backup is disabled. Use the app's own backup export/import workflow for user-controlled backups.

The launcher icon and splash screen use the repository's existing Helm monogram and dark brand background. Store metadata and release assets remain part of Phase 8.

## Release safety

This phase produces an unsigned debug APK only. No keystore, signing password, Play Store credential, or release secret belongs in the repository. Release signing and AAB verification are handled separately in Phase 8.
