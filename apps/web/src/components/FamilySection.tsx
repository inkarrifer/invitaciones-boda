import { motion } from 'framer-motion';
import { Users } from 'lucide-react';
import type { EventHonoree, HonoreeRole } from '../lib/api';
import { CornerBotanical, FloralDivider } from './FloralOrnament';

export type FamilySectionVariant = 'light' | 'midnight' | 'royal';

interface FamilySectionProps {
  honorees?: EventHonoree[];
  variant: FamilySectionVariant;
  accentTextClass?: string;
}

function groupByRole(honorees: EventHonoree[], role: HonoreeRole) {
  return honorees
    .filter((item) => item.role === role && item.fullName.trim().length > 0)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

export function FamilySection({
  honorees = [],
  variant,
  accentTextClass = 'text-[#8C7250]',
}: FamilySectionProps) {
  const brideParents = groupByRole(honorees, 'BRIDE_PARENT');
  const groomParents = groupByRole(honorees, 'GROOM_PARENT');
  const witnesses = groupByRole(honorees, 'WITNESS');
  const godparents = groupByRole(honorees, 'GODPARENT');

  const hasParents = brideParents.length > 0 || groomParents.length > 0;
  const hasSecondary = witnesses.length > 0 || godparents.length > 0;

  if (!hasParents && !hasSecondary) {
    return null;
  }

  const isMidnight = variant === 'midnight';
  const isRoyal = variant === 'royal';

  const wrapperClass = isMidnight
    ? 'mx-auto max-w-3xl'
    : isRoyal
      ? ''
      : 'px-6 py-4';

  const cardClass = isMidnight
    ? 'relative overflow-hidden rounded-3xl border border-[#D4AF37]/20 bg-[#0F1624]/90 p-7 text-center shadow-2xl shadow-black/50 backdrop-blur-md sm:p-10'
    : isRoyal
      ? 'relative overflow-hidden rounded-3xl border border-[#C7A972]/55 bg-white p-7 text-center shadow-[0_10px_30px_-10px_rgba(199,169,114,0.28)] ring-1 ring-[#C7A972]/15 sm:p-10'
      : 'relative mx-auto max-w-2xl overflow-hidden rounded-3xl border border-[#DFD5C5] bg-white p-7 text-center shadow-md shadow-stone-300/35 sm:p-10';

  const eyebrowClass = isMidnight
    ? 'text-[10px] font-semibold uppercase tracking-[0.26em] text-[#D4AF37]'
    : isRoyal
      ? 'text-xs font-semibold uppercase tracking-[0.22em] text-[#B59457]'
      : `text-xs uppercase tracking-[0.22em] ${accentTextClass}`;

  const titleClass = isMidnight
    ? 'mt-2 font-serif text-2xl text-white sm:text-3xl'
    : isRoyal
      ? 'mt-2 font-serif text-3xl text-[#1E466E] sm:text-4xl'
      : 'mt-2 font-serif text-3xl text-stone-800 sm:text-4xl';

  const groupHeadingClass = isMidnight
    ? 'text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AF37]'
    : isRoyal
      ? 'text-xs font-semibold uppercase tracking-[0.2em] text-[#1E466E]'
      : `text-[11px] font-semibold uppercase tracking-[0.2em] ${accentTextClass}`;

  const nameClass = isMidnight
    ? 'font-serif text-lg text-[#F3E5AB] sm:text-xl'
    : isRoyal
      ? 'font-serif text-lg text-slate-800 sm:text-xl'
      : 'font-serif text-lg text-stone-800 sm:text-xl';

  const labelClass = isMidnight
    ? 'text-[11px] text-slate-400'
    : isRoyal
      ? 'text-xs text-[#9E7F47]'
      : 'text-xs text-stone-500';

  const dividerClass = isMidnight
    ? 'mx-auto my-7 h-px w-24 bg-gradient-to-r from-transparent via-[#D4AF37]/45 to-transparent'
    : isRoyal
      ? 'mx-auto my-7 h-px w-24 bg-[#C7A972]/60'
      : 'my-6';

  const iconColor = isMidnight
    ? 'text-[#D4AF37]'
    : isRoyal
      ? 'text-[#C7A972]'
      : accentTextClass;

  const renderGroup = (heading: string, members: EventHonoree[]) => (
    <div className="space-y-2.5">
      <p className={groupHeadingClass}>{heading}</p>
      <ul className="space-y-1.5">
        {members.map((person, index) => (
          <li key={person.id || `${person.role}-${index}`}>
            <p className={nameClass}>{person.fullName}</p>
            {person.label && <p className={labelClass}>{person.label}</p>}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.6 }}
      className={wrapperClass}
    >
      <div className={cardClass}>
        {variant === 'light' && (
          <CornerBotanical className="pointer-events-none absolute -top-3 -left-3 h-24 w-24 opacity-50" />
        )}

        <div className="relative">
          <Users className={`mx-auto mb-2 h-5 w-5 ${iconColor}`} />
          <p className={eyebrowClass}>
            {hasParents
              ? 'Con la bendición de nuestros padres'
              : 'Nos acompañan'}
          </p>
          <h2 className={titleClass}>
            {hasParents ? 'Nuestras Familias' : 'Testigos y Padrinos'}
          </h2>
          {variant === 'light' ? (
            <FloralDivider className="mt-3" />
          ) : (
            <div
              className={`mx-auto mt-4 h-px w-16 ${
                isMidnight ? 'bg-[#D4AF37]/50' : 'bg-[#C7A972]'
              }`}
            />
          )}
        </div>

        {hasParents && (
          <div
            className={`relative mt-8 grid grid-cols-1 gap-7 ${
              brideParents.length > 0 && groomParents.length > 0
                ? 'sm:grid-cols-2 sm:gap-8'
                : ''
            }`}
          >
            {brideParents.length > 0 &&
              renderGroup('Padres de la novia', brideParents)}
            {groomParents.length > 0 &&
              renderGroup('Padres del novio', groomParents)}
          </div>
        )}

        {hasParents && hasSecondary && (
          variant === 'light' ? (
            <FloralDivider className={dividerClass} />
          ) : (
            <div className={dividerClass} />
          )
        )}

        {hasSecondary && (
          <div
            className={`relative grid grid-cols-1 gap-7 ${
              !hasParents ? 'mt-8' : ''
            } ${
              witnesses.length > 0 && godparents.length > 0
                ? 'sm:grid-cols-2 sm:gap-8'
                : ''
            }`}
          >
            {witnesses.length > 0 && renderGroup('Testigos', witnesses)}
            {godparents.length > 0 && renderGroup('Padrinos', godparents)}
          </div>
        )}
      </div>
    </motion.section>
  );
}
