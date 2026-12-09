import * as THREE from 'three';

/**
 * Every look of the tree is one entry here. Colours are written as you would see them
 * on screen (sRGB hex); three.js converts them. To add a style, copy an entry and change it.
 */
export const THEMES = [
  {
    id: 'classic', name: 'Classic Christmas', short: 'Classic', tagline: 'Hang your wish on the tree',
    needles: ['#075a2a', '#087a38', '#0a9446', '#10ad52', '#12c25e', '#066a30', '#0b9040'],
    tip: '#d8f2e4', tipRate: .08, tipMix: .35,
    bark: ['#4a2e1c', '#5a3722', '#3d2616'],
    core: '#05200f', foliageEmissive: '#04361a',
    ornaments: [['#e2263c', 5], ['#ffc83d', 4], ['#e9eef5', 2], ['#2f7bff', 1.4], ['#ff5fa8', 1], ['#9b4dff', .7], ['#21d3a8', .8]],
    caps: ['#ffd166', '#e9eef5'],
    gifts: ['#e8384f', '#1aa564', '#f6f2e8', '#ffc83d', '#2f7bff', '#ff6fa8', '#8f4dff'],
    giftRibbons: ['#ffd166', '#f7f7ff', '#d8233a'],
    canes: '#ffffff',
    garland: ['#fff1c4', '#ffd36b', '#ffc04a'],
    fairy: ['#ff4d64', '#ffd36b', '#62f0ff', '#8dff9e', '#ff8ad4', '#fff1c4', '#b48bff'],
    ribbon: { color: '#ffe08a', emissive: '#ffae1f', intensity: 1.9 },
    star: { color: '#ffe48f', emissive: '#ffb300', halo: '#ffd27a' },
    heart: '#ffb54a', pool: '#ffb060', skirt: '#b5192f', trim: '#ffd166',
    sky: { top: '#162745', mid: '#274b6f', hor: '#4b7b95' },
    aurora: { a: '#76ffda', b: '#bb99ff', c: '#ffa0da', k: 1.15 },
    stars: 1, fog: '#0b2140', fogD: .0105, ground: '#7f9cc2', mtn: '#ffffff',
    snow: { color: '#dbe8ff', dir: 1, speed: 1, size: 1, flicker: 0 },
    exposure: .95, bloom: .62
  },
  {
    id: 'ember', name: 'Ember', short: 'Ember', tagline: 'Wishes glowing in the embers',
    needles: ['#0d2b20', '#123826', '#18452d', '#1d5235', '#0a2219', '#14402a'],
    tip: '#ff6a1f', tipRate: .07, tipMix: .4,
    bark: ['#1e1414', '#2a1a16', '#140d0d'],
    core: '#040c08', foliageEmissive: '#1a0700',
    ornaments: [['#b3122a', 5], ['#ffb52e', 5], ['#1a1418', 3], ['#c8742b', 2], ['#ff4a1a', 1.5]],
    caps: ['#c99a2e', '#3a2a22'],
    gifts: ['#1b1416', '#8e0f22', '#c99a2e', '#3a0b10', '#2a2a2e'],
    giftRibbons: ['#ffcc55', '#ff5a1f', '#c99a2e'],
    canes: '#ffb347',
    garland: ['#ffb347', '#ff7a1f', '#ffd27a'],
    fairy: ['#ff3d1f', '#ff8a1f', '#ffd27a', '#ff5a3d', '#ffb347'],
    ribbon: { color: '#ffb347', emissive: '#ff4a12', intensity: 2.4 },
    star: { color: '#ff9a3d', emissive: '#ff3a00', halo: '#ff6a2a' },
    heart: '#ff5a1f', pool: '#ff4a12', skirt: '#1a0d0d', trim: '#c99a2e',
    sky: { top: '#1c0a0e', mid: '#4d1616', hor: '#a3401c' },
    aurora: { a: '#ff8a3a', b: '#ff3a3a', c: '#ffcc66', k: .7 },
    stars: .35, fog: '#230d0b', fogD: .012, ground: '#3b2c2e', mtn: '#8a5050',
    snow: { color: '#ff9a4a', dir: -1, speed: .55, size: .75, flicker: 1 },
    exposure: 1, bloom: .68
  },
  {
    id: 'magic', name: 'Magic Night', short: 'Magic', tagline: 'A magic night of candles and letters',
    needles: ['#0b3b2c', '#0f4d38', '#135c43', '#0a3226', '#16694c'],
    tip: '#eef6ff', tipRate: .18, tipMix: .25,
    bark: ['#2e2220', '#3a2a24', '#241a18'],
    core: '#03140d', foliageEmissive: '#02140e',
    ornaments: [['#7a1224', 4], ['#e8b84a', 4], ['#cfd8e3', 3], ['#1d7a4f', 2], ['#23408f', 2]],
    caps: ['#e8b84a', '#cfd8e3'],
    gifts: ['#5c0f1d', '#e8b84a', '#1d4d3a', '#24346e', '#e9e2d0'],
    giftRibbons: ['#e8b84a', '#cfd8e3', '#7a1224'],
    canes: '#dfe9ff',
    garland: ['#ffe3a3', '#ffcf73', '#fff4d6'],
    fairy: ['#ffe3a3', '#a9d8ff', '#fff4d6', '#ffcf73'],
    ribbon: { color: '#d6ecff', emissive: '#5aa0ff', intensity: 1.35 },
    star: { color: '#f4f8ff', emissive: '#9fd0ff', halo: '#bfe0ff' },
    heart: '#ffcf80', pool: '#ffcf80', skirt: '#4a0d18', trim: '#e8b84a',
    sky: { top: '#0e0c2a', mid: '#26235a', hor: '#5a4f8f' },
    aurora: { a: '#9fe6ff', b: '#b49cff', c: '#ffe6b0', k: .55 },
    stars: 1.3, fog: '#15133a', fogD: .011, ground: '#5e6390', mtn: '#8a86b8',
    snow: { color: '#fff0c0', dir: 1, speed: .4, size: 1.2, flicker: .6 },
    exposure: .88, bloom: .6
  }
];

