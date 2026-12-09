import * as THREE from 'three';
import { TAU, V3, clamp, ease, mobile } from './util.js';

/** Card colours the writer can choose. */
export const PALETTES = {
  red: { a: '#e3455a', b: '#b81f34', ink: '#fff4dc', acc: '#ffd166', list: '#d92f46' },
  green: { a: '#26ad70', b: '#0f6b44', ink: '#fff8e6', acc: '#ffd166', list: '#1a9a60' },
  gold: { a: '#ffecb3', b: '#f2c055', ink: '#5a2a10', acc: '#c8253a', list: '#f6c859' },
  snow: { a: '#ffffff', b: '#dce9fb', ink: '#163a5e', acc: '#e8384f', list: '#eaf2ff' }
};
const CW = 512, CH = 360, FONT = '"Cormorant Garamond",Georgia,serif', HOLE_Y = 46;
const isCJK = ch => /[　-鿿＀-￯]/.test(ch);

function wrap(x, text, maxW) {
  const lines = []; let line = '';
  for (const ch of text) {
    if (ch === '\n') { lines.push(line); line = ''; continue; }
    const test = line + ch;
    if (x.measureText(test).width > maxW && line) {
      const sp = line.lastIndexOf(' ');
      if (!isCJK(ch) && ch !== ' ' && sp > line.length - 14 && sp > 0) { lines.push(line.slice(0, sp)); line = line.slice(sp + 1) + ch; }
      else { lines.push(line); line = ch === ' ' ? '' : ch; }
    } else line = test;
  }
  if (line) lines.push(line); return lines;
}
function sparkle(x, cx, cy, r) { x.beginPath(); x.moveTo(cx, cy - r); x.quadraticCurveTo(cx, cy, cx + r, cy); x.quadraticCurveTo(cx, cy, cx, cy + r); x.quadraticCurveTo(cx, cy, cx - r, cy); x.quadraticCurveTo(cx, cy, cx, cy - r); x.fill(); }
/** Luggage-tag outline: square bottom corners, clipped top corners. */
function tagPath(x, inset) {
  const i = inset, c = 70 - i * .4, r = 22 - i * .3;
  x.beginPath();
  x.moveTo(c + i, i); x.lineTo(CW - c - i, i); x.lineTo(CW - i, c + i);
  x.lineTo(CW - i, CH - r - i); x.quadraticCurveTo(CW - i, CH - i, CW - r - i, CH - i);
  x.lineTo(r + i, CH - i); x.quadraticCurveTo(i, CH - i, i, CH - r - i);
  x.lineTo(i, c + i); x.closePath();
}
function paper(x, P) {
  x.clearRect(0, 0, CW, CH);
  tagPath(x, 6);
  const g = x.createLinearGradient(0, 0, CW * .4, CH); g.addColorStop(0, P.a); g.addColorStop(1, P.b);
  x.fillStyle = g; x.fill();
  // faint paper fibre
  x.save(); x.clip(); x.globalAlpha = .06; x.fillStyle = P.ink;
  for (let k = 0; k < 140; k++) x.fillRect((k * 97) % CW, (k * 53) % CH, 1 + (k % 3), 1);
  x.restore();
  x.save(); x.setLineDash([10, 8]); x.lineWidth = 3; x.strokeStyle = P.acc; x.globalAlpha = .75; tagPath(x, 22); x.stroke(); x.restore();
  // eyelet: punched hole with a metal ring
  x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(CW / 2, HOLE_Y, 12, 0, TAU); x.fill(); x.restore();
  x.lineWidth = 7; x.strokeStyle = '#e9c35a'; x.beginPath(); x.arc(CW / 2, HOLE_Y, 16, 0, TAU); x.stroke();
  x.lineWidth = 2; x.strokeStyle = 'rgba(90,50,0,.45)'; x.beginPath(); x.arc(CW / 2, HOLE_Y, 19.5, 0, TAU); x.stroke();
}
function drawFront(cv, w) {
  const x = cv.getContext('2d'), P = PALETTES[w.color] || PALETTES.red;
  paper(x, P);
  x.fillStyle = P.acc; x.globalAlpha = .9; sparkle(x, 52, CH - 54, 11); sparkle(x, CW - 56, 92, 9); sparkle(x, CW - 82, 114, 5); x.globalAlpha = 1;
  x.fillStyle = P.ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (w.placeholder) {
    x.font = `64px ${FONT}`; x.fillText('+', CW / 2, CH / 2 + 2);
    x.font = `36px ${FONT}`; x.fillText('Write your wish', CW / 2, CH / 2 + 66); return;
  }
  const top = 86, bottom = CH - 86, maxW = CW - 104;
  let size = 46, lines;
  for (; size >= 26; size -= 2) { x.font = `${size}px ${FONT}`; lines = wrap(x, w.text, maxW); if (lines.length * size * 1.32 <= bottom - top) break; }
  const maxLines = Math.floor((bottom - top) / (size * 1.32));
  if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…'; }
  const lh = size * 1.32, y0 = top + (bottom - top - lines.length * lh) / 2 + lh / 2;
  lines.forEach((l, i) => x.fillText(l, CW / 2, y0 + i * lh));
  x.textAlign = 'right'; x.font = `30px ${FONT}`; x.globalAlpha = .92; x.fillText('— ' + w.name, CW - 54, CH - 54); x.globalAlpha = 1;
}
function drawBack(cv, w) {
  const x = cv.getContext('2d'), P = PALETTES[w.color] || PALETTES.red;
  paper(x, P);
  x.save(); x.translate(CW / 2, CH / 2 + 18); x.strokeStyle = P.acc; x.globalAlpha = .55; x.lineWidth = 3;
  for (let k = 0; k < 6; k++) { x.rotate(TAU / 6); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -92); x.moveTo(0, -46); x.lineTo(-18, -66); x.moveTo(0, -46); x.lineTo(18, -66); x.moveTo(0, -72); x.lineTo(-12, -86); x.moveTo(0, -72); x.lineTo(12, -86); x.stroke(); }
  x.restore();
  x.fillStyle = P.ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `64px "Great Vibes",cursive`; x.fillText('Merry Christmas', CW / 2, CH / 2 + 18);
  if (!w.placeholder) { x.font = `28px ${FONT}`; x.globalAlpha = .85; x.fillText('from ' + w.name, CW / 2, CH - 64); x.globalAlpha = 1; }
}

