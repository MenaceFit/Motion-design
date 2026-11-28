// Le graffeur : photo de profil -> apparence de personnage (vocabulaire fermé de shared/looks.mjs).
// Claude (vision + sortie structurée) si une clé API est disponible, sinon mode local (couleurs dominantes + hash).
// La photo n'est jamais écrite sur disque ni renvoyée à la scène : seule l'apparence sort d'ici.
import sharp from 'sharp';
import Anthropic from '@anthropic-ai/sdk';
import {z} from 'zod';
import {betaZodOutputFormat} from '@anthropic-ai/sdk/helpers/beta/zod';
import {ACCESSOIRES, CHEVEUX, localLook, sanitizeLook} from '../shared/looks.mjs';
import {METIERS} from '../shared/metiers.mjs';

const hasKey = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
const MODEL = process.env.GRAFFEUR_MODEL || 'claude-opus-5-5';
let client = null;

const Apparence = z.object({
  tenue: z.string().describe('couleur hex #rrggbb du haut, tirée des couleurs dominantes de la photo'),
  accent: z.string().describe('couleur hex #rrggbb secondaire (casquette, écharpe, casque)'),
  cheveux: z.enum(Object.keys(CHEVEUX)),
  accessoires: z.array(z.enum(Object.keys(ACCESSOIRES))).describe('0 à 2 accessoires'),
  metier: z.enum(Object.keys(METIERS)).nullable().describe("métier évident d'après la photo (logo de jeu -> gamer, micro -> chanteur), sinon null"),
  compagnon: z.enum(['chat', 'chien', 'aucun']).describe('chat ou chien si la photo montre cet animal'),
  photo_ok: z.boolean().describe('false si la photo est choquante, sexuelle, violente ou haineuse'),
});

const SYSTEM = `Tu es le graffeur d'une petite ville low-poly diffusée en live. Tu traduis une photo de profil en un personnage
stylisé en choisissant uniquement dans le vocabulaire proposé : couleurs de tenue, coiffure, accessoires, métier, compagnon.
Une photo de chat donne un compagnon chat, un logo de jeu vidéo donne le métier gamer, une photo de concert donne musicien ou
chanteur, une photo par défaut (silhouette grise) donne des couleurs vives au hasard.
Tu ne cherches jamais à reproduire un visage et tu ne déduis rien sur l'origine, la couleur de peau, l'âge ou le genre.`;

/** Télécharge et réduit la photo (256 px PNG en mémoire) + 2 couleurs dominantes. */
export async function fetchAvatar(url, timeoutMs = 5000) {
  if (!url) return null;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {signal: ctl.signal});
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return await prepareImage(buf);
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

export async function prepareImage(buf) {
  const png = await sharp(buf).resize(256, 256, {fit: 'cover'}).png().toBuffer();
  // couleurs dominantes : réduction 8×8, la plus saturée, puis la plus différente d'elle parmi les saturées
  const {data} = await sharp(png).resize(8, 8).removeAlpha().raw().toBuffer({resolveWithObject: true});
  const px = [];
  for (let i = 0; i < data.length; i += 3) px.push([data[i], data[i + 1], data[i + 2]]);
  const sat = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b);
  const hex = ([r, g, b]) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  const sorted = px.sort((a, b) => sat(b) - sat(a));
  const first = sorted[0];
  const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const second = sorted.slice(0, 24).sort((a, b) => dist(b, first) - dist(a, first))[0];
  const dominant = [first, second].map(hex);
  return {png, dominant};
}

async function askClaude(png, pseudo) {
  client ??= new Anthropic();
  const r = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 2000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',                       // si le modèle refuse, l'API rejoue la requête sur un modèle de repli
    output_config: {effort: 'low', format: betaZodOutputFormat(Apparence)},
    system: SYSTEM,
    messages: [{role: 'user', content: [
      {type: 'image', source: {type: 'base64', media_type: 'image/png', data: png.toString('base64')}},
      {type: 'text', text: `Pseudo : ${pseudo}. Choisis les paramètres de son personnage.`},
    ]}],
  });
  if (r.stop_reason === 'refusal' || !r.parsed_output) return null;
  return r.parsed_output;
}

/**
 * @returns {{look: object, source: 'claude'|'local', photoOk: boolean, ms: number, error?: string}}
 */
export async function peindre({pseudo, avatarUrl, avatarBuffer}) {
  const t0 = Date.now();
  const img = avatarBuffer ? await prepareImage(avatarBuffer).catch(() => null) : await fetchAvatar(avatarUrl);
  const fallback = (error) => ({look: localLook(pseudo, img?.dominant ?? []), source: 'local', photoOk: true, ms: Date.now() - t0, error});
  if (!img) return fallback(avatarUrl || avatarBuffer ? 'photo illisible' : undefined);
  if (!hasKey() || process.env.GRAFFEUR === 'local') return fallback();
  try {
    const out = await askClaude(img.png, pseudo);
    if (!out) return fallback('réponse Claude invalide ou refusée');
    if (!out.photo_ok) return {look: localLook(pseudo), source: 'claude', photoOk: false, ms: Date.now() - t0};
    return {look: sanitizeLook(out), source: 'claude', photoOk: true, ms: Date.now() - t0};
  } catch (e) {
    return fallback(`Claude indisponible : ${e?.status ?? ''} ${e?.message ?? e}`.trim());
  }
}

export const graffeurMode = () => (hasKey() && process.env.GRAFFEUR !== 'local' ? `Claude (${MODEL})` : 'local (sans clé API)');
