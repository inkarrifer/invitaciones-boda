export type ThemePresetKey =
  | 'champagne'
  | 'olive'
  | 'blush'
  | 'midnight-gold'
  | 'royal-blue'
  | 'royal-botanical';

export interface ThemePreset {
  key: ThemePresetKey;
  label: string;
  description: string;
  isDark?: boolean;
  accentHex: string;
  secondaryHex?: string;
  accentDarkHex: string;
  glowClass: string;
  badgeBorderClass: string;
  accentTextClass: string;
  outlineBtnClass: string;
  primaryBtnClass: string;
  dividerLineClass: string;
}

export const THEME_PRESETS: Record<ThemePresetKey, ThemePreset> = {
  champagne: {
    key: 'champagne',
    label: 'Champagne Dorado (Opción A)',
    description: 'Marfil cálido con flores fine-line',
    accentHex: '#B89B72',
    accentDarkHex: '#8C7250',
    glowClass: 'bg-amber-200/25',
    badgeBorderClass: 'border-[#B89B72]/35 text-[#8C7250]',
    accentTextClass: 'text-[#8C7250]',
    outlineBtnClass:
      'border-[#B89B72]/50 text-[#8C7250] hover:bg-[#FAF7F2]',
    primaryBtnClass: 'bg-stone-800 text-stone-50 hover:bg-stone-700',
    dividerLineClass: 'bg-[#B89B72]/50',
  },
  olive: {
    key: 'olive',
    label: 'Olivo Botánico (Opción A)',
    description: 'Marfil cálido con acento verde oliva',
    accentHex: '#7A8463',
    accentDarkHex: '#556041',
    glowClass: 'bg-lime-200/20',
    badgeBorderClass: 'border-[#7A8463]/35 text-[#556041]',
    accentTextClass: 'text-[#556041]',
    outlineBtnClass:
      'border-[#7A8463]/50 text-[#556041] hover:bg-[#F5F7F2]',
    primaryBtnClass: 'bg-[#465136] text-stone-50 hover:bg-[#38412B]',
    dividerLineClass: 'bg-[#7A8463]/50',
  },
  blush: {
    key: 'blush',
    label: 'Rosa Empolvado (Opción A)',
    description: 'Marfil cálido con acento rosa suave',
    accentHex: '#C28A88',
    accentDarkHex: '#945E5C',
    glowClass: 'bg-rose-200/25',
    badgeBorderClass: 'border-[#C28A88]/40 text-[#945E5C]',
    accentTextClass: 'text-[#945E5C]',
    outlineBtnClass:
      'border-[#C28A88]/50 text-[#945E5C] hover:bg-[#FDF6F6]',
    primaryBtnClass: 'bg-[#6E4948] text-stone-50 hover:bg-[#5B3B3A]',
    dividerLineClass: 'bg-[#C28A88]/50',
  },
  'midnight-gold': {
    key: 'midnight-gold',
    label: 'Nocturno Dorado (Opción B)',
    description: 'Azul medianoche, dorado y estrellas sutiles',
    isDark: true,
    accentHex: '#D4AF37',
    accentDarkHex: '#090D16',
    glowClass: 'bg-[#D4AF37]/15',
    badgeBorderClass: 'border-[#D4AF37]/35 text-[#D4AF37]',
    accentTextClass: 'text-[#D4AF37]',
    outlineBtnClass:
      'border-[#D4AF37]/50 text-[#D4AF37] hover:bg-[#131C2E]',
    primaryBtnClass: 'bg-[#D4AF37] text-[#090D16] hover:bg-[#E5C158]',
    dividerLineClass: 'bg-[#D4AF37]/50',
  },
  'royal-blue': {
    key: 'royal-blue',
    label: 'Azul Real & Dorado (Opción C)',
    description: 'Editorial azul prusia, crema y dorado arena',
    accentHex: '#1E466E',
    secondaryHex: '#C7A972',
    accentDarkHex: '#163554',
    glowClass: 'bg-[#1E466E]/10',
    badgeBorderClass: 'border-[#C7A972]/50 text-[#1E466E]',
    accentTextClass: 'text-[#1E466E]',
    outlineBtnClass:
      'border-[#1E466E]/40 text-[#1E466E] hover:bg-[#EFECE6]',
    primaryBtnClass: 'bg-[#1E466E] text-white hover:bg-[#163554]',
    dividerLineClass: 'bg-[#C7A972]/60',
  },
  'royal-botanical': {
    key: 'royal-botanical',
    label: 'Azul Real Botánico (Opción D)',
    description: 'Layout Opción A con paleta Azul Real y flores en seda',
    accentHex: '#1E466E',
    secondaryHex: '#C7A972',
    accentDarkHex: '#163554',
    glowClass: 'bg-[#1E466E]/10',
    badgeBorderClass: 'border-[#C7A972]/60 text-[#1E466E]',
    accentTextClass: 'text-[#1E466E]',
    outlineBtnClass:
      'border-[#1E466E]/40 text-[#1E466E] hover:bg-[#EFECE6]',
    primaryBtnClass: 'bg-[#1E466E] text-white hover:bg-[#163554]',
    dividerLineClass: 'bg-[#C7A972]/60',
  },
};

export function getThemePreset(key?: string | null): ThemePreset {
  if (
    key === 'olive' ||
    key === 'blush' ||
    key === 'champagne' ||
    key === 'midnight-gold' ||
    key === 'royal-blue' ||
    key === 'royal-botanical'
  ) {
    return THEME_PRESETS[key];
  }
  return THEME_PRESETS.champagne;
}
