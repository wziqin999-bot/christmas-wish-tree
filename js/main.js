import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { V3, ease, mobile, reduce } from './util.js';
import { THEMES, themeVals, cloneVals, lerpVals, themeIndex } from './themes.js';
import { buildEnv } from './env.js';
import { buildTree } from './tree.js';
import { buildMagic } from './magic.js';
import { CardLayer, PALETTES } from './cards.js';
import { createStore, COLORS } from './data.js';
import { DEFAULT_THEME } from './config.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const MODE = location.hash.slice(1), still = reduce || MODE === 'still' || MODE === 'burst';

/* ---------- theme choice: ?theme=… link, then last visit, then config ---------- */
let saved = null; try { saved = localStorage.getItem('xmas-theme'); } catch {}
let themeI = themeIndex(params.get('theme') || saved || DEFAULT_THEME);

/* ---------- renderer, scene, camera ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.75 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
$('stage').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#0b2140', .0105);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(renderer), .04).texture;

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, .1, 600);
const TARGET = new V3(0, 4.05, 0);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(TARGET);
controls.enableDamping = true; controls.dampingFactor = .06;
controls.enablePan = false; controls.minPolarAngle = .38; controls.maxPolarAngle = 1.56;
controls.rotateSpeed = .7; controls.zoomSpeed = .8;
controls.autoRotate = !reduce; controls.autoRotateSpeed = .55;
const fitDistance = () => { const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); return Math.max(5.5 / t, 4.85 / (t * camera.aspect)); };

scene.add(new THREE.HemisphereLight('#6f9ad6', '#10202f', .55));
const moon = new THREE.DirectionalLight('#9cc0ff', 1.1); moon.position.set(-9, 13, -7); scene.add(moon);
const warm = new THREE.DirectionalLight('#ffd3a0', 1.15); warm.position.set(7, 7, 11); scene.add(warm);
const rim = new THREE.DirectionalLight('#7ff5d6', .8); rim.position.set(4, 5, -12); scene.add(rim);
const heart = new THREE.PointLight('#ffb54a', 22, 10, 1.6); heart.position.set(0, 2.2, 0); scene.add(heart);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .62, .5, .93);
composer.addPass(bloom); composer.addPass(new OutputPass());

const world = buildEnv(scene, renderer);
const tree = buildTree(themeI); scene.add(tree.group);
const magic = buildMagic(scene);
const cards = new CardLayer(scene, camera, tree);

/* ---------- theme blending ---------- */
const oneHot = i => new V3(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0);
let vals = themeVals(THEMES[themeI]), vFrom = null, vTo = null, tt = 1;
const w = oneHot(themeI), wFrom = new V3(), wTo = new V3();
function paintUI() {
  const th = THEMES[themeI];
  document.documentElement.dataset.theme = th.id;
  $('themeLb').textContent = th.short;
  $('themeBtn').setAttribute('aria-label', `Change style (now ${th.name})`);
  $('tagline').textContent = th.tagline;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', th.sky.top);
}
function setTheme(i) {
  if (i === themeI && tt >= 1) return;
  vFrom = cloneVals(vals); vTo = themeVals(THEMES[i]); tt = 0; wFrom.copy(w); wTo.copy(oneHot(i));
  themeI = i; tree.setTheme(i); paintUI();
  try { localStorage.setItem('xmas-theme', THEMES[i].id); } catch {}
  const u = new URL(location.href); u.searchParams.set('theme', THEMES[i].id); history.replaceState(null, '', u);
  toast(`Style: ${THEMES[i].name}`); chime(THEME_SEQ[i] || OPEN);
}
$('themeBtn').onclick = () => setTheme((themeI + 1) % THEMES.length);

