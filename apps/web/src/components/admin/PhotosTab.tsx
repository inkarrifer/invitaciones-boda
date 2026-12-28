import { useState } from 'react';
import { ImagePlus, Music2, Trash2 } from 'lucide-react';
import {
  deleteBackgroundMusic,
  deleteCoverPhoto,
  deleteGalleryPhoto,
  deleteReceptionImage,
  deleteVenueImage,
  updateAdminEvent,
  uploadBackgroundMusic,
  uploadCoverPhoto,
  uploadGalleryPhoto,
  uploadReceptionImage,
  uploadVenueImage,
  type AdminEvent,
} from '../../lib/api';

interface PhotosTabProps {
  event: AdminEvent;
  onRefresh: () => Promise<void>;
}

export function PhotosTab({ event, onRefresh }: PhotosTabProps) {
  const [caption, setCaption] = useState('');
  const [musicTitle, setMusicTitle] = useState(
    event.backgroundMusicTitle ?? '',
  );
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingVenue, setUploadingVenue] = useState(false);
  const [uploadingReception, setUploadingReception] = useState(false);
  const [uploadingMusic, setUploadingMusic] = useState(false);
  const [savingMusicPref, setSavingMusicPref] = useState(false);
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

  async function handleVenueChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingVenue(true);
    try {
      await uploadVenueImage(event.slug, file);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error subiendo foto del lugar',
      );
    } finally {
      setUploadingVenue(false);
      e.target.value = '';
    }
  }

  async function handleRemoveVenue() {
    setError(null);
    try {
      await deleteVenueImage(event.slug);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error eliminando foto del lugar',
      );
    }
  }

  async function handleReceptionChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingReception(true);
    try {
      await uploadReceptionImage(event.slug, file);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error subiendo foto de la recepción',
      );
    } finally {
      setUploadingReception(false);
      e.target.value = '';
    }
  }

  async function handleRemoveReception() {
    setError(null);
    try {
      await deleteReceptionImage(event.slug);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error eliminando foto de la recepción',
      );
    }
  }

  async function handleMusicChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingMusic(true);
    try {
      const updated = await uploadBackgroundMusic(
        event.slug,
        file,
        musicTitle.trim() || undefined,
      );
      setMusicTitle(updated.backgroundMusicTitle ?? '');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error subiendo audio');
    } finally {
      setUploadingMusic(false);
      e.target.value = '';
    }
  }

  async function handleRemoveMusic() {
    setError(null);
    try {
      await deleteBackgroundMusic(event.slug);
      setMusicTitle('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error eliminando audio');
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
          Foto del Local / Ceremonia
        </h2>
        <p className="mt-1 text-xs text-stone-500">
          Se muestra junto a los detalles de fecha y ubicación (JPG, PNG o WEBP, máx. 8 MB).
        </p>

        <div className="mt-4 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          {event.venueImageUrl ? (
            <div className="relative overflow-hidden rounded-2xl border border-stone-200">
              <img
                src={event.venueImageUrl}
                alt="Foto del lugar"
                className="h-36 w-56 object-cover"
              />
              <button
                type="button"
                onClick={handleRemoveVenue}
                className="absolute top-2 right-2 cursor-pointer rounded-full bg-white/90 p-1.5 text-rose-600 shadow hover:bg-white"
                title="Eliminar foto del lugar"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex h-36 w-56 items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-[#FAF7F2] text-xs text-stone-400">
              Sin foto del local aún
            </div>
          )}

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-stone-800 px-5 py-2.5 text-xs font-medium text-stone-50 transition hover:bg-stone-700">
            <ImagePlus className="h-4 w-4" />
            <span>
              {uploadingVenue
                ? 'Subiendo...'
                : event.venueImageUrl
                  ? 'Cambiar foto del local'
                  : 'Subir foto del local'}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={handleVenueChange}
              disabled={uploadingVenue}
              className="hidden"
            />
          </label>
        </div>
      </section>

      <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="font-serif text-2xl text-stone-800">
          Foto de la Recepción / Fiesta (opcional)
        </h2>
        <p className="mt-1 text-xs text-stone-500">
          Se muestra cuando activas la opción &ldquo;La recepción / fiesta es en otro lugar&rdquo; en Evento y Diseño (JPG, PNG o WEBP, máx. 8 MB).
        </p>

        <div className="mt-4 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          {event.receptionImageUrl ? (
            <div className="relative overflow-hidden rounded-2xl border border-stone-200">
              <img
                src={event.receptionImageUrl}
                alt="Foto de la recepción"
                className="h-36 w-56 object-cover"
              />
              <button
                type="button"
                onClick={handleRemoveReception}
                className="absolute top-2 right-2 cursor-pointer rounded-full bg-white/90 p-1.5 text-rose-600 shadow hover:bg-white"
                title="Eliminar foto de la recepción"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex h-36 w-56 items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-[#FAF7F2] text-xs text-stone-400">
              Sin foto de recepción aún
            </div>
          )}

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-stone-800 px-5 py-2.5 text-xs font-medium text-stone-50 transition hover:bg-stone-700">
            <ImagePlus className="h-4 w-4" />
            <span>
              {uploadingReception
                ? 'Subiendo...'
                : event.receptionImageUrl
                  ? 'Cambiar foto de recepción'
                  : 'Subir foto de recepción'}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={handleReceptionChange}
              disabled={uploadingReception}
              className="hidden"
            />
          </label>
        </div>
      </section>

      <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2">
          <Music2 className="h-5 w-5 text-[#8C7250]" />
          <h2 className="font-serif text-2xl text-stone-800">
            Música de Fondo
          </h2>
        </div>
        <p className="mt-1 text-xs text-stone-500">
          Inicia automáticamente cuando el invitado toca el sello para abrir la carta (MP3, M4A, AAC, OGG o WAV, máx. 15 MB).
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            maxLength={120}
            value={musicTitle}
            onChange={(e) => setMusicTitle(e.target.value)}
            placeholder="Título opcional (ej. Perfect — Instrumental)"
            className="flex-1 rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
          <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-stone-800 px-5 py-2.5 text-xs font-medium text-stone-50 transition hover:bg-stone-700">
            <Music2 className="h-4 w-4" />
            <span>
              {uploadingMusic
                ? 'Subiendo audio...'
                : event.backgroundMusicUrl
                  ? 'Reemplazar audio'
                  : 'Subir audio'}
            </span>
            <input
              type="file"
              accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,audio/wav,audio/x-wav"
              onChange={handleMusicChange}
              disabled={uploadingMusic}
              className="hidden"
            />
          </label>
        </div>

        {event.backgroundMusicUrl && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-stone-200 bg-[#FAF7F2]/70 p-3">
            <audio
              controls
              src={event.backgroundMusicUrl}
              className="h-9 flex-1 min-w-[200px]"
            />
            <button
              type="button"
              onClick={handleRemoveMusic}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Quitar</span>
            </button>
          </div>
        )}

        <label className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-2xl border border-stone-200 bg-[#FAF7F2]/50 px-4 py-2.5 text-xs text-stone-700">
          <input
            type="checkbox"
            checked={Boolean(event.showMusicTitle)}
            disabled={savingMusicPref}
            onChange={async (e) => {
              const checked = e.target.checked;
              setError(null);
              setSavingMusicPref(true);
              try {
                await updateAdminEvent(event.slug, {
                  showMusicTitle: checked,
                });
                await onRefresh();
              } catch (err) {
                setError(
                  err instanceof Error
                    ? err.message
                    : 'Error guardando preferencia de música',
                );
              } finally {
                setSavingMusicPref(false);
              }
            }}
          />
          <span>
            Mostrar el título / autor de la canción en el botón flotante (si está desactivado, solo se muestran los iconos).
          </span>
        </label>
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
