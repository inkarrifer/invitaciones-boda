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
  Sparkles,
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
import { BotanicalAmbientBackground } from './BotanicalAmbientBackground';
import { FamilySection } from './FamilySection';
import { GiftRegistrySection } from './GiftRegistrySection';
import { QuoteSection } from './QuoteSection';

interface RoyalBlueInvitationProps {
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
    return `${parts[0][0] ?? ''}&${parts[1][0] ?? ''}`.toUpperCase();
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

function getTimeLeft(targetIso: string) {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

/**
 * Opción C: Diseño editorial amplio con paleta Azul Prusia (#1E466E),
 * Dorado Arena (#C7A972), Crema (#EFECE6) y Blanco (#FFFFFF).
 */
export function RoyalBlueInvitation({
  event,
  guestGroup,
  onReplayEnvelope,
}: RoyalBlueInvitationProps) {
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
  const dayNumber = new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
  }).format(dateObj);
  const monthShort = new Intl.DateTimeFormat('es-PE', {
    month: 'short',
  })
    .format(dateObj)
    .replace('.', '')
    .toUpperCase();
  const yearNumber = dateObj.getFullYear();
  const formattedDate = new Intl.DateTimeFormat('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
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
      className="relative min-h-screen overflow-hidden bg-[#EFECE6] px-4 pt-8 pb-20 text-slate-800 sm:px-6 lg:pt-12"
    >
      <BotanicalAmbientBackground variant="royal" />

      <div className="relative z-10 mx-auto max-w-5xl space-y-8">
        {/* Hero Editorial Asimétrico */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65 }}
          className="grid overflow-hidden rounded-3xl border border-[#C7A972]/60 bg-white shadow-[0_12px_36px_-10px_rgba(199,169,114,0.34),0_4px_18px_-4px_rgba(30,70,110,0.12)] ring-1 ring-[#C7A972]/20 md:grid-cols-12"
        >
          {/* Columna Izquierda Azul Prusia */}
          <div className="relative flex flex-col items-center justify-between bg-[#1E466E] p-8 text-center text-white md:col-span-5 md:p-10">
            <span className="text-[11px] uppercase tracking-[0.3em] text-[#E6CFA3]">
              Guarda la fecha
            </span>

