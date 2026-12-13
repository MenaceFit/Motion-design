// La toile du chevalet : peinture en étapes du portrait (atlas du serveur) ou d'une image simple (monogramme, invitation),
// en WebGL 1 (rapide, compatible OBS / LIVE Studio). Même rendu que le mur de la ville 3D : papier -> croquis -> encre
// -> couleurs à la bombe -> liseré + halo néon ; effacement au rouleau avec coulures.
import React, {useEffect, useLayoutEffect, useRef} from 'react';

const VERT = `attribute vec2 p; varying vec2 vUv; void main(){ vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMap; uniform float uAtlas; uniform float uReveal; uniform float uPaper; uniform float uSketch; uniform float uInk;
uniform float uColor; uniform float uGlow; uniform float uErase; uniform float uTime;
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
vec3 s2l(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 l2s(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main(){
  float colx = floor(vUv.x * 46.0);
  float drip = hash(vec2(colx, 3.0)) * 0.10 * smoothstep(0.0, 0.4, uErase);
  float eFront = uErase * 1.2;
  float buffed = smoothstep(eFront - 0.01, eFront + 0.01, (1.0 - vUv.y) - drip + (noise(vUv * 14.0) - 0.5) * 0.04);
  vec3 c; float a;
  if (uAtlas > 0.5) {
    vec4 col = texture2D(uMap, vec2(vUv.x * 0.5, vUv.y));
    vec4 m = texture2D(uMap, vec2(0.5 + vUv.x * 0.5, vUv.y));
    float d = (m.b * 255.0 - 128.0) * 0.5;
    float inside = clamp(d + 0.5, 0.0, 1.0);
    float oPaper = noise(vUv * 6.0) * 0.8;
    float oSketch = clamp(noise(vUv * 7.0) * 0.5 + (1.0 - vUv.y) * 0.5, 0.0, 1.0);
    float oInk = clamp(length(vUv - 0.5) * 1.7 + (noise(vUv * 5.0) - 0.5) * 0.25, 0.0, 1.0);
    float band = floor((1.0 - vUv.y) * 10.0);
    float xr = mod(band, 2.0) < 0.5 ? vUv.x : 1.0 - vUv.x;
    float oCol = (band + xr) / 10.0 + (noise(vUv * 22.0) - 0.5) * 0.03;
    float paper = smoothstep(oPaper - 0.05, oPaper + 0.05, uPaper * 1.1);
    float drawn = smoothstep(oSketch - 0.012, oSketch + 0.012, uSketch * 1.04);
    float inked = smoothstep(oInk - 0.02, oInk + 0.02, uInk * 1.05);
    float colored = smoothstep(oCol - 0.006, oCol + 0.006, uColor * 1.04);
    vec3 PAPER = s2l(vec3(0.97, 0.95, 0.90)), INK = s2l(vec3(0.08, 0.06, 0.14)), NEON = s2l(vec3(0.49, 1.0, 0.54));
    c = PAPER;
    c = mix(c, INK, inked * step(0.5, m.g) * (1.0 - colored));
    c = mix(c, s2l(col.rgb), colored);
    c = mix(c, INK, step(0.5, m.r) * drawn * (1.0 - 0.2 * colored));
    float halo = smoothstep(oCol - 0.035, oCol, uColor * 1.04) * (1.0 - colored) * step(0.82, hash(floor(vUv * 300.0) + floor(uTime * 24.0)));
    c = mix(c, s2l(col.rgb), halo * 0.9);
    float ring = clamp(d + 7.5, 0.0, 1.0) * (1.0 - inside);
    float outline = clamp(d + 10.5, 0.0, 1.0) * (1.0 - clamp(d + 7.5, 0.0, 1.0));
    c = mix(c, PAPER, ring); c = mix(c, INK, outline);
    float shapeA = max(inside, max(ring, outline)) * paper;
    float g = uGlow * (0.85 + 0.15 * sin(uTime * 6.0)) * exp(-max(0.0, -(d + 10.5)) / 18.0) * (1.0 - clamp(d + 10.5, 0.0, 1.0));
    c = mix(c, NEON, g * (1.0 - shapeA));
    a = max(shapeA, g) * buffed;
  } else {
    float band = floor((1.0 - vUv.y) * 9.0);
    float xr = mod(band, 2.0) < 0.5 ? vUv.x : 1.0 - vUv.x;
    float order = (band + xr) / 9.0 + (noise(vUv * 22.0) - 0.5) * 0.03;
    float front = uReveal * 1.04;
    float painted = smoothstep(order - 0.006, order + 0.006, front);
    float halo = smoothstep(order - 0.035, order, front) * (1.0 - painted);
    float speck = step(0.82, hash(floor(vUv * 300.0) + floor(uTime * 24.0)));
    vec4 tex = texture2D(uMap, vUv);
    a = max(painted, halo * speck * 0.9) * buffed * tex.a;
    c = s2l(mix(tex.rgb * 0.75, tex.rgb, painted));
  }
  if (a < 0.01) discard;
  gl_FragColor = vec4(l2s(c) * a, a);
}`;