/* ---------- data ---------- */
let spawnMine = 0;
const store = createStore({
  onChange: list => { renderCards(list); renderList(); renderCount(); },
  onStatus: msg => { $('count').textContent = msg; },
  onError: msg => toast(msg)
});
function renderCards(list) {
  const fresh = cards.set(list), now = performance.now();
  if (!store.loaded) return;
  fresh.forEach(c => {
    if (c.w.placeholder) return;
    if (spawnMine && now - spawnMine < 8000) { spawnMine = 0; cards.spawnFromCamera(c); chime(HANG); }
    else cards.spawnFromSky(c);
  });
}

/* ---------- UI ---------- */
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2800); }
const fmt = ts => ts ? new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : '';
function renderCount() {
  const n = store.wishes.length;
  $('count').textContent = n ? `${n} wish card${n === 1 ? '' : 's'} on the tree` : 'No wishes yet. Hang the first one!';
  $('listN').textContent = n;
}
function renderList() {
  const ul = $('list'); ul.textContent = '';
  if (!store.wishes.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'The tree is still bare. Tap “Write a wish” below to hang the first card.'; ul.append(li); }
  [...store.wishes].reverse().forEach(wi => {
    const li = document.createElement('li'), b = document.createElement('button'), t = document.createElement('span'), m = document.createElement('span');
    b.type = 'button'; b.style.setProperty('--c', (PALETTES[wi.color] || PALETTES.red).list);
    t.className = 't'; t.textContent = wi.text; m.className = 'm'; m.textContent = `${wi.name}　${fmt(wi.createdAt)}`;
    b.append(t, m); b.addEventListener('click', () => { $('drawer').close(); openReader(wi); });
    li.append(b); ul.append(li);
  });
  $('dFoot').textContent = store.mode === 'local' ? 'Local preview: wishes are saved only in this browser.'
    : 'Everyone who opens this link can see these wishes. You can delete your own cards from this device.';
}
let readerWish = null;
function openReader(wi) {
  readerWish = wi; const d = $('reader');
  d.className = 'reader t-' + (COLORS.includes(wi.color) ? wi.color : 'red');
  $('rMsg').textContent = wi.text; $('rWho').textContent = '— ' + wi.name; $('rWhen').textContent = fmt(wi.createdAt);
  const del = $('rDel'); del.dataset.arm = ''; del.textContent = 'Delete this card'; del.hidden = !store.canDelete(wi);
  d.showModal(); chime(READ);
}
$('rClose').onclick = () => $('reader').close();
$('rDel').onclick = async () => {
  const del = $('rDel');
  if (!del.dataset.arm) { del.dataset.arm = '1'; del.textContent = 'Tap again to delete'; return; }
  if (readerWish && await store.remove(readerWish)) { $('reader').close(); toast('Card taken off the tree'); }
};
function openComposer() {
  $('cNote').textContent = store.mode === 'local' ? 'Local preview: wishes are saved only on this device.' : 'Your name is shown with your wish to everyone who opens this link.';
  try { const n = localStorage.getItem('xmas-name'); if (n && !$('fName').value) $('fName').value = n; } catch {}
  $('composer').showModal(); setTimeout(() => ($('fName').value ? $('fText') : $('fName')).focus(), 30);
}
$('writeBtn').onclick = openComposer;
$('cCancel').onclick = () => $('composer').close();
$('fText').addEventListener('input', () => { $('fCount').textContent = `${[...$('fText').value].length} / 80`; });
$('cForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const text = $('fText').value.trim(), name = $('fName').value.trim() || 'Anonymous';
  if (!text) { $('fText').focus(); toast('Write a wish first'); return; }
  const color = new FormData($('cForm')).get('color') || 'red';
  $('cSubmit').disabled = true; spawnMine = performance.now();
  const ok = await store.add({ text: text.slice(0, 80), name: name.slice(0, 16), color, createdAt: Date.now() });
  $('cSubmit').disabled = false;
  if (ok) { try { localStorage.setItem('xmas-name', name); } catch {} $('fText').value = ''; $('fCount').textContent = '0 / 80'; $('composer').close(); toast('Your wish is on the tree'); }
  else spawnMine = 0;
});
$('listBtn').onclick = () => { renderList(); $('drawer').showModal(); };
$('dClose').onclick = () => $('drawer').close();
['composer', 'reader', 'drawer'].forEach(id => $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).close(); }));

