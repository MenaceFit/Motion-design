// Apparence d'un habitant venue du live (graffeur) — vocabulaire FERMÉ partagé par Claude (schéma), le rig et les épisodes.
// Une apparence = {tenue, accent, cheveux, accessoires[], metier|null, compagnon}. Stockée dans residents.json (champ `look`).
import {METIERS} from './metiers.mjs';
import {rng, hash} from './city.mjs';

export const CHEVEUX = {noir: '#1b1b1b', brun: '#4a2f1d', chatain: '#7a5230', blond: '#d9b25c', roux: '#b5462f', blanc: '#e8e4dc', colore: '#8f5cff', aucun: null};
export const ACCESSOIRES = {
  lunettes: [
    {g: 'torus', at: 'head', p: [-0.1, 0.03, 0.255], s: [0.065, 0.065, 0.065], c: '#1c1c28'},
    {g: 'torus', at: 'head', p: [0.1, 0.03, 0.255], s: [0.065, 0.065, 0.065], c: '#1c1c28'},
  ],
  lunettes_soleil: [
    {g: 'sphere', at: 'head', p: [-0.095, 0.035, 0.25], s: [0.07, 0.05, 0.025], c: '#101018'},
    {g: 'sphere', at: 'head', p: [0.095, 0.035, 0.25], s: [0.07, 0.05, 0.025], c: '#101018'},
  ],
  casquette: [
    {g: 'half', at: 'head', p: [0, 0.12, 0], s: [0.285, 0.2, 0.285], c: '$accent'},
    {g: 'box', at: 'head', p: [0, 0.13, 0.25], r: [0.15, 0, 0], s: [0.26, 0.025, 0.2], c: '$accent'},
  ],
  bonnet: [
    {g: 'half', at: 'head', p: [0, 0.1, 0], s: [0.3, 0.27, 0.3], c: '$accent'},
    {g: 'sphere', at: 'head', p: [0, 0.38, 0], s: [0.06, 0.06, 0.06], c: '#f2f2f2'},
  ],
  casque_audio: [
    {g: 'arc', at: 'head', p: [0, 0.02, 0], s: [0.29, 0.29, 0.29], c: '#23232f'},
    {g: 'cyl', at: 'head', p: [-0.28, 0, 0], r: [0, 0, Math.PI / 2], s: [0.1, 0.08, 0.1], c: '$accent', e: 0.4},
    {g: 'cyl', at: 'head', p: [0.28, 0, 0], r: [0, 0, Math.PI / 2], s: [0.1, 0.08, 0.1], c: '$accent', e: 0.4},
  ],
  couronne: [
    {g: 'cyl', at: 'head', p: [0, 0.27, 0], s: [0.17, 0.09, 0.17], c: '#f2c230', e: 0.3},
    {g: 'cone', at: 'head', p: [0.11, 0.36, 0], s: [0.04, 0.09, 0.04], c: '#f2c230', e: 0.3},
    {g: 'cone', at: 'head', p: [-0.11, 0.36, 0], s: [0.04, 0.09, 0.04], c: '#f2c230', e: 0.3},
    {g: 'cone', at: 'head', p: [0, 0.37, 0.11], s: [0.04, 0.09, 0.04], c: '#f2c230', e: 0.3},
  ],
  oreilles_chat: [
    {g: 'cone', at: 'head', p: [-0.15, 0.27, 0], r: [0, 0, 0.35], s: [0.07, 0.13, 0.05], c: '$cheveux'},
    {g: 'cone', at: 'head', p: [0.15, 0.27, 0], r: [0, 0, -0.35], s: [0.07, 0.13, 0.05], c: '$cheveux'},
  ],
  echarpe: [{g: 'torus', at: 'body', p: [0, 0.16, 0], r: [Math.PI / 2, 0, 0], s: [0.17, 0.17, 0.3], c: '$accent'}],
};
export const COMPAGNONS = {
  chat: [
    {g: 'sphere', at: 'root', p: [0.36, 0.11, 0.12], s: [0.09, 0.08, 0.13], c: '$pelage'},
    {g: 'sphere', at: 'root', p: [0.36, 0.22, 0.22], s: [0.075, 0.07, 0.07], c: '$pelage'},
    {g: 'cone', at: 'root', p: [0.32, 0.3, 0.22], s: [0.03, 0.06, 0.03], c: '$pelage'},
    {g: 'cone', at: 'root', p: [0.4, 0.3, 0.22], s: [0.03, 0.06, 0.03], c: '$pelage'},
    {g: 'capsule', at: 'root', p: [0.36, 0.2, -0.04], r: [-0.6, 0, 0], s: [0.015, 0.16, 0.015], c: '$pelage'},
  ],
  chien: [
    {g: 'sphere', at: 'root', p: [0.38, 0.13, 0.1], s: [0.1, 0.09, 0.15], c: '$pelage'},
    {g: 'sphere', at: 'root', p: [0.38, 0.25, 0.24], s: [0.08, 0.075, 0.085], c: '$pelage'},
    {g: 'sphere', at: 'root', p: [0.38, 0.23, 0.32], s: [0.035, 0.03, 0.035], c: '#1b1b1b'},
    {g: 'sphere', at: 'root', p: [0.31, 0.26, 0.22], s: [0.025, 0.06, 0.04], c: '#5a3b2a'},
    {g: 'sphere', at: 'root', p: [0.45, 0.26, 0.22], s: [0.025, 0.06, 0.04], c: '#5a3b2a'},
  ],
  aucun: [],
};