const W = 1.06, H = W * CH / CW, HOLE = (HOLE_Y / CH) * H;
const plane = new THREE.PlaneGeometry(W, H); plane.translate(0, -H / 2 + HOLE, 0); // origin = the eyelet

class Card {
  constructor(w) {
    this.cf = document.createElement('canvas'); this.cf.width = CW; this.cf.height = CH;
    this.cb = document.createElement('canvas'); this.cb.width = CW; this.cb.height = CH;
    this.tf = new THREE.CanvasTexture(this.cf); this.tb = new THREE.CanvasTexture(this.cb);
    [this.tf, this.tb].forEach(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; });
    this.mf = new THREE.MeshBasicMaterial({ map: this.tf, transparent: true, alphaTest: .02, toneMapped: false, color: '#e6e6e6' });
    this.mb = new THREE.MeshBasicMaterial({ map: this.tb, transparent: true, alphaTest: .02, toneMapped: false, color: '#d8d8d8' });
    this.mesh = new THREE.Mesh(plane, this.mf); this.mesh.userData.card = this;
    const back = new THREE.Mesh(plane, this.mb); back.rotation.y = Math.PI; back.userData.card = this; this.mesh.add(back);
    this.lineGeo = new THREE.BufferGeometry(); this.lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 3), 3));
    this.lineMat = new THREE.LineBasicMaterial({ color: '#f2d27a', transparent: true, opacity: .9 });
    this.line = new THREE.Line(this.lineGeo, this.lineMat); this.line.frustumCulled = false;
    this.hover = 0; this.spawn = 0; this.flip = 0; this.ph = Math.random() * TAU; this.len = .22 + Math.random() * .12;
    this.set(w);
  }
  set(w) {
    const key = [w.text, w.name, w.color, !!w.placeholder].join('|'); this.w = w;
    if (key === this.key) return; this.key = key;
    const draw = () => { if (this.key !== key) return; drawFront(this.cf, w); drawBack(this.cb, w); this.tf.needsUpdate = this.tb.needsUpdate = true; };
    draw();
    if (document.fonts) Promise.all([document.fonts.load(`40px "Cormorant Garamond"`, (w.text || 'Write your wish') + (w.name || '') + 'from'), document.fonts.load('40px "Great Vibes"')]).then(draw).catch(() => {});
  }
  dispose() { [this.tf, this.tb, this.mf, this.mb, this.lineGeo, this.lineMat].forEach(o => o.dispose()); }
}

const _t = new V3(), _tq = new THREE.Quaternion(), _hq = new THREE.Quaternion(), _sw = new THREE.Quaternion(), _e = new THREE.Euler(), Z = new V3(0, 0, 1), YAX = new V3(0, 1, 0);
const _a = new V3(), _h = new V3(), _mid = new V3(), _fq = new THREE.Quaternion();