/* ---------- sound: tiny synthesized bells ---------- */
let soundOn = true; try { soundOn = localStorage.getItem('xmas-sound') !== '0'; } catch {}
$('soundBtn').setAttribute('aria-pressed', soundOn);
let actx = null;
const OPEN = [1046.5, 1318.5, 1568, 2093, 2637], CLOSE = [2093, 1568, 1318.5, 1046.5, 784], HANG = [784, 987.8, 1174.7, 1568], READ = [1318.5, 1975.5];
const THEME_SEQ = [[1046.5, 1318.5, 1568], [392, 466.2, 587.3, 784], [1318.5, 1568, 1975.5, 2349.3, 2637]];
function chime(seq) {
  if (!soundOn || !userActed) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const out = actx.createGain(); out.gain.value = .5; out.connect(actx.destination);
    seq.forEach((f, i) => {
      const t = actx.currentTime + i * .075, g = actx.createGain();
      [[f, 'sine', .14], [f * 2.76, 'sine', .03], [f * 2, 'triangle', .025]].forEach(([fr, ty, v]) => {
        const o = actx.createOscillator(), og = actx.createGain(); o.type = ty; o.frequency.value = fr;
        og.gain.setValueAtTime(.0001, t); og.gain.exponentialRampToValueAtTime(v, t + .008); og.gain.exponentialRampToValueAtTime(.0001, t + 1.5);
        o.connect(og).connect(g); o.start(t); o.stop(t + 1.6);
      });
      g.connect(out);
    });
  } catch {}
}
let userActed = false; addEventListener('pointerdown', () => { userActed = true; }, { once: true, capture: true }); addEventListener('keydown', () => { userActed = true; }, { once: true, capture: true });
$('soundBtn').onclick = () => { soundOn = !soundOn; $('soundBtn').setAttribute('aria-pressed', soundOn); try { localStorage.setItem('xmas-sound', soundOn ? '1' : '0'); } catch {} if (soundOn) chime(READ); };

/* ---------- open / gather, spin ---------- */
let g = MODE === 'burst' ? 1 : (still ? 0 : 1), gTarget = g, orbit = 0;
function setOpen(open, silent) {
  gTarget = open ? 1 : 0;
  $('openBtn').setAttribute('aria-pressed', open); $('openLb').textContent = open ? 'Gather' : 'Scatter';
  if (!silent) chime(open ? OPEN : CLOSE);
}
$('openBtn').onclick = () => setOpen(gTarget === 0);
let spinOn = !reduce, idleT = null;
$('spinBtn').setAttribute('aria-pressed', spinOn);
$('spinBtn').onclick = () => { spinOn = !spinOn; controls.autoRotate = spinOn; $('spinBtn').setAttribute('aria-pressed', spinOn); };
if (matchMedia('(pointer: coarse)').matches) $('hint').textContent = 'Drag to rotate, pinch to zoom, tap a tag to read it';
setTimeout(() => { $('hint').style.opacity = 0; }, 9000);
controls.addEventListener('start', () => { controls.autoRotate = false; clearTimeout(idleT); $('hint').style.opacity = 0; });
controls.addEventListener('end', () => { clearTimeout(idleT); idleT = setTimeout(() => { controls.autoRotate = spinOn; }, 3500); });
addEventListener('keydown', e => {
  if (e.target !== document.body) return;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setOpen(gTarget === 0); }
  if (e.key === 't' || e.key === 'T') setTheme((themeI + 1) % THEMES.length);
});

