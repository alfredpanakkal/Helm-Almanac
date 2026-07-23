# Helm Almanac: Comprehensive Style Chart & Design Guidelines

This document outlines the visual specifications, theme variations, and component guidelines for the Helm Almanac application. It ensures a consistent, mathematically-inspired aesthetic appropriate for nautical navigation.

## 1. Typography

The application relies on a tripartite typographic scale to separate data, prose, and structure.

| Role | Font Family | Fallbacks | Weight | Usage Rules |
| :--- | :--- | :--- | :--- | :--- |
| **Serif (Headings)** | `Fraunces` | `Georgia, serif` | 500, 600 | Primary application titles, section headers, and formal emphasis. Evokes classic nautical publications. |
| **Sans-Serif (Body)** | `Inter` | `system-ui, sans-serif` | 400, 500, 600 | General prose, instructions, and standard UI components (buttons, badges). Prioritizes readability. |
| **Monospace (Data)** | `IBM Plex Mono` | `ui-monospace` | 400, 500, 600 | Coordinates, time, degrees, calculations, and mathematical input/output. Essential for numeric alignment. |

### Sizing Scale (Tailwind)
*   **H1 (App Title):** `text-xl` or `text-2xl` - Reserved for top-level app branding.
*   **H2 (Section Header):** `text-lg` or `text-xl` - Used to divide major functional tabs.
*   **Body:** `text-sm` or `text-base` - Standard reading text.
*   **Data Labels / Badges:** `text-xs` to `text-[10px]` - Small, uppercase, tracking-wider labels for data input fields.

## 2. Color Palettes & Theme Variations

The application uses CSS variables scoped to `:root` (Light/Day) and `[data-theme="night"]` (Dark/Night). The Night theme simulates a red-light night-vision environment common on ships to preserve the observer's dark adaptation.

### Light Mode (Day Theme)
A warm, classic paper aesthetic that simulates a physical almanac page.

| Variable | Hex Code | Description | Role |
| :--- | :--- | :--- | :--- |
| `--paper` | `#EDE6D6` | Aged White | Main application background (the "canvas"). |
| `--card` | `#F6F1E4` | Bright Ivory | Foreground containers, input fields, active tabs. |
| `--paper-dim` | `#E2D9C3` | Antique Tan | Secondary backgrounds, inactive states, hover backgrounds. |
| `--line` | `#C9BD9E` | Light Khaki | Structural borders, dividers, subtle outlines. |
| `--ink` | `#1B3550` | Navy Blue | Primary text (Headings, primary values). |
| `--ink-soft` | `#4A5D72` | Muted Navy | Secondary text (Labels, prose, hints). |
| `--brass` | `#A87F2E` | Deep Gold | Primary accents, primary buttons, active icons. |
| `--brass-line`| `#B8923D` | Soft Gold | Secondary accents, borders around accent elements. |

### Dark Mode (Night Theme)
A high-contrast, red-on-dark environment designed to preserve night vision on the bridge.

| Variable | Hex Code | Description | Role |
| :--- | :--- | :--- | :--- |
| `--paper` | `#0A1620` | Deepest Navy | Main background (simulating the night sea/sky). |
| `--card` | `#0F1B24` | Dark Slate | Foreground containers, input fields, active tabs. |
| `--paper-dim` | `#0C1922` | Dark Navy | Secondary backgrounds, inactive states. |
| `--line` | `#3A1C18` | Dark Crimson | Structural borders and low-contrast dividers. |
| `--ink` | `#D65C4F` | Bright Red | Primary text (Headings, primary values). |
| `--ink-soft` | `#8C3E36` | Dim Red | Secondary text (Labels, prose, hints). |
| `--brass` | `#C1443B` | Vibrant Red | Primary accents, active interactive elements. |
| `--brass-line`| `#7A2C26` | Deep Red | Secondary borders for red-accented elements. |

### Utility Colors (Both Themes)
*   **`--accent-green`** (`#2D5A3D` / `#4A8B6A`): Used for success states, optimal benchmarks, or "Go" actions.
*   **`--accent-red`** (`#8B3A3A` / `#C16666`): Used for errors, warnings, or destructive actions.

## 3. Layout, Spacing & Borders

The layout prioritizes a single-view, card-based structural approach.

*   **Grid/Flex:** Standardize on Tailwind Flexbox (`flex-col`, `flex-row`) with `gap-2` (8px), `gap-3` (12px), `gap-4` (16px), or `gap-5` (20px) depending on semantic grouping.
*   **Padding:** 
    *   Outer container/card padding: `p-5` or `p-6` (`sm:p-6`).
    *   Input/Sub-card padding: `p-3` or `p-4`.
    *   Button padding: `px-4 py-2` (standard), `px-3 py-1.5` (compact).
*   **Border Radius:**
    *   Outer Layout Cards: `rounded-xl` or `rounded-2xl`.
    *   Interactive Elements (Buttons, Inputs, Selects): `rounded-lg`.
    *   Small Badges/Tags: `rounded` or `rounded-md`.
*   **Borders:** Use 1px borders aggressively (`border border-[var(--line)]`) to establish structure rather than relying heavily on drop shadows. Shadows should be subtle (`shadow-sm`) or absent.

## 4. Iconography

All icons are imported from `lucide-react` and must match the context of the action or label.

*   **Sizing:** 
    *   Primary Icons (Headers, Main Buttons): `w-5 h-5` to `w-6 h-6`.
    *   Inline/Secondary Icons (Labels, Badges, Small Buttons): `w-3.5 h-3.5` or `w-4 h-4`.
*   **Coloration:** Inherit from the parent text (`text-[var(--ink-soft)]`) or use the primary accent (`text-[var(--brass)]`) for active/selected states.
*   **Usage Rule:** Icons should accompany text labels rather than replace them, ensuring clarity of function (e.g., `<Compass /> Sight Reduction`).

## 5. Usage Rules & Conventions

1.  **Strict Theming Context:**
    Never hardcode colors (e.g., `text-gray-500` or `bg-blue-600`) unless they are semantic states (like `text-red-500` for an error). Always use the CSS variables: `text-[var(--ink)]`, `bg-[var(--card)]`, `border-[var(--line)]`.
2.  **Typography Mapping:**
    *   Use `font-mono` exclusively for data (Lat/Lon, Altitudes, Timestamps).
    *   Use `font-serif` exclusively for titles and narrative headings.
    *   Use `font-sans` for everything else.
3.  **Night Vision Integrity:**
    In the `night` theme, absolutely no white or bright blue colors should be present. The entire interface must shift to variations of red and deep blue/black to protect the navigator's scotopic vision.
4.  **Forms & Inputs:**
    All inputs should have a visible outline/border (`border-[var(--line)]`) and should highlight on focus (`focus:border-[var(--brass)] outline-none`).
5.  **State Feedback:**
    Transitions between states (hover, focus, tab changes) should be smooth but fast. Use `transition-all` or `transition-colors` with a short duration on interactive elements.

---
*Generated by Helm Almanac Design System*
