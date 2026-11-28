---
name: Sabit
description: The PSX trading-hall board where tips settle, glazed in accessible Liquid Glass.
colors:
  board-amber: "#ffb547"
  amber-signal: "#ffc56b"
  amber-ink: "#1b1204"
  board-amber-day: "#f5a623"
  amber-signal-day: "#8a5200"
  focus-day: "#9a5c00"
  night-ground: "#050d0a"
  night-surface: "#0f1d17"
  night-ink: "#e8f1ec"
  night-muted: "#9fb5a9"
  night-line: "rgb(214 245 228 / 10%)"
  night-glass: "rgb(17 33 26 / 56%)"
  night-glass-strong: "rgb(13 27 21 / 86%)"
  night-control: "rgb(220 255 236 / 6%)"
  night-control-hover: "rgb(220 255 236 / 11%)"
  night-control-strong: "rgb(220 255 236 / 16%)"
  sage-ground: "#e6ede7"
  sage-surface: "#f7faf7"
  sage-ink: "#0b1a13"
  sage-muted: "#4a5d52"
  sage-line: "rgb(11 40 26 / 11%)"
  sage-glass: "rgb(255 255 255 / 56%)"
  sage-glass-strong: "rgb(250 252 250 / 88%)"
  sage-control: "rgb(12 40 26 / 5%)"
  sage-control-hover: "rgb(12 40 26 / 9%)"
  sage-control-strong: "rgb(12 40 26 / 13%)"
  verdict-green: "#4ade8f"
  verdict-green-day: "#11713f"
  verdict-red: "#ff8a80"
  verdict-red-day: "#b4231a"
  info-blue: "#8cc8ff"
  info-blue-day: "#1d5fa8"
  green-wash: "rgb(74 222 143 / 12%)"
  red-wash: "rgb(255 138 128 / 12%)"
  amber-wash: "rgb(255 197 107 / 12%)"
  blue-wash: "rgb(140 200 255 / 12%)"
  green-wash-day: "rgb(17 113 63 / 10%)"
  red-wash-day: "rgb(180 35 26 / 9%)"
  amber-wash-day: "rgb(245 166 35 / 18%)"
  blue-wash-day: "rgb(29 95 168 / 10%)"
typography:
  display:
    fontFamily: "'Inter Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "clamp(44px, 5.6vw, 72px)"
    fontWeight: 750
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "'Inter Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "clamp(34px, 4.6vw, 48px)"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-0.035em"
  title:
    fontFamily: "'Inter Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-0.03em"
  subheading:
    fontFamily: "'Inter Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "21px"
    fontWeight: 650
    lineHeight: 1.12
    letterSpacing: "-0.02em"
  numeral:
    fontFamily: "'Inter Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "30px"
    fontWeight: 750
    lineHeight: 1.1
    letterSpacing: "-0.03em"
    fontFeature: "'tnum' 1, 'zero' 1, 'cv11' 1"
  lead:
    fontFamily: "'Inter Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "19px"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "'Inter Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "'cv11' 1"
  label:
    fontFamily: "'Inter Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0.005em"
  mono:
    fontFamily: "'SF Mono', 'SFMono-Regular', ui-monospace, Menlo, Consolas, monospace"
    fontSize: "0.86em"
    fontWeight: 400
rounded:
  xs: "9px"
  sm: "10px"
  control: "12px"
  tile: "14px"
  panel: "16px"
  menu: "18px"
  nav: "22px"
  sheet: "24px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  gutter: "24px"
  gutter-phone: "16px"
  panel: "28px"
  section: "40px"
  page-end: "96px"
