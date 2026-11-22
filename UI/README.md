# UI design files

This folder contains English Stitch prototypes for the MVP. The application source has not been started yet.

## Canonical screen prototypes

Each folder under `screens/` has `code.html` and `screen.png`. The shared Stitch tokens live once in `design-system/DESIGN.md`. Use these folders for review and handoff; they are standalone prototypes, not production React components.

| Screen | Folder |
|---|---|
| GOAL | `screens/goal/` |
| CapyBot drawer | `screens/drawer/` |
| PLAN — Weekly Board | `screens/plan-weekly-board/` |
| PLAN — Focus Day | `screens/plan-focus-day/` |
| STATS | `screens/stats/` |
| WEEKS | `screens/weeks/` |

Shared image assets are in `assets/`. Prototype HTML uses paths relative to its screen folder. Raw Stitch ZIP exports are retained in `stitch-exports/` for provenance; prefer the canonical screen folders.

Exported HTML uses CDN-hosted Tailwind and fonts for preview. The production app should use installed project dependencies and shared design tokens instead of depending on these export-time CDN links.
