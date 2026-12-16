import { motion } from 'framer-motion';
import { ChevronDown, Sparkles } from 'lucide-react';
import type { PublicEvent } from '../lib/api';
import type { ThemePreset } from '../lib/theme';
import { CornerBotanical, FloralDivider } from './FloralOrnament';

interface HeroSectionProps {
  event: PublicEvent;
  theme: ThemePreset;
}

export function HeroSection({ event, theme }: HeroSectionProps) {
  const formattedDate = new Intl.DateTimeFormat('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(event.eventDate));

  return (
    <section className="relative overflow-hidden px-6 pt-16 pb-14 text-center sm:pt-24 sm:pb-20">
      <CornerBotanical className="pointer-events-none absolute -top-4 -left-4 h-40 w-40 sm:h-56 sm:w-56" />
      <CornerBotanical
        flipX
        className="pointer-events-none absolute -top-4 -right-4 h-40 w-40 sm:h-56 sm:w-56"
      />

      <div
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 -top-32 mx-auto h-80 max-w-2xl rounded-full blur-3xl ${theme.glowClass}`}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
        className="relative mx-auto max-w-2xl space-y-6"
      >
        <div
          className={`inline-flex items-center gap-2 rounded-full border bg-white/85 px-4 py-1.5 text-xs uppercase tracking-[0.22em] backdrop-blur-sm ${theme.badgeBorderClass}`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{event.title}</span>
        </div>

        <h1 className="font-serif text-5xl font-medium tracking-tight text-stone-800 sm:text-6xl">
          {event.coupleNames}
        </h1>

        <FloralDivider />

        {event.coverImageUrl && (
          <div className="mx-auto max-w-sm overflow-hidden rounded-3xl border border-stone-200/90 bg-white p-2 shadow-md">
            <img
              src={event.coverImageUrl}
              alt={event.coupleNames}
              className="aspect-[4/3] w-full rounded-2xl object-cover"
            />
          </div>
        )}

        <p className={`font-serif text-lg italic ${theme.accentTextClass}`}>
          ¡Nos casamos!
        </p>

        <p className="text-sm leading-relaxed text-stone-600 sm:text-base">
          {event.welcomeMessage ||
            'Queremos compartir contigo la alegría de dar este paso tan especial en una ceremonia íntima junto a quienes más queremos.'}
        </p>

        <p className="font-serif text-xl capitalize text-stone-800">
          {formattedDate}
        </p>

        <div className="pt-2">
          <a
            href="#rsvp"
            className={`inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-medium shadow-sm transition ${theme.primaryBtnClass}`}
          >
            <span>Confirmar asistencia</span>
            <ChevronDown className="h-4 w-4" />
          </a>
        </div>
      </motion.div>
    </section>
  );
}
