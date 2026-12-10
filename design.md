# Design system

This file describes the interface in `src/index.css` and the React components. Update it when the visual system changes.

## Direction

Helm Almanac uses a restrained instrument-panel style: white or graphite surfaces, fine borders, compact labels and a single blue accent. The interface should feel like a working bridge tool, not a decorative dashboard.

The light and dark themes share the same layout and component rules. Dark mode uses graphite surfaces and light text; it is not a red night-vision mode.

## Type

The app loads two families from Google Fonts:

| Use | Font |
| --- | --- |
| Interface text and headings | Geist |
| Coordinates, times and numeric output | Geist Mono |

Use the sans family for normal interface text. Use the mono family for values that need clear alignment, including latitude, longitude, UTC offsets, bearings, angles and timestamps. Keep numeric output tabular where practical.

The CSS font variables are `--font-sans`, `--font-serif`, `--font-display` and `--font-mono`. The first three currently resolve to Geist; do not assume a separate serif face exists.

## Theme tokens

Components should use the CSS variables instead of introducing local hex values for ordinary surfaces and text.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--paper` | `#FFFFFF` | `#111827` | Page background |
| `--paper-dim` | `#F4F4F4` | `#111827` | Secondary surface |
| `--card` | `#FFFFFF` | `#1F2937` | Cards and controls |
| `--ink` | `#111111` | `#F9FAFB` | Main text |
| `--ink-soft` | `#6B6B6B` | `#9CA3AF` | Supporting text |
| `--brass` | `#1A4BE0` | `#315CC5` | Active state and primary accent |
| `--brass-line` | `#D1D5DB` | `#4B5563` | Accent border |
| `--line` | `#E5E7EB` | `#374151` | Dividers and panel borders |
| `--focus-ring` | `#1A4BE0` | `#315CC5` | Keyboard focus |

Other defined tokens include `--accent-green`, `--accent-red`, `--surface-raised`, `--surface-muted`, `--shadow-panel`, `--radius-panel`, `--radius-control`, `--motion-fast` and `--motion-base`. Check `src/index.css` before using them.

The theme is applied through `document.documentElement.dataset.theme`. The saved preference can be `system`, `light` or `dark`; system mode follows `prefers-color-scheme`.

## Surfaces and layout

- Use `instrument-panel` for bordered content panels.
- Use `instrument-eyebrow` for compact section labels.
- Use `instrument-heading` for section titles.
- Use `instrument-data` for aligned numeric output.
- Use the existing spacing and responsive patterns in nearby components before adding new values.
- Keep content containers and grid children at `min-width: 0` where long values could cause overflow.
- The main content is capped at 90rem. Small screens use a compact horizontal tab strip that can scroll.

Panels use a 1px theme border and a 0.75rem radius by default. The current panel shadow is disabled. Avoid adding shadows to every card.

## Controls and feedback

Use native buttons, inputs and selects where possible. Every control needs a visible label or accessible name. Preserve `:focus-visible` outlines; do not remove them to clean up the appearance.

Use the blue accent for selected tabs, focus and primary actions. Keep success and error colours tied to their meaning rather than using them as decoration. Disabled controls must remain visibly disabled.

The star chart uses SVG and has its own focus treatment for selectable points. Preserve keyboard selection and the marker focus ring when editing it.

## Motion

The shared transition duration is 150ms. The fade-in animation is short and moves content only a few pixels. Respect `prefers-reduced-motion`; the global stylesheet already reduces animation and transition durations.

Do not add motion that delays access to calculation results or makes the controls harder to use.

## Accessibility and responsive checks

When changing a component, check:

- Keyboard access and visible focus.
- Text contrast in both themes.
- Labels and status announcements.
- Layout at 320px width and at desktop width.
- Long coordinates, vessel names and calculation summaries.
- Reduced-motion settings.

Avoid relying on colour alone to communicate a result or error.