export type ToileProps = {source: TexImageSource | null; atlas: boolean; reveal: number; glow: number; erase: number; time: number; size: number};
const stages = (r: number) => {const c = (v: number) => Math.min(1, Math.max(0, v)); return [c(r / 0.06), c((r - 0.04) / 0.30), c((r - 0.34) / 0.21), c((r - 0.55) / 0.45)];};

type GLState = {gl: WebGLRenderingContext; prog: WebGLProgram; tex: WebGLTexture | null; src: TexImageSource | null; u: Record<string, WebGLUniformLocation | null>};

export const Toile: React.FC<ToileProps> = ({source, atlas, reveal, glow, erase, time, size}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const st = useRef<GLState | null>(null);
  useEffect(() => {
    const gl = ref.current?.getContext('webgl', {premultipliedAlpha: true, alpha: true, antialias: true, preserveDrawingBuffer: false});
    if (!gl) return;
    const sh = (type: number, src: string) => {const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s;};
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u: GLState['u'] = {};
    for (const n of ['uMap', 'uAtlas', 'uReveal', 'uPaper', 'uSketch', 'uInk', 'uColor', 'uGlow', 'uErase', 'uTime']) u[n] = gl.getUniformLocation(prog, n);
    st.current = {gl, prog, tex: null, src: null, u};
    return () => {if (st.current?.tex) gl.deleteTexture(st.current.tex); gl.deleteBuffer(buf); gl.deleteProgram(prog); st.current = null;};
  }, []);
  useLayoutEffect(() => {
    const s = st.current; if (!s) return;
    const {gl, u} = s;
    if (s.src !== source) {           // nouvelle image : nouvelle texture, l'ancienne est libérée tout de suite (contexte à nous seuls)
      if (s.tex) gl.deleteTexture(s.tex);
      s.tex = null; s.src = source;
      if (source) {
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); // couches brutes de l'atlas
        try {gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);} catch {/* image pas encore prête */}
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        s.tex = t;
      }
    }
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (!s.tex) return;
    const [paper, sketch, ink, color] = stages(atlas ? reveal : 0);
    gl.uniform1i(u.uMap, 0); gl.uniform1f(u.uAtlas, atlas ? 1 : 0); gl.uniform1f(u.uReveal, reveal);
    gl.uniform1f(u.uPaper, paper); gl.uniform1f(u.uSketch, sketch); gl.uniform1f(u.uInk, ink); gl.uniform1f(u.uColor, color);
    gl.uniform1f(u.uGlow, glow); gl.uniform1f(u.uErase, erase); gl.uniform1f(u.uTime, time);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  });
  return <canvas ref={ref} width={640} height={640} style={{width: size, height: size, display: 'block'}} />;
};

/** Point visé par le pinceau (coordonnées 0..1 de la toile, y vers le bas) : croquis en gribouillis, encre en spirale, couleurs en zigzag. */
export function brushUV(reveal: number, atlas: boolean): [number, number] {
  const r = 0.44;
  if (!atlas) return zigzag(reveal, 9);
  if (reveal < 0.34) {const k = Math.max(0, (reveal - 0.04) / 0.30); return [0.5 + Math.sin(k * 38) * r * 0.75, 0.5 - (0.38 - 0.76 * k)];}
  if (reveal < 0.55) {const k = (reveal - 0.34) / 0.21, a = k * Math.PI * 8; return [0.5 + Math.cos(a) * k * r, 0.5 - Math.sin(a) * k * r];}
  return zigzag((reveal - 0.55) / 0.45, 10);
}
function zigzag(t: number, rows: number): [number, number] {
  const r = Math.min(0.999, Math.max(0, t));
  const band = Math.floor(r * rows), xr = r * rows - band;
  return [band % 2 === 0 ? xr : 1 - xr, (band + 0.5) / rows];
}
