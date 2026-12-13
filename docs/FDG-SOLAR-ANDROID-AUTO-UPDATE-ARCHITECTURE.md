# FDG Solar Visayas — Android Automatic Update Architecture (WS5)

Status: engine **PASS on desktop JVM (31/31)** · Android build **PASS** (compiles, signs, key bundled) · **On-device update: NOT TESTED.**
Per the directive, automatic updates are **not claimed operational** until a real Android device has downloaded, validated, activated and run a newer release without reinstalling the APK (§5 test script below).

## 1. What updates and what does not

- Updated over the air: the web app (index.html, resources/*, release.json) — that is where pricing, engineering, documents and UI live.
- Needs a new APK: native shell changes (Java, permissions). A manifest marks this with `minimumShellVersionCode`; older shells report **needs-apk** and keep working.
- Never touched: user data. Quotes, hardware DB and settings live in the WebView's localStorage for the origin `https://appassets.androidplatform.net`, which no update changes.

## 2. Flow

```
check ─▶ manifest.json + .sig (HTTPS, raw.githubusercontent.com …/main/updates/stable/)
      ─▶ ECDSA P-256 signature verified with the public key built into the APK
      ─▶ channel, build newer than running, not previously rolled back, shell/semver minimums
      ─▶ per file: reuse an identical copy already on the device (hash match) or download from
         baseUrl = …/Libo-WiFi/<commitSha>/  (immutable, pinned by the signed manifest)
      ─▶ size + SHA-256 of every file checked; re-checked from disk after writing
      ─▶ staged as files/updates/bundles/<build>  (atomic rename of <build>.partial)
activate ─▶ on the next app launch, or immediately when the user taps "Restart & update"
         (never in the middle of work; the dialog asks to save first)
boot     ─▶ the page calls FDGAndroid.bootOk() once the app engine is up
rollback ─▶ automatic: no bootOk within 25 s (watchdog) or after 2 failed launches → previous
            version (or the APK's built-in one), and that build is never offered again
         ─▶ manual: "Roll back" in About
```
Serving: `MainActivity.shouldInterceptRequest` resolves each request against the active bundle first (paths restricted to `[A-Za-z0-9._-/]`, no `..`) and falls back to the APK's built-in assets — so Android-only files and anything missing always resolve. A newer APK whose built-in build ≥ the downloaded one discards the downloaded bundles.

Offline-first: the check is the only network step. Offline → state `offline`, the last activated version keeps running. Background auto-check at launch when the last check is > 6 h old; it only stages.

## 3. Components

| File | Role |
|---|---|
| `android/src/.../UpdateEngine.java` | engine (pure Java; no android.* — unit-testable) |
| `android/src/.../MiniJson.java` | JSON for the engine (no org.json dependency) |
| `android/src/.../MainActivity.java` | startup activation, interceptor, watchdog, bridge `updateStatus / checkUpdates / applyUpdate / rollbackUpdate / bootOk` |
| `resources/fdg-release.js` | About dialog: version, notes, update status, progress, last check, errors, Check / Restart & update / Roll back; calls `bootOk` |
| `tools/release/make-update.mjs` | builds + signs the manifest from a **git commit** (file bytes = what GitHub serves); `--verify`; `--init-key` |
| `android/update-public-key.pem` | public key (committed, bundled into the APK) |
| `%USERPROFILE%\.fdg-android\fdg-update-signing.pem` | **private** key — never committed (`.gitignore`), back it up |
| `android/tests/run-update-tests.mjs` + `UpdateEngineTest.java` | desktop tests with Node-signed manifests |

## 4. Manifest (directive fields)

`appVersion, buildNumber, commitSha, releaseDate, dataVersion, schemaVersion, minimumSupportedVersion, minimumShellVersionCode, updateChannel, releaseNotes, baseUrl, assetManifest[{path,size}], assetHashes{path:sha256}`, signed as a whole (`manifest.json.sig` = hex DER ECDSA-SHA256).

## 5. Device acceptance test (to be run by the owner — required before claiming WS5 works)

1. Install the APK from this branch (`FDG-Solar.apk`, 3.8.0 build 20261214-001). Open About → "App updates" shows Running 20261214-001 (built into the APK).
2. Publish a test update: bump `release.json` (e.g. 3.8.1, `20261215-001`), commit, `node tools/release/make-update.mjs --commit HEAD`, commit `updates/stable/*`, push (needs the owner's push approval).
3. On the phone: About → Check for updates → state goes checking → downloading → "Update downloaded and verified".
4. Tap Restart & update → app reloads; About shows 3.8.1 / 20261215-001 and a toast "FDG Solar updated to v3.8.1". Saved quotes still present.
5. Airplane mode → relaunch → still 3.8.1, works offline.
6. Roll back → returns to 20261214-001.
Record each step PASS/FAIL in the test report. Until then: **NOT TESTED**.
