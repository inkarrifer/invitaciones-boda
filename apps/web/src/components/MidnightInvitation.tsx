import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Heart,
  HeartHandshake,
  MapPin,
  MessageCircle,
  Send,
  Shirt,
  X,
} from 'lucide-react';
import {
  getSavedRsvp,
  saveRsvpLocally,
  submitRsvp,
  type CreateRsvpResponse,
  type EventPhoto,
  type PublicEvent,
  type PublicGuestGroup,
  type RsvpStatus,
} from '../lib/api';
import { FamilySection } from './FamilySection';
import { GiftRegistrySection } from './GiftRegistrySection';
import { QuoteSection } from './QuoteSection';
import { StarfieldBackground } from './StarfieldBackground';

interface MidnightInvitationProps {
  event: PublicEvent;
  guestGroup?: PublicGuestGroup | null;
  onReplayEnvelope: () => void;
}

function getCoupleInitials(coupleNames: string): string {
  const parts = coupleNames
    .split(/&|y|\+/i)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
  return coupleNames.slice(0, 2).toUpperCase() || 'B';
}

function formatIcsDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function downloadIcsFile(event: PublicEvent) {
  const start = new Date(event.eventDate);
  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  const hasReception =
    event.hasSeparateReception && Boolean(event.receptionVenueName?.trim());
  const receptionSummary = hasReception
    ? `\\nRecepción: ${event.receptionVenueName}${event.receptionVenueAddress ? ` - ${event.receptionVenueAddress}` : ''}`
    : '';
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
    `LOCATION:${event.venueName}, ${event.venueAddress}`,
    `DESCRIPTION:Ceremonia de ${event.coupleNames}${receptionSummary}`,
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

function CornerBrackets() {
  return (
    <>
      <span className="pointer-events-none absolute top-3.5 left-3.5 h-5 w-5 border-t border-l border-[#D4AF37]/40" />
      <span className="pointer-events-none absolute top-3.5 right-3.5 h-5 w-5 border-t border-r border-[#D4AF37]/40" />
      <span className="pointer-events-none absolute bottom-3.5 left-3.5 h-5 w-5 border-b border-l border-[#D4AF37]/40" />
      <span className="pointer-events-none absolute right-3.5 bottom-3.5 h-5 w-5 border-r border-b border-[#D4AF37]/40" />
    </>
  );
}

function getTimeLeft(targetIso: string) {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

export function MidnightInvitation({
  event,
  guestGroup,
  onReplayEnvelope,
}: MidnightInvitationProps) {
  const [copied, setCopied] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<EventPhoto | null>(null);
  const [timeLeft, setTimeLeft] = useState(() => getTimeLeft(event.eventDate));

  const [status, setStatus] = useState<RsvpStatus>('CONFIRMED');
  const [fullName, setFullName] = useState(guestGroup?.groupName ?? '');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [guestCount, setGuestCount] = useState(
    guestGroup ? Math.max(1, guestGroup.maxGuests) : 1,
  );
  const [companionNames, setCompanionNames] = useState('');
  const [dietaryNotes, setDietaryNotes] = useState('');
  const [messageToCouple, setMessageToCouple] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateRsvpResponse | null>(() => {
    if (guestGroup?.alreadyResponded && guestGroup.existingRsvp) {
      return {
        id: guestGroup.existingRsvp.id,
        fullName: guestGroup.existingRsvp.fullName,
        status: guestGroup.existingRsvp.status,
        guestCount: guestGroup.existingRsvp.guestCount,
        createdAt: guestGroup.existingRsvp.createdAt,
        eventSlug: event.slug,
        whatsappUrl: null,
      };
    }
    return guestGroup ? null : getSavedRsvp(event.slug);
  });

  const maxSeatOptions = guestGroup
    ? Math.max(1, guestGroup.maxGuests)
    : 6;
  const seatNumbers = Array.from({ length: maxSeatOptions }, (_, i) => i + 1);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTimeLeft(getTimeLeft(event.eventDate));
    }, 1000);
    return () => window.clearInterval(id);
  }, [event.eventDate]);

  const dateObj = new Date(event.eventDate);
  const formattedDate = new Intl.DateTimeFormat('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(dateObj);
  const formattedTime = new Intl.DateTimeFormat('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(dateObj);

  async function handleCopyAddress() {
    const text = `${event.venueName} - ${event.venueAddress}`;
    await navigator.clipboard?.writeText(text).catch(() => null);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await submitRsvp(event.slug, {
        fullName,
        phone: phone || undefined,
        email: email || undefined,
        status,
        guestCount: status === 'CONFIRMED' ? guestCount : undefined,
        companionNames:
          status === 'CONFIRMED' && guestCount > 1
            ? companionNames || undefined
            : undefined,
        dietaryNotes:
          status === 'CONFIRMED' ? dietaryNotes || undefined : undefined,
        messageToCouple: messageToCouple || undefined,
        inviteToken: guestGroup?.inviteToken,
      });
      if (!guestGroup) {
        saveRsvpLocally(event.slug, response);
      }
      setResult(response);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Ocurrió un error al enviar tu respuesta.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const initials = getCoupleInitials(event.coupleNames);

  return (
    <motion.main
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6 }}
      className="relative min-h-screen overflow-hidden bg-[#090D16] px-4 pt-10 pb-16 text-slate-100 sm:px-6"
    >
      <StarfieldBackground />

      <div className="relative z-10 mx-auto max-w-3xl space-y-6">
        {/* Tarjeta Principal */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="relative rounded-3xl border border-[#D4AF37]/25 bg-[#0F1624]/90 p-7 text-center shadow-2xl shadow-black/60 backdrop-blur-md sm:p-10"
        >
          <CornerBrackets />

          {/* Monograma circular dorado */}
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-[#D4AF37]/60 bg-[#0B101B] p-1">
            <div className="flex h-full w-full items-center justify-center rounded-full border border-[#D4AF37]/40 font-serif text-xl tracking-widest text-[#E5C158]">
              {initials}
            </div>
          </div>

          <div className="mt-5 inline-flex rounded-full border border-[#D4AF37]/30 bg-[#141D30] px-4 py-1 text-[10px] uppercase tracking-[0.28em] text-[#D4AF37]">
            Ceremonia Oficial
          </div>

          <h2 className="mt-4 bg-gradient-to-r from-[#F3E5AB] via-[#D4AF37] to-[#C59B27] bg-clip-text font-serif text-3xl font-semibold tracking-[0.14em] text-transparent uppercase sm:text-4xl">
            {event.title}
          </h2>

          <p className="mt-1 text-[10px] uppercase tracking-[0.35em] text-slate-400">
            DE
          </p>

          <h1 className="mt-2 font-serif text-4xl font-medium text-white sm:text-5xl">
            {event.coupleNames}
          </h1>

          {guestGroup && (
            <div className="mx-auto mt-4 inline-flex flex-col items-center rounded-2xl border border-[#D4AF37]/35 bg-[#141D30]/90 px-6 py-2.5">
              <span className="text-[10px] uppercase tracking-[0.26em] text-[#D4AF37]">
                Con especial cariño para
              </span>
              <span className="mt-0.5 font-serif text-xl text-[#F3E5AB]">
                {guestGroup.groupName}
              </span>
              {event.requiresToken && (
                <span className="mt-0.5 text-[11px] text-slate-300">
                  Pase válido para {guestGroup.maxGuests}{' '}
                  {guestGroup.maxGuests === 1 ? 'persona' : 'personas'}
                </span>
              )}
            </div>
          )}

          {event.coverImageUrl && (
            <div className="mx-auto mt-6 max-w-xs overflow-hidden rounded-2xl border border-[#D4AF37]/35 bg-[#090D16] p-1.5 shadow-lg">
              <img
                src={event.coverImageUrl}
                alt={event.coupleNames}
                className="aspect-[4/3] w-full rounded-xl object-cover"
              />
            </div>
          )}

          <p className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-slate-300">
            {event.welcomeMessage ||
              'Con gran alegría tenemos el honor de invitarte a compartir este momento tan especial en nuestras vidas.'}
          </p>

          {/* Bloque Fecha & Lugar */}
          <div className="mt-7 grid grid-cols-1 gap-4 rounded-2xl border border-[#D4AF37]/20 bg-[#0B101B]/80 p-5 text-left sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/30 bg-[#131C2E] text-[#D4AF37]">
                <Calendar className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
                  Fecha &amp; Hora
                </p>
                <p className="mt-0.5 text-sm font-medium capitalize text-white">
                  {formattedDate}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                  <Clock className="h-3 w-3 text-[#D4AF37]" />
                  <span>{formattedTime}</span>
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 border-t border-[#D4AF37]/15 pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/30 bg-[#131C2E] text-[#D4AF37]">
                <MapPin className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
                  {event.hasSeparateReception && event.receptionVenueName?.trim()
                    ? 'Ceremonia'
                    : 'Recepción & Ceremonia'}
                </p>
                <p className="mt-0.5 text-sm font-medium text-white">
                  {event.venueName}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {event.venueAddress}
                </p>
              </div>
            </div>
          </div>

          {event.hasSeparateReception && event.receptionVenueName?.trim() ? (
            <div className="mt-5 grid grid-cols-1 gap-4 text-left sm:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#0B101B]">
                {event.venueImageUrl && (
                  <img
                    src={event.venueImageUrl}
                    alt={event.venueName}
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover"
                  />
                )}
                <div className="p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
                    Ceremonia
                  </p>
                  <p className="mt-1 text-sm font-medium text-white">
                    {event.venueName}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {event.venueAddress}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-300">
                    <Clock className="h-3 w-3 text-[#D4AF37]" />
                    <span>{formattedTime}</span>
                  </p>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#0B101B]">
                {event.receptionImageUrl && (
                  <img
                    src={event.receptionImageUrl}
                    alt={event.receptionVenueName}
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover"
                  />
                )}
                <div className="p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
                    Recepción / Fiesta
                  </p>
                  <p className="mt-1 text-sm font-medium text-white">
                    {event.receptionVenueName}
                  </p>
                  {event.receptionVenueAddress && (
                    <p className="mt-0.5 text-xs text-slate-400">
                      {event.receptionVenueAddress}
                    </p>
                  )}
                  {event.receptionDate && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-300">
                      <Clock className="h-3 w-3 text-[#D4AF37]" />
                      <span>
                        {new Intl.DateTimeFormat('es-PE', {
                          hour: '2-digit',
                          minute: '2-digit',
                        }).format(new Date(event.receptionDate))}
                      </span>
                    </p>
                  )}
                  {event.receptionMapUrl && (
                    <a
                      href={event.receptionMapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 px-3 py-1 text-[11px] font-medium text-[#E5C158] transition hover:bg-[#131C2E]"
                    >
                      <MapPin className="h-3 w-3" />
                      <span>Ver mapa recepción</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          ) : (
            event.venueImageUrl && (
              <div className="mt-5 overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#0B101B]">
                <img
                  src={event.venueImageUrl}
                  alt={event.venueName}
                  loading="lazy"
                  className="aspect-[16/9] w-full object-cover"
                />
                <p className="px-4 py-2 text-center text-[11px] text-slate-300">
                  {event.venueName}
                </p>
              </div>
            )
          )}

          {event.dressCode && (
            <div className="mt-4 space-y-1 text-center">
              <p className="inline-flex items-center gap-2 text-xs text-slate-300">
                <Shirt className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Código de vestimenta: {event.dressCode}</span>
              </p>
              {event.dressCodeNote?.trim() && (
                <p className="text-[11px] italic text-slate-400">
                  {event.dressCodeNote}
                </p>
              )}
            </div>
          )}

          {/* Botones de ubicación y calendario */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {event.mapUrl && (
              <a
                href={event.mapUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#E5C158] via-[#D4AF37] to-[#B68D2C] px-5 py-2.5 text-xs font-semibold text-[#090D16] shadow-md transition hover:brightness-105"
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>Abrir en Google Maps</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleCopyAddress}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-[#131B2C] px-4 py-2.5 text-xs font-medium text-slate-200 transition hover:border-[#D4AF37]/50"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>¡Copiada!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span>Copiar Dirección</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => downloadIcsFile(event)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-[#131B2C] px-4 py-2.5 text-xs font-medium text-slate-200 transition hover:border-[#D4AF37]/50"
            >
              <CalendarPlus className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Agendar</span>
            </button>
          </div>
        </motion.section>

        {/* Cuenta Regresiva */}
        <section className="rounded-3xl border border-[#D4AF37]/20 bg-[#0F1624]/90 p-5 text-center backdrop-blur-md">
          <p className="mb-3 text-[10px] uppercase tracking-[0.26em] text-[#D4AF37]">
            Falta muy poco
          </p>
          <div className="grid grid-cols-4 gap-2.5">
            {[
              { label: 'Días', value: timeLeft.days },
              { label: 'Horas', value: timeLeft.hours },
              { label: 'Min', value: timeLeft.minutes },
              { label: 'Seg', value: timeLeft.seconds },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-[#D4AF37]/15 bg-[#0B101B] px-2 py-3"
              >
                <div className="font-serif text-2xl font-semibold text-[#F3E5AB] sm:text-3xl">
                  {String(item.value).padStart(2, '0')}
                </div>
                <div className="mt-0.5 text-[10px] uppercase tracking-wider text-slate-400">
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        <QuoteSection
          quoteText={event.quoteText}
          quoteAuthor={event.quoteAuthor}
          variant="midnight"
        />

        <FamilySection honorees={event.honorees} variant="midnight" />

        {/* Historia, Galería y Mesa de Regalos (si existen) */}
        {event.storyText?.trim() && (
          <section className="rounded-3xl border border-[#D4AF37]/20 bg-[#0F1624]/90 p-7 text-center backdrop-blur-md">
            <Heart className="mx-auto h-5 w-5 text-[#D4AF37]" />
            <h2 className="mt-2 font-serif text-2xl text-white">
              Nuestra Historia
            </h2>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-300">
              {event.storyText}
            </p>
          </section>
        )}

        {event.photos.length > 0 && (
          <section className="space-y-4">
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-[0.25em] text-[#D4AF37]">
                Momentos
              </p>
              <h2 className="mt-1 font-serif text-3xl text-white">
                Nuestra Galería
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
              {event.photos.map((photo, index) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setSelectedPhoto(photo)}
                  className={`group relative cursor-pointer overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#0F1624] ${
                    event.photos.length % 2 === 1 && index === 0
                      ? 'col-span-2 aspect-[16/10] md:col-span-1 md:aspect-[4/5]'
                      : 'aspect-[4/5]'
                  }`}
                >
                  <img
                    src={photo.url}
                    alt={photo.caption || event.coupleNames}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  {photo.caption && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-3 pt-6 pb-2.5 text-left text-xs text-slate-100">
                      {photo.caption}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </section>
        )}

        <GiftRegistrySection
          event={event}
          guestGroup={guestGroup}
          variant="midnight"
        />

        {/* Formulario RSVP */}
        <section
          id="rsvp"
          className="relative rounded-3xl border border-[#D4AF37]/25 bg-[#0F1624]/90 p-7 shadow-2xl shadow-black/60 backdrop-blur-md sm:p-9"
        >
          {result ? (
            <div className="space-y-5 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#D4AF37]/30 bg-[#131C2E]">
                {result.status === 'CONFIRMED' ? (
                  <CheckCircle2 className="h-7 w-7 text-emerald-400" />
                ) : (
                  <HeartHandshake className="h-7 w-7 text-[#D4AF37]" />
                )}
              </div>

              <div className="space-y-2">
                <h2 className="font-serif text-3xl text-white">
                  {result.status === 'CONFIRMED'
                    ? '¡Confirmación registrada!'
                    : 'Gracias por avisarnos'}
                </h2>
                <p className="text-sm text-slate-300">
                  {result.status === 'CONFIRMED'
                    ? `¡Qué alegría contar contigo, ${result.fullName}! Registramos ${result.guestCount} ${result.guestCount === 1 ? 'lugar' : 'lugares'}.`
                    : `Lamentamos que no puedas acompañarnos, ${result.fullName}. Te tendremos muy presente.`}
                </p>
              </div>

              {result.whatsappUrl && (
                <div className="pt-2">
                  <a
                    href={result.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#20bd5a]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>Avisar por WhatsApp a los novios</span>
                  </a>
                </div>
              )}

              <p className="text-xs text-slate-400">
                Si necesitas modificar algún dato, contáctanos por WhatsApp.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#D4AF37]">
                    Registro de Invitados
                  </p>
                  <h2 className="mt-1 font-serif text-2xl text-white sm:text-3xl">
                    Confirmación de Asistencia
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-950/50 px-3 py-1 text-[11px] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Invitación Activa
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Nombre completo del invitado *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ej. María Fernández"
                    className="w-full rounded-xl border border-slate-700 bg-[#0B101B] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-[#D4AF37]"
                  />
                </div>

                {status === 'CONFIRMED' && (
                  <div>
                    <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      Pases solicitados
                    </label>
                    <select
                      value={guestCount}
                      onChange={(e) => setGuestCount(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-700 bg-[#0B101B] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#D4AF37]"
                    >
                      {seatNumbers.map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'Persona' : 'Personas'}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Estado de confirmación
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setStatus('CONFIRMED')}
                    className={`cursor-pointer rounded-xl border px-4 py-2.5 text-xs font-medium transition ${
                      status === 'CONFIRMED'
                        ? 'border-[#D4AF37] bg-[#161F33] text-[#F3E5AB]'
                        : 'border-slate-700 bg-[#0B101B] text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    ✓ Asistiré con gusto
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus('DECLINED')}
                    className={`cursor-pointer rounded-xl border px-4 py-2.5 text-xs font-medium transition ${
                      status === 'DECLINED'
                        ? 'border-[#D4AF37] bg-[#161F33] text-[#F3E5AB]'
                        : 'border-slate-700 bg-[#0B101B] text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    ✕ No podré asistir
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="tel"
                    maxLength={30}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Ej. 999 888 777"
                    className="w-full rounded-xl border border-slate-700 bg-[#0B101B] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    maxLength={120}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="opcional@correo.com"
                    className="w-full rounded-xl border border-slate-700 bg-[#0B101B] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              {status === 'CONFIRMED' && guestCount > 1 && (
                <div>
                  <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Nombres de acompañantes
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={companionNames}
                    onChange={(e) => setCompanionNames(e.target.value)}
                    placeholder="Ej. Juan Pérez, Sofía Pérez"
                    className="w-full rounded-xl border border-slate-700 bg-[#0B101B] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-[#D4AF37]"
                  />
                </div>
              )}

              {status === 'CONFIRMED' && (
                <div>
                  <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Alergias o restricciones alimentarias
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={dietaryNotes}
                    onChange={(e) => setDietaryNotes(e.target.value)}
                    placeholder="Ninguna / Vegetariano..."
                    className="w-full rounded-xl border border-slate-700 bg-[#0B101B] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-[#D4AF37]"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Mensaje para los novios
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={messageToCouple}
                  onChange={(e) => setMessageToCouple(e.target.value)}
                  placeholder="Escríbeles unas palabras..."
                  className="w-full resize-none rounded-xl border border-slate-700 bg-[#0B101B] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-[#D4AF37]"
                />
              </div>

              {error && (
                <p className="rounded-xl bg-rose-950/60 px-4 py-2.5 text-xs text-rose-300">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E5C158] via-[#D4AF37] to-[#B68D2C] px-6 py-3.5 text-xs font-bold uppercase tracking-[0.18em] text-[#090D16] shadow-lg transition hover:brightness-105 disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                <span>
                  {submitting
                    ? 'Guardando...'
                    : 'Confirmar Asistencia'}
                </span>
              </button>
            </form>
          )}
        </section>

        <footer className="space-y-2.5 pt-5 text-center text-xs text-slate-400">
          <p className="font-serif text-lg font-medium italic text-[#E5C158] sm:text-xl">
            {event.coupleNames}
          </p>
          <p className="text-xs uppercase tracking-[0.22em] text-slate-400">
            {formattedDate} · {event.title}
          </p>
          <button
            type="button"
            onClick={onReplayEnvelope}
            className="cursor-pointer underline underline-offset-4 transition hover:text-slate-300"
          >
            Volver a abrir el sobre
          </button>
        </footer>
      </div>

      {/* Lightbox de fotos */}
      <AnimatePresence>
        {selectedPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedPhoto(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
          >
            <button
              type="button"
              onClick={() => setSelectedPhoto(null)}
              aria-label="Cerrar foto"
              className="absolute top-4 right-4 cursor-pointer rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85vh] max-w-2xl overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-[#0F1624] shadow-2xl"
            >
              <img
                src={selectedPhoto.url}
                alt={selectedPhoto.caption || event.coupleNames}
                className="max-h-[75vh] w-auto object-contain"
              />
              {selectedPhoto.caption && (
                <p className="px-4 py-3 text-center text-sm text-slate-200">
                  {selectedPhoto.caption}
                </p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.main>
  );
}
