import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const V3 = THREE.Vector3;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
export const col = h => new THREE.Color(h);
export const mobile = matchMedia('(max-width: 700px), (pointer: coarse)').matches;
export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Quality factor: fewer particles on phones. */
export const Q = mobile ? 0.6 : 1;

/** Small deterministic PRNG (mulberry32), so the tree looks the same on every visit. */
export function rng(seed) {
  let s = seed | 0;
  return () => {
    s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function rotY(v, a) {
  const c = Math.cos(a), s = Math.sin(a), x = v.x, z = v.z;
  v.x = c * x - s * z; v.z = s * x + c * z; return v;
}

/** Weighted palette [[hex, weight], ...] -> flat array to pick from. */
export function bag(pal) {
  const out = [];
  pal.forEach(([h, w]) => { for (let k = 0; k < Math.max(1, Math.round(w * 10)); k++) out.push(h); });
  return out;
}

export function glowTexture(inner = 'rgba(255,240,200,1)', mid = 'rgba(255,214,120,.55)', outer = 'rgba(255,170,60,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(0.25, mid); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export const NOISE = `
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p*=2.03;a*=.5;}return v;}`;

/** Give every vertex a flat colour attribute so geometries can be merged with vertex colours. */
export function paint(g, c) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
