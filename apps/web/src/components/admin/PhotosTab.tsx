import { useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import {
  deleteCoverPhoto,
  deleteGalleryPhoto,
  uploadCoverPhoto,
  uploadGalleryPhoto,
  type AdminEvent,
} from '../../lib/api';

interface PhotosTabProps {
  event: AdminEvent;
  onRefresh: () => Promise<void>;
}

export function PhotosTab({ event, onRefresh }: PhotosTabProps) {
  const [caption, setCaption] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCoverChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingCover(true);
    try {
      await uploadCoverPhoto(event.slug, file);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error subiendo portada');
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  }

  async function handleRemoveCover() {
    setError(null);
    try {
      await deleteCoverPhoto(event.slug);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error eliminando portada');
    }
  }

  async function handleGalleryUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingGallery(true);
    try {
      await uploadGalleryPhoto(event.slug, file, caption || undefined);
      setCaption('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error subiendo foto');
    } finally {
      setUploadingGallery(false);
      e.target.value = '';
    }
  }

  async function handleDeletePhoto(photoId: string) {
    setError(null);
    try {
      await deleteGalleryPhoto(photoId);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error eliminando foto');
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <p className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-600">
          {error}
        </p>
      )}

      <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="font-serif text-2xl text-stone-800">Foto de Portada</h2>
        <p className="mt-1 text-xs text-stone-500">
          Se muestra destacada en el encabezado de la invitación (JPG, PNG o WEBP, máx. 8 MB).
        </p>

        <div className="mt-4 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          {event.coverImageUrl ? (
            <div className="relative overflow-hidden rounded-2xl border border-stone-200">
              <img
                src={event.coverImageUrl}
                alt="Portada"
                className="h-36 w-52 object-cover"
              />
              <button
                type="button"
                onClick={handleRemoveCover}
                className="absolute top-2 right-2 cursor-pointer rounded-full bg-white/90 p-1.5 text-rose-600 shadow hover:bg-white"
                title="Eliminar portada"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex h-36 w-52 items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-[#FAF7F2] text-xs text-stone-400">
              Sin portada aún
            </div>
          )}

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-stone-800 px-5 py-2.5 text-xs font-medium text-stone-50 transition hover:bg-stone-700">
            <ImagePlus className="h-4 w-4" />
            <span>
              {uploadingCover ? 'Subiendo...' : 'Subir / cambiar portada'}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={handleCoverChange}
              disabled={uploadingCover}
              className="hidden"
            />
          </label>
        </div>
      </section>

      <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="font-serif text-2xl text-stone-800">
          Galería de los Novios
        </h2>
        <p className="mt-1 text-xs text-stone-500">
          Agrega fotos con una descripción opcional para mostrarlas en la sección de momentos.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Pie de foto opcional (ej. Nuestro compromiso)"
            className="flex-1 rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
          <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-stone-800 px-5 py-2.5 text-xs font-medium text-stone-50 transition hover:bg-stone-700">
            <ImagePlus className="h-4 w-4" />
            <span>{uploadingGallery ? 'Subiendo...' : 'Agregar foto'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={handleGalleryUpload}
              disabled={uploadingGallery}
              className="hidden"
            />
          </label>
        </div>

        {event.photos.length === 0 ? (
          <p className="mt-6 text-center text-xs text-stone-400">
            Aún no hay fotos en la galería.
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
            {event.photos.map((photo) => (
              <div
                key={photo.id}
                className="group relative overflow-hidden rounded-2xl border border-stone-200 bg-[#FAF7F2]"
              >
                <img
                  src={photo.url}
                  alt={photo.caption || 'Foto galería'}
                  className="aspect-[4/5] w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleDeletePhoto(photo.id)}
                  className="absolute top-2 right-2 cursor-pointer rounded-full bg-white/90 p-1.5 text-rose-600 shadow transition hover:bg-white"
                  title="Eliminar foto"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                {photo.caption && (
                  <p className="truncate px-3 py-2 text-xs text-stone-600">
                    {photo.caption}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
