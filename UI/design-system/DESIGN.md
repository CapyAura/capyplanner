---
name: Capybara Serene Planning
colors:
  surface: '#fff8f5'
  surface-dim: '#e1d8d3'
  surface-bright: '#fff8f5'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#fbf2ed'
  surface-container: '#f5ece7'
  surface-container-high: '#f0e6e1'
  surface-container-highest: '#eae1dc'
  on-surface: '#1f1b18'
  on-surface-variant: '#50443f'
  inverse-surface: '#34302c'
  inverse-on-surface: '#f8efea'
  outline: '#82746e'
  outline-variant: '#d4c3bb'
  surface-tint: '#7a5644'
  primary: '#523423'
  on-primary: '#ffffff'
  primary-container: '#6c4a38'
  on-primary-container: '#eabba4'
  inverse-primary: '#ebbda6'
  secondary: '#47654e'
  on-secondary: '#ffffff'
  secondary-container: '#c9ebcd'
  on-secondary-container: '#4d6b53'
  tertiary: '#523504'
  on-tertiary: '#ffffff'
  tertiary-container: '#6d4b1a'
  on-tertiary-container: '#ecbd81'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffdbca'
  primary-fixed-dim: '#ebbda6'
  on-primary-fixed: '#2e1507'
  on-primary-fixed-variant: '#603f2e'
  secondary-fixed: '#c9ebcd'
  secondary-fixed-dim: '#aecfb2'
  on-secondary-fixed: '#04210e'
  on-secondary-fixed-variant: '#304d37'
  tertiary-fixed: '#ffddb5'
  tertiary-fixed-dim: '#edbe82'
  on-tertiary-fixed: '#2a1800'
  on-tertiary-fixed-variant: '#60400f'
  background: '#fff8f5'
  on-background: '#1f1b18'
  surface-variant: '#eae1dc'
  surface-canvas: '#F9F7F2'
  surface-card: '#FFFFFF'
  surface-subtle: '#F2ECE2'
  surface-muted: '#E7E0D3'
  border-subtle: '#E4DDD1'
  border-strong: '#CFC4B3'
  text-primary: '#231F1C'
  text-secondary: '#635B53'
  text-muted: '#968B7E'
  accent-sage-light: '#E9EFE9'
  accent-terracotta: '#9E3824'
  accent-gold: '#E8B342'
typography:
  headline-xl:
    fontFamily: Be Vietnam Pro
    fontSize: 36px
    fontWeight: '600'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Be Vietnam Pro
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Be Vietnam Pro
    fontSize: 26px
    fontWeight: '600'
    lineHeight: 34px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Be Vietnam Pro
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Be Vietnam Pro
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 22px
  body-lg:
    fontFamily: Be Vietnam Pro
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Be Vietnam Pro
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 21px
  body-sm:
    fontFamily: Be Vietnam Pro
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  body-xs:
    fontFamily: Be Vietnam Pro
    fontSize: 11px
    fontWeight: '400'
    lineHeight: 15px
  label-lg:
    fontFamily: JetBrains Mono
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 18px
    letterSpacing: 0.04em
  label-md:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.03em
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 10px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-desktop: 1.25rem
  margin: 1rem
  margin-tablet: 1.5rem
  margin-desktop: 2.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1.25rem
  space-xl: 2rem
  space-2xl: 3rem
---

## Brand & Style

This design system expresses quiet focus, grounded routine, and unhurried progress. Designed for intentional planners, knowledge workers, and mindful achievers who find traditional productivity software overstimulating, the visual tone blends the structural precision of digital notebook workspaces with organic, cozy warmth.

The aesthetic marries **Warm Minimalist Workspace** sensibilities with **Organic Earth Modernism**. It prioritizes tactile warmth over clinical white space, using creamy parchment grounds, comforting chestnut and warm soil browns, and herbal sage accents. Interfaces reject synthetic glows, harsh shadows, and busy micro-interactions in favor of gentle borders, subtle tonal lifts, and high typographic legibility. The outcome feels like opening a linen-bound planner beneath morning sunlight: peaceful, focused, and steady.

## Colors

The palette balances soothing natural tones with purposeful semantic hierarchy.

- **Primary (`#6C4A38`):** Deep chestnut capybara brown. Applied to prominent actionable buttons, active tab indicators, high-level grouping icons, and primary state markers.
- **Secondary (`#4D6B53`):** Earthy herbal sage. Signifies completions, positive habits, verified checkmarks, and organic streak progress.
- **Tertiary (`#B88E56`):** Warm toasted ochre. Dedicated to priority markers (P1 badges), backup session highlights, and alert pings.
- **Neutral (`#231F1C`):** Deep charcoal peat. Delivers rich, organic contrast for primary typography while avoiding the starkness of pure `#000000`.

### Tonal Foundations and Functional Colors
Surfaces adopt a multi-layer parchment hierarchy:
- `surface-canvas` (`#F9F7F2`): The base application environment, calming the eye during extended planning periods.
- `surface-card` (`#FFFFFF`): Elevated panels, day boards, and floating modal containers.
- `surface-subtle` (`#F2ECE2`): Secondary structural wells, input fills, and inactive nested checklist rows.
- `accent-sage-light` (`#E9EFE9`): Background wash for completed sessions and streak cards.
- `accent-terracotta` (`#9E3824`): Reserved for destructive alerts, missed overdue sessions, and high-urgency badges.

## Typography

The typographic hierarchy blends contemporary geometric warmth with technical planner legibility:

