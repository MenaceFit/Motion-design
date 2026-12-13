// Alertes sur le téléphone via l'appli ntfy (sujet secret dans ntfy_sujet.txt). Vérifie toutes les 60 s :
//  - live démarré / terminé, programme du peintre planté, lecture du live impossible
//  - paliers d'abonnés (STEP), point régulier toutes les 15 min
//  - RESTRICTION PROBABLE : chute brutale des spectateurs OU abonnements qui s'arrêtent net alors que le live marchait
// Usage : node alertes.js [palier]   (palier par défaut : 50)
const fs = require('fs'), path = require('path'), http = require('http');
const { TikTokLiveConnection } = require('tiktok-live-connector');
const USER = 'TON_PSEUDO_TIKTOK', STEP = +process.argv[2] || 50, EVERY = 60000, REPORT = 15 * 60000;
const TOPIC = fs.readFileSync(path.join(__dirname, 'ntfy_sujet.txt'), 'utf8').trim();

async function notify(title, msg, prio = 'default', tags = '') {
  try {
    await fetch('https://ntfy.sh/' + TOPIC, { method: 'POST', body: msg,
      headers: { Title: '=?UTF-8?B?' + Buffer.from(title).toString('base64') + '?=', Priority: prio, Tags: tags } });
    console.log(new Date().toLocaleTimeString(), 'ALERTE', title, '-', msg.replace(/\n/g, ' | '));
  } catch (e) { console.log('ntfy injoignable', e.message); }
}
const serverUp = () => new Promise(r => { const q = http.get('http://localhost:8765/', s => { s.resume(); r(s.statusCode === 200); }); q.on('error', () => r(false)); q.setTimeout(5000, () => { q.destroy(); r(false); }); });

const sent = new Set();
let lastStep = null, hist = [], fails = 0, wasLive = null, lastAlert = 0, serverDown = false, start = null, lastReport = Date.now();
async function check() {
  const up = await serverUp();
  if (!up && !serverDown) notify('❌ Programme arrêté', "Le programme du peintre ne répond plus. Relance « Lancer le live.bat ».", 'urgent', 'x');
  if (up && serverDown) notify('✅ Programme relancé', 'Le programme du peintre répond de nouveau.', 'default', 'white_check_mark');
  serverDown = !up;
  let d;
  try { const r = await new TikTokLiveConnection(USER, {}).fetchRoomInfo(); d = r.data || r; fails = 0; }   // connexion neuve à chaque fois (sinon infos en cache)
  catch (e) { if (++fails === 3) notify('⚠️ Lecture du live impossible', "Impossible de lire le live depuis 3 min (" + e.message + ").", 'high', 'warning'); return; }
  const now = Date.now(), live = d.status === 2, viewers = +d.user_count || 0, followers = +(d.owner && d.owner.follow_info && d.owner.follow_info.follower_count) || 0;
  console.log(new Date().toLocaleTimeString(), { live, viewers, followers });
  if (live && wasLive !== true) { start = { t: now, f: followers }; hist = []; notify('🟢 Live démarré', `Le live est en cours. ${viewers} spectateurs, ${followers} abonnés.`, 'default', 'green_circle'); }
  if (!live && wasLive === true) notify('🛑 Live terminé', `Le live est terminé. Abonnés : ${followers}${start ? ` (+${followers - start.f} pendant le live)` : ''}.`, 'urgent', 'stop_sign');
  wasLive = live;
  if (followers) {
    const s = Math.floor(followers / STEP) * STEP;
    if (lastStep === null) lastStep = s;
    else if (s > lastStep) { lastStep = s; notify(`🎉 ${s} abonnés !`, `Le compte vient de passer ${s} abonnés (${followers} exactement).`, 'default', 'tada'); }
  }
  if (!live) return;
  hist.push({ t: now, v: viewers, f: followers }); hist = hist.filter(h => now - h.t < 20 * 60000);
  // point régulier
  // rappel urgent à la 12e minute : arrêter et relancer le live (les restrictions tombent vers la 14e)
  if (d.create_time && (now / 1000 - d.create_time) / 60 >= 12 && !sent.has((d.id_str || '') + ':stop')) { sent.add((d.id_str || '') + ':stop');
    notify('⏱️ 12 min : arrête et relance', `Coupe le live maintenant et relance-en un nouveau. (${viewers} spectateurs, ${followers} abonnés)`, 'urgent', 'alarm_clock'); }
  // points à la 10e, 15e, 20e et 30e minute du live, puis toutes les 15 min (45, 60, 75…)
  const mins = d.create_time ? (now / 1000 - d.create_time) / 60 : 0, room = d.id_str || '';
  const marks = [10, 15, 20, 30]; for (let m = 45; m <= 600; m += 15) marks.push(m);
  const due = marks.filter(m => mins >= m && !sent.has(room + ':' + m)).pop();
  if (due !== undefined) { marks.filter(m => m <= due).forEach(m => sent.add(room + ':' + m));
    notify(`📊 ${due}e minute du live`, `${viewers} spectateurs · ${followers} abonnés${start ? ` (+${followers - start.f} depuis que je surveille)` : ''}.`, 'default', 'bar_chart'); }
  if (now - lastAlert < 10 * 60000) return;
  // 1) chute brutale des spectateurs
  const maxV = Math.max(...hist.map(h => h.v)), last2 = hist.slice(-2);
  if (maxV >= 20 && last2.length === 2 && last2.every(h => h.v < maxV * 0.4)) {
    lastAlert = now; return notify('🚨 Restriction probable', `Spectateurs passés de ${maxV} à ${viewers}. Regarde LIVE Studio. Règle : arrête le live.`, 'urgent', 'rotating_light');
  }
  // 2) abonnements qui s'arrêtent net (TikTok ne montre plus le live)
  const ago = (m) => hist.filter(h => now - h.t >= m * 60000).pop();
  const h5 = ago(5), h10 = ago(10);
  if (h5 && h10 && (h5.f - h10.f) >= 8 && (followers - h5.f) <= 0) {
    lastAlert = now; return notify('🚨 Restriction probable', `Les abonnements se sont arrêtés net (+${h5.f - h10.f} en 5 min, puis 0). Regarde LIVE Studio. Règle : arrête le live.`, 'urgent', 'rotating_light');
  }
}
notify('🔔 Alertes activées (corrigées)', `Je vérifie toutes les minutes. Tu seras prévenue : début/fin du live, tous les ${STEP} abonnés, un point à la 10e, 15e, 20e et 30e minute du live puis toutes les 15 min, et toute restriction probable (chute des spectateurs ou abonnements qui s'arrêtent).`, 'default', 'bell');
check(); setInterval(check, EVERY);
