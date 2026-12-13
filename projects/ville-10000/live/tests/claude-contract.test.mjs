// Contrat avec l'API Claude : un faux serveur imite POST /v1/messages. On vérifie la requête envoyée (modèle, bêta,
// repli serveur, sortie structurée, image) et la tolérance à toutes les réponses possibles (le live ne s'arrête jamais).
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {makeClient, analyse} from '../core/claude.mjs';
import {prepare} from '../core/artist.mjs';
import {FIX} from './helpers.mjs';

let srv, base, mode = 'ok', requests = [];
const LOOK = {photo_ok: true, tenue: '#e0493a', accent: '#1f2b4d', cheveux: 'blond', accessoires: ['lunettes'], metier: 'dj', compagnon: 'chat'};
const message = (text, stop = 'end_turn') => ({id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5',
  content: text === null ? [] : [{type: 'text', text}], stop_reason: stop, stop_sequence: null, usage: {input_tokens: 900, output_tokens: 80}});
before(async () => {
  srv = http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    requests.push({url: req.url, headers: req.headers, body: JSON.parse(Buffer.concat(chunks).toString() || '{}')});
    const json = (code, o) => {res.writeHead(code, {'content-type': 'application/json', 'request-id': 'req_test'}); res.end(JSON.stringify(o));};
    if (mode === 'ok') return json(200, message(JSON.stringify(LOOK)));
    if (mode === 'photo_ko') return json(200, message(JSON.stringify({...LOOK, photo_ok: false})));
    if (mode === 'refus') return json(200, message(null, 'refusal'));
    if (mode === 'hors_vocabulaire') return json(200, message(JSON.stringify({...LOOK, accessoires: ['lance-flammes'], cheveux: 'arc-en-ciel'})));
    if (mode === 'json_invalide') return json(200, message('{"photo_ok": tru'));
    if (mode === '500') return json(500, {type: 'error', error: {type: 'api_error', message: 'panne'}});
    if (mode === '429') {res.setHeader('retry-after', '0'); return json(429, {type: 'error', error: {type: 'rate_limit_error', message: 'trop'}});}
    if (mode === 'lent') {await new Promise((r) => setTimeout(r, 4000)); return json(200, message(JSON.stringify(LOOK)));}
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}`;
});
after(() => new Promise((r) => {srv.closeAllConnections(); srv.close(r);}));
const client = () => makeClient({apiKey: 'sk-ant-test', baseURL: base, maxRetries: 1});
const png = () => sharp(fs.readFileSync(path.join(FIX, 'selfie.jpg'))).resize(256, 256).png().toBuffer();

test('requête conforme : modèle, bêta de repli, fallbacks, effort, schéma JSON strict, image PNG 256 px', async () => {
  mode = 'ok'; requests = [];
  const r = await analyse(client(), {png: await png(), pseudo: 'lea_92'});
  assert.equal(requests.length, 1);
  const {url, headers, body} = requests[0];
  assert.match(url, /^\/v1\/messages/);
  assert.ok(headers['x-api-key'] === 'sk-ant-test' || headers.authorization === 'Bearer sk-ant-test', 'clé transmise (x-api-key ou Bearer selon la version du SDK)');
  assert.match(headers['anthropic-beta'], /server-side-fallback-2026-07-01/);
  assert.equal(body.model, 'claude-opus-5-5');
  assert.equal(body.fallbacks, 'default');
  assert.equal(body.output_config.effort, 'low');
  assert.equal(body.output_config.format.type, 'json_schema');
  const props = body.output_config.format.schema.properties;
  for (const k of ['photo_ok', 'tenue', 'accent', 'cheveux', 'accessoires', 'metier', 'compagnon']) assert.ok(props[k], `schéma : ${k}`);
  assert.ok(!('thinking' in body) && !('temperature' in body), 'aucun paramètre refusé par ce modèle');
  const img = body.messages[0].content.find((c) => c.type === 'image');
  assert.equal(img.source.media_type, 'image/png');
  const meta = await sharp(Buffer.from(img.source.data, 'base64')).metadata();
  assert.deepEqual([meta.width, meta.height], [256, 256]);
  assert.match(body.messages[0].content.find((c) => c.type === 'text').text, /lea_92/);
  assert.equal(r.photoOk, true);
  assert.deepEqual(r.look, {tenue: '#e0493a', accent: '#1f2b4d', cheveux: 'blond', accessoires: ['lunettes'], metier: 'dj', compagnon: 'chat'});
});

test('photo jugée non diffusable -> pas de portrait, monogramme', async () => {
  mode = 'photo_ko';
  const r = await prepare({pseudo: 'x', avatarBuffer: fs.readFileSync(path.join(FIX, 'selfie.jpg'))}, {claude: client()});
  assert.equal(r.png, null); assert.equal(r.photoOk, false); assert.equal(r.secours, 'photo refusée par la modération'); assert.equal(r.source, 'claude');
});

test('refus du modèle (stop_reason refusal) -> traité comme photo refusée', async () => {
  mode = 'refus';
  const r = await prepare({pseudo: 'x', avatarBuffer: fs.readFileSync(path.join(FIX, 'selfie.jpg'))}, {claude: client()});
  assert.equal(r.png, null); assert.equal(r.photoOk, false); assert.match(r.secours, /refusée/);
});

for (const [m, label] of [['hors_vocabulaire', 'valeurs hors vocabulaire'], ['json_invalide', 'JSON tronqué'], ['500', 'erreur 500'], ['429', 'quota (429)']]) {
  test(`${label} -> le graffeur continue en mode local, portrait conservé`, async () => {
    mode = m;
    const t0 = Date.now();
    const r = await prepare({pseudo: 'lea', avatarBuffer: fs.readFileSync(path.join(FIX, 'selfie.jpg'))}, {claude: client()});
    assert.ok(r.png, 'le portrait photo reste peint'); assert.equal(r.source, 'local'); assert.equal(r.photoOk, true);
    assert.ok(r.erreurs.some((e) => /Claude indisponible/.test(e)), r.erreurs.join(' | '));
    assert.match(r.look.tenue, /^#[0-9a-f]{6}$/i);
    assert.ok(Date.now() - t0 < 8000);
  });
}

test('Claude trop lent -> abandon au bout du délai, mode local', async () => {
  mode = 'lent';
  const t0 = Date.now();
  const r = await prepare({pseudo: 'lea', avatarBuffer: fs.readFileSync(path.join(FIX, 'selfie.jpg'))}, {claude: makeClient({apiKey: 'k', baseURL: base, maxRetries: 0}), claudeTimeoutMs: 1000});
  const ms = Date.now() - t0;
  assert.equal(r.source, 'local'); assert.ok(r.png); assert.ok(ms < 3000, `${ms} ms`);
});

test('sans photo exploitable, Claude n’est pas appelé (pas de coût inutile)', async () => {
  mode = 'ok'; requests = [];
  const r = await prepare({pseudo: 'lea', avatarBuffer: Buffer.from('pas une image')}, {claude: client()});
  assert.equal(requests.length, 0); assert.equal(r.png, null); assert.equal(r.source, 'local');
});