const C = h => new THREE.Color(h);

/** Flatten a theme into the numbers and colours the scene blends between. */
export function themeVals(th) {
  return {
    skyTop: C(th.sky.top), skyMid: C(th.sky.mid), skyHor: C(th.sky.hor),
    auA: C(th.aurora.a), auB: C(th.aurora.b), auC: C(th.aurora.c), auK: th.aurora.k,
    stars: th.stars, fog: C(th.fog), fogD: th.fogD, ground: C(th.ground), mtn: C(th.mtn),
    snow: C(th.snow.color), snowDir: th.snow.dir, snowSpeed: th.snow.speed, snowSize: th.snow.size, flicker: th.snow.flicker,
    exposure: th.exposure, bloom: th.bloom, pool: C(th.pool), heart: C(th.heart),
    ribbonCol: C(th.ribbon.color), ribbonEm: C(th.ribbon.emissive), ribbonI: th.ribbon.intensity,
    starCol: C(th.star.color), starEm: C(th.star.emissive), halo: C(th.star.halo),
    skirt: C(th.skirt), trim: C(th.trim), core: C(th.core), foliageEm: C(th.foliageEmissive),
    magic: th.id === 'magic' ? 1 : 0
  };
}
export function cloneVals(v) { const o = {}; for (const k in v) o[k] = v[k].isColor ? v[k].clone() : v[k]; return o; }
export function lerpVals(out, a, b, t) {
  for (const k in a) {
    if (a[k].isColor) (out[k] ||= new THREE.Color()).lerpColors(a[k], b[k], t);
    else out[k] = a[k] + (b[k] - a[k]) * t;
  }
  return out;
}
export const themeIndex = id => Math.max(0, THEMES.findIndex(t => t.id === (id === 'dragon' ? 'ember' : id)));   // 'dragon' is the old name of 'ember'