components:
  button-primary:
    backgroundColor: "{colors.board-amber}"
    textColor: "{colors.amber-ink}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.amber-signal}"
    textColor: "{colors.amber-ink}"
  button-primary-day:
    backgroundColor: "{colors.board-amber-day}"
    textColor: "{colors.amber-ink}"
  button-primary-day-hover:
    backgroundColor: "{colors.board-amber}"
    textColor: "{colors.amber-ink}"
  button-primary-disabled:
    backgroundColor: "{colors.night-control-strong}"
    textColor: "{colors.night-muted}"
  button-outline:
    backgroundColor: "{colors.night-control}"
    textColor: "{colors.night-ink}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-outline-hover:
    backgroundColor: "{colors.night-control-hover}"
  button-compact:
    rounded: "{rounded.pill}"
    padding: "0 14px"
    height: "36px"
  field:
    backgroundColor: "{colors.night-control}"
    textColor: "{colors.night-ink}"
    rounded: "{rounded.control}"
    padding: "11px 14px"
    height: "46px"
  field-search:
    backgroundColor: "{colors.night-control}"
    textColor: "{colors.night-ink}"
    rounded: "{rounded.pill}"
    padding: "11px 14px 11px 42px"
    height: "46px"
  segmented:
    backgroundColor: "{colors.night-control}"
    textColor: "{colors.night-muted}"
    rounded: "{rounded.pill}"
    padding: "4px"
  segmented-selected:
    backgroundColor: "{colors.night-control-strong}"
    textColor: "{colors.night-ink}"
    rounded: "{rounded.pill}"
  nav-bar:
    backgroundColor: "{colors.night-glass}"
    rounded: "{rounded.nav}"
    padding: "8px 8px 8px 18px"
    height: "60px"
  nav-link:
    textColor: "{colors.night-muted}"
    rounded: "{rounded.pill}"
    padding: "0 14px"
    height: "38px"
  nav-link-active:
    backgroundColor: "{colors.night-control-strong}"
    textColor: "{colors.night-ink}"
  panel:
    backgroundColor: "{colors.night-glass}"
    textColor: "{colors.night-ink}"
    rounded: "{rounded.panel}"
    padding: "28px"
  sheet:
    backgroundColor: "{colors.night-glass-strong}"
    textColor: "{colors.night-ink}"
    rounded: "{rounded.sheet}"
    padding: "26px"
    width: "460px"
  status-sealed:
    backgroundColor: "{colors.amber-wash}"
    textColor: "{colors.amber-signal}"
    rounded: "{rounded.pill}"
    padding: "0 11px"
    height: "28px"
  status-correct:
    backgroundColor: "{colors.green-wash}"
    textColor: "{colors.verdict-green}"
    rounded: "{rounded.pill}"
    padding: "0 11px"
    height: "28px"
  status-wrong:
    backgroundColor: "{colors.red-wash}"
    textColor: "{colors.verdict-red}"
    rounded: "{rounded.pill}"
    padding: "0 11px"
    height: "28px"
  ai-badge:
    backgroundColor: "{colors.blue-wash}"
    textColor: "{colors.info-blue}"
    rounded: "{rounded.pill}"
    padding: "0 9px"
    height: "22px"
  network-badge:
    backgroundColor: "{colors.night-control}"
    textColor: "{colors.night-muted}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "30px"
  rank-badge:
    backgroundColor: "{colors.night-control}"
    textColor: "{colors.night-muted}"
    rounded: "{rounded.xs}"
    size: "30px"
  rank-first:
    backgroundColor: "{colors.board-amber}"
    textColor: "{colors.amber-ink}"
    rounded: "{rounded.xs}"
    size: "30px"
  board-tape:
    backgroundColor: "{colors.night-control}"
    textColor: "{colors.night-muted}"
    rounded: "{rounded.control}"
    height: "40px"
---

# Design System: Sabit

## Overview

**Creative North Star: "The Settlement Board"**

Sabit is the board in a PSX trading hall where tips settle. The home page is the board itself, not a landing page about it. Ranked tipsters read like a live market board, a slow tape of the same public rows runs under the header, and every number that ranks or counts sits in tabular figures and rolls into value. The hall is a deep ink-green night (pale sage by day) lit by a soft, static board glow, and every floating surface is the hall's glazing: Liquid Glass with a bright top rim, a hairline inner edge, a soft drop shadow and a blurred, saturated view of the glow behind it.

One lamp burns in the hall: board amber. It fills the primary action, the first-place rank, progress bars and the keyboard focus ring. Everything else is ink on glass. Green and red appear only when something has been decided (a verdict, a realised price move, a verified or mismatched proof, a success or an error), and amber in its quieter wash form marks things that are still pending: sealed calls, countdowns, notices and demo data. Motion is physical and quiet: near-critically damped springs, a single shared highlight that slides between selections, numerals that roll like a mechanical board, and specular light that follows a fine pointer across the glass.

