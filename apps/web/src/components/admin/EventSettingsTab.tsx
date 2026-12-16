import { useState } from 'react';
import { Save } from 'lucide-react';
import { updateAdminEvent, type AdminEvent } from '../../lib/api';
import { THEME_PRESETS, type ThemePresetKey } from '../../lib/theme';

interface EventSettingsTabProps {
  event: AdminEvent;
  onUpdated: (updated: AdminEvent) => void;
}

function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function EventSettingsTab({ event, onUpdated }: EventSettingsTabProps) {
  const [title, setTitle] = useState(event.title);
  const [coupleNames, setCoupleNames] = useState(event.coupleNames);
  const [eventDate, setEventDate] = useState(() =>
    toDatetimeLocalValue(event.eventDate),
  );
  const [venueName, setVenueName] = useState(event.venueName);
  const [venueAddress, setVenueAddress] = useState(event.venueAddress);
  const [mapUrl, setMapUrl] = useState(event.mapUrl ?? '');
  const [dressCode, setDressCode] = useState(event.dressCode ?? '');
  const [whatsappNumber, setWhatsappNumber] = useState(
    event.whatsappNumber ?? '',
  );
  const [googleSheetId, setGoogleSheetId] = useState(
    event.googleSheetId ?? '',
  );
  const [welcomeMessage, setWelcomeMessage] = useState(
    event.welcomeMessage ?? '',
  );
  const [storyText, setStoryText] = useState(event.storyText ?? '');
  const [giftInfo, setGiftInfo] = useState(event.giftInfo ?? '');
  const [themePreset, setThemePreset] = useState<ThemePresetKey>(
    (event.themePreset as ThemePresetKey) || 'champagne',
  );

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setError(null);

    try {
      const updated = await updateAdminEvent(event.slug, {
        title,
        coupleNames,
        eventDate: new Date(eventDate).toISOString(),
        venueName,
        venueAddress,
        mapUrl: mapUrl || null,
        dressCode: dressCode || null,
        whatsappNumber: whatsappNumber || null,
        googleSheetId: googleSheetId || null,
        welcomeMessage: welcomeMessage || null,
        storyText: storyText || null,
        giftInfo: giftInfo || null,
        themePreset,
      });
      onUpdated(updated);
      setFeedback('Cambios guardados correctamente.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudieron guardar cambios.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div>
        <h2 className="font-serif text-2xl text-stone-800">
          Información y Diseño de la Invitación
        </h2>
        <p className="text-xs text-stone-500">
          Todo lo que modifiques aquí se refleja al instante en la invitación pública.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-600">
            Título del evento
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-600">
            Nombres de los novios
          </label>
          <input
            type="text"
            required
            value={coupleNames}
            onChange={(e) => setCoupleNames(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-600">
            Fecha y hora
          </label>
          <input
            type="datetime-local"
            required
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-600">
            Código de vestimenta
          </label>
          <input
            type="text"
            value={dressCode}
            onChange={(e) => setDressCode(e.target.value)}
            placeholder="Formal / Elegante"
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-600">
            Lugar (nombre)
          </label>
          <input
            type="text"
            required
            value={venueName}
            onChange={(e) => setVenueName(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-600">
            Dirección exacta
          </label>
          <input
            type="text"
            required
            value={venueAddress}
            onChange={(e) => setVenueAddress(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-600">
            Enlace Google Maps
          </label>
          <input
            type="url"
            value={mapUrl}
            onChange={(e) => setMapUrl(e.target.value)}
            placeholder="https://maps.google.com/..."
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-600">
            WhatsApp de los novios (para enlace wa.me)
          </label>
          <input
            type="text"
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            placeholder="Ej. 51999888777"
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-stone-600">
          ID de Google Sheet (espejo automático opcional)
        </label>
        <input
          type="text"
          value={googleSheetId}
          onChange={(e) => setGoogleSheetId(e.target.value)}
          placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
          className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
        />
      </div>

      <div>
        <label className="mb-2 block text-xs font-medium text-stone-600">
          Diseño y paleta de color
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {Object.values(THEME_PRESETS).map((preset) => (
            <button
              key={preset.key}
              type="button"
              onClick={() => setThemePreset(preset.key)}
              className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                themePreset === preset.key
                  ? 'border-stone-800 bg-[#FAF7F2]'
                  : 'border-stone-200 hover:border-stone-300'
              }`}
            >
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-black/15"
                style={{
                  background: preset.secondaryHex
                    ? `linear-gradient(135deg, ${preset.accentHex} 50%, ${preset.secondaryHex} 50%)`
                    : preset.isDark
                      ? `linear-gradient(135deg, #090D16 50%, ${preset.accentHex} 50%)`
                      : preset.accentHex,
                }}
              />
              <div>
                <p className="text-xs font-medium text-stone-800">
                  {preset.label}
                </p>
                <p className="text-[11px] text-stone-500">
                  {preset.description}
                </p>
              </div>
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-stone-400">
          Tip: también puedes previsualizar las 3 propuestas sin guardar cambios abriendo{' '}
          <a
            href="/?theme=champagne"
            target="_blank"
            rel="noreferrer"
            className="underline hover:text-stone-600"
          >
            Opción A
          </a>
          ,{' '}
          <a
            href="/?theme=midnight-gold"
            target="_blank"
            rel="noreferrer"
            className="underline hover:text-stone-600"
          >
            Opción B (Nocturno)
          </a>{' '}
          o{' '}
          <a
            href="/?theme=royal-blue"
            target="_blank"
            rel="noreferrer"
            className="underline hover:text-stone-600"
          >
            Opción C (Azul Real &amp; Dorado)
          </a>
          .
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-600">
            Mensaje de bienvenida (Portada)
          </label>
          <textarea
            rows={2}
            value={welcomeMessage}
            onChange={(e) => setWelcomeMessage(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-600">
            Nuestra historia (opcional — si se deja vacío, la sección no se muestra)
          </label>
          <textarea
            rows={3}
            value={storyText}
            onChange={(e) => setStoryText(e.target.value)}
            placeholder="Cuéntales brevemente cómo llegaron hasta aquí..."
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-600">
            Mesa de regalos / Sugerencia (opcional)
          </label>
          <textarea
            rows={2}
            value={giftInfo}
            onChange={(e) => setGiftInfo(e.target.value)}
            placeholder="Ej. Tu presencia es nuestro mejor regalo..."
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
        </div>
      </div>

      {error && (
        <p className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-600">
          {error}
        </p>
      )}
      {feedback && (
        <p className="rounded-xl bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">
          {feedback}
        </p>
      )}

      <button
        type="submit"
        disabled={saving}
        className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-stone-800 px-6 py-3 text-sm font-medium text-stone-50 transition hover:bg-stone-700 disabled:opacity-60"
      >
        <Save className="h-4 w-4" />
        <span>{saving ? 'Guardando...' : 'Guardar cambios'}</span>
      </button>
    </form>
  );
}
