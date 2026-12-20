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

## First launch and Screen Recording access

On first use, choose **Analyze my screen** in the overlay and allow HeySolvely
to record the screen when macOS asks. If macOS does not show a prompt, open
**System Settings → Privacy & Security → Screen & System Audio Recording** and
turn on HeySolvely. Then quit the app with **Command-Q** and reopen it. If
HeySolvely is not listed yet, try **Analyze my screen** once and check the
setting again. Screen access is used when you ask the app to analyze your
screen or select a screen for system-audio transcription.

If screen capture still fails, confirm HeySolvely is enabled in that setting,
quit and reopen it, and retry with the relevant content visible on the selected
display.

## Transcription permissions

In overlay Settings, select **System audio** for lectures and videos playing
on the Mac, or **Microphone** for your voice and the room. Then press **Start**
in the Transcript tab. Recording starts only when requested.

System-audio capture uses Core Audio taps on macOS 14.2 or later. It needs
HeySolvely's **System Audio Recording Only** permission in **System Settings →
Privacy & Security → Screen & System Audio Recording**. The separate screen
recording switch alone does not grant this permission. Restart HeySolvely after
changing access. Microphone capture needs **Privacy & Security → Microphone**
access and an available input device.

The signed app and its helpers include the audio-input entitlement. The release
workflow checks that the app's audio entitlement and usage descriptions are
present before publishing. Missing access or a disconnected audio source should
display an error and stop recording.

macOS keyboard Dictation is separate from Transcript recording. Check its
microphone source in **System Settings → Keyboard → Dictation**, focus the
overlay's chat text box, and use the configured Dictation shortcut.

## Signing and notarization

Public Mac releases must be signed with an Apple Developer ID Application
certificate and notarized. `release:mac` now fails instead of publishing an
unsigned or unnotarized app.

Add these GitHub Actions secrets before running the macOS release workflow:

- `MAC_CSC_LINK`: base64-encoded Developer ID Application `.p12` certificate
- `MAC_CSC_KEY_PASSWORD`: password for that certificate
- `APPLE_API_KEY_BASE64`: base64-encoded App Store Connect `.p8` API key
- `APPLE_API_KEY_ID`: App Store Connect key ID
- `APPLE_API_ISSUER`: App Store Connect issuer ID

The workflow decodes the API key to a protected temporary file because
`notarytool` requires a key file. It verifies the app bundle identifier and
signature, Gatekeeper assessment, and stapled notarization ticket before
uploading the DMG and ZIP. Do not publish an unsigned test build as the
website's Mac download.
