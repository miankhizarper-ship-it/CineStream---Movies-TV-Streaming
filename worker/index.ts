/**
 * CineStream Cloudflare Worker
 *
 * Serves the built SPA (dist/) from Cloudflare's edge asset store and adds
 * per-route SEO metadata (title, description, canonical, Open Graph) onto
 * HTML navigations — replicating the behavior of the previous Express
 * server, without a Node process.
 *
 * Static asset requests (JS/CSS/images/fonts/robots.txt/sitemap.xml) are
 * served directly from the edge by Cloudflare and NEVER invoke this Worker,
 * so they stay as fast as a pure static site.
 */

import { getServerRouteMeta } from '../seo-server';

interface Env {
  /** Cloudflare static-assets binding (see wrangler.jsonc "assets.binding") */
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
  /**
   * Optional canonical origin (e.g. https://cinestreams.net).
   * Set in wrangler.jsonc "vars" or as an environment variable.
   * Falls back to the incoming request origin when unset.
   */
  SITE_URL?: string;
}

const HTML_CACHE_CONTROL = 'public, max-age=300, stale-while-revalidate=86400';

/**
 * CORS policy for responses produced by this Worker (SPA HTML navigations and
 * passthrough routes). The Vidorift player embed (https://embed.vidrift.net) fetches
 * public resources from this origin cross-origin; everything served here is a
 * public GET with no credentials, so a wildcard origin is safe and covers the
 * embed origin plus any other origin the player may load from. Static assets
 * (favicon.png, js/css/images) never reach the Worker — they get the same
 * headers from public/_headers.
 */
const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Range, Content-Type, Accept, Origin',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges',
  'Access-Control-Max-Age': '86400',
};

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(CORS_HEADERS)) {
    headers.set(name, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function escapeHtmlAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Swap the default index.html metadata for route-specific SEO meta tags.
 * Pure synchronous string work — no subrequests, ~0ms overhead.
 */
function injectRouteMeta(html: string, pathname: string, origin: string): string {
  const meta = getServerRouteMeta(pathname, origin);
  const t = escapeHtmlAttr(meta.title);
  const d = escapeHtmlAttr(meta.description);
  const c = escapeHtmlAttr(meta.canonical);
  const img = escapeHtmlAttr(meta.ogImage);
  const r = escapeHtmlAttr(meta.robots);
  const ot = escapeHtmlAttr(meta.ogType);

  return html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${t}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${d}" />`)
    .replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i, `<meta name="robots" content="${r}" />`)
    .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${c}" />`)
    .replace(/<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:type" content="${ot}" />`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${t}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${d}" />`)
    .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${c}" />`)
    .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${img}" />`)
    .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${t}" />`)
    .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${d}" />`)
    .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${img}" />`);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();

    // CORS preflight for cross-origin GETs (e.g. the embedded player probing
    // public resources): answer immediately without touching the asset store.
    if (method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...CORS_HEADERS } });
    }

    // HTML navigations (SPA routes like /, /movie/123, /tv/9/watch/1/2 ...)
    // get route-specific SEO meta injected into index.html. Only GET/HEAD on
    // the worker-first routes reach this branch, so all of them are SPA pages.
    const isHtmlNavigation =
      (method === 'GET' || method === 'HEAD') &&
      !/\.[a-zA-Z0-9]+$/.test(url.pathname); // never hijack file-like paths

    if (isHtmlNavigation) {
      // NOTE: fetch "/" (the pretty URL of index.html) instead of "/index.html"
      // — the asset store 307-redirects "/index.html" to "/".
      const assetUrl = new URL('/', url.origin);
      const assetRequest = new Request(assetUrl, { method: 'GET', headers: request.headers });
      const indexResponse = await env.ASSETS.fetch(assetRequest);

      if (!indexResponse.ok) {
        return indexResponse;
      }

      const origin = env.SITE_URL || url.origin;
      const html = await indexResponse.text();
      const injected = injectRouteMeta(html, url.pathname, origin);

      const headers = new Headers(indexResponse.headers);
      headers.set('Content-Type', 'text/html; charset=utf-8');
      headers.set('Cache-Control', HTML_CACHE_CONTROL);
      headers.set('X-Content-Type-Options', 'nosniff');
      headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

      return withCors(
        new Response(method === 'HEAD' ? null : injected, {
          status: 200,
          headers,
        })
      );
    }

    // Everything else (robots.txt, sitemap.xml, stray assets, bots) is passed
    // through to the asset store untouched, with CORS headers attached.
    return withCors(await env.ASSETS.fetch(request));
  },
};
