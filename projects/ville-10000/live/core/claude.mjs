// Claude (vision) : modération de la photo + apparence du personnage. Client injectable (tests de contrat : faux serveur).
import Anthropic from '@anthropic-ai/sdk';
import {z} from 'zod';
import {betaZodOutputFormat} from '@anthropic-ai/sdk/helpers/beta/zod';
import {ACCESSOIRES, CHEVEUX, sanitizeLook} from '../../shared/looks.mjs';
import {METIERS} from '../../shared/metiers.mjs';

export const DEFAULT_MODEL = 'claude-opus-5-5';
export const Apparence = z.object({
  photo_ok: z.boolean().describe('false si la photo est sexuelle, violente, haineuse, choquante, montre un document/numéro privé, ou montre de façon évidente un jeune enfant'),
  tenue: z.string().describe('couleur hex #rrggbb du haut, tirée des couleurs dominantes de la photo'),
  accent: z.string().describe('couleur hex #rrggbb secondaire (casquette, écharpe, casque)'),
  cheveux: z.enum(Object.keys(CHEVEUX)),
  accessoires: z.array(z.enum(Object.keys(ACCESSOIRES))).describe('0 à 2 accessoires visibles sur la photo'),
  metier: z.enum(Object.keys(METIERS)).nullable().describe('métier évident (logo de jeu -> gamer, micro -> chanteur), sinon null'),
  compagnon: z.enum(['chat', 'chien', 'aucun']).describe('chat ou chien si la photo montre cet animal'),
});
export const SYSTEM = `Tu es le graffeur d'une ville low-poly diffusée en live TikTok. Pour chaque nouvel abonné, tu regardes sa photo de
profil publique : (1) tu vérifies qu'elle peut être peinte en direct devant tout le monde (photo_ok ; par prudence,
photo_ok=false aussi si la photo montre clairement un jeune enfant), (2) tu choisis les
paramètres de son petit personnage dans le vocabulaire proposé (couleurs, coiffure, accessoires, métier, compagnon).
Tu ne déduis rien sur l'origine, la couleur de peau ou le genre (l'âge sert seulement à écarter les photos de jeunes enfants).`;

export const hasClaudeKey = (env = process.env) => !!(env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN);

export function makeClient(opts = {}) {
  return new Anthropic({maxRetries: 1, timeout: 15000, ...opts});
}

/**
 * @returns {Promise<{look, photoOk, model, refusal?: boolean}>} — lève une erreur si l'API échoue (l'appelant bascule en local).
 */
export async function analyse(client, {png, pseudo, model = DEFAULT_MODEL, timeoutMs = 9000}) {
  const r = await client.beta.messages.parse({
    model,
    max_tokens: 2000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: {effort: 'low', format: betaZodOutputFormat(Apparence)},
    system: SYSTEM,
    messages: [{role: 'user', content: [
      {type: 'image', source: {type: 'base64', media_type: 'image/png', data: png.toString('base64')}},
      {type: 'text', text: `Pseudo : ${pseudo}. Vérifie la photo et choisis les paramètres de son personnage.`},
    ]}],
  }, {timeout: timeoutMs});
  if (r.stop_reason === 'refusal') return {look: null, photoOk: false, model: r.model, refusal: true};
  const out = r.parsed_output;
  if (!out) throw new Error(`sortie invalide (stop_reason=${r.stop_reason})`);
  return {look: sanitizeLook(out), photoOk: out.photo_ok !== false, model: r.model};
}
