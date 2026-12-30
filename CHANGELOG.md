## 1.5.4 (beta)
- Replace stretched edge strips with low-resolution 2D background inpainting; neutral fill when pixel readback is blocked.
- Detect narrow RGB strokes on textured backgrounds; leave empty text masks untouched.
- Keep editor and flat-background text workflow unchanged.

# v1.5.3 (beta)
- Replace patch swapping with local edge extrapolation; repair all source footprints before drawing protected regions.
- Detect flat-background RGB chat separately. When mask unavailable, show live normal region with diagnostics instead of silently omitting text.
- Keep compact editor controls unchanged.

# v1.5.2 (beta)
- Per-region shape, placement and changing-text menus; optional bulk controls.
- Color-independent experimental RGB contrast mask with separate repair mask and frame-aware refresh.
- Clear cancels pending automatic scans.

# Changelog

## 1.5.1 (beta)
- Shape/type changes apply only to the selected region. New regions start as rectangles.
- Resolve multi-region conflicts before rendering; warn about skipped overlapping sources and conflicting moves.
- Text windows default to original position; improve contrast mask sampling and reject broad components.
- Show a mask snapshot and pixel-readback diagnostics in the editor; report text/placement problems in the popup.

## 1.5.0 (beta)
- Persistent in-page editor: batch drawing, eight resize handles, moving, deleting, one Save/Cancel.
- Automatic proposals become ordinary editable drafts. More sensitive stable-edge search.
- Default mirrored placement; non-overlapping fixed/custom placement swaps pixels instead of duplicating regions. Overlapping moves fall back to mirrored placement.
- Text windows retained; old click picker and lasso not exposed.
- Updated English and Russian documentation.

## 1.4.1 beta
- Clarify GitHub 404 when repository exists but has no stable release.
- Show the installed manifest version immediately.
- Add experimental light/dark text-only region masks and local background approximation.
- Add Russian README with cross-links.

# v1.4.0 beta
- Editable automatic suggestions, source reselection, freehand lasso, and experimental click-based rectangular boundary picker.
- Global/per-region placement buttons and mixed-state indication.
- Up to ten automatic suggestions at higher sampling resolution; still heuristic.
- Direct release ZIP download when an official attachment is available; manual replacement and reload still required.

# 1.3.0 beta
- Numbered region list, independent shape and placement editing, move/delete and focus.
- Rectangle, ellipse, rounded rectangle and guide toggle with automatic hiding.
- Experimental local fixed-region suggestions with manual confirmation.
- Replaced misleading bottom-caption toggle with manual regions; configured official update repository.

# Changelog
## 1.2.0 beta
- Optional GitHub release checking, version status and manual download link.
- Live protected rectangles: mirrored, original or custom placement.
- Optional bottom-band preservation, separate from basic effects.
- Basic effects, dynamic video discovery and frame support retained from 1.1.
- Protected areas are experimental; real streaming and DRM compatibility still require testing.
