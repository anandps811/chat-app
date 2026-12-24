# Render deployment checklist

Use the repository root for both build contexts so the shared TypeScript files are available. Pin Node 24.3 or later in the 24.x line.

## API web service

- Build with `npm --prefix server ci --include=dev && npm --prefix server run build`. Start with `npm --prefix server start`.
- Set `NODE_ENV=production`, a privately generated `JWT_SECRET`, `MONGODB_URI` for a replica set, and `ALLOWED_ORIGINS` for the exact HTTPS frontend origin. Let Render supply `PORT`. Verify proxy hop count before adjusting `TRUST_PROXY_HOPS`.
- Configure the database network allowlist, least-privilege access, backups and alerts. Set the health endpoint to `/health` and use one API instance.
- Use a stable custom domain such as `api.example.com` with a frontend such as `chat.example.com` for same-site cookies. Replace both example names with domains you control.

## Static site

- Build with `npm --prefix client ci --include=dev && npm --prefix client run build`. Publish `client/dist`.
- Set `VITE_API_BASE_URL` to the absolute API endpoint including `/api` at build time.
- Test the HTTPS login, cookie renewal, WebSocket upgrade, message delivery, browser reload and logout from deployed origins. Verify a second device stays signed in when the first signs out.

Review [release limits](README.md#deployment-and-limits) and [mobile build steps](mobile/README.md#check-and-release) before publishing.
