# Chatly web

See the [root setup and configuration guide](../README.md). Start the API, then run `npm ci` and `npm run dev` here. Vite serves the web app on port 5173. Configure `VITE_API_BASE_URL` before building for a separate same-site API origin. Keep `../shared` available in the build context.

Run `npm run build` to type-check and emit `dist/`. For a local preview with a separate API, set `VITE_API_BASE_URL=http://localhost:3001/api` at build time. Run `npm run preview` after stopping the dev server.