/* ---------- picking ---------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let hovered = null, down = null, needPick = false;
const cv = renderer.domElement;
const setNdc = e => { const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); };
const pickCard = () => { ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(cards.meshes(), true)[0]; return h ? h.object.userData.card : null; };
cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { setNdc(e); needPick = true; } });
cv.addEventListener('pointerleave', () => { hovered = null; cv.style.cursor = ''; });
cv.addEventListener('pointerup', e => {
  if (!down) return; const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]); down = null; if (moved > 7) return;
  setNdc(e); const c = pickCard();
  if (c) { if (c.w.placeholder) openComposer(); else { c.flip = 1; openReader(c.w); } return; }
  ray.setFromCamera(ndc, camera);
  if (gTarget === 0 && ray.intersectObject(tree.core, false).length) setOpen(true);
});

/* ---------- resize ---------- */
function resize() {
  const W = innerWidth, H = innerHeight;
  camera.aspect = W / H; camera.updateProjectionMatrix();
  renderer.setSize(W, H); composer.setSize(W, H); bloom.setSize(W, H);
  const scale = H * renderer.getPixelRatio() / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  tree.lightsMat.uniforms.uScale.value = scale; world.snowMat.uniforms.uScale.value = scale; magic.setScale(scale);
  const fd = fitDistance(); controls.minDistance = Math.min(7, fd * .6); controls.maxDistance = Math.max(26, fd * 1.35);
}
addEventListener('resize', resize); resize();

/* ---------- intro + loop ---------- */
const fd = fitDistance();
const camEnd = new V3(0, .9, fd).add(TARGET), camStart = new V3(fd * .55, 7.5, fd * 1.55).add(TARGET);
let intro = still ? 1 : 0;
camera.position.copy(still ? camEnd : camStart); camera.lookAt(TARGET);
controls.enabled = still; controls.update();
if (MODE === 'burst') setOpen(true, true);
setTimeout(() => { if (!still) setOpen(false, true); }, 700);
paintUI();

const clock = new THREE.Clock(); let time = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05); time += dt;
  if (intro < 1) {
    intro = Math.min(1, intro + dt / 3.6); const e = ease(intro);
    camera.position.lerpVectors(camStart, camEnd, e); camera.lookAt(TARGET);
    if (intro === 1) { controls.enabled = true; controls.update(); }
  } else controls.update();
  let pulse = 0;
  if (tt < 1) {
    tt = Math.min(1, tt + dt / (reduce ? .5 : 1.8)); const e = ease(tt);
    lerpVals(vals, vFrom, vTo, e); w.lerpVectors(wFrom, wTo, e);
    pulse = reduce ? 0 : .22 * Math.sin(Math.PI * tt);
  }
  world.apply(vals, renderer, bloom); tree.apply(vals, w); heart.color.copy(vals.heart);
  if (g !== gTarget) { const st = dt / (reduce ? .6 : 2.7); g = gTarget > g ? Math.min(gTarget, g + st) : Math.max(gTarget, g - st); }
  orbit = g === 0 ? 0 : orbit + dt * g;
  const eS = tree.update(g, orbit, time, dt, Math.max(g, pulse));
  world.update(dt, time, vals);
  magic.update(dt, time, vals.magic, ease(g));
  heart.intensity = 20 + Math.sin(time * 2.1) * 3 + eS * 10;
  if (needPick) { needPick = false; const c = pickCard(); if (c !== hovered) { hovered = c; cv.style.cursor = c ? 'pointer' : ''; } }
  cards.update(dt, g, orbit, time, hovered);
  composer.render();
  if (!window.__treeReady) { window.__treeReady = true; $('loader').classList.add('done'); }
});

renderCards([]);
store.connect();
if (MODE === 'write') setTimeout(openComposer, still ? 0 : 1800);
/** Handy in the browser console: __xmas.setTheme(1), __xmas.setOpen(true) */
window.__xmas = { scene, camera, setTheme, setOpen, get theme() { return THEMES[themeI].id; } };
