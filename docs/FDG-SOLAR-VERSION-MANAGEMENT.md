# FDG Solar Visayas — Version Management (WS4)

Status: **PASS** (web About + document stamp verified in browser; APK versionName verified at build) · Audit: [version & update audit](FDG-SOLAR-VERSION-AND-UPDATE-AUDIT.md)

## 1. Single source: `release.json` (repository root)

```json
{
  "appName": "FDG Solar Visayas",
  "appVersion": "3.8.0",                 // semver: MAJOR.MINOR.PATCH
  "buildNumber": "20261214-001",         // YYYYMMDD-NNN, strictly increasing
  "releaseDate": "2026-12-14",
  "commitSha": null,                     // stamped by the APK build; OTA bundles report the manifest's commit
  "dataSchemaVersion": 1,                // FDGSolarProject schema
  "minimumSupportedVersion": "3.8.0",    // oldest app that may update directly to this one
  "updateChannel": "stable",
  "releaseNotes": ["…"]
}
```
Optional: `minimumShellVersionCode` — an over-the-air update that needs newer native Android code sets this; older APKs then show "needs a newer Android app" instead of installing it.

## 2. Where it appears

| Place | How |
|---|---|
| Web app sidebar badge + About dialog | `resources/fdg-release.js` fetches `./release.json` (`FDGRelease.info()`) |
| Generated documents | footer stamp `· App 3.8.0 (20261214-001)` via `fdgAppStamp()` |
| Canonical project / saved quotes | `applicationVersion` in `snapshot.project` |
| Android | `versionName` = `3.8.0 (20261214-001)` from release.json; `versionCode` = git commit count (always increasing); bundled `release.json` gets `commitSha` (suffix `-dirty` when built from uncommitted changes) |
| Update manifest | `appVersion`, `buildNumber`, `commitSha`, `releaseNotes` copied from release.json by `tools/release/make-update.mjs` |

## 3. Semver rules

- PATCH: fixes, text, prices data — no data or behaviour change in saved quotes.
- MINOR: new features, new optional fields (schema stays readable by the previous version).
- MAJOR: a change an older saved quote cannot reopen correctly → bump `dataSchemaVersion`, add a migration, raise `minimumSupportedVersion`.
- `buildNumber` increases on every release, even a re-release of the same semver.

`?v=` query strings on `<script>`/`<link>` tags remain **cache-busters only**: bump the one for a file you change (browsers and WebView otherwise serve the old copy — this was hit during testing).
