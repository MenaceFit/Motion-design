// Source TikTok LIVE — bibliothèque NON OFFICIELLE tiktok-live-connector (lit le flux « Webcast » du live).
// Peut casser à chaque mise à jour de TikTok : garder la régie manuelle (/control) comme secours.
import {TikTokLiveConnection, WebcastEvent, ControlEvent} from 'tiktok-live-connector';

// Le format de l'utilisateur change selon les versions du protocole : on lit les deux formes connues.
const who = (u = {}) => ({
  tiktokId: String(u.userId ?? u.id ?? u.uniqueId ?? u.displayId ?? ''),
  uniqueId: u.uniqueId ?? u.displayId ?? '',
  nickname: u.nickname ?? '',
  avatarUrl: u.profilePicture?.urls?.[0] ?? u.avatarMedium?.urlList?.[0] ?? u.avatarThumb?.urlList?.[0] ?? u.avatarLarge?.urlList?.[0] ?? null,
});

export function connectTikTok(user, h, {signApiKey} = {}) {
  let delay = 5000;
  const conn = new TikTokLiveConnection(user, {processInitialData: false, enableExtendedGiftInfo: false, ...(signApiKey ? {signApiKey} : {})});
  const start = () => conn.connect()
    .then((st) => {delay = 5000; h.status(true, `✓ connecté au live de @${user} (room ${st.roomId})`);})
    .catch((e) => {
      h.status(false, `✗ connexion au live de @${user} impossible : ${e?.message ?? e} — nouvel essai dans ${delay / 1000} s (es-tu bien en live ?)`);
      setTimeout(start, delay); delay = Math.min(delay * 2, 60000);
    });
  conn.on(WebcastEvent.FOLLOW, (d) => h.follow(who(d.user)));
  conn.on(WebcastEvent.CHAT, (d) => h.chat(who(d.user), d.comment ?? d.content));
  conn.on(WebcastEvent.LIKE, (d) => h.like(d.likeCount ?? d.count ?? 1));
  conn.on(WebcastEvent.GIFT, (d) => {
    // un cadeau « en série » envoie plusieurs messages : on ne compte que la fin de la série
    if (d.giftDetails?.giftType === 1 && !d.repeatEnd) return;
    h.gift(who(d.user).nickname, d.repeatCount ?? 1);
  });
  conn.on(WebcastEvent.STREAM_END, () => h.status(false, 'Le live est terminé.'));
  conn.on(ControlEvent.DISCONNECTED, () => {h.status(false, 'Déconnecté de TikTok — reconnexion…'); setTimeout(start, delay);});
  start();
  return conn;
}
