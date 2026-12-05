# AI Handoff — Padel Scorebug System

## Status

Implemented, verified, documented. Version **1.3.1** keeps the 96px content-width scorebug and the metal lower third: a 1500×300 frame, Team A left, Team B right with centered auto-fit 48px names, the global brand logo on a white plate, a black kicker tab, and a center-out + shine entrance. The product brief is `scoreboardpadel.md`; product truth is `PRODUCT.md`; the visual system is `DESIGN.md`. A fresh runtime starts with one empty `match1`; `data/` is gitignored and the screenshots are local QA evidence.

### 1.3.1 audit fixes

- Master now applies `persistError` on `unchanged` polls and merges a lightweight `live` map, so the persistence warning and vMix marker stay accurate.
- `lowerThird` and `format` validate the whole patch before committing; rejected requests no longer partially mutate state.
- Clearing all names (or `resetAll`) hides a lower third that has no overrides; the LT pages no longer treat the scorebug's `TIM A/B` fallback as content.
- SVG uploads reject `foreignObject`/`iframe`/`embed`/`object`, slash-prefixed event handlers, and script schemes; `/brand/logo` SVG responses add a sandbox CSP + `nosniff`.
- Mutating `POST`/`DELETE` with a cross-site `Origin` are rejected `403 forbidden`; non-browser clients (no `Origin`, e.g. curl) still work.
- A restart child retries `EADDRINUSE` briefly so it can outlive the parent's port release.
- Rapid taps are only debounced per control (250ms) instead of dropping unrelated actions; logo images fall back to `PS` on load error; malformed percent-slugs return `400`, not `500`; format settings that are operator references are documented as such.

- Server: `server.js` (zero dependencies)
- Engine: `score.js`
- Surfaces: `master.html`, `controller.html`, `overlay.html`, `lowerthird.html`
- Fonts: `fonts/barlow-400..800.woff2`, `fonts/spline-sans-mono.woff2`
- Launchers: `start-mac.command`, `start-windows.bat`
- Design sidecar: `.impeccable/design.json`
- Visual evidence: `.impeccable/review/*.png`

## What was built

- Multi-match master at `/` with create/delete, per-team mini point keypads, Game/Set, Undo, Show/Hide, console/overlay links, set score, phase, and vMix-seen marker.
- Per-court console at `/<slug>/control` with two giant team cards (paper point block, game/set sub-cells), large keypad, serve pills, Game/Set, full-width Undo, tie-break, names, format, visibility, and reset/reset-all.
- Transparent 1920×1080 overlay at `/<slug>` at 48,48: 96px white bar, 96px logo plate with safe fallback, name column measured to the longest name (320–980px), 24px names with auto-shrink, 60/84px black game/point cells, pink serve dot, optional handle, optional set-won dots, optional shadow.
- Per-court metal lower third centered at the bottom: 1500×300px frame with black shell, silver bevel, white wings, a central brand-logo plate, and a black kicker tab. Team A left, Team B right, each a centered 48px Barlow name that auto-fits; no TIM labels. Source at `/<slug>/lowerthird`; combined with the scorebug on `/<slug>` (auto when visible) with `?lt=0` to suppress. Console dialog with Kicker, Tim A (kiri), Tim B (kanan), presets Match/Kosongkan. Names auto from the match; empty overrides fall back to the team names. The center plate uses the global brand logo (fallback PS); content sanitized; not part of score undo.
- Global brand upload (PNG/JPEG/sanitized SVG, ≤200KB) with hash-cache-busted `/brand/logo?v=`; handle watermark.
- Server endpoints: matches summary, per-match GET/POST, create, delete, brand, logo, server info, shutdown, restart.
- Atomic persistence with 400ms debounce and exit flush; corrupt-file quarantine; `persistError` surfaced to clients.
- Self-hosted Barlow + Spline Sans Mono; no CDN, fully offline.

## Resolved open decisions

- Max 8 courts; the 9th returns `409 match_limit`.
- Set-won dots on the scorebug default off; enable with `?sets=1`.
- Deleting the last remaining match is rejected with `409 last_match` (not auto-replaced).
- Lower third is a metal matchup frame, uses the match's Team A/B names with optional left/right overrides, carries the global brand logo on its center plate, and is available as a separate source or combined with the scorebug.

## Verification performed

