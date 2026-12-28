import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Save, Trash2, Users } from 'lucide-react';
import {
  updateAdminEvent,
  type AdminEvent,
  type EventHonoree,
  type HonoreeRole,
} from '../../lib/api';
import { THEME_PRESETS, type ThemePresetKey } from '../../lib/theme';

const HONOREE_GROUPS: {
  role: HonoreeRole;
  title: string;
  description: string;
  labelPlaceholder: string;
}[] = [
  {
    role: 'BRIDE_PARENT',
    title: 'Padres de la novia',
    description: 'Se muestran en la sección de familias de la invitación.',
    labelPlaceholder: 'Etiqueta opcional (ej. Madre / Padre)',
  },
  {
    role: 'GROOM_PARENT',
    title: 'Padres del novio',
    description: 'Se muestran junto a los padres de la novia.',
    labelPlaceholder: 'Etiqueta opcional (ej. Madre / Padre)',
  },
  {
    role: 'WITNESS',
    title: 'Testigos',
    description: 'Testigos de la ceremonia civil o religiosa.',
    labelPlaceholder: 'Etiqueta opcional (ej. Testigo)',
  },
  {
    role: 'GODPARENT',
    title: 'Padrinos',
    description: 'Opcional — ideal para la boda religiosa o agradecimientos.',
    labelPlaceholder: 'Ej. Padrinos de aros / arras',
  },
];

interface EditableHonoree {
  localId: string;
  role: HonoreeRole;
  fullName: string;
  label: string;
}

