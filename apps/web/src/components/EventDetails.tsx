import { motion } from 'framer-motion';
import { Calendar, CalendarPlus, Clock, MapPin, Shirt } from 'lucide-react';
import type { PublicEvent } from '../lib/api';
import type { ThemePreset } from '../lib/theme';
import { CornerBotanical, FloralDivider } from './FloralOrnament';

interface EventDetailsProps {
  event: PublicEvent;
  theme: ThemePreset;
}

function formatIcsDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function downloadIcsFile(event: PublicEvent) {
  const start = new Date(event.eventDate);
  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  const location = `${event.venueName}, ${event.venueAddress}`;

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Invitaciones Boda//ES',
    'BEGIN:VEVENT',
    `UID:${event.slug}@invitaciones-boda`,
    `DTSTAMP:${formatIcsDate(new Date())}`,
    `DTSTART:${formatIcsDate(start)}`,
    `DTEND:${formatIcsDate(end)}`,
    `SUMMARY:${event.title} - ${event.coupleNames}`,
    `LOCATION:${location}`,
    `DESCRIPTION:Ceremonia de ${event.coupleNames}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${event.slug}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function EventDetails({ event, theme }: EventDetailsProps) {
  const dateObj = new Date(event.eventDate);

  const dateText = new Intl.DateTimeFormat('es-PE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dateObj);

  const timeText = new Intl.DateTimeFormat('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(dateObj);

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.6 }}
      className="px-6 py-8"
    >
      <div className="relative mx-auto max-w-2xl overflow-hidden rounded-3xl border border-[#DFD5C5] bg-white p-7 shadow-md shadow-stone-300/35 sm:p-10">
        <CornerBotanical
          flipX
          className="pointer-events-none absolute -top-3 -right-3 h-28 w-28 opacity-60"
        />

        <div className="relative text-center">
          <p
            className={`text-xs uppercase tracking-[0.22em] ${theme.accentTextClass}`}
          >
            Detalles del día
          </p>
          <h2 className="mt-2 font-serif text-3xl text-stone-800 sm:text-4xl">
            Ceremonia &amp; Brindis
          </h2>
          <FloralDivider className="mt-3" />
        </div>

        <div className="relative mt-8 grid grid-cols-1 gap-6 text-sm text-stone-600 md:grid-cols-2">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FAF7F2] ${theme.accentTextClass}`}
            >
              <Calendar className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-stone-800">Fecha</p>
              <p className="capitalize">{dateText}</p>
              <button
                type="button"
                onClick={() => downloadIcsFile(event)}
                className={`mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${theme.outlineBtnClass}`}
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                <span>Agendar en mi calendario</span>
              </button>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FAF7F2] ${theme.accentTextClass}`}
            >
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <p className="font-medium text-stone-800">Hora</p>
              <p>{timeText} hrs</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FAF7F2] ${theme.accentTextClass}`}
            >
              <MapPin className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-stone-800">{event.venueName}</p>
              <p>{event.venueAddress}</p>
              {event.mapUrl && (
                <a
                  href={event.mapUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${theme.outlineBtnClass}`}
                >
                  Ver ubicación en mapa
                </a>
              )}
            </div>
          </div>

          {event.dressCode && (
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FAF7F2] ${theme.accentTextClass}`}
              >
                <Shirt className="h-4 w-4" />
              </div>
              <div>
                <p className="font-medium text-stone-800">Código de vestimenta</p>
                <p>{event.dressCode}</p>
              </div>
            </div>
          )}
        </div>

        {event.venueImageUrl && (
          <div className="relative mt-7 overflow-hidden rounded-2xl border border-[#DFD5C5] bg-[#FAF7F2]">
            <img
              src={event.venueImageUrl}
              alt={event.venueName}
              loading="lazy"
              className="aspect-[16/9] w-full object-cover"
            />
            <p className="px-4 py-2 text-center text-xs text-stone-600">
              {event.venueName}
            </p>
          </div>
        )}
      </div>
    </motion.section>
  );
}
