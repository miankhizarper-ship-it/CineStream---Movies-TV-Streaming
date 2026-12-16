import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Tv,
  Server,
  Check,
  Bookmark,
  List,
  X,
  Play,
  Lightbulb,
  Film,
  EyeOff,
  Settings,
  Subtitles,
  HelpCircle,
  Radio,
  Sparkles,
  Smartphone,
  Tv2,
  Sliders,
  Palette,
  RefreshCw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { tmdb, MediaDetails, TVSeasonDetails, getImageUrl, getBackdropUrl } from '../lib/tmdb';
import { useWatchHistory } from '../hooks/useWatchHistory';
import { useBookmarks } from '../hooks/useBookmarks';
import { useRouter } from '../context/RouterContext';
import { useToast } from '../context/ToastContext';
import { SEOHead } from '../components/SEOHead';
import { AppLink } from '../components/AppLink';
import { getOrigin, truncateDescription } from '../lib/seo';

interface WatchPlayerViewProps {
  id: string;
  mediaType: 'movie' | 'tv' | 'anime';
  season?: string;
  episode?: string;
}

interface ServerOption {
  id: string;
  name: string;
  badge: string;
  desc: string;
}

const SERVERS: ServerOption[] = [
  { id: 'auto', name: 'Auto Failover', badge: 'Smart', desc: 'Automatic client-side failover without reloading' },
  { id: 'vector', name: 'Vector HD', badge: '1080p', desc: 'Primary global high-speed edge' },
  { id: 'core', name: 'Core Server', badge: 'Stable', desc: 'Ultra-reliable resilient node' },
  { id: 'valence', name: 'Valence Multi', badge: 'Multi-Sub', desc: 'Multi-source bandwidth mirror' },
  { id: '4kstream', name: '4K Ultra HD', badge: '2160p', desc: 'Ultra HD 2160p direct stream' },
  { id: 'apex', name: 'Apex Edge', badge: 'Mirror', desc: 'Low-latency edge relay' },
  { id: 'pulse', name: 'Pulse Node', badge: 'Fast', desc: 'Real-time fallback stream' },
];

