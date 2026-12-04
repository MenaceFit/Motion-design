// city-engine (rendu) — ville instanciée : peu de draw calls, rendu WebGL logiciel supportable.
import React, {useMemo} from 'react';
import * as THREE from 'three';
// @ts-ignore — module JS partagé
import {BLOCK_D, BLOCK_W, LOT_W, PITCH_X, PITCH_Z, ROAD, SIDEWALK, YARD, rng, hash} from '../../shared/city.mjs';
import {PALETTE, radialTex, toon} from './materials';
import type {City as CityT, Lot} from './types';

type Inst = {p: [number, number, number]; s: [number, number, number]; r?: [number, number, number]; c?: string};

const unitBox = (() => {const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return g;})();
const gable = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {depth: 1, bevelEnabled: false});
  g.translate(0, 0, -0.5); g.rotateY(Math.PI / 2);
  return g;
})();
const hip = (() => {const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); g.rotateY(Math.PI / 4); g.translate(0, 0.5, 0); return g;})();
const crownRound = (() => {const g = new THREE.IcosahedronGeometry(0.62, 0); g.translate(0, 0.62, 0); return g;})();
const crownCone = (() => {const g = new THREE.ConeGeometry(0.55, 1.5, 6); g.translate(0, 0.75, 0); return g;})();
const trunk = (() => {const g = new THREE.CylinderGeometry(0.07, 0.1, 0.6, 5); g.translate(0, 0.3, 0); return g;})();
const bush = new THREE.IcosahedronGeometry(1, 0);
const pole = (() => {const g = new THREE.CylinderGeometry(0.045, 0.065, 2.5, 6); g.translate(0, 1.25, 0); return g;})();

const dummy = new THREE.Object3D();
const tmpC = new THREE.Color();

