# CineStream — Movies & TV Streaming

A cinematic movie and TV streaming web app (Vite + React 19 + Tailwind CSS 4 + PWA) with live TMDB discovery, fuzzy multi-search, watchlist persistence, Clerk authentication, and installable Android/Windows companion apps.

The project is cleaned up and configured for deployment to **Cloudflare Workers** (static assets + a tiny Worker for per-route SEO).

## Project structure

```
├── index.html               # App shell with SEO meta, fonts, analytics
├── package.json             # Scripts & dependencies
├── vite.config.ts           # Vite + Tailwind + PWA (Workbox) + build-time SEO files
├── wrangler.jsonc           # Cloudflare Workers config (assets + worker entry)
├── seo-server.ts            # Shared SEO helpers (route meta, sitemap, robots)
├── worker/
│   └── index.ts             # Cloudflare Worker: injects per-route SEO meta on HTML navigations
├── public/                  # Static assets copied to dist/ as-is
│   ├── _headers             # Edge cache-control + security headers
│   ├── app_version.json     # Android app update manifest (read by the APK)
│   ├── window-app_version.json  # Windows app update manifest (read by the EXE)
│   ├── robots.txt / sitemap.xml # Regenerated at build time via vite.config.ts
│   └── assets/aistudio/     # App screenshots & logos used by the UI
├── clerk-email-template.re-html # Clerk dashboard email template (copy-paste source)
└── src/                     # React application code
    ├── components/          # UI components (lazy-loaded where heavy)
    ├── context/             # Router, auth, toast, watchlist, watch-history providers
    ├── hooks/               # Bookmarks, watch history, PWA install, online status
    ├── lib/                 # tmdb API client, fast-loading cache, search service, SEO
    └── views/               # Route views (Home, Details, Watch, Explore, Search, ...)
```

## Prerequisites

- Node.js 20+
- A TMDB API credential: a v4 **Read Access Token** (`VITE_TMDB_API_READ_ACCESS_TOKEN`) or a v3 **API Key** (`VITE_TMDB_API_KEY`) — both are supported
- A Clerk publishable key (`VITE_CLERK_PUBLISHABLE_KEY`) for sign-in
- Wrangler (installed as a dev dependency) for Cloudflare deployment

## Local development

```bash
npm install
cp .env.example .env.local    # fill in your TMDB token / Clerk key
npm run dev                   # http://localhost:3000
```

## Build & type-check

```bash
npm run lint    # TypeScript check (tsc --noEmit)
npm run build   # Production build into dist/
```

The build also regenerates `dist/robots.txt` and `dist/sitemap.xml` (using the TMDB trending catalog when API credentials are present, sensible fallback IDs otherwise).

## Deploy to Cloudflare Workers

### One-off deploy from your machine

```bash
npx wrangler login
npm run deploy      # builds, then runs `wrangler deploy`
```

### Deploy from CI / Git integration

Connect the repo in the Cloudflare dashboard (Workers & Pages → Create → Workers → Connect to Git) with:

- **Build command:** `npm run build`
- **Deploy command:** `npx wrangler deploy`
- **Environment variables:** `VITE_TMDB_API_READ_ACCESS_TOKEN` (or `VITE_TMDB_API_KEY`), `VITE_CLERK_PUBLISHABLE_KEY`

### Configuration

- `wrangler.jsonc → vars.SITE_URL` — canonical origin used for SEO meta and sitemap URLs. Set it to your custom domain, or remove the var to auto-detect the request origin.
- `public/_headers` — edge cache rules (immutable caching for `/assets/*`, security headers).
- Attach your custom domain in the Cloudflare dashboard under the Worker's **Settings → Domains & Routes** if you don't want to use the `*.workers.dev` URL.

### How serving works

- Static assets (`/assets/*`, icons, `robots.txt`, `sitemap.xml`) are served **directly from Cloudflare's edge** with immutable caching — the Worker is never invoked for them.
- HTML navigations (`/`, `/movie/:id`, `/tv/:id`, `/explore/:type`, `/search`, `/person/:id`, `/mylist`, `/download-app/...`) hit `worker/index.ts`, which fetches `index.html` from the asset store and injects route-specific title/description/canonical/Open Graph tags before responding (cached 5 min + stale-while-revalidate at the edge).
- Unknown paths fall back to the SPA (`not_found_handling: "single-page-application"`).

## The fast-loading system

`src/lib/tmdb.ts` + `src/lib/cache.ts` implement a layered loader:

1. **Fresh cache** (10 min, in-memory + sessionStorage) — served instantly, zero network.
2. **Stale-while-revalidate** (up to 24 h) — expired cache is served instantly while the request revalidates quietly in the background.
3. **Request de-duplication** — concurrent identical API calls share a single network request.
4. **8 s timeout guard** — a hanging TMDB call aborts and falls back gracefully instead of blocking the UI.
5. **TMDB v3 or v4 auth** — works with either `VITE_TMDB_API_READ_ACCESS_TOKEN` (bearer) or `VITE_TMDB_API_KEY` (`api_key` param).
6. **Offline-friendly fallback catalog** — if TMDB is unreachable, the UI still renders with a built-in demo catalog.
7. **PWA precache + edge caching** — Workbox precaches the app shell, Cloudflare caches hashed assets immutably.

## Notes

- `public/app_version.json` and `public/window-app_version.json` are update manifests consumed by the Android APK and Windows EXE builds — keep them in sync with your GitHub releases.
- The Android/iOS app screenshots in `public/assets/aistudio/` are referenced by `HomeView`, `DownloadAppView`, and the PWA manifest.
