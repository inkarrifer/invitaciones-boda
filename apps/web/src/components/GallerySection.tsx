import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Gift, Heart, X } from 'lucide-react';
import type { EventPhoto, PublicEvent } from '../lib/api';
import type { ThemePreset } from '../lib/theme';
import { FloralDivider } from './FloralOrnament';

interface GallerySectionProps {
  event: PublicEvent;
  theme: ThemePreset;
}

export function GallerySection({ event, theme }: GallerySectionProps) {
  const [selectedPhoto, setSelectedPhoto] = useState<EventPhoto | null>(null);

  const hasStory = Boolean(event.storyText?.trim());
  const hasPhotos = event.photos.length > 0;
  const hasGifts = Boolean(event.giftInfo?.trim());

  if (!hasStory && !hasPhotos && !hasGifts) {
    return null;
  }

  return (
    <section className="space-y-8 px-6 py-4">
      {hasStory && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6 }}
          className="mx-auto max-w-2xl rounded-3xl border border-[#DFD5C5] bg-white p-7 text-center shadow-md shadow-stone-300/35 sm:p-10"
        >
          <Heart className={`mx-auto h-5 w-5 ${theme.accentTextClass}`} />
          <h2 className="mt-3 font-serif text-3xl text-stone-800">
            Nuestra Historia
          </h2>
          <FloralDivider className="mt-3" />
          <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-stone-600">
            {event.storyText}
          </p>
        </motion.div>
      )}

      {hasPhotos && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6 }}
          className="mx-auto max-w-3xl"
        >
          <div className="mb-5 text-center">
            <p
              className={`text-xs uppercase tracking-[0.22em] ${theme.accentTextClass}`}
            >
              Momentos
            </p>
            <h2 className="mt-1 font-serif text-3xl text-stone-800">
              Nuestra Galería
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
            {event.photos.map((photo, index) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setSelectedPhoto(photo)}
                className={`group relative cursor-pointer overflow-hidden rounded-2xl border border-[#DFD5C5] bg-white shadow-sm ${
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
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent px-3 pt-6 pb-2.5 text-left text-xs text-white">
                    {photo.caption}
                  </div>
                )}
              </button>
            ))}
          </div>
        </motion.div>
      )}

      {hasGifts && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6 }}
          className="mx-auto max-w-2xl rounded-3xl border border-[#DFD5C5] bg-white p-7 text-center shadow-md shadow-stone-300/35 sm:p-10"
        >
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FAF7F2]">
            <Gift className={`h-5 w-5 ${theme.accentTextClass}`} />
          </div>
          <h2 className="mt-3 font-serif text-3xl text-stone-800">
            Mesa de Regalos
          </h2>
          <FloralDivider className="mt-3" />
          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-stone-600">
            {event.giftInfo}
          </p>
        </motion.div>
      )}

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
              className="absolute top-4 right-4 cursor-pointer rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25"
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
                <p className="px-4 py-3 text-center text-sm text-stone-700">
                  {selectedPhoto.caption}
                </p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