const COLOR_PRESETS = [
  { id: 'e50914', name: 'CineStream Red', hex: '#e50914' },
  { id: '14b8a6', name: 'Cyber Teal', hex: '#14b8a6' },
  { id: 'f59e0b', name: 'Golden Amber', hex: '#f59e0b' },
  { id: '06b6d4', name: 'Electric Cyan', hex: '#06b6d4' },
  { id: '8b5cf6', name: 'Neon Violet', hex: '#8b5cf6' },
];

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds < 0) return '0:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export const WatchPlayerView: React.FC<WatchPlayerViewProps> = ({
  id,
  mediaType,
  season: initialSeason = '1',
  episode: initialEpisode = '1',
}) => {
  const { navigate } = useRouter();
  const { addOrUpdateHistory, updateProgress, getHistoryItem } = useWatchHistory();
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const { showToast } = useToast();

  const historyMediaType: 'movie' | 'tv' = mediaType === 'movie' ? 'movie' : 'tv';

  const [details, setDetails] = useState<MediaDetails | null>(null);
  const [currentSeason, setCurrentSeason] = useState<number>(Number(initialSeason) || 1);
  const [currentEpisode, setCurrentEpisode] = useState<number>(Number(initialEpisode) || 1);
  const [seasonData, setSeasonData] = useState<TVSeasonDetails | null>(null);

  // Player UI states
  const [episodeDrawerOpen, setEpisodeDrawerOpen] = useState(false);
  const [settingsDrawerOpen, setSettingsDrawerOpen] = useState(false);
  const [gesturesModalOpen, setGesturesModalOpen] = useState(false);
  const [subtitlesHelpOpen, setSubtitlesHelpOpen] = useState(false);
  const [theaterMode, setTheaterMode] = useState(false);
  const [seasonMenuOpen, setSeasonMenuOpen] = useState(false);
  const seasonMenuRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // ── Embed Recovery ──────────────────────────────────────────────────────
  // The embed is cross-origin, so a failed load shows the browser's broken
  // frame state that we cannot inspect — and the browser can cache that
  // state until the iframe URL or key changes. The embed signals readiness
  // by posting vidrift:* messages; if nothing arrives within the watchdog
  // window, the frame is presumed broken and remounted with a fresh React
  // key + a cache-busting _retry query param (max 2 auto-retries per
  // content load). The "Reload Player" button gives an unlimited manual
  // budget at any time.
  const EMBED_WATCHDOG_MS = 8000;
  const EMBED_MAX_AUTO_RETRIES = 2;
  const [reloadNonce, setReloadNonce] = useState(0);
  const [autoRetries, setAutoRetries] = useState(0);
  const autoRetriesRef = useRef(0);
  const embedAliveRef = useRef(false);
  const watchdogRef = useRef<number | null>(null);

  // Playback & Resume State
  // resumeTime is initialized SYNCHRONOUSLY from saved progress so the FIRST iframe
  // src already carries the resume timestamp. Setting it after mount (old behavior)
  // changed the src string post-paint and hard-reloaded the stream on every resume.
  const [resumeTime, setResumeTime] = useState<number | null>(() => {
    const existing = getHistoryItem(
      Number(id),
      historyMediaType,
      historyMediaType === 'tv' ? Number(initialSeason) || 1 : undefined,
      historyMediaType === 'tv' ? Number(initialEpisode) || 1 : undefined
    );
    return existing?.currentTime && existing.currentTime > 15 ? existing.currentTime : null;
  });
  const [playbackPosition, setPlaybackPosition] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const positionRef = useRef<number>(0);
  const durationRef = useRef<number>(0);

  // Auto Up-Next transition state
  const [upNextCountdown, setUpNextCountdown] = useState<number | null>(null);

  // Player Configuration Preferences (saved to localStorage)
  const [server, setServer] = useState<string>(() => {
    return localStorage.getItem('vidrift_server') || 'auto';
  });
  const [accentColor, setAccentColor] = useState<string>(() => {
    return localStorage.getItem('vidrift_color') || 'e50914';
  });
  const [autoplayNextEpisode, setAutoplayNextEpisode] = useState<boolean>(() => {
    return localStorage.getItem('vidrift_autoplay_next') !== 'false';
  });
  const [upNextOverlay, setUpNextOverlay] = useState<boolean>(() => {
    return localStorage.getItem('vidrift_overlay') === 'true';
  });
  const [showWatermark, setShowWatermark] = useState<boolean>(() => {
    return localStorage.getItem('vidrift_watermark') !== 'false';
  });
  const [inPlayerEpisodeSelector, setInPlayerEpisodeSelector] = useState<boolean>(() => {
    return localStorage.getItem('vidrift_ep_selector') !== 'false';
  });
  const [animeMode, setAnimeMode] = useState<boolean>(false);

  // AniList id resolution for the Vidorift anime route (/embed/anilist/...).
  // Vidorift's anime routes are AniList-based, so the TMDB title is mapped to
  // an AniList id via the public AniList GraphQL API, cached per TMDB id.
  const [anilistId, setAnilistId] = useState<number | null>(null);
  useEffect(() => {
    if (mediaType !== 'anime' && !animeMode) return;
    const name = details?.title || details?.name;
    if (!name) return;
    let cancelled = false;
    const resolve = async () => {
      const cacheKey = `vidrift_anilist_${id}`;
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        if (!cancelled) setAnilistId(Number(cached));
        return;
      }
      try {
        const res = await fetch('https://graphql.anilist.co', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: `query ($search: String) {
              Page(perPage: 5) {
                media(search: $search, type: ANIME) {
                  id
                  format
                  title { romaji english native }
                }
              }
            }`,
            variables: { search: name },
          }),
        });
        const json = await res.json();
        const media: Array<{ id: number; format?: string }> = json?.data?.Page?.media || [];
        // AniList splits seasons into separate entries and the TMDB season
        // title usually matches its AniList entry; prefer TV format matches.
        const match = media.find((m) => m.format === 'TV') || media[0];
        if (match?.id && !cancelled) {
          setAnilistId(match.id);
          sessionStorage.setItem(cacheKey, String(match.id));
        }
      } catch {
        // Resolution failed — buildPlayerUrl falls back to the /tv/ route
        // (Vidorift anime is TV under the hood, TMDB ids work there).
      }
    };
    resolve();
    return () => {
      cancelled = true;
    };
  }, [mediaType, animeMode, id, details]);
  // Player gate: the iframe must not mount until the anime-engine check has settled.
  // animeMode flips after details load; mounting earlier would load /embed/series/
  // first and then HARD-RELOAD the stream when the key switches to /embed/anime/.
  const [playerGateOpen, setPlayerGateOpen] = useState<boolean>(false);

  // Update refs when state changes
  useEffect(() => {
    positionRef.current = playbackPosition;
  }, [playbackPosition]);

  // Safety valve: never keep the player gate closed longer than 2.5s
  useEffect(() => {
    const t = setTimeout(() => setPlayerGateOpen(true), 2500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);

  // Sync seasons/episodes when props change
  useEffect(() => {
    setCurrentSeason(Number(initialSeason) || 1);
    setCurrentEpisode(Number(initialEpisode) || 1);
    setUpNextCountdown(null);
  }, [initialSeason, initialEpisode]);

  // Close the season dropdown on outside click / Escape
  useEffect(() => {
    if (!seasonMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (seasonMenuRef.current && !seasonMenuRef.current.contains(e.target as Node)) {
        setSeasonMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSeasonMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [seasonMenuOpen]);

  // Load media details
  useEffect(() => {
    let isMounted = true;
    async function loadDetails() {
      try {
        const data =
          mediaType === 'tv'
            ? await tmdb.getTVDetails(id)
            : await tmdb.getMovieDetails(id);
        if (isMounted) {
          setDetails(data);
          if (mediaType === 'movie' && data.runtime) {
            setDuration(data.runtime * 60);
          }
          // Detect anime from genres (Animation = 16) and Japanese language
          const isAnime =
            data.genres?.some((g) => g.id === 16 || g.name.toLowerCase() === 'animation') &&
            ((data as any).original_language === 'ja' || data.name?.toLowerCase().includes('anime'));
          if (isAnime) {
            setAnimeMode(true);
          }
        }
      } catch (err) {
        console.error('Failed to load player details:', err);
      } finally {
        // Open the player gate regardless of outcome so a failing/slow TMDB
        // response can never leave the stream permanently hidden.
        if (isMounted) setPlayerGateOpen(true);
      }
    }
    loadDetails();
    return () => {
      isMounted = false;
    };
  }, [id, mediaType]);

  // Load TV Season details if TV series
  useEffect(() => {
    if (mediaType !== 'tv') return;
    let isMounted = true;

    async function loadSeason() {
      try {
        const sData = await tmdb.getTVSeason(id, currentSeason);
        if (isMounted) {
          setSeasonData(sData);
          const ep = sData.episodes?.find((e) => e.episode_number === currentEpisode);
          if (ep?.runtime) {
            setDuration(ep.runtime * 60);
          } else if (details?.episode_run_time?.[0]) {
            setDuration(details.episode_run_time[0] * 60);
          } else {
            setDuration(45 * 60);
          }
        }
      } catch (err) {
        console.error('Failed to load season data for player:', err);
      }
    }
    loadSeason();
    return () => {
      isMounted = false;
    };
  }, [id, mediaType, currentSeason, currentEpisode, details]);

  // Check saved progress and restore last timestamp automatically (Session Recovery)
  const hasResumedRef = useRef(false);

  useEffect(() => {
    hasResumedRef.current = false;
  }, [id, mediaType, currentSeason, currentEpisode]);

  useEffect(() => {
    if (hasResumedRef.current) return;
    hasResumedRef.current = true;

    const numericId = Number(id);
    const existing = getHistoryItem(
      numericId,
      historyMediaType,
      historyMediaType === 'tv' ? currentSeason : undefined,
      historyMediaType === 'tv' ? currentEpisode : undefined
    );

    if (existing && existing.currentTime && existing.currentTime > 15) {
      setResumeTime(existing.currentTime);
      setPlaybackPosition(existing.currentTime);
      if (existing.duration && existing.duration > 0) {
        setDuration(existing.duration);
      }
      showToast(
        `Auto-resumed from ${formatTime(existing.currentTime)} (${existing.progress || 0}%)`,
        'info'
      );
    } else {
      setResumeTime(null);
      setPlaybackPosition(0);
    }
  }, [id, mediaType, historyMediaType, currentSeason, currentEpisode, getHistoryItem, showToast]);

  // Ensure item exists in history immediately on viewing (deferred to prevent render-phase state update)
  useEffect(() => {
    if (!details) return;
    const title = details.title || details.name || 'Untitled';
    const timer = setTimeout(() => {
      addOrUpdateHistory({
        id: details.id,
        media_type: historyMediaType,
        title,
        poster_path: details.poster_path,
        backdrop_path: details.backdrop_path,
        season: historyMediaType === 'tv' ? currentSeason : undefined,
        episode: historyMediaType === 'tv' ? currentEpisode : undefined,
        currentTime: playbackPosition,
        duration: duration,
      });
    }, 50);
    return () => clearTimeout(timer);
  }, [details, mediaType, historyMediaType, currentSeason, currentEpisode, addOrUpdateHistory]);

  const currentEpisodesList = seasonData?.episodes || [];
  const currentEpIndex = currentEpisodesList.findIndex(
    (e) => e.episode_number === currentEpisode
  );
  const hasPrev = currentEpIndex > 0;
  const hasNext =
    currentEpIndex >= 0 && currentEpIndex < currentEpisodesList.length - 1;

  const goToEpisode = useCallback(
    (epNum: number) => {
      setCurrentEpisode(epNum);
      setEpisodeDrawerOpen(false);
      setUpNextCountdown(null);
      if (mediaType === 'anime') {
        navigate(`/watch/anime/${id}/${currentSeason}/${epNum}`);
      } else {
        navigate(`/watch/tv/${id}/${currentSeason}/${epNum}`);
      }
      showToast(`Loaded Episode ${epNum}`, 'info');
    },
    [id, mediaType, currentSeason, navigate, showToast]
  );

  const handleNextEpisode = useCallback(() => {
    if (hasNext) {
      goToEpisode(currentEpisodesList[currentEpIndex + 1].episode_number);
    }
  }, [hasNext, currentEpisodesList, currentEpIndex, goToEpisode]);

  const handlePrevEpisode = useCallback(() => {
    if (hasPrev) {
      goToEpisode(currentEpisodesList[currentEpIndex - 1].episode_number);
    }
  }, [hasPrev, currentEpisodesList, currentEpIndex, goToEpisode]);

  // ── Embed readiness + watchdog ───────────────────────────────────────────
  // Any postMessage from an allowed embed origin proves the mounted frame is
  // alive and running; the first one cancels the pending watchdog.
  const markEmbedAlive = useCallback(() => {
    if (embedAliveRef.current) return;
    embedAliveRef.current = true;
    if (watchdogRef.current) {
      clearTimeout(watchdogRef.current);
      watchdogRef.current = null;
    }
  }, []);

  // Identity of the current embed mount. The iframe React key AND the
  // watchdog effect both derive from this single string, so they stay in
  // lockstep: any part changing remounts the frame and re-arms the watchdog
  // with a full fresh window.
  const embedKey = [
    id,
    mediaType,
    currentSeason,
    currentEpisode,
    anilistId ?? 'na',
    server,
    accentColor,
    animeMode,
    showWatermark,
    upNextOverlay,
    `r${reloadNonce}`,
  ].join('-');

  // Fresh recovery budget whenever the content changes — retry counters are
  // per content load (movie / season / episode / type), never carried across.
  const resetEmbedRecovery = () => {
    autoRetriesRef.current = 0;
    setAutoRetries(0);
  };
  useEffect(() => {
    resetEmbedRecovery();
    setReloadNonce(0);
  }, [id, mediaType, currentSeason, currentEpisode]);

  // Watchdog: if the mounted embed has not signaled readiness via postMessage
  // within the window, remount it (new key + _retry cache-buster) up to
  // EMBED_MAX_AUTO_RETRIES times. Cleanup clears the pending timer on every
  // re-arm and on unmount.
  useEffect(() => {
    if (!playerGateOpen) return;
    embedAliveRef.current = false;
    if (watchdogRef.current) clearTimeout(watchdogRef.current);
    watchdogRef.current = window.setTimeout(() => {
      watchdogRef.current = null;
      if (embedAliveRef.current) return;
      const next = autoRetriesRef.current + 1;
      if (next > EMBED_MAX_AUTO_RETRIES) return;
      autoRetriesRef.current = next;
      setAutoRetries(next);
      showToast(
        `Embed not responding — reloading player (attempt ${next}/${EMBED_MAX_AUTO_RETRIES})`,
        'info'
      );
      setReloadNonce((n) => n + 1);
    }, EMBED_WATCHDOG_MS);
    return () => {
      if (watchdogRef.current) {
        clearTimeout(watchdogRef.current);
        watchdogRef.current = null;
      }
    };
  }, [playerGateOpen, embedKey, showToast]);

  // Manual one-click recovery: fresh auto-retry budget + cache-busted
  // remount. Content state (movie / season / episode) is untouched, so
  // playback resumes from saved progress.
  const handleManualReload = () => {
    resetEmbedRecovery();
    setReloadNonce((n) => n + 1);
    showToast('Reloading player...', 'info');
  };

  // Vidorift postMessage API Handler (https://vidrift.net/docs)
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      try {
        // Only accept messages from the Vidorift embed origins (.net is the
        // current host; legacy .in serves the same player and messages).
        if (!/^https:\/\/embed\.vidrift\.(net|in)$/.test(event.origin)) return;
        // Anything the embed posts proves the frame loaded and is running —
        // stop the recovery watchdog for this mount.
        markEmbedAlive();
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (!data || typeof data.type !== 'string' || !data.type.startsWith('vidrift:')) return;

        const commitProgress = (cur: number, dur?: number) => {
          setPlaybackPosition(cur);
          if (dur && dur > 0) setDuration(Math.floor(dur));
          updateProgress(
            Number(id),
            historyMediaType,
            cur,
            dur && dur > 0 ? Math.floor(dur) : durationRef.current,
            historyMediaType === 'tv' ? currentSeason : undefined,
            historyMediaType === 'tv' ? currentEpisode : undefined
          );
        };

        switch (data.type) {
          case 'vidrift:progress':
            // Every 5s while playing; carries currentTime/duration plus
            // tmdbId/mediaType/season/episode.
            if (typeof data.currentTime === 'number') {
              commitProgress(Math.floor(data.currentTime), data.duration);
            }
            break;
          case 'vidrift:paused':
          case 'vidrift:unpaused':
            if (typeof data.currentTime === 'number') {
              commitProgress(Math.floor(data.currentTime), data.duration);
            }
            break;
          case 'vidrift:state':
            if (typeof data.duration === 'number' && data.duration > 0) {
              setDuration(Math.floor(data.duration));
            }
            break;
          case 'vidrift:ended':
            console.log('[VIDRIFT] Video finished');
            // Mark fully watched
            if (durationRef.current > 0) {
              commitProgress(durationRef.current, durationRef.current);
            }
            // Auto transition to next episode if TV/Anime
            if ((mediaType === 'tv' || mediaType === 'anime') && hasNext && autoplayNextEpisode) {
              showToast('Next episode starting automatically...', 'info');
              handleNextEpisode();
            }
            break;
          case 'vidrift:episode':
          case 'vidrift:nextup-play': {
            // Viewer picked an episode (or Up Next advanced) inside the
            // player; keep our route/state in sync (events carry season/episode).
            const ep = Number(data.episode);
            const season = Number(data.season);
            if (ep > 0 && (mediaType === 'tv' || mediaType === 'anime')) {
              if (season > 0 && season !== currentSeason) {
                setCurrentSeason(season);
                setCurrentEpisode(ep);
                navigate(`/watch/${mediaType === 'anime' ? 'anime' : 'tv'}/${id}/${season}/${ep}`);
                showToast(`Loaded Episode ${ep}`, 'info');
              } else if (ep !== currentEpisode) {
                goToEpisode(ep);
              }
            }
            break;
          }
          case 'vidrift:wont-play':
            console.log('[VIDRIFT] Stream unavailable:', data.reason || 'unknown');
            break;
          case 'vidrift:command-error':
            console.log('[VIDRIFT] Command error:', data.command, data.reason);
            break;
        }
      } catch {
        // Ignore malformed cross-origin messages
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [
    id,
    mediaType,
    historyMediaType,
    currentSeason,
    currentEpisode,
    hasNext,
    autoplayNextEpisode,
    handleNextEpisode,
    goToEpisode,
    navigate,
    updateProgress,
    showToast,
    markEmbedAlive,
  ]);

  // Active Playback Heartbeat Timer
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.hidden) return;
      setPlaybackPosition((prev) => {
        const next = prev + 1;
        if (next % 5 === 0) {
          updateProgress(
            Number(id),
            historyMediaType,
            next,
            durationRef.current,
            historyMediaType === 'tv' ? currentSeason : undefined,
            historyMediaType === 'tv' ? currentEpisode : undefined
          );
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [id, mediaType, historyMediaType, currentSeason, currentEpisode, updateProgress]);

  // Save latest progress on tab unload or component unmount
  useEffect(() => {
    const commitFinalProgress = () => {
      const finalPos = positionRef.current;
      const finalDur = durationRef.current;
      if (finalPos > 0) {
        updateProgress(
          Number(id),
          historyMediaType,
          finalPos,
          finalDur,
          historyMediaType === 'tv' ? currentSeason : undefined,
          historyMediaType === 'tv' ? currentEpisode : undefined
        );
      }
    };

    window.addEventListener('beforeunload', commitFinalProgress);
    return () => {
      window.removeEventListener('beforeunload', commitFinalProgress);
      commitFinalProgress();
    };
  }, [id, mediaType, historyMediaType, currentSeason, currentEpisode, updateProgress]);

  // Build Vidorift embed URL (https://vidrift.net/docs#quickstart)
  const buildPlayerUrl = () => {
    // Determine route based on media type & anime mode. The anime route is
    // AniList-based (episodes counted per AniList entry, from 1); when the
    // AniList id is not resolved (yet) we fall back to the /tv/ route —
    // Vidorift anime is TV under the hood, so TMDB ids work there too.
    let baseUrl: string;
    if (mediaType === 'movie') {
      baseUrl = `https://embed.vidrift.net/embed/movie/${id}`;
    } else if ((mediaType === 'anime' || animeMode) && anilistId) {
      baseUrl = `https://embed.vidrift.net/embed/anilist/${anilistId}/${currentEpisode}`;
    } else {
      baseUrl = `https://embed.vidrift.net/embed/tv/${id}/${currentSeason}/${currentEpisode}`;
    }

    const label = details?.title || details?.name || 'Streaming Media';
    const params = new URLSearchParams();

    // 1. Loading-card title, branding & accent color (6-digit hex)
    params.set('title', label);
    params.set('brand', 'CineStream');
    params.set('brandLogo', `${window.location.origin}/favicon.png`);
    const effectiveColor = (mediaType === 'anime' && accentColor === 'e50914') ? '14b8a6' : accentColor;
    params.set('brandColor', effectiveColor);

    // 2. Watermark (1 = reuse brandLogo)
    if (showWatermark) {
      params.set('watermark', '1');
    }

    // 3. Loading-card poster (TMDB backdrop when available)
    if (details?.backdrop_path) {
      params.set('poster', getImageUrl(details.backdrop_path, 'w780'));
    }

    // 4. In-player episode selector can be hidden via the hide list
    if (!inPlayerEpisodeSelector) {
      params.set('hide', 'episodes');
    }

    // 5. Auto-advance: on by default; opt out only when the pref is off
    if (!autoplayNextEpisode) {
      params.set('autonext', '0');
    }

    // NOTE (docs): there is no start-time URL parameter — resume is sent via
    // the vidrift:resume postMessage (see sendPlayerCommands below); autoplay
    // is on by default (autoplay=0 would wait for a click); server/quality is
    // controlled via vidrift:set, so no server URL parameter is passed.
    // 6. Cache-busting for recovery remounts: a changed URL guarantees the
    // browser cannot restore a cached failed/broken frame state for the
    // retried load (_retry=N increments with every remount attempt).
    if (reloadNonce > 0) {
      params.set('_retry', String(reloadNonce));
    }

    const queryString = params.toString();
    return `${baseUrl}?${queryString}`;
  };

  // Send Vidorift parent commands once the iframe is up: resume timestamp and
  // Up Next info. vidrift:resume is queued by the player until the video is
  // ready, so sending early is safe (there is no start-time URL parameter).
  const sendPlayerCommands = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      // Re-apply the pinned server on every fresh mount so server switching
      // survives remounts (watchdog retries, manual reloads) without losing
      // episode/movie state. 'auto' needs no command.
      if (server && server !== 'auto') {
        win.postMessage({ type: 'vidrift:set', server }, 'https://embed.vidrift.net');
      }
      if (resumeTime && resumeTime > 15) {
        win.postMessage(
          { type: 'vidrift:resume', currentTime: Math.floor(resumeTime) },
          'https://embed.vidrift.net'
        );
      }
      if (mediaType === 'tv' || mediaType === 'anime') {
        const nextEp = hasNext && upNextOverlay ? currentEpisodesList[currentEpIndex + 1] : null;
        win.postMessage(
          {
            type: 'vidrift:nextup-info',
            next: nextEp
              ? {
                  season: currentSeason,
                  episode: nextEp.episode_number,
                  name: nextEp.name,
                  still: nextEp.still_path ? getImageUrl(nextEp.still_path, 'w300') : undefined,
                }
              : null,
          },
          'https://embed.vidrift.net'
        );
      }
    } catch {}
  }, [resumeTime, mediaType, hasNext, upNextOverlay, currentEpisodesList, currentEpIndex, currentSeason, server]);

  useEffect(() => {
    if (!playerGateOpen) return;
    const t1 = setTimeout(sendPlayerCommands, 1500);
    const t2 = setTimeout(sendPlayerCommands, 4000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [playerGateOpen, sendPlayerCommands]);

  const title = details?.title || details?.name || 'Streaming Media';
  const activeSeason = details?.seasons?.find((s) => s.season_number === currentSeason);
  const activeSeasonLabel = activeSeason
    ? `${activeSeason.name || `Season ${activeSeason.season_number}`} · ${activeSeason.episode_count} eps`
    : `Season ${currentSeason}`;
  const saved = details ? isBookmarked(details.id, historyMediaType) : false;

  const handleSelectSeason = (seasonNumber: number) => {
    setSeasonMenuOpen(false);
    if (seasonNumber === currentSeason) return;
    setCurrentSeason(seasonNumber);
    goToEpisode(1);
  };

  const handleSelectServer = (serverId: string, serverName: string) => {
    setServer(serverId);
    localStorage.setItem('vidrift_server', serverId);
    // Vidorift has no server URL parameter — servers are switched at runtime
    // via vidrift:set (unknown labels come back as vidrift:command-error and
    // are ignored by the player).
    if (iframeRef.current?.contentWindow) {
      try {
        iframeRef.current.contentWindow.postMessage(
          { type: 'vidrift:set', server: serverId },
          'https://embed.vidrift.net'
        );
      } catch {}
    }
    showToast(`Stream server set to ${serverName}`, 'info');
  };

  const handleToggleBookmark = () => {
    if (!details) return;
    toggleBookmark(details, historyMediaType);
    showToast(
      saved ? `Removed "${title}" from Watchlist` : `Added "${title}" to Watchlist`,
      'bookmark'
    );
  };

  const origin = getOrigin() || 'https://cinestreams.net';
  const canonicalWatchPath =
    mediaType === 'movie'
      ? `/watch/movie/${id}`
      : `/watch/${mediaType}/${id}/${currentSeason}/${currentEpisode}`;
  const detailPath = `/${mediaType === 'anime' ? 'tv' : mediaType}/${id}`;
  const watchTitle =
    mediaType === 'movie'
      ? `Watch ${title} in HD | CineStream`
      : `Watch ${title} S${currentSeason}E${currentEpisode} | CineStream`;
  const watchDescription =
    truncateDescription(details?.overview, 155) ||
    `Stream ${title}${mediaType !== 'movie' ? ` Season ${currentSeason} Episode ${currentEpisode}` : ''} online in HD 4K with multi-server failover on CineStream.`;
  const watchImage = details
    ? getBackdropUrl(details.backdrop_path || details.poster_path, 'w1280')
    : '/pwa-512x512.png';

  const videoSchema: Record<string, unknown> = {
    '@type': 'VideoObject',
    name: mediaType === 'movie' ? title : `${title} - Season ${currentSeason} Episode ${currentEpisode}`,
    description: watchDescription,
    thumbnailUrl: watchImage,
    url: `${origin}${canonicalWatchPath}`,
    ...(details?.release_date || details?.first_air_date
      ? { uploadDate: details.release_date || details.first_air_date }
      : {}),
  };

  return (
    <div className="relative h-[100dvh] bg-[#07080a] text-white selection:bg-[#e50914] selection:text-white overflow-hidden flex flex-col">
      <SEOHead
        title={watchTitle}
        description={watchDescription}
        canonicalPath={canonicalWatchPath}
        ogType={mediaType === 'movie' ? 'video.movie' : 'video.episode'}
        ogImage={watchImage}
        structuredData={videoSchema}
      />

      {/* Theater Dim Ambient Blackout Overlay */}
      <AnimatePresence>
        {theaterMode && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="fixed inset-0 z-20 bg-black/95 backdrop-blur-xl cursor-pointer"
            onClick={() => {
              setTheaterMode(false);
              showToast('Dim mode exited', 'info');
            }}
          />
        )}
      </AnimatePresence>

      {/* Minimalist Player Top Header (fixed height — part of the locked screen) */}
      <header className="relative z-40 shrink-0 w-full bg-[#07080a]/95 backdrop-blur-xl border-b border-white/[0.08] px-3 sm:px-5 h-12 sm:h-14 flex items-center justify-between gap-3">
        {/* Left: Back Button */}
        <AppLink
          to={detailPath}
          className="flex items-center gap-2 text-xs font-bold text-slate-300 hover:text-white px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all active:scale-95 shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4 text-rose-500" />
          <span>Back to Details</span>
        </AppLink>

        {/* Center: Media Title & Season/Episode */}
        <div className="text-center truncate max-w-xs sm:max-w-md md:max-w-lg">
          <h1 className="text-xs sm:text-sm font-extrabold text-white truncate flex items-center justify-center gap-2">
            <Film className="w-3.5 h-3.5 text-[#e50914] shrink-0" />
            <span className="truncate">{title}</span>
          </h1>
          {mediaType === 'tv' && (
            <p className="text-[11px] text-rose-400 font-bold">
              Season {currentSeason} · Episode {currentEpisode}
              {animeMode && ' (Anime Stream Mode)'}
            </p>
          )}
        </div>

        {/* Right Actions: Dim & Episode Drawer */}
        <div className="flex items-center gap-2 shrink-0">

          {/* Functional Dim Toggle Button */}
          <button
            onClick={() => {
              setTheaterMode((prev) => !prev);
              showToast(theaterMode ? 'Theater dim disabled' : 'Theater dim enabled', 'info');
            }}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              theaterMode
                ? 'bg-amber-500/25 border-amber-500/50 text-amber-300 shadow-md shadow-amber-950/50'
                : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
            }`}
            title="Toggle Theater Dim Mode"
          >
            <Lightbulb className={`w-3.5 h-3.5 ${theaterMode ? 'text-amber-400 fill-amber-400' : ''}`} />
            <span className="hidden sm:inline">{theaterMode ? 'Dim On' : 'Dim'}</span>
          </button>

          {/* TV Episode Selector Drawer Trigger */}
          {mediaType === 'tv' && (
            <button
              onClick={() => setEpisodeDrawerOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#e50914] hover:bg-rose-500 text-white text-xs font-bold transition-all shadow-md shadow-rose-950/60 active:scale-95 cursor-pointer"
            >
              <List className="w-3.5 h-3.5" />
              <span>Episodes</span>
            </button>
          )}
        </div>
      </header>

      {/* Cinema Stage — full-width theater player (YouTube cinema mode).
          Height = perfect 16:9 of viewport width, capped so the control deck
          always fits on screen. Extra space letterboxes into the black stage. */}
      <div className="relative z-30 w-full flex-none h-[min(56.25vw,calc(100dvh_-_13.5rem))] sm:h-[min(56.25vw,calc(100dvh_-_14.5rem))] flex items-center justify-center bg-black border-b border-white/10">
        <div
          className={`relative w-full h-full overflow-hidden bg-black transition-all duration-500 ${
            theaterMode
              ? 'shadow-[0_0_90px_rgba(229,9,20,0.35)]'
              : 'shadow-2xl shadow-black/90'
          }`}
        >
          {playerGateOpen ? (
            <iframe
              ref={iframeRef}
              key={embedKey}
              src={buildPlayerUrl()}
              title={`Vidorift Player - ${title}`}
              className="w-full h-full border-0 absolute inset-0 z-10"
              allowFullScreen
              allow="autoplay; fullscreen"
            />
          ) : (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3">
              <div className="w-8 h-8 border-[3px] border-[#e50914]/30 border-t-[#e50914] rounded-full animate-spin" />
              <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-slate-500">
                Preparing stream
              </span>
            </div>
          )}
        </div>
      </div>

        {/* Floating Undim Quick Button when Dim Mode is active */}
        <AnimatePresence>
          {theaterMode && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="fixed bottom-6 right-6 z-40"
            >
              <button
                onClick={() => {
                  setTheaterMode(false);
                  showToast('Dim mode exited', 'info');
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#e50914] hover:bg-rose-500 text-white text-xs font-extrabold shadow-2xl shadow-rose-950/90 border border-white/20 active:scale-95 transition-all cursor-pointer"
              >
                <EyeOff className="w-4 h-4" />
                <span>Exit Dim Mode</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Control Deck — locked area under the cinema stage. Compact by design
            so everything fits the viewport; scrolls internally only as a
            safety valve on very short screens. */}
        <div className={`w-full flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-none transition-all duration-500 ${theaterMode ? 'opacity-20 filter blur-[1px] pointer-events-none' : 'opacity-100'}`}>
          <div className="max-w-7xl mx-auto w-full px-3 sm:px-6 py-2.5 sm:py-3 space-y-2.5 sm:space-y-3">
          {/* TV Episode Quick Bar (Next / Prev) — compact */}
          {mediaType === 'tv' && (
            <div className="flex items-center justify-between text-[11px]">
              <button
                onClick={handlePrevEpisode}
                disabled={!hasPrev}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-bold transition-all ${
                  hasPrev
                    ? 'bg-white/5 border-white/10 text-white hover:bg-white/10 active:scale-95 cursor-pointer'
                    : 'opacity-40 border-transparent text-slate-500 cursor-not-allowed'
                }`}
              >
                <ChevronLeft className="w-3.5 h-3.5 text-rose-500" />
                <span>Prev Episode</span>
              </button>

              <span className="font-extrabold text-slate-300 tracking-wide">
                S{currentSeason} · E{currentEpisode}
              </span>

              <button
                onClick={handleNextEpisode}
                disabled={!hasNext}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-bold transition-all ${
                  hasNext
                    ? 'bg-[#e50914] border-rose-500 text-white hover:bg-rose-500 active:scale-95 shadow-md shadow-rose-950/50 cursor-pointer'
                    : 'opacity-40 border-transparent text-slate-500 cursor-not-allowed'
                }`}
              >
                <span>Next Episode</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Player Recovery Bar — watchdog auto-retry status + one-click
              manual remount of the cross-origin embed. Always available
              (movies and TV), independent of the episode quick bar. */}
          <div className="flex items-center justify-end gap-2 text-[11px]">
            {autoRetries > 0 && (
              <span className="mr-auto font-bold text-slate-500">
                Auto-recovered · {autoRetries}/{EMBED_MAX_AUTO_RETRIES} retries
              </span>
            )}
            <button
              onClick={handleManualReload}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-bold transition-all bg-white/5 border-white/10 text-slate-200 hover:bg-white/10 hover:text-white active:scale-95 cursor-pointer"
              title="Remount the embed player with a fresh cache-busted load"
              aria-label="Reload Player"
            >
              <RefreshCw className="w-3.5 h-3.5 text-rose-500" />
              <span>Reload Player</span>
            </button>
          </div>

          {/* Media Info Summary Card — compact single strip */}
          {details && (
            <div className="p-2.5 rounded-xl bg-[#12131a] border border-white/[0.08] flex items-center justify-between gap-3 shadow-lg">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={getImageUrl(details.poster_path, 'w185')}
                  alt={title}
                  className="w-9 h-[3.25rem] rounded-lg object-cover shrink-0 border border-white/10"
                  loading="lazy"
                  decoding="async"
                />
                <div className="min-w-0">
                  <h2 className="text-xs font-extrabold text-white truncate">{title}</h2>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                    <span className="text-amber-400 font-bold tabular-nums">
                      ★ {details.vote_average ? details.vote_average.toFixed(1) : 'NR'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{(details.release_date || details.first_air_date || '').slice(0, 4)}</span>
                    {details.runtime && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{details.runtime}m</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleToggleBookmark}
                  className={`p-2 rounded-lg border transition-all active:scale-95 cursor-pointer ${
                    saved
                      ? 'bg-[#e50914]/20 border-[#e50914] text-rose-400'
                      : 'bg-white/5 border-white/[0.08] text-slate-200 hover:bg-white/10'
                  }`}
                  aria-label={saved ? 'Remove from My List' : 'Add to My List'}
                >
                  {saved ? <Check className="w-4 h-4 text-rose-400" /> : <Bookmark className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Side-Drawer Episode Selector Modal */}
      <AnimatePresence>
        {episodeDrawerOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col justify-end sm:flex-row sm:justify-end">
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="w-full sm:max-w-md h-[82dvh] sm:h-full bg-[#0d0e15] border-t sm:border-t-0 sm:border-l border-white/10 rounded-t-3xl sm:rounded-none p-5 flex flex-col overflow-hidden pb-safe shadow-2xl"
            >
              <div className="w-12 h-1 rounded-full bg-white/20 mx-auto mb-3 sm:hidden" />
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <Tv className="w-4 h-4 text-[#e50914]" />
                  <h2 className="text-sm font-extrabold text-white">Episode Selector</h2>
                </div>
                <button
                  onClick={() => setEpisodeDrawerOpen(false)}
                  className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {details?.seasons && (
                <div className="my-3 relative" ref={seasonMenuRef}>
                  {/* Styled Season Dropdown (custom menu — replaces the native select) */}
                  <button
                    type="button"
                    onClick={() => setSeasonMenuOpen((v) => !v)}
                    aria-haspopup="listbox"
                    aria-expanded={seasonMenuOpen}
                    className={`w-full flex items-center justify-between gap-2 bg-[#161822] border text-white text-xs font-bold rounded-xl px-3.5 py-2.5 transition-colors cursor-pointer focus:outline-none ${
                      seasonMenuOpen
                        ? 'border-[#e50914]/70 ring-1 ring-[#e50914]/30'
                        : 'border-white/15 hover:border-[#e50914]/50'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="shrink-0 w-5 h-5 rounded-md bg-[#e50914]/20 border border-[#e50914]/40 text-rose-400 text-[9px] font-black flex items-center justify-center">
                        {currentSeason}
                      </span>
                      <span className="truncate">{activeSeasonLabel}</span>
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-rose-400 shrink-0 transition-transform duration-200 ${
                        seasonMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence>
                    {seasonMenuOpen && (
                      <motion.ul
                        role="listbox"
                        aria-label="Select season"
                        initial={{ opacity: 0, y: -6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.98 }}
                        transition={{ duration: 0.16, ease: 'easeOut' }}
                        className="absolute left-0 right-0 top-full mt-2 z-10 max-h-52 overflow-y-auto scrollbar-none rounded-2xl bg-[#12131d] border border-white/10 shadow-2xl shadow-black/80 p-1.5 space-y-1"
                      >
                        {details.seasons
                          .filter((s) => s.season_number > 0)
                          .map((s) => {
                            const isSelected = s.season_number === currentSeason;
                            return (
                              <li key={s.id}>
                                <button
                                  type="button"
                                  role="option"
                                  aria-selected={isSelected}
                                  onClick={() => handleSelectSeason(s.season_number)}
                                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                                    isSelected
                                      ? 'bg-[#e50914]/20 border-[#e50914]/60 text-white'
                                      : 'bg-transparent border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <span
                                      className={`shrink-0 w-5 h-5 rounded-md text-[9px] font-black flex items-center justify-center border ${
                                        isSelected
                                          ? 'bg-[#e50914] border-[#e50914] text-white'
                                          : 'bg-white/5 border-white/10 text-slate-400'
                                      }`}
                                    >
                                      {s.season_number}
                                    </span>
                                    <span className="truncate">
                                      {s.name || `Season ${s.season_number}`}
                                    </span>
                                  </span>
                                  <span className="flex items-center gap-1.5 shrink-0">
                                    <span className="text-[9px] font-bold text-slate-400">
                                      {s.episode_count} eps
                                    </span>
                                    {isSelected && <Check className="w-3.5 h-3.5 text-rose-400" />}
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                      </motion.ul>
                    )}
                  </AnimatePresence>
                </div>
              )}

              <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-none">
                {currentEpisodesList.map((ep) => {
                  const isSelected = ep.episode_number === currentEpisode;
                  return (
                    <button
                      key={ep.id}
                      onClick={() => goToEpisode(ep.episode_number)}
                      className={`w-full flex items-center gap-3 p-2.5 rounded-2xl text-left border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#e50914]/25 border-[#e50914] shadow-md shadow-rose-950/50'
                          : 'bg-[#141622] border-white/5 hover:border-white/15 active:bg-white/10'
                      }`}
                    >
                      <div className="w-20 aspect-video rounded-xl overflow-hidden bg-black/60 shrink-0 relative">
                        <img
                          src={getImageUrl(ep.still_path || details?.backdrop_path, 'w342')}
                          alt={ep.name}
                          className="w-full h-full object-cover"
                        />
                        {isSelected && (
                          <div className="absolute inset-0 bg-[#e50914]/50 flex items-center justify-center">
                            <Play className="w-4 h-4 fill-white text-white" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between text-[10px] text-slate-400 mb-0.5">
                          <span className="font-extrabold text-rose-400">EP {ep.episode_number}</span>
                          {ep.runtime && <span>{ep.runtime}m</span>}
                        </div>
                        <h3
                          className={`text-xs font-bold truncate ${
                            isSelected ? 'text-white' : 'text-slate-300'
                          }`}
                        >
                          {ep.name || `Episode ${ep.episode_number}`}
                        </h3>
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Vidorift Player Configuration & Customization Drawer */}
      <AnimatePresence>
        {settingsDrawerOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col justify-end sm:flex-row sm:justify-end">
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="w-full sm:max-w-md h-[85dvh] sm:h-full bg-[#0d0e15] border-t sm:border-t-0 sm:border-l border-white/10 rounded-t-3xl sm:rounded-none p-5 flex flex-col overflow-y-auto pb-safe shadow-2xl space-y-5"
            >
              <div className="w-12 h-1 rounded-full bg-white/20 mx-auto mb-2 sm:hidden" />
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#e50914]" />
                  <h2 className="text-sm font-extrabold text-white">Player Configuration</h2>
                </div>
                <button
                  onClick={() => setSettingsDrawerOpen(false)}
                  className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Accent Color Customizer */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-rose-400" />
                  <span>Player Accent Color</span>
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setAccentColor(c.id);
                        localStorage.setItem('vidrift_color', c.id);
                        showToast(`Theme updated to ${c.name}`, 'info');
                      }}
                      className={`h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                        accentColor === c.id
                          ? 'border-white ring-2 ring-white/50 scale-105'
                          : 'border-white/10 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={c.name}
                    >
                      {accentColor === c.id && <Check className="w-4 h-4 text-white drop-shadow" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Server Selection */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 text-rose-400" />
                  <span>Pin Streaming Server</span>
                </label>
                <div className="space-y-1.5">
                  {SERVERS.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => handleSelectServer(s.id, s.name)}
                      className={`w-full p-2.5 rounded-xl text-left border flex items-center justify-between text-xs transition-all cursor-pointer ${
                        server === s.id
                          ? 'bg-[#e50914]/20 border-[#e50914] text-white'
                          : 'bg-white/5 border-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <div>
                        <div className="font-bold">{s.name}</div>
                        <div className="text-[10px] text-slate-400">{s.desc}</div>
                      </div>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded bg-white/10 text-slate-300">
                        {s.badge}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Player Toggles */}
              <div className="space-y-3 pt-2 border-t border-white/10 text-xs">
                {/* Netflix-style Up Next Overlay */}
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-white">"Up Next" Countdown Overlay</div>
                    <div className="text-[11px] text-slate-400">
                      Netflix-style popup countdown during the final 15 seconds
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={upNextOverlay}
                    onChange={(e) => {
                      setUpNextOverlay(e.target.checked);
                      localStorage.setItem('vidrift_overlay', e.target.checked ? 'true' : 'false');
                    }}
                    className="w-4 h-4 accent-[#e50914] cursor-pointer"
                  />
                </div>

                {/* Autoplay Next Episode */}
                {mediaType === 'tv' && (
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-white">Autoplay Next Episode</div>
                      <div className="text-[11px] text-slate-400">
                        Automatically advance when the current episode ends
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={autoplayNextEpisode}
                      onChange={(e) => {
                        setAutoplayNextEpisode(e.target.checked);
                        localStorage.setItem('vidrift_autoplay_next', e.target.checked ? 'true' : 'false');
                      }}
                      className="w-4 h-4 accent-[#e50914] cursor-pointer"
                    />
                  </div>
                )}

                {/* Custom Brand Watermark */}
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-white">CineStream Watermark</div>
                    <div className="text-[11px] text-slate-400">
                      Display custom brand watermark in upper right corner
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={showWatermark}
                    onChange={(e) => {
                      setShowWatermark(e.target.checked);
                      localStorage.setItem('vidrift_watermark', e.target.checked ? 'true' : 'false');
                    }}
                    className="w-4 h-4 accent-[#e50914] cursor-pointer"
                  />
                </div>

                {/* Anime Engine Endpoint */}
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-white">FMOV Anime Engine</div>
                    <div className="text-[11px] text-slate-400">
                      Route through dedicated AniList & Anime stream engine
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={animeMode}
                    onChange={(e) => {
                      setAnimeMode(e.target.checked);
                      showToast(
                        e.target.checked ? 'Switched to Anime Engine' : 'Standard stream engine active',
                        'info'
                      );
                    }}
                    className="w-4 h-4 accent-[#e50914] cursor-pointer"
                  />
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Subtitle Drag-and-Drop Guidance Modal */}
      <AnimatePresence>
        {subtitlesHelpOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="max-w-md w-full bg-[#12131d] border border-white/10 rounded-3xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Subtitles className="w-5 h-5 text-[#e50914]" />
                  <h2 className="text-sm font-extrabold text-white">Subtitles & Custom Uploads</h2>
                </div>
                <button
                  onClick={() => setSubtitlesHelpOpen(false)}
                  className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
                  <h3 className="font-bold text-white mb-1 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-rose-400" />
                    <span>Drag & Drop Custom Subtitle Files</span>
                  </h3>
                  <p className="text-slate-400 text-[11px]">
                    You can drag and drop any subtitle file (<code className="text-rose-400">.srt</code>,{' '}
                    <code className="text-rose-400">.vtt</code>, <code className="text-rose-400">.ass</code>,{' '}
                    <code className="text-rose-400">.sub</code>) directly onto the video player. It immediately loads into the player with instant feedback.
                  </p>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  <div className="font-bold text-white">Player Subtitle Settings:</div>
                  <ul className="list-disc pl-5 space-y-1 text-slate-400">
                    <li>Dynamic multi-language aggregation from TMDB & OpenSubtitles</li>
                    <li>Full UTF-8 encoding support for Balkan diacritics, Cyrillic, and Asian scripts</li>
                    <li>Interactive custom font sizing (50% – 200%)</li>
                    <li>Background opacity, custom colors, and vertical offset (top/bottom)</li>
                  </ul>
                </div>
              </div>

              <button
                onClick={() => setSubtitlesHelpOpen(false)}
                className="w-full py-2.5 rounded-xl bg-[#e50914] hover:bg-rose-500 text-white font-bold text-xs shadow-lg shadow-rose-950/60 active:scale-95 transition-all"
              >
                Got It
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile Touch Gestures & Smart TV Remote Cheatsheet Modal */}
      <AnimatePresence>
        {gesturesModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="max-w-md w-full bg-[#12131d] border border-white/10 rounded-3xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-[#e50914]" />
                  <h2 className="text-sm font-extrabold text-white">Controls & Remote Shortcuts</h2>
                </div>
                <button
                  onClick={() => setGesturesModalOpen(false)}
                  className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                {/* Mobile Touch Gestures */}
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                  <div className="font-bold text-white flex items-center gap-1.5 text-xs">
                    <Smartphone className="w-3.5 h-3.5 text-rose-400" />
                    <span>Mobile & Tablet Touch Gestures</span>
                  </div>
                  <div className="space-y-1.5 text-[11px] text-slate-300">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Single Tap</span>
                      <span className="font-bold text-white">Toggle control bar</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Double-Tap Left</span>
                      <span className="font-bold text-rose-400">Rewind 10s ripple</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Double-Tap Right</span>
                      <span className="font-bold text-rose-400">Fast Forward 10s ripple</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Bottom Sheet</span>
                      <span className="font-bold text-white">Subtitles & server drawers</span>
                    </div>
                  </div>
                </div>

                {/* Smart TV Remote Navigation */}
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                  <div className="font-bold text-white flex items-center gap-1.5 text-xs">
                    <Tv2 className="w-3.5 h-3.5 text-amber-400" />
                    <span>Smart TV Remote & Keyboard D-Pad</span>
                  </div>
                  <div className="space-y-1.5 text-[11px] text-slate-300">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Enter / OK / Space</span>
                      <span className="font-bold text-white">Toggle Play / Pause</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Left / Right Arrows</span>
                      <span className="font-bold text-rose-400">Fast Seek ±10 seconds</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Up / Down Arrows</span>
                      <span className="font-bold text-white">Volume Up / Down</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Back / ESC</span>
                      <span className="font-bold text-white">Exit Fullscreen or menu</span>
                    </div>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setGesturesModalOpen(false)}
                className="w-full py-2.5 rounded-xl bg-[#e50914] hover:bg-rose-500 text-white font-bold text-xs shadow-lg shadow-rose-950/60 active:scale-95 transition-all"
              >
                Close
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
