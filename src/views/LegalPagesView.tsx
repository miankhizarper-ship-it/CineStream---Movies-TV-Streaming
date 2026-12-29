import React from 'react';
import {
  Sparkles,
  Play,
  Search,
  BookmarkCheck,
  MonitorSmartphone,
  Database,
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AppLink } from '../components/AppLink';

/* ────────────────────────────────────────────────────────────────────────────
 * Static site pages: About, Privacy Policy, Terms of Service.
 *
 * All three share the same page shell (compact hero + content card) so they
 * feel like one family, and each ships its own SEOHead (title, description,
 * canonical) so crawlers index /about, /privacy and /terms as real pages.
 * ──────────────────────────────────────────────────────────────────────────── */

const LAST_UPDATED = 'December 30, 2026';
const CONTACT_EMAIL = 'support@cinestreams.net';

const PageShell: React.FC<{
  kicker: string;
  title: string;
  intro: string;
  children: React.ReactNode;
}> = ({ kicker, title, intro, children }) => (
  <div className="w-full pb-24">
    {/* Compact hero */}
    <div className="relative w-full overflow-hidden bg-[#07080a] border-b border-white/[0.06]">
      <div className="absolute inset-0 bg-gradient-to-br from-[#e50914]/10 via-transparent to-emerald-900/10 pointer-events-none" />
      <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-28 sm:pt-32 pb-10 sm:pb-14 text-center">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold uppercase tracking-widest text-slate-300">
          {kicker}
        </span>
        <h1 className="mt-4 text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight">
          {title}
        </h1>
        <p className="mt-3 text-xs sm:text-sm text-slate-400 leading-relaxed max-w-2xl mx-auto">
          {intro}
        </p>
      </div>
    </div>

    {/* Content card */}
    <div className="max-w-4xl mx-auto px-4 sm:px-6 -mt-6 sm:-mt-8 relative z-20">
      <div className="rounded-2xl bg-[#0d0e14] border border-white/[0.08] shadow-2xl p-5 sm:p-8 md:p-10 space-y-8">
        {children}
      </div>
    </div>
  </div>
);

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-2.5">
    <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
      <span className="w-1 h-4 sm:h-5 bg-[#e50914] rounded-full inline-block shrink-0" />
      {title}
    </h2>
    <div className="text-xs sm:text-sm text-slate-300/90 leading-relaxed space-y-2.5 pl-3">
      {children}
    </div>
  </section>
);

const HighlightBox: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] px-4 py-3.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
    {children}
  </div>
);

/* ─────────────────────────────── About ─────────────────────────────────── */

