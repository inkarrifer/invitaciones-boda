import { motion } from 'framer-motion';

interface CornerBotanicalProps {
  className?: string;
  flipX?: boolean;
  flipY?: boolean;
}

/**
 * Ornamento botánico fine-line (flores y hojas delicadas) para enmarcar tarjetas y secciones.
 */
export function CornerBotanical({
  className = '',
  flipX = false,
  flipY = false,
}: CornerBotanicalProps) {
  const scaleX = flipX ? -1 : 1;
  const scaleY = flipY ? -1 : 1;

  return (
    <motion.svg
      initial={{ opacity: 0 }}
      animate={{ opacity: 0.85 }}
      transition={{ duration: 1 }}
      viewBox="0 0 180 180"
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ transform: `scale(${scaleX}, ${scaleY})` }}
    >
      {/* Tallo principal curvo */}
      <path
        d="M14 158 C24 114, 52 72, 118 28"
        stroke="#B89B72"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M44 128 C74 112, 108 94, 152 64"
        stroke="#9A9B85"
        strokeWidth="1"
        strokeLinecap="round"
      />

      {/* Hojas suaves en tono oliva/champagne */}
      <path
        d="M36 112 C22 104, 18 90, 28 82 C38 90, 42 100, 36 112 Z"
        fill="#E8DFCF"
        stroke="#B89B72"
        strokeWidth="1"
      />
      <path
        d="M58 84 C44 74, 42 58, 54 52 C64 60, 66 72, 58 84 Z"
        fill="#E5E4D7"
        stroke="#9A9B85"
        strokeWidth="1"
      />
      <path
        d="M84 58 C74 44, 76 30, 88 26 C96 36, 94 48, 84 58 Z"
        fill="#E8DFCF"
        stroke="#B89B72"
        strokeWidth="1"
      />
      <path
        d="M78 106 C86 118, 100 120, 108 110 C98 100, 88 100, 78 106 Z"
        fill="#E5E4D7"
        stroke="#9A9B85"
        strokeWidth="1"
      />
      <path
        d="M112 86 C122 98, 136 96, 142 86 C132 76, 120 78, 112 86 Z"
        fill="#E8DFCF"
        stroke="#B89B72"
        strokeWidth="1"
      />

      {/* Flor principal de 5 pétalos */}
      <g transform="translate(118 30)">
        <ellipse
          cx="0"
          cy="-11"
          rx="5.5"
          ry="9"
          fill="#FAF7F2"
          stroke="#B89B72"
          strokeWidth="1.1"
        />
        <ellipse
          cx="10"
          cy="-3"
          rx="5.5"
          ry="9"
          transform="rotate(72 10 -3)"
          fill="#FAF7F2"
          stroke="#B89B72"
          strokeWidth="1.1"
        />
        <ellipse
          cx="6"
          cy="9"
          rx="5.5"
          ry="9"
          transform="rotate(144 6 9)"
          fill="#FAF7F2"
          stroke="#B89B72"
          strokeWidth="1.1"
        />
        <ellipse
          cx="-6"
          cy="9"
          rx="5.5"
          ry="9"
          transform="rotate(216 -6 9)"
          fill="#FAF7F2"
          stroke="#B89B72"
          strokeWidth="1.1"
        />
        <ellipse
          cx="-10"
          cy="-3"
          rx="5.5"
          ry="9"
          transform="rotate(288 -10 -3)"
          fill="#FAF7F2"
          stroke="#B89B72"
          strokeWidth="1.1"
        />
        <circle cx="0" cy="0" r="3.5" fill="#C9A875" />
      </g>

      {/* Pequeño brote secundario */}
      <g transform="translate(150 64)">
        <circle
          cx="0"
          cy="0"
          r="5"
          fill="#FAF7F2"
          stroke="#B89B72"
          strokeWidth="1"
        />
        <circle cx="0" cy="0" r="2" fill="#B89B72" />
      </g>
    </motion.svg>
  );
}

/**
 * Separador floral minimalista para dividir secciones.
 */
export function FloralDivider({ className = '' }: { className?: string }) {
  return (
    <div
      className={`mx-auto flex max-w-xs items-center justify-center gap-3 text-[#B89B72] ${className}`}
      aria-hidden="true"
    >
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#B89B72]/50" />
      <svg viewBox="0 0 64 24" className="h-5 w-14" fill="none">
        <path
          d="M6 12 C16 12, 22 7, 32 12 C42 17, 48 12, 58 12"
          stroke="#B89B72"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <path
          d="M20 11 C17 7, 13 6, 11 9 C14 12, 17 12, 20 11 Z"
          fill="#E8DFCF"
          stroke="#B89B72"
          strokeWidth="0.9"
        />
        <path
          d="M44 13 C47 17, 51 18, 53 15 C50 12, 47 12, 44 13 Z"
          fill="#E8DFCF"
          stroke="#B89B72"
          strokeWidth="0.9"
        />
        <circle
          cx="32"
          cy="12"
          r="4.2"
          fill="#FAF7F2"
          stroke="#B89B72"
          strokeWidth="1.1"
        />
        <circle cx="32" cy="12" r="1.7" fill="#B89B72" />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#B89B72]/50" />
    </div>
  );
}
