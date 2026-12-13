# Design system

Helm Almanac is a browser-based nautical almanac and celestial-navigation workspace. Its interface is a working bridge instrument: information is compact, numerical values are easy to scan, and controls stay close to the data they affect.

This document describes the implemented visual system in `src/index.css`. The stylesheet is the source of truth for runtime values. Update this document when those values or their intended use change.

## Direction

- Keep the existing Helmology moss-green identity.
- Use warm off-white paper and restrained green accents in the light theme.
- Use graphite-black surfaces and a softer green accent in the dark theme.
- Keep panels quiet: thin borders, a consistent radius and no default panel shadow.
- Treat charts, navigation values and calculation output as working instruments, not decoration.
- Keep both themes usable with the same information hierarchy and controls.

The application is software for navigators, not a marketing landing page. Do not apply landing-page rules that would make a calculation workspace harder to scan or operate. Preserve useful information density and keep real product visuals such as the star chart and PZX diagrams.

## Typography

The font stacks are defined in `src/index.css`:

| Token | Current stack | Use |
| --- | --- | --- |
| `--font-sans` | Inter, Roboto, system sans-serif | Interface text and body copy |
| `--font-display` | Inter, Roboto, system sans-serif | Headings; currently the same face as interface text |
| `--font-serif` | Inter, Roboto, system sans-serif | Compatibility alias; not a serif typeface |
| `--font-mono` | Platform monospace stack | Coordinates, times, bearings and numeric output |

The application does not currently load Geist or request Google Fonts. Inter and Roboto are preferred system-installed faces; the browser falls back to its available sans-serif fonts when they are not installed. Do not describe these stacks as remotely loaded fonts unless a font-loading implementation is added.

Use `instrument-data` for aligned numerical output. It enables tabular numerals so changing values do not shift neighbouring columns. Use the sans stack for ordinary labels and explanations.

## Theme tokens

Components should use the semantic variables rather than adding local colour values for ordinary surfaces, text, borders or focus states.

### Light theme

| Token | Value | Use |
| --- | --- | --- |
| `--background` | `#FAFAF7` | Page background |
| `--foreground` | `#1D211E` | Main text |
| `--primary` | `#2F6B4F` | Moss-green accent and active state |
| `--on-primary` | `#FFFFFF` | Foreground text and icons on primary surfaces |
| `--primary-soft` | `#DDEFE0` | Soft green emphasis |
| `--muted` | `#F0F2EE` | Muted surface |
| `--muted-foreground` | `#5D665F` | Supporting text |
| `--border` | `rgb(0 0 0 / 10%)` | Dividers and panel borders |
| `--ring` | `#2F6B4F` | Keyboard focus |
| `--destructive` | `#B42318` | Destructive or error state |
| `--card` | `#FFFFFF` | Raised content surface |
| `--brass-line` | `#B7D9C2` | Accent border |

### Dark theme

| Token | Value | Use |
| --- | --- | --- |
| `--background` | `#0E1210` | Graphite page background |
| `--foreground` | `#E9EDE9` | Main text |
| `--primary` | `#8FCBA8` | Moss-green accent and active state |
| `--on-primary` | `#0E1210` | Foreground text and icons on primary surfaces |
| `--primary-soft` | `#1C2A22` | Soft green emphasis |
| `--muted` | `#1B211E` | Muted surface |
| `--muted-foreground` | `#9FA69F` | Supporting text |
| `--border` | `rgb(255 255 255 / 8%)` | Dividers and panel borders |
| `--ring` | `#8FCBA8` | Keyboard focus |
| `--destructive` | `#F08484` | Destructive or error state |
| `--card` | `#151A17` | Raised content surface |
| `--brass-line` | `#34483A` | Accent border |

Use `--on-primary` for text and icons placed directly on `--primary`; it keeps active controls readable in both themes without changing the palette. The root stylesheet also defines the light values as its fallback. The explicit `:root[data-theme="light"]` and `:root[data-theme="dark"]` selectors apply the selected theme. Theme selection is handled by the application; components must not set theme colours independently.

## Semantic aliases and layout tokens

The stylesheet retains these aliases for existing components:

| Alias | Resolves to | Notes |
| --- | --- | --- |
| `--paper` | `--background` | Main page surface |
| `--paper-dim` | `--muted` | Secondary surface |
| `--ink` | `--foreground` | Main text |
| `--ink-soft` | `--muted-foreground` | Supporting text |
| `--brass` | `--primary` | Legacy name; the current accent is moss green |
| `--line` | `--border` | Borders and dividers |
| `--accent-green` | `--primary-soft` | Soft green emphasis |
| `--accent-red` | `--destructive` | Destructive state |
| `--surface-raised` | `--card` | Raised surface |
| `--surface-muted` | `--muted` | Muted surface |
| `--focus-ring` | `--ring` | Keyboard focus |
| `--radius-panel` | `--radius` | Panel radius |

Other shared values:

- `--type-section-heading`: `1rem`.
- `--type-subsection-heading`: `0.875rem`.
- `--type-eyebrow`: `0.75rem`.
- `--type-field-label`: `0.6875rem` (11px).
- `--radius`: `0.75rem`.
- `--radius-control`: panel radius minus `2px`.
- `--content-max`: `80rem`.
- `--control-height`: `2.75rem`.
- `--motion-fast` and `--motion-base`: `150ms`.
- `--shadow-panel`: `none`.

The names `--brass` and `--brass-line` are retained for compatibility with existing component classes. They do not define a separate brass/gold palette.

## Shared components

- `instrument-panel`: one-pixel theme border, panel radius and card surface.
- `instrument-section-heading`: semantic section title with a clear 16px hierarchy.
- `instrument-eyebrow`: compact 12px uppercase monospace metadata label.
- `instrument-heading`: main text colour and display font stack.
- `instrument-data`: monospace output with tabular numerals.
- Small form labels that previously used 9px or 10px utilities are raised to the shared 11px field-label size.
- Text inputs, selects and textareas use the shared 44px minimum control height; checkboxes, radios and range inputs are excluded.
- Primary touch actions and the main tab strip use a 44px minimum height.
- `surface-hover`: restrained border-colour response on hover.

Use panels to group related controls or instrument output. Do not wrap every row or text block in another panel; hierarchy should come from spacing, alignment and typography as well as borders.

## Controls, accessibility and motion

- Prefer native buttons, inputs and selects.
- Give every control a visible label or accessible name.
- Preserve the global `:focus-visible` outline.
- Keep disabled controls visibly disabled.
- Do not communicate errors or status by colour alone.
- Preserve the star chart's marker-level keyboard focus treatment and keyboard selection.
- Custom modal dialogs must expose dialog semantics, contain keyboard focus, close with Escape and restore focus to the invoking control.
- Keep touch controls usable on narrow screens.
- Respect `prefers-reduced-motion`; no calculation result should be delayed by animation.
- Keep transitions short and functional. Avoid decorative motion that competes with navigation data.

## Responsive checks

When changing the interface, verify both themes and check:

- 1440px, 1024px, 768px, 390px and the 320px minimum supported width.
- Use compact tab labels below 1024px and full tab names at desktop widths.
- No document-level horizontal overflow or clipped coordinates.
- Multi-column nautical data tables scroll within their panel on narrow screens instead of wrapping numeric values.
- Controls remain labelled, reachable and usable by keyboard.
- Focus indicators remain visible.
- Panels and grid children can shrink without forcing overflow.
- Reduced-motion preferences are respected.

Keep the application useful as an operational workspace. Do not force a marketing-page section rhythm onto calculator forms, data tables or instrument panels.
