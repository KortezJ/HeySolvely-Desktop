# HeySolvely Desktop

The Windows desktop app and study overlay for HeySolvely. The official website is maintained separately in the `HeySolvely-Official-Website` repository.

## Local development

1. Copy `.env.example` to `.env.local` and fill in the local values.
2. Run `npm install`.
3. Run `npm run dev`.

`npm run dev` is the local preview workflow. It opens the dashboard without
authentication, lets the Start Solvely button open the overlay, and returns a
simulated assistant response so visual work does not use API credits. It also
uses a separate Electron profile, so the local preview and downloaded
production app can run side-by-side without sharing settings or auth state.
Dashboard changes hot-reload, and overlay changes are rebuilt and reloaded
automatically while the local overlay is open.
The bypass is injected only into the Vite/Electron development process;
packaged builds reject it and still require the normal website sign-in handoff.

When a change is ready for production, run the tests and production build,
commit the change, and push `main`. The Windows release workflow publishes the
new portable executable and the website's rolling download picks it up:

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

## Windows release

The HeySolvely app version is stored in `package.json`. Settings and the overlay
read that same version. Use `npm version patch --no-git-tag-version` for fixes,
`npm version minor --no-git-tag-version` for features, or
`npm version major --no-git-tag-version` for breaking changes. Commit both
`package.json` and `package-lock.json` with the update.

Successful signed releases on `main` create an immutable `vX.Y.Z` release with
`HeySolvely-X.Y.Z.exe` and update the existing `latest` download. Bump the app
version for each release. Electron's own version is maintained separately.

When the GitHub Actions secrets `WINDOWS_SIGNING_CERTIFICATE` (the base64-encoded
PFX) and `WINDOWS_SIGNING_PASSWORD` are configured, releases are Authenticode
signed and the workflow verifies the signature. Until then, the workflow can
publish an unsigned build; Windows may show a SmartScreen warning for users.

Set `CSC_LINK` and `CSC_KEY_PASSWORD` in the local environment for signed builds.
The production configuration also requires the Supabase URL and publishable key.

```text
npm run release:win
```

The portable Windows artifact is written to `release/HeySolvely.exe`. Pushing a `v*` tag runs the GitHub Actions release workflow and publishes the artifact to GitHub Releases.

The website temporarily supports older desktop handoffs. Remove the legacy
handoff after the signed update has been distributed and older clients retired.

Release notes are generated from the commit messages included in each update. Use clear commit subjects so the automatic patch notes stay useful.
