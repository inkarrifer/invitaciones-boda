import { Music2, Pause, Play } from 'lucide-react';

interface MusicPlayerProps {
  audioRef: React.RefObject<HTMLAudioElement | null>;
  src: string;
  title?: string | null;
  showTitle?: boolean;
  isPlaying: boolean;
  onPlayingChange: (playing: boolean) => void;
  variant: 'light' | 'midnight' | 'royal';
}

export function MusicPlayer({
  audioRef,
  src,
  title,
  showTitle = false,
  isPlaying,
  onPlayingChange,
  variant,
}: MusicPlayerProps) {
  function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio
        .play()
        .then(() => onPlayingChange(true))
        .catch(() => onPlayingChange(false));
    } else {
      audio.pause();
      onPlayingChange(false);
    }
  }

  const buttonClass =
    variant === 'midnight'
      ? 'border-[#D4AF37]/45 bg-[#0F1624]/90 text-[#F3E5AB] shadow-black/50 hover:border-[#D4AF37]'
      : variant === 'royal'
        ? 'border-[#C7A972]/60 bg-white/95 text-[#1E466E] shadow-slate-400/30 hover:bg-[#FAF8F4]'
        : 'border-[#DFD5C5] bg-white/95 text-stone-700 shadow-stone-300/40 hover:bg-[#FAF7F2]';

  const iconAccent =
    variant === 'midnight'
      ? 'text-[#D4AF37]'
      : variant === 'royal'
        ? 'text-[#C7A972]'
        : 'text-[#8C7250]';

  return (
    <>
      <audio
        ref={audioRef}
        src={src}
        loop
        preload="auto"
        onPlay={() => onPlayingChange(true)}
        onPause={() => onPlayingChange(false)}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={isPlaying ? 'Pausar música de fondo' : 'Reproducir música de fondo'}
        title={title || 'Música de fondo'}
        className={`fixed bottom-4 left-4 z-40 inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium shadow-lg backdrop-blur-md transition ${buttonClass}`}
      >
        <Music2
          className={`h-3.5 w-3.5 ${iconAccent} ${isPlaying ? 'animate-pulse' : 'opacity-70'}`}
        />
        {showTitle && (
          <span className="max-w-[120px] truncate hidden sm:inline">
            {title || 'Música'}
          </span>
        )}
        {isPlaying ? (
          <Pause className="h-3.5 w-3.5" />
        ) : (
          <Play className="h-3.5 w-3.5" />
        )}
      </button>
    </>
  );
}
