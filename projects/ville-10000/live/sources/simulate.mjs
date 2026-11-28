// Répétition générale : faux abonnés de TEST, avatars synthétiques. Le serveur les écrit dans out/live-sim/
// (registre séparé) : ils ne deviennent JAMAIS de vrais habitants.
import sharp from 'sharp';

const SYL = ['lu', 'ma', 'zo', 'ki', 'na', 'to', 'ri', 'sa', 'no', 'pa', 'ju', 'li', 'mo', 'ka', 'te'];
const COLORS = ['#e0493a', '#3a7be0', '#3fae5a', '#f2c230', '#8e5cd6', '#f07fb2', '#2ec4b6', '#f08a2c', '#1f2b4d'];
let i = 0;
const rand = (a) => a[Math.floor(Math.random() * a.length)];
async function avatar() {
  const [a, b] = [rand(COLORS), rand(COLORS)];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="${a}"/><circle cx="100" cy="90" r="${40 + Math.random() * 40}" fill="${b}"/></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
export function simulate(h, {rate = 4} = {}) {
  h.status(true, `Simulation : ~1 faux abonné toutes les ${rate} s (registre out/live-sim/)`);
  const next = async () => {
    i++;
    const pseudo = `test_${rand(SYL)}${rand(SYL)}${i}`;
    const u = {tiktokId: `sim${i}`, uniqueId: pseudo, nickname: pseudo, avatarBuffer: await avatar()};
    if (Math.random() < 0.2) h.chat(u, `!moi ${rand(['boulanger', 'DJ', 'pompier', 'gamer', ''])} ${rand(['rouge', 'bleu', ''])}`);
    else h.follow(u);
    setTimeout(next, rate * 1000 * (0.4 + Math.random() * 1.2));
  };
  setInterval(() => h.like(Math.ceil(Math.random() * 30)), 1500);
  setInterval(() => Math.random() < 0.3 && h.gift(`test_fan${i}`, Math.ceil(Math.random() * 5)), 9000);
  setTimeout(next, 1500);
}
