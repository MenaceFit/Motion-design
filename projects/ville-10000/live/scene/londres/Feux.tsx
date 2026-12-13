// Feux d'artifice au-dessus de Londres (canvas 2D, mélange additif). La boucle ne tourne que pendant un tir.
import React, {useEffect, useRef} from 'react';

type P = {x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; rocket?: boolean; ty?: number};
const COULEURS = ['#ffd56b', '#ff4f8b', '#5fd3ff', '#7dff8a', '#c99bff', '#ffffff', '#ff9a3c'];
const parts: P[] = [];
let wake: (() => void) | null = null;

/** Lance n fusées (le grand final des objectifs : n = 14). */
export function lancerFeux(n = 3) {
  for (let i = 0; i < n; i++) {
    const x = 120 + Math.random() * 840;
    parts.push({x, y: 1180, vx: (Math.random() - 0.5) * 2, vy: -(16 + Math.random() * 6), life: 0, max: 60 + Math.random() * 30, c: '#fff6d8', rocket: true,
      ty: 160 + Math.random() * 520, ...{}});
    parts[parts.length - 1].life = -i * 9; // décalage : tirs en cascade
  }
  wake?.();
}
export const feuxActifs = () => parts.length;

export const Feux: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!; const g = cv.getContext('2d')!;
    let raf = 0, running = false, last = 0;
    const step = (now: number) => {
      const dt = Math.min(4, last ? (now - last) / 16.67 : 1); last = now; // 1 = une image à 60 i/s
      g.clearRect(0, 0, cv.width, cv.height);
      g.globalCompositeOperation = 'lighter';
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life += dt;
        if (p.life < 0) continue;
        if (p.rocket) {
          p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.18 * dt;
          g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, 3, 0, Math.PI * 2); g.fill();
          if (p.y <= (p.ty ?? 300) || p.vy >= 0) {
            const c = COULEURS[Math.floor(Math.random() * COULEURS.length)], c2 = COULEURS[Math.floor(Math.random() * COULEURS.length)];
            const n = 70 + Math.floor(Math.random() * 40);
            for (let j = 0; j < n; j++) {
              const a = (j / n) * Math.PI * 2, sp = 4 + Math.random() * 5;
              parts.push({x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 55 + Math.random() * 35, c: j % 3 ? c : c2});
            }
            parts.splice(i, 1);
          }
          continue;
        }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.965 ** dt; p.vy = p.vy * 0.965 ** dt + 0.09 * dt;
        const a = 1 - p.life / p.max;
        if (a <= 0) {parts.splice(i, 1); continue;}
        g.globalAlpha = a; g.fillStyle = p.c;
        g.beginPath(); g.arc(p.x, p.y, 2.6 + a * 1.6, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
      if (parts.length) raf = requestAnimationFrame(step); else {running = false; last = 0; g.clearRect(0, 0, cv.width, cv.height);}
    };
    wake = () => {if (!running) {running = true; last = 0; raf = requestAnimationFrame(step);}};
    if (parts.length) wake();
    return () => {cancelAnimationFrame(raf); wake = null;};
  }, []);
  return <canvas ref={ref} width={1080} height={1920} style={{position: 'absolute', inset: 0, pointerEvents: 'none'}} />;
};
