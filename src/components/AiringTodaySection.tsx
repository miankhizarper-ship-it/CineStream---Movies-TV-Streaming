import React, { useEffect, useRef, useState } from 'react';
import { ThumbsUp, Tv, ChevronRight } from 'lucide-react';
import { tmdb, TMDBMedia, getImageUrl } from '../lib/tmdb';
import { AppLink } from './AppLink';

/* ────────────────────────────────────────────────────────────────────────────
 * Home page "Airing Today" section (TMDB /tv/airing_today).
 *
 * Layout mirrors the reference UI: a multi-column grid where every column
 * stacks 3 compact cards (12 shows → 4 columns × 3 rows on desktop, 2 columns
 * on small screens, 1 on phones). Each card shows the poster thumbnail, the
 * title, a green "CC" badge with the show's episode count (lazy-loaded from
 * /tv/{id} details), a blue likes badge (TMDB vote count), and a TV type tag.
 * Episode counts are fetched in one small background batch after the list is
 * rendered so the section paints instantly and stays light.
 * ──────────────────────────────────────────────────────────────────────────── */

const AIRING_LIST_SIZE = 12;

function formatCompactCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 1000) {
    const k = value / 1000;
    return `${k >= 100 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(Math.round(value));
}

export const AiringTodaySection: React.FC = () => {
  const [shows, setShows] = useState<TMDBMedia[]>([]);
  const [episodeCounts, setEpisodeCounts] = useState<Map<number, number>>(new Map());

  // Load the airing-today list first — the section renders as soon as it lands.
  useEffect(() => {
    let isMounted = true;
    async function loadAiringToday() {
      try {
        const res = await tmdb.getAiringTodayTV(1);
        if (!isMounted) return;
        const list = (res.results || []).filter((s) => s.poster_path).slice(0, AIRING_LIST_SIZE);
        setShows(list);
      } catch {
        // TMDB offline → section simply stays hidden.
      }
    }
    loadAiringToday();
    return () => {
      isMounted = false;
    };
  }, []);

  // After the list paints, lazily fetch each show's details in one batch to
  // fill the green "CC" episode-count badges (cached, non-blocking).
  const badgesLoadedRef = useRef(false);
  useEffect(() => {
    if (shows.length === 0 || badgesLoadedRef.current) return;
    badgesLoadedRef.current = true;
    let isMounted = true;

    const fetchEpisodeCounts = async () => {
      try {
        const detailsList = await Promise.all(
          shows.map((show) =>
            tmdb
              .getTVDetails(show.id)
              .then((d) => ({ id: Number(show.id), count: d.number_of_episodes || 0 }))
              .catch(() => ({ id: Number(show.id), count: 0 }))
          )
        );
        if (!isMounted) return;
        setEpisodeCounts(new Map(detailsList.map((d) => [d.id, d.count])));
      } catch {
        // Badges just stay hidden if the batch fails.
      }
    };

    // Defer behind the browser's idle window so the home page paints first.
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(fetchEpisodeCounts, { timeout: 4000 });
      return () => {
        isMounted = false;
        window.cancelIdleCallback(id);
      };
    }
    const timer = window.setTimeout(fetchEpisodeCounts, 2500);
    return () => {
      isMounted = false;
      window.clearTimeout(timer);
    };
  }, [shows]);

  if (shows.length === 0) return null;

  return (
    <section aria-label="TV series airing today" className="relative my-6 sm:my-7 md:my-8 px-4 sm:px-6 md:px-12 cv-auto">
      <div className="flex items-center justify-between mb-3.5">
        <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
          <span className="w-1.5 h-4 sm:h-5 bg-[#e50914] rounded-full inline-block" />
          Airing Today
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-[9px] font-bold uppercase tracking-wider text-emerald-400">
            <span className="w-1 h-1 rounded-full bg-emerald-400 animate-pulse" />
            Live
          </span>
        </h2>
      </div>

      {/* Multi-column grid — 3 compact cards per column (4 columns on xl) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 sm:gap-x-5 gap-y-2.5">
        {shows.map((show) => {
          const episodeCount = episodeCounts.get(Number(show.id)) || 0;
          return (
            <AppLink
              key={show.id}
              to={`/tv/${show.id}`}
              className="group flex items-center gap-2.5 rounded-xl bg-[#101119] border border-white/[0.06] hover:border-[#e50914]/50 hover:bg-[#12141d] p-2 active:scale-[0.98] transition-all"
              aria-label={`${show.name || 'TV series'} details`}
            >
              {/* Poster thumbnail */}
              <div className="relative w-12 h-16 sm:w-14 sm:h-[4.7rem] shrink-0 rounded-lg overflow-hidden bg-[#181a26] border border-white/10">
                <img
                  src={getImageUrl(show.poster_path, 'w92')}
                  alt=""
                  width={92}
                  height={138}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
              </div>

              {/* Title + badges */}
              <div className="min-w-0 flex-1 flex flex-col gap-1">
                <h3 className="text-xs font-bold text-white leading-snug line-clamp-2 group-hover:text-rose-400 transition-colors">
                  {show.name || show.original_name || 'Untitled Series'}
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Green CC badge — episode count (lazy-loaded) */}
                  {episodeCount > 0 && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-400 tabular-nums">
                      <span aria-hidden="true">CC</span>
                      <span>{episodeCount}</span>
                    </span>
                  )}
                  {/* Blue likes badge — TMDB vote count */}
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-[10px] font-bold text-sky-400 tabular-nums">
                    <ThumbsUp className="w-2.5 h-2.5 fill-sky-400" />
                    <span>{formatCompactCount(show.vote_count || 0)}</span>
                  </span>
                  {/* TV type tag */}
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    <Tv className="w-2.5 h-2.5" />
                    <span>TV</span>
                  </span>
                </div>
              </div>
            </AppLink>
          );
        })}
      </div>

      {/* View more link */}
      <div className="flex justify-end mt-3">
        <AppLink
          to="/explore/tv"
          className="inline-flex items-center gap-1 text-xs font-bold text-sky-400 hover:text-sky-300 transition-colors"
        >
          <span>View more</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </AppLink>
      </div>
    </section>
  );
};