- **Primary Interface Family (Be Vietnam Pro):** Powers all headlines, body narratives, nested hierarchy titles, and session names. Its open apertures and balanced metrics yield clear scanability across dense lists.
- **Analytical & Metadata Family (JetBrains Mono):** Drives time logs, completion ratios (`3/5`), dates, priority levels (`P1`, `P2`), and navigational mode switches (`PLAN | GOAL | STATS | WEEKS`). The monospaced cadence brings deliberate structural grounding reminiscent of classic journals and ledger layouts.

Headlines over 26px drop down automatically on small viewports to maintain proportional balance and eliminate awkward line wrapping within multi-column boards.

## Layout & Spacing

The layout is anchored in a responsive dual-panel planner grid that adjusts fluidly from compact mobile viewports to ultra-wide desktop monitors:

- **Desktop Shell:** Employs a fixed-fluid hybrid structure. An expandable 300px-to-360px Projects panel sits fixed on the left, while the Weekly Board occupies the fluid right canvas with a maximum container limit of 1440px.
- **All Days View:** Arranged as a 7-column horizontal grid (`gutter-desktop: 1.25rem`). When columns compress below 140px, the board scrolls horizontally or condenses gracefully with horizontal swipe snaps.
- **Focus Day View:** Shifts into a focused, single-day primary canvas accompanied by a compact 7-day pill selector spanning the top.
- **Mobile Adaptations (< 768px):** Drops the persistent side-panel. Navigation transitions to a bottom bar or top segment bar. The weekly view defaults to Focus Day mode with horizontal day swiping to preserve tap accessibility and Checklist clarity.

## Elevation & Depth

Visual hierarchy relies on warm low-contrast borders combined with soft ambient surface layering rather than harsh dropshadows.

- **Level 0 (Canvas Base):** Flat `#F9F7F2`. Background for all dashboard surfaces and views.
- **Level 1 (Panels & Weekly Columns):** Resting on the canvas with a `#FFFFFF` fill and a crisp `1px solid #E4DDD1` border. No drop shadow is used; structural clarity comes strictly through border boundaries.
- **Level 2 (Cards, Popovers, & Active States):** Employs subtle surface layering (`#FFFFFF`) with a warm, diffuse ambient shadow: `0 4px 16px -2px rgba(35, 31, 28, 0.05), 0 1px 3px 0 rgba(35, 31, 28, 0.03)` with `1px solid #CFC4B3`.
- **Level 3 (CapyBot Floating Action & Overlays):** Used for the floating CapyBot circular trigger and pop-out assistant drawer: `0 12px 32px -4px rgba(77, 56, 44, 0.12), 0 2px 6px -1px rgba(77, 56, 44, 0.06)` with a warm sand-toned outline.

## Shapes

The design system uses moderate, approachable curvature to balance functional structure with friendly warmth:

- **Standard Containers & Cards (`rounded-md`, 0.5rem / 8px):** Applied to column containers, weekly overview cards, session groups, and input boxes.
- **Comfort Accents & Modals (`rounded-lg`, 1rem / 16px):** Applied to the Daily Plan drawer, dialog containers, and the CapyBot assistant interface.
- **Interactive Badges & Circular Elements (`rounded-full`, 9999px):** Applied to the CapyBot floating circle button, checkbox indicators, priority tags, and top navigation segment switchers.

## Components

### Buttons
- **Primary:** Background `primary_color_hex` (`#6C4A38`), text `#FFFFFF`, roundedness 8px. Hover shifts to `#583B2C`. Active scales slightly to `0.98`. Focus ring: `2px solid #B88E56` with 2px offset.
- **Secondary / Ghost:** Transparent or `#F2ECE2` fill, text `#6C4A38`, border `1px solid #E4DDD1`. Hover: `#E7E0D3`.
- **Icon / Floating (CapyBot):** 52px floating circle, `#6C4A38` background with capybara mascot silhouette, Level 3 elevation, resting in the bottom-right corner.

### Nested Checklists (Goal → Project → Session)
- **Goal Rows:** Collapsible headers in `headline-sm` with a rotating chevron. Subtle `#F2ECE2` background on hover. Shows total nested count and priority pill.
- **Project Rows:** Indented `1.25rem` beneath Goals. `body-md` semibold typography with project color dot or folder glyph.
- **Session Items:** Indented `2.5rem`. Contains a 16px rounded checkbox, task title in `body-md`, optional monospaced due date (`label-sm`), and priority badge. Completed state checks the box in `#4D6B53`, strikes through the label, and shifts text color to `#968B7E`.

### Daily Plan Drawer / Modal
- Divided into two distinct zones: **Primary Sessions** (max 3, open and prominent) and **Backup Sessions** (max 3, locked state with a subtle padlock glyph and muted surface until Primary tasks finish).
- Action buttons: "Plan Tomorrow", "Done outside the plan" (compact link button), and "Confirm Selection".

### Day Columns (PLAN Board)
- Header with day name, monospaced date, and completion pill (`2/4`).
- Subtle drop target with an empty dashed perimeter when no sessions are assigned.
- Clear empty state: quiet illustration or gentle icon paired with an inviting "Enjoy the pause or add a task" prompt.

### Badges & Chips
- **Priority P1:** `#9E3824` text on `#FCECE9` background.
- **Priority P2:** `#B88E56` text on `#F9F3EA` background.
- **Priority P3:** `#635B53` text on `#F2ECE2` background.
- **Weekly Status Badges:** Active week receives a sage wash (`#E9EFE9`) with green indicator dot; ended weeks use neutral sand.