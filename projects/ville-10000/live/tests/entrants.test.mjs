import {test} from 'node:test';
import assert from 'node:assert/strict';
import {userFromTikTok, giftCompleted, parseChatCommand} from '../core/entrants.mjs';

test('utilisateur v3 (protocole actuel) : id, displayId, avatarMedium prioritaire', () => {
  const u = userFromTikTok({id: '7123', nickname: 'Léa 🌸', displayId: 'lea_92', avatarThumb: {urlList: ['https://t/thumb.webp']}, avatarMedium: {urlList: ['https://t/medium.webp']}});
  assert.deepEqual(u, {tiktokId: '7123', uniqueId: 'lea_92', nickname: 'Léa 🌸', avatarUrl: 'https://t/medium.webp'});
});
test('utilisateur v1 (ancien protocole) : userId, uniqueId, profilePicture.urls', () => {
  const u = userFromTikTok({userId: '42', uniqueId: 'max', nickname: 'Max', profilePicture: {urls: ['https://p/1.jpg']}});
  assert.deepEqual(u, {tiktokId: '42', uniqueId: 'max', nickname: 'Max', avatarUrl: 'https://p/1.jpg'});
});
test('utilisateur incomplet ou invalide', () => {
  assert.equal(userFromTikTok(null), null);
  assert.equal(userFromTikTok({}), null);
  assert.equal(userFromTikTok({id: '0', nickname: 'x', displayId: 'xx'}).tiktokId, 'xx', "id '0' = absent -> identifiant de repli");
  assert.equal(userFromTikTok({id: '1', nickname: 'a', avatarThumb: {urlList: ['data:image/png;base64,AAA', 'javascript:x']}}).avatarUrl, null, 'URL non http ignorées');
  assert.equal(userFromTikTok({id: '1', nickname: 'a', avatarThumb: {urlList: []}, avatarLarge: {urlList: ['https://l']}}).avatarUrl, 'https://l');
});
test('cadeaux : une série ne compte qu’à la fin (v3 gift.type=1 et v1 giftDetails.giftType=1)', () => {
  assert.deepEqual(giftCompleted({gift: {type: 1}, repeatEnd: 0, repeatCount: 3}), {done: false, count: 3});
  assert.deepEqual(giftCompleted({gift: {type: 1}, repeatEnd: 1, repeatCount: 7}), {done: true, count: 7});
  assert.deepEqual(giftCompleted({giftDetails: {giftType: 1}, repeatEnd: 0, repeatCount: 2}), {done: false, count: 2});
  assert.deepEqual(giftCompleted({gift: {type: 2}, repeatEnd: 0, repeatCount: 1}), {done: true, count: 1});
  assert.deepEqual(giftCompleted({}), {done: true, count: 1});
});
test('commande de chat !moi', () => {
  assert.deepEqual(parseChatCommand('!moi'), {cmd: 'moi', texte: ''});
  assert.deepEqual(parseChatCommand('  !MOI DJ violet '), {cmd: 'moi', texte: 'DJ violet'});
  assert.deepEqual(parseChatCommand('! moi pompier'), {cmd: 'moi', texte: 'pompier'});
  assert.deepEqual(parseChatCommand('！moi'), {cmd: 'moi', texte: ''}, 'point d’exclamation pleine chasse (claviers asiatiques)');
  assert.equal(parseChatCommand('!moins cher'), null);
  assert.equal(parseChatCommand('salut !moi')?.cmd, 'moi', 'le mot n’importe où dans le message (demande de l’utilisateur)');
  assert.equal(parseChatCommand(undefined), null);
  // commentaire simple (comme dans les lives « commente et je peins ton portrait ») : moi, me, moiii, Mee, « Moi ! »
  for (const ok of ['moi', 'Moi !', 'me', 'Mee', 'MOIII', 'moi.', 'me 🙋']) assert.equal(parseChatCommand(ok)?.cmd, 'moi', ok);
  assert.deepEqual(parseChatCommand('moi DJ violet'), {cmd: 'moi', texte: 'DJ violet'});
  for (const no of ['merci', 'meme', 'mes amis', 'moins', 'ami', 'mime', 'mm', 'oui', 'commentaire', 'emoji']) assert.equal(parseChatCommand(no), null, no);
  // variantes demandées : « moi stp », « Moi, s'il te plaît », « mi », n'importe où dans le message
  for (const ok of ['Moi stp', "Moi, s'il te plaît", 'mi', 'MIII', 'trop bien moi', 'moaaa', 'mwa', 'je veux moi aussi', 'svp moi']) assert.equal(parseChatCommand(ok)?.cmd, 'moi', ok);
  assert.deepEqual(parseChatCommand("moi s'il te plaît DJ violet"), {cmd: 'moi', texte: 'DJ violet'}, 'la politesse ne devient pas un métier');
  assert.equal(parseChatCommand('!moi ' + 'x'.repeat(500)).texte.length, 80);
});
