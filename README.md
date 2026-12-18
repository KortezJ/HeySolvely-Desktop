# HeySolvely Desktop

The Windows desktop app and study overlay for HeySolvely. The official website is maintained separately in the `HeySolvely-Official-Website` repository.

## Local development

1. Copy `.env.example` to `.env.local` and fill in the local values.
2. Run `npm install`.
3. Run `npm run dev`.

`npm run dev` uses the configured Supabase and AI APIs and requires the normal
desktop sign-in. It uses a separate Electron profile, so the local app and the
installed production app can run side-by-side without sharing settings or auth
state. Dashboard changes hot-reload, and overlay changes are rebuilt and
reloaded automatically while the local overlay is open.

For UI-only work without API requests, explicitly set `ELECTRON_LOCAL_PREVIEW=1`
before running `npm run dev`. Packaged builds always require the normal website
sign-in handoff and reject preview flags.

When a change is ready for production, bump the app version, commit it, and push
`main`. Windows builds first and creates a draft release. The Mac workflow then
builds and signs the matching version; only after both platform builds succeed
does it publish the version and refresh the shared download channel:

```text
npm test
npm run build:desktop
git add .
git commit -m "Describe the update"
git push origin main
```

Environment files and generated renderer builds are intentionally ignored. Never commit a service-role key, Gemini key, private key, or another secret.

## Verification

```text
npm test
npm run build:desktop
```

## Desktop releases and updates

The HeySolvely app version is stored in `package.json`. Settings and the overlay
read that same version. Use `npm version patch --no-git-tag-version` for fixes,
`npm version minor --no-git-tag-version` for features, or
`npm version major --no-git-tag-version` for breaking changes. Commit both
`package.json` and `package-lock.json` with the update.

Each production release uses one `vX.Y.Z` version for Windows and macOS. The
Windows workflow stages its installer, portable executable, and update manifest
as a draft. The Mac workflow adds the signed DMG, ZIP, and updater manifest,
then publishes the versioned release and refreshes the shared `latest`
downloads. A Windows-only build stays in draft and cannot move the shared update
channel ahead of the Mac build. Bump the app version for each release.

Windows downloads and verifies updates in the background. The installer window
shows while the update is applied, then HeySolvely opens again. macOS downloads
updates automatically and asks to restart when the update is ready. Existing Mac
installs need one manual install of a build containing the updater; subsequent
releases can update from inside the app.

When the GitHub Actions secrets `WINDOWS_SIGNING_CERTIFICATE` (the base64-encoded
PFX) and `WINDOWS_SIGNING_PASSWORD` are configured, releases are Authenticode
signed and the workflow verifies the signature. Until then, the workflow can
publish an unsigned build; Windows may show a SmartScreen warning for users.

The Mac release must be signed and notarized for in-app updates. Configure the
GitHub Actions secrets `MAC_CSC_LINK` (base64-encoded Developer ID `.p12`),
`MAC_CSC_KEY_PASSWORD`, `APPLE_API_KEY_BASE64` (base64-encoded App Store
Connect `.p8` key), `APPLE_API_KEY_ID`, and `APPLE_API_ISSUER`. If any are
missing, the shared release remains in draft until the signed Mac build is ready.

Set `CSC_LINK` and `CSC_KEY_PASSWORD` in the local environment for signed builds.
The production configuration also requires the Supabase URL and publishable key.

```text
npm run release:win
```

The portable Windows artifact is written to `release/HeySolvely.exe`. Pushing a
`v*` tag runs the Windows build workflow; publishing the shared release still
waits for the signed Mac workflow.

The website temporarily supports older desktop handoffs. Remove the legacy
handoff after the signed update has been distributed and older clients retired.

Release notes are generated from the commit messages included in each update. Use clear commit subjects so the automatic patch notes stay useful.
