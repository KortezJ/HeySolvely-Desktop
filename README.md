# HeySolvely Desktop

The Windows desktop app and study overlay for HeySolvely. The official website is maintained separately in the `HeySolvely-Official-Website` repository.

## Local development

1. Copy `.env.example` to `.env.local` and fill in the local values.
2. Run `npm install`.
3. Run `npm run dev`.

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
