import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart } from 'lucide-react';
import { useParams, useSearchParams } from 'react-router-dom';
import { BotanicalAmbientBackground } from '../components/BotanicalAmbientBackground';
import { Countdown } from '../components/Countdown';
import { EnvelopeIntro } from '../components/EnvelopeIntro';
import { EventDetails } from '../components/EventDetails';
import { FamilySection } from '../components/FamilySection';
import { GallerySection } from '../components/GallerySection';
import { GiftRegistrySection } from '../components/GiftRegistrySection';
import { HeroSection } from '../components/HeroSection';
import { MidnightInvitation } from '../components/MidnightInvitation';
import { MusicPlayer } from '../components/MusicPlayer';
import { QuoteSection } from '../components/QuoteSection';
import { RoyalBlueInvitation } from '../components/RoyalBlueInvitation';
import { RsvpSection } from '../components/RsvpSection';
import { ThemePreviewBar } from '../components/ThemePreviewBar';
import {
  fetchEvent,
  fetchInviteByToken,
  type PublicEvent,
  type PublicGuestGroup,
} from '../lib/api';
import { getThemePreset, type ThemePresetKey } from '../lib/theme';

const DEFAULT_EVENT_SLUG = 'boda-civil';

export function InvitationPage() {
  const { slug, token } = useParams<{ slug?: string; token?: string }>();
  const eventSlug = slug || DEFAULT_EVENT_SLUG;
  const [searchParams, setSearchParams] = useSearchParams();
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [guestGroup, setGuestGroup] = useState<PublicGuestGroup | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [envelopeOpened, setEnvelopeOpened] = useState(() =>
    Boolean(
      searchParams.get('giftPayment') && searchParams.get('contributionId'),
    ),
  );
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);

  function handleStartMusic() {
    const audio = audioRef.current;
    if (!audio || !audio.paused) return;
    audio
      .play()
      .then(() => setIsMusicPlaying(true))
      .catch(() => setIsMusicPlaying(false));
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setGuestGroup(null);

    const request = token
      ? fetchInviteByToken(token).then((res) => ({
          event: res.event,
          guestGroup: res.guestGroup,
        }))
      : fetchEvent(eventSlug).then((data) => ({
          event: data,
          guestGroup: null,
        }));

    request
      .then((res) => {
        if (active) {
          setEvent(res.event);
          setGuestGroup(res.guestGroup);
          document.title = res.guestGroup
            ? `Para ${res.guestGroup.groupName} — ${res.event.coupleNames}`
            : `${res.event.coupleNames} — ${res.event.title}`;
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudo cargar la invitación.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [eventSlug, token]);

  const themeOverride = searchParams.get('theme');
  const activeTheme = getThemePreset(themeOverride || event?.themePreset);
  const showThemeSwitcher =
    import.meta.env.VITE_SHOW_THEME_SWITCHER !== 'false';

  function handleSelectTheme(nextTheme: ThemePresetKey) {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('theme', nextTheme);
    setSearchParams(nextParams, { replace: true });
  }

  if (loading) {
    return (
      <main
        className={`flex min-h-screen items-center justify-center px-6 ${
          activeTheme.isDark ? 'bg-[#090D16]' : 'bg-[#FAF7F2]'
        }`}
      >
        <div
          className={`flex flex-col items-center gap-3 ${
            activeTheme.isDark ? 'text-slate-400' : 'text-stone-500'
          }`}
        >
          <Heart
            className={`h-6 w-6 animate-pulse ${
              activeTheme.isDark ? 'text-[#D4AF37]' : 'text-[#B89B72]'
            }`}
          />
          <p className="text-sm">Cargando invitación...</p>
        </div>
      </main>
    );
  }

  if (error || !event) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6 text-center">
        <div className="max-w-sm space-y-2 rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
          <h1 className="font-serif text-2xl text-stone-800">
            Invitación no disponible
          </h1>
          <p className="text-sm text-stone-500">
            {error || 'Verifica tu conexión e intenta nuevamente.'}
          </p>
        </div>
      </main>
    );
  }

  if (event.requiresToken && !guestGroup) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-6 text-center">
        <div className="max-w-sm space-y-2 rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
          <h1 className="font-serif text-2xl text-stone-800">
            Invitación personal
          </h1>
          <p className="text-sm text-stone-500">
            Este evento requiere abrir el enlace personal que te enviaron los novios por WhatsApp.
          </p>
        </div>
      </main>
    );
  }

  const replayEnvelope = () => {
    setEnvelopeOpened(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isRoyal = activeTheme.key === 'royal-blue';
  const isRoyalBotanical = activeTheme.key === 'royal-botanical';
  const isAnyRoyal = isRoyal || isRoyalBotanical;
  const envelopeVariant = activeTheme.isDark
    ? 'dark'
    : isAnyRoyal
      ? 'royal'
      : 'light';

  return (
    <>
      <AnimatePresence mode="wait">
        {!envelopeOpened ? (
          <EnvelopeIntro
            key="envelope"
            event={event}
            guestGroup={guestGroup}
            variant={envelopeVariant}
            onOpenStart={handleStartMusic}
            onOpenComplete={() => setEnvelopeOpened(true)}
          />
        ) : activeTheme.isDark ? (
          <MidnightInvitation
            key="midnight-invitation"
            event={event}
            guestGroup={guestGroup}
            onReplayEnvelope={replayEnvelope}
          />
        ) : isRoyal ? (
          <RoyalBlueInvitation
            key="royal-invitation"
            event={event}
            guestGroup={guestGroup}
            onReplayEnvelope={replayEnvelope}
          />
        ) : (
          <motion.main
            key={isRoyalBotanical ? 'royal-botanical-invitation' : 'invitation'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
            className={`relative min-h-screen overflow-hidden ${
              isRoyalBotanical ? 'bg-[#EFECE6]' : 'bg-[#F2ECE1]'
            }`}
          >
            <BotanicalAmbientBackground
              variant={isRoyalBotanical ? 'royal' : 'botanical'}
            />
            {isRoyalBotanical && (
              <>
                <img
                  src="/decorations/royal-floral-bl.webp"
                  alt=""
                  aria-hidden
                  loading="lazy"
                  className="pointer-events-none select-none fixed bottom-0 left-0 z-[1] w-36 opacity-50 sm:w-52 md:w-64 md:opacity-70"
                />
                <img
                  src="/decorations/royal-floral-tr.webp"
                  alt=""
                  aria-hidden
                  loading="lazy"
                  className="pointer-events-none select-none fixed top-0 right-0 z-[1] w-36 opacity-45 sm:w-52 md:w-64 md:opacity-65"
                />
              </>
            )}
            <div className="relative z-10 space-y-2">
              <HeroSection
                event={event}
                theme={activeTheme}
                guestGroup={guestGroup}
              />
              <Countdown
                targetDate={event.eventDate}
                variant={isRoyalBotanical ? 'royal' : 'light'}
              />
              <QuoteSection
                quoteText={event.quoteText}
                quoteAuthor={event.quoteAuthor}
                variant={isRoyalBotanical ? 'royal-botanical' : 'light'}
              />
              {isRoyalBotanical ? (
                <div className="mx-auto max-w-4xl px-6 py-4">
                  <FamilySection
                    honorees={event.honorees}
                    variant="royal"
                    accentTextClass={activeTheme.accentTextClass}
                  />
                </div>
              ) : (
                <FamilySection
                  honorees={event.honorees}
                  variant="light"
                  accentTextClass={activeTheme.accentTextClass}
                />
              )}
              <EventDetails event={event} theme={activeTheme} />
              <GallerySection event={event} theme={activeTheme} />
              {isRoyalBotanical ? (
                <div className="mx-auto max-w-4xl px-6 py-4">
                  <GiftRegistrySection
                    event={event}
                    guestGroup={guestGroup}
                    variant="royal"
                    accentTextClass={activeTheme.accentTextClass}
                  />
                </div>
              ) : (
                <GiftRegistrySection
                  event={event}
                  guestGroup={guestGroup}
                  variant="light"
                  accentTextClass={activeTheme.accentTextClass}
                />
              )}
              <RsvpSection
                eventSlug={event.slug}
                event={event}
                guestGroup={guestGroup}
                requiresToken={event.requiresToken}
                variant={isRoyalBotanical ? 'royal' : 'light'}
              />
              <footer className="space-y-2 pb-16 text-center text-xs text-stone-500">
                <p>
                  {event.coupleNames} · {event.title}
                </p>
                <button
                  type="button"
                  onClick={replayEnvelope}
                  className="cursor-pointer underline underline-offset-4 transition hover:text-stone-700"
                >
                  Volver a abrir el sobre
                </button>
              </footer>
            </div>
          </motion.main>
        )}
      </AnimatePresence>

      {event.backgroundMusicUrl && (
        <MusicPlayer
          audioRef={audioRef}
          src={event.backgroundMusicUrl}
          title={event.backgroundMusicTitle}
          showTitle={event.showMusicTitle}
          isPlaying={isMusicPlaying}
          onPlayingChange={setIsMusicPlaying}
          variant={
            activeTheme.isDark ? 'midnight' : isAnyRoyal ? 'royal' : 'light'
          }
        />
      )}

      {showThemeSwitcher && (
        <ThemePreviewBar
          activeTheme={activeTheme.key}
          onSelectTheme={handleSelectTheme}
        />
      )}
    </>
  );
}
