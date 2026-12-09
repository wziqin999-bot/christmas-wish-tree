import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, V3, Q, ease, rng } from './util.js';

/* The magic theme: floating candles, letters flying round the tree and a spiral of spell light. */

/** Merge several geometries into one, giving each a flat vertex colour. */
function merged(parts) {
  const gs = parts.map(([geo, color, m]) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (m) g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  });
  const g = mergeGeometries(gs); gs.forEach(p => p.dispose()); return g;
}
const at = (x, y, z, rx = 0, rz = 0) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new V3(1, 1, 1));

/** A short tube along three points, thinning from r0 to r1: a wax drip. */
function drip(pts, r0, r1) {
  const curve = new THREE.CatmullRomCurve3(pts), seg = 6, radial = 6;
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false), p = g.attributes.position, c = new V3();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, r = r0 + (r1 - r0) * u; curve.getPointAt(u, c);
    for (let j = 0; j <= radial; j++) { const k = i * (radial + 1) + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); }
  }
  g.computeVertexNormals(); return g;
}

function candleGeo() {
  const pts = [[0, -1], [.05, -1], [.048, -.25], [.052, -.06], [.046, -.01], [.03, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  const parts = [[new THREE.LatheGeometry(pts, 14), '#e8dcc0']];
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + .3, cs = Math.cos(a), sn = Math.sin(a);
    parts.push([drip([new V3(cs * .049, -.03, sn * .049), new V3(cs * .054, -.12 - k * .05, sn * .054), new V3(cs * .051, -.2 - k * .08, sn * .051)], .014, .008), '#efe5cd']);
  }
  parts.push([new THREE.CylinderGeometry(.004, .004, .05, 5), '#1a1410', at(0, .02, 0)]);
  return merged(parts);
}
function envelopeGeo() {
  const w = .36, h = .25;
  const f = new THREE.Shape(); f.moveTo(-w / 2, h / 2); f.lineTo(w / 2, h / 2); f.lineTo(0, -h * .1); f.closePath();
  const f2 = new THREE.Shape(); f2.moveTo(-w / 2, -h / 2); f2.lineTo(0, h * .02); f2.lineTo(w / 2, -h / 2); f2.closePath();
  return merged([
    [new THREE.BoxGeometry(w, h, .012), '#efe3c6'],
    [new THREE.ShapeGeometry(f), '#e2d2ae', at(0, 0, .0075)],
    [new THREE.ShapeGeometry(f2), '#e9dcbc', at(0, 0, .0068)],
    [new THREE.CylinderGeometry(.03, .032, .014, 14), '#8c1420', at(0, -.012, .013, Math.PI / 2)],
    [new THREE.CylinderGeometry(.018, .018, .016, 10), '#b42a30', at(0, -.012, .018, Math.PI / 2)]
  ]);
}

export function buildMagic(scene) {
  const rnd = rng(1225);
  const root = new THREE.Group(); root.visible = false; scene.add(root);

  // floating candles with melted tops and drips
  const NC = Math.round(64 * Math.max(Q, .7)), candles = [];
  for (let i = 0; i < NC; i++) {
    const a = rnd() * TAU, r = 4.4 + Math.pow(rnd(), .7) * 5.5, y = 3 + rnd() * 8;
    candles.push({ p: new V3(Math.cos(a) * r, y, Math.sin(a) * r), h: .2 + rnd() * .25, ph: rnd() * TAU, sp: .5 + rnd() * .5, ry: rnd() * TAU });
  }
  const cMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, color: '#8d826c', emissive: '#ff9a40', emissiveIntensity: .03, transparent: true });
  const cMesh = new THREE.InstancedMesh(candleGeo(), cMat, NC); cMesh.frustumCulled = false; root.add(cMesh);
  const flG = new THREE.BufferGeometry(), flP = new Float32Array(NC * 3), flPh = new Float32Array(NC);
  candles.forEach((c, i) => { flPh[i] = c.ph; });
  flG.setAttribute('position', new THREE.BufferAttribute(flP, 3)); flG.setAttribute('aPh', new THREE.BufferAttribute(flPh, 1));
  const flameMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uK: { value: 0 } },
    vertexShader: `attribute float aPh; uniform float uTime, uScale; varying float vF;
      void main(){ vF = .8 + .2*sin(uTime*13. + aPh*7.) + .1*sin(uTime*7.3 + aPh);
        vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = .4*uScale/-mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float vF; uniform float uK; void main(){ vec2 q = gl_PointCoord - vec2(.5,.62); q.x *= 2.4; q.y *= q.y < 0. ? 1.15 : 2.1;
      float d = length(q), core = smoothstep(.22,.0,d), glow = exp(-d*d*9.)*.5;
      vec3 c = mix(vec3(1.,.55,.18), vec3(1.,.95,.8), core);
      gl_FragColor = vec4(c*(core*1.5 + glow*.7)*vF*uK, 1.); }`
  });
  const flames = new THREE.Points(flG, flameMat); flames.frustumCulled = false; root.add(flames);

  // flying letters: folded envelopes with wax seals
  const NL = Math.round(26 * Math.max(Q, .7));
  const lMat = new THREE.MeshStandardMaterial({ vertexColors: true, color: '#b3a88f', roughness: .8, side: THREE.DoubleSide, transparent: true, emissive: '#ffe6b8', emissiveIntensity: .03 });
  const letters = new THREE.InstancedMesh(envelopeGeo(), lMat, NL); letters.frustumCulled = false; root.add(letters);
  const lt = Array.from({ length: NL }, (_, i) => ({ o: i / NL * TAU * 3, r: 4.2 + rnd() * 1.6, ph: rnd() * TAU, sp: .14 + rnd() * .06 }));

  // spell light spiralling round the tree
  const NSP = Math.round(520 * Math.max(Q, .7)), spP = new Float32Array(NSP * 3), spA = new Float32Array(NSP);
  for (let i = 0; i < NSP; i++) { spA[i] = rnd(); spP.set([rnd(), rnd(), rnd()], i * 3); }
  const spG = new THREE.BufferGeometry(); spG.setAttribute('position', new THREE.BufferAttribute(spP, 3)); spG.setAttribute('aU', new THREE.BufferAttribute(spA, 1));
  const spellMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uK: { value: 0 }, uOpen: { value: 0 } },
    vertexShader: `attribute float aU; uniform float uTime, uScale, uOpen; varying float vA, vC;
      void main(){ float u = fract(aU + uTime*.035); float y = .4 + u*9.6;
        float r = mix(3.3, 1.,  u) * (1. + uOpen*.9) + (position.x-.5)*.35; float a = u*18.85 + position.y*.5 + uTime*.25;
        vec3 p = vec3(cos(a)*r, y + (position.z-.5)*.3, sin(a)*r);
        vA = smoothstep(0.,.08,u)*smoothstep(1.,.85,u); vC = position.z;
        vec4 mv = modelViewMatrix*vec4(p,1.); gl_PointSize = (.035 + .06*position.x)*uScale/-mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float vA, vC; uniform float uK; void main(){ float d = length(gl_PointCoord-.5)*2.; if(d>1.) discard;
      vec3 c = mix(vec3(.6,.85,1.), vec3(1.,.92,.7), vC); gl_FragColor = vec4(c*vA*uK*.9*smoothstep(1.,0.,d), 1.); }`
  });
  const spell = new THREE.Points(spG, spellMat); spell.frustumCulled = false; root.add(spell);
  const candleLight = new THREE.PointLight('#ffc070', 0, 18, 1.5); candleLight.position.set(0, 7, 0); root.add(candleLight);

  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new V3(), _s = new V3(), UP = new V3(0, 1, 0);
  return {
    /** p: how much of the magic theme is showing (0 to 1); open: how far the tree is scattered */
    update(dt, time, p, open) {
      root.visible = p > .005; if (!root.visible) return;
      const e = ease(p);
      cMat.opacity = e; lMat.opacity = e;
      flameMat.uniforms.uK.value = e; flameMat.uniforms.uTime.value = time;
      spellMat.uniforms.uK.value = e; spellMat.uniforms.uTime.value = time; spellMat.uniforms.uOpen.value = open;
      candleLight.intensity = e * 4.5;
      candles.forEach((c, i) => {
        _p.copy(c.p); _p.y += Math.sin(time * c.sp + c.ph) * .18 + (1 - e) * 6;
        _p.x *= 1 + open * .35; _p.z *= 1 + open * .35;
        _s.set(1, c.h, 1); _q.setFromAxisAngle(UP, c.ry); _m.compose(_p, _q, _s); cMesh.setMatrixAt(i, _m);
        flP.set([_p.x, _p.y + .075, _p.z], i * 3);
      });
      cMesh.instanceMatrix.needsUpdate = true; flG.attributes.position.needsUpdate = true;
      lt.forEach((l, i) => {
        const a = l.o + time * l.sp * TAU * .25, r = l.r * (1 + open * .6);
        _p.set(Math.cos(a) * r, 1.5 + ((l.o * 1.7 + time * .25) % 8.5) + Math.sin(time * 1.3 + l.ph) * .2, Math.sin(a) * r);
        _e.set(Math.sin(time * 2.1 + l.ph) * .5, -a + Math.PI, Math.sin(time * 3.2 + l.ph) * .35 + .2);
        _q.setFromEuler(_e); _s.setScalar(e);
        _m.compose(_p, _q, _s); letters.setMatrixAt(i, _m);
      });
      letters.instanceMatrix.needsUpdate = true;
    },
    setScale(s) { flameMat.uniforms.uScale.value = s; spellMat.uniforms.uScale.value = s; }
  };
}
