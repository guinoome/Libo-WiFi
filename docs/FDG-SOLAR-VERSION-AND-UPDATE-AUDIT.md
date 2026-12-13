# FDG Solar Visayas — Version & Update Audit (Phase 0)

## Current state (baseline `aad534a`)

| Location | What it says | Source |
|---|---|---|
| Document footers (Job Order, Turnover, SLD, Portfolio) | "REV 3.6.1", some "REV 3.4/3.5" comments | hard-coded template strings |
| Overlay CSS/JS links | `?v=3.7.6`, `?v=2.0.0`, `?v=1.2.0`, `?v=1.1.0` | hand-edited cache-busters |
| Overlay headers | remaster REV 3.7, solar-design v2.0.0, rooftop v1.0.0 (`FDGRoof.version`), quote-studio v1.0.0 | per-file |
| Android APK | versionName `1.149 (aad534a)`, versionCode 149 | `build.ps1` from git commit count |
| In-app About / settings | **none** | — |
| Release notes | **none** | — |
| Data schema version | implicit in storage key suffixes (`_v1`, `_v5`) | — |

**Finding:** there is no single authoritative release identity. A user cannot tell which build they run; a document cannot state which application produced it; the APK version is unrelated to the web revision.

## Update path today
The APK bundles the web app as assets at build time. Any fix — even a price-catalogue or text change — needs a new APK, transfer, and reinstall. There is no manifest, integrity check, staging, or rollback.

## Requirements carried into the build (Directive WS4/WS5)
- One release file: semver, build number `YYYYMMDD-NNN`, commit SHA (stamped at build), release date, data schema version, minimum supported shell version, channel, notes.
- Shown in the app (About), the APK versionName, the update manifest, and release notes.
- Android: manifest → download → integrity (HTTPS + per-file SHA-256 + signed manifest) → stage → activate → rollback; offline-first; user data untouched; no activation while the user is working.
- **Acceptance gate (verbatim from directive):** automatic updates are not claimed operational until an actual Android device has downloaded, validated, activated and run a newer release without APK reinstallation.

See the outcome in `FDG-SOLAR-VERSION-MANAGEMENT.md` and `FDG-SOLAR-ANDROID-AUTO-UPDATE-ARCHITECTURE.md`.

## Resolution pointer (added 2026-12-14)
Implemented as described in [version management](FDG-SOLAR-VERSION-MANAGEMENT.md) and [Android update architecture](FDG-SOLAR-ANDROID-AUTO-UPDATE-ARCHITECTURE.md).
