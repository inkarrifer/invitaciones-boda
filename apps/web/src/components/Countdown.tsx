import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

interface CountdownProps {
  targetDate: string;
  variant?: 'light' | 'royal';
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function getTimeLeft(targetIso: string): TimeLeft {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

export function Countdown({ targetDate, variant = 'light' }: CountdownProps) {
  const isRoyal = variant === 'royal';
  const [timeLeft, setTimeLeft] = useState<TimeLeft>(() =>
    getTimeLeft(targetDate),
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setTimeLeft(getTimeLeft(targetDate));
    }, 1000);
    return () => window.clearInterval(id);
  }, [targetDate]);

  const items = [
    { label: 'Días', value: timeLeft.days },
    { label: 'Horas', value: timeLeft.hours },
    { label: 'Min', value: timeLeft.minutes },
    { label: 'Seg', value: timeLeft.seconds },
  ];

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.6 }}
      className="px-6 py-8"
    >
      <div
        className={`mx-auto rounded-3xl border bg-white/95 p-6 shadow-md sm:p-8 ${
          isRoyal
            ? 'max-w-3xl border-[#C7A972]/55 shadow-[0_10px_30px_-10px_rgba(199,169,114,0.28)] ring-1 ring-[#C7A972]/15'
            : 'max-w-2xl border-[#DFD5C5] shadow-stone-300/35'
        }`}
      >
        <p
          className={`mb-4 text-center text-xs uppercase tracking-[0.22em] ${
            isRoyal ? 'font-semibold text-[#B59457]' : 'text-[#8C7250]'
          }`}
        >
          Falta muy poco
        </p>
        <div className="grid grid-cols-4 gap-3 text-center sm:gap-5">
          {items.map((item) => (
            <div
              key={item.label}
              className={`rounded-2xl border px-2 py-3 sm:py-4 ${
                isRoyal
                  ? 'border-[#C7A972]/35 bg-[#EFECE6]/55'
                  : 'border-[#EBE3D5] bg-[#FAF7F2]'
              }`}
            >
              <div
                className={`font-serif text-3xl font-semibold sm:text-4xl ${
                  isRoyal ? 'text-[#1E466E]' : 'text-stone-800'
                }`}
              >
                {String(item.value).padStart(2, '0')}
              </div>
              <div
                className={`mt-1 text-[11px] uppercase tracking-wider ${
                  isRoyal ? 'text-[#1E466E]/65' : 'text-stone-500'
                }`}
              >
                {item.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </motion.section>
  );
}