This world replaces the earlier white Apple-glass canvas and refuses the white fintech landing with feature cards. Night is the default appearance; day (sage) has full parity and uses the same glass grammar. Every glass surface has a solid fallback, and every motion has a reduced-motion alternative.

**Key Characteristics:**
- Deep ink-green ground (pale sage in day mode) with a fixed radial board glow behind translucent glass.
- One action colour, board amber, always a solid fill with dark amber ink on top.
- Green and red mean verdicts only. A predicted direction is ink with an arrow.
- Tabular, slashed-zero numerals that roll into value wherever numbers rank or count.
- Pill-shaped controls with one travelling glass highlight per selection group.
- Pointer-tracked specular light on fine pointers only; solid materials when transparency or motion is unwelcome.
- Demo, mock and illustrative data are labelled where they appear.

## Colors

A near-black green night lit by one amber lamp, with verdict green and red held back for outcomes.

### Primary
- **Board Amber** (#ffb547): the one action colour. Fills primary buttons, the first-place rank badge, the brand mark, wizard and phase progress bars, range-slider thumbs, the skip link and text selection. Always paired with **Amber Ink** (#1b1204) for text on top. In day mode the fill is **Day Amber** (#f5a623) and hover lifts to Board Amber.
- **Amber Signal** (#ffc56b): the night hover state of a primary fill, and the text colour for amber state (sealed chips, countdowns, notice icons, how-it-works step icons). It is also the night focus ring. In day mode amber text and state use **Day Amber Signal** (#8a5200) and focus uses **Day Focus Amber** (#9a5c00), both dark enough to read on sage.

### Secondary
- **Verdict Green** (#4ade8f; day #11713f): Correct status, wins, positive trust badges, a realised upward price move, a verified proof, a completed simulation, success confirmations and copy-success feedback. Paired with **Green Wash** for chip backgrounds.
- **Verdict Red** (#ff8a80; day #b4231a): Wrong and Expired status, losses, the "Hides losses" badge, a realised downward move, a proof mismatch, errors, invalid fields and the disconnect action. Paired with **Red Wash**.

### Tertiary
- **Ticker Blue** (#8cc8ff; day #1d5fa8): informational and neutral data only. It marks AI tipster badges and is the default line of a price chart before an outcome colours it. It is never an action colour.

### Neutral
- **Hall Night** (#050d0a): night canvas, also the browser theme colour. Under the fixed board glow (two green radial glows at 24% and one amber glow at 8%).
- **Night Glass Solid** (#0f1d17): the opaque surface every glass panel falls back to, and the colour of select options.
- **Night Ink** (#e8f1ec): primary text and the ink of a predicted direction.
- **Night Muted** (#9fb5a9): secondary text, labels, table headers, inactive nav and segment text.
- **Night Line** (rgb(214 245 228 / 10%)): hairline dividers in tables, stat grids, proof metadata and the tape.
- **Night Glass** (56% alpha) and **Night Glass Strong** (86% alpha): resting glass panels, and the denser glass for a scrolled nav, sheets, dialogs, menus, tooltips and the phone tab bar.
- **Control washes** (6%, 11%, 16% of pale green): the rest, hover and selected fills for controls, wells, rank badges and the travelling highlight.
- **Sage Ground** (#e6ede7), **Sage Surface** (#f7faf7), **Sage Ink** (#0b1a13), **Sage Muted** (#4a5d52), **Sage Line**, **Sage Glass** and **Sage Controls**: the day-mode equivalents of each night neutral, used one for one.

Tipster avatars use five muted, non-state gradients (slate blue, sea teal, sandstone, dusk violet, steel grey), chosen from the address. They never use green, red or amber. AI avatars are a neutral glass tile with a bot glyph.

### Named Rules
**The One Lamp Rule.** Board amber is the hall's only lamp. It fills the primary action, first rank, progress and focus, and nothing else. It never tints a large surface, a card background or a decorative illustration.

**The Verdicts Only Rule.** Green and red report what has happened: a verdict, a realised move, a verified proof, a success or an error. A predicted direction is ink with an up or down arrow, trust meters are ink at 70%, and identity colours (avatars) avoid state hues entirely.

**The Fill-or-Wash Rule.** Amber as action is a solid fill with Amber Ink on top. Amber as state is Amber Signal text on a 12% wash (18% by day). A solid amber chip never means "pending".

## Typography

**Display Font:** Inter Variable (self-hosted via Fontsource, with -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif)
**Body Font:** Inter Variable, same stack
**Label/Mono Font:** SF Mono stack (SFMono-Regular, ui-monospace, Menlo, Consolas) for hashes, addresses and secrets only

**Character:** One neutral grotesque, set heavy and tight for headings and figures, plain for reading. Character variant `cv11` is on throughout. The board voice comes from the numerals, not from a second face.

### Hierarchy
- **Display** (750, clamp(44px, 5.6vw, 72px), 0.98): the home headline only. Its second line drops to muted ink ("A track record. / Not just a tip.").
- **Headline** (700, clamp(34px, 4.6vw, 48px), 1.12): inner page titles.
- **Title** (700, 26px, 1.12; 23px on phones): section headings, proof and receipt headings.
- **Subheading** (650, 21px): panel headings such as the trust score and sheet titles.
- **Numeral** (750, 30px, 1.1; 24px on phones): stat values and profile stats. The sealed-call ticker runs larger (750, 40px, 1.0).
- **Lead** (400, 19px, 1.5; 17px on phones): the hero description and page intros (17px), held to 34 to 60ch.
- **Body** (400, 16px, 1.5): running text. Table cells are 15px, field text 15.5px, hints 14px.
- **Label** (600, 13px, +0.005em): field labels, stat labels and table headers (12.5px). Badges run 11.5 to 13px at 600 to 650. Labels are sentence case and are never uppercased or widely tracked.

### Named Rules
**The Board Numerals Rule.** Any number that ranks, counts or scores uses tabular figures with a slashed zero ('tnum', 'zero'). Accuracy, trust, totals and prices roll digit by digit into value. Screen readers get the plain value, and reduced motion shows it static.

**The Tighten-As-It-Grows Rule.** Headings tighten as they grow: -0.02em at 21px, -0.03em at 26 to 30px, -0.035em at 32 to 48px and -0.04em at display size. Body text is never tracked. Headings use balanced wrapping and paragraphs use pretty wrapping.

## Layout

Content sits in a centred column: wide 1240px, narrow 900px and form 760px, each inset by a 24px gutter that drops to 16px at 760px and below. The header is a sticky glass bar floating 12px from the top and sides (8px on phones) and capped at 1264px. Its three-column grid puts the brand left, the nav pill centred and the network badge and wallet right. At 760px and below the nav pill leaves the header and becomes a fixed glass tab bar 10px above the bottom safe area, and the shell reserves 84px plus the safe-area inset below the content.

The home page stacks: the board tape (40px, 36px on phones) under the header, then a two-column hero (1.05fr copy, 1fr sealed-call board, 56px gap) that collapses to one column at 1050px. Below that come the leaderboard with its totals line, filters and table, then a four-step how-it-works rail (two columns at 1050px, one at 600px). At 600px and below, the leaderboard table becomes stacked grid rows with inline mobile labels: rank and tipster on top, then calls, wins and losses, then streak and trust. Call cards are a three-column grid (icon, details, actions). At 600px the actions wrap under the details.

Spacing is a fine-grained rhythm rather than a strict 8pt grid. Control groups gap 8 to 10px, panel interiors 14 to 18px, panels pad 28px (20px on phones), cards pad 20 to 22px, sheets 26px, and inner pages run 40px above and 96px below (28px and 56px on phones). Sections are separated by 40 to 72px.

## Elevation & Depth

Depth is glass over a lit ground, not stacked opaque cards. The canvas carries a fixed, non-moving radial glow. Floating surfaces are translucent (56% at rest, 86% to 88% when dense) with backdrop blur and saturation. Blur is 22px for panels, 24px for the nav, 26px for the sealed-call board, 28px for menus and the tab bar, and 32px for sheets and dialogs, all with 160 to 170% saturation. Each surface builds its edge from three layers: a 1px inset top rim highlight, a 1px inset hairline edge, and a soft, long, negatively spread drop shadow. Controls inside glass are flat washes with no shadow. Only the primary button, rank one and the brand mark carry a coloured amber under-glow.

### Shadow Vocabulary
- **Glass rim** (`box-shadow: inset 0 1px 0 var(--glass-rim), inset 0 0 0 1px var(--glass-edge)`): the edge of every glass surface, selected highlight and outline button. This system draws edges with inset shadows, not borders.
- **Elevation** (`--elev`, night `0 20px 44px -22px rgb(0 0 0 / 80%), 0 2px 8px -3px rgb(0 0 0 / 45%)`): resting panels, cards and the nav bar. Day mode tints the same shape with green-black at 30% and 12%.
- **High elevation** (`--elev-high`, night `0 30px 70px -24px rgb(0 0 0 / 85%), 0 4px 14px -4px rgb(0 0 0 / 50%)`): the sealed-call board, sheets, dialogs, the account menu and the phone tab bar.
- **Amber under-glow** (`0 10px 24px -12px rgb(255 170 40 / 70%)`, 14px/30px/80% on hover): the primary button only, with an inset 45% white top highlight and an inset 12% black bottom line.

### Named Rules
**The Glazing Rule.** Glass is translucent fill, backdrop blur, rim highlight, hairline edge and soft shadow, always together. A panel with only some of these is not glass.

**The Solid Fallback Rule.** Every glass surface becomes Night or Sage Glass Solid with no backdrop filter under reduced transparency, increased contrast, or a browser without backdrop-filter. Specular light and reflections are removed in the same cases. Increased contrast also raises lines and edges to the muted ink colour, and forced colours draws real borders on buttons, fields, chips and selection highlights.

**The Fine-Pointer Light Rule.** Specular light follows the pointer only for a fine mouse pointer that can hover, and never under reduced motion, reduced transparency, increased contrast or forced colours. One delegated listener writes CSS variables, so React state never updates per pointer frame.

## Shapes

The form language is soft and continuous, with no sharp corners anywhere. Anything you press is a full pill (999px): buttons, nav links, segmented controls, ticker choices, the search field, badges, chips and countdowns. Text fields, wells, notices and the direction toggle use a 12px control radius. Glass panels and call cards are 16px. The floating nav bar is 22px (20px on phones), and the largest floating surfaces (the sealed-call board, sheets, dialogs and the phone tab bar) are 24px. Icon tiles and avatars are rounded squares of 13 to 15px (22px for the large profile avatar). Small square chips (rank badges, trust values) are 9px, and icon buttons, tooltips and hash badges are 10px. Edges are inset-shadow hairlines, and dividers are 1px Night Line rules. Status dots are 7px circles with a 3px wash halo.

## Components

### Buttons
Tactile and immediate: they compress on press and never wait for a spring.
- **Shape:** full pill (999px), 44px tall, 20px side padding, 15px at weight 600, 8px icon gap. Hero buttons are 48px tall with 22px padding.
- **Primary:** Board Amber fill with Amber Ink text, an inset top highlight and the amber under-glow. It is the only filled button on a screen region.
- **Hover / Focus:** the fill lifts to Amber Signal and the glow deepens (0.25s ease-out). Focus is the global 2px amber outline at a 3px offset. Press scales to 0.965 in 80ms. Reduced motion removes the press scale.
- **Disabled primary:** drops to a neutral strong control wash with muted text at full opacity, so it never reads as amber.
- **Outline:** a glass control wash with the rim edge and 14px backdrop blur, ink text, and a hover wash at 11%.
- **Compact:** 36px tall, 14px padding, 13.5px text, for secondary tools inside panels.
- **Text button:** amber text, with an underline that fades in on hover. **Icon button:** a 34px square with a 10px radius, transparent until hovered.

### Chips
- **Status chips:** 28px pills with a 14px glyph and 13px text at weight 650. Sealed and Awaiting scoring use Amber Signal on the amber wash. Correct uses green on the green wash. Wrong and Expired use red on the red wash. They pop in with the glide spring.
- **Trust badges:** 22px muted pills. Earned badges are green, "Hides losses" is red, and "New" stays neutral.
- **AI badge:** a 22px Ticker Blue pill on the blue wash. The official variant uses the amber wash with amber text.
- **Network / mode badge:** a 30px muted pill with a 7px dot. The dot is green on a live chain. In demo mode it reads "Demo data" with an amber dot, in the nav, the footer mode pill and the tape label alike.

### Cards / Containers
- **Corner Style:** 16px panels, 24px floating sheets.
- **Background:** Night Glass (Sage Glass by day) with the Glazing Rule, and pointer-lit when marked as a lit panel.
- **Shadow Strategy:** Elevation at rest, High elevation when floating. See Elevation & Depth.
- **Border:** none. The edge is the inset rim and hairline.
- **Internal Padding:** 28px for form, profile and trust panels, 20 to 22px for call cards and simulation panels, 26px for sheets, and 20px on phones.
- **Call card:** an icon tile (46px, 14px radius), then details, then actions. Sealed calls show an amber lock tile. Expired calls show a red timer tile. Revealed calls show an ink arrow tile on the strong control wash, with the ticker, a signed target and a verdict on the right. A just-revealed card sweeps a green light across once (1.4s) and briefly rings green. Under reduced motion it holds the green ring statically.
- **Stat grid:** one glass panel split into three cells by hairlines (stacked on phones), each with a 42px tinted icon tile, a muted label and a rolling numeral.

### Inputs / Fields
- **Style:** a 46px field on the control wash with a hairline inset edge, 12px radius, 11px by 14px padding and 15.5px text. The caret is amber. The search field is a pill with a leading 15px magnifier glyph.
- **Focus:** the wash lifts to hover, plus a 1.5px inset Board Amber ring and a 4px amber wash halo. This replaces the outline on fields only.
- **Error / Disabled:** invalid fields show a 1.5px inset red ring with a red 14px message below. Disabled fields drop to 60% opacity with a not-allowed cursor.
- **Selection inputs:** ticker choices are 36px pills (outlined when off, strong wash with rim when on). The direction toggle is a 12px well holding two 38px halves with an ink arrow and label, and its selection is the neutral strong wash, never green or red. Checkboxes are 20px with amber accent colour. Range sliders have a 4px strong-wash track and a 20px amber thumb that scales to 1.15 while held.

### Navigation
- **Desktop:** a floating glass bar (60px, 22px radius) with the brand (a 32px amber shield tile that tilts on hover), a centred pill of four links (Leaderboard, New Call, My Calls, Simulation; 38px, 14px at weight 550, with a 16px icon), and the network badge and wallet on the right. Inactive links are muted and the active link is ink. The active link sits on a strong-wash glass highlight that slides between links with the glide spring. Once the page scrolls past 8px, the bar's glass thickens to Glass Strong.
- **Phone (760px and below):** the links move into a fixed glass tab bar (24px radius, High elevation, 28px blur) with stacked 20px icons over 11px labels and 54px tall tabs. The network badge hides.
- **Footer:** a quiet 18px-radius control well with the compact brand, the data-mode pill and the Appearance switch (a segmented Light / Dark / System control with the same sliding highlight; night is the default).

### Board Tape (signature)
A 40px rounded strip under the header that runs the public leaderboard rows (name, accuracy or call count, streak with an arrow) as a seamless ticker. Each row takes about 6s, with a 24s minimum loop. A solid glass label on the left reads "Demo data" or "On-chain board" beside a pulsing amber dot. The edges fade through a 40px mask. It pauses on hover and when scrolled out of view. Under reduced motion it stops and becomes horizontally scrollable. It is a decorative duplicate of the table, hidden from assistive technology and removed from the tab order.

### Sealed-Call Board (signature)
The home hero's glass figure (24px radius, High elevation) tells the seal, reveal and score story on an illustrative OGDC session. A lock tile turns from amber to green and swaps glyphs. The ticker and price roll as numerals. The prediction stays blurred until the amber "3:30 PM cutoff" line, then reads in ink with an arrow. A green price path draws behind a moving dot, three phase bars fill in amber, and a Correct chip pops in at the score. It autoplays once (2.6s, starting after 0.35s) when it enters view. After that it is scrubbable by mouse hover over the chart or by a labelled range slider (pointer, touch and keyboard). It tilts at most 1.4 by 1.8 degrees under a fine pointer, and the tilt is disabled on touch, under reduced motion and in forced colours. Its caption always reads "Illustrative example · not live market data".

### Leaderboard Row
Each table row links to a profile and gets a hover wash and an arrow that nudges 3px. It shows a rank badge (Board Amber for first place), an avatar, the name and address, AI and trust badges, and wins and losses in green and red, because these are verdicts. Accuracy is a numeral beside a 64px green track that grows in. The streak shows its run length: a winning run is amber text with a flame glyph, and a losing run is muted. Trust is a numeral in a neutral 9px-radius well. The tape shows the same streak with green or red arrows.

### Sheets, Dialogs and Overlays
Side sheets float 12px in from the right edge (up to 460px wide) and become bottom sheets on phones. Dialogs are centred at up to 460px. Both use Glass Strong with 32px blur over a 62% night overlay (28% by day) with 6px blur. Entry uses the glide spring from 40px out (sheets) or from a 0.96 scale (dialogs), with an 8px blur that clears. Exit is a fast 0.18s ease-out on the same axis. Reduced motion keeps only the fade. Tooltips are dense glass with 13px text that pops in over 0.22s from their trigger's origin.

### Notices and Loading
Notices are 16px-radius blocks on the amber wash with an amber hairline and amber icon. The danger variant uses the red wash with red text. Loading uses 52px control-wash skeleton bars with a slow 1.6s shimmer that stops under reduced motion, beside a muted label.

### Motion Grammar
- **Ease out** (cubic-bezier(0.16, 1, 0.3, 1)) for every arrival and CSS state transition (0.2 to 0.45s). **Ease in-out** (cubic-bezier(0.65, 0, 0.35, 1)) only for looping pulses and shimmer.
- **Glide spring** (stiffness 380, damping 36, mass 0.9) is near-critical, so it never bounces. It drives shared selection highlights, the chart dot, status chips, sheets and pointer-light springs. Selection groups share one `layoutId` highlight, and under reduced motion it jumps instead of travelling.
- **Roll spring** (stiffness 120, damping 20, mass 0.9) is for board numerals only, with each digit staggered 35ms and the stagger capped at 6 digits.
- **Entrances:** list children stagger 45ms and rise 10px out of a 4px blur over 0.5s. Panel swaps rise 14px out of a 6px blur over 0.42s and exit upward in 0.16s. Route changes rise 12px out of an 8px blur over 0.5s, or fade only over 0.2s under reduced motion.
- **Meters:** trust meters, the how-it-works rail and the accuracy track scale in from the left once in view (0.9 to 1.1s, 80ms stagger).

## Do's and Don'ts

### Do:
- **Do** keep light and dark parity: every night token has a sage day partner, the theme resolves before first paint, and the browser theme colour follows the ground.
- **Do** give every glass surface its solid fallback (Glass Solid, no backdrop filter, no specular light) under reduced transparency, increased contrast and missing backdrop-filter support.
- **Do** give every motion a reduced-motion alternative: static numerals, a stopped and scrollable tape, no tilt, no press scale, highlights that jump, fade-only routes and sheets, and a static green ring instead of the reveal sweep.
- **Do** size interactive targets at 44px or more (primary and outline buttons, phone tabs, fields at 46px).
- **Do** keep focus visible: a 2px amber outline at a 3px offset everywhere (Day Focus Amber by day), and an amber inset ring with an amber halo on fields.
- **Do** label mock and illustrative data where it appears: "Demo data" with an amber dot in the nav, footer and tape, and "Illustrative example · not live market data" on the sealed-call board.
- **Do** wait for the promise: show "Transaction pending" while a seal or reveal is in flight, and show a receipt, a success tone or a green verdict only after the blockchain call resolves.
- **Do** set numbers that rank or count in tabular, slashed-zero figures, and let them roll into value.
- **Do** show a predicted direction in ink with an up or down arrow and a signed target.
- **Do** keep technical hashes, addresses and explorer links inside proof disclosures, in the mono stack.

### Don't:
- **Don't** return to a white canvas, Apple-glass-on-white panels or a feature-card fintech landing. Home is the board.
- **Don't** colour a prediction, a trust meter or an avatar green or red. Those hues mean an outcome has happened.
- **Don't** use Board Amber as a surface tint, a decorative fill or a second accent. It is the one lamp: action, first rank, progress and focus.
- **Don't** draw CSS borders on glass. Edges are inset rim and hairline shadows (forced colours is the one exception).
- **Don't** track the pointer on touch, coarse pointers or under accessibility preferences, and don't push pointer coordinates through React state.
- **Don't** add perpetual motion beyond the board tape, its label dot and loading shimmer, and keep the tape paused on hover and off-screen.
- **Don't** use bouncy springs. Selection and layout travel use the near-critical glide spring.
- **Don't** uppercase or widely track labels. Labels are sentence case at 12.5 to 13px, weight 600.
