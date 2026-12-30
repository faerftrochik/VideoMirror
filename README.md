[English](README.md) | [Русский](README.ru.md)

# Video Mirror — Flip & Invert

Free Chromium extension for mirroring HTML5 videos and live streams. English / Russian interface. **Version 1.5.4 (beta)**.

[Downloads and releases](https://github.com/faerftrochik/VideoMirror/releases)

## Install and update
1. Extract the ZIP to a permanent folder. Open `chrome://extensions` (Edge: `edge://extensions`; Yandex: `browser://extensions`), enable Developer mode and choose **Load unpacked**. Select the folder containing `manifest.json`.
2. Refresh previously opened video tabs once.
3. To update an existing unpacked installation, copy the new files into the same folder (do not nest folders), then click Reload on the extension card and refresh the video page. Do not remove the extension if you want to retain local settings. For a separate test installation, disable the old version first.

## Use
- Flip horizontally, vertically or invert colors using the popup. Alt+Shift+M toggles horizontal flip.
- Click **Edit protected regions** to open a persistent panel on the video page. The panel can be moved to the opposite side using ↔. It is not a browser popup, so clicking the video will not close it.
- **Manual:** draw as many regions as needed. Select a region and drag its eight handles to resize, or drag its outline to move. Each region has three inline menus: shape (rectangle, ellipse, rounded rectangle), placement, and normal/changing text mode. New regions start as rectangles. Expand Change all regions to apply one setting to all.
- **Find stable regions:** samples nine frames over about three seconds and adds suggestions directly to the editable set. Resize, move or delete them just like manual regions. Up to 32 areas per video; repeat scanning if necessary. Automatic detection is heuristic, not object recognition; false positives are possible. Manual editing does not require pixel readback.
- Default placement follows mirroring while maintaining original orientation. Optional original/custom placement fills the old footprint using a smooth approximation from its two-dimensional neighborhood, rather than swapping or stretching thin edge strips (neutral fill if pixel readback is blocked). Repairs are drawn before protected regions. Final destinations are checked for conflicts. Conflicting moves fall back to mirrored placement, and later overlapping source regions are skipped; warnings appear in the editor and popup. The true background under an embedded overlay cannot be recovered exactly.
- **Save & close** applies the whole set and removes all editor controls. Cancel/Esc discards unsaved edits. During editing, the underlying mirrored video is shown without region effects so the source can be selected precisely. Guides can be hidden for non-active regions; the active region remains editable.
- Experimental changing-text mode recalculates a local RGB contrast mask on new video frames (up to the overlay render rate, about 30 Hz). It attempts to isolate glyphs of any color with sufficient contrast; it is not OCR. Normal mode always shows the live crop, not a frozen image. Text regions default to original position. A snapshot of the detected mask is shown on selection or edit, and readback errors or empty masks are reported. Flat-background chat uses a dominant RGB background detector. On textured backgrounds the detector looks for narrow contrasting strokes. If pixel readback fails or the mask is rejected as too complex, the whole live region is displayed instead, with a warning. An empty mask leaves the underlying frame unchanged. False detections, missed letters, remnants, approximate background repair and performance impact are possible.

Regions are page-local and reset on reload or replacement of the video element. Pixel readback can be blocked by some players. DRM, direct video-element fullscreen, PiP, Canvas-only players and unusual CSS geometry are not guaranteed. The editor chooses the largest accessible video across frames; prefer player-container fullscreen. The older click-to-select and lasso tools are not exposed in this version to simplify the editor.

## Releases (maintainer)
The update repository is configured in `config.js`. Create numeric tags matching the manifest, e.g. `v1.5.4`, and attach the ready-to-install ZIP. The latest release endpoint excludes drafts and prereleases. The checker runs at installation/startup and every six hours, with manual checks available. Clicking download opens the ZIP or release page; the browser does not silently install unpacked extensions. Store versions should use store-managed updates.

## Privacy and licensing
See [PRIVACY.md](PRIVACY.md). No open-source license has been selected; publishing a repository does not grant general redistribution rights. The maintainer should choose terms explicitly permitting intended end-user use before public distribution. Desktop Edition is planned separately.
