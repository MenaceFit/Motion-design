import React from 'react';

/**
 * Icônes « line » originales (viewBox 100×100, trait seul) pour hexagones, pastilles, cartes.
 * Dessinées ici (aucune banque d'icônes) → libres de droits. stroke = couleur, sw = épaisseur.
 */
export const ICONS: Record<string, React.ReactNode> = {
  target: (<g><circle cx={50} cy={50} r={34} /><circle cx={50} cy={50} r={18} /><circle cx={50} cy={50} r={4} /><path d="M50 8v14M50 78v14M8 50h14M78 50h14" /></g>),
  people: (<g><circle cx={50} cy={36} r={11} /><path d="M30 74c0-12 9-20 20-20s20 8 20 20" /><circle cx={25} cy={42} r={8} /><path d="M10 72c0-9 6-15 15-15" /><circle cx={75} cy={42} r={8} /><path d="M90 72c0-9-6-15-15-15" /></g>),
  rocket: (<g><path d="M50 12c13 10 18 26 14 46H36c-4-20 1-36 14-46z" /><circle cx={50} cy={36} r={7} /><path d="M36 50l-10 14 12-2M64 50l10 14-12-2M43 66l-3 14M57 66l3 14M50 66v18" /></g>),
  chart: (<g><path d="M14 86h72" /><path d="M24 86V62M42 86V50M60 86V38M78 86V24" /><path d="M20 46l20-14 14 8 26-22" /><path d="M70 18h10v10" /></g>),
  down: (<g><path d="M14 86h72" /><path d="M16 22l22 22 14-10 30 32" /><path d="M72 66h10V56" /></g>),
  bag: (<g><path d="M38 30h24l8-14H30z" /><path d="M38 30C20 42 16 62 22 76c4 8 12 10 28 10s24-2 28-10c6-14 2-34-16-46" /><path d="M50 46v26M57 52c-2-4-12-4-13 1-1 6 14 4 13 10-1 6-11 5-14 1" /></g>),
  clock: (<g><circle cx={50} cy={52} r={34} /><path d="M50 32v20l14 10M40 12h20" /></g>),
  bulb: (<g><path d="M34 56c-8-8-10-16-10-22a26 26 0 0 1 52 0c0 6-2 14-10 22-4 4-5 8-5 12H39c0-4-1-8-5-12z" /><path d="M40 78h20M43 88h14" /></g>),
  check: (<g><circle cx={50} cy={50} r={36} /><path d="M33 51l12 12 23-25" /></g>),
  phone: (<g><rect x={30} y={10} width={40} height={80} rx={8} /><path d="M45 80h10M44 18h12" /></g>),
  bell: (<g><path d="M26 70h48l-6-8V44a18 18 0 0 0-36 0v18z" /><path d="M44 78a6 6 0 0 0 12 0M50 18v8" /></g>),
  lock: (<g><rect x={24} y={44} width={52} height={42} rx={6} /><path d="M34 44V32a16 16 0 0 1 32 0v12M50 60v10" /></g>),
  heart: (<g><path d="M50 84L18 52c-9-9-9-24 1-31 9-6 21-3 31 9 10-12 22-15 31-9 10 7 10 22 1 31z" /></g>),
  eye: (<g><path d="M8 50c12-18 26-26 42-26s30 8 42 26c-12 18-26 26-42 26S20 68 8 50z" /><circle cx={50} cy={50} r={12} /></g>),
  bolt: (<g><path d="M56 8L22 56h24l-6 36 36-50H52z" /></g>),
  chat: (<g><path d="M14 22h72v44H44L26 82V66H14z" /><path d="M30 40h40M30 52h26" /></g>),
  gear: (<g><circle cx={50} cy={50} r={13} /><path d="M50 12v12M50 76v12M12 50h12M76 50h12M23 23l9 9M68 68l9 9M23 77l9-9M68 32l9-9" /><circle cx={50} cy={50} r={27} /></g>),
  star: (<g><path d="M50 12l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3z" /></g>),
  cart: (<g><path d="M8 18h12l10 46h46l8-32H24" /><circle cx={38} cy={80} r={6} /><circle cx={70} cy={80} r={6} /></g>),
  mail: (<g><rect x={12} y={24} width={76} height={52} rx={6} /><path d="M14 28l36 28 36-28" /></g>),
  calendar: (<g><rect x={14} y={20} width={72} height={66} rx={6} /><path d="M14 38h72M32 12v16M68 12v16M30 54h8M46 54h8M62 54h8M30 70h8M46 70h8" /></g>),
  brain: (<g><path d="M46 18c-10-6-24 0-24 12-10 4-10 18-2 22-6 10 2 22 14 20 4 8 12 8 12 2V18zM54 18c10-6 24 0 24 12 10 4 10 18 2 22 6 10-2 22-14 20-4 8-12 8-12 2V18z" /></g>),
  tabs: (<g><rect x={12} y={30} width={76} height={54} rx={6} /><path d="M12 42h76M22 30V18h22v12M48 30V18h22v12" /></g>),
  moon: (<g><path d="M66 70A32 32 0 0 1 38 16a32 32 0 1 0 28 54z" /></g>),
  no: (<g><circle cx={50} cy={50} r={34} /><path d="M26 26l48 48" /></g>),
  sun: (<g><circle cx={50} cy={50} r={16} /><path d="M50 10v12M50 78v12M10 50h12M78 50h12M22 22l8 8M70 70l8 8M22 78l8-8M70 30l8-8" /></g>),
};

export const Icon: React.FC<{name: string; size: number; color: string; sw?: number; x?: number; y?: number}> = ({name, size, color, sw = 6, x = 0, y = 0}) => (
  <g transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 100})`} fill="none" stroke={color} strokeWidth={sw}
    strokeLinecap="round" strokeLinejoin="round">{ICONS[name] || ICONS.check}</g>
);

/** Pictogramme personne plein (tête + buste arrondi) — pictogramme générique */
export const Person: React.FC<{x: number; y: number; s: number; color: string}> = ({x, y, s, color}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill={color}>
    <circle cx={0} cy={-62} r={34} />
    <path d="M-62 30 C-62 -8 -34 -22 0 -22 C34 -22 62 -8 62 30 Z" />
  </g>
);
