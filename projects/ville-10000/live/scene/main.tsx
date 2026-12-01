import React from 'react';
import {createRoot} from 'react-dom/client';
import '@fontsource/archivo-black/400.css';
import {LiveApp} from './LiveApp';
import {LondresApp} from './londres/LondresApp';
import {TourApp} from './tour/TourApp';

// décor : Londres (défaut, illustration 2D animée) ou ?decor=ville (la Grande Place en 3D)
// jeu : donné par le serveur (window.__SCENE, lancé avec --scene tour) ou par l'adresse (?decor=ville|tour)
const D0 = new URLSearchParams(location.search).get('decor') ?? (window as unknown as {__SCENE?: string}).__SCENE;
const DECOR = D0 === 'ville' ? 'ville' : D0 === 'tour' ? 'tour' : 'londres';

// La scène fait toujours 1080×1920 (format live vertical 9:16). Dans une fenêtre d'une autre taille, elle est réduite
// et CENTRÉE, avec des bandes noires autour : le cadre 9:16 est toujours entier et facile à capturer.
//   ?fenetre  fenêtre de capture (ouverte par le lanceur) : se règle seule au plus grand 9:16 qui tient à l'écran
//   F : plein écran   R : recadrer la fenêtre en 9:16   (le curseur disparaît après 2 s d'immobilité)
const W = 1080, H = 1920;
const q = new URLSearchParams(location.search);
const root = document.getElementById('root')!;
const hint = document.getElementById('hint');
let stage = {x: 0, y: 0, k: 1};
const fit = () => {
  let k = Math.min(innerWidth / W, innerHeight / H);
  // presque 1:1 (source « Lien » de 1080 × 1904, barre de quelques pixels…) : on garde 1 pixel = 1 pixel, quelques pixels
  // du bord sont rognés, au lieu de rééchantillonner TOUTE l'image à 99 % (ce qui la rend floue, textes compris)
  if (k > 0.94 && k < 1.06) k = 1;
  stage = {k, x: Math.round((innerWidth - W * k) / 2), y: Math.round((innerHeight - H * k) / 2)};
  root.style.transform = `translate(${stage.x}px, ${stage.y}px) scale(${k})`;
  // l'astuce ne s'affiche que s'il y a des bandes noires (donc hors du cadre capturé)
  // source en paysage (ex. « Lien » de TikTok LIVE Studio sans résolution personnalisée) : mode d'emploi dans les bandes
  const paysage = innerWidth > innerHeight * 1.1 && !q.has('fenetre');
  for (const id of ['studio-g', 'studio-d']) {
    const el = document.getElementById(id); if (!el) continue;
    el.style.display = paysage && stage.x > 160 ? 'block' : 'none';
    el.style.width = `${stage.x - 2 * Math.round(stage.x * 0.06)}px`;
    el.style[id === 'studio-g' ? 'left' : 'right'] = `${Math.round(stage.x * 0.06)}px`;
  }
  for (const t of document.querySelectorAll('.studio .taille')) t.textContent = `${innerWidth} × ${innerHeight}`;
  if (hint) hint.style.display = !paysage && stage.x > 150 ? 'block' : 'none';
};
addEventListener('resize', fit); fit();
(window as unknown as {__stage: () => typeof stage}).__stage = () => stage;

/** Fenêtre de capture : redimensionne la fenêtre au plus grand 9:16 qui tient à l'écran (sans effet dans un onglet). */
const deco = {w: outerWidth - innerWidth, h: outerHeight - innerHeight}; // barre de titre et bords, mesurés au chargement
function snap() {
  const h = Math.floor(Math.min(screen.availHeight - deco.h - 8, H));
  const w = Math.round((h * 9) / 16);
  try {
    resizeTo(w + deco.w, h + deco.h);
    moveTo(Math.max(0, Math.round((screen.availWidth - w - deco.w) / 2)), 0);
  } catch {/* navigateur qui refuse : la scène reste centrée avec des bandes */}
  // correction : garantir le 9:16 même si le système n'a pas accordé toute la hauteur demandée
  setTimeout(() => {
    const want = Math.round((innerHeight * 9) / 16);
    if (Math.abs(want - innerWidth) > 1) try {resizeBy(want - innerWidth, 0);} catch {}
  }, 600);
}
if (q.has('fenetre')) setTimeout(snap, 150);

addEventListener('keydown', (e) => {
  if (e.key === 'f' || e.key === 'F') {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  if (e.key === 'r' || e.key === 'R') snap();
});

// curseur masqué quand la souris ne bouge pas (capture d'écran propre)
let idle = 0;
const wake = () => {document.body.style.cursor = 'default'; clearTimeout(idle); idle = window.setTimeout(() => {document.body.style.cursor = 'none';}, 2000);};
addEventListener('mousemove', wake); wake();

Promise.all([
  document.fonts.load('100px "Archivo Black"', 'AÉ0'),
  document.fonts.load('100px "Noto Color Emoji"', '🎨').catch(() => null),
]).finally(() => createRoot(root).render(DECOR === 'ville' ? <LiveApp /> : DECOR === 'tour' ? <TourApp /> : <LondresApp />));
