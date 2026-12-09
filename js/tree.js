import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEMES } from './themes.js';
import { TAU, V3, Q, mobile, clamp, ease, rng, rotY, bag, col, glowTexture, paint } from './util.js';

const H0 = 0.62, TH = 6.7, R = 2.8, STAR_Y = H0 + TH + .32;
/** Smooth outline of the tree: radius at height fraction t (0 bottom .. 1 top). */
const env = t => (R * Math.pow(1 - t, 1.02) + .06);
function treePoint(t, a, depth = 1) { const r = env(t) * depth; return new V3(Math.cos(a) * r, H0 + t * TH, Math.sin(a) * r); }

const Z = new V3(0, 0, 1), Y = new V3(0, 1, 0);
const _p = new V3(), _o = new V3(), _s = new V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qo = new THREE.Quaternion(), _m = new THREE.Matrix4();

/**
 * An instanced group of tree parts that can fly apart ("open") and fly home.
 * Each item knows its home pose, a scatter point in the air, and one colour per theme.
 */
class Swarm {
  constructor(geo, mat, items, themeIdx) {
    this.items = items; this.last = -1; this.mt = 1;
    const n = items.length, m = this.mesh = new THREE.InstancedMesh(geo, mat, n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false;
    this.cols = THEMES.map((_, ti) => { const a = new Float32Array(n * 3); items.forEach((it, i) => { const c = it.cols[ti]; a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }); return a; });
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cols[themeIdx]), 3);
  }
  setTheme(i) { this.from = this.mesh.instanceColor.array.slice(); this.to = this.cols[i]; this.mt = 0; }
  update(g, orbit, time, dt) {
    if (this.mt < 1) {
      this.mt = Math.min(1, this.mt + dt / 1.1);
      const e = ease(this.mt), A = this.mesh.instanceColor.array, F = this.from, T = this.to;
      for (let k = 0; k < A.length; k++) A[k] = F[k] + (T[k] - F[k]) * e;
      this.mesh.instanceColor.needsUpdate = true;
    }
    if (g === 0 && this.last === 0) return; this.last = g;
    const its = this.items, m = this.mesh;
    for (let i = 0; i < its.length; i++) {
      const it = its[i], e = ease(clamp((g - it.d * .42) / .58, 0, 1));
      if (e === 0) _m.compose(it.home, it.q, it.s);
      else {
        _o.copy(it.scatter); rotY(_o, orbit * .035 * it.dir);
        _p.lerpVectors(it.home, _o, e); rotY(_p, e * (1 - e) * 2.6 * it.dir);
        _p.y += Math.sin(Math.PI * e) * .9 + e * Math.sin(time * .7 + it.ph) * .22;
        _q2.setFromAxisAngle(it.axis, it.ph * 4 + orbit * it.spin);
        _qo.multiplyQuaternions(it.q, _q2); _q.slerpQuaternions(it.q, _qo, e);
        _s.copy(it.s).multiplyScalar(1 + e * it.grow);
        _m.compose(_p, _q, _s);
      }
      m.setMatrixAt(i, _m);
    }
    m.instanceMatrix.needsUpdate = true;
  }
}

