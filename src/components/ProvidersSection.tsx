import React, { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { tmdb, getImageUrl } from '../lib/tmdb';
import { AppLink } from './AppLink';

/* ────────────────────────────────────────────────────────────────────────────
 * Home page "Streaming Providers" section (small icon logos).
 *
 * Renders the major streaming platforms as small TMDB logo tiles. Logos come
 * from TMDB's /watch/providers/{movie|tv} endpoint (matched against the curated
 * provider list used by the Explore page filters), so each tile links straight
 * into a pre-filtered Explore view via ?provider={id}. If TMDB is unreachable
 * or a logo is missing, the tile gracefully falls back to a colored initial
 * chip so the section always renders.
 * ──────────────────────────────────────────────────────────────────────────── */

interface CuratedProvider {
  /** Explore filter id — must match STREAMING_PROVIDERS ids in ExploreView. */
  id: string;
  name: string;
  /** First TMDB watch-provider id (used to look up the logo). */
  tmdbId: number;
  /** Accent color for the fallback initial chip. */
  accent: string;
}

const CURATED_PROVIDERS: CuratedProvider[] = [
  { id: 'netflix', name: 'Netflix', tmdbId: 8, accent: 'bg-[#e50914]' },
  { id: 'prime', name: 'Prime Video', tmdbId: 9, accent: 'bg-sky-600' },
  { id: 'disney', name: 'Disney+', tmdbId: 337, accent: 'bg-blue-700' },
  { id: 'hbo', name: 'Max', tmdbId: 1899, accent: 'bg-purple-600' },
  { id: 'hulu', name: 'Hulu', tmdbId: 15, accent: 'bg-emerald-500' },
  { id: 'apple', name: 'Apple TV+', tmdbId: 350, accent: 'bg-slate-300' },
  { id: 'paramount', name: 'Paramount+', tmdbId: 531, accent: 'bg-blue-500' },
];

export const ProvidersSection: React.FC = () => {
  // Map of TMDB provider id → logo path, filled once from TMDB.
  const [logoMap, setLogoMap] = useState<Map<number, string>>(new Map());

  useEffect(() => {
    let isMounted = true;

    async function loadProviderLogos() {
      try {
        // Movie + TV catalogs merged, so every curated provider resolves.
        const [movieRes, tvRes] = await Promise.all([
          tmdb.getWatchProviders('movie').catch(() => ({ results: [] })),
          tmdb.getWatchProviders('tv').catch(() => ({ results: [] })),
        ]);

        if (!isMounted) return;

        const map = new Map<number, string>();
        [...(movieRes.results || []), ...(tvRes.results || [])].forEach((provider) => {
          if (provider.provider_id && provider.logo_path) {
            map.set(provider.provider_id, provider.logo_path);
          }
        });
        setLogoMap(map);
      } catch {
        // Keep the fallback initial chips — the section stays functional.
      }
    }

    loadProviderLogos();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <section aria-label="Browse by streaming provider" className="relative my-6 sm:my-7 md:my-8 px-4 sm:px-6 md:px-12 cv-auto">
      <div className="flex items-center justify-between mb-3.5">
        <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
          <span className="w-1.5 h-4 sm:h-5 bg-[#e50914] rounded-full inline-block" />
          Streaming Providers
        </h2>
        <AppLink
          to="/explore/movie"
          className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Explore All</span>
        </AppLink>
      </div>

      <div className="flex gap-2.5 sm:gap-3.5 overflow-x-auto overscroll-x-contain scrollbar-none py-1.5 px-0.5">
        {CURATED_PROVIDERS.map((provider) => {
          const logoPath = logoMap.get(provider.tmdbId);
          return (
            <AppLink
              key={provider.id}
              to={`/explore/movie?provider=${provider.id}`}
              aria-label={`Browse ${provider.name} titles`}
              title={`Browse ${provider.name} titles`}
              className="group shrink-0 w-20 sm:w-24 flex flex-col items-center gap-1.5 rounded-2xl bg-[#101119] border border-white/[0.08] hover:border-[#e50914]/50 px-2 py-3 active:scale-95 transition-all"
            >
              {/* Small provider icon logo (TMDB w92) with graceful fallback */}
              <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-black/60 border border-white/10 flex items-center justify-center overflow-hidden">
                {logoPath ? (
                  <img
                    src={getImageUrl(logoPath, 'w92')}
                    alt=""
                    width={92}
                    height={92}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className="w-full h-full object-contain p-1 group-hover:scale-110 transition-transform"
                  />
                ) : (
                  <span
                    className={`w-full h-full flex items-center justify-center text-lg font-extrabold text-white/90 ${provider.accent}`}
                  >
                    {provider.name.charAt(0)}
                  </span>
                )}
              </div>
              <span className="text-[10px] sm:text-[11px] font-semibold text-slate-300 group-hover:text-white transition-colors text-center leading-tight line-clamp-1 w-full truncate">
                {provider.name}
              </span>
            </AppLink>
          );
        })}
      </div>
    </section>
  );
};
