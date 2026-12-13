// comments-ingest — nettoyage des pseudos, modération, détection métier/couleur, attribution des numéros.
// Fonctions PURES (testables) ; le CLI est scripts/ingest.mjs.
import {METIERS, COULEURS} from './metiers.mjs';

export const GOAL = 10000;
export const MAX_LEN = 16;

// ------------------------------------------------------------------ normalisations
const stripAccents = (s) => s.normalize('NFD').replace(/\p{M}+/gu, '');
const LEET = {0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '€': 'e'};
/** Forme repliée pour la modération : minuscules, sans accents, leet décodé, lettres répétées réduites. */
export const fold = (s) => stripAccents(String(s).toLowerCase())
  .replace(/[0134578@$!€]/g, (c) => LEET[c] ?? c)
  .replace(/[^a-z]+/g, ' ')
  .replace(/([a-z])\1+/g, '$1')
  .trim();
/** Clé de doublon : « Lucas_92 », « lucas.92 », « LUCAS 92 » => même habitant. */
export const dedupKey = (s) => stripAccents(String(s).toLowerCase()).replace(/[^a-z0-9]+/g, '');

// ------------------------------------------------------------------ modération
// Mots courts : comparés au MOT entier (évite « député » ⊃ « pute »). Longs : sous-chaîne.
// Les entrées sont repliées avec fold() (doubles lettres réduites) avant comparaison.
const BAD_WORDS = ['pute', 'pd', 'fdp', 'ntm', 'tg', 'nique', 'bite', 'cul', 'zob', 'chier', 'merde', 'con', 'conne', 'sex', 'porn',
  'nazi', 'kys', 'fuck', 'shit', 'dick', 'cunt', 'whore', 'slut', 'cock', 'retard', 'viol'];
const BAD_SUBSTR = ['connard', 'connasse', 'salope', 'salaud', 'encule', 'batard', 'putain', 'tapette', 'pedale', 'niquer', 'tamere', 'tonpere',
  'couille', 'nichon', 'branleur', 'branlette', 'pouffiasse', 'enfoire', 'abruti', 'debile', 'mongol', 'trisomique', 'hitler', 'nazi',
  'negre', 'negro', 'bougnoul', 'youpin', 'raton', 'bicot', 'chinetoque', 'sidaique', 'suicide', 'pedophile', 'pedo', 'porno', 'sexe',
  'fuck', 'bitch', 'nigger', 'nigga', 'faggot', 'pussy', 'asshole', 'motherf', 'rape', 'killyourself', 'terrorist', 'jihad'];
const BW = new Set(BAD_WORDS.map(fold));
const BS = BAD_SUBSTR.map((w) => fold(w).replace(/ /g, ''));

/** Retourne la raison du rejet, ou null si acceptable. */
export function moderate(text) {
  const f = fold(text);
  const tokens = f.split(' ').filter(Boolean);
  for (const t of tokens) if (BW.has(t)) return `mot interdit « ${t} »`;
  const glued = f.replace(/ /g, '');
  if (BW.has(glued)) return `mot interdit « ${glued} »`; // « p.u.t.e », « f d p »
  for (const w of BS) if (w.length >= 4 && glued.includes(w)) return `contenu insultant « ${w} »`;
  return null;
}

// ------------------------------------------------------------------ pseudo
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('fr', {granularity: 'grapheme'}) : null;
const graphemes = (s) => (seg ? [...seg.segment(s)].map((x) => x.segment) : [...s]);

/** Nettoie un pseudo pour l'étiquette. Retourne {display, reason}. display=null si rejeté. */
export function cleanPseudo(raw) {
  if (typeof raw !== 'string') return {display: null, reason: 'pseudo manquant'};
  let s = raw.normalize('NFKC')
    .replace(/[​-‏‪-‮⁠-⁯﻿]/g, '') // largeur nulle, bidi
    .replace(/\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Emoji_Component}(?<![0-9#*])/gu, '') // emojis
    .replace(/[️⃣]/g, '')
    .replace(/^@+/, '')
    .replace(/[^\p{L}\p{M}\p{N}_.\- ]+/gu, '')    // lettres, chiffres, _ . - et espaces seulement
    .replace(/\s+/g, ' ')
    .replace(/^[\s._-]+|[\s._-]+$/g, '');
  if (/https?|www|\.(com|fr|net|io|gg|tv)\b/i.test(s)) return {display: null, reason: 'lien / publicité'};
  const g = graphemes(s);
  if (g.length < 2 || !/[\p{L}\p{N}]/u.test(s)) return {display: null, reason: 'pseudo vide ou trop court après nettoyage'};
  if (g.length > MAX_LEN) s = g.slice(0, MAX_LEN - 1).join('').replace(/[\s._-]+$/, '') + '…';
  return {display: s, reason: null};
}

// ------------------------------------------------------------------ métier / couleur
const METIER_INDEX = Object.entries(METIERS).flatMap(([id, m]) => m.syn.map((w) => [fold(w).replace(/ /g, ''), id]));
const COLOR_INDEX = Object.entries(COULEURS).map(([w, hex]) => [fold(w), hex, w]).sort((a, b) => b[0].length - a[0].length);

export function detect(texte, pseudo) {
  // on retire le pseudo du texte pour ne pas détecter « dj » dans « dj_max » s'il est le pseudo
  let t = ` ${fold(String(texte ?? '').replace(pseudo ?? '', ' '))} `;
  let couleur = null, couleurNom = null, metier = null;
  for (const [w, hex, nom] of COLOR_INDEX) {
    if (t.includes(` ${w} `)) {couleur = hex; couleurNom = nom; t = t.replace(` ${w} `, ' '); break;}
  }
  for (const tok of t.split(' ').filter(Boolean)) {
    const hit = METIER_INDEX.find(([w]) => w === tok);
    if (hit) {metier = hit[1]; break;}
  }
  return {metier, couleur, couleurNom};
}

/**
 * Ajoute les nouveaux commentaires au registre (append-only, numéros stables).
 * @returns {registry, added[], rejected[]}
 */
export function ingest(comments, registry, {episode = null} = {}) {
  const reg = registry?.residents ? structuredClone(registry) : {goal: GOAL, residents: []};
  const known = new Set(reg.residents.map((r) => r.key));
  const added = [], rejected = [];
  const sorted = [...(comments ?? [])].map((c, i) => ({...c, _i: i}))
    .sort((a, b) => String(a.date ?? '').localeCompare(String(b.date ?? '')) || a._i - b._i);
  for (const c of sorted) {
    const rawPseudo = c.pseudo ?? String(c.texte ?? '').trim().split(/\s+/)[0];
    const {display, reason} = cleanPseudo(rawPseudo);
    if (!display) {rejected.push({...c, reason}); continue;}
    const bad = moderate(display) ?? moderate(c.texte ?? '');
    if (bad) {rejected.push({...c, reason: bad}); continue;}
    const key = dedupKey(display.replace('…', ''));
    if (known.has(key)) {rejected.push({...c, reason: 'doublon (déjà habitant)'}); continue;}
    if (reg.residents.length >= GOAL) {rejected.push({...c, reason: 'ville complète (10 000)'}); continue;}
    known.add(key);
    const {metier, couleur, couleurNom} = detect(c.texte, rawPseudo);
    const r = {n: reg.residents.length + 1, pseudo: display, key, metier, couleur, couleurNom, date: c.date ?? null, episode};
    reg.residents.push(r);
    added.push(r);
  }
  for (const r of rejected) delete r._i;
  return {registry: reg, added, rejected};
}