- `node --check score.js` and `node --check server.js` pass.
- Clean boot; create up to 8 matches; 9th returns 409.
- Point / Game / Set / Undo cycles; serving flips on Game; tie-break +1; set recording (uses `tbPoints` when tie-break is active, otherwise games, with the team button breaking a tie so every set is decisive).
- Golden point hides and rejects `AD`; advantage restores it.
- Names action updates history (pairings + names, 40 max); reset keeps names; resetAll clears them.
- Persistence survives shutdown/restart; undo stack empties on restart.
- Corrupt `matches.json` is moved to `.corrupt-<ts>` and a fresh `match1` starts.
- Payload >64KB → 413; brand body >512KB → 413; fake PNG magic bytes → 400; SVG with script → 400; handle truncates to 40 and strips control chars.
- Invalid/blank/duplicate slugs: 400 or auto `matchN` per contract; unknown match 404; last-match delete 409.
- Deleted match while overlay is open → overlay hides the bug and shows a 404 card with a master link; direct deleted-court URL serves the tidy 404 page.
- Brand logo upload/delete propagates to overlays; wrong `v=` hash returns 404.
- Long 38-character names shrink to fit with no overflow/ellipsis.
- Master → console → overlay propagation verified within one poll interval.
- UI create dialog pairing chips fill both names; UI delete confirm works; master and console scoring/undo work.
- Lower third: metal asset `/assets/lowerthird.svg?v=135715db` serves 200 image/svg+xml; the center plate shows the global brand logo with a PS fallback; Team A/B auto from the match; names center and auto-fit to 48px; no TIM labels; dialog Match fills both, Kosongkan clears to auto; overrides render in the wings; showing with no team names and no overrides is rejected; showing with team names and empty overrides works; combined `/<slug>` and separate `/<slug>/lowerthird` render identically; `?lt=0` hides the LT; content + visibility survive restart; `/nope/lowerthird` is a tidy 404; long names shrink; Undo after an LT change still reverts the last score action (LT does not consume an undo slot).
- Detector: `detect.mjs --json master.html controller.html overlay.html lowerthird.html` → 0 failure findings; advisory type-scale notes because `DESIGN.md` documents the core ramp, not every practical size. The metal frame is an SVG asset, not a page gradient.
- Finish review: four material fixes were applied and scored resolved on recapture (point-cell class collision, status accents neutralized, self-hosted fonts, mobile status text cue). Verdict scope: those fixes; no regressions seen.

## Implementation notes / deviations

- Error `last_match` is added beyond the brief's enumerated codes; `bad_image` is used for malformed logo payloads. Both keep the `{ok:false,error,message}` envelope.
- `set` records `tbPoints` when `tiebreak` is true (super/tie-break set) and `games` otherwise; the pressed team button breaks an equal score so the recorded set is always decisive. This keeps sets-won derivation unambiguous.
- Change detection uses the global `state.rev` for both list and per-match endpoints, so a brand change invalidates overlays too. `match.rev` is still exposed inside each match.
- Master's mobile key targets are 36px (below the 44px touch guideline) because primary scoring is the console; the console uses 58–62px targets.
- The overlay has QA-only query flags `?bg=1`, `?sets=1`, `?shadow=0`; none are product defaults.
- `/<slug>` now always includes the lower third when `visible`; `?lt=0` is the escape hatch for a scorebug-only source. Do not run `/<slug>` and `/<slug>/lowerthird` together for the same court or the LT appears twice.
- `visible` and `lowerThird` update state without pushing an undo snapshot; Undo is score-only. This also fixes the old behavior where show/hide consumed a no-op undo slot.
- The lower third polls with `?view=lowerthird` and does not touch `lastOverlaySeen`; the combined page still marks the scorebug live.
- The scorebug width is measured with a hidden `.measure` element; the page waits for `document.fonts.load` before the first poll so the measurement uses Barlow, not a fallback font. The lower third is a fixed 1500px frame; its names auto-shrink inside the wings.
- Scorebug Hide/Show uses `.is-off` opacity/visibility (fade), not `display:none`; the lower third uses `translateY(10px)` + fade. `prefers-reduced-motion` removes both.
- The lower-third frame + logo plate are `assets/lowerthird.svg`, served by an explicit `/assets/` whitelist with an immutable cache; the HTML references the content hash `?v=135715db` in both the frame image and the shine mask. Update the hash when the SVG changes. The metal/gradient/bevel material is the lower-third-only exception; the console and scorebug stay flat.
- `fonts/m-preview.html` was a temporary QA harness and has been removed.

## Where to continue

- Optional: a dedicated Server route/page (the brief keeps server controls inside the master's Server dialog).
- Optional: expose set-won dots as a per-match toggle instead of a query flag.
- Optional: lower-third queue/rotation (sponsor or player sequence), a transparent PNG/SVG replacement for the authored metal frame, or per-LT layout variants. Current scope is one metal matchup LT per court (Team A/Team B, brand logo plate).
- Optional: add a visible version-mismatch banner to the overlay (currently a console warning only, to avoid overlaying the broadcast with UI).
- Before shipping to a real venue: verify vMix/CEF rendering at 1920×1080, keep the overlay tab active, and never port-forward the server.
