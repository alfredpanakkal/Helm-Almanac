# Express API Map — Helm Almanac

## 1. Endpoints (`server.ts`)

### `GET /api/user-email`
- **Purpose**: Extracts the authenticated user's email from request headers (Google Cloud / App Hosting / Proxy headers) or query parameters.
- **Authentication**: Header inspection (`x-goog-authenticated-user-email`, etc.).
- **Input**: HTTP request headers / query string `?email=...`.
- **Output**: JSON `{ email: string | null }`.
- **Error Handling**: Graceful fallback returning `{ email: null }`.

### `GET /api/client-info`
- **Purpose**: Retrieves client IP address, User-Agent, and inferred device type (Desktop, Mobile, Tablet) for telemetry logging.
- **Authentication**: None.
- **Input**: HTTP request headers (`x-forwarded-for`, `user-agent`).
- **Output**: JSON `{ ip: string, userAgent: string, deviceType: string }`.
- **Error Handling**: Defaults to `127.0.0.1` and `Unknown Browser` on missing headers.

### `GET /api/health`
- **Purpose**: Server health check endpoint.
- **Authentication**: None.
- **Input**: None.
- **Output**: JSON `{ status: 'ok' }`.
