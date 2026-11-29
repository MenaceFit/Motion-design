// Normalisation des événements TikTok LIVE -> spectateurs. Fonctions pures, testées (tests/entrants.test.mjs).
// Formats couverts : protocole v3 (actuel : id, displayId, avatarThumb.urlList) et v1 (userId, uniqueId, profilePicture.urls).

const firstUrl = (...lists) => {
  for (const l of lists) for (const u of l ?? []) if (typeof u === 'string' && /^https?:\/\//.test(u)) return u;
  return null;
};

/** Utilisateur TikTok (v1 ou v3) -> {tiktokId, uniqueId, nickname, avatarUrl}. Retourne null si inexploitable. */
export function userFromTikTok(u) {
  if (!u || typeof u !== 'object') return null;
  const tiktokId = String(u.userId ?? u.id ?? '').trim();
  const uniqueId = String(u.uniqueId ?? u.displayId ?? '').trim();
  const nickname = String(u.nickname ?? '').trim();
  if (!tiktokId && !uniqueId && !nickname) return null;
  return {
    tiktokId: tiktokId && tiktokId !== '0' ? tiktokId : uniqueId || null,
    uniqueId,
    nickname,
    // la miniature moyenne suffit (le portrait fait 512 px) ; grande en secours
    avatarUrl: firstUrl(u.avatarMedium?.urlList, u.profilePicture?.urls, u.avatarLarge?.urlList, u.avatarThumb?.urlList),
  };
}

/**
 * Cadeau : TikTok envoie une série (« combo ») en plusieurs messages. On ne compte qu'à la fin de la série.
 * v3 : gift.type === 1 (cadeau enchaînable) + repeatEnd ; v1 : giftDetails.giftType === 1.
 */
export function giftCompleted(d) {
  const streakable = d?.gift?.type === 1 || d?.giftDetails?.giftType === 1 || d?.gift?.combo === true;
  if (!streakable) return {done: true, count: Math.max(1, Number(d?.repeatCount) || 1)};
  const ended = Number(d?.repeatEnd) === 1 || d?.repeatEnd === true;
  return {done: ended, count: Math.max(1, Number(d?.repeatCount) || 1)};
}

/**
 * Commentaire qui donne une place dans la file : « moi », « me », « !moi », « moiii », « mee », « Moi ! », suivi
 * éventuellement d'un métier ou d'une couleur (« moi DJ violet »). Le mot doit OUVRIR le message et être entier :
 * « merci », « meme », « trop bien !moi » ne comptent pas. Tolère majuscules, espaces, « ！ » pleine chasse.
 */
export function parseChatCommand(text) {
  const t = String(text ?? '').normalize('NFKC').trim();
  // « moi », « moi stp », « Moi, s'il te plaît », « mi », « me », « moaaa », « mwa », « trop bien moi »… : le mot
  // n'importe où dans le message (mot entier : « moins », « mime », « ami » ne comptent pas)
  const m = t.match(/(?:^|[^\p{L}\p{N}])!?(?:m+o+i+|m+o+a+|m+w+a+|m+i+|m+e+)(?![\p{L}\p{N}])[\s!.?,]*(.*)$/iu);
  if (!m) return null;
  const texte = m[1].replace(/\b(s'?il\s+(te|vous)\s+pla[iî]t|stp|svp|please|pls|plz)\b/giu, '').replace(/^[\s!.?,]+|[\s!.?,]+$/g, '').trim();
  return {cmd: 'moi', texte: texte.slice(0, 80)};
}
