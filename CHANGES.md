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


## Vidrift v2 — Site Updates (2026-12-30)

Applied on top of the cinestream-vidrift build (vidrift embed + player
recovery system + Coming Soon/Upcoming logic):

1. **Google tag (GTM) — new container `GTM-T2T2NVNB`**
   - `index.html`: replaced the previous tag (GTM-NQRLQNSJ) with the new
     Google tag exactly as provided, immediately after `<head>`; still exactly
     one Google tag site-wide (SPA — the single head covers every route).

2. **Coming Soon details pages**
   - `src/views/DetailsView.tsx`: unreleased titles (future release/air date)
     no longer render the Seasons & Episodes section — no episodes exist yet.
     The Coming Soon locked CTA stays, and the new Trailer button still works.

3. **Trailer popup player**
   - New `src/components/TrailerModal.tsx`: 16:9 YouTube embed
     (youtube-nocookie) sourced from TMDB `/movie|tv/{id}/videos`, ESC/backdrop
     close, scroll lock, audio stops on close (iframe unmounts).
   - `src/views/DetailsView.tsx`: small "Trailer" button beside the action
     buttons; picks official Trailer > Trailer > Teaser > Clip from the
     appended videos list, falls back to the dedicated videos endpoint, and
     toasts when no trailer exists.

4. **About / Privacy Policy / Terms pages + sitemap**
   - New `src/views/LegalPagesView.tsx` (AboutView, PrivacyPolicyView,
     TermsOfServiceView) with full per-page SEOHead metadata.
   - `src/context/RouterContext.tsx`: `about` / `privacy` / `terms` route
     types + path parsing + hash-route regex.
   - `src/App.tsx`: lazy-mounted legal routes (about/privacy/terms), hero-type
     layout group so the pages clear the fixed navbar.
   - `src/components/Footer.tsx`: new "Company & Legal" column (About,
     Privacy, Terms), bottom bar links, corrected player label (Vidrift).
   - `seo-server.ts` + `public/sitemap.xml`: route metadata and sitemap
     entries for `/about`, `/privacy`, `/terms` (sitemap now 59 URLs).

5. **Streaming Providers section (home)**
   - New `src/components/ProvidersSection.tsx`: small TMDB provider logo
     tiles (Netflix, Prime Video, Disney+, Max, Hulu, Apple TV+, Paramount+)
     fetched from `/watch/providers/{movie,tv}` (US region) with colored
     initial-chip fallback; each tile deep-links Explore via `?provider={id}`.
   - `src/lib/tmdb.ts`: `WatchProvider` type + `tmdb.getWatchProviders()`.
   - `src/views/ExploreView.tsx`: initializes the provider filter from
     `?provider=` so the tiles land on a pre-filtered grid.

6. **Airing Today section (home)**
   - New `src/components/AiringTodaySection.tsx`: TMDB `/tv/airing_today`,
     12 shows in a multi-column grid (3 compact cards per column — 4 columns
     on desktop, 2 on small screens, 1 on phones). Each card: poster thumbnail,
     title, green "CC" episode-count badge (lazy batch details fetch behind
     requestIdleCallback), blue likes badge (vote count, compact 1.2K
     formatting), TV tag, and a "View more >" link to /explore/tv.
   - `src/views/HomeView.tsx`: mounts the new sections (providers after
     Trending Today, airing today after Top Rated TV Series).

Verified: `npx tsc --noEmit` clean, `npm run build` OK.
