import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  size: number;
  kind: 'petal' | 'leaf' | 'sparkle' | 'orb';
  rotation: number;
  rotationSpeed: number;
  flutterPhase: number;
  flutterSpeed: number;
  alpha: number;
  speedY: number;
  speedX: number;
  swayPhase: number;
  swaySpeed: number;
  color: string;
}

interface BotanicalAmbientBackgroundProps {
  variant?: 'botanical' | 'royal';
}

const BOTANICAL_COLORS = ['#A68456', '#727D56', '#C29A6B', '#B8837C'];
const ROYAL_COLORS = ['#1E466E', '#C7A972', '#3B6998', '#D4B67B'];

function drawPetal(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.bezierCurveTo(
    size * 0.85,
    -size * 0.55,
    size * 0.75,
    size * 0.65,
    0,
    size,
  );
  ctx.bezierCurveTo(
    -size * 0.75,
    size * 0.65,
    -size * 0.85,
    -size * 0.55,
    0,
    -size,
  );
  ctx.fill();
}

function drawLeaf(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size * 1.15);
  ctx.quadraticCurveTo(size * 0.75, 0, 0, size * 1.15);
  ctx.quadraticCurveTo(-size * 0.75, 0, 0, -size * 1.15);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.85);
  ctx.lineTo(0, size * 0.85);
  ctx.stroke();
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
  withGlow: boolean,
) {
  if (withGlow) {
    ctx.shadowColor = 'rgba(199, 169, 114, 0.7)';
    ctx.shadowBlur = 8;
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  const inner = size * 0.28;
  ctx.moveTo(0, -size);
  ctx.quadraticCurveTo(inner, -inner, size, 0);
  ctx.quadraticCurveTo(inner, inner, 0, size);
  ctx.quadraticCurveTo(-inner, inner, -size, 0);
  ctx.quadraticCurveTo(-inner, -inner, 0, -size);
  ctx.fill();
}

/**
 * Fondo animado elegante y perceptible para Opción A (pétalos/hojas botánicas)
 * y Opción C (destellos dorados luminosos y pétalos azul prusia con mayor dinamismo).
 */
export function BotanicalAmbientBackground({
  variant = 'botanical',
}: BotanicalAmbientBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let animationId = 0;

    function initSize() {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    initSize();

    const isRoyal = variant === 'royal';
    const palette = isRoyal ? ROYAL_COLORS : BOTANICAL_COLORS;
    const count = Math.min(
      isRoyal ? 72 : 56,
      Math.max(isRoyal ? 36 : 28, Math.floor((width * height) / (isRoyal ? 17500 : 22000))),
    );

    const particles: Particle[] = Array.from({ length: count }, (_, i) => {
      const kind: Particle['kind'] = isRoyal
        ? i % 3 === 0
          ? 'sparkle'
          : i % 3 === 1
            ? 'orb'
            : 'petal'
        : i % 3 === 0
          ? 'leaf'
          : i % 3 === 1
            ? 'petal'
            : 'sparkle';

      const risingOrb = isRoyal && kind === 'orb';

      return {
        x: Math.random() * width,
        y: Math.random() * height,
        size:
          kind === 'sparkle'
            ? Math.random() * 5.5 + 4.5
            : kind === 'orb'
              ? Math.random() * 3.5 + 2
              : Math.random() * 6 + 6.5,
        kind,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * (isRoyal ? 0.025 : 0.015),
        flutterPhase: Math.random() * Math.PI * 2,
        flutterSpeed: Math.random() * (isRoyal ? 0.045 : 0.025) + 0.015,
        alpha: Math.random() * 0.3 + (isRoyal ? 0.38 : 0.34),
        speedY: risingOrb
          ? -(Math.random() * 0.55 + 0.28)
          : Math.random() * (isRoyal ? 0.58 : 0.38) + 0.22,
        speedX: (Math.random() - 0.35) * (isRoyal ? 0.32 : 0.18),
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: Math.random() * (isRoyal ? 0.028 : 0.018) + 0.01,
        color: palette[i % palette.length],
      };
    });

    function drawFrame() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        if (!reducedMotion) {
          p.swayPhase += p.swaySpeed;
          p.flutterPhase += p.flutterSpeed;
          p.y += p.speedY;
          p.x += p.speedX + Math.sin(p.swayPhase) * (isRoyal ? 0.55 : 0.38);
          p.rotation += p.rotationSpeed;

          if (p.speedY > 0 && p.y > height + 20) {
            p.y = -20;
            p.x = Math.random() * width;
          } else if (p.speedY < 0 && p.y < -20) {
            p.y = height + 20;
            p.x = Math.random() * width;
          }
          if (p.x > width + 20) p.x = -20;
          if (p.x < -20) p.x = width + 20;
        }

        const flutterScale = reducedMotion
          ? 1
          : p.kind === 'sparkle' || p.kind === 'orb'
            ? 0.65 + 0.4 * Math.sin(p.flutterPhase)
            : 0.45 + 0.55 * Math.abs(Math.cos(p.flutterPhase));

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.scale(
          flutterScale,
          p.kind === 'sparkle' || p.kind === 'orb' ? flutterScale : 1,
        );
        ctx.globalAlpha =
          p.kind === 'sparkle' && isRoyal && !reducedMotion
            ? p.alpha * (0.65 + 0.35 * Math.sin(p.flutterPhase))
            : p.alpha;

        if (p.kind === 'petal') {
          drawPetal(ctx, p.size, p.color);
        } else if (p.kind === 'leaf') {
          drawLeaf(ctx, p.size, p.color);
        } else if (p.kind === 'orb') {
          ctx.shadowColor = 'rgba(199, 169, 114, 0.75)';
          ctx.shadowBlur = 10;
          ctx.fillStyle = '#C7A972';
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          drawSparkle(ctx, p.size, p.color, isRoyal);
        }

        ctx.restore();
      }

      if (!reducedMotion) {
        animationId = window.requestAnimationFrame(drawFrame);
      }
    }

    drawFrame();

    const handleResize = () => {
      initSize();
      if (reducedMotion) drawFrame();
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (animationId) window.cancelAnimationFrame(animationId);
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
