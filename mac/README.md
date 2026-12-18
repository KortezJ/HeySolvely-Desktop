# HeySolvely macOS build

The dashboard and overlay stay in the shared desktop source tree. This folder
is reserved for macOS-specific packaging notes and future entitlements, so a
second copy of the UI does not drift away from the Windows version.

## Build target

The macOS package is built as a Universal app. The resulting DMG and ZIP carry
both Intel (`x64`) and Apple Silicon (`arm64`) code, so the same download can
run on both Mac processor families.

Run the **macOS build** GitHub Actions workflow to build it on a hosted Mac:

```text
npm run release:mac
```

The workflow uploads these test artifacts:

```text
release/HeySolvely-<version>-universal.dmg
release/HeySolvely-<version>-universal.zip
```

When a Windows release completes on `main`, the macOS workflow rebuilds this
same commit and adds both Mac files to the matching versioned release and the
rolling `latest` release. That keeps the Windows and Mac downloads together on
GitHub without committing large installers to the source tree.

## First launch

The current build is intentionally unsigned while Apple Developer signing is
being deferred. On a test Mac, open it with right-click → **Open** if Gatekeeper
blocks the first launch, then allow Screen Recording access when HeySolvely
needs to read the screen.

Shipping a public Mac download later will require a Developer ID certificate
and notarization. Those credentials should be added to GitHub Actions secrets
before publishing the Mac build as the main website download.
