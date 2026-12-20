import { useEffect, useState } from 'react';
import { Download, RefreshCw, Trash2 } from 'lucide-react';
import {
  deleteAdminRsvp,
  fetchAdminRsvps,
  type AdminRsvpsResponse,
  type UserRole,
} from '../../lib/api';

interface RsvpsTabProps {
  eventSlug: string;
  userRole: UserRole;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function RsvpsTab({ eventSlug, userRole }: RsvpsTabProps) {
  const [data, setData] = useState<AdminRsvpsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete(id: string, name: string) {
    if (
      !window.confirm(
        `¿Eliminar la confirmación de "${name}"? Esta acción no se puede deshacer.`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await deleteAdminRsvp(id);
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error eliminando confirmación',
      );
    }
  }

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminRsvps(eventSlug);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando RSVPs');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [eventSlug]);

  function handleExportCsv() {
    if (!data) return;
    const header = [
      'Fecha',
      'Nombre',
      'Estado',
      'Personas',
      'Teléfono',
      'Email',
      'Acompañantes',
      'Restricciones',
      'Mensaje',
    ];
    const rows = data.responses.map((r) => [
      new Date(r.createdAt).toLocaleString('es-PE'),
      r.fullName,
      r.status === 'CONFIRMED' ? 'Confirmado' : 'No asistirá',
      r.guestCount,
      r.phone,
      r.email,
      r.companionNames,
      r.dietaryNotes,
      r.messageToCouple,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\n');

    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rsvps-${eventSlug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading && !data) {
    return (
      <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
        Cargando confirmaciones...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <p className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-600">
          {error}
        </p>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <p className="text-xs text-stone-500">Respuestas</p>
              <p className="mt-1 font-serif text-3xl text-stone-800">
                {data.summary.totalResponses}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <p className="text-xs text-stone-500">Confirmados</p>
              <p className="mt-1 font-serif text-3xl text-emerald-700">
                {data.summary.confirmedResponses}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <p className="text-xs text-stone-500">No asisten</p>
              <p className="mt-1 font-serif text-3xl text-stone-500">
                {data.summary.declinedResponses}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <p className="text-xs text-stone-500">Total personas</p>
              <p className="mt-1 font-serif text-3xl text-[#8C7250]">
                {data.summary.totalConfirmedGuests}
              </p>
            </div>
          </div>

          <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-2xl text-stone-800">
                Lista de Confirmaciones
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void load()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-200 px-3.5 py-1.5 text-xs font-medium text-stone-600 hover:bg-[#FAF7F2]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Actualizar</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={data.responses.length === 0}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-800 px-4 py-1.5 text-xs font-medium text-stone-50 hover:bg-stone-700 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Exportar CSV</span>
                </button>
              </div>
            </div>

            {data.responses.length === 0 ? (
              <p className="py-8 text-center text-xs text-stone-400">
                Aún no hay confirmaciones registradas.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 text-stone-500">
                      <th className="py-2.5 pr-4 font-medium">Invitado</th>
                      <th className="py-2.5 pr-4 font-medium">Estado</th>
                      <th className="py-2.5 pr-4 font-medium">Cupos</th>
                      <th className="py-2.5 pr-4 font-medium">Contacto</th>
                      <th className="py-2.5 pr-4 font-medium">Notas / Mensaje</th>
                      <th className="py-2.5 font-medium">Sheets</th>
                      {userRole === 'ADMIN' && (
                        <th className="py-2.5 pl-3 text-right font-medium">
                          Acción
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {data.responses.map((r) => (
                      <tr key={r.id} className="align-top">
                        <td className="py-3 pr-4 font-medium text-stone-800">
                          <div>{r.fullName}</div>
                          {r.guestGroup && (
                            <div className="mt-0.5 text-[10px] font-normal text-[#8C7250]">
                              Enlace: {r.guestGroup.groupName}
                            </div>
                          )}
                          {r.companionNames && (
                            <div className="mt-0.5 text-[11px] font-normal text-stone-500">
                              Acomp: {r.companionNames}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              r.status === 'CONFIRMED'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-stone-100 text-stone-600'
                            }`}
                          >
                            {r.status === 'CONFIRMED'
                              ? 'Confirmado'
                              : 'No asiste'}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-stone-700">
                          {r.guestCount}
                        </td>
                        <td className="py-3 pr-4 text-stone-600">
                          {r.phone && <div>{r.phone}</div>}
                          {r.email && (
                            <div className="text-[11px] text-stone-400">
                              {r.email}
                            </div>
                          )}
                        </td>
                        <td className="max-w-xs py-3 pr-4 text-stone-600">
                          {r.dietaryNotes && (
                            <div className="text-[11px] text-amber-700">
                              Dieta: {r.dietaryNotes}
                            </div>
                          )}
                          {r.messageToCouple && (
                            <div className="italic text-stone-500">
                              “{r.messageToCouple}”
                            </div>
                          )}
                        </td>
                        <td className="py-3">
                          {r.sheetSynced ? (
                            <span className="text-emerald-600">OK</span>
                          ) : (
                            <span
                              className="text-stone-400"
                              title={r.sheetSyncError || 'Pendiente / no configurado'}
                            >
                              —
                            </span>
                          )}
                        </td>
                        {userRole === 'ADMIN' && (
                          <td className="py-3 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDelete(r.id, r.fullName)}
                              title="Eliminar confirmación (solo ADMIN)"
                              aria-label="Eliminar confirmación"
                              className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
