// city-engine — génération procédurale DÉTERMINISTE de la ville.
// Fichier JS pur (ESM) partagé entre Remotion (rendu) et Node (scripts d'épisode).
// Règle d'or : même SEED + même nombre d'habitants => même ville, au centimètre près.
// La ville ne fait que grandir : l'îlot k et la parcelle n ne changent jamais de place.

export const SEED = 10000;

// --- dimensions (unités ≈ mètres, personnage ≈ 1,0) ---
export const LOT_W = 3.0;          // largeur d'une parcelle (x)
export const LOTS_PER_BLOCK = 4;   // parcelles par îlot, alignées en x, toutes tournées vers +z (la caméra)
export const BLOCK_W = LOT_W * LOTS_PER_BLOCK; // 12
export const YARD = 1.5;           // jardin de devant (où se tient l'habitant)
export const HOUSE_D = 2.6;        // profondeur maison
export const GARDEN = 1.7;         // jardin de derrière (arbres)
export const BLOCK_D = YARD + HOUSE_D + GARDEN; // 5.8
export const SIDEWALK = 0.7;
export const ROAD = 2.8;
export const PITCH_X = BLOCK_W + ROAD;              // 14.4
export const PITCH_Z = BLOCK_D + SIDEWALK + ROAD;   // 8.9
export const MIN_RINGS = 1;        // ville de départ : anneau 0 + 1 = 9 îlots = 36 maisons

// --- PRNG déterministe (mulberry32) ---
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash = (...n) => {
  let h = 2166136261;
  for (const v of n) { h ^= v | 0; h = Math.imul(h, 16777619); }
  return h >>> 0;
};

// Ordre des îlots : spirale en anneaux autour de (0,0). Dans un anneau : ordre angulaire en
// partant du « devant » (z+), sens horaire. Stable pour toujours.
export function blockOrder(rings) {
  const out = [{bx: 0, bz: 0, ring: 0}];
  for (let r = 1; r <= rings; r++) {
    const ring = [];
    for (let bx = -r; bx <= r; bx++) for (let bz = -r; bz <= r; bz++) {
      if (Math.max(Math.abs(bx), Math.abs(bz)) !== r) continue;
      // angle : 0 = devant (bz>0), croît dans le sens horaire vu du dessus
      const ang = (Math.atan2(bx, bz) + Math.PI * 2) % (Math.PI * 2);
      ring.push({bx, bz, ring: r, ang});
    }
    ring.sort((a, b) => a.ang - b.ang || a.bx - b.bx);
    out.push(...ring.map(({bx, bz, ring}) => ({bx, bz, ring})));
  }
  return out;
}

export const ringsFor = (residents) => {
  // assez d'îlots pour tous les habitants + 8 parcelles libres, et au moins MIN_RINGS
  const need = Math.ceil((residents + 8) / LOTS_PER_BLOCK);
  let r = MIN_RINGS;
  while ((2 * r + 1) ** 2 < need) r++;
  return r;
};

// Ordre des parcelles dans l'îlot : on remplit du centre vers les bords (1, 2, 0, 3)
// pour que le premier habitant soit au cœur de la ville.
const LOT_FILL = [1, 2, 0, 3];

const HOUSE_PALETTE = [ // corps (de nuit, la lumière les refroidit) — pastels chauds
  '#e9b58f', '#d98f7a', '#9fc4c9', '#c9b4dc', '#f0d39a', '#a7c99a', '#e7a4a8', '#b9c3d6', '#f2c6a0', '#8fb5a8',
];
const ROOF_PALETTE = ['#a8483f', '#6b4a7a', '#3f5f7a', '#8a5a3c', '#4f6e57', '#b0603a', '#5b4b6b'];

