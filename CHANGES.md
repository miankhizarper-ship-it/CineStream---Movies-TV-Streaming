# CineStream — Cleanup & Cloudflare Workers Migration Notes

Date: 2026-11-27

This document lists everything that was removed, fixed, or added to make the
project production-ready for Cloudflare Workers deployment.

## 1. Removed files

### Ghost option ("Phantom Ghost" easter-egg widget) — fully removed
- `ghost.json`, `public/ghost.json`, `src/data/ghost.json` (config data)
- `src/lib/ghostConfig.ts` (config store + hook)
- `src/components/PhantomGhost.tsx` (777-line floating-ghost component)
- All references removed from `src/App.tsx` (lazy import, deferred mount
  effect, render block) — verified with a project-wide grep

### Dead code (no references anywhere in the project)
- `src/components/HeroCarousel.tsx`
- `src/components/Top10Row.tsx`
- `src/components/BackToTop.tsx`
- `src/components/KeyboardShortcutsModal.tsx`

### Obsolete platform configs & servers (replaced by Cloudflare Worker)
- `server.ts`, `server.js` (Express servers for Cloud Run/Node hosting)
- `netlify.toml` (Netlify deploy config)
- `vercel.json` (Vercel deploy config)
- `.aistudio/` directory (AI Studio planning artifacts)
- `metadata.json` (AI Studio app metadata)
- `app_version.json`, `window-app_version.json` at repo root (duplicates of
  the deployed copies in `public/`)

### Unused assets & AI Studio docs
- `public/assets/aistudio/anilist-api-docs_fa4877d3.txt`
- `public/assets/aistudio/fmov-Docs_0a91ca8f.md`
- `public/assets/aistudio/window-app_version_729bdfb4.json`
- `public/assets/aistudio/image_41bddb50.png`, `image_6df56c45.png`, `image_e8870f8e.png` (unreferenced images)
- `public/manifest.json`, `public/manifest.webmanifest` (duplicates — the
  PWA manifest is now generated solely from `vite.config.ts`)
- `dev-dist/` (generated at dev time; already gitignored)

### Unused npm dependencies (faster installs & builds)
- `axios`, `@google/genai`, `express`, `dotenv` (runtime — all unused)
- `@types/express`, `tsx`, `sharp`, `esbuild`, `autoprefixer` (dev — all unused)
- Added: `wrangler` (dev dependency, for deploy)

## 2. Fast-loading system fixes

### `src/lib/cache.ts` — two-tier TTL cache
- Fresh window (10 min): served instantly, zero network.
- NEW stale window (24 h): expired cache is served instantly while the data
  revalidates silently in the background (stale-while-revalidate).

### `src/lib/tmdb.ts` — resilient fetch layer
- NEW v3 `api_key` support: previously only the v4 bearer token was used, so
  deployments with `VITE_TMDB_API_KEY` failed every call and silently fell
  back to demo data. Both credential types now work.
- NEW 8-second timeout guard (`AbortController`) — a hanging TMDB request can
  no longer block the UI.
- NEW in-flight request de-duplication — concurrent identical API calls share
  one network request.
- NEW stale-cache last-resort: on network failure, expired cache is preferred
  over the offline demo catalog.
- Fixed 5 broken fallback poster/backdrop paths (pointed to screenshots that
  do not exist in `public/assets/aistudio/`).

### Broken image references fixed
- `src/views/DownloadAppView.tsx` (Android screenshot paths + og:image)
- `src/views/HomeView.tsx` (app-preview screenshot paths)
- Portrait screenshots (`Instant Multi-Search.webp`, `Ultra HD Video Player.webp`)
  kept where they exist; missing ones mapped to their landscape equivalents.

### Build performance
- Vendor chunk splitting extended (`motion`, `fuse`, `scheduler` split out of
  the main bundle) → better long-term caching and smaller initial JS.

## 3. Cloudflare Workers deployment (new)

- `worker/index.ts` — small (2.3 KiB gzip) Worker that serves the SPA and
  injects per-route SEO meta (title, description, canonical, Open Graph,
  robots) on HTML navigations — replaces the old Express server logic.
- `wrangler.jsonc` — `main` worker entry, `ASSETS` binding, SPA fallback, and
  `run_worker_first` for the SPA routes (required: navigation requests would
  otherwise bypass the Worker entirely and skip SEO injection).
- `public/_headers` — edge caching: immutable 1-year cache for hashed
  `/assets/*`, 7-day cache for icons, `no-cache` for `sw.js`, plus baseline
  security headers on everything.
- `package.json` — new scripts: `npm run deploy` (build + wrangler deploy)
  and `npm run cf:dev` (local Workers runtime test); removed Node-server scripts.
- `README.md` — rewritten for the cleaned-up Cloudflare setup.
- `.env.example` — updated (Gemini/AI Studio entries removed).
- `.gitignore` — added `.wrangler/` and `.dev.vars`.

## 4. Kept (important for version control / product function)

- `.gitignore`, `README.md`, `bun.lock`, `package-lock.json`, `tsconfig.json`,
  `vite.config.ts`, `wrangler.jsonc`, `.env.example`
- `seo-server.ts` (shared by the Vite build for robots/sitemap generation and
  by the Worker for route meta)
- `public/app_version.json` & `public/window-app_version.json` (update
  manifests consumed by the Android APK / Windows EXE builds)
- `clerk-email-template.re-html` (Clerk dashboard email template)
- All used app screenshots and PWA icons

## 5. Verification performed

- `npm install` — clean install (491 packages)
- `npx tsc --noEmit` — zero type errors (including the Worker)
- `npm run build` — production build OK (289 PWA-precache entries, sitemap
  with 56 URLs, robots.txt, manifest generated)
- `npx wrangler dev` (local Workers runtime) — verified:
  - SEO meta injection on `/movie/:id`, `/tv/:id`, `/explore/:type`,
    `/search`, `/person/:id`, `/mylist` (noindex), `/download-app/windows`
  - Static assets served directly with immutable caching (Worker bypassed)
  - `robots.txt`, `sitemap.xml`, `manifest.webmanifest`,
    `app_version.json` served correctly
  - `_headers` rules applied (icons, sw.js, security headers)
- `npx wrangler deploy --dry-run` — config validated: 308 asset files,
  Worker bundle 7.65 KiB (2.27 KiB gzip)