/** All wish tags: hanging on threads when the tree is closed, floating towards you when it is open. */
export class CardLayer {
  constructor(scene, camera, tree) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.camera = camera; this.tree = tree; this.cards = new Map(); this.order = []; this.max = mobile ? 24 : 36;
  }
  meshes() { return this.order.map(c => c.mesh); }
  /** Returns cards newly created this call. */
  set(list) {
    const want = list.slice(-this.max);
    for (let i = want.length; i < 4; i++) want.push({ id: 'ph' + i, placeholder: true, color: 'gold', text: '', name: '' });
    const keep = new Set(want.map(w => w.id)), fresh = [];
    for (const [id, c] of this.cards) if (!keep.has(id)) { this.group.remove(c.mesh, c.line); c.dispose(); this.cards.delete(id); }
    want.forEach(w => {
      let c = this.cards.get(w.id);
      if (!c) { c = new Card(w); this.cards.set(w.id, c); this.group.add(c.mesh, c.line); fresh.push(c); }
      else c.set(w);
    });
    this.order = want.map(w => this.cards.get(w.id));
    return fresh;
  }
  spawnFromCamera(c) { c.mesh.position.copy(this.camera.position).add(new V3(0, 0, -2.2).applyQuaternion(this.camera.quaternion)); c.mesh.quaternion.copy(this.camera.quaternion); c.spawn = 1; c.placed = true; }
  spawnFromSky(c) { c.mesh.position.set((Math.random() - .5) * 6, 16, (Math.random() - .5) * 6); c.spawn = .7; c.placed = true; }
  update(dt, g, orbit, time, hovered) {
    const N = this.order.length;
    this.order.forEach((c, i) => {
      const an = this.tree.anchor(i), out = new V3(Math.cos(an.a), 0, Math.sin(an.a));
      _a.copy(an.p);
      // pendulum: swing forward/back and side to side around the thread's knot
      const sx = Math.sin(time * 1.15 + c.ph) * .09, sz = Math.sin(time * 1.4 + c.ph * 2.1) * .11;
      _hq.setFromUnitVectors(Z, out); _sw.setFromEuler(_e.set(sx, 0, sz)); _hq.multiply(_sw);
      // the tag rests a little outwards on the boughs below, so the thread leans out from the knot
      const hang = _t.set(0, -c.len, 0).applyQuaternion(_hq).add(_a).addScaledVector(out, .42);
      const e = ease(clamp((g - .12 - (i % 6) * .035) / .62, 0, 1));
      const oa = i / Math.max(N, 1) * TAU + orbit * .05, orad = 5.4 + (i % 2) * 1.1;
      const ox = Math.cos(oa) * orad, oy = 2.3 + ((i * .382) % 1) * 4.8 + Math.sin(time * .8 + c.ph) * .15, oz = Math.sin(oa) * orad;
      _h.set(ox, oy, oz).lerp(hang, 1 - e).addScaledVector(YAX, Math.sin(Math.PI * e) * .6);
      _tq.slerpQuaternions(_hq, this.camera.quaternion, e);
      if (c.flip > 0) { c.flip = Math.max(0, c.flip - dt * 1.6); _fq.setFromAxisAngle(YAX, ease(1 - c.flip) * TAU); _tq.multiply(_fq); }
      if (!c.placed) { c.mesh.position.copy(_h); c.mesh.quaternion.copy(_tq); c.placed = true; }
      const k = c.spawn > 0 ? 2.2 : 10; c.spawn = Math.max(0, c.spawn - dt * .55);
      const f = 1 - Math.exp(-dt * k);
      c.mesh.position.lerp(_h, f); c.mesh.quaternion.slerp(_tq, c.flip > 0 ? 1 : f);
      c.hover += ((c === hovered ? 1 : 0) - c.hover) * (1 - Math.exp(-dt * 12));
      c.mesh.scale.setScalar((.88 + e * .62) * (1 + c.hover * .2) * (1 + c.spawn * .6));
      const b = .9 + c.hover * .1; c.mf.color.setRGB(b, b, b);
      const front = e > .5; if (c.mf.depthTest === front) { c.mf.depthTest = c.mb.depthTest = !front; c.mesh.renderOrder = front ? 10 : 0; }
      // thread from the branch knot down to the eyelet, with a little sag
      const vis = 1 - clamp(e * 3 + c.spawn * 2, 0, 1);
      c.line.visible = vis > .02; c.lineMat.opacity = .9 * vis;
      if (c.line.visible) {
        const arr = c.lineGeo.attributes.position.array, P = c.mesh.position;
        for (let s = 0; s <= 8; s++) {
          const u = s / 8; _mid.lerpVectors(_a, P, u); _mid.y -= Math.sin(Math.PI * u) * .03;
          arr[s * 3] = _mid.x; arr[s * 3 + 1] = _mid.y; arr[s * 3 + 2] = _mid.z;
        }
        c.lineGeo.attributes.position.needsUpdate = true;
      }
    });
  }
}
