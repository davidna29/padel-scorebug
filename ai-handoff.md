# AI Handoff — Padel Scorebug System

## Status

Implemented, verified, documented. Version **1.2.0** tightens the scorebug to 96px with content-driven width and redesigns the lower third as a text-led bar with no logo. The product brief is `scoreboardpadel.md`; product truth is `PRODUCT.md`; the visual system is `DESIGN.md`. A fresh runtime starts with one empty `match1`; `data/` is gitignored and the screenshots are local QA evidence.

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
- Per-court lower third at the bottom-left (`48px` left, `96px` bottom, `96px` tall, 320–940px wide): a 3px ink rule, mono kicker, Barlow 800 28px title, Barlow 500 14px subtitle, no logo. Source at `/<slug>/lowerthird`; combined with the scorebug on `/<slug>` (auto when visible) with `?lt=0` to suppress. Console dialog with Tim A/Tim B/Match presets; master badge + toggle. Title required; content sanitized; not part of score undo.
- Global brand upload (PNG/JPEG/sanitized SVG, ≤200KB) with hash-cache-busted `/brand/logo?v=`; handle watermark.
- Server endpoints: matches summary, per-match GET/POST, create, delete, brand, logo, server info, shutdown, restart.
- Atomic persistence with 400ms debounce and exit flush; corrupt-file quarantine; `persistError` surfaced to clients.
- Self-hosted Barlow + Spline Sans Mono; no CDN, fully offline.

## Resolved open decisions

- Max 8 courts; the 9th returns `409 match_limit`.
- Set-won dots on the scorebug default off; enable with `?sets=1`.
- Deleting the last remaining match is rejected with `409 last_match` (not auto-replaced).
- Lower third uses the scorebug's light paper language, is text-led without a logo, is per court, and is available as a separate source or combined with the scorebug.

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
- Lower third: show/hide from console and master; presets fill fields; empty title rejected with 400; combined `/<slug>` and separate `/<slug>/lowerthird` render identically; `?lt=0` hides the LT on the scorebug page; content + visibility survive restart; `/nope/lowerthird` is a tidy 404; long text shrinks; Undo after an LT change still reverts the last score action (LT does not consume an undo slot).
- Detector: `detect.mjs --json master.html controller.html overlay.html lowerthird.html` → 0 failure findings; advisory type-scale/QA-color notes because `DESIGN.md` documents the core ramp, not every practical size.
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
- Scorebug and lower-third widths are measured with a hidden `.measure` element; the pages wait for `document.fonts.load` before the first poll so the measurement uses Barlow/Spline, not a fallback font.
- Scorebug Hide/Show uses `.is-off` opacity/visibility (fade), not `display:none`; the lower third uses `translateY(10px)` + fade. `prefers-reduced-motion` removes both.
- `fonts/m-preview.html` was a temporary QA harness and has been removed.

## Where to continue

- Optional: a dedicated Server route/page (the brief keeps server controls inside the master's Server dialog).
- Optional: expose set-won dots as a per-match toggle instead of a query flag.
- Optional: lower-third queue/rotation (sponsor or player sequence) and per-LT layout variants; current scope is one freeform text-led LT per court (no logo).
- Optional: add a visible version-mismatch banner to the overlay (currently a console warning only, to avoid overlaying the broadcast with UI).
- Before shipping to a real venue: verify vMix/CEF rendering at 1920×1080, keep the overlay tab active, and never port-forward the server.
