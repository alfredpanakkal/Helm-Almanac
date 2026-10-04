# Dependency Audit — Helm Almanac

## 1. Dependencies (`package.json`)
- `@google/genai` (^2.4.0): Google Gemini AI SDK.
- `@tailwindcss/vite` (^4.1.14): Tailwind CSS Vite plugin.
- `@vitejs/plugin-react` (^5.0.4): React Vite plugin.
- `astronomy-engine` (^2.1.19): High-precision astronomical and ephemeris calculations.
- `dotenv` (^17.2.3): Environment variable loader.
- `express` (^4.21.2): Node.js web server.
- `firebase` (^12.16.0): Firebase Web SDK (Auth, Firestore, Analytics).
- `lucide-react` (^0.546.0): UI icons.
- `motion` (^12.23.24): Animation library.
- `react` (^19.0.1) & `react-dom` (^19.0.1): React framework.
- `vite` (^6.2.3): Bundler and development server.

## 2. Dev Dependencies
- `@firebase/eslint-plugin-security-rules` (^0.0.2)
- `@types/express` (^4.17.21)
- `@types/node` (^22.14.0)
- `autoprefixer` (^10.4.21)
- `esbuild` (^0.25.0)
- `tailwindcss` (^4.1.14)
- `tsx` (^4.21.0)
- `typescript` (~5.8.2)

## 3. Audit Findings
- All dependencies are stable and up-to-date.
- No unused critical dependencies identified.
- `astronomy-engine` is core to maritime calculations and performs exceptionally.
