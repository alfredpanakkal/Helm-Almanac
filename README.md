<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/87793540-294b-4261-b3ce-33714dc0d87e

## Run Locally

**Prerequisites:** Node.js


1. Install dependencies:
   `npm install`
2. Create a `.env` file based on `.env.example` and configure:
   - `GEMINI_API_KEY`: Your Gemini API key from AI Studio
   - `REACT_APP_ADMIN_PASSWORD`: Hash of admin password for accuracy benchmark
   - `APP_URL`: URL where this app is hosted
   - `RATE_LIMIT_MAX`: Max login attempts per IP (default: 5)
   - `RATE_LIMIT_WINDOW_MS`: Rate limiting window in ms (default: 300000)
3. Set environment:
   - To run locally: `NODE_ENV=development`
4. Run the app:
   `npm run dev`

## Admin Access to Accuracy Benchmark

The accuracy benchmark requires admin password access. To access:
1. Configure `REACT_APP_ADMIN_PASSWORD` in your `.env` file
2. For password hashing: `npm install -g bcrypt-cli && echo "password123" | bcrypt`
3. Use the generated hash in `REACT_APP_ADMIN_PASSWORD`
4. After 5 failed attempts, account is locked for 5 minutes
