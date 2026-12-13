// Vidéo promo verticale du live « Le peintre de Londres » (1080×1920, 30 i/s).
// Entrée : un fichier JSON de montage (projects/ville-10000/promo/videos/*.json) passé en props :
//   plans       morceaux des images du live (rush), vitesse, caméra par clés
//   textes      titres qui claquent, karaoké, étapes, ruban, badge LIVE, champ de commentaire, flèche, chrono, affiche finale
//   transitions pinceau / rideau / flash (la coupe entre deux plans est cachée dessous)
//   eclats      éclaboussures + étincelles (à l'écran) ; impacts = secousses de caméra
//   musique, sons (SFX), voix (répliques du gentleman) : la musique baisse sous la voix
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Audio, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig, continueRender, delayRender} from 'remotion';
import {Cle, Impact, transformDe, vueFinale} from './camera';
import {Affiche, C, Chrono, ChampMoi, Etape, Fleche, Karaoke, Live, Ruban, Slam} from './Elements';
import {Eclat, Eclats, Flash, Pinceau, Rideau} from './Effets';

export type Plan = {de: number; a: number; rush: number; vitesse?: number; cam: Cle[]; flou?: number};
type Base = {de: number; a: number};
export type Texte = Base & (
  | {type: 'slam'; lignes: string[]; temps?: number[]; y: number; x?: number; taille?: number | number[]; rot?: number; fond?: string | string[]; italique?: boolean; rayons?: boolean}
  | {type: 'karaoke'; mots: [string, number][]; y: number; taille?: number; or?: string[]}
  | {type: 'etape'; n: number; texte: string; y: number; or?: string[]}
  | {type: 'ruban'; texte: string; y: number; taille?: number; largeur?: number; rot?: number}
  | {type: 'live'; x: number; y: number; taille?: number; texte?: string}
  | {type: 'chat'; y: number; mot?: string}
  | {type: 'fleche'; x1: number; y1: number; x2: number; y2: number; courbe?: number}
  | {type: 'chrono'; x: number; y: number; secondes: number}
  | {type: 'affiche'; surtitre?: string; titre?: string[]; sous?: string; appel?: string; bas?: string}
);
export type Son = {src: string; at: number; vol?: number; dur?: number};
export type PromoProps = {
  rush: string; duree: number; bpm: number; pulseDe?: number; pulseA?: number;
  musique?: string; volMusique?: number;
  plans: Plan[]; textes: Texte[]; transitions?: {type: 'pinceau' | 'rideau' | 'flash'; at: number}[];
  eclats?: Eclat[]; impacts?: Impact[]; sons?: Son[]; voix?: Son[];
};

export const promoDefaults: PromoProps = {
  rush: 'promo/rush.mp4', duree: 6, bpm: 128,
  plans: [{de: 0, a: 6, rush: 6, cam: [[0, 1.9, 730, 1145, -2], [6, 2.4, 730, 1100, 1]]}],
  textes: [{type: 'slam', de: 0.1, a: 3, lignes: ['PSST !'], y: 420, taille: 240, rayons: true}],
};

function useFonts() {
  const [h] = useState(() => delayRender('polices'));
  useEffect(() => {
    Promise.all(['900 100px "Playfair Display"', 'italic 900 100px "Playfair Display"', 'italic 700 100px "Playfair Display"', '400 100px Anton']
      .map((f) => document.fonts.load(f))).then(() => continueRender(h)).catch(() => continueRender(h));
  }, [h]);
}

const PlanRush: React.FC<{p: Plan; rush: string; mouv: Parameters<typeof vueFinale>[3]}> = ({p, rush, mouv}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const lt = f / fps, t = p.de + lt;
  const v = vueFinale(p.cam, lt, t, mouv);
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: C.nuit}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transformOrigin: '0 0', transform: transformDe(v),
        filter: p.flou ? `blur(${p.flou}px)` : undefined}}>
        <OffthreadVideo src={staticFile(rush)} startFrom={Math.round(p.rush * fps)} playbackRate={p.vitesse ?? 1} muted
          style={{width: 1080, height: 1920}} />
      </div>
    </AbsoluteFill>
  );
};

export const PromoAtelier: React.FC<PromoProps> = (props) => {
  useFonts();
  const f = useCurrentFrame();
  const {fps: FPS} = useVideoConfig();
  const t = f / FPS;
  const beat = 60 / props.bpm;
  const mouv = {bpm: props.bpm, pulseDe: props.pulseDe ?? 0, pulseA: props.pulseA ?? 0, impacts: props.impacts ?? []};
  const voix = props.voix ?? [];
  const volMusique = (fr: number) => {
    const tt = fr / FPS;
    let duck = 1;
    for (const v of voix) {
      const d = v.dur ?? 2;
      const k = Math.min(1, Math.max(0, Math.min((tt - (v.at - 0.12)) / 0.12, (v.at + d + 0.15 - tt) / 0.2)));
      duck = Math.min(duck, 1 - 0.55 * k);
    }
    return (props.volMusique ?? 0.7) * duck;
  };
  return (
    <AbsoluteFill style={{background: C.nuit}}>
      {props.plans.map((p, i) => (
        <Sequence key={i} from={Math.round(p.de * FPS)} durationInFrames={Math.max(1, Math.round((p.a - p.de) * FPS))}>
          <PlanRush p={p} rush={props.rush} mouv={mouv} />
        </Sequence>
      ))}
      {/* vignette d'atelier + voile sombre en haut (les titres y sont posés : lisibles sur n'importe quelle image) */}
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(10,4,14,0.55) 100%)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(12,4,18,0.62) 0%, rgba(12,4,18,0.45) 18%, rgba(12,4,18,0) 36%)'}} />
      {props.textes.map((x, i) => {
        switch (x.type) {
          case 'slam': return <Slam key={i} t={t} {...x} />;
          case 'karaoke': return <Karaoke key={i} t={t} {...x} />;
          case 'etape': return <Etape key={i} t={t} {...x} />;
          case 'ruban': return <Ruban key={i} t={t} {...x} />;
          case 'live': return <Live key={i} t={t} {...x} />;
          case 'chat': return <ChampMoi key={i} t={t} {...x} />;
          case 'fleche': return <Fleche key={i} t={t} {...x} />;
          case 'chrono': return <Chrono key={i} t={t} {...x} />;
          case 'affiche': return <Affiche key={i} t={t} beat={beat} {...x} />;
          default: return null;
        }
      })}
      <Eclats t={t} eclats={props.eclats ?? []} />
      {(props.transitions ?? []).map((x, i) =>
        x.type === 'pinceau' ? <Pinceau key={i} t={t} at={x.at} /> : x.type === 'rideau' ? <Rideau key={i} t={t} at={x.at} /> : <Flash key={i} t={t} at={x.at} />)}
      {props.musique ? <Audio src={staticFile(props.musique)} volume={volMusique} /> : null}
      {[...(props.sons ?? []), ...voix].map((s, i) => (
        <Sequence key={`a${i}`} from={Math.max(0, Math.round(s.at * FPS))}>
          <Audio src={staticFile(s.src)} volume={s.vol ?? 0.8} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