export function buildTree(themeIdx) {
  const rnd = rng(20261225);
  const group = new THREE.Group(), swarms = [];
  const themed = fn => THEMES.map(fn);

  function scatterPoint(low) {
    const th = rnd() * TAU, ph = Math.acos(2 * rnd() - 1), rad = (low ? 2.8 : 3.2) + Math.pow(rnd(), .8) * (low ? 3.6 : 5.6);
    const p = new V3(Math.sin(ph) * Math.cos(th) * rad, (low ? 2.0 : 4.3) + Math.cos(ph) * rad * (low ? .4 : .7), Math.sin(ph) * Math.sin(th) * rad);
    p.y = Math.max(p.y, .45); return p;
  }
  const item = (home, q, s, cols, t, opt = {}) => ({
    home, q, s, cols, scatter: scatterPoint(opt.low), d: clamp(.55 * rnd() + .45 * (1 - t), 0, 1),
    dir: rnd() < .5 ? -1 : 1, ph: rnd() * TAU, axis: new V3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), spin: .25 + rnd() * .8, grow: opt.grow || 0
  });

  /* trunk, skirt, dark inner volume */
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5a3722', roughness: .9 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.05, .4, TH * .96 + .6, 14), trunkMat);
  trunk.position.y = (TH * .96 + .6) / 2; group.add(trunk);
  const skirtMat = new THREE.MeshStandardMaterial({ color: '#b5192f', roughness: .7, emissive: '#3a0610', emissiveIntensity: .4 });
  const skirt = new THREE.Mesh(new THREE.CircleGeometry(1.75, 72), skirtMat); skirt.rotation.x = -Math.PI / 2; skirt.position.y = .03; group.add(skirt);
  const trimMat = new THREE.MeshStandardMaterial({ color: '#ffd166', metalness: .8, roughness: .3, emissive: '#8a5a00', emissiveIntensity: .5 });
  const trim = new THREE.Mesh(new THREE.RingGeometry(1.68, 1.8, 72), trimMat); trim.rotation.x = -Math.PI / 2; trim.position.y = .035; group.add(trim);
  const coreMat = new THREE.MeshStandardMaterial({ color: '#0a3a20', roughness: 1, envMapIntensity: 0 });
  const core = new THREE.Mesh(new THREE.ConeGeometry(R * .62, TH * .93, 40, 1), coreMat);
  core.position.y = H0 + TH * .5; group.add(core);

  /* boughs: whorls of branches growing out of the trunk, drooping, then curling up at the tip */
  const WH = mobile ? 10 : 13, boughs = [];
  for (let k = 0; k < WH; k++) {
    const t = .02 + (k / (WH - 1)) * .9 + (rnd() - .5) * .012;
    const nb = Math.round((6 + 11 * (1 - t)) * (mobile ? .8 : 1));
    for (let b = 0; b < nb; b++) {
      const a = b / nb * TAU + k * 2.4 + (rnd() - .5) * .35, ti = t + (rnd() - .5) * .03;
      const L = Math.max(.35, env(ti) * (.92 + rnd() * .14) - .05);
      const droop = .2 + .28 * (1 - ti) + rnd() * .08;
      const dir = new V3(Math.cos(a), -droop, Math.sin(a)).normalize();
      const base = new V3(Math.cos(a) * .08, H0 + ti * TH, Math.sin(a) * .08);
      boughs.push({ k, t: ti, a, L, dir, base, at: s => base.clone().addScaledVector(dir, s * L).add(new V3(0, s * s * L * .2, 0)) });
    }
  }
  const boughGeo = new THREE.CylinderGeometry(.35, 1, 1, 5, 1, true); boughGeo.rotateX(Math.PI / 2); boughGeo.translate(0, 0, .5);
  const barkCols = () => themed(th => col(th.bark[Math.floor(rnd() * th.bark.length)]));
  const boughItems = boughs.map(b => {
    const q = new THREE.Quaternion().setFromUnitVectors(Z, b.dir), w = .05 * (1.15 - b.t * .6);
    return item(b.base.clone(), q, new V3(w, w, b.L * 1.04), barkCols(), b.t, { grow: -.92 });
  });
  swarms.push(new Swarm(boughGeo, new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0 }), boughItems, themeIdx));

  /* sprig: a twig with two rows of needles, shaded darker at the base and lighter at the tips */
  function sprigGeo(nN) {
    const parts = [paint((() => { const g = new THREE.CylinderGeometry(.006, .013, .6, 3, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, .3); return g; })(), col('#6b5a3a'))];
    for (let i = 0; i < nN; i++) {
      const s = i / (nN - 1), side = i % 2 ? 1 : -1, h = .24 * (1 - .4 * s) + .06;
      const g = new THREE.ConeGeometry(.02, h, 3, 1, true); g.translate(0, h / 2, 0);
      const c = new Float32Array(g.attributes.position.count * 3);
      for (let v = 0; v < g.attributes.position.count; v++) { const k = .55 + .65 * (g.attributes.position.getY(v) / h); c[v * 3] = c[v * 3 + 1] = c[v * 3 + 2] = k; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      const d = new V3(side * .82, .18 + ((i >> 1) % 3 - 1) * .16, .58).normalize();
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d));
      g.translate(0, 0, .04 + s * .54);
      parts.push(g);
    }
    const tip = new THREE.ConeGeometry(.014, .14, 3, 1, true); tip.translate(0, .07, 0); tip.rotateX(Math.PI / 2); tip.translate(0, 0, .6);
    parts.push(paint(tip, col('#ffffff')));
    return mergeGeometries(parts.map(g => g.toNonIndexed()));
  }
  const needleCols = () => {
    const u = rnd(), v = rnd(), br = .88 + rnd() * .26;
    return themed(th => { const c = col(th.needles[Math.floor(u * th.needles.length)]).multiplyScalar(br); return v < th.tipRate ? col(th.tip).lerp(c, th.tipMix) : c; });
  };
  const sprigItems = [], sprigTips = [];
  const addSprig = (p, d, sc, t) => {
    const q = new THREE.Quaternion().setFromUnitVectors(Z, d.normalize());
    q.multiply(new THREE.Quaternion().setFromAxisAngle(Z, (rnd() - .5) * .9));
    sprigItems.push(item(p, q, new V3(sc, sc, sc), needleCols(), t, { grow: -.86 }));
    sprigTips.push({ p: p.clone().addScaledVector(d, .45 * sc), t });
  };
  const spacing = mobile ? .16 : .115;
  boughs.forEach(b => {
    const m = Math.max(3, Math.ceil(b.L / spacing));
    for (let i = 0; i < m; i++) {
      const s = .18 + .82 * (i / (m - 1)), p = b.at(s);
      const sc = (1.1 + rnd() * .4) * (1.15 - .45 * b.t) * (1 - .25 * s);
      for (const side of [-1, 1]) {
        const d = b.dir.clone(); rotY(d, side * (1.0 - .35 * s) + (rnd() - .5) * .3); d.y -= .12 + rnd() * .15;
        addSprig(p.clone(), d, sc, b.t);
      }
      if (rnd() < .45) { const d = b.dir.clone(); d.y += .55; addSprig(p.clone(), d, sc * .85, b.t); }
      if (rnd() < .3) { const d = b.dir.clone(); d.y -= .6; addSprig(p.clone(), d, sc * .8, b.t); }
    }
    const tipDir = b.dir.clone(); tipDir.y += .25; addSprig(b.at(1), tipDir, (1.2 + rnd() * .25) * (1.12 - .42 * b.t), b.t);
  });
  // crown: short upward sprigs so the top comes to a point under the star
  for (let i = 0; i < 26; i++) { const t = .9 + rnd() * .09, a = rnd() * TAU; addSprig(treePoint(t, a, .4), new V3(Math.cos(a) * .5, 1.2, Math.sin(a) * .5), .55 + rnd() * .2, t); }
  const foliageMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: 0, flatShading: true, envMapIntensity: .06, emissive: '#04361a', emissiveIntensity: .45, side: THREE.DoubleSide });
  swarms.push(new Swarm(sprigGeo(mobile ? 12 : 16), foliageMat, sprigItems, themeIdx));

  /* ornaments hang under bough tips, each with a metal cap and loop */
  /** A point near the end of a random bough, pushed out to the visible surface of the foliage. */
  const tipNear = (lo, hi, out = 0) => {
    const b = boughs[Math.floor(rnd() * boughs.length)], p = b.at(lo + rnd() * (hi - lo));
    const tY = clamp((p.y - H0) / TH, 0, 1), r = Math.max(Math.hypot(p.x, p.z), env(tY) * .97 + out);
    p.x = Math.cos(b.a) * r; p.z = Math.sin(b.a) * r; return { b, p };
  };
  const ornBags = THEMES.map(th => bag(th.ornaments));
  const ornItems = [], n = Math.round(230 * Q);
  for (let i = 0; i < n; i++) {
    const { b, p } = tipNear(.7, 1, .02); const r = (.09 + rnd() * .07) * (1.1 - b.t * .45); p.y -= r + .05;
    const u = rnd();
    ornItems.push(item(p, new THREE.Quaternion(), new V3(r, r, r), ornBags.map(bg => col(bg[Math.floor(u * bg.length)])), b.t, { grow: .45 }));
  }
  const ornMat = new THREE.MeshPhysicalMaterial({ metalness: .6, roughness: .18, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: .9 });
  swarms.push(new Swarm(new THREE.SphereGeometry(1, 22, 16), ornMat, ornItems, themeIdx));
  const capGeo = mergeGeometries([new THREE.CylinderGeometry(.24, .24, .2, 10).translate(0, 1.02, 0), new THREE.TorusGeometry(.11, .03, 6, 14).translate(0, 1.2, 0)]);
  const capItems = ornItems.map(it => { const u = rnd(); return { ...it, cols: themed(th => col(th.caps[u < .75 ? 0 : 1])) }; });
  swarms.push(new Swarm(capGeo, new THREE.MeshStandardMaterial({ metalness: .9, roughness: .25, envMapIntensity: 1.2 }), capItems, themeIdx));

  /* gifts: small ones tied on branches, big ones under the tree; ribbons and bows share their poses */
  const giftItems = [], ribItems = [];
  const pushGift = (home, q, s, t, low) => {
    const u = rnd(), v = rnd();
    const it = item(home, q, s, themed(th => col(th.gifts[Math.floor(u * th.gifts.length)])), t, { low, grow: low ? .1 : .9 });
    giftItems.push(it);
    ribItems.push({ ...it, cols: themed(th => { const gi = Math.floor(u * th.gifts.length); return col(th.giftRibbons[(gi + Math.floor(v * 2)) % th.giftRibbons.length]); }) });
  };
  for (let i = 0, ng = Math.round(40 * Q); i < ng; i++) {
    const { b, p } = tipNear(.6, .95, .04), s = .15 + rnd() * .09; p.y -= s * .4;
    pushGift(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * .4, rnd() * TAU, rnd() * .4)), new V3(s, s * (.8 + rnd() * .4), s), b.t, false);
  }
  for (let i = 0, base = mobile ? 11 : 16; i < base; i++) {
    const a = i / base * TAU + rnd() * .3, r = 1.15 + rnd() * 1.5, w = .45 + rnd() * .38, h = w * (.7 + rnd() * .5);
    pushGift(new V3(Math.cos(a) * r, h / 2 + .03, Math.sin(a) * r), new THREE.Quaternion().setFromAxisAngle(Y, rnd() * TAU), new V3(w, h, w * (.8 + rnd() * .35)), 0, true);
  }
  const bowA = new THREE.TorusGeometry(.16, .045, 8, 24); bowA.rotateY(Math.PI / 2); bowA.rotateX(.5); bowA.translate(0, .6, .1);
  const bowB = new THREE.TorusGeometry(.16, .045, 8, 24); bowB.rotateY(Math.PI / 2); bowB.rotateX(-.5); bowB.translate(0, .6, -.1);
  const ribGeo = mergeGeometries([new THREE.BoxGeometry(1.025, 1.025, .17), new THREE.BoxGeometry(.17, 1.025, 1.025), bowA, bowB]);
  swarms.push(new Swarm(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .5, metalness: .02, envMapIntensity: .35 }), giftItems, themeIdx));
  swarms.push(new Swarm(ribGeo, new THREE.MeshStandardMaterial({ roughness: .28, metalness: .65, envMapIntensity: 1.3 }), ribItems, themeIdx));

  /* candy canes hooked over branches */
  {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#fff8f2'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#e3253c';
    for (let i = -64; i < 128; i += 22) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 10, 0); x.lineTo(i + 42, 64); x.lineTo(i + 32, 64); x.fill(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(9, 1);
    const curve = new THREE.CatmullRomCurve3([new V3(0, -.55, 0), new V3(0, .1, 0), new V3(0, .32, 0), new V3(.07, .46, 0), new V3(.2, .5, 0), new V3(.3, .42, 0), new V3(.32, .3, 0)]);
    const items = [];
    for (let i = 0, nc = Math.round(24 * Q); i < nc; i++) {
      const { b, p } = tipNear(.65, .95, .02); p.y -= .3;
      const q = new THREE.Quaternion().setFromAxisAngle(Y, -b.a + Math.PI / 2 + (rnd() - .5) * .8), s = .5 + rnd() * .25;
      items.push(item(p, q, new V3(s, s, s), themed(th => col(th.canes)), b.t, { grow: .5 }));
    }
    swarms.push(new Swarm(new THREE.TubeGeometry(curve, 48, .045, 10, false), new THREE.MeshStandardMaterial({ map: tex, roughness: .35, metalness: .02, envMapIntensity: .4 }), items, themeIdx));
  }
  swarms.forEach(s => group.add(s.mesh));

  /* fairy lights and the garland: one point cloud, coloured per theme in the shader */
  const lightsMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uG: { value: 1 }, uOrbit: { value: 0 }, uTime: { value: 0 }, uScale: { value: 1 }, uW: { value: new V3(1, 0, 0) } },
    vertexShader: `attribute vec3 aScatter, aC0, aC1, aC2; attribute float aSize, aDelay, aPhase, aDir;
      uniform float uG, uOrbit, uTime, uScale; uniform vec3 uW; varying vec3 vColor; varying float vTw;
      vec3 rotY(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(c*p.x - s*p.z, p.y, s*p.x + c*p.z); }
      float ease(float x){ return x<.5 ? 4.*x*x*x : 1. - pow(-2.*x+2.,3.)/2.; }
      void main(){ float e = ease(clamp((uG - aDelay*.42)/.58, 0., 1.));
        vec3 p = mix(position, rotY(aScatter, uOrbit*.035*aDir), e);
        p = rotY(p, e*(1.-e)*2.6*aDir); p.y += sin(3.14159*e)*.9 + e*sin(uTime*.7+aPhase)*.22;
        vec4 mv = modelViewMatrix*vec4(p,1.); gl_PointSize = aSize*uScale/-mv.z*(1.+e*.25);
        gl_Position = projectionMatrix*mv; vColor = aC0*uW.x + aC1*uW.y + aC2*uW.z;
        vTw = .5 + .5*sin(uTime*(1.4 + fract(aPhase*3.7)*3.) + aPhase*6.28); }`,
    fragmentShader: `varying vec3 vColor; varying float vTw; void main(){ float d = length(gl_PointCoord-.5)*2.; if(d>1.) discard;
      float core = smoothstep(.38,0.,d), halo = exp(-d*d*5.)*.5; float k = (halo + core*2.4)*(.35+.65*vTw);
      gl_FragColor = vec4(vColor*k, 1.); }`
  });
  {
    const garland = Math.round(560 * Q), fairy = Math.round(820 * Q), N = garland + fairy;
    const A = { position: new Float32Array(N * 3), aScatter: new Float32Array(N * 3), aC0: new Float32Array(N * 3), aC1: new Float32Array(N * 3), aC2: new Float32Array(N * 3),
      aSize: new Float32Array(N), aDelay: new Float32Array(N), aPhase: new Float32Array(N), aDir: new Float32Array(N) };
    for (let i = 0; i < N; i++) {
      let t, p, s, list, u = rnd();
      if (i < garland) { const v = i / garland; t = .02 + v * .93; p = treePoint(t, v * 6.5 * TAU, 1.08); list = 'garland'; s = .15 + rnd() * .06; }
      else { const tip = sprigTips[Math.floor(rnd() * sprigTips.length)]; t = tip.t; p = tip.p.clone(); list = 'fairy'; s = .11 + rnd() * .1; }
      const sc = scatterPoint(false);
      A.position.set([p.x, p.y, p.z], i * 3); A.aScatter.set([sc.x, sc.y, sc.z], i * 3);
      ['aC0', 'aC1', 'aC2'].forEach((k, ti) => { const pal = THEMES[ti][list], c = col(pal[Math.floor(u * pal.length)]); A[k].set([c.r, c.g, c.b], i * 3); });
      A.aSize[i] = s; A.aDelay[i] = clamp(.55 * rnd() + .45 * (1 - t), 0, 1); A.aPhase[i] = rnd() * TAU; A.aDir[i] = rnd() < .5 ? -1 : 1;
    }
    const g = new THREE.BufferGeometry();
    for (const k in A) g.setAttribute(k, new THREE.BufferAttribute(A[k], ['aSize', 'aDelay', 'aPhase', 'aDir'].includes(k) ? 1 : 3));
    const pts = new THREE.Points(g, lightsMat); pts.frustumCulled = false; group.add(pts);
  }

  /* the glowing spiral ribbon */
  const ribbonCurve = new THREE.CatmullRomCurve3(Array.from({ length: 240 }, (_, i) => { const u = i / 239, t = .03 + u * .9; return treePoint(t, u * 4.5 * TAU + 1.2, 1.12); }));
  const ribbonGeo = new THREE.TubeGeometry(ribbonCurve, 700, .034, 8, false);
  const ribbonMat = new THREE.MeshStandardMaterial({ color: '#ffe08a', emissive: '#ffae1f', emissiveIntensity: 1.9, metalness: .7, roughness: .3, transparent: true });
  const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat); group.add(ribbon);
  const ribbonCount = ribbonGeo.index.count;

  /* the star */
  const star = new THREE.Group();
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? .22 : .52, a = i / 10 * TAU + Math.PI / 2; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const sg = new THREE.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: true, bevelThickness: .06, bevelSize: .045, bevelSegments: 3 }); sg.center();
  const starMat = new THREE.MeshStandardMaterial({ color: '#ffe48f', emissive: '#ffb300', emissiveIntensity: 2.6, metalness: .6, roughness: .22 });
  star.add(new THREE.Mesh(sg, starMat));
  const haloMat = new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffd27a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const halo = new THREE.Sprite(haloMat); halo.scale.set(3.2, 3.2, 1); star.add(halo);
  star.position.y = STAR_Y; group.add(star);

  /** Where wish tag number i hangs: under a bough near the outside of the tree. */
  function anchor(i) {
    const t = .14 + ((i * .6180339 + .11) % 1) * .64, a = i * 2.399963 + .4;
    let best = boughs[0], bd = 1e9;
    for (const b of boughs) { const da = Math.abs(Math.atan2(Math.sin(b.a - a), Math.cos(b.a - a))), d = da * 2 + Math.abs(b.t - t) * 6; if (d < bd) { bd = d; best = b; } }
    const p = best.at(1), tY = clamp((p.y - H0) / TH, 0, 1), r = Math.max(Math.hypot(p.x, p.z), env(tY) * 1.02 + .12);
    p.x = Math.cos(best.a) * r; p.y -= .02; p.z = Math.sin(best.a) * r;
    return { p, a: best.a };
  }

  return {
    group, lightsMat, core, anchor,
    setTheme(i) { swarms.forEach(s => s.setTheme(i)); },
    apply(v, w) {
      ribbonMat.color.copy(v.ribbonCol); ribbonMat.emissive.copy(v.ribbonEm); ribbonMat.emissiveIntensity = v.ribbonI;
      starMat.color.copy(v.starCol); starMat.emissive.copy(v.starEm); haloMat.color.copy(v.halo);
      skirtMat.color.copy(v.skirt); trimMat.color.copy(v.trim); coreMat.color.copy(v.core); foliageMat.emissive.copy(v.foliageEm);
      lightsMat.uniforms.uW.value.copy(w);
    },
    /** g: how open the tree is (0..1). gs: the same for the parts that fly, which may shimmer a little on theme change. */
    update(g, orbit, time, dt, gs = g) {
      swarms.forEach(s => s.update(gs, orbit, time, dt));
      const lu = lightsMat.uniforms; lu.uG.value = gs; lu.uOrbit.value = orbit; lu.uTime.value = time;
      const eR = ease(clamp(g / .5, 0, 1));
      ribbonMat.opacity = 1 - eR; ribbon.visible = eR < .99; ribbonGeo.setDrawRange(0, Math.floor(ribbonCount * (1 - eR) / 3) * 3);
      const eC = ease(clamp(g / .3, 0, 1)); core.scale.setScalar(Math.max(.001, 1 - eC)); core.visible = eC < .99;
      trunk.scale.set(1, Math.max(.001, 1 - eC * .85), 1); trunk.position.y = trunk.geometry.parameters.height / 2 * trunk.scale.y;
      const eS = ease(clamp(g / .7, 0, 1));
      star.position.y = STAR_Y + eS * 1.5 + Math.sin(time * 1.4) * .05 * (1 + eS * 2);
      star.rotation.y += dt * (.5 + eS * 1.8); star.scale.setScalar(1 + eS * .35 + Math.sin(time * 2.2) * .02);
      return eS;
    }
  };
}
