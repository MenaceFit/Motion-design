// Intégration : le VRAI serveur en mode démo (fausses lettres), un faux écran WebSocket et une fausse API Claude.
// Aucun réseau, aucune clé ; voix coupée (SANS_VOIX) pour aller vite. Durée : ~20 s.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), net = require('net'), path = require('path');
const { spawn } = require('child_process');
const WebSocket = require('ws');

const DIR = path.join(__dirname, '..');
const portLibre = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

// fausse API Claude : répond toujours (ou toujours 401 si cleRefusee)
function fauxClaude({ cleRefusee = false } = {}) {
  let n = 0;
  const srv = http.createServer((req, res) => {
    let corps = ''; req.on('data', (d) => (corps += d)); req.on('end', () => {
      n++;
      if (cleRefusee) { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid key' } })); }
      const cadeau = /CADEAU/.test(corps);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: 'msg_' + n, type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: 'end_turn', stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
        content: [{ type: 'text', text: JSON.stringify({ reponse: cadeau ? `Réplique test ${n}. Tiens, une chaussette.` : `Réplique test ${n}. Charbon.`, cadeau: cadeau ? 'une chaussette' : null, grave: false }) }] }));
    });
  });
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok({ srv, url: `http://127.0.0.1:${srv.address().port}`, appels: () => n })));
}

async function demarrer(env) {
  const port = await portLibre();
  const ch = spawn(process.execPath, ['server.js', '--demo'], { cwd: DIR, env: { ...process.env, PORT: String(port), SANS_VOIX: '1', DEMO_FAST: '1', DEMO_LIKES: '0', ANTHROPIC_API_KEY: '', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let sortie = ''; ch.stdout.on('data', (d) => (sortie += d)); ch.stderr.on('data', (d) => (sortie += d));
  const t0 = Date.now();
  while (!/prêt/.test(sortie)) { if (Date.now() - t0 > 15000 || ch.exitCode !== null) throw new Error('serveur pas démarré :\n' + sortie); await new Promise((r) => setTimeout(r, 100)); }
  return { port, ch, log: () => sortie };
}
const get = (port, chemin, headers = {}) => new Promise((ok, ko) => http.get({ host: '127.0.0.1', port, path: chemin, headers }, (r) => { let b = ''; r.on('data', (d) => (b += d)); r.on('end', () => ok({ statut: r.statusCode, corps: b })); }).on('error', ko));

// faux écran : répond « fini » après chaque verdict, jusqu'à n verdicts
function ecran(port, n, delaiFini = 200) {
  return new Promise((ok, ko) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`), ev = [], verdicts = [];
    const fin = setTimeout(() => { ws.close(); ko(new Error(`seulement ${verdicts.length} verdicts ; événements : ${ev.map((e) => e.type).join(',')}`)); }, 30000);
    ws.on('open', () => ws.send(JSON.stringify({ type: 'ecran', w: 1080, h: 1920, pw: 1080, ph: 1920, dpr: 1 })));
    ws.on('message', (m) => {
      const o = JSON.parse(m); ev.push(o);
      if (o.type !== 'verdict') return;
      verdicts.push(o);
      if (verdicts.length >= n) { clearTimeout(fin); ws.close(); return ok({ ev, verdicts }); }
      setTimeout(() => ws.send(JSON.stringify({ type: 'fini', jid: o.jid })), delaiFini);
    });
    ws.on('error', ko);
  });
}

test('démo complète avec Claude simulé : lettres, verdicts, protocole, sécurité HTTP', async (t) => {
  const C = await fauxClaude();
  const S = await demarrer({ CLAUDE_FAUX_SERVEUR: C.url });
  t.after(() => { S.ch.kill(); C.srv.close(); });

  // HTTP : page servie, fichiers hors de public/ refusés, accès Internet sans clé refusé, proxy d'images limité à TikTok
  assert.equal((await get(S.port, '/')).statut, 200);
  assert.match((await get(S.port, '/')).corps, /<canvas/);
  assert.equal((await get(S.port, '/../server.js')).statut, 404);
  assert.equal((await get(S.port, '/voix_live/..%2Fserver.js')).statut, 404);
  assert.equal((await get(S.port, '/', { 'cf-connecting-ip': '203.0.113.9' })).statut, 403);
  assert.equal((await get(S.port, '/img?u=' + encodeURIComponent('https://exemple.com/a.jpg'))).statut, 403);

  const { ev, verdicts } = await ecran(S.port, 5);
  const hello = ev.find((e) => e.type === 'hello');
  assert.ok(hello && hello.demo === true, 'message hello reçu');
  for (const v of verdicts) {
    const l = ev.find((e) => e.type === 'lettre' && e.jid === v.jid);
    assert.ok(l, 'chaque verdict suit sa lettre');
    assert.ok(ev.indexOf(l) < ev.indexOf(v));
    assert.ok(['cadeau', 'charbon'].includes(v.verdict));
    assert.ok(v.reponse && v.reponse.length > 5);
    assert.equal(!!v.cadeau, v.verdict === 'cadeau');
    assert.equal(v.voix, null, 'voix coupée dans ce test');
    assert.ok(l.name && typeof l.texte === 'string');
  }
  assert.ok(verdicts.some((v) => v.source === 'claude'), 'les répliques viennent de Claude (simulé) : ' + verdicts.map((v) => v.source));
  assert.ok(C.appels() >= 3);
  // une seule lettre à la fois : pas de nouvelle lettre avant le « fini » de la précédente
  let enCours = null;
  for (const e of ev) {
    if (e.type === 'lettre') { assert.equal(enCours, null, 'deux lettres en même temps'); enCours = e.jid; }
    if (e.type === 'verdict' && e.jid === enCours) enCours = null;
  }
  assert.match(S.log(), /\[VERDICT\]/);
});

test('clé Claude refusée (401) : le live continue avec le moteur local', async (t) => {
  const C = await fauxClaude({ cleRefusee: true });
  const S = await demarrer({ CLAUDE_FAUX_SERVEUR: C.url });
  t.after(() => { S.ch.kill(); C.srv.close(); });
  const { verdicts } = await ecran(S.port, 3);
  assert.ok(verdicts.every((v) => v.source === 'local'), verdicts.map((v) => v.source).join(','));
  assert.equal(C.appels(), 1, 'après un 401, Claude n\'est plus appelé');
  assert.match(S.log(), /Clé Claude refusée/);
});

test('sans clé : moteur local gratuit, et la Minute de bonté donne CADEAU à tous', async (t) => {
  const S = await demarrer({ DEMO_LIKES: '249', BONTE_MS: '60000', SANS_IA: '1' });   // objectif 250 : atteint au premier like de la démo
  t.after(() => S.ch.kill());
  const { ev, verdicts } = await ecran(S.port, 6, 600);   // ≥ 4 s de live : un like arrive (60 % de chances toutes les 0,7 s)
  assert.ok(verdicts.every((v) => v.source === 'local'));
  const b = ev.findIndex((e) => e.type === 'bonte');
  assert.ok(b >= 0, 'Minute de bonté déclenchée');
  const apres = verdicts.filter((v) => ev.findIndex((e) => e.type === 'lettre' && e.jid === v.jid) > b);
  assert.ok(apres.length >= 1);
  for (const v of apres) assert.equal(v.verdict, 'cadeau', v.reponse);
  assert.match(S.log(), /\[BONTÉ\]/);
});