export const AboutView: React.FC = () => (
  <PageShell
    kicker="About CineStream"
    title="Everything you love about movies & TV — in one instant, cinematic app"
    intro="CineStream is a modern streaming discovery platform that brings trending movies, hit TV series, and personalized tracking together in one beautifully fast experience."
  >
    <SEOHead
      title="About CineStream – Our Mission & Features"
      description="Learn about CineStream: a lightning-fast streaming discovery platform for movies and TV series with 4K playback, smart search, synced watchlists, and multi-platform apps."
      canonicalPath="/about"
      ogType="website"
    />

    <Section title="What is CineStream?">
      <p>
        CineStream is a streaming discovery and playback platform built for people who love movies
        and TV. We organize the world of film and television into one clean, ad-light interface:
        browse what's trending today, explore curated genres, dive into complete episode guides,
        and press play on a fast embedded player — all without clutter or dark patterns.
      </p>
      <p>
        Our catalog information — posters, synopses, cast lists, ratings, seasons, and episodes —
        is powered by&nbsp;
        <a
          href="https://www.themoviedb.org/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-rose-400 hover:text-rose-300 font-semibold underline decoration-rose-500/40"
        >
          TMDB (The Movie Database)
        </a>
        , a community-built movie and TV database. Playback is delivered by third-party embeds, so
        we can keep the experience free for our users.
      </p>
    </Section>

    <Section title="Why people stay">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        {[
          {
            icon: Sparkles,
            title: 'Trending, curated daily',
            text: 'Home rows refresh every day with what the world is actually watching — plus an Upcoming section for future releases.',
          },
          {
            icon: Play,
            title: 'Instant 4K playback',
            text: 'A resilient embedded player with automatic recovery, so a flaky embed never breaks your watch party.',
          },
          {
            icon: Search,
            title: 'Fuzzy smart search',
            text: 'Search movies, series, actors, and directors with instant results that forgive typos — "strng thngs" still finds Stranger Things.',
          },
          {
            icon: BookmarkCheck,
            title: 'Watchlist + continue watching',
            text: 'Your list and playback position sync across visits, so you always know exactly where you left off.',
          },
          {
            icon: MonitorSmartphone,
            title: 'Install anywhere',
            text: 'A PWA plus official Android and Windows apps — the same library on your phone, tablet, laptop, and TV.',
          },
          {
            icon: Database,
            title: 'Deep filtering',
            text: 'Slice the catalog by genre, year, rating, language, country, and streaming provider to find your next binge in seconds.',
          },
        ].map((feature) => (
          <div
            key={feature.title}
            className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-4 hover:border-[#e50914]/40 transition-colors"
          >
            <div className="flex items-center gap-2 mb-1.5">
              <feature.icon className="w-4 h-4 text-[#e50914] shrink-0" />
              <h3 className="text-sm font-bold text-white">{feature.title}</h3>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">{feature.text}</p>
          </div>
        ))}
      </div>
    </Section>

    <Section title="How it works">
      <p>
        CineStream does not host or store any video files. The platform indexes public metadata
        from TMDB and presents third-party embed players for playback. When you press play, the
        stream is loaded directly from the embed provider inside a sandboxed frame — your account
        is never shared with them, and playback state never leaves your browser or synced account.
      </p>
    </Section>

    <Section title="Built with respect for users">
      <p>
        No fake buttons, no clickbait thumbnails, no forced sign-ups to browse. Sign in only if
        you want your list synced across devices. We keep the interface fast, dark, and cinematic —
        because watching should feel like watching, not like navigating ads.
      </p>
      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
        <AppLink
          to="/explore/movie"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#e50914] hover:bg-rose-500 text-white text-xs sm:text-sm font-extrabold transition-all active:scale-95"
        >
          <Play className="w-4 h-4 fill-white" />
          Start Exploring
        </AppLink>
        <AppLink
          to="/download-app"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 text-white text-xs sm:text-sm font-bold transition-all active:scale-95"
        >
          <MonitorSmartphone className="w-4 h-4" />
          Get the Apps
        </AppLink>
      </div>
    </Section>
  </PageShell>
);

/* ─────────────────────── Privacy Policy view ────────────────────────────── */

export const PrivacyPolicyView: React.FC = () => (
  <PageShell
    kicker="Legal"
    title="Privacy Policy"
    intro={`How CineStream collects, uses, and protects your information. Last updated: ${LAST_UPDATED}.`}
  >
    <SEOHead
      title="Privacy Policy | CineStream"
      description="Read the CineStream privacy policy: what data we collect (account details, local storage, analytics), why we collect it, the third-party services involved, and the rights you have over your information."
      canonicalPath="/privacy"
      ogType="website"
    />

    <Section title="1. Overview">
      <p>
        This Privacy Policy explains what information CineStream ("we", "us") collects when you
        use the website and apps, how we use it, and the choices you have. Using CineStream means
        you accept this policy. If you disagree with any part of it, please stop using the service.
      </p>
    </Section>

    <Section title="2. Information we collect">
      <p>
        <strong className="text-slate-100">Account information.</strong> If you create an account
        (optional — browsing and playback work without one), our authentication provider, Clerk,
        collects and stores your email address and basic profile name. We never see or store your
        password.
      </p>
      <p>
        <strong className="text-slate-100">Local preferences.</strong> Your watchlist, watch
        progress, and UI preferences are stored on your device (browser local storage or in-app
        storage). If you are signed in, they additionally sync to your account so your list follows
        you across devices.
      </p>
      <p>
        <strong className="text-slate-100">Usage analytics.</strong> We use Google Tag Manager
        and Google Analytics to understand aggregate usage — which pages are visited, approximate
        region, device type, and referral source. These tools set cookies and use standard IP
        anonymization; we do not use analytics to identify individual users.
      </p>
      <p>
        <strong className="text-slate-100">Standard technical data.</strong> Like every website,
        our servers receive basic request data (IP address, browser user-agent, timestamp) to
        serve pages and protect against abuse.
      </p>
    </Section>

    <Section title="3. How we use your information">
      <ul className="list-disc pl-4 space-y-1">
        <li>Operate core features: sign-in, watchlist sync, and continue-watching progress.</li>
        <li>Improve the product by understanding which features are used most.</li>
        <li>Diagnose errors and protect the service from spam and abuse.</li>
        <li>Communicate essential service announcements (e.g. policy changes).</li>
      </ul>
      <p>
        We do not sell your personal information, and we do not use it for profiling or
        behavioral advertising inside the app.
      </p>
    </Section>

    <Section title="4. Cookies and local storage">
      <p>
        CineStream uses two kinds of storage: cookies set by Google Analytics (to distinguish
        visitors), and browser local storage for your preferences, watchlist, and playback
        positions. You can clear local storage at any time from your browser settings — clearing
        it removes your watchlist and history on that device without affecting a signed-in sync
        copy.
      </p>
    </Section>

    <Section title="5. Third-party services">
      <p>
        The platform relies on the following third parties, each governed by its own privacy
        policy:
      </p>
      <ul className="list-disc pl-4 space-y-1">
        <li>
          <strong className="text-slate-100">TMDB</strong> — catalog metadata and imagery
          (posters, stills, logos).
        </li>
        <li>
          <strong className="text-slate-100">Clerk</strong> — account sign-in and management.
        </li>
        <li>
          <strong className="text-slate-100">Google Tag Manager / Analytics</strong> — usage
          measurement.
        </li>
        <li>
          <strong className="text-slate-100">Embedded player providers</strong> — third-party
          video embeds loaded inside sandboxed frames during playback. They process playback
          requests under their own policies; we share no account data with them.
        </li>
      </ul>
    </Section>

    <Section title="6. Data retention">
      <p>
        Local device data stays until you clear it. Synced account data is retained while your
        account is active and is deleted when you delete your account. Aggregate analytics data
        is retained per Google Analytics' standard retention settings.
      </p>
    </Section>

    <Section title="7. Your rights">
      <p>
        You may access, correct, or delete your account information at any time. To exercise
        these rights, contact us at{' '}
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="text-rose-400 hover:text-rose-300 font-semibold underline decoration-rose-500/40"
        >
          {CONTACT_EMAIL}
        </a>
        . You can also clear cookies and local storage directly in your browser or app settings,
        and you may use standard opt-out tools for Google Analytics.
      </p>
    </Section>

    <Section title="8. Children's privacy">
      <p>
        CineStream is intended for a general audience and is not directed at children under 13.
        We do not knowingly collect personal information from children under 13; if you believe a
        child has provided us personal information, contact us and we will delete it.
      </p>
    </Section>

    <Section title="9. Changes to this policy">
      <p>
        We may update this policy as the service evolves. Material changes will be announced on
        this page with a new "last updated" date. Continued use of the service after changes
        constitutes acceptance of the updated policy.
      </p>
    </Section>

    <Section title="10. Contact">
      <p>
        Questions about privacy? Email{' '}
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="text-rose-400 hover:text-rose-300 font-semibold underline decoration-rose-500/40"
        >
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    </Section>
  </PageShell>
);

/* ─────────────────────── Terms of Service view ─────────────────────────── */

export const TermsOfServiceView: React.FC = () => (
  <PageShell
    kicker="Legal"
    title="Terms of Service"
    intro={`The rules for using CineStream. Last updated: ${LAST_UPDATED}.`}
  >
    <SEOHead
      title="Terms of Service | CineStream"
      description="The CineStream terms of service: acceptable use, account rules, intellectual property and DMCA takedown notices, third-party content disclaimers, and limitation of liability."
      canonicalPath="/terms"
      ogType="website"
    />

    <Section title="1. Acceptance of terms">
      <p>
        By accessing or using CineStream ("the Service"), you agree to be bound by these Terms of
        Service ("Terms"). If you do not agree with any part of them, you may not use the Service.
      </p>
    </Section>

    <Section title="2. What the Service provides">
      <p>
        CineStream is a discovery platform for movies and TV series. It aggregates public catalog
        metadata (titles, posters, cast, ratings, episode guides) and presents third-party video
        embeds for playback. The Service is provided free of charge and on an "as is" basis.
      </p>
    </Section>

    <Section title="3. No content hosting — third-party embeds">
      <HighlightBox>
        CineStream does not host, upload, store, or control any video files. All playback is
        delivered by third-party embed providers and loaded inside sandboxed frames on their own
        infrastructure. We do not verify, own, or endorse the content those providers serve, and
        availability of any title can change without notice.
      </HighlightBox>
      <p>
        If you believe content accessible through a third-party embed infringes your copyright,
        please send a takedown notice (see section 5). Because we operate an indexing and embedding
        layer, we will act on notices by removing the associated entry or embed from the Service.
      </p>
    </Section>

    <Section title="4. Acceptable use">
      <ul className="list-disc pl-4 space-y-1">
        <li>Use the Service only for personal, non-commercial viewing and discovery.</li>
        <li>Do not attempt to scrape, overload, reverse engineer, or disrupt the Service.</li>
        <li>Do not circumvent or interfere with security, rate limits, or authentication.</li>
        <li>Do not use the Service to infringe the rights of others.</li>
      </ul>
      <p>
        We may restrict or terminate access for behavior that harms the Service or other users.
      </p>
    </Section>

    <Section title="5. Intellectual property & DMCA">
      <p>
        CineStream respects intellectual property rights. Metadata and imagery are supplied by
        TMDB and used under their attribution terms; this product uses the TMDB API but is not
        endorsed or certified by TMDB. All media trademarks and copyrights belong to their
        respective owners.
      </p>
      <p>
        Copyright owners (or their agents) may submit takedown notices to{' '}
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="text-rose-400 hover:text-rose-300 font-semibold underline decoration-rose-500/40"
        >
          {CONTACT_EMAIL}
        </a>{' '}
        with: identification of the copyrighted work, the exact URL on CineStream, your contact
        information, a good-faith statement, and a statement made under penalty of perjury that
        you are authorized to act. We respond to valid notices promptly.
      </p>
    </Section>

    <Section title="6. Accounts">
      <p>
        Accounts are optional but let you sync your watchlist and watch progress across devices.
        You are responsible for keeping your credentials safe and for all activity under your
        account. We may suspend accounts that violate these Terms.
      </p>
    </Section>

    <Section title="7. Third-party services disclaimer">
      <p>
        The Service links to and embeds content from third parties (data providers, video embed
        providers, app stores). We are not responsible for the availability, accuracy, legality, or
        safety of third-party content, sites, or services, and following or interacting with them
        is at your own risk.
      </p>
    </Section>

    <Section title="8. Availability and changes">
      <p>
        We aim for maximum uptime but do not guarantee uninterrupted access. Features, catalog
        entries, and embed sources may be added, changed, or removed at any time, and these Terms
        may be updated — the "last updated" date above will change when they are. Material updates
        will be surfaced on this page.
      </p>
    </Section>

    <Section title="9. Limitation of liability">
      <p>
        To the maximum extent permitted by law, CineStream and its operators shall not be liable
        for any indirect, incidental, special, or consequential damages, or for any loss of data
        or profits, arising from the use or inability to use the Service — including issues
        originating from third-party embeds or data providers.
      </p>
    </Section>

    <Section title="10. Contact">
      <p>
        Questions about these Terms? Email{' '}
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="text-rose-400 hover:text-rose-300 font-semibold underline decoration-rose-500/40"
        >
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    </Section>
  </PageShell>
);