function useInstanced(geo: THREE.BufferGeometry, mat: THREE.Material, items: Inst[], opts: {cast?: boolean; receive?: boolean} = {}) {
  return useMemo(() => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
    m.count = items.length;
    items.forEach((it, i) => {
      dummy.position.set(...it.p);
      dummy.rotation.set(...(it.r ?? [0, 0, 0]));
      dummy.scale.set(...it.s);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      if (it.c) m.setColorAt(i, tmpC.set(it.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.castShadow = !!opts.cast;
    m.receiveShadow = !!opts.receive;
    m.frustumCulled = false;
    return m;
  }, [geo, mat, items, opts.cast, opts.receive]);
}

const I: React.FC<{geo: THREE.BufferGeometry; mat: THREE.Material; items: Inst[]; cast?: boolean; receive?: boolean}> = ({geo, mat, items, cast, receive}) => {
  const m = useInstanced(geo, mat, items, {cast, receive});
  return items.length ? <primitive object={m} /> : null;
};

// Géométrie de chaque maison, en coordonnées monde (facade côté +z)
export function houseParts(lots: Lot[]) {
  const body: Inst[] = [], gables: Inst[] = [], hips: Inst[] = [], flats: Inst[] = [], doors: Inst[] = [];
  const frames: Inst[] = [], chim: Inst[] = [], fence: Inst[] = [], paths: Inst[] = [], mail: Inst[] = [];
  const base: Inst[] = [], shutters: Inst[] = [], bushes: Inst[] = [], flowers: Inst[] = [];
  const SHUT = ['#3f6f8f', '#7a4e6e', '#4f7a55', '#a0553f', '#40507a'];
  const FLOW = ['#ff7a9c', '#ffd36e', '#c69cff', '#ff9f5a'];
  const windows: {lot: number; p: [number, number, number]; s: [number, number, number]}[] = [];
  lots.forEach((l, i) => {
    const h = l.house;
    const front = l.z + h.d / 2;
    body.push({p: [l.x, 0.12, l.z], s: [h.w, h.h, h.d], c: h.body});
    base.push({p: [l.x, 0.1, l.z], s: [h.w + 0.1, 0.16, h.d + 0.1], c: '#4b4a63'});
    const r = rng(hash(h.treeSeed, 5));
    const sh = SHUT[Math.floor(r() * SHUT.length)];
    const top = 0.12 + h.h;
    if (h.roof === 'gable') gables.push({p: [l.x, top, l.z], s: [h.w + 0.34, h.roofH, h.d + 0.4], c: h.roofColor});
    else if (h.roof === 'hip') hips.push({p: [l.x, top, l.z], s: [h.w + 0.36, h.roofH * 0.85, h.d + 0.36], c: h.roofColor});
    else flats.push({p: [l.x, top, l.z], s: [h.w + 0.16, 0.2, h.d + 0.16], c: h.roofColor});
    if (h.chimney && h.roof !== 'flat') chim.push({p: [l.x - h.doorSide * h.w * 0.27, top + h.roofH * 0.25, l.z - h.d * 0.12], s: [0.26, h.roofH * 0.75, 0.26], c: '#6e5560'});
    const dx = l.door[0];
    doors.push({p: [dx, 0.12, front + 0.005], s: [0.44, 0.8, 0.08], c: '#5b3b30'});
    doors.push({p: [dx, 0.1, front + 0.18], s: [0.62, 0.07, 0.3], c: '#8d8aa3'}); // marche
    frames.push({p: [dx, 0.12 + 0.8, front + 0.01], s: [0.56, 0.08, 0.1], c: '#efe6d6'});
    const wx = l.x - h.doorSide * h.w * 0.24;
    const addWin = (x: number, y: number) => {
      frames.push({p: [x, y - 0.05, front + 0.005], s: [0.62, 0.56, 0.06], c: '#efe6d6'});
      windows.push({lot: i, p: [x, y, front + 0.04], s: [0.5, 0.44, 0.04]});
      frames.push({p: [x, y - 0.1, front + 0.07], s: [0.7, 0.06, 0.14], c: '#efe6d6'}); // rebord
      shutters.push({p: [x - 0.42, y - 0.04, front + 0.03], s: [0.16, 0.52, 0.05], c: sh});
      shutters.push({p: [x + 0.42, y - 0.04, front + 0.03], s: [0.16, 0.52, 0.05], c: sh});
    };
    addWin(wx, 0.55);
    if (h.floors === 2) {addWin(l.x - 0.5, 1.45); addWin(l.x + 0.5, 1.45);}
    // massifs : buissons + fleurs le long de la façade (côté fenêtre)
    const nb = 2 + Math.floor(r() * 2);
    for (let k = 0; k < nb; k++) {
      const bx = wx + (k - (nb - 1) / 2) * 0.42 + (r() - 0.5) * 0.08;
      const bs = 0.2 + r() * 0.1;
      bushes.push({p: [bx, 0.12 + bs * 0.6, front + 0.3], s: [bs, bs * 0.85, bs], r: [0, r() * 3, 0], c: ['#2f6b55', '#3a7a4f', '#2c5e5a'][k % 3]});
      if (r() < 0.7) flowers.push({p: [bx + (r() - 0.5) * 0.2, 0.12 + bs * 1.2, front + 0.36], s: [0.05, 0.05, 0.05], c: FLOW[Math.floor(r() * FLOW.length)]});
    }
    // allée porte -> trottoir
    paths.push({p: [dx, 0.125, front + YARD / 2], s: [0.5, 0.03, YARD], c: '#7d7f95'});
    // clôture basse avec portillon devant la porte
    if (h.fence) {
      const fz = front + YARD - 0.12;
      for (let x = l.x - LOT_W / 2 + 0.18; x <= l.x + LOT_W / 2 - 0.18; x += 0.24) {
        if (Math.abs(x - dx) < 0.42) continue;
        fence.push({p: [x, 0.12, fz], s: [0.07, 0.34, 0.05], c: '#e9e2d6'});
      }
    }
    if (h.mailbox) mail.push({p: [dx + 0.55 * (h.doorSide > 0 ? -1 : 1), 0.12, front + YARD - 0.3], s: [0.2, 0.62, 0.16], c: '#3d6fb0'});
  });
  return {body, gables, hips, flats, doors, frames, chim, fence, paths, mail, windows, base, shutters, bushes, flowers};
}

export type CityLevels = {
  windowLevel: (n: number) => number;   // 0 éteint … 1 allumé (n = numéro d'habitant)
  lampLevel: (id: number) => number;    // lampadaires secondaires
};

export const CityScene: React.FC<{city: CityT; levels: CityLevels; heroLampId?: number}> = ({city, levels, heroLampId = 0}) => {
  const P = useMemo(() => houseParts(city.lots), [city]);

  const ground = useMemo(() => {
    const blocks: Inst[] = [], lawns: Inst[] = [], dashes: Inst[] = [];
    city.blocks.forEach((b) => {
      blocks.push({p: [b.x, 0, b.z + SIDEWALK / 2 - 0.175], s: [BLOCK_W + 0.7, 0.12, BLOCK_D + SIDEWALK + 0.35], c: PALETTE.sidewalk});
      lawns.push({p: [b.x, 0.12, b.z], s: [BLOCK_W - 0.08, 0.02, BLOCK_D - 0.08], c: PALETTE.grass});
      // pointillés : route devant l'îlot (axe x) et rue transversale à droite (axe z)
      const zr = b.z + BLOCK_D / 2 + SIDEWALK + (PITCH_Z - BLOCK_D - SIDEWALK - 0.35) / 2;
      for (let x = b.x - PITCH_X / 2 + 0.6; x < b.x + PITCH_X / 2; x += 1.4) dashes.push({p: [x, 0.005, zr], s: [0.62, 0.01, 0.09], c: PALETTE.roadLine});
      const xr = b.x + BLOCK_W / 2 + 0.35 + (PITCH_X - BLOCK_W - 0.7) / 2;
      for (let z = b.z - PITCH_Z / 2 + 0.6; z < b.z + PITCH_Z / 2; z += 1.4) dashes.push({p: [xr, 0.005, z], s: [0.09, 0.01, 0.62], c: PALETTE.roadLine});
    });
    return {blocks, lawns, dashes};
  }, [city]);

  const trees = useMemo(() => {
    const tr: Inst[] = [], round: Inst[] = [], cone: Inst[] = [];
    const greens = ['#2f6b55', '#3f7d5a', '#2c5e66'];
    city.trees.forEach((t) => {
      tr.push({p: [t.x, 0.12, t.z], s: [t.s, t.s, t.s], c: '#5a4033'});
      (t.kind === 'round' ? round : cone).push({p: [t.x, 0.12 + 0.5 * t.s, t.z], s: [t.s, t.s, t.s], r: [0, t.x * 3.1, 0], c: greens[t.hue]});
    });
    return {tr, round, cone};
  }, [city]);

  const lamps = useMemo(() => {
    const poles: Inst[] = [], heads: Inst[] = [], arms: Inst[] = [];
    city.lamps.forEach((l) => {
      if (l.id === heroLampId) return;
      poles.push({p: [l.x, 0.12, l.z], s: [1, 1, 1], c: '#2b3147'});
      arms.push({p: [l.x, 2.52, l.z - 0.18], s: [0.08, 0.08, 0.42], c: '#2b3147'});
      heads.push({p: [l.x, 2.38, l.z - 0.36], s: [0.26, 0.16, 0.26], c: '#2b3147'});
    });
    return {poles, heads, arms};
  }, [city, heroLampId]);

  // matériaux (couleur par instance => matériau blanc)
  const M = useMemo(() => ({
    white: toon('#ffffff'),
    flower: new THREE.MeshBasicMaterial({color: '#ffffff'}),
    basic: new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}),
    bulb: new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}),
  }), []);

  // fenêtres : couleur dynamique selon l'occupation (éteinte bleu nuit -> chaude)
  const winMesh = useInstanced(unitBox, M.basic, useMemo(() => P.windows.map((w) => ({p: w.p, s: w.s, c: PALETTE.windowOff})), [P]));
  const off = new THREE.Color(PALETTE.windowOff), on = new THREE.Color(PALETTE.windowOn);
  P.windows.forEach((w, i) => {
    const k = levels.windowLevel(city.lots[w.lot].n);
    winMesh.setColorAt(i, tmpC.copy(off).lerp(on, k).multiplyScalar(1 + 0.6 * k));
  });
  if (winMesh.instanceColor) winMesh.instanceColor.needsUpdate = true;

  // ampoules des lampadaires secondaires
  const bulbItems = useMemo(() => city.lamps.filter((l) => l.id !== heroLampId).map((l) => ({p: [l.x, 2.3, l.z - 0.36] as [number, number, number], s: [0.18, 0.08, 0.18] as [number, number, number], c: '#2e3654', id: l.id})), [city, heroLampId]);
  const bulbMesh = useInstanced(unitBox, M.bulb, bulbItems);
  bulbItems.forEach((b, i) => {
    const k = levels.lampLevel(b.id);
    bulbMesh.setColorAt(i, tmpC.set('#2e3654').lerp(new THREE.Color(PALETTE.warmHot), k).multiplyScalar(1 + k));
  });
  if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true;

  // halos (faux bloom) + flaques de lumière pour les fenêtres et lampadaires allumés
  const glows: React.ReactNode[] = [];
  P.windows.forEach((w, i) => {
    const n = city.lots[w.lot].n;
    const k = levels.windowLevel(n);
    if (k <= 0.01) return;
    glows.push(<sprite key={`wg${i}`} position={[w.p[0], w.p[1] + 0.22, w.p[2] + 0.06]} scale={[1.6 * k + 0.2, 1.4 * k + 0.2, 1]}>
      <spriteMaterial map={radialTex('soft')} color={PALETTE.warm} transparent opacity={0.55 * k} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </sprite>);
    if (w.p[1] < 1) glows.push(<mesh key={`wp${i}`} position={[w.p[0], 0.16, w.p[2] + 0.9]} rotation={[-Math.PI / 2, 0, 0]} scale={[2.2 * k, 1.8 * k, 1]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={radialTex('pool')} color={PALETTE.warm} transparent opacity={0.4 * k} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>);
  });
  bulbItems.forEach((b) => {
    const k = levels.lampLevel(b.id);
    if (k <= 0.01) return;
    glows.push(<sprite key={`lg${b.id}`} position={[b.p[0], b.p[1] - 0.05, b.p[2]]} scale={[1.6, 1.6, 1]}>
      <spriteMaterial map={radialTex('soft')} color={PALETTE.warmHot} transparent opacity={0.8 * k} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </sprite>);
    glows.push(<mesh key={`lp${b.id}`} position={[b.p[0], 0.135, b.p[2] + 0.2]} rotation={[-Math.PI / 2, 0, 0]} scale={[4.2, 4.2, 1]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={radialTex('pool')} color={PALETTE.warm} transparent opacity={0.45 * k} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>);
  });

  const b = city.bounds;
  return (
    <group>
      {/* sol : asphalte sur l'emprise, herbe au-delà */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[600, 600]} />
        <meshToonMaterial color={PALETTE.ground} gradientMap={M.white.gradientMap} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2]} receiveShadow>
        <planeGeometry args={[b.maxX - b.minX, b.maxZ - b.minZ]} />
        <meshToonMaterial color={PALETTE.road} gradientMap={M.white.gradientMap} />
      </mesh>
      <I geo={unitBox} mat={M.white} items={ground.blocks} receive />
      <I geo={unitBox} mat={M.white} items={ground.lawns} receive />
      <I geo={unitBox} mat={M.white} items={ground.dashes} />
      <I geo={unitBox} mat={M.white} items={P.paths} receive />
      <I geo={unitBox} mat={M.white} items={P.base} receive />
      <I geo={unitBox} mat={M.white} items={P.body} cast receive />
      <I geo={unitBox} mat={M.white} items={P.shutters} />
      <I geo={bush} mat={M.white} items={P.bushes} cast receive />
      <I geo={bush} mat={M.flower} items={P.flowers} />
      <I geo={gable} mat={M.white} items={P.gables} cast receive />
      <I geo={hip} mat={M.white} items={P.hips} cast receive />
      <I geo={unitBox} mat={M.white} items={P.flats} cast receive />
      <I geo={unitBox} mat={M.white} items={P.chim} cast />
      <I geo={unitBox} mat={M.white} items={P.doors} />
      <I geo={unitBox} mat={M.white} items={P.frames} />
      <I geo={unitBox} mat={M.white} items={P.fence} cast />
      <I geo={unitBox} mat={M.white} items={P.mail} cast />
      <primitive object={winMesh} />
      <I geo={trunk} mat={M.white} items={trees.tr} cast />
      <I geo={crownRound} mat={M.white} items={trees.round} cast receive />
      <I geo={crownCone} mat={M.white} items={trees.cone} cast receive />
      <I geo={pole} mat={M.white} items={lamps.poles} cast />
      <I geo={unitBox} mat={M.white} items={lamps.arms} />
      <I geo={unitBox} mat={M.white} items={lamps.heads} />
      <primitive object={bulbMesh} />
      {glows}
    </group>
  );
};

// utilitaire pour d'autres composants
export const seeded = (n: number, k: number) => rng(hash(10000, n, k));
export {ROAD};
