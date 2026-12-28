import { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, HeartHandshake, MessageCircle, Send } from 'lucide-react';
import {
  getSavedRsvp,
  saveRsvpLocally,
  submitRsvp,
  type CreateRsvpResponse,
  type PublicEvent,
  type PublicGuestGroup,
  type RsvpStatus,
} from '../lib/api';

interface RsvpSectionProps {
  eventSlug: string;
  event?: PublicEvent;
  guestGroup?: PublicGuestGroup | null;
  requiresToken?: boolean;
  variant?: 'light' | 'royal';
}

export function RsvpSection({
  eventSlug,
  event,
  guestGroup,
  requiresToken = false,
  variant = 'light',
}: RsvpSectionProps) {
  const isRoyal = variant === 'royal';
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
        eventSlug,
        whatsappUrl: null,
      };
    }
    return guestGroup ? null : getSavedRsvp(eventSlug);
  });

  const maxSeatOptions = guestGroup
    ? Math.max(1, guestGroup.maxGuests)
    : 6;
  const seatNumbers = Array.from({ length: maxSeatOptions }, (_, i) => i + 1);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await submitRsvp(eventSlug, {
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
        saveRsvpLocally(eventSlug, response);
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

  const formattedEventDate = event
    ? new Intl.DateTimeFormat('es-PE', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date(event.eventDate))
    : null;
  const formattedEventTime = event
    ? new Intl.DateTimeFormat('es-PE', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(event.eventDate))
    : null;

  const formContent = result ? (
    <div
      className={`space-y-5 text-center ${
        isRoyal ? 'flex h-full flex-col items-center justify-center' : ''
      }`}
    >
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        {result.status === 'CONFIRMED' ? (
          <CheckCircle2 className="h-7 w-7" />
        ) : (
          <HeartHandshake
            className={`h-7 w-7 ${isRoyal ? 'text-[#C7A972]' : 'text-amber-600'}`}
          />
        )}
      </div>

      <div className="space-y-2">
        <h2
          className={`font-serif text-3xl ${
            isRoyal ? 'text-[#1E466E]' : 'text-stone-800'
          }`}
        >
          {result.status === 'CONFIRMED'
            ? '¡Confirmación registrada!'
            : 'Gracias por avisarnos'}
        </h2>
        <p className={`text-sm ${isRoyal ? 'text-slate-600' : 'text-stone-600'}`}>
          {result.status === 'CONFIRMED'
            ? `¡Qué alegría contar contigo, ${result.fullName}! Registramos ${result.guestCount} ${result.guestCount === 1 ? 'lugar' : 'lugares'}.`
            : `Lamentamos que no puedas acompañarnos, ${result.fullName}. Te tendremos muy presente.`}
        </p>
      </div>

      {result.whatsappUrl && (
        <div className={`pt-2 ${isRoyal ? 'w-full max-w-sm' : ''}`}>
          <a
            href={result.whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#20bd5a]"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Avisar por WhatsApp a los novios</span>
          </a>
          <p className="mt-2 text-xs text-stone-400">
            Se abrirá WhatsApp con un mensaje ya preparado.
          </p>
        </div>
      )}

      <p className="text-xs text-stone-400">
        Si necesitas modificar algún dato, contáctanos por WhatsApp.
      </p>
    </div>
  ) : (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!isRoyal && (
        <div className="text-center">
          <p className="text-xs uppercase tracking-[0.22em] text-[#8C7250]">
            Confirmación
          </p>
          <h2 className="mt-2 font-serif text-3xl text-stone-800">
            ¿Nos acompañas?
          </h2>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 pt-1">
        <button
          type="button"
          onClick={() => setStatus('CONFIRMED')}
          className={`rounded-2xl border px-4 py-3 text-sm font-medium transition ${
            status === 'CONFIRMED'
              ? isRoyal
                ? 'border-[#1E466E] bg-[#1E466E] text-white'
                : 'border-stone-800 bg-stone-800 text-stone-50'
              : isRoyal
                ? 'border-[#E2DACD] bg-[#FAF8F4] text-[#1E466E] hover:border-[#C7A972]'
                : 'border-stone-200 bg-[#FAF7F2] text-stone-600 hover:border-stone-300'
          }`}
        >
          {isRoyal ? '✓ Sí, asistiré' : '¡Sí, allí estaré!'}
        </button>
        <button
          type="button"
          onClick={() => setStatus('DECLINED')}
          className={`rounded-2xl border px-4 py-3 text-sm font-medium transition ${
            status === 'DECLINED'
              ? isRoyal
                ? 'border-[#1E466E] bg-[#1E466E] text-white'
                : 'border-stone-800 bg-stone-800 text-stone-50'
              : isRoyal
                ? 'border-[#E2DACD] bg-[#FAF8F4] text-[#1E466E] hover:border-[#C7A972]'
                : 'border-stone-200 bg-[#FAF7F2] text-stone-600 hover:border-stone-300'
          }`}
        >
          {isRoyal ? '✕ No podré asistir' : 'No podré asistir'}
        </button>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-stone-600">
          Nombre completo *
        </label>
        <input
          type="text"
          required
          maxLength={120}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Ej. María Fernández"
          className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none transition ${
            isRoyal
              ? 'border-[#E2DACD] bg-[#FAF8F4]/70 text-slate-800 focus:border-[#1E466E] focus:bg-white'
              : 'border-stone-200 bg-[#FAF7F2]/60 text-stone-800 focus:border-[#B89B72] focus:bg-white'
          }`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-600">
            Teléfono / WhatsApp
          </label>
          <input
            type="tel"
            maxLength={30}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Ej. 999 888 777"
            className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none transition ${
              isRoyal
                ? 'border-[#E2DACD] bg-[#FAF8F4]/70 text-slate-800 focus:border-[#1E466E] focus:bg-white'
                : 'border-stone-200 bg-[#FAF7F2]/60 text-stone-800 focus:border-[#B89B72] focus:bg-white'
            }`}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-600">
            Correo electrónico
          </label>
          <input
            type="email"
            maxLength={120}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="opcional@correo.com"
            className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none transition ${
              isRoyal
                ? 'border-[#E2DACD] bg-[#FAF8F4]/70 text-slate-800 focus:border-[#1E466E] focus:bg-white'
                : 'border-stone-200 bg-[#FAF7F2]/60 text-stone-800 focus:border-[#B89B72] focus:bg-white'
            }`}
          />
        </div>
      </div>

      {status === 'CONFIRMED' && (
        <div className="space-y-4">
          <div className={`grid grid-cols-1 gap-4 ${isRoyal ? 'sm:grid-cols-2' : ''}`}>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-600">
                {isRoyal
                  ? 'Cantidad de personas'
                  : 'Cantidad de personas (incluyéndote)'}
              </label>
              <select
                value={guestCount}
                onChange={(e) => setGuestCount(Number(e.target.value))}
                className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none transition ${
                  isRoyal
                    ? 'border-[#E2DACD] bg-[#FAF8F4]/70 text-slate-800 focus:border-[#1E466E] focus:bg-white'
                    : 'border-stone-200 bg-[#FAF7F2]/60 text-stone-800 focus:border-[#B89B72] focus:bg-white'
                }`}
              >
                {seatNumbers.map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'persona' : 'personas'}
                  </option>
                ))}
              </select>
            </div>

            {isRoyal && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-stone-600">
                  Restricciones alimentarias
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={dietaryNotes}
                  onChange={(e) => setDietaryNotes(e.target.value)}
                  placeholder="Ninguna / Vegetariano..."
                  className="w-full rounded-xl border border-[#E2DACD] bg-[#FAF8F4]/70 px-4 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#1E466E] focus:bg-white"
                />
              </div>
            )}
          </div>

          {guestCount > 1 && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-600">
                Nombres de acompañantes
              </label>
              <input
                type="text"
                maxLength={300}
                value={companionNames}
                onChange={(e) => setCompanionNames(e.target.value)}
                placeholder="Ej. Juan Pérez, Sofía Pérez"
                className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none transition ${
                  isRoyal
                    ? 'border-[#E2DACD] bg-[#FAF8F4]/70 text-slate-800 focus:border-[#1E466E] focus:bg-white'
                    : 'border-stone-200 bg-[#FAF7F2]/60 text-stone-800 focus:border-[#B89B72] focus:bg-white'
                }`}
              />
            </div>
          )}

          {!isRoyal && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-600">
                Alergias o restricciones alimentarias
              </label>
              <input
                type="text"
                maxLength={300}
                value={dietaryNotes}
                onChange={(e) => setDietaryNotes(e.target.value)}
                placeholder="Ninguna / Vegetariano / Sin gluten..."
                className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-4 py-2.5 text-sm text-stone-800 outline-none transition focus:border-[#B89B72] focus:bg-white"
              />
            </div>
          )}
        </div>
      )}

      <div>
        <label className="mb-1.5 block text-xs font-medium text-stone-600">
          Mensaje o dedicatoria para los novios
        </label>
        <textarea
          rows={3}
          maxLength={500}
          value={messageToCouple}
          onChange={(e) => setMessageToCouple(e.target.value)}
          placeholder="Escríbeles unas palabras..."
          className={`w-full resize-none rounded-xl border px-4 py-2.5 text-sm outline-none transition ${
            isRoyal
              ? 'border-[#E2DACD] bg-[#FAF8F4]/70 text-slate-800 focus:border-[#1E466E] focus:bg-white'
              : 'border-stone-200 bg-[#FAF7F2]/60 text-stone-800 focus:border-[#B89B72] focus:bg-white'
          }`}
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
        className={`inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-medium shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${
          isRoyal
            ? 'bg-[#1E466E] text-white hover:bg-[#163554]'
            : 'bg-stone-800 text-stone-50 hover:bg-stone-700'
        }`}
      >
        <Send className="h-4 w-4" />
        <span>
          {submitting ? 'Guardando confirmación...' : 'Confirmar asistencia'}
        </span>
      </button>
    </form>
  );

  if (isRoyal) {
    return (
      <motion.section
        id="rsvp"
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.6 }}
        className="px-6 pt-6 pb-20"
      >
        <div className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl border border-[#C7A972]/60 bg-white shadow-[0_12px_36px_-10px_rgba(199,169,114,0.34),0_4px_18px_-4px_rgba(30,70,110,0.12)] ring-1 ring-[#C7A972]/20 md:grid-cols-12">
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

            {event && (
              <div className="mt-8 rounded-2xl border border-[#E2DACD] bg-white p-4 text-xs text-slate-600">
                <p className="font-semibold text-[#1E466E]">{event.title}</p>
                {formattedEventDate && formattedEventTime && (
                  <p className="mt-1 capitalize">
                    {formattedEventDate} · {formattedEventTime}
                  </p>
                )}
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
            )}
          </div>

          <div className="p-7 sm:p-10 md:col-span-7">{formContent}</div>
        </div>
      </motion.section>
    );
  }

  return (
    <motion.section
      id="rsvp"
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6 }}
      className="px-6 pt-8 pb-20"
    >
      <div className="mx-auto max-w-2xl rounded-3xl border border-[#DFD5C5] bg-white p-7 shadow-md shadow-stone-300/35 sm:p-10">
        {formContent}
      </div>
    </motion.section>
  );
}
