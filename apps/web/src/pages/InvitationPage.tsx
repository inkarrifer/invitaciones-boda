import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart } from 'lucide-react';
import { useParams, useSearchParams } from 'react-router-dom';
import { BotanicalAmbientBackground } from '../components/BotanicalAmbientBackground';
import { Countdown } from '../components/Countdown';
import { EnvelopeIntro } from '../components/EnvelopeIntro';
import { EventDetails } from '../components/EventDetails';
import { GallerySection } from '../components/GallerySection';
import { HeroSection } from '../components/HeroSection';
import { MidnightInvitation } from '../components/MidnightInvitation';
import { RoyalBlueInvitation } from '../components/RoyalBlueInvitation';
import { RsvpSection } from '../components/RsvpSection';
import { ThemePreviewBar } from '../components/ThemePreviewBar';
import { fetchEvent, type PublicEvent } from '../lib/api';
import { getThemePreset, type ThemePresetKey } from '../lib/theme';

const DEFAULT_EVENT_SLUG = 'boda-civil';

export function InvitationPage() {
  const { slug } = useParams<{ slug?: string }>();
  const eventSlug = slug || DEFAULT_EVENT_SLUG;
  const [searchParams, setSearchParams] = useSearchParams();
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [envelopeOpened, setEnvelopeOpened] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchEvent(eventSlug)
      .then((data) => {
        if (active) setEvent(data);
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
  }, [eventSlug]);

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

  const replayEnvelope = () => {
    setEnvelopeOpened(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isRoyal = activeTheme.key === 'royal-blue';
  const envelopeVariant = activeTheme.isDark
    ? 'dark'
    : isRoyal
      ? 'royal'
      : 'light';

  return (
    <>
      <AnimatePresence mode="wait">
        {!envelopeOpened ? (
          <EnvelopeIntro
            key="envelope"
            event={event}
            variant={envelopeVariant}
            onOpenComplete={() => setEnvelopeOpened(true)}
          />
        ) : activeTheme.isDark ? (
          <MidnightInvitation
            key="midnight-invitation"
            event={event}
            onReplayEnvelope={replayEnvelope}
          />
        ) : isRoyal ? (
          <RoyalBlueInvitation
            key="royal-invitation"
            event={event}
            onReplayEnvelope={replayEnvelope}
          />
        ) : (
          <motion.main
            key="invitation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
            className="relative min-h-screen overflow-hidden bg-[#F2ECE1]"
          >
            <BotanicalAmbientBackground />
            <div className="relative z-10">
              <HeroSection event={event} theme={activeTheme} />
              <Countdown targetDate={event.eventDate} />
              <EventDetails event={event} theme={activeTheme} />
              <GallerySection event={event} theme={activeTheme} />
              <RsvpSection eventSlug={event.slug} />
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

      {showThemeSwitcher && (
        <ThemePreviewBar
          activeTheme={activeTheme.key}
          onSelectTheme={handleSelectTheme}
        />
      )}
    </>
  );
}
