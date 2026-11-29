// Source TikTok LIVE — bibliothèque NON OFFICIELLE tiktok-live-connector (flux « Webcast » du live).
// Testée sur le vrai chemin de décodage protobuf de la bibliothèque (tests/tiktok-contract.test.mjs).
// La régie (/control) reste le mode secours si TikTok change son protocole.
import {TikTokLiveConnection, WebcastEvent, ControlEvent, deserializeWebSocketMessage} from 'tiktok-live-connector';
import {userFromTikTok, giftCompleted, parseChatCommand} from '../core/entrants.mjs';

/** Branche les événements d'une connexion (réelle ou de test) vers les gestionnaires h. */
export function attachHandlers(conn, h) {
  conn.on(WebcastEvent.FOLLOW, (d) => {const u = userFromTikTok(d?.user); if (u) h.follow(u);});
  conn.on(WebcastEvent.CHAT, (d) => {
    const u = userFromTikTok(d?.user); const cmd = parseChatCommand(d?.comment ?? d?.content);
    if (u && cmd) h.chatCommand(u, cmd);
  });
  conn.on(WebcastEvent.LIKE, (d) => h.like(Math.max(1, Number(d?.likeCount ?? d?.count) || 1)));
  conn.on(WebcastEvent.GIFT, (d) => {
    const g = giftCompleted(d);
    if (g.done) h.gift(userFromTikTok(d?.user)?.nickname ?? '', g.count);
  });
  conn.on(WebcastEvent.STREAM_END, () => h.status(false, 'Le live est terminé (TikTok).'));
  conn.on('error', (e) => h.error?.(`TikTok : ${e?.info ?? ''} ${e?.exception?.message ?? e?.exception ?? ''}`.trim()));
  return conn;
}

/**
 * Connexion avec reconnexion automatique (5 s, 10 s, 20 s… plafonné à 60 s). Dépendances injectables pour les tests.
 */
export function connectTikTok(user, h, {signApiKey, Connection = TikTokLiveConnection, schedule = setTimeout, minDelay = 5000, maxDelay = 60000} = {}) {
  let delay = minDelay, timer = null, waiting = false, stopped = false, attempts = 0;
  const conn = new Connection(user, {processInitialData: false, enableExtendedGiftInfo: false, ...(signApiKey ? {signApiKey} : {})});
  attachHandlers(conn, h);
  const retry = (why) => {
    if (stopped || waiting) return;           // un seul essai planifié à la fois
    waiting = true;
    h.status(false, `${why} — nouvel essai dans ${Math.round(delay / 1000)} s`);
    timer = schedule(() => {waiting = false; timer = null; if (!stopped) start();}, delay);
    delay = Math.min(delay * 2, maxDelay);
  };
  const start = () => {
    attempts++;
    return Promise.resolve().then(() => conn.connect())
      .then((st) => {delay = minDelay; h.status(true, `✓ connecté au live de @${user}${st?.roomId ? ` (room ${st.roomId})` : ''}`);})
      .catch((e) => retry(`✗ connexion au live de @${user} impossible : ${e?.message ?? e} (es-tu bien en live ?)`));
  };
  conn.on(ControlEvent.DISCONNECTED, () => retry('Déconnecté de TikTok'));
  start();
  return {conn, stop() {stopped = true; if (timer) clearTimeout(timer); try {conn.disconnect?.();} catch {}}, get attempts() {return attempts;}};
}

/** Source de REJEU (tests uniquement) : trames binaires TikTok -> vrai décodeur de la bibliothèque -> gestionnaires. */
export function replaySource(h) {
  const conn = new TikTokLiveConnection('rejeu_test', {processInitialData: false, fetchRoomInfoOnConnect: false});
  attachHandlers(conn, h);
  return {
    async feed(binary) {
      const decoded = await deserializeWebSocketMessage(binary);
      if (decoded.protoMessageFetchResult) await conn.processProtoMessageFetchResult(decoded.protoMessageFetchResult);
      return decoded.protoMessageFetchResult?.messages?.length ?? 0;
    },
  };
}
