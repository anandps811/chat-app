# Chatly

Chatly is a one-to-one messaging app for browsers, iOS and Android. Sign up with a name, email, ten-digit phone number and password. Find someone by name or exact contact details, send a message, react with a heart, and return later to unread conversations. Hiding a conversation removes it from your inbox until it is reopened or receives another message.

## Architecture

| Directory                  | Responsibility                                                                                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [client](client/)          | React 19 and Vite. Split inbox on desktop and one pane at a time on narrow screens. CSS and icons ship with the app.                       |
| [mobile](mobile/README.md) | Expo SDK 58 and React Native. Native lists, safe areas, Android back handling and SecureStore.                                             |
| [shared](shared/)          | TypeScript contracts, HTTP client, session renewal, inbox state and event handling. Both UIs subscribe through React's external store API. |
| [server](server/src/)      | Express 5, Socket.IO, Zod, Mongoose and MongoDB. Routes validate input, services enforce chat membership and perform writes.               |

Clients send messages through REST. The server saves the message before publishing it to both participants' authenticated Socket.IO rooms. Each client reconciles history by message ID. MongoDB stores a conversation and its messages together. A unique key derived from the sorted participant IDs prevents duplicate new conversations.

Access tokens live in memory. Browsers send a rotating HttpOnly refresh cookie. The native app sends its refresh token explicitly and stores it in SecureStore. MongoDB holds a digest of each refresh token. Logging out revokes that session and disconnects its sockets. Passwords use bcrypt.

## Local setup

Use Node.js 24.3 or later in the 24.x line, npm and MongoDB 7 or 8. Keep the full directory tree when building any app because the clients and server reference shared files. Run these commands from the repository root in a POSIX shell.

```sh
npm ci
npm --prefix server ci
npm --prefix client ci
npm --prefix mobile ci
```

Start a local MongoDB instance or use a dedicated development database. One option with Docker is

```sh
docker run -d --name chatly-mongo -p 127.0.0.1:27017:27017 -v chatly-data:/data/db mongo:7
```

Create a local configuration once. This command fills the empty secret in the example with random bytes and refuses to overwrite an existing file.

```sh
node -e "const fs=require('node:fs');fs.writeFileSync('server/.env',fs.readFileSync('server/.env.example','utf8').replace('JWT_SECRET=', 'JWT_SECRET='+require('node:crypto').randomBytes(48).toString('hex')),{flag:'wx'})"
```

Run each command in a separate terminal.

```sh
npm --prefix server run dev
npm --prefix client run dev
npm --prefix mobile start
```

Check [API health](http://localhost:3001/health) and open [Chatly](http://localhost:5173). Use two separate browser profiles to try live messaging. For a physical phone, see [mobile networking](mobile/README.md).

## Configuration

| Variable                                                       | Purpose                                                                                                                                    |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `MONGODB_URI`                                                  | Required server connection string, including the database name.                                                                            |
| `JWT_SECRET`                                                   | Required private signing key of at least 32 characters. Generate a separate random key per environment.                                    |
| `JWT_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`                     | Access lifetime in minutes or hours and refresh lifetime in days. Defaults are `15m` and `7d`.                                             |
| `NODE_ENV`, `PORT`, `LOG_LEVEL`                                | Default to `development`, `3001` and `info`.                                                                                               |
| `ALLOWED_ORIGINS`                                              | Comma-separated exact web origins without trailing slashes. Production requires HTTPS.                                                     |
| `TRUST_PROXY_HOPS`                                             | Defaults to zero. Set only for a known proxy chain that sanitizes forwarding headers.                                                      |
| `MONGODB_MAX_POOL_SIZE`, `MONGODB_SERVER_SELECTION_TIMEOUT_MS` | Default to 10 connections and 10000 ms.                                                                                                    |
| `VITE_API_BASE_URL`                                            | Public absolute web API URL ending in `/api`. Defaults to the development hostname on port 3001 or the production page origin plus `/api`. |
| `EXPO_PUBLIC_API_BASE_URL`                                     | Public native API URL ending in `/api`. Required over HTTPS for release builds.                                                            |

Use the examples in each app folder. Keep credentials out of client variables and version control.

## Verification

```sh
npm run check
npx playwright install chromium
npm run test:web
npm run format
```

`check` runs Biome lint and formatting checks, builds the server, runs the integration suite, builds the typed web app and type-checks mobile. The API test uses a temporary MongoDB replica set. The browser test starts an isolated database and two Chromium contexts, exercises desktop and phone layouts and checks for console errors. Stop local servers on 3001 and 5173 before the browser test. Set `CHROMIUM_PATH` to use an installed browser. The first test run downloads MongoDB 7.0.24 unless `MONGOMS_SYSTEM_BINARY` points to a compatible local mongod. `npm run format` writes formatting changes.

## Deployment and limits

- Build from the repository root with `npm --prefix server run build` and `npm --prefix client run build`. Start the API with `npm --prefix server start`. Serve `client/dist` over HTTPS. Proxy `/api` and `/socket.io` to the API, including WebSocket upgrades. Use the same site for API and web so the Lax cookie works.
- Set production secrets, `NODE_ENV=production`, exact origins and database credentials through the host. Production requires a replica set or mongos for transactional signup. Configure backups, log retention, monitoring and health probes. Use least-privilege database access.
- Back up existing databases before upgrading. Check for duplicate two-person chats before rollout. Existing chats gain a pair key when opened. This release requires existing users to sign back in because the session format changed.
- Run a single API instance. Presence, socket rooms and rate limits are process-local. Move them to shared infrastructure before horizontal scaling. Embedded histories are subject to MongoDB's 16 MiB document limit. Migrate long-running histories to a separately indexed message collection before large-scale use.
- The UI supports text messaging. There is no end-to-end encryption, address verification, password recovery, push delivery, account deletion screen or abuse reporting. Review retention, privacy, account deletion and moderation requirements before opening registration to the public or submitting to stores. Check repository history for previously committed secrets and rotate any exposed keys.

Further reading includes the [API contract](INTEGRATION_GUIDE.md), [Render checklist](RENDER_DEPLOYMENT_CHECKLIST.md) and [project walkthrough](INTERVIEW_SUMMARY.md).
