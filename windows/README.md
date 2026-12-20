# HeySolvely Windows build

The Windows installer and portable app use the same shared dashboard and
overlay source as the macOS build. This folder documents the Windows packaging
side; it is not a second copy of the application.

## GitHub release assets

The Windows workflow produces:

```text
HeySolvely-Setup-<version>.exe  # installed app
HeySolvely-<version>.exe        # portable app
```

The rolling `latest` release also exposes stable download names for the
website:

```text
HeySolvely-Setup.exe
HeySolvely.exe
```

The workflow runs the desktop tests and launches the packaged Windows app to
check that it stays responsive before uploading installer and portable artifacts.
Windows signing is enabled when its signing secrets are configured; unsigned
downloads may show a SmartScreen warning.

For transcription, choose **System audio** in overlay Settings to capture
computer playback, or **Microphone** to capture your voice. Microphone capture
also needs Windows microphone privacy access for desktop apps.

Build outputs are kept in GitHub Releases rather than committed into this
source repository. The generated `release/` directory is local/CI output.

## Shared source layout

- `src/` — shared dashboard
- `overlay-src/` — shared overlay
- `electron/` — shared desktop shell
- `windows/` — Windows packaging notes
- `mac/` — macOS packaging notes
