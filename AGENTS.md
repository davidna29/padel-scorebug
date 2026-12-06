# AGENTS.md — Padel Scorebug System

Broadcast scorebug + operator console for padel, served from a single dependency-free Node process on the LAN.

## Run

```bash
node server.js            # default http://localhost:3000
PORT=3456 node server.js  # alternate port
```

Or double-click `start-mac.command` / `start-windows.bat`. Both open the master console in a browser.

- Master: `/`
- Court overlay (vMix/OBS Browser Source): `/<slug>`
- Court console: `/<slug>/control`
- Stop/restart from the master's **Server** dialog, or `POST /api/server/shutdown` / `/restart`.

## Stack

- Node.js built-in `http`, `fs`, `os`, `crypto`, `child_process`. **No npm dependencies.**
- Four single-file pages with inline CSS/JS: `master.html`, `controller.html`, `overlay.html`, `lowerthird.html`. The static whitelist serves only those, `fonts/*`, and `assets/lowerthird.svg`; do not add a build step or external CSS/JS.
- Self-hosted fonts in `fonts/` (Barlow 400–800, Spline Sans Mono variable). No CDN; fully offline.
- State is server-authoritative and replicated by polling (overlay 300ms, console 500ms, master 800ms).

## File map

| File | Role |
|---|---|
| `server.js` | HTTP routes, per-match state, persistence, brand, shutdown/restart |
| `score.js` | Score transition engine (points, games, sets, tie-break, format, reset) |
| `master.html` | Control plane: all courts, create/delete, mini scoring, brand, server |
| `controller.html` | Per-court operator console: giant point block, keypad, undo |
| `overlay.html` | Transparent 1920×1080 96px scorebug at 48,48 (width follows longest name; `standard`, `sets2`, or `sets3` layout) + metal lower third (auto when visible; `?lt=0` suppresses) |
| `lowerthird.html` | Metal lower-third-only source at 1500×300 centered bottom; Team A left, Team B right, names centered and auto-fit 48px, brand logo plate, black kicker tab |
| `assets/lowerthird.svg` | Transparent metal frame + central logo plate for the lower third |
| `data/matches.json` | Runtime state (atomic writes, debounced 400ms) |
| `data/brand.<ext>` | Uploaded global logo (PNG/JPEG/SVG) |
| `fonts/` | Self-hosted woff2 files |
| `PRODUCT.md` | Product truth (durable) |
| `DESIGN.md` | Visual system (durable) |
| `.impeccable/design.json` | Machine-readable design sidecar |
| `start-mac.command`, `start-windows.bat` | Launchers |

## Invariants (do not break)

1. **Server is the only writer of score.** Clients POST actions; the server mutates and returns state. Never compute score transitions in the browser.
2. **No stored `setsWon`.** Sets won are derived from `teams`/`sets` comparison (`score.setWins`). The API's `setsWon` is computed, not persisted.
3. **`points` (label) and `tbPoints` (number) are never interchanged.** Use `points` outside tie-break, `tbPoints` inside.
4. **Undo and redo are in memory only** (30 snapshots per direction, per match). Undo pushes the current state onto the redo stack and vice versa; a new undoable score action clears the redo trail. Restart restores scores but empties both stacks.
5. **`rev` logic:** every mutation bumps `match.rev` and global `state.rev`. Clients send `?rev=` and get `{unchanged:true}` when equal. `serverNow` must never participate in change comparison.
6. **Atomic persistence:** write `matches.json.tmp` then rename; debounce 400ms; flush on SIGINT/SIGTERM. Corrupt JSON is renamed to `matches.json.corrupt-<epochMs>` and a fresh `match1` starts.
7. **Brand is global** (one logo + handle for all courts). Logo bytes never enter polling payloads; only `{logoUrl, handle}` strings do.
8. **Slug:** `^[a-z0-9][a-z0-9-]{0,23}$`; reserved words rejected; max 8 courts; the last remaining court cannot be deleted (`409 last_match`).
9. **Team names are untrusted:** render via `textContent`/escaping, `maxlength` 40. The overlay shrinks names to fit; it never ellipsizes.
10. **Lower third is presentation, not score.** `match.lowerThird = { visible, kicker, title, subtitle }` is persisted and server-authoritative, but `visible`/`lowerThird` never consume a score undo slot. Likewise `match.layout` (`standard` | `sets2` | `sets3`) only changes the scorebug columns; it is persisted, presentation-only, and never part of undo. `title`/`subtitle` are the left/right overrides; empty means use the match team names. Showing requires a team name or an override. The center plate carries the global brand logo (fallback PS); there is no generic padel emblem. Names are centered in their wings and auto-fit to 48px; there are no TIM A/TIM B labels. Text is sanitized and rendered via `textContent`.
11. **LAN trust model:** no auth. Never port-forward or expose to the internet. Mutating `POST`/`DELETE` requests with a cross-site `Origin` are rejected `403 forbidden`; GET stays open for overlays.

