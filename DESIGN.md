---
name: Padel Scorebug System
description: A broadcast gallery control plane with a light, transparent on-air scorebug.
colors:
  sleeve: "#0E0C0A"
  panel: "#15120E"
  panel-raised: "#1C1813"
  ink: "#EFE9DA"
  ink-dim: "#B9B1A2"
  mute: "#8A8274"
  line: "rgba(239, 233, 218, 0.14)"
  line-soft: "rgba(239, 233, 218, 0.07)"
  serve-pink: "#FF2E93"
  signal-red: "#FF6B5E"
  bug-white: "#FFFFFF"
  bug-black: "#0B0B0B"
  bug-line: "#E8E8E8"
  qa-test-ground: "#24524C" # ?bg=1 review backdrop only; never shipped
  metal-hi: "#F8F9FB"
  metal: "#C9CED4"
  metal-mid: "#8A9097"
  metal-shadow: "#5D646C"
  shell: "#0B0C0D"
typography:
  display:
    fontFamily: "Barlow, -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif"
    fontSize: "28px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Barlow, -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Spline Sans Mono, ui-monospace, 'SF Mono', Menlo, Consolas, monospace"
    fontSize: "10px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.12em"
    fontFeature: "tnum"
  score:
    fontFamily: "Spline Sans Mono, ui-monospace, 'SF Mono', Menlo, Consolas, monospace"
    fontSize: "32px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  scorebugName:
    fontFamily: "Barlow, -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.015em"
  scorebugNumber:
    fontFamily: "Spline Sans Mono, ui-monospace, 'SF Mono', Menlo, Consolas, monospace"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  lowerThirdKicker:
    fontFamily: "Barlow, -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "0.03em"
  lowerThirdTitle:
    fontFamily: "Barlow, -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif"
    fontSize: "48px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
  lowerThirdSubtitle:
    fontFamily: "Barlow, -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif"
    fontSize: "48px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
rounded:
  none: "0"
  sm: "2px"
  plate: "6px"
  pill: "50%"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  "2xl": "40px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.bug-black}"
    rounded: "{rounded.sm}"
    padding: "10px 14px"
    typography: "{typography.label}"
  button-primary-hover:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.bug-black}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "10px 14px"
    typography: "{typography.label}"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.signal-red}"
    rounded: "{rounded.sm}"
    padding: "10px 14px"
    typography: "{typography.label}"
  live-badge:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.bug-black}"
    rounded: "{rounded.sm}"
    padding: "4px 7px"
    typography: "{typography.label}"
  score-cell:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.bug-black}"
    rounded: "{rounded.sm}"
    height: "30px"
    typography: "{typography.score}"
  keypad-key:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "62px"
    typography: "{typography.score}"
  bug-number-cell:
    backgroundColor: "{colors.bug-black}"
    textColor: "{colors.bug-white}"
    rounded: "{rounded.none}"
    height: "48px"
    typography: "{typography.scorebugNumber}"
  lower-third:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.bug-white}"
    rounded: "{rounded.sm}"
    height: "300px"
    width: "1500px"
    typography: "{typography.lowerThirdTitle}"
---

# Design System: Padel Scorebug System

## Overview

**Creative North Star: "The Broadcast Gallery"**

The system is a gallery of live courts under the eye of one control room, and the artifact on air is the scorebug itself. The console is built like broadcast hardware: matte sleeve, hairline seams, tabular mono readouts, and a two-pixel radius that never tries to be soft. Nothing glows, nothing floats, nothing is glass. The on-air scorebug is deliberately paper-white against the video because that is its job. The lower third is the one metal insert in the system: a glossy, centered matchup frame that exists only for show openings and never appears on the console.

The score language is literally shared across surfaces. A lane's game and point readout is the white scorebug cell in miniature; the console's giant point block is the same cell enlarged. This makes the operator's screen and the broadcast frame agree without a legend. Density is high on the master, lower on the operator console where targets get large, and the overlay is reduced to two names and four numerals.

Motion is small and functional for the console; the lower third gets one authored moment: a center-out clip reveal, a specular sweep, and staggered names/logo. The scorebug keeps a plain fade; a toast arrives and leaves. The world is pinned by the brief, not by taste: matte dark console, light scorebug, one metal lower-third insert, no gradients or glass on the console/scorebug, pink reserved for the serve indicator. When in doubt, the system chooses the quieter hardware gesture and lets the score carry the surface.

