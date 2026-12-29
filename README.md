# Video Mirror — Flip & Invert
Free Chromium extension for mirroring HTML5 videos and live streams. English and Russian UI. Version 1.2.0 beta.

## Install / update
1. Extract the ZIP to a permanent folder. Open `chrome://extensions` (Edge: `edge://extensions`), enable Developer mode, select **Load unpacked** and choose the folder containing `manifest.json`.
2. Refresh video tabs that were already open when installing or updating.
3. For manual updates, extract new files over the same folder (do not create a nested folder), then click the circular reload button on the extension card. Do not remove and reinstall the extension. The local update repository setting is retained; per-tab session effects may reset.

## Features
- Horizontal / vertical flip and color inversion; per-tab state; Alt+Shift+M.
- Protected areas: select a rectangle in the current video, then keep it at its original screen position, follow the mirrored position or click a custom destination. More than one rectangle may be selected. They are live overlays, not cut-outs: the underlying video is still visible outside the patch. Areas reset on page reload or when the target video is replaced.
- Separate bottom-caption band: preserves the bottom 22% of the primary video in its original orientation/position (including background). Does not recognize text, move native captions, or track moving text. External HTML captions are normally not transformed by the basic effects.
- Clear selected areas or reset all. Esc cancels selection. Protected areas are experimental: no guarantees for DRM, picture-in-picture, direct video-element fullscreen, nonstandard positioning or Canvas-only players. Prefer the normal player or container fullscreen. Multiple embedded frames are supported on a best-effort basis; selection chooses the largest visible video across accessible frames.

## GitHub releases (maintainer)
Before distributing, edit `config.js` and set `DEFAULT_REPOSITORY` to your own `OWNER/REPO` (no token). Users can also configure/disable this in the popup. Create a public GitHub release with a numeric tag matching manifest version, e.g. `v1.2.0`, mark it as a normal release (not draft or prerelease), and attach a ZIP with extension files. Update checks run at install/startup and every six hours, with manual check available. GitHub's latest endpoint excludes prereleases and drafts. For beta testing only, manually distribute the ZIP or publish a separate stable release when ready. A new release displays a popup message and a NEW badge where no per-tab badge overrides it. No silent installation or remote code execution. Store versions should use store-managed automatic updates.

## Privacy and licensing
See PRIVACY.md. No open-source license has been selected yet; publication of a repository does not by itself grant a general redistribution license. Maintainer should choose terms before release.
