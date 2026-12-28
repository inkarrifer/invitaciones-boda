import { useState } from 'react';
import { Palette, X } from 'lucide-react';
import type { ThemePresetKey } from '../lib/theme';

interface ThemePreviewBarProps {
  activeTheme: ThemePresetKey;
  onSelectTheme: (theme: ThemePresetKey) => void;
}

const OPTIONS: { key: ThemePresetKey; label: string; dot: string }[] = [
  { key: 'champagne', label: 'Opción A', dot: '#B89B72' },
  { key: 'midnight-gold', label: 'Opción B', dot: '#D4AF37' },
  { key: 'royal-blue', label: 'Opción C', dot: '#1E466E' },
  { key: 'royal-botanical', label: 'Opción D', dot: '#5B7FA4' },
];

/**
 * Barra flotante temporal para que el cliente compare en vivo las opciones A, B y C.
 */
export function ThemePreviewBar({
  activeTheme,
  onSelectTheme,
}: ThemePreviewBarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const isDark = activeTheme === 'midnight-gold';

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        className={`fixed right-4 bottom-4 z-50 flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium shadow-lg backdrop-blur-md transition ${
          isDark
            ? 'border-[#D4AF37]/40 bg-[#0F1624]/90 text-[#F3E5AB]'
            : 'border-stone-300 bg-white/95 text-stone-700'
        }`}
      >
        <Palette className="h-3.5 w-3.5" />
        <span>Cambiar estilo</span>
      </button>
    );
  }

  return (
    <div
      className={`fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-full border px-2.5 py-1.5 shadow-xl backdrop-blur-md ${
        isDark
          ? 'border-[#D4AF37]/35 bg-[#0F1624]/90 text-slate-200'
          : 'border-stone-300/90 bg-white/95 text-stone-700'
      }`}
    >
      <span className="hidden items-center gap-1 pr-1 pl-2 text-[11px] font-medium opacity-70 sm:inline-flex">
        <Palette className="h-3.5 w-3.5" />
        Diseño:
      </span>

      {OPTIONS.map((opt) => {
        const selected = activeTheme === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => onSelectTheme(opt.key)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
              selected
                ? isDark
                  ? 'bg-[#D4AF37] text-[#090D16]'
                  : 'bg-stone-800 text-white'
                : isDark
                  ? 'hover:bg-white/10'
                  : 'hover:bg-stone-100'
            }`}
          >
            <span
              className="h-2.5 w-2.5 rounded-full border border-black/15"
              style={{ backgroundColor: opt.dot }}
            />
            <span>{opt.label}</span>
          </button>
        );
      })}

      <button
        type="button"
        onClick={() => setCollapsed(true)}
        aria-label="Ocultar selector de diseño"
        className="ml-0.5 cursor-pointer rounded-full p-1.5 opacity-60 transition hover:opacity-100"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
