# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Node.js built-in `http` server, zero dependencies, plain static HTML/CSS/JS served locally. No framework, no bundler, no CDN. Runs offline; installation is copying the folder.

## Users

- **Field operator** — sits courtside, watches one court and records each point in real time. Needs large targets, instant undo, and no accidental mis-taps.
- **Master operator** — sits at the control plane, monitors every court, can create/delete matches, score any match, and manage the global brand.

The full system trusts the LAN: machines on the local network may score, delete, and shut down the server.

## Product Purpose

A padel broadcast scorebug system. It renders transparent 1920×1080 score overlays into vMix/OBS Browser Source, driven by an operator console, all served over a local network. Success means the on-air score stays correct, survives server restarts, and an operator can fix a mistake in one tap.

## Positioning

A multi-tenant split between a **control plane** (master + per-match consoles) and N **headless data planes** (overlay windows), with a **server-authoritative state replicated by polling**. The server is the only writer of score; clients read state and send actions. Score transitions are explicit operator actions (0/15/30/40/AD, Game, Set), so no transition is ever "impossible" to correct.

## Operating Context

- Runs locally on LAN in a broadcast setting; overlays are consumed by vMix/OBS as Browser Source on Chromium/CEF.
- One match per court. Up to 8 courts (9th rejected with `409 match_limit`).
- Operators use a browser on the same LAN; the master monitors all courts and scores when needed.
- Server is started by double-clicking a launcher (`start-mac.command` / `start-windows.bat`) on macOS or Windows; browser opens to the master console.
- Stop/restart is triggered from the Server page or the launcher.
- Backup is copying the `data/` folder.

## Capabilities and Constraints

- Master at `/`, per-match overlay at `/<slug>`, per-match console at `/<slug>/control`, lower-third source at `/<slug>/lowerthird`, JSON API under `/api`.
- Scorebug layout per court: `standard` (current game + points), `sets2` (Set 1/2 columns + points), or `sets3` (Set 1/2/3 columns + points), chosen from the console and persisted with the match; `?layout=sets2` / `?layout=sets3` / `?layout=standard` override the URL for a single source. It is presentation-only and never part of score undo.
- Lower third per court: a metal 1500×300 matchup frame (Team A left, Team B right, names centered and auto-fit to 48px) with auto team names, optional left/right overrides, a global brand logo on the center plate, and a black kicker tab; shown/hidden from the console and master, available as a separate source or combined with the scorebug (`?lt=0` for scorebug only). It is presentation state and not part of score undo.
- Score engine: point labels `0/15/30/40/AD`, separate `tbPoints` for tie-break, `Game`, `Set`, tie-break toggle, format (advantage/golden point, games/set, super-tiebreak), serve indicator (auto on Game, manual correction), undo + redo (in-memory, 30 snapshots per direction), reset/resetAll.
- Persistence to `data/matches.json`, atomic write with 400ms debounce and flush on exit; corrupt file is quarantined to `.corrupt-<ts>` and a fresh `match1` starts.
- Global brand: uploaded logo (≤200KB, PNG/JPEG/SVG sanitized) + optional handle watermark.
- `rev`-based change detection (client sends last `rev`; unchanged returns a tiny payload). `serverNow` never participates in change comparison.
- Derived facts: sets-won comes from `sets.length` (no counter); `points` (label) and `tbPoints` (number) are never interchanged.
- Failures degrade gracefully: client shows "Terputus" and keeps last frame; write failure continues in memory with `persistError`.
- Explicit trust model: no auth. Must never be port-forwarded or exposed to the internet.
- Team/player names are untrusted input: rendered via `textContent` only, maxlength 40, full names on overlay with auto-shrinking font (max ~30 visible characters), never ellipsis-truncated.
- Baseline browser compatibility: no `:has`, `@property`, or top-level await in classic scripts; self-hosted fonts; fully offline.
- Lower-third text is untrusted input too: sanitized, rendered via `textContent`, auto-fitting; showing requires a team name or an override. The center plate uses the global brand logo, not a generic padel emblem.
- Undecided defaults confirmed: max 8 courts; set-won dots default off; deleting the last remaining match is rejected.

## Brand Commitments

- Product name: **Padel Scorebug System**; on-screen element is a *scorebug*.
- Watermark handle: `@THEPADELGUY` (empty string = hidden).
- Binding visual direction from the brief: console/master are matte dark (sleeve `#0E0C0A`, ink `#EFE9DA`), neutral white/ink accent (magenta removed), hairline, tabular numerals, 2px radius. The scorebug is light: bar `#FFFFFF`, text `#0B0B0B`, black number cells with white numerals, separator `#E8E8E8`, pink serve dot, optional thin outer shadow (`0 4px 14px rgba(0,0,0,.20)`). The lower third is the one metal insert: a glossy 1500×300 frame with two white wings, Team A/Team B centered names, and the global brand logo on a white plate; black kicker tab. No gradients or glass on the console/scorebug; the lower-third metal is the deliberate exception. Motion is a short fade for the scorebug and a center-out reveal + shine + staggered names/logo for the lower third. The full world is owned by new-work/DESIGN.md.

## Evidence on Hand

- Specification document: `scoreboardpadel.md` (concept, contracts, failure matrix).
- No logo asset yet; brand logo is a runtime upload. No tournament name/logo design is defined (out of scope for the reference).

## Product Principles

1. The server is the sole source of score truth; clients never compute.
2. One tap = one reversible change; undo is always one press away.
3. Score must never be lost to a crash or restart.
4. Every explicit action is allowed, even a correction the game logic would not reach.
5. Zero dependencies, offline, copy-the-folder installation.
