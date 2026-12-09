// L'artiste : prépare tout ce qu'il faut pour peindre un spectateur (portrait graffiti + apparence du personnage).
// Ne lève JAMAIS : en cas de problème, on peint un monogramme et un personnage aux couleurs locales.
import sharp from 'sharp';
import {fetchImage, versionsHD, makePortrait, lookColors} from './portrait.mjs';
import {PortraitPool} from './portrait-pool.mjs';

let pool = null; // créé à la première utilisation ; prepare(…, {inline: true}) calcule sur le fil courant (tests)
import {analyse} from './claude.mjs';
import {localLook, sanitizeLook} from '../../shared/looks.mjs';

/**
 * @param {{pseudo, avatarUrl?, avatarBuffer?}} who
 * @param {{claude?: object|null, model?: string, fetchTimeoutMs?: number, claudeTimeoutMs?: number, log?: Function}} opts
 * @returns {Promise<{png: Buffer|null, peinture: Buffer|null, secours: string|null, look: object, photoOk: boolean, source: string, ms: number, erreurs: string[]}>}
 */
export async function prepare(who, {claude = null, model, fetchTimeoutMs = 5000, claudeTimeoutMs = 9000, inline = false} = {}) {
  const t0 = Date.now();
  const erreurs = [];
  let buf = who.avatarBuffer ?? null, fetchRaison = null;
  if (!buf) {
    // d'abord la photo en grand format (720 px) si TikTok n'a envoyé que la miniature, sinon l'adresse d'origine
    for (const hd of versionsHD(who.avatarUrl).slice(0, 1)) {          // une seule tentative : 720 px suffit (toile de 640)
      const r = await fetchImage(hd, {timeoutMs: Math.min(1800, fetchTimeoutMs)});
      const m = r.buf && await sharp(r.buf, {limitInputPixels: 40_000_000}).metadata().catch(() => null);
      if (m && (m.width ?? 0) >= 300) {buf = r.buf; break;}
    }
    if (!buf) {
      const r = await fetchImage(who.avatarUrl, {timeoutMs: fetchTimeoutMs});
      buf = r.buf; fetchRaison = r.raison;
      if (r.raison) erreurs.push(r.raison);
    }
  }
  const portrait = inline ? await makePortrait(buf) : await (pool ??= new PortraitPool()).run(buf);
  if (!buf && fetchRaison) portrait.secours = fetchRaison;   // la vraie cause (404, trop lente…) pour la régie
  const colors = lookColors(portrait.palette);
  let look = localLook(who.pseudo, colors);
  let source = 'local', photoOk = true, secours = portrait.secours;
  if (claude && portrait.png) {
    try {
      // Claude voit la photo d'origine réduite (plus fidèle que le pochoir) ; repli sur le pochoir si besoin
      const orig = await sharp(buf, {limitInputPixels: 40_000_000}).resize(256, 256, {fit: 'cover', position: 'attention'}).flatten({background: '#ffffff'}).png().toBuffer()
        .catch(() => sharp(portrait.png).resize(256, 256).png().toBuffer());
      const a = await analyse(claude, {png: orig, pseudo: who.pseudo, model, timeoutMs: claudeTimeoutMs});
      source = 'claude';
      if (!a.photoOk) {photoOk = false; secours = a.refusal ? 'photo refusée (modèle)' : 'photo refusée par la modération';}
      if (a.look) look = sanitizeLook({...a.look});
    } catch (e) {
      erreurs.push(`Claude indisponible : ${e?.status ?? ''} ${e?.message ?? e}`.trim());
    }
  }
  // version « tableau » : la photo ENTIÈRE, carrée, couleurs ravivées et lissées (le peintre la repeint coup de
  // pinceau par coup de pinceau dans la scène). En mémoire seulement, comme le portrait.
  let peinture = null;
  if (photoOk && portrait.png && buf) {
    // 640 px : le dernier passage du pinceau révèle la photo, nette sur la grande toile (référence ref11). Petite photo
    // (miniature de 100 px, faute de mieux) : pas d'accentuation (elle ferait ressortir les pixels agrandis) mais un
    // lissage plus fort, qui donne un rendu « peinture à l'huile » au lieu d'une photo floue et pixelisée.
    const m = await sharp(buf, {limitInputPixels: 40_000_000, animated: false}).metadata().catch(() => ({}));
    const petite = Math.min(m.width ?? 0, m.height ?? 0) < 300;
    const img = sharp(buf, {limitInputPixels: 40_000_000, animated: false}).rotate().resize(640, 640, {fit: 'cover', position: 'attention', kernel: petite ? 'mitchell' : 'lanczos3'})
      .flatten({background: '#f3ead6'}).modulate({saturation: 1.2, brightness: 1.03});
    peinture = await (petite ? img.median(7) : img.median(3).sharpen({sigma: 0.7})).jpeg({quality: 88}).toBuffer().catch(() => null);
  }
  return {png: photoOk ? portrait.png : null, peinture, secours, look, photoOk, source, ms: Date.now() - t0, erreurs};
}