**Key Characteristics:**
- Matte dark control surfaces with hairline seams and a two-pixel radius.
- Paper-on-ink score cells that repeat from the master lane to the operator console to the on-air bug.
- Barlow for names and voice; Spline Sans Mono for every number, label, and status.
- Pink used once, only for the serve indicator; red only for errors and destructive actions.
- The scorebug is the light object; the lower third is the system's only metal insert, with the global brand logo on a plate and two centered team-name wings.

## Colors

A restrained neutral system with a single functional pink and a single destructive red. The palette is built from a warm near-black sleeve and a warm bone ink, with the scorebug in pure white and pure black. The lower third adds one controlled metal insert (silver/black/white); the global brand logo brings its own colors, while pink and signal red keep their existing roles.

### Primary
- **Bone Ink (#EFE9DA)**: The text color, the fill of every score cell and primary button, and the LIVE badge. It is also the "paper" of the score language; the code keeps `--ink` and `--paper` as the same value.

### Secondary
- **Serve Pink (#FF2E93)**: The serve dot on the scorebug, the serve pill in the controller, and the serve state only. It never marks a team, a phase, or a decorative accent.

### Neutral
- **Sleeve (#0E0C0A)**: The page ground of master and controller; the scorebug's number-cell black is a separate token (#0B0B0B).
- **Panel (#15120E)**: Lane, card, dialog, and field surfaces one step above the sleeve.
- **Panel Raised (#1C1813)**: Reserved for a second neutral layer; used sparingly.
- **Ink Dim (#B9B1A2)**: Secondary names and values on dark.
- **Mute (#8A8274)**: Micro labels, empty values, inactive tools.
- **Hairline (rgba(239, 233, 218, 0.14))**: Borders, seams, input strokes.
- **Hairline Soft (rgba(239, 233, 218, 0.07))**: Row dividers and the quietest separations.
- **Bug White (#FFFFFF)**: The on-air bar, logo plate, and name cells.
- **Bug Black (#0B0B0B)**: The bug's number cells and fallback logo plate.
- **Bug Line (#E8E8E8)**: The hairline separators inside the scorebug.

### Metal Insert (lower third only)
- **Metal Hi (#F8F9FB)**, **Metal (#C9CED4)**, **Metal Mid (#8A9097)**, **Metal Shadow (#5D646C)**: The silver bevel, highlights, and shaded edges of the lower-third frame.
- **Shell (#0B0C0D)**: The black outer shell and inner field of the lower third.

### Destructive
- **Signal Red (#FF6B5E)**: Offline state, persist failure, destructive buttons, and error toasts. Never decorative.

### Named Rules
**The Serve-Only Pink Rule.** Pink appears only where the serve is indicated. It may move and toggle, but it never becomes a status accent, a highlight, or a second brand color.

**The Paper-on-Ink Rule.** Scores are bone paper with bug-black numerals on dark surfaces, and bug-black cells with white numerals on the light bug. The contrast direction flips with the surface, never the metaphor.

## Typography

**Display Font:** Barlow (with system sans fallback)
**Body Font:** Barlow (with system sans fallback)
**Label/Mono Font:** Spline Sans Mono (with system mono fallback)

**Character:** Barlow has the slightly compressed, sign-painted confidence of sport without costume; Spline Sans Mono supplies a mechanical, scoreboard cadence for every number and micro-label. The pairing reads as a broadcast instrument, not a SaaS dashboard.

### Hierarchy
- **Display** (800, 24px scorebug names / 48px auto-fit lower-third names / clamp 22–30px controller names, line-height 1): Team names, the wordmark, and large headings. Names shrink to fit rather than truncate.
- **Headline** (700, 15–17px, line-height 1.2): Section labels and dialog headings.
- **Title** (600–700, 13–15px): Lane labels, list values, and card titles.
- **Body** (400–500, 15px, line-height 1.45): Inputs, prose, hints, and dialog copy.
- **Label** (600, 9–11px, tracking 0.10–0.18em, uppercase): Buttons, tools, badges, table headers, and status.
- **Lower Third Kicker** (800, 18px, tracking 0.03em, uppercase): The optional round/venue tab above the metal bar; Barlow 800 matches the names.
- **Score** (700, 26px scorebug / clamp 58–96px controller point block, tabular): Every score, game, set, and tie-break number.

### Named Rules
**The Tabular Data Rule.** Every score, game, set, tie-break point, IP, port, uptime, version, and slug is set in Spline Sans Mono with tabular numerals. Team names and prose use Barlow. The line between the two is the line between human language and machine data.

**The No-Ellipsis Rule.** The on-air scorebug never truncates a team name with an ellipsis; the name shrinks until it fits. Ellipsis is only permitted in the operator's master lane, where the full name is available on hover.

**The Content-Width Rule.** The scorebug bar is only as wide as its longest name plus fixed chrome. Never use a flexible column that invents a gap; the score columns stay aligned across rows while the bar itself follows the content. The lower third is the deliberate exception: a fixed 1500px broadcast frame with autoshrinking names inside its wings.

**The Metal Lower Third Rule.** Metal, gradients, bevels, and the brand logo plate exist only inside the lower third. The console and the scorebug remain flat, matte, and paper-on-ink; never carry the metal material onto them.

## Layout

Master is a single 1280px column with a 68px sticky instrument bar, then a section head and a stack of full-width court lanes. A lane is a two-part instrument: a header rail (court number, LIVE/HIDDEN, vMix, set score, phase, tools) and two team rows. Each team row pairs a name, a paper game cell and point cell, then an inline keypad and Game/Set. The 1fr name column deliberately leaves the scored control cluster aligned on the right of every lane, so scores compare down the page.

Controller is a 1180px column: a sticky court bar, a phase/overlay/LT meta row, a two-up grid of team cards, a full-width Undo, and a seven-item control grid. Below 900px the cards stack; below 620px the topbar shed its long title.

Overlay is a fixed broadcast object, not a responsive page: the bug sits at 48,48 on a 1920×1080 transparent field, 96px tall, 320–980px wide. The logo plate is 96×96; the name column is measured to the longest name. In the standard layout the game column is 60px and the point column 84px. The optional `sets2` / `sets3` layouts swap the game column for two or three 46px set columns (Set 1/2 or Set 1/2/3, 22px numerals, future sets shown as a dim `–`) and keep the 84px point column. The handle sits 8px under the bar.

The lower third is a second fixed object centered at the bottom: 1500×300px, bottom 64px. It is a metal frame with a black shell, silver bevel, two white name wings (Team A left, Team B right, names centered and auto-fit), the global brand logo on a white plate in the center, and a black kicker tab above. It is independent of the scorebug's visibility. It is either the same page as the scorebug (`/<slug>`, default) or its own source (`/<slug>/lowerthird`); `?lt=0` suppresses it on the scorebug page.

Breakpoints: 900px (master tools/lanes, controller stack), 760px (lane keypad wraps), 620px (controller title), 520px (master short status). Spacing runs 4/8/12/16/24/40, with more space above a section heading than below it.

## Elevation & Depth

The console is flat by default. Lanes, cards, inputs, and controls use tonal layering (sleeve → panel) and hairline borders, not drop shadows. Depth is carried by the contrast between bone surfaces and the near-black ground, and by the black score cells on the light bug.

Shadows are reserved for objects that leave the plane: dialogs, toasts, the on-air scorebug, and the metal lower third. The scorebug uses `0 4px 14px rgba(0,0,0,.20)`; the heavier metal frame uses a soft `0 16px 28px rgba(0,0,0,.5)`. `?shadow=0` removes the on-air shadows.

### Shadow Vocabulary
- **Bug Cast** (`0 4px 14px rgba(0, 0, 0, 0.20)`): The on-air scorebug over live video; optional.
- **Metal Cast** (`0 16px 28px rgba(0, 0, 0, 0.5)`): The metal lower third; optional.
- **Dialog Cast** (`0 30px 70px rgba(0, 0, 0, 0.62)`): Modal sheets above the console.
- **Toast Cast** (`0 12px 30px rgba(0, 0, 0, 0.45)`): The confirmation toast.

### Named Rules
**The Flat Console Rule.** No lane, card, input, or button carries a resting drop shadow. If a console element looks lifted, it is wrong; use tone or a hairline instead. This rule governs the console and scorebug, not the lower third's metal frame.

## Shapes

The console and scorebug use a two-pixel radius on buttons, cells, cards, dialogs, badges, and the bar. The radius is a deburr, not a softness: it should read as machined, not friendly. Borders are one hairline; dots (serve, set-won, live) are perfect circles. The lower-third metal frame is the deliberate exception: an angled outer shell, silver bevel, glossy white wings, and a 6px-radius logo plate, with its own silhouette and shadow. There are no pills except circular status dots and no large corner rounding on the console.

## Components

### Buttons
- **Shape:** two-pixel radius, one hairline border.
- **Primary:** Bone Ink background, Bug Black label, 10–14px padding, uppercase mono label.
- **Hover / Focus:** hover raises the surface to white or adds a faint ink wash; focus is a 2px bone outline with a 2px offset. Active states nudge down 1px.
- **Secondary / Ghost:** transparent field, hairline border, ink label; hover adds `rgba(239,233,218,.05)` and a stronger border.
- **Danger:** transparent field, signal-red label; hover adds a red-tinted wash. Used for delete, stop, and reset only.

### Chips
- **Style:** hairline outline, transparent field, mono 10px lowercase-safe label, two-pixel radius.
- **State:** hover brightens the label and border; a pairing chip fills both name inputs in one tap.

### Cards / Containers
- **Corner Style:** two-pixel radius.
- **Background:** Panel (#15120E) on the Sleeve; the controller team card is Panel with a hairline border.
- **Shadow Strategy:** flat; see the Flat Console Rule.
- **Border:** one hairline; the serving card earns a pink-tinted border because it is a serve state, not decoration.
- **Internal Padding:** 15–22px.

### Inputs / Fields
- **Style:** Sleeve background, hairline stroke, two-pixel radius, 12–13px vertical padding.
- **Focus:** the stroke switches to Bone Ink; no glow.
- **Error / Disabled:** errors surface as a signal-red toast and a red persist strip, never a red field. Disabled controls drop to mute.

### Navigation
- **Style:** a sticky 68px instrument bar in Bone on Sleeve. The wordmark is Barlow 800 with a mono kicker; the status pill uses a circular dot plus a mono label. The back control in the controller is a hairline ghost button. Mobile hides the kicker and long status text, keeping a short ON/OFF cue.

### Signature: The Scorebug Bar
The on-air object: a white 96px bar at 48,48, a 96×96 logo plate (uploaded image contained inside 12px padding, or a Bug Black fallback block with PS initials), two full team names with a pink serve dot, and two black numeric columns (game 60px, point 84px). The bar width is measured to the longest name (320–980px); names auto-shrink; numbers are 26px white tabular mono. The `sets2` / `sets3` variants replace the single game column with Set 1/Set 2 (and Set 3) cells (46px each, 22px numerals) plus the point column; the current set shows live games, completed sets show their final games, and future sets show a dim `–`. Hairlines are Bug Line. The optional handle is 15px white with a thin shadow. Set-won dots are off by default.

### Signature: The Court Lane
The master's instrument row: court number, LIVE/HIDDEN paper badge, vMix marker, set score, LT marker, phase, tools, then two team rows with paper game/point cells and inline point keys. It is not a card; it is a strip of hardware.

### Signature: The Metal Lower Third
The system's only glossy object: a 1500×300px centered frame with a black shell, silver bevel, white glossy wings, and the global brand logo on a white plate in the center (fallback PS). Team A sits left, Team B right, each a 48px Barlow 800 name, centered and auto-fit; there are no TIM A/TIM B labels. The kicker is a black tab above the bar, Barlow 800 18px, white, uppercase. The bar is a fixed full-width frame; its content is the match's team names, with optional per-wing overrides. It enters with a center-out clip reveal, a specular shine sweep, and staggered name/logo reveals; it exits by closing back to the center. Reduced motion shows/hides it instantly.

## Do's and Don'ts

### Do:
- **Do** keep the scorebug white-on-black and the console paper-on-ink; the two must remain the same score language at different scales.
- **Do** set every score and data value in Spline Sans Mono with tabular numerals.
- **Do** use Barlow for names, headings, and prose.
- **Do** reserve Serve Pink for the serve indicator and Signal Red for errors and destruction.
- **Do** use a two-pixel radius and one hairline border everywhere.
- **Do** keep the console flat and let tone carry depth.
- **Do** keep the scorebug at 48,48, 96px tall, 320–980px wide, with names that shrink rather than truncate and a width measured to the longest name.
- **Do** keep the lower third as the one metal insert: 1500×300px centered, Team A left / Team B right with names centered and auto-fit, the global brand logo in the center plate, and a black kicker tab.
- **Do** keep lower-third visibility and content out of score undo; they are presentation state.

### Don't:
- **Don't** add gradients, glass, blur, or glow to console surfaces.
- **Don't** use green, pink, or any hue as a general status accent; LIVE and MATCH OVER are ink/paper, not colored.
- **Don't** put a resting drop shadow on a lane, card, input, or button.
- **Don't** use a display or decorative face for micro labels; labels are mono uppercase.
- **Don't** truncate on-air names or lower-third text with an ellipsis.
- **Don't** show a lower third with no team names and no overrides; the bar needs content.
- **Don't** put a generic padel emblem in the center; the plate carries the global brand logo. Don't carry the metal material onto the console/scorebug.
- **Don't** replace the authored racket or undo SVGs with emoji or a glyph font.
- **Don't** round beyond two pixels or turn status dots into pills.
