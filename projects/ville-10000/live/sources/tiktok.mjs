// Source TikTok LIVE — bibliothèque NON OFFICIELLE tiktok-live-connector (flux « Webcast » du live).
// Testée sur le vrai chemin de décodage protobuf de la bibliothèque (tests/tiktok-contract.test.mjs).
// La régie (/control) reste le mode secours si TikTok change son protocole.
import {TikTokLiveConnection, WebcastEvent, ControlEvent, deserializeWebSocketMessage} from 'tiktok-live-connector';
import {userFromTikTok, giftCompleted, parseChatCommand} from '../core/entrants.mjs';

/** Branche les événements d'une connexion (réelle ou de test) vers les gestionnaires h. */
export function attachHandlers(conn, h) {
  conn.on(ControlEvent.DECODED_DATA, () => h.activity?.());   // n'importe quel message = la connexion est vivante
  conn.on(WebcastEvent.FOLLOW, (d) => {const u = userFromTikTok(d?.user); if (u) h.follow(u);});
  conn.on(WebcastEvent.CHAT, (d) => {
    const u = userFromTikTok(d?.user); const cmd = parseChatCommand(d?.comment ?? d?.content);
    if (u && cmd) h.chatCommand(u, cmd);
    if (u) h.comment?.(u, String(d?.comment ?? d?.content ?? ''));
  });
  conn.on(WebcastEvent.SHARE, (d) => {const u = userFromTikTok(d?.user); h.share?.(u ?? {});});
  conn.on(WebcastEvent.LIKE, (d) => h.like(Math.max(1, Number(d?.likeCount ?? d?.count) || 1)));
  conn.on(WebcastEvent.GIFT, (d) => {
    const g = giftCompleted(d);
    if (g.done) h.gift(userFromTikTok(d?.user)?.nickname ?? '', g.count);
  });
  // nombre de spectateurs en direct (v3 : total ; v1 : viewerCount)
  conn.on(WebcastEvent.ROOM_USER, (d) => {const n = Number(d?.total ?? d?.viewerCount); if (Number.isFinite(n)) h.viewers?.(n);});
  conn.on(WebcastEvent.STREAM_END, () => h.status(false, 'Le live est terminé (TikTok).'));
  conn.on('error', (e) => h.error?.(`TikTok : ${e?.info ?? ''} ${e?.exception?.message ?? e?.exception ?? ''}`.trim()));
  return conn;
}

/**
 * Connexion avec reconnexion automatique (5 s, 10 s, 20 s… plafonné à 60 s) et CHIEN DE GARDE : une connexion
 * « ouverte » qui ne reçoit plus rien pendant silenceMs (TikTok l'a figée sans la fermer) est relancée ; si le silence
 * continue après relance (live vraiment calme), le seuil double jusqu'à ×5 pour ne pas boucler.
 * Dépendances injectables pour les tests (Connection, schedule, now, watch).
 */
export function connectTikTok(user, h, {signApiKey, Connection = TikTokLiveConnection, schedule = setTimeout, minDelay = 5000, maxDelay = 60000,
  silenceMs = 180000, now = Date.now, watch = (fn, ms) => {const t = setInterval(fn, ms); t.unref?.(); return t;}, unwatch = clearInterval, watchEvery = 15000} = {}) {
  let delay = minDelay, timer = null, waiting = false, stopped = false, attempts = 0, connected = false;
  let lastActivity = now(), silenceLimit = silenceMs, silenceRestarts = 0;
  const conn = new Connection(user, {processInitialData: false, enableExtendedGiftInfo: false, ...(signApiKey ? {signApiKey} : {})});
  const hh = {...h, activity: () => {lastActivity = now(); if (silenceLimit !== silenceMs && connected) silenceLimit = silenceMs; h.activity?.();}};
  attachHandlers(conn, hh);
  const retry = (why) => {
    connected = false;
    if (stopped || waiting) return;           // un seul essai planifié à la fois
    waiting = true;
    h.status(false, `${why} — nouvel essai dans ${Math.round(delay / 1000)} s`);
    timer = schedule(() => {waiting = false; timer = null; if (!stopped) start();}, delay);
    delay = Math.min(delay * 2, maxDelay);
  };
  const start = () => {
    attempts++;
    return Promise.resolve().then(() => conn.connect())
      .then((st) => {
        delay = minDelay; connected = true; lastActivity = now();
        h.status(true, `✓ connecté au live de @${user}${st?.roomId ? ` (room ${st.roomId})` : ''}`);
      })
      .catch((e) => retry(`✗ connexion au live de @${user} impossible : ${e?.message ?? e} (es-tu bien en live ?)`));
  };
  const dog = watch(() => {
    if (stopped || !connected || waiting) return;
    const quiet = now() - lastActivity;
    if (quiet < silenceLimit) return;
    silenceRestarts++;
    silenceLimit = Math.min(silenceLimit * 2, silenceMs * 5);
    const min = Math.round(quiet / 60000);
    try {conn.disconnect?.();} catch {}
    retry(`⚠ aucun message de TikTok depuis ${min} min (connexion figée ?) : reconnexion`);
  }, watchEvery);
  conn.on(ControlEvent.DISCONNECTED, () => retry('Déconnecté de TikTok'));
  start();
  return {
    conn,
    stop() {stopped = true; connected = false; if (timer) clearTimeout(timer); unwatch(dog); try {conn.disconnect?.();} catch {}},
    get attempts() {return attempts;}, get connected() {return connected;}, get silenceRestarts() {return silenceRestarts;},
  };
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

/** Vérifie (sans se connecter au live) si un compte est en live. Pour le diagnostic. Ne lève jamais. */
export async function isLive(user, {signApiKey, timeoutMs = 15000, Connection = TikTokLiveConnection} = {}) {
  try {
    const conn = new Connection(user, {...(signApiKey ? {signApiKey} : {})});
    const r = await Promise.race([conn.fetchIsLive(), new Promise((_, j) => setTimeout(() => j(new Error(`pas de réponse en ${timeoutMs / 1000} s`)), timeoutMs).unref?.())]);
    return {ok: true, live: !!r};
  } catch (e) {
    return {ok: false, error: String(e?.message ?? e).slice(0, 200)};
  }
}
