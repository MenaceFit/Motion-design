// Répétition générale : faux abonnés de TEST avec de vraies photos d'exemple (domaine public, tests/fixtures) et des
// visages dessinés au hasard. Le serveur les écrit dans out/live-sim/ : ils ne deviennent JAMAIS de vrais habitants.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {MOTS} from '../core/devine.mjs';
import {parseChatCommand} from '../core/entrants.mjs';

const FIX = path.join(path.dirname(fileURLToPath(import.meta.url)), '../tests/fixtures');
const SYL = ['lu', 'ma', 'zo', 'ki', 'na', 'to', 'ri', 'sa', 'no', 'pa', 'ju', 'li', 'mo', 'ka', 'te'];
const SKIN = ['#f5d0b0', '#e8b48f', '#c98e68', '#a86d4c', '#7a4d33'];
const BG = ['#e0493a', '#3a7be0', '#3fae5a', '#f2c230', '#8e5cd6', '#f07fb2', '#2ec4b6', '#f08a2c'];
const HAIR = ['#1b1b1b', '#4a2f1d', '#d9b25c', '#b5462f', '#8f5cff'];
const rand = (a) => a[Math.floor(Math.random() * a.length)];
export async function randomFace() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="${rand(BG)}"/>
<ellipse cx="150" cy="165" rx="82" ry="100" fill="${rand(SKIN)}"/><path d="M66 150 Q70 50 150 45 Q230 50 234 150 Q215 85 150 82 Q85 85 66 150Z" fill="${rand(HAIR)}"/>
<circle cx="120" cy="160" r="10" fill="#1b1b1b"/><circle cx="180" cy="160" r="10" fill="#1b1b1b"/>
<path d="M118 215 Q150 ${235 + Math.random() * 15} 182 215" stroke="#a23b3b" stroke-width="7" fill="none"/><rect x="60" y="265" width="180" height="40" fill="${rand(BG)}"/></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
export function simulate(h, {rate = 6} = {}) {
  const photos = fs.existsSync(FIX) ? fs.readdirSync(FIX).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).map((f) => fs.readFileSync(path.join(FIX, f))) : [];
  h.status(true, `Simulation : ~1 faux abonné toutes les ${rate} s (registre out/live-sim/)`);
  let i = 0;
  const next = async () => {
    i++;
    const pseudo = `test_${rand(SYL)}${rand(SYL)}${i}`;
    const avatarBuffer = photos.length && Math.random() < 0.4 ? rand(photos) : await randomFace();
    const u = {tiktokId: `sim${i}`, uniqueId: pseudo, nickname: pseudo, avatarBuffer};
    if (Math.random() < (h.tour ? 0.5 : 0.2)) h.chatCommand(u, {cmd: 'moi', texte: `${rand(['boulanger', 'DJ', 'pompier', 'gamer', ''])} ${rand(['rouge', 'bleu', ''])}`.trim()});
    else h.follow(u);
    setTimeout(next, rate * 1000 * (0.4 + Math.random() * 1.2));
  };
  setInterval(() => {const p = `test_chat${Math.ceil(Math.random() * 40)}`; const txt = Math.random() < 0.45 ? rand(MOTS).mot.toLowerCase() : rand(['trop beau', 'rouge', 'bleu', 'vert', 'or', 'rose', 'violet', 'salut', 'parasol', 'chien', 'moi', 'moi stp']); const u = {uniqueId: p, nickname: p}; h.comment?.(u, txt); const cmd = parseChatCommand(txt); if (cmd && h.tour) h.chatCommand(u, cmd);}, 2300);
  setInterval(() => h.like(Math.ceil(Math.random() * 30)), 1500);
  setInterval(() => Math.random() < 0.3 && h.gift(`test_fan${i}`, Math.ceil(Math.random() * 5)), 9000);
  setInterval(() => Math.random() < 0.4 && h.share?.({uniqueId: `test_share${i}`, nickname: `test_share${i}`}), 12000);
  let vu = 8; setInterval(() => {vu = Math.max(3, vu + Math.round((Math.random() - 0.35) * 4)); h.viewers?.(vu);}, 5000);
  setTimeout(next, 1500);
}
