import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import type {
  BulkImportCommitResponse,
  BulkImportPreviewResponse,
} from '../../lib/api';

export interface BulkImportColumn<TData> {
  label: string;
  render: (data: TData) => string;
}

interface BulkImportModalProps<TData> {
  title: string;
  description: string;
  columns: BulkImportColumn<TData>[];
  onClose: () => void;
  onDownloadTemplate: (format: 'xlsx' | 'csv') => Promise<void>;
  onPreview: (file: File) => Promise<BulkImportPreviewResponse<TData>>;
  onCommit: (file: File) => Promise<BulkImportCommitResponse>;
  onImported: (result: BulkImportCommitResponse) => Promise<void> | void;
}

const STATUS_BADGE: Record<
  'new' | 'duplicate' | 'error',
  { label: string; className: string }
> = {
  new: { label: 'Nuevo', className: 'bg-emerald-100 text-emerald-700' },
  duplicate: {
    label: 'Duplicado',
    className: 'bg-amber-100 text-amber-800',
  },
  error: { label: 'Error', className: 'bg-rose-100 text-rose-700' },
};

export function BulkImportModal<TData>({
  title,
  description,
  columns,
  onClose,
  onDownloadTemplate,
  onPreview,
  onCommit,
  onImported,
}: BulkImportModalProps<TData>) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] =
    useState<BulkImportPreviewResponse<TData> | null>(null);
  const [result, setResult] = useState<BulkImportCommitResponse | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [downloading, setDownloading] = useState<'xlsx' | 'csv' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleDownload(format: 'xlsx' | 'csv') {
    setError(null);
    setDownloading(format);
    try {
      await onDownloadTemplate(format);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo descargar la plantilla',
      );
    } finally {
      setDownloading(null);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setResult(null);
    setSelectedFile(file);
    setLoadingPreview(true);
    try {
      const res = await onPreview(file);
      setPreview(res);
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : 'Error leyendo archivo');
    } finally {
      setLoadingPreview(false);
      e.target.value = '';
    }
  }

  async function handleCommit() {
    if (!selectedFile || !preview || preview.summary.newCount === 0) return;
    setError(null);
    setCommitting(true);
    try {
      const res = await onCommit(selectedFile);
      setResult(res);
      await onImported(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error importando datos');
    } finally {
      setCommitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-[#1E466E]" />
              <h3 className="font-serif text-xl text-stone-800">{title}</h3>
            </div>
            <p className="mt-1 text-xs text-stone-500">{description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="cursor-pointer rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Paso 1: Plantillas */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-[#FAF7F2]/70 p-4">
            <div className="text-xs text-stone-600">
              <strong className="block text-stone-800">
                1. Descarga la plantilla con las columnas esperadas
              </strong>
              <span>
                Puedes llenarla en Excel o Google Sheets y subirla como{' '}
                <code>.xlsx</code> o <code>.csv</code>.
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={downloading !== null}
                onClick={() => void handleDownload('xlsx')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {downloading === 'xlsx' ? 'Descargando...' : 'Plantilla .xlsx'}
                </span>
              </button>
              <button
                type="button"
                disabled={downloading !== null}
                onClick={() => void handleDownload('csv')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {downloading === 'csv' ? 'Descargando...' : 'Plantilla .csv'}
                </span>
              </button>
            </div>
          </div>

          {/* Paso 2: Subir archivo */}
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 bg-stone-50/70 px-6 py-7 text-center transition hover:border-[#1E466E]/50 hover:bg-[#FAF7F2]">
            <Upload className="h-6 w-6 text-[#1E466E]" />
            <span className="text-sm font-medium text-stone-700">
              {loadingPreview
                ? 'Analizando archivo...'
                : selectedFile
                  ? `Archivo cargado: ${selectedFile.name} (clic para cambiar)`
                  : '2. Selecciona tu archivo .xlsx o .csv (máx. 5 MB)'}
            </span>
            <span className="text-[11px] text-stone-500">
              Primero verás una vista previa de validación; los duplicados se omiten automáticamente.
            </span>
            <input
              type="file"
              accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              onChange={(e) => void handleFileChange(e)}
              disabled={loadingPreview || committing}
              className="hidden"
            />
          </label>

          {error && (
            <div className="flex items-start gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-xs text-rose-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-semibold">
                  Importación completada: {result.importedCount}{' '}
                  {result.importedCount === 1
                    ? 'registro creado'
                    : 'registros creados'}
                  .
                </p>
                <p className="mt-0.5">
                  Duplicados omitidos: {result.skippedDuplicates} · Filas con
                  error: {result.errorCount}.
                </p>
              </div>
            </div>
          )}

          {/* Vista previa */}
          {preview && !result && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl border border-stone-200 bg-white px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider text-stone-500">
                    Total filas
                  </p>
                  <p className="font-serif text-xl text-stone-800">
                    {preview.summary.total}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider text-emerald-700">
                    Nuevos a crear
                  </p>
                  <p className="font-serif text-xl text-emerald-700">
                    {preview.summary.newCount}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider text-amber-800">
                    Duplicados
                  </p>
                  <p className="font-serif text-xl text-amber-800">
                    {preview.summary.duplicateCount}
                  </p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider text-rose-700">
                    Con errores
                  </p>
                  <p className="font-serif text-xl text-rose-700">
                    {preview.summary.errorCount}
                  </p>
                </div>
              </div>

              <div className="max-h-72 overflow-auto rounded-2xl border border-stone-200">
                <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-stone-100 text-[11px] uppercase tracking-wider text-stone-600">
                    <tr>
                      <th className="px-3 py-2">Fila</th>
                      <th className="px-3 py-2">Estado</th>
                      {columns.map((col) => (
                        <th key={col.label} className="px-3 py-2">
                          {col.label}
                        </th>
                      ))}
                      <th className="px-3 py-2">Observación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 bg-white">
                    {preview.rows.map((row) => {
                      const badge = STATUS_BADGE[row.status];
                      return (
                        <tr key={`${row.rowNumber}-${row.status}`}>
                          <td className="px-3 py-2 font-mono text-stone-500">
                            {row.rowNumber}
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          {columns.map((col) => (
                            <td
                              key={col.label}
                              className="px-3 py-2 text-stone-700"
                            >
                              {col.render(row.data)}
                            </td>
                          ))}
                          <td className="px-3 py-2 text-[11px] text-stone-500">
                            {row.message ?? '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-stone-200 bg-stone-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            {result ? 'Cerrar' : 'Cancelar'}
          </button>
          {!result && (
            <button
              type="button"
              disabled={
                !selectedFile ||
                !preview ||
                preview.summary.newCount === 0 ||
                committing ||
                loadingPreview
              }
              onClick={() => void handleCommit()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#1E466E] px-5 py-2 text-xs font-medium text-white transition hover:bg-[#163554] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>
                {committing
                  ? 'Importando...'
                  : `Importar ${preview?.summary.newCount ?? 0} ${
                      preview?.summary.newCount === 1 ? 'registro' : 'registros'
                    }`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
