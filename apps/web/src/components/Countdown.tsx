import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

interface CountdownProps {
  targetDate: string;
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

export function Countdown({ targetDate }: CountdownProps) {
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
      <div className="mx-auto max-w-2xl rounded-3xl border border-[#DFD5C5] bg-white/95 p-6 shadow-md shadow-stone-300/35 sm:p-8">
        <p className="mb-4 text-center text-xs uppercase tracking-[0.22em] text-[#8C7250]">
          Falta muy poco
        </p>
        <div className="grid grid-cols-4 gap-3 text-center sm:gap-5">
          {items.map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-[#EBE3D5] bg-[#FAF7F2] px-2 py-3 sm:py-4"
            >
              <div className="font-serif text-3xl font-semibold text-stone-800 sm:text-4xl">
                {String(item.value).padStart(2, '0')}
              </div>
              <div className="mt-1 text-[11px] uppercase tracking-wider text-stone-500">
                {item.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </motion.section>
  );
}
