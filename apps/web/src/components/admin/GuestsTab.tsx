import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  commitGuestsImport,
  createAdminGuest,
  deleteAdminGuest,
  downloadGuestsImportTemplate,
  fetchAdminGuests,
  previewGuestsImport,
  regenerateAdminGuestToken,
  updateAdminGuest,
  type AdminGuestGroupItem,
  type AdminGuestsResponse,
  type GuestImportRowData,
} from '../../lib/api';
import { BulkImportModal } from './BulkImportModal';

interface GuestsTabProps {
  eventSlug: string;
}

export function GuestsTab({ eventSlug }: GuestsTabProps) {
  const [data, setData] = useState<AdminGuestsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [groupName, setGroupName] = useState('');
  const [phone, setPhone] = useState('');
  const [maxGuests, setMaxGuests] = useState(2);
  const [tableNumber, setTableNumber] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetchAdminGuests(eventSlug);
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error cargando invitados',
      );
    } finally {
      setLoading(false);
    }
  }, [eventSlug]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  function notify(msg: string) {
    setError(null);
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 3000);
  }

  function startNew() {
    setEditingId(null);
    setGroupName('');
    setPhone('');
    setMaxGuests(2);
    setTableNumber('');
    setShowForm(true);
  }

  function startEdit(guest: AdminGuestGroupItem) {
    setEditingId(guest.id);
    setGroupName(guest.groupName);
    setPhone(guest.phone ?? '');
    setMaxGuests(guest.maxGuests);
    setTableNumber(guest.tableNumber ?? '');
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      groupName: groupName.trim(),
      phone: phone.trim() || null,
      maxGuests: Number(maxGuests) || 1,
      tableNumber: tableNumber.trim() || null,
    };

    try {
      if (editingId) {
        await updateAdminGuest(editingId, payload);
        notify('Invitado actualizado.');
      } else {
        await createAdminGuest(eventSlug, payload);
        notify('Invitado agregado y enlace generado.');
      }
      setShowForm(false);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error guardando invitado',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyLink(guest: AdminGuestGroupItem) {
    const fullUrl = `${window.location.origin}${guest.invitePath}`;
    await navigator.clipboard?.writeText(fullUrl).catch(() => null);
    setCopiedId(guest.id);
    window.setTimeout(() => setCopiedId(null), 2000);
  }

  function buildWhatsappShareUrl(guest: AdminGuestGroupItem) {
    const fullUrl = `${window.location.origin}${guest.invitePath}`;
    const eventTitle = data?.event.title || 'nuestra boda';
    const coupleNames = data?.event.coupleNames || '';
    const text = `¡Hola ${guest.groupName}! Con mucha alegría te compartimos tu invitación personal a ${eventTitle}${coupleNames ? ` (${coupleNames})` : ''}: ${fullUrl}`;
    const digits = guest.phone?.replace(/\D/g, '') || '';
    return digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  async function handleRegenerate(guest: AdminGuestGroupItem) {
    if (
      !window.confirm(
        `¿Regenerar el enlace de "${guest.groupName}"? El enlace anterior dejará de funcionar.`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await regenerateAdminGuestToken(guest.id);
      await load();
      notify('Enlace regenerado.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error regenerando enlace',
      );
    }
  }

  async function handleDelete(guest: AdminGuestGroupItem) {
    if (!window.confirm(`¿Eliminar a "${guest.groupName}" de la lista?`)) {
      return;
    }
    setError(null);
    try {
      await deleteAdminGuest(guest.id);
      await load();
      notify('Invitado eliminado.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error eliminando invitado',
      );
    }
  }

  const filteredGuests = useMemo(() => {
    const list = data?.guests ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (g) =>
        g.groupName.toLowerCase().includes(q) ||
        (g.phone ?? '').toLowerCase().includes(q) ||
        (g.tableNumber ?? '').toLowerCase().includes(q),
    );
  }, [data, search]);

  if (loading && !data) {
    return <p className="text-sm text-stone-500">Cargando invitados...</p>;
  }

  return (
    <div className="space-y-6">
      {/* Banner modo actual */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-serif text-2xl text-stone-800">
              Invitados Personalizados
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                data?.event.requiresToken
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {data?.event.requiresToken
                ? 'Modo estricto (cupos obligatorios)'
                : 'Modo flexible (saludo visual)'}
            </span>
          </div>
          <p className="text-xs text-stone-500">
            Crea cada persona o familia para generar su enlace único <code>/i/...</code> y enviarlo por WhatsApp. Cambia el modo en <strong>Evento y Diseño</strong>.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-700 hover:bg-[#FAF7F2]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#1E466E]" />
            <span>Importar Excel/CSV</span>
          </button>
          <button
            type="button"
            onClick={startNew}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-800 px-4 py-2 text-xs font-medium text-white hover:bg-stone-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Agregar invitado</span>
          </button>
        </div>
      </div>

      {/* KPIs */}
      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <p className="text-[11px] uppercase tracking-wider text-stone-500">
              Invitaciones
            </p>
            <p className="mt-1 font-serif text-2xl text-stone-800">
              {data.summary.totalGroups}
            </p>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <p className="text-[11px] uppercase tracking-wider text-stone-500">
              Confirmaron
            </p>
            <p className="mt-1 font-serif text-2xl text-emerald-700">
              {data.summary.confirmedGroups}
            </p>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <p className="text-[11px] uppercase tracking-wider text-stone-500">
              Pendientes
            </p>
            <p className="mt-1 font-serif text-2xl text-amber-700">
              {data.summary.pendingGroups}
            </p>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <p className="text-[11px] uppercase tracking-wider text-stone-500">
              Personas confirmadas
            </p>
            <p className="mt-1 font-serif text-2xl text-stone-800">
              {data.summary.totalConfirmedSeats}
              <span className="text-sm font-sans text-stone-400">
                {' '}
                / {data.summary.totalAllocatedSeats}
              </span>
            </p>
          </div>
        </div>
      )}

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

      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setShowForm(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl"
          >
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl text-stone-800">
              {editingId ? 'Editar invitado' : 'Nuevo invitado o familia'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="cursor-pointer rounded-full p-1 text-stone-400 hover:bg-stone-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-600">
                Nombre del invitado o familia *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Ej. Familia Pérez Maldonado"
                className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-600">
                WhatsApp / Teléfono (opcional)
              </label>
              <input
                type="text"
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ej. 51999888777"
                className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-600">
                Cupos sugeridos / máximos
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={maxGuests}
                onChange={(e) => setMaxGuests(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-600">
                Mesa (opcional — útil en Boda Religiosa)
              </label>
              <input
                type="text"
                maxLength={40}
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                placeholder="Ej. Mesa 4"
                className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-stone-800 px-5 py-2 text-xs font-medium text-white hover:bg-stone-700 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Guardando...' : 'Guardar invitado'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="cursor-pointer rounded-full border border-stone-200 px-4 py-2 text-xs text-stone-600 hover:bg-stone-50"
            >
              Cancelar
            </button>
          </div>
          </form>
        </div>
      )}

      {/* Buscador */}
      {(data?.guests.length ?? 0) > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar invitado, teléfono o mesa..."
            className="w-full rounded-2xl border border-stone-200 bg-white py-2.5 pr-4 pl-10 text-xs outline-none focus:border-[#B89B72]"
          />
        </div>
      )}

      {filteredGuests.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-stone-300 bg-white/70 p-10 text-center text-sm text-stone-500">
          {(data?.guests.length ?? 0) === 0
            ? 'Aún no hay invitados registrados. Agrega el primero para generar su enlace personalizado.'
            : 'No hay coincidencias con tu búsqueda.'}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredGuests.map((guest) => {
            const status = guest.latestRsvp?.status;
            return (
              <div
                key={guest.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-lg text-stone-800">
                      {guest.groupName}
                    </h3>
                    {status === 'CONFIRMED' ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                        Confirmó ({guest.latestRsvp?.guestCount})
                      </span>
                    ) : status === 'DECLINED' ? (
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-semibold text-rose-700">
                        No asiste
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        Pendiente
                      </span>
                    )}
                    {guest.tableNumber && (
                      <span className="rounded-full bg-[#FAF7F2] px-2 py-0.5 text-[10px] text-stone-600 ring-1 ring-stone-200">
                        {guest.tableNumber}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-stone-500">
                    Cupo: {guest.maxGuests}{' '}
                    {guest.maxGuests === 1 ? 'persona' : 'personas'}
                    {guest.phone ? ` · ${guest.phone}` : ''}
                    {' · '}
                    <code className="rounded bg-[#FAF7F2] px-1.5 py-0.5 text-[10px] text-stone-600">
                      {guest.invitePath}
                    </code>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopyLink(guest)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-stone-300 bg-white px-3 py-1.5 text-[11px] font-medium text-stone-700 hover:bg-[#FAF7F2]"
                  >
                    {copiedId === guest.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copiar link</span>
                      </>
                    )}
                  </button>
                  <a
                    href={buildWhatsappShareUrl(guest)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-[#25D366] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#20bd5a]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp</span>
                  </a>
                  <a
                    href={guest.invitePath}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Abrir invitación"
                    className="rounded-full border border-stone-200 p-1.5 text-stone-500 hover:bg-[#FAF7F2]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => startEdit(guest)}
                    aria-label="Editar invitado"
                    className="cursor-pointer rounded-full p-1.5 text-stone-500 hover:bg-stone-100"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRegenerate(guest)}
                    title="Regenerar enlace"
                    aria-label="Regenerar enlace"
                    className="cursor-pointer rounded-full p-1.5 text-stone-500 hover:bg-stone-100"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(guest)}
                    aria-label="Eliminar invitado"
                    className="cursor-pointer rounded-full p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showImportModal && (
        <BulkImportModal<GuestImportRowData>
          title="Importar invitados desde Excel/CSV"
          description="Genera automáticamente los enlaces personales /i/:token y omite duplicados por nombre o teléfono."
          columns={[
            { label: 'Nombre', render: (d) => d.groupName || '—' },
            { label: 'Teléfono', render: (d) => d.phone ?? '—' },
            { label: 'Cupos', render: (d) => String(d.maxGuests) },
            { label: 'Mesa', render: (d) => d.tableNumber ?? '—' },
          ]}
          onClose={() => setShowImportModal(false)}
          onDownloadTemplate={(format) =>
            downloadGuestsImportTemplate(eventSlug, format)
          }
          onPreview={(file) => previewGuestsImport(eventSlug, file)}
          onCommit={(file) => commitGuestsImport(eventSlug, file)}
          onImported={async (res) => {
            await load();
            notify(`Se importaron ${res.importedCount} invitados.`);
          }}
        />
      )}
    </div>
  );
}
