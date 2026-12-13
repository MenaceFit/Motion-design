// Fabrique de VRAIES trames TikTok Webcast (protobuf v3, gzip) pour tester le connecteur sans réseau.
// Les objets partiels sont complétés avec les valeurs par défaut du schéma (decode d'un buffer vide).
import * as v3 from 'tiktok-live-proto/v3';
import {createBaseWebcastPushFrame} from 'tiktok-live-connector';
import zlib from 'node:zlib';

// displayText : le type interne « Text » n'est pas exporté sous ce nom (collision) -> objet complet écrit à la main
const NESTED = {common: 'CommonMessageData', user: 'User', avatarThumb: 'ImageModel', avatarMedium: 'ImageModel',
  avatarLarge: 'ImageModel', gift: 'Gift', image: 'ImageModel'};
const empty = new Uint8Array();
export function make(typeName, partial = {}) {
  const T = v3[typeName];
  const base = T.decode(empty);
  for (const [k, v] of Object.entries(partial)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && !Buffer.isBuffer(v) && NESTED[k]) base[k] = make(NESTED[k], v);
    else base[k] = v;
  }
  return base;
}
export const encode = (typeName, partial) => Buffer.from(v3[typeName].encode(make(typeName, partial)).finish());

export const tiktokUser = ({id, nickname, displayId, avatar}) => ({id: String(id), nickname, displayId,
  ...(avatar ? {avatarThumb: {urlList: [avatar]}, avatarMedium: {urlList: [avatar]}} : {})});

let msgId = 1000;
const common = (method, key) => ({method, msgId: String(++msgId), ...(key ? {displayText: {key, defaultPattern: '', defaultFormat: undefined, pieces: []}} : {})});
export const follow = (u) => ['WebcastSocialMessage', {common: common('WebcastSocialMessage', 'pm_main_follow_message_viewer_2'), user: u, action: '1'}];
export const share = (u) => ['WebcastSocialMessage', {common: common('WebcastSocialMessage', 'pm_mt_guidance_share'), user: u, action: '3'}];
export const chat = (u, content) => ['WebcastChatMessage', {common: common('WebcastChatMessage'), user: u, content}];
export const like = (u, count) => ['WebcastLikeMessage', {common: common('WebcastLikeMessage'), user: u, count, total: String(count)}];
export const roomUser = (total) => ['WebcastRoomUserSeqMessage', {common: common('WebcastRoomUserSeqMessage'), total: String(total), totalUser: String(total * 3)}];
export const gift = (u, {giftId = '5655', repeatCount = 1, repeatEnd = 1, streakable = false} = {}) =>
  ['WebcastGiftMessage', {common: common('WebcastGiftMessage'), user: u, giftId, repeatCount, repeatEnd, gift: {type: streakable ? 1 : 2, name: 'Rose', combo: streakable}}];

/** Construit une trame WebSocket binaire comme celle que TikTok envoie (WebcastPushFrame > gzip > ProtoMessageFetchResult). */
export function frame(...msgs) {
  const messages = msgs.map(([method, partial]) => make('BaseProtoMessage', {method, payload: encode(method, partial), msgId: String(++msgId)}));
  const fetchRes = Buffer.from(v3.ProtoMessageFetchResult.encode(make('ProtoMessageFetchResult', {messages, cursor: 'c'})).finish());
  // createBaseWebcastPushFrame (fourni par la bibliothèque) renvoie un BinaryWriter déjà encodé
  return Buffer.from(createBaseWebcastPushFrame({payloadEncoding: 'pb', payloadType: 'msg', payload: zlib.gzipSync(fetchRes)}).finish());
}
