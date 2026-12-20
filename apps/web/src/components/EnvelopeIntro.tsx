import { useState } from 'react';
import { motion } from 'framer-motion';
import { Heart } from 'lucide-react';
import type { PublicEvent, PublicGuestGroup } from '../lib/api';
import { BotanicalAmbientBackground } from './BotanicalAmbientBackground';
import { CornerBotanical } from './FloralOrnament';
import { StarfieldBackground } from './StarfieldBackground';

interface EnvelopeIntroProps {
  event: PublicEvent;
  guestGroup?: PublicGuestGroup | null;
  variant?: 'light' | 'dark' | 'royal';
  onOpenStart?: () => void;
  onOpenComplete: () => void;
}

export function EnvelopeIntro({
  event,
  guestGroup,
  variant = 'light',
  onOpenStart,
  onOpenComplete,
}: EnvelopeIntroProps) {
  const [isOpening, setIsOpening] = useState(false);
  const isDark = variant === 'dark';
  const isRoyal = variant === 'royal';

  function handleOpen() {
    if (isOpening) return;
    onOpenStart?.();
    setIsOpening(true);
    window.setTimeout(() => {
      onOpenComplete();
    }, 1150);
  }

  const bgClass = isDark
    ? 'bg-[#090D16] text-stone-100'
    : isRoyal
      ? 'bg-[#EFECE6] text-slate-800'
      : 'bg-[#F2ECE1] text-stone-800';

  const subtitleClass = isDark
    ? 'text-[#D4AF37]'
    : isRoyal
      ? 'text-[#1E466E]'
      : 'text-[#8C7250]';

  const envelopeBackClass = isDark
    ? 'border-[#D4AF37]/30 bg-[#0D1422] shadow-black/60'
    : isRoyal
      ? 'border-[#C7A972]/50 bg-[#163554] shadow-slate-400/40'
      : 'border-[#D8CBB8] bg-[#EAE0D0] shadow-stone-300/50';

  const cardClass = isDark
    ? 'border-[#D4AF37]/35 bg-[#121A2B]'
    : isRoyal
      ? 'border-[#C7A972]/50 bg-[#FAF8F4]'
      : 'border-[#E6DAC8] bg-white';

  const polyLeftFill = isDark ? '#101829' : isRoyal ? '#1E466E' : '#F3ECE1';
  const polyRightFill = isDark ? '#0E1525' : isRoyal ? '#193D60' : '#EFE6D8';
  const polyBottomFill = isDark ? '#141E33' : isRoyal ? '#234F7A' : '#F7F1E7';
  const polyFlapFill = isDark ? '#162138' : isRoyal ? '#285785' : '#FBF7F0';
  const polyStroke = isDark
    ? 'rgba(212,175,55,0.3)'
    : isRoyal
      ? 'rgba(199,169,114,0.45)'
      : '#DED2C0';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.55 }}
      className={`relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 py-12 ${bgClass}`}
    >
      {isDark ? (
        <StarfieldBackground />
      ) : (
        <>
          <BotanicalAmbientBackground
            variant={isRoyal ? 'royal' : 'botanical'}
          />
          {!isRoyal && (
            <>
              <CornerBotanical className="pointer-events-none absolute -top-4 -left-4 h-44 w-44 sm:h-60 sm:w-60" />
              <CornerBotanical
                flipX
                flipY
                className="pointer-events-none absolute -right-4 -bottom-4 h-44 w-44 sm:h-60 sm:w-60"
              />
            </>
          )}
        </>
      )}

      <div
        aria-hidden
        className={`pointer-events-none absolute h-96 w-96 rounded-full blur-3xl ${
          isDark
            ? 'bg-[#D4AF37]/10'
            : isRoyal
              ? 'bg-[#1E466E]/10'
              : 'bg-amber-200/20'
        }`}
      />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
        className="relative z-10 flex w-full max-w-md flex-col items-center text-center"
      >
        <p className={`mb-2 text-xs uppercase tracking-[0.28em] ${subtitleClass}`}>
          {event.title}
        </p>
        <h1
          className={`${guestGroup ? 'mb-3' : 'mb-8'} font-serif text-3xl sm:text-4xl ${
            isDark
              ? 'text-stone-100'
              : isRoyal
                ? 'text-[#1E466E]'
                : 'text-stone-800'
          }`}
        >
          Tienes una invitación
        </h1>

        {guestGroup && (
          <div
            className={`mb-7 rounded-full border px-5 py-2 backdrop-blur-xs ${
              isDark
                ? 'border-[#D4AF37]/40 bg-[#0F1624]/80 text-[#F3E5AB]'
                : isRoyal
                  ? 'border-[#C7A972]/60 bg-white/90 text-[#1E466E]'
                  : 'border-[#D8CBB8] bg-white/90 text-stone-800'
            }`}
          >
            <p
              className={`text-[10px] uppercase tracking-[0.22em] ${subtitleClass}`}
            >
              Para
            </p>
            <p className="font-serif text-lg font-medium sm:text-xl">
              {guestGroup.groupName}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={handleOpen}
          disabled={isOpening}
          aria-label="Abrir invitación de boda"
          className="group relative w-full cursor-pointer focus:outline-none"
          style={{ perspective: '1200px' }}
        >
          <div className="relative mx-auto aspect-[4/2.7] w-full">
            <div
              className={`absolute inset-0 rounded-2xl border shadow-xl ${envelopeBackClass}`}
            />

            <motion.div
              initial={{ y: 0 }}
              animate={isOpening ? { y: -76, scale: 1.02 } : { y: 0, scale: 1 }}
              transition={{
                delay: isOpening ? 0.35 : 0,
                duration: 0.65,
                ease: [0.22, 1, 0.36, 1],
              }}
              className={`absolute inset-x-4 top-3 bottom-3 z-10 flex flex-col items-center justify-center rounded-xl border px-5 py-4 shadow-sm ${cardClass}`}
            >
              <span
                className={`text-[10px] uppercase tracking-[0.25em] ${
                  isDark
                    ? 'text-[#D4AF37]'
                    : isRoyal
                      ? 'text-[#B59457]'
                      : 'text-[#B89B72]'
                }`}
              >
                Te invitamos a celebrar
              </span>
              <span
                className={`mt-2 font-serif text-2xl font-medium sm:text-3xl ${
                  isDark
                    ? 'text-stone-100'
                    : isRoyal
                      ? 'text-[#1E466E]'
                      : 'text-stone-800'
                }`}
              >
                {event.coupleNames}
              </span>
              <span
                className={`mt-2 h-px w-12 ${
                  isDark
                    ? 'bg-[#D4AF37]/50'
                    : isRoyal
                      ? 'bg-[#C7A972]/70'
                      : 'bg-[#B89B72]/50'
                }`}
              />
              <span
                className={`mt-2 text-xs ${
                  isDark ? 'text-slate-400' : 'text-stone-500'
                }`}
              >
                {event.type === 'CIVIL'
                  ? 'Ceremonia Civil'
                  : 'Ceremonia Religiosa'}
              </span>
            </motion.div>

            <svg
              viewBox="0 0 400 270"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 z-20 h-full w-full rounded-2xl"
              aria-hidden="true"
            >
              <polygon
                points="0,0 205,145 0,270"
                fill={polyLeftFill}
                stroke={polyStroke}
                strokeWidth="1"
              />
              <polygon
                points="400,0 195,145 400,270"
                fill={polyRightFill}
                stroke={polyStroke}
                strokeWidth="1"
              />
              <polygon
                points="0,270 200,128 400,270"
                fill={polyBottomFill}
                stroke={polyStroke}
                strokeWidth="1.2"
              />
            </svg>

            <motion.div
              initial={{ rotateX: 0 }}
              animate={isOpening ? { rotateX: 175, zIndex: 5 } : { rotateX: 0 }}
              transition={{ duration: 0.65, ease: [0.4, 0, 0.2, 1] }}
              style={{
                transformOrigin: 'top center',
                transformStyle: 'preserve-3d',
              }}
              className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[56%]"
            >
              <svg
                viewBox="0 0 400 152"
                preserveAspectRatio="none"
                className="h-full w-full drop-shadow-sm"
                aria-hidden="true"
              >
                <polygon
                  points="0,0 400,0 200,148"
                  fill={polyFlapFill}
                  stroke={polyStroke}
                  strokeWidth="1.4"
                />
              </svg>
            </motion.div>

            <motion.div
              animate={
                isOpening
                  ? { opacity: 0, scale: 0.7 }
                  : { opacity: 1, scale: [1, 1.05, 1] }
              }
              transition={
                isOpening
                  ? { duration: 0.25 }
                  : { repeat: Infinity, duration: 2.4, ease: 'easeInOut' }
              }
              className={`absolute top-[52%] left-1/2 z-40 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 shadow-md transition-transform group-hover:scale-105 ${
                isDark
                  ? 'border-[#F3E5AB]/70 bg-gradient-to-br from-[#E5C158] via-[#D4AF37] to-[#9B751C] text-[#090D16]'
                  : isRoyal
                    ? 'border-[#EFECE6]/80 bg-gradient-to-br from-[#D7BA83] via-[#C7A972] to-[#9E7F47] text-white'
                    : 'border-[#E6D5B8] bg-gradient-to-br from-[#C8A878] via-[#B89B72] to-[#8C7250] text-white'
              }`}
            >
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-full border ${
                  isDark ? 'border-[#090D16]/25' : 'border-white/35'
                }`}
              >
                <Heart
                  className={`h-5 w-5 ${
                    isDark
                      ? 'fill-[#090D16]/90 text-[#090D16]'
                      : 'fill-white/90 text-white'
                  }`}
                />
              </div>
            </motion.div>
          </div>
        </button>

        <motion.p
          animate={{ opacity: isOpening ? 0 : 1 }}
          className={`mt-7 text-xs tracking-wide ${
            isDark ? 'text-slate-400' : 'text-stone-500'
          }`}
        >
          Toca el sello para abrir tu invitación
        </motion.p>
      </motion.div>
    </motion.div>
  );
}