function toEditableHonorees(list: EventHonoree[] = []): EditableHonoree[] {
  return list.map((item, idx) => ({
    localId: item.id || `h-${item.role}-${idx}-${Date.now()}`,
    role: item.role,
    fullName: item.fullName,
    label: item.label ?? '',
  }));
}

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
  const [dressCodeNote, setDressCodeNote] = useState(
    event.dressCodeNote ?? '',
  );
  const [quoteText, setQuoteText] = useState(event.quoteText ?? '');
  const [quoteAuthor, setQuoteAuthor] = useState(event.quoteAuthor ?? '');
  const [hasSeparateReception, setHasSeparateReception] = useState(
    Boolean(event.hasSeparateReception),
  );
  const [receptionDate, setReceptionDate] = useState(() =>
    event.receptionDate ? toDatetimeLocalValue(event.receptionDate) : '',
  );
  const [receptionVenueName, setReceptionVenueName] = useState(
    event.receptionVenueName ?? '',
  );
  const [receptionVenueAddress, setReceptionVenueAddress] = useState(
    event.receptionVenueAddress ?? '',
  );
  const [receptionMapUrl, setReceptionMapUrl] = useState(
    event.receptionMapUrl ?? '',
  );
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
  const [requiresToken, setRequiresToken] = useState(event.requiresToken);
  const [honorees, setHonorees] = useState<EditableHonoree[]>(() =>
    toEditableHonorees(event.honorees),
  );

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleAddHonoree(role: HonoreeRole) {
    setHonorees((prev) => [
      ...prev,
      {
        localId: `new-${role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role,
        fullName: '',
        label: '',
      },
    ]);
  }

  function handleUpdateHonoree(
    localId: string,
    field: 'fullName' | 'label',
    value: string,
  ) {
    setHonorees((prev) =>
      prev.map((item) =>
        item.localId === localId ? { ...item, [field]: value } : item,
      ),
    );
  }

  function handleRemoveHonoree(localId: string) {
    setHonorees((prev) => prev.filter((item) => item.localId !== localId));
  }

  function handleMoveHonoree(localId: string, direction: -1 | 1) {
    setHonorees((prev) => {
      const current = prev.find((item) => item.localId === localId);
      if (!current) return prev;
      const groupIndices = prev
        .map((item, idx) => (item.role === current.role ? idx : -1))
        .filter((idx) => idx >= 0);
      const currentIdx = prev.findIndex((item) => item.localId === localId);
      const posInGroup = groupIndices.indexOf(currentIdx);
      const swapPos = posInGroup + direction;
      if (swapPos < 0 || swapPos >= groupIndices.length) return prev;
      const swapIdx = groupIndices[swapPos];
      const next = [...prev];
      const temp = next[currentIdx];
      next[currentIdx] = next[swapIdx];
      next[swapIdx] = temp;
      return next;
    });
  }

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
        dressCodeNote: dressCodeNote.trim() || null,
        quoteText: quoteText.trim() || null,
        quoteAuthor: quoteAuthor.trim() || null,
        hasSeparateReception,
        receptionDate: receptionDate
          ? new Date(receptionDate).toISOString()
          : null,
        receptionVenueName: receptionVenueName.trim() || null,
        receptionVenueAddress: receptionVenueAddress.trim() || null,
        receptionMapUrl: receptionMapUrl.trim() || null,
        whatsappNumber: whatsappNumber || null,
        googleSheetId: googleSheetId || null,
        welcomeMessage: welcomeMessage || null,
        storyText: storyText || null,
        giftInfo: giftInfo || null,
        themePreset,
        requiresToken,
        honorees: honorees
          .map((item) => ({
            role: item.role,
            fullName: item.fullName.trim(),
            label: item.label.trim() || null,
          }))
          .filter((item) => item.fullName.length > 0),
      });
      setHonorees(toEditableHonorees(updated.honorees));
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
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-stone-600">
            Nota breve de vestimenta (opcional)
          </label>
          <input
            type="text"
            maxLength={240}
            value={dressCodeNote}
            onChange={(e) => setDressCodeNote(e.target.value)}
            placeholder="Ej. Agradecemos evitar el blanco, marfil o los colores reservados para los novios."
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
        </div>
        <div className="sm:col-span-2 rounded-2xl border border-stone-200 bg-[#FAF7F2]/50 p-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-600">
              Cita bíblica o frase especial (opcional)
            </label>
            <textarea
              rows={2}
              maxLength={400}
              value={quoteText}
              onChange={(e) => setQuoteText(e.target.value)}
              placeholder="Ej. El amor es paciente, es bondadoso... todo lo espera, todo lo soporta."
              className="w-full resize-none rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#B89B72]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-600">
              Referencia / autor de la frase (opcional)
            </label>
            <input
              type="text"
              maxLength={120}
              value={quoteAuthor}
              onChange={(e) => setQuoteAuthor(e.target.value)}
              placeholder="Ej. 1 Corintios 13:4-7"
              className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#B89B72]"
            />
          </div>
          <p className="text-[11px] text-stone-500">
            Se muestra con tipografía elegante en cursiva entre la cuenta regresiva y la sección de Familias.
          </p>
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

      <div className="rounded-2xl border border-stone-200 bg-[#FAF7F2]/50 p-4 sm:p-5">
        <label className="flex cursor-pointer items-start gap-3 text-xs text-stone-700">
          <input
            type="checkbox"
            checked={hasSeparateReception}
            onChange={(e) => setHasSeparateReception(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            <strong className="block text-sm text-stone-800">
              La recepción / fiesta es en otro lugar
            </strong>
            <span className="text-[11px] text-stone-500">
              Actívalo si la ceremonia y la recepción se realizan en locales distintos. Si se mantiene apagado, la invitación muestra un solo lugar como hasta ahora.
            </span>
          </span>
        </label>

        {hasSeparateReception && (
          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-stone-200 pt-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-600">
                Recepción (nombre del local)
              </label>
              <input
                type="text"
                value={receptionVenueName}
                onChange={(e) => setReceptionVenueName(e.target.value)}
                placeholder="Ej. Salón Imperial"
                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#B89B72]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-600">
                Dirección de la recepción
              </label>
              <input
                type="text"
                value={receptionVenueAddress}
                onChange={(e) => setReceptionVenueAddress(e.target.value)}
                placeholder="Ej. Av. El Sol 500, Lima"
                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#B89B72]"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-stone-600">
                  Fecha y hora de recepción (opcional)
                </label>
                {eventDate && (
                  <button
                    type="button"
                    onClick={() => setReceptionDate(eventDate)}
                    className="cursor-pointer text-[11px] font-medium text-[#8C7250] hover:underline"
                  >
                    Usar fecha de ceremonia
                  </button>
                )}
              </div>
              <input
                type="datetime-local"
                value={receptionDate}
                onChange={(e) => setReceptionDate(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#B89B72]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-600">
                Enlace Google Maps (recepción)
              </label>
              <input
                type="url"
                value={receptionMapUrl}
                onChange={(e) => setReceptionMapUrl(e.target.value)}
                placeholder="https://maps.google.com/..."
                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#B89B72]"
              />
            </div>
            <p className="text-[11px] text-stone-500 sm:col-span-2">
              La foto opcional de la recepción se sube en la pestaña <strong>Fotos y Audio</strong>.
            </p>
          </div>
        )}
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

      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-stone-200 bg-[#FAF7F2]/70 px-4 py-3 text-xs text-stone-700">
        <input
          type="checkbox"
          checked={requiresToken}
          onChange={(e) => setRequiresToken(e.target.checked)}
          className="mt-0.5"
        />
        <span>
          <strong className="block text-stone-800">
            Exigir enlace personal (/i/:token) y cupo estricto
          </strong>
          <span className="text-[11px] text-stone-500">
            Desactivado (recomendado para Boda Civil): el enlace general sigue abierto y los links personalizados solo muestran el nombre y prellenan la confirmación. Activado (recomendado para Boda Religiosa): solo se accede con enlace personal y se limita el máximo de personas a los cupos asignados.
          </span>
        </span>
      </label>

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

      {/* Padres, Testigos y Padrinos */}
      <div className="space-y-4 border-t border-stone-200 pt-6">
        <div className="flex items-start gap-2.5">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-[#8C7250]" />
          <div>
            <h3 className="font-serif text-xl text-stone-800">
              Padres, Testigos y Padrinos
            </h3>
            <p className="text-xs text-stone-500">
              Agrega, edita o reordena los nombres. Los grupos vacíos no se muestran en la invitación.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {HONOREE_GROUPS.map((group) => {
            const members = honorees.filter((item) => item.role === group.role);
            return (
              <div
                key={group.role}
                className="space-y-3 rounded-2xl border border-stone-200 bg-[#FAF7F2]/60 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                      {group.title}
                    </h4>
                    <p className="text-[11px] text-stone-500">
                      {group.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddHonoree(group.role)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 transition hover:bg-stone-100"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Agregar</span>
                  </button>
                </div>

                {members.length === 0 ? (
                  <p className="text-[11px] italic text-stone-400">
                    Sin nombres registrados.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {members.map((member, idx) => (
                      <div
                        key={member.localId}
                        className="space-y-1.5 rounded-xl border border-stone-200 bg-white p-2.5"
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={120}
                            value={member.fullName}
                            onChange={(e) =>
                              handleUpdateHonoree(
                                member.localId,
                                'fullName',
                                e.target.value,
                              )
                            }
                            placeholder="Nombre completo"
                            className="min-w-0 flex-1 rounded-lg border border-stone-200 bg-[#FAF7F2]/50 px-2.5 py-1.5 text-xs outline-none focus:border-[#B89B72] focus:bg-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleMoveHonoree(member.localId, -1)
                            }
                            disabled={idx === 0}
                            aria-label="Subir"
                            className="cursor-pointer rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveHonoree(member.localId, 1)}
                            disabled={idx === members.length - 1}
                            aria-label="Bajar"
                            className="cursor-pointer rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveHonoree(member.localId)}
                            aria-label="Eliminar"
                            className="cursor-pointer rounded-md p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          maxLength={80}
                          value={member.label}
                          onChange={(e) =>
                            handleUpdateHonoree(
                              member.localId,
                              'label',
                              e.target.value,
                            )
                          }
                          placeholder={group.labelPlaceholder}
                          className="w-full rounded-lg border border-stone-200 bg-[#FAF7F2]/30 px-2.5 py-1 text-[11px] text-stone-600 outline-none focus:border-[#B89B72] focus:bg-white"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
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