export function makeHouse(n, lot) {
  const r = rng(hash(SEED, n, 7));
  const floors = r() < 0.28 ? 2 : 1;
  const roof = ['gable', 'gable', 'hip', 'flat'][Math.floor(r() * 4)];
  return {
    w: 2.1 + r() * 0.5,
    d: HOUSE_D - 0.2 - r() * 0.2,
    h: floors === 2 ? 2.25 : 1.45,
    floors,
    roof: floors === 2 && roof === 'flat' ? 'gable' : roof,
    roofH: 0.75 + r() * 0.35,
    body: HOUSE_PALETTE[Math.floor(r() * HOUSE_PALETTE.length)],
    roofColor: ROOF_PALETTE[Math.floor(r() * ROOF_PALETTE.length)],
    chimney: r() < 0.45,
    doorSide: r() < 0.5 ? -1 : 1, // porte décalée à gauche ou à droite, fenêtre de l'autre côté
    fence: r() < 0.55,
    trees: 1 + Math.floor(r() * 2),
    treeSeed: Math.floor(r() * 1e9),
    mailbox: r() < 0.5,
  };
}

/**
 * Génère la ville pour `residents` habitants.
 * Retourne : lots[] (index 0 = habitant n°1), blocks[], lamps[], trees[], roads, bounds.
 */
export function generateCity(residents = 0) {
  const rings = ringsFor(residents);
  const blocks = blockOrder(rings);
  const lots = [];
  const lamps = [];
  const trees = [];
  blocks.forEach((b, bi) => {
    const x0 = b.bx * PITCH_X - BLOCK_W / 2;   // bord gauche de l'îlot
    const zFront = b.bz * PITCH_Z + BLOCK_D / 2; // bord avant (côté trottoir)
    b.x = b.bx * PITCH_X; b.z = b.bz * PITCH_Z; b.index = bi;
    LOT_FILL.forEach((li, k) => {
      const n = bi * LOTS_PER_BLOCK + k + 1; // numéro d'habitant 1-based
      const cx = x0 + LOT_W * (li + 0.5);
      const house = makeHouse(n, li);
      const houseZ = zFront - YARD - house.d / 2;
      lots.push({
        n, block: bi, li,
        x: cx, z: houseZ,                       // centre de la maison
        door: [cx + house.doorSide * house.w * 0.22, zFront - YARD - 0.02],
        slot: [cx + house.doorSide * house.w * 0.22, zFront - YARD * 0.48], // où se tient l'habitant
        facing: 0,                              // toutes les maisons regardent +z
        house,
      });
    });
    // lampadaires : sur le trottoir, entre les parcelles 0|1 et 2|3 (le n°1 est éclairé par le gauche)
    [1, 3].forEach((edge, k) => lamps.push({
      id: bi * 2 + k, block: bi,
      x: x0 + LOT_W * edge - 0.05, z: zFront + SIDEWALK * 0.55,
      nearLots: k === 0 ? [bi * 4 + 1, bi * 4 + 3] : [bi * 4 + 2, bi * 4 + 4], // numéros d'habitants servis
    }));
    // arbres de fond (jardin de derrière)
    const r = rng(hash(SEED, bi, 99));
    const nT = 3 + Math.floor(r() * 3);
    for (let t = 0; t < nT; t++) {
      trees.push({
        x: x0 + 0.8 + r() * (BLOCK_W - 1.6),
        z: zFront - BLOCK_D + 0.4 + r() * (GARDEN - 0.5),
        s: 0.8 + r() * 0.55,
        kind: r() < 0.55 ? 'round' : 'cone',
        hue: Math.floor(r() * 3),
      });
    }
  });
  const ext = rings + 0.5;
  return {
    seed: SEED, rings, residents,
    capacity: lots.length,
    blocks, lots, lamps, trees,
    bounds: {
      minX: -ext * PITCH_X - ROAD, maxX: ext * PITCH_X + ROAD,
      minZ: -ext * PITCH_Z - ROAD, maxZ: ext * PITCH_Z + ROAD,
    },
  };
}

/** Lampadaire qui éclaire l'habitant n (le plus proche, même îlot). */
export function lampForResident(city, n) {
  return city.lamps.find((l) => l.nearLots.includes(n));
}