            {event.coverImageUrl ? (
              <div className="my-6 w-full max-w-[260px] overflow-hidden rounded-2xl border-2 border-[#C7A972]/60 bg-[#163554] p-1.5 shadow-xl">
                <img
                  src={event.coverImageUrl}
                  alt={event.coupleNames}
                  className="aspect-[4/5] w-full rounded-xl object-cover"
                />
              </div>
            ) : (
              <div className="my-8 flex flex-col items-center">
                <div className="flex h-32 w-32 flex-col items-center justify-center rounded-full border border-[#C7A972]/60 bg-[#163554]/80 shadow-inner">
                  <span className="font-serif text-3xl tracking-widest text-[#E6CFA3]">
                    {initials}
                  </span>
                  <span className="mt-1 h-px w-10 bg-[#C7A972]/50" />
                  <span className="mt-1 text-[10px] tracking-[0.25em] text-slate-200">
                    {dayNumber} · {monthShort}
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-1">
              <p className="font-serif text-2xl tracking-wide text-[#E6CFA3]">
                {dayNumber} de {monthShort} · {yearNumber}
              </p>
              <p className="text-xs text-slate-200/80">{event.venueName}</p>
            </div>
          </div>

          {/* Columna Derecha Blanca Editorial */}
          <div className="flex flex-col justify-between p-7 sm:p-10 md:col-span-7 md:p-12">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#C7A972]/50 bg-[#FAF8F4] px-4 py-1 text-xs font-medium uppercase tracking-[0.2em] text-[#1E466E]">
                <Sparkles className="h-3.5 w-3.5 text-[#C7A972]" />
                <span>{event.title}</span>
              </div>

              <h1 className="font-serif text-4xl font-medium tracking-tight text-[#1E466E] sm:text-5xl">
                {event.coupleNames}
              </h1>

              {guestGroup && (
                <div className="inline-flex flex-col rounded-2xl border border-[#C7A972]/50 bg-[#FAF8F4] px-5 py-2.5">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#B59457]">
                    Con especial cariño para
                  </span>
                  <span className="mt-0.5 font-serif text-xl text-[#1E466E]">
                    {guestGroup.groupName}
                  </span>
                  {event.requiresToken && (
                    <span className="mt-0.5 text-[11px] text-slate-500">
                      Pase válido para {guestGroup.maxGuests}{' '}
                      {guestGroup.maxGuests === 1 ? 'persona' : 'personas'}
                    </span>
                  )}
                </div>
              )}

              <div className="flex items-center gap-3">
                <span className="h-px w-12 bg-[#C7A972]" />
                <span className="font-serif text-lg italic text-[#B59457]">
                  ¡Nos casamos!
                </span>
              </div>

              <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                {event.welcomeMessage ||
                  'Con el corazón lleno de alegría, te invitamos a ser parte de este momento tan especial en nuestras vidas.'}
              </p>
            </div>

            {/* Cuenta Regresiva integrada */}
            <div className="mt-8 space-y-5">
              <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
                {[
                  { label: 'Días', value: timeLeft.days },
                  { label: 'Horas', value: timeLeft.hours },
                  { label: 'Min', value: timeLeft.minutes },
                  { label: 'Seg', value: timeLeft.seconds },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-[#E2DACD] bg-[#FAF8F4] px-2 py-3 text-center"
                  >
                    <div className="font-serif text-2xl font-semibold text-[#1E466E] sm:text-3xl">
                      {String(item.value).padStart(2, '0')}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-[#9E7F47]">
                      {item.label}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="#confirmar"
                  className="inline-flex items-center gap-2 rounded-full bg-[#1E466E] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white shadow-sm transition hover:bg-[#163554]"
                >
                  Confirmar asistencia
                </a>
                <button
                  type="button"
                  onClick={() => downloadIcsFile(event)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#C7A972]/60 bg-white px-5 py-3 text-xs font-medium text-[#1E466E] transition hover:bg-[#FAF8F4]"
                >
                  <CalendarPlus className="h-4 w-4 text-[#B59457]" />
                  <span>Agendar fecha</span>
                </button>
              </div>
            </div>
          </div>
        </motion.section>

        {/* Familia, Testigos y Padrinos */}
        <QuoteSection
          quoteText={event.quoteText}
          quoteAuthor={event.quoteAuthor}
          variant="royal"
        />

        <FamilySection honorees={event.honorees} variant="royal" />

        {/* Banda Azul Prusia de Detalles del Día */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6 }}
          className="rounded-3xl border border-[#C7A972]/45 bg-[#1E466E] p-7 text-white shadow-[0_14px_38px_-10px_rgba(30,70,110,0.45),0_0_24px_rgba(199,169,114,0.22)] sm:p-10"
        >
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C7A972]/40 bg-[#163554] text-[#E6CFA3]">
                <Calendar className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E6CFA3]">
                  Fecha &amp; Hora
                </p>
                <p className="mt-1 text-sm font-medium capitalize">
                  {formattedDate}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-200/80">
                  <Clock className="h-3.5 w-3.5 text-[#E6CFA3]" />
                  <span>{formattedTime} hrs</span>
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C7A972]/40 bg-[#163554] text-[#E6CFA3]">
                <MapPin className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E6CFA3]">
                  Lugar
                </p>
                <p className="mt-1 text-sm font-medium">{event.venueName}</p>
                <p className="mt-0.5 text-xs text-slate-200/80">
                  {event.venueAddress}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {event.mapUrl && (
                    <a
                      href={event.mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#C7A972] px-3.5 py-1.5 text-xs font-semibold text-[#163554] transition hover:bg-[#D7BA83]"
                    >
                      Ver mapa
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyAddress}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/25 px-3.5 py-1.5 text-xs text-white transition hover:bg-white/10"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-300" />
                        <span>Copiada</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#E6CFA3]" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C7A972]/40 bg-[#163554] text-[#E6CFA3]">
                <Shirt className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E6CFA3]">
                  Vestimenta
                </p>
                <p className="mt-1 text-sm font-medium">
                  {event.dressCode || 'Formal / Elegante'}
                </p>
                {event.dressCodeNote?.trim() && (
                  <p className="mt-1 text-xs italic text-slate-200/80">
                    {event.dressCodeNote}
                  </p>
                )}
              </div>
            </div>
          </div>

          {event.hasSeparateReception && event.receptionVenueName?.trim() ? (
            <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border border-[#C7A972]/45 bg-[#163554]/80 shadow-lg">
                {event.venueImageUrl && (
                  <img
                    src={event.venueImageUrl}
                    alt={event.venueName}
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover"
                  />
                )}
                <div className="p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E6CFA3]">
                    Ceremonia
                  </p>
                  <p className="mt-1 text-sm font-medium text-white">
                    {event.venueName}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-200/80">
                    {event.venueAddress}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-200/80">
                    <Clock className="h-3.5 w-3.5 text-[#E6CFA3]" />
                    <span>{formattedTime} hrs</span>
                  </p>
                  {event.mapUrl && (
                    <a
                      href={event.mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#C7A972] px-3.5 py-1.5 text-xs font-semibold text-[#163554] transition hover:bg-[#D7BA83]"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span>Ver mapa</span>
                    </a>
                  )}
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#C7A972]/45 bg-[#163554]/80 shadow-lg">
                {event.receptionImageUrl && (
                  <img
                    src={event.receptionImageUrl}
                    alt={event.receptionVenueName}
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover"
                  />
                )}
                <div className="p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E6CFA3]">
                    Recepción / Fiesta
                  </p>
                  <p className="mt-1 text-sm font-medium text-white">
                    {event.receptionVenueName}
                  </p>
                  {event.receptionVenueAddress && (
                    <p className="mt-0.5 text-xs text-slate-200/80">
                      {event.receptionVenueAddress}
                    </p>
                  )}
                  {event.receptionDate && (
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-200/80">
                      <Clock className="h-3.5 w-3.5 text-[#E6CFA3]" />
                      <span>
                        {new Intl.DateTimeFormat('es-PE', {
                          hour: '2-digit',
                          minute: '2-digit',
                        }).format(new Date(event.receptionDate))}{' '}
                        hrs
                      </span>
                    </p>
                  )}
                  {event.receptionMapUrl && (
                    <a
                      href={event.receptionMapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#C7A972] px-3.5 py-1.5 text-xs font-semibold text-[#163554] transition hover:bg-[#D7BA83]"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span>Ver mapa recepción</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          ) : (
            event.venueImageUrl && (
              <div className="mx-auto mt-7 max-w-2xl overflow-hidden rounded-2xl border border-[#C7A972]/45 bg-[#163554] shadow-lg">
                <img
                  src={event.venueImageUrl}
                  alt={event.venueName}
                  loading="lazy"
                  className="aspect-[16/9] w-full object-cover"
                />
                <p className="px-4 py-2 text-center text-xs text-[#E6CFA3]">
                  {event.venueName}
                </p>
              </div>
            )
          )}
        </motion.section>

        {/* Historia */}
        {event.storyText?.trim() && (
          <section className="rounded-3xl border border-[#C7A972]/55 bg-white p-8 shadow-[0_10px_30px_-10px_rgba(199,169,114,0.28)] ring-1 ring-[#C7A972]/15">
            <div className="flex items-center gap-2 text-[#C7A972]">
              <Heart className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#1E466E]">
                Nuestra Historia
              </span>
            </div>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {event.storyText}
            </p>
          </section>
        )}

        {event.photos.length > 0 && (
          <section className="rounded-3xl border border-[#C7A972]/55 bg-white p-7 shadow-[0_10px_30px_-10px_rgba(199,169,114,0.28)] ring-1 ring-[#C7A972]/15 sm:p-9">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#B59457]">
                  Momentos compartidos
                </p>
                <h2 className="mt-1 font-serif text-3xl text-[#1E466E]">
                  Nuestra Galería
                </h2>
              </div>
              <span className="hidden h-px max-w-xs flex-1 bg-[#C7A972]/45 sm:block" />
            </div>

            <div
              className={`grid gap-3.5 sm:gap-4 ${
                event.photos.length === 1
                  ? 'mx-auto max-w-xl grid-cols-1'
                  : event.photos.length === 2
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : event.photos.length === 4 || event.photos.length === 5
                      ? 'grid-cols-2 md:grid-cols-4'
                      : 'grid-cols-2 md:grid-cols-3'
              }`}
            >
              {event.photos.map((photo, index) => {
                const isDesktopFeatured =
                  event.photos.length === 5 && index === 0;
                const isMobileSpan =
                  event.photos.length % 2 === 1 && index === 0;
                return (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setSelectedPhoto(photo)}
                    className={`group relative cursor-pointer overflow-hidden rounded-2xl border border-[#C7A972]/45 bg-[#FAF8F4] p-1 shadow-sm transition hover:shadow-md ${
                      isDesktopFeatured
                        ? 'col-span-2 aspect-[16/10] md:col-span-2 md:row-span-2 md:aspect-auto'
                        : isMobileSpan
                          ? 'col-span-2 aspect-[16/10] md:col-span-1 md:aspect-[4/5]'
                          : 'aspect-[4/5]'
                    }`}
                  >
                    <div className="relative h-full w-full overflow-hidden rounded-xl">
                      <img
                        src={photo.url}
                        alt={photo.caption || event.coupleNames}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      {photo.caption && (
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#163554]/85 via-[#163554]/30 to-transparent px-3 pt-6 pb-2.5 text-left text-xs text-white">
                          {photo.caption}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <GiftRegistrySection
          event={event}
          guestGroup={guestGroup}
          variant="royal"
        />

        {/* Sección de Confirmación (2 columnas en desktop, sin siglas RSVP) */}
        <section
          id="confirmar"
          className="grid overflow-hidden rounded-3xl border border-[#C7A972]/60 bg-white shadow-[0_12px_36px_-10px_rgba(199,169,114,0.34),0_4px_18px_-4px_rgba(30,70,110,0.12)] ring-1 ring-[#C7A972]/20 md:grid-cols-12"
        >
          <div className="flex flex-col justify-between bg-[#F7F4EE] p-7 sm:p-10 md:col-span-5">
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#B59457]">
                Confirmar tu asistencia
              </p>
              <h2 className="font-serif text-3xl text-[#1E466E] sm:text-4xl">
                ¿Nos acompañas en este día?
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Tu presencia significa muchísimo para nosotros. Por favor
                regístranos tu respuesta para organizar cada detalle con cariño.
              </p>
            </div>

            <div className="mt-8 rounded-2xl border border-[#E2DACD] bg-white p-4 text-xs text-slate-600">
              <p className="font-semibold text-[#1E466E]">{event.title}</p>
              <p className="mt-1 capitalize">{formattedDate} · {formattedTime}</p>
              <p className="mt-1 text-slate-500">
                {event.hasSeparateReception && event.receptionVenueName?.trim()
                  ? `Ceremonia: ${event.venueName}`
                  : event.venueName}
              </p>
              {event.hasSeparateReception &&
                event.receptionVenueName?.trim() && (
                  <p className="mt-0.5 text-slate-500">
                    Recepción: {event.receptionVenueName}
                    {event.receptionDate
                      ? ` · ${new Intl.DateTimeFormat('es-PE', {
                          hour: '2-digit',
                          minute: '2-digit',
                        }).format(new Date(event.receptionDate))}`
                      : ''}
                  </p>
                )}
            </div>
          </div>

          <div className="p-7 sm:p-10 md:col-span-7">
            {result ? (
              <div className="flex h-full flex-col items-center justify-center space-y-5 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  {result.status === 'CONFIRMED' ? (
                    <CheckCircle2 className="h-7 w-7" />
                  ) : (
                    <HeartHandshake className="h-7 w-7 text-[#C7A972]" />
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="font-serif text-3xl text-[#1E466E]">
                    {result.status === 'CONFIRMED'
                      ? '¡Confirmación registrada!'
                      : 'Gracias por avisarnos'}
                  </h3>
                  <p className="text-sm text-slate-600">
                    {result.status === 'CONFIRMED'
                      ? `¡Qué alegría contar contigo, ${result.fullName}! Registramos ${result.guestCount} ${result.guestCount === 1 ? 'lugar' : 'lugares'}.`
                      : `Lamentamos que no puedas acompañarnos, ${result.fullName}. Te tendremos muy presente.`}
                  </p>
                </div>

                {result.whatsappUrl && (
                  <div className="w-full max-w-sm pt-2">
                    <a
                      href={result.whatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#20bd5a]"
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
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setStatus('CONFIRMED')}
                    className={`cursor-pointer rounded-xl border px-4 py-3 text-xs font-semibold transition ${
                      status === 'CONFIRMED'
                        ? 'border-[#1E466E] bg-[#1E466E] text-white'
                        : 'border-[#D8D1C5] bg-[#FAF8F4] text-slate-600 hover:border-[#1E466E]/50'
                    }`}
                  >
                    ✓ Sí, asistiré
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus('DECLINED')}
                    className={`cursor-pointer rounded-xl border px-4 py-3 text-xs font-semibold transition ${
                      status === 'DECLINED'
                        ? 'border-[#1E466E] bg-[#1E466E] text-white'
                        : 'border-[#D8D1C5] bg-[#FAF8F4] text-slate-600 hover:border-[#1E466E]/50'
                    }`}
                  >
                    ✕ No podré asistir
                  </button>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Nombre completo *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ej. María Fernández"
                    className="w-full rounded-xl border border-[#D8D1C5] bg-[#FAF8F4] px-4 py-2.5 text-sm outline-none focus:border-[#1E466E] focus:bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Teléfono / WhatsApp
                    </label>
                    <input
                      type="tel"
                      maxLength={30}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Ej. 999 888 777"
                      className="w-full rounded-xl border border-[#D8D1C5] bg-[#FAF8F4] px-4 py-2.5 text-sm outline-none focus:border-[#1E466E] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Correo electrónico
                    </label>
                    <input
                      type="email"
                      maxLength={120}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="opcional@correo.com"
                      className="w-full rounded-xl border border-[#D8D1C5] bg-[#FAF8F4] px-4 py-2.5 text-sm outline-none focus:border-[#1E466E] focus:bg-white"
                    />
                  </div>
                </div>

                {status === 'CONFIRMED' && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Cantidad de personas
                      </label>
                      <select
                        value={guestCount}
                        onChange={(e) => setGuestCount(Number(e.target.value))}
                        className="w-full rounded-xl border border-[#D8D1C5] bg-[#FAF8F4] px-4 py-2.5 text-sm outline-none focus:border-[#1E466E] focus:bg-white"
                      >
                        {seatNumbers.map((n) => (
                          <option key={n} value={n}>
                            {n} {n === 1 ? 'persona' : 'personas'}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Restricciones alimentarias
                      </label>
                      <input
                        type="text"
                        maxLength={300}
                        value={dietaryNotes}
                        onChange={(e) => setDietaryNotes(e.target.value)}
                        placeholder="Ninguna / Vegetariano..."
                        className="w-full rounded-xl border border-[#D8D1C5] bg-[#FAF8F4] px-4 py-2.5 text-sm outline-none focus:border-[#1E466E] focus:bg-white"
                      />
                    </div>
                  </div>
                )}

                {status === 'CONFIRMED' && guestCount > 1 && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Nombres de acompañantes
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={companionNames}
                      onChange={(e) => setCompanionNames(e.target.value)}
                      placeholder="Ej. Juan Pérez, Sofía Pérez"
                      className="w-full rounded-xl border border-[#D8D1C5] bg-[#FAF8F4] px-4 py-2.5 text-sm outline-none focus:border-[#1E466E] focus:bg-white"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Mensaje o dedicatoria para los novios
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={messageToCouple}
                    onChange={(e) => setMessageToCouple(e.target.value)}
                    placeholder="Escríbeles unas palabras..."
                    className="w-full resize-none rounded-xl border border-[#D8D1C5] bg-[#FAF8F4] px-4 py-2.5 text-sm outline-none focus:border-[#1E466E] focus:bg-white"
                  />
                </div>

                {error && (
                  <p className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-600">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#1E466E] px-6 py-3.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#163554] disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {submitting
                      ? 'Guardando confirmación...'
                      : 'Confirmar asistencia'}
                  </span>
                </button>
              </form>
            )}
          </div>
        </section>

        <footer className="space-y-2 pt-2 text-center text-xs text-slate-500">
          <p className="font-serif text-sm text-[#1E466E]">
            {event.coupleNames} · {event.title}
          </p>
          <button
            type="button"
            onClick={onReplayEnvelope}
            className="cursor-pointer underline underline-offset-4 transition hover:text-[#1E466E]"
          >
            Volver a abrir el sobre
          </button>
        </footer>
      </div>

      {/* Lightbox */}
      <AnimatePresence>
        {selectedPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedPhoto(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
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
              className="max-h-[85vh] max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
              <img
                src={selectedPhoto.url}
                alt={selectedPhoto.caption || event.coupleNames}
                className="max-h-[75vh] w-auto object-contain"
              />
              {selectedPhoto.caption && (
                <p className="px-4 py-3 text-center text-sm text-slate-700">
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