const HEX = /^#[0-9a-fA-F]{6}$/;
/** Valide/normalise une apparence (sortie de Claude ou du mode local). Tout ce qui sort du vocabulaire est ignoré. */
export function sanitizeLook(l = {}) {
  return {
    tenue: HEX.test(l.tenue ?? '') ? l.tenue : '#ff8a5c',
    accent: HEX.test(l.accent ?? '') ? l.accent : '#3a7be0',
    cheveux: l.cheveux in CHEVEUX ? l.cheveux : 'brun',
    accessoires: [...new Set((l.accessoires ?? []).filter((a) => a in ACCESSOIRES))].slice(0, 2),
    metier: l.metier && l.metier in METIERS ? l.metier : null,
    compagnon: l.compagnon in COMPAGNONS ? l.compagnon : 'aucun',
  };
}

/** Pièces (format metiers.mjs) d'une apparence, couleurs symboliques résolues. */
export function lookParts(look) {
  const L = sanitizeLook(look);
  const subst = {$accent: L.accent, $cheveux: CHEVEUX[L.cheveux] ?? '#4a2f1d', $pelage: L.compagnon === 'chat' ? '#e0a050' : '#c8a27a'};
  const res = (parts) => parts.map((p) => ({...p, c: subst[p.c] ?? p.c}));
  return [...L.accessoires.flatMap((a) => res(ACCESSOIRES[a])), ...res(COMPAGNONS[L.compagnon])];
}

/** Apparence locale (sans IA) : couleurs dominantes de la photo + hash du pseudo. Déterministe. */
export function localLook(pseudo, dominant = []) {
  const r = rng(hash(...[...String(pseudo)].map((c) => c.charCodeAt(0)), 404));
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const acc = Object.keys(ACCESSOIRES);
  return sanitizeLook({
    tenue: dominant[0] ?? pick(['#e0493a', '#3a7be0', '#3fae5a', '#f2c230', '#8e5cd6', '#f07fb2', '#2ec4b6']),
    accent: dominant[1] ?? pick(['#1f2b4d', '#f2f2f2', '#2a2a33', '#f08a2c']),
    cheveux: pick(['noir', 'brun', 'chatain', 'blond', 'roux']),
    accessoires: r() < 0.55 ? [pick(acc)] : [],
    compagnon: r() < 0.15 ? pick(['chat', 'chien']) : 'aucun',
  });
}