## Verification

```bash
node --check score.js
node --check server.js

# design detector (if the Impeccable skill is installed; target all four pages)
node <impeccable-skill>/scripts/detect.mjs --json master.html controller.html overlay.html lowerthird.html
```

Quick API smoke (server running):

```bash
curl -s localhost:3000/api/matches
curl -s localhost:3000/api/m/match1/state
curl -s -X POST localhost:3000/api/m/match1/state -H 'Content-Type: application/json' -d '{"action":"point","team":0,"value":"30"}'
curl -s -X POST localhost:3000/api/m/match1/state -H 'Content-Type: application/json' -d '{"action":"undo"}'
curl -s -X POST localhost:3000/api/m/match1/state -H 'Content-Type: application/json' -d '{"action":"lowerThird","visible":true,"kicker":"PEREMPAT FINAL","title":"","subtitle":""}'
curl -s -o /dev/null -w '%{http_code} %{content_type}\n' localhost:3000/assets/lowerthird.svg?v=135715db
```

Failure matrix to preserve: corrupt JSON quarantine, read-only `data/` → `persistError:true` while running, payload >64KB → `413`, 9th court → `409 match_limit`, deleted court overlay → tidy 404, logo >200KB / fake magic bytes → rejected, long name shrinks without ellipsis.

## Gotchas

- Background browser tabs throttle `setInterval`; an overlay in a non-visible tab can appear to stop polling. vMix/CEF keeps the source active.
- `serverNow` in a render/diff comparison causes perpetual re-renders. Compare `rev` only.
- Windows ignores SIGTERM for console processes; always stop via `/api/server/shutdown`.
- `start-windows.bat` must stay ASCII + CRLF.
- `EADDRINUSE` exits with a friendly message; kill the old PID before restarting.
- Master uses a shared `.mono` token but the point-button class is `.pkey`, not `.pt` (`.pt` is the point cell). Keep that distinction; it is deliberate.
- Overlay routing: `/<slug>` shows scorebug + lower third when visible; `?lt=0` is scorebug only; `/<slug>/lowerthird` is lower third only. Do not run both modes for the same court or the LT appears twice.
- Lower third polls with `?view=lowerthird` and must not set `lastOverlaySeen` (that flag is the scorebug's vMix marker). It carries the global brand logo on its center plate, same as the scorebug.
- The scorebug width is measured, not `1fr`: wait for `document.fonts.load` before measuring or the fallback font will pick the width. The lower third is a fixed 1500px frame; its names auto-shrink inside the wings.
- Keep the scorebug name column measured to the longest name; a flexible `1fr` name column reintroduces the empty gap the redesign removed.
- The lower-third metal frame + logo plate are `assets/lowerthird.svg`, served at `/assets/lowerthird.svg` with an immutable cache; the HTML references it with a content hash (`?v=135715db`). Update the hash whenever the SVG changes.
- The metal/gradient/bevel material is a deliberate lower-third-only exception; console and scorebug stay flat. Do not carry it onto other surfaces.
- Debug/QA query flags on the overlay: `?bg=1` (teal test ground), `?sets=1` (show set-won dots), `?shadow=0` (disable cast shadow), `?layout=sets2` / `?layout=sets3` / `?layout=standard` (force a scorebug layout regardless of persisted state). These are not product defaults.
- `sets2` / `sets3` layouts: 46px set columns (Set 1/2 or Set 1/2/3) + the 84px point column; completed sets come from `match.sets`, the live set from `teams[i].games`, future sets render a dim `–`. Keep the width math in sync (`numericCols`).

## Design

Read `DESIGN.md` before changing any surface. The visual world is pinned by the product brief: matte console (`#0E0C0A`/`#EFE9DA`, neutral status, 2px radius), a 96px light scorebug whose width follows the longest name (`#FFFFFF` bar, `#0B0B0B` cells, `#E8E8E8` hairlines), and a metal 1500×300 lower third (Team A/B centered names, brand logo plate, black kicker tab), pink `#FF2E93` for serve only, Barlow + Spline Sans Mono. The metal/gloss/gradient is the lower-third-only exception; the console and scorebug stay flat and matte. `PRODUCT.md` owns product truth; `DESIGN.md` owns the system.
