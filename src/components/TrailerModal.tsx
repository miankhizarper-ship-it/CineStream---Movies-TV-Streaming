import React, { useEffect, useRef } from 'react';
import { X, ExternalLink } from 'lucide-react';

interface TrailerModalProps {
  /**
   * TMDB video key for the chosen trailer/teaser. Always a YouTube key —
   * non-YouTube results are filtered out before the modal is opened.
   */
  videoKey: string;
  /** Display name of the trailer (e.g. "Official Trailer"). */
  title: string;
  /** Media title shown as the modal caption. */
  mediaTitle?: string;
  onClose: () => void;
}

/**
 * Lightweight popup player for TMDB trailers.
 *
 * - Renders the official TMDB `/movie|tv/{id}/videos` YouTube result inside a
 *   `youtube-nocookie.com` iframe with autoplay + related-videos disabled.
 * - ESC key and backdrop click close the popup.
 * - Body scroll is locked while the popup is open.
 * - The iframe is unmounted with the modal so the trailer audio always stops.
 */
export const TrailerModal: React.FC<TrailerModalProps> = ({
  videoKey,
  title,
  mediaTitle,
  onClose,
}) => {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // ESC to close + scroll lock while open
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${mediaTitle || 'Title'} trailer player`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl rounded-2xl bg-[#0d0e14] border border-white/10 shadow-2xl overflow-hidden"
      >
        {/* Modal header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-white/[0.08]">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-white truncate">{title}</h2>
            {mediaTitle && (
              <p className="text-[11px] text-slate-400 truncate">{mediaTitle}</p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`https://www.themoviedb.org/video/${videoKey}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[11px] font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              title="View on TMDB"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>TMDB</span>
            </a>
            <button
              ref={closeButtonRef}
              onClick={onClose}
              className="p-2 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:bg-[#e50914] hover:border-[#e50914] transition-colors cursor-pointer"
              aria-label="Close trailer player"
              title="Close trailer player"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Responsive 16:9 YouTube player — unmounted on close so audio stops */}
        <div className="relative w-full aspect-video bg-black">
          <iframe
            key={videoKey}
            src={`https://www.youtube-nocookie.com/embed/${videoKey}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
            title={`${mediaTitle || 'Title'} — ${title}`}
            className="absolute inset-0 w-full h-full"
            frameBorder={0}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      </div>
    </div>
  );
};
