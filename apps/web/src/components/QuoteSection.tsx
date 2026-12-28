import { motion } from 'framer-motion';

export type QuoteSectionVariant = 'light' | 'midnight' | 'royal' | 'royal-botanical';

interface QuoteSectionProps {
  quoteText?: string | null;
  quoteAuthor?: string | null;
  variant: QuoteSectionVariant;
}

export function QuoteSection({
  quoteText,
  quoteAuthor,
  variant,
}: QuoteSectionProps) {
  const text = quoteText?.trim();
  if (!text) return null;

  const isMidnight = variant === 'midnight';
  const isRoyal = variant === 'royal' || variant === 'royal-botanical';

  const wrapperClass = isMidnight
    ? 'mx-auto max-w-3xl'
    : variant === 'royal'
      ? ''
      : 'px-6 py-4';

  const cardClass = isMidnight
    ? 'relative mx-auto rounded-3xl border border-[#D4AF37]/20 bg-[#0F1624]/80 px-7 py-8 text-center shadow-xl shadow-black/40 backdrop-blur-md sm:px-12 sm:py-10'
    : variant === 'royal'
      ? 'relative rounded-3xl border border-[#C7A972]/50 bg-white/95 px-7 py-8 text-center shadow-[0_10px_28px_-10px_rgba(199,169,114,0.24)] ring-1 ring-[#C7A972]/15 sm:px-12 sm:py-10'
      : variant === 'royal-botanical'
        ? 'relative mx-auto max-w-3xl rounded-3xl border border-[#C7A972]/50 bg-white/95 px-7 py-8 text-center shadow-[0_10px_28px_-10px_rgba(199,169,114,0.24)] ring-1 ring-[#C7A972]/15 sm:px-12 sm:py-10'
        : 'relative mx-auto max-w-2xl rounded-3xl border border-[#DFD5C5] bg-white/95 px-7 py-8 text-center shadow-md shadow-stone-300/30 sm:px-12 sm:py-10';

  const dividerClass = isMidnight
    ? 'mx-auto h-px w-16 bg-gradient-to-r from-transparent via-[#D4AF37]/55 to-transparent'
    : isRoyal
      ? 'mx-auto h-px w-16 bg-[#C7A972]/70'
      : 'mx-auto h-px w-16 bg-[#B89B72]/55';

  const quoteClass = isMidnight
    ? 'my-5 font-serif text-xl leading-relaxed italic text-[#F3E5AB] sm:text-2xl'
    : isRoyal
      ? 'my-5 font-serif text-xl leading-relaxed italic text-[#1E466E] sm:text-2xl'
      : 'my-5 font-serif text-xl leading-relaxed italic text-stone-700 sm:text-2xl';

  const authorClass = isMidnight
    ? 'mt-3 text-xs font-medium uppercase tracking-[0.22em] text-[#D4AF37]'
    : isRoyal
      ? 'mt-3 text-xs font-semibold uppercase tracking-[0.22em] text-[#B59457]'
      : 'mt-3 text-xs font-medium uppercase tracking-[0.22em] text-[#8C7250]';

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.35 }}
      transition={{ duration: 0.65 }}
      className={wrapperClass}
    >
      <div className={cardClass}>
        <div className={dividerClass} />
        <blockquote className={quoteClass}>
          &ldquo;{text}&rdquo;
        </blockquote>
        <div className={dividerClass} />
        {quoteAuthor?.trim() && (
          <p className={authorClass}>{quoteAuthor.trim()}</p>
        )}
      </div>
    </motion.section>
  );
}
