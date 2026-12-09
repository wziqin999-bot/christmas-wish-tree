import * as THREE from 'three';
import { TAU, Q, reduce, rng, NOISE, glowTexture, col } from './util.js';

/** Sky, aurora, stars, mountains, snowy ground and falling snow (or rising embers). */
export function buildEnv(scene, renderer) {
  const rnd = rng(77);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vP; uniform vec3 uTop, uMid, uHor; void main(){ float y = vP.y;
      vec3 c = mix(uHor, uMid, smoothstep(-.02,.22,y)); c = mix(c, uTop, smoothstep(.2,.75,y));
      gl_FragColor = vec4(c,1.); }`
  }));
  scene.add(sky);

  const aurora = new THREE.Mesh(new THREE.CylinderGeometry(140, 140, 80, 160, 1, true), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() }, uK: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uK; uniform vec3 uA, uB, uC; ${NOISE}
      vec3 band(vec2 c, float off, float k){
        float h = .44 + off + .16*(fbm(c*1.5 + vec2(uTime*.018, off*9.)) - .5)*2.;
        float dy = vUv.y - h;
        float shape = smoothstep(-.035, 0., dy) * exp(-max(dy,0.)*k);
        float rays = fbm(c*26. + vec2(0., uTime*.12 + off*20.));
        float mask = smoothstep(.36, .72, fbm(c*1.15 + vec2(uTime*.008, 3.+off*5.)));
        vec3 colr = mix(uA, uB, smoothstep(.02,.3,dy));
        colr = mix(colr, uC, smoothstep(.22,.42,dy)*.6);
        return colr * shape * mask * (.35 + .9*rays*rays);
      }
      void main(){ float th = vUv.x*6.2831853; vec2 c = vec2(cos(th), sin(th));
        vec3 a = band(c, 0., 5.5) + .6*band(c*1.3+2., .09, 7.);
        gl_FragColor = vec4(a*uK, 1.); }`
  }));
  aurora.position.y = 28; scene.add(aurora);

  // stars
  const sn = Math.round(1700 * Q), sp = new Float32Array(sn * 3), ss = new Float32Array(sn), sph = new Float32Array(sn);
  for (let i = 0; i < sn; i++) {
    const th = rnd() * TAU, y = .08 + rnd() * .92, r = Math.sqrt(1 - y * y);
    sp.set([Math.cos(th) * r * 220, y * 220, Math.sin(th) * r * 220], i * 3);
    ss[i] = .7 + Math.pow(rnd(), 4) * 2.6; sph[i] = rnd() * TAU;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('aSize', new THREE.BufferAttribute(ss, 1)); sg.setAttribute('aPhase', new THREE.BufferAttribute(sph, 1));
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPR: { value: renderer.getPixelRatio() }, uK: { value: 1 } },
    vertexShader: `attribute float aSize, aPhase; uniform float uTime, uPR; varying float vA;
      void main(){ vA = .55 + .45*sin(uTime*(.8+fract(aPhase)*2.) + aPhase*7.);
        gl_PointSize = aSize*uPR*1.6; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying float vA; uniform float uK; void main(){ float d = length(gl_PointCoord-.5)*2.; if(d>1.) discard;
      gl_FragColor = vec4(vec3(.85,.92,1.)*vA*uK*smoothstep(1.,0.,d), 1.); }`
  }));
  scene.add(stars);

  // mountains: two rings of ridges with snow caps; tinted per theme
  const mtnMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  function ring(radius, peak, seedOff, cBase, cRock, cSnow) {
    const seg = 260, pos = [], colr = [], idx = [];
    const ph = [0, 1, 2, 3].map(() => rnd() * TAU), fr = [3, 7, 13, 27], amp = [.5, .28, .15, .07];
    const cb = col(cBase), cr = col(cRock), cs = col(cSnow);
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * TAU; let h = 0;
      for (let k = 0; k < 4; k++) h += amp[k] * Math.pow(1 - Math.abs(Math.sin(a * fr[k] / 2 + ph[k] + seedOff)), 1.6);
      h = peak * (.25 + .9 * h);
      const x = Math.cos(a) * radius, z = Math.sin(a) * radius, cap = Math.min(h * .32, 3.2);
      pos.push(x, -1, z, x, h - cap, z, x, h, z);
      [cb, cr, h > peak * .55 ? cs : cr.clone().lerp(cs, .35)].forEach(c => colr.push(c.r, c.g, c.b));
      if (i < seg) { const b = i * 3; idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); g.setIndex(idx);
    return new THREE.Mesh(g, mtnMat);
  }
  const rings = [ring(70, 15, 1.3, '#0e2846', '#1d4870', '#7aa6d2'), ring(52, 9.5, 0, '#0a1f38', '#17375a', '#a9cbef')];
  rings.forEach(r => scene.add(r));

  // ground with gentle drifts
  const gg = new THREE.CircleGeometry(110, 120); gg.rotateX(-Math.PI / 2);
  { const p = gg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z);
    if (d > 4) p.setY(i, (Math.sin(x * .21) * Math.cos(z * .17) + Math.sin(x * .07 + z * .05)) * .35 * Math.min(1, (d - 4) / 10)); }
    gg.computeVertexNormals(); }
  const groundMat = new THREE.MeshStandardMaterial({ color: '#7f9cc2', roughness: .95, metalness: 0, envMapIntensity: .08 });
  scene.add(new THREE.Mesh(gg, groundMat));

  const poolMat = new THREE.MeshBasicMaterial({ map: glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,.4)', 'rgba(255,255,255,0)'),
    color: '#ffb060', transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), poolMat);
  pool.rotation.x = -Math.PI / 2; pool.position.y = .04; scene.add(pool);

  // snow / embers / magic dust: one particle field whose colour, direction and speed follow the theme
  const n = Math.round(2600 * Q), H = 26, pos = new Float32Array(n * 3), spd = new Float32Array(n), ph = new Float32Array(n), sz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = 2 + Math.sqrt(rnd()) * 30, a = rnd() * TAU;
    pos.set([Math.cos(a) * r, rnd() * H, Math.sin(a) * r], i * 3);
    spd[i] = (.35 + rnd() * .7) * (reduce ? .35 : 1); ph[i] = rnd() * TAU; sz[i] = .045 + Math.pow(rnd(), 2) * .11;
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  fg.setAttribute('aSpeed', new THREE.BufferAttribute(spd, 1)); fg.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1)); fg.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  const snowMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uFall: { value: 0 }, uScale: { value: 1 }, uH: { value: H }, uSize: { value: 1 }, uColor: { value: new THREE.Color() }, uFlick: { value: 0 } },
    vertexShader: `attribute float aSpeed, aPhase, aSize; uniform float uTime, uFall, uScale, uH, uSize; varying float vA, vPh;
      void main(){ vec3 p = position; p.y = mod(p.y - uFall*aSpeed, uH) - 1.;
        p.x += sin(uTime*.33 + aPhase)*.9; p.z += cos(uTime*.27 + aPhase*1.3)*.7;
        vec4 mv = modelViewMatrix*vec4(p,1.); gl_PointSize = aSize*uSize*uScale/-mv.z; vPh = aPhase;
        vA = smoothstep(-1.,.6,p.y)*smoothstep(uH-1.,uH-5.,p.y); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float vA, vPh; uniform vec3 uColor; uniform float uTime, uFlick;
      void main(){ float d = length(gl_PointCoord-.5)*2.; if(d>1.) discard;
        float fl = mix(1., .45 + .55*sin(uTime*5. + vPh*9.), uFlick);
        gl_FragColor = vec4(uColor*(1. + uFlick*.6), smoothstep(1.,.15,d)*.9*vA*fl); }`
  });
  const snow = new THREE.Points(fg, snowMat); snow.frustumCulled = false; scene.add(snow);

  let fall = 0;
  return {
    snowMat,
    apply(v, renderer, bloom) {
      sky.material.uniforms.uTop.value.copy(v.skyTop); sky.material.uniforms.uMid.value.copy(v.skyMid); sky.material.uniforms.uHor.value.copy(v.skyHor);
      const au = aurora.material.uniforms; au.uA.value.copy(v.auA); au.uB.value.copy(v.auB); au.uC.value.copy(v.auC); au.uK.value = v.auK;
      stars.material.uniforms.uK.value = v.stars;
      scene.fog.color.copy(v.fog); scene.fog.density = v.fogD;
      groundMat.color.copy(v.ground); mtnMat.color.copy(v.mtn); poolMat.color.copy(v.pool);
      snowMat.uniforms.uColor.value.copy(v.snow); snowMat.uniforms.uSize.value = v.snowSize; snowMat.uniforms.uFlick.value = v.flicker;
      renderer.toneMappingExposure = v.exposure; bloom.strength = v.bloom;
    },
    update(dt, time, v) {
      fall += dt * v.snowSpeed * v.snowDir;
      snowMat.uniforms.uFall.value = fall; snowMat.uniforms.uTime.value = time;
      stars.material.uniforms.uTime.value = time; aurora.material.uniforms.uTime.value = time;
    }
  };
}
