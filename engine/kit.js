// Shared kit: renderer, palette, materials, characters and helpers. 1080x1920, 30 fps, stylised cartoon look.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE };
export const W = 1080, H = 1920, FPS = 30;

// ---------- renderer / overlay ----------
export const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setSize(W, H, false);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.outputColorSpace = THREE.SRGBColorSpace;
export const out = document.createElement('canvas'); out.width = W; out.height = H;
export const ctx = out.getContext('2d');

// ---------- palette (bright, warm, high contrast) ----------
export const C = {
  sky1: 0x3d9bff, sky2: 0xbfe6ff, grass: 0x6cc04a, grass2: 0x4fa236, dirt: 0xc8925a,
  wood: 0x9a5b34, woodDark: 0x6b3a20, roof: 0xb8432f, white: 0xfff6e8,
  skin: 0xf2c29b, skinDark: 0xd99a72, hair: 0x5a3a22, dress: 0x3f6fb5, apron: 0xfffaf0,
  meat: 0xd2283a, meatDark: 0x8e1424, fat: 0xffd9d0, iron: 0x2a2a30, fire: 0xff8a1e,
  overall: 0x3b5c99, shirt1: 0xe8d9b0, shirt2: 0xc94f3d, hat: 0x7a5a32,
  vulture: 0x2b2522, vultureHead: 0xd8424a, brass: 0xd9a441, glass: 0xcfefff,
};

export const glossEnv = () => envFor(0x2a86f5, 0xdfeeff, 0x6b7a4a);
export function mat(color, o = {}) {
  return new THREE.MeshStandardMaterial({ ...((o.r ?? 0.75) < 0.5 || o.m ? { envMap: glossEnv(), envMapIntensity: 0.8 } : {}), color, roughness: o.r ?? 0.75, metalness: o.m ?? 0, flatShading: o.flat ?? true, ...(o.extra || {}) });
}
export const meatMat = () => new THREE.MeshPhysicalMaterial({ color: C.meat, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2, flatShading: true });
export const glassMat = () => new THREE.MeshPhysicalMaterial({ color: C.glass, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.28, metalness: 0, clearcoat: 1, side: THREE.DoubleSide });

// ---------- scene setup v2 ----------
var _pm = null, _env = {};
function envFor(top, bot, gnd) {
  _env = _env || {}; const key = [top, bot, gnd].join(); if (_env[key]) return _env[key];
  _pm = _pm || new THREE.PMREMGenerator(renderer); const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(bot) }, g: { value: new THREE.Color(gnd) } }, vertexShader: 'varying vec3 p; void main(){p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a,b,g; varying vec3 p; void main(){ vec3 c=p.y>0.?mix(b,a,pow(p.y,.6)):mix(b*.7,g,min(1.,-p.y*4.)); c+=vec3(.5,.42,.3)*pow(max(dot(normalize(p),normalize(vec3(.5,.75,.4))),0.),4.); gl_FragColor=vec4(c,1.); }' })));
  return (_env[key] = _pm.fromScene(s, 0.02).texture);
}
export function makeScene({ fog = true, skyTop = 0x2a86f5, skyBot = 0xbfe4ff, ground = 0x5c8a34, sunPos = [26, 44, 30], sh = 14, shC = [0.5, 0, 1] } = {}) {
  const scene = new THREE.Scene();
  const sm = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color(skyTop) }, bot: { value: new THREE.Color(skyBot) }, sd: { value: new THREE.Vector3(...sunPos).normalize() } },
    vertexShader: 'varying vec3 vp; void main(){ vp=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top,bot,sd; varying vec3 vp; void main(){ float h=clamp(vp.y*1.25+.06,0.,1.); vec3 c=mix(bot,top,pow(h,.62)); float s=max(dot(normalize(vp),sd),0.); c+=vec3(1.,.85,.55)*(pow(s,8.)*.12+pow(s,90.)*.5)+vec3(6.,5.4,4.)*smoothstep(.9993,.9997,s); gl_FragColor=vec4(c,1.); }' });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), sm); dome.frustumCulled = false; scene.add(dome); scene.userData.dome = dome;
  if (fog) scene.fog = new THREE.Fog(0xb9dcf2, 60, 620);
  
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0xcdbfa0, 2.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe6bd, 3.3);
  sun.position.set(sunPos[0] + shC[0], sunPos[1], sunPos[2] + shC[2]); sun.target.position.set(...shC); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const s = sun.shadow.camera; s.left = -sh; s.right = sh; s.top = sh; s.bottom = -sh; s.near = 1; s.far = 160;
  sun.shadow.bias = -0.0007 * Math.max(1, sh / 14); sun.shadow.normalBias = 0.05 * Math.max(1, sh / 14); sun.shadow.radius = 3.5;
  scene.add(sun); scene.add(sun.target);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.12, 1600);
  return { scene, cam, sun, hemi };
}
export function shadowAll(o) { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; if (m.material.side === THREE.DoubleSide) m.material.shadowSide = THREE.BackSide; } }); return o; }

// ---------- easing / time helpers ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = t => Math.pow(clamp(t), 3);
export const back = t => { t = clamp(t); const c = 1.70158, c3 = c + 1; return 1 + c3 * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export function v3(a) { return new THREE.Vector3(...a); }
export function lerpV(a, b, t) { return new THREE.Vector3(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)); }
// Catmull-Rom camera path through keys [[x,y,z],...]; u in 0..1
export function path(keys) { const c = new THREE.CatmullRomCurve3(keys.map(v3), false, 'centripetal'); return u => c.getPoint(clamp(u)); }
export function look(cam, pos, target, roll = 0) { cam.position.copy(pos); cam.up.set(Math.sin(roll), Math.cos(roll), 0); cam.lookAt(target); }
// deterministic random
export function rng(seed = 1) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ---------- environment builders v2 ----------
const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function vnoise(x, y, z = 0) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), L = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => hash3(X + i, Y + j, Z + k); return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w); }
const hillY = (x, z) => { const d = Math.hypot(x, z); return d < 45 ? 0 : (Math.sin(x * 0.011) * Math.cos(z * 0.009) * 14 + Math.sin(x * 0.03 + z * 0.02) * 4 + 5) * clamp((d - 45) / 110) ** 1.4; };
const dirtK = (x, z) => { // bare earth: around the fire + a trodden path to the porch
  const n = vnoise(x * 1.7, z * 1.7) * 0.7 + vnoise(x * 5, z * 5) * 0.3; const a = 1 - (Math.hypot(x, z) - 0.95 - n * 0.7) / 0.7;
  const ax = -0.6, az = -0.8, bx = -6, bz = -6.3, t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)); const dp = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t); return clamp(Math.max(a, 1 - (dp - 0.25 - n * 0.45) / 0.4)); };
const GC = [0x6a9a3a, 0x8fb84a, 0xb9cf62, 0xb88a58].map(c => new THREE.Color(c));
function groundCol(x, z, out) { const n = vnoise(x * 0.09, z * 0.09) * 0.6 + vnoise(x * 0.4 + 9, z * 0.4) * 0.4; out.copy(GC[0]).lerp(GC[1], clamp(n * 1.7 - 0.25)); if (n > 0.6) out.lerp(GC[2], (n - 0.6) * 1.6); const d = Math.hypot(x, z) < 16 ? dirtK(x, z) : 0; if (d > 0) out.lerp(GC[3], d * 0.92); return out; }
export const wind = { value: 0 };
export function makeGround() {
  const g = new THREE.Group(), c = new THREE.Color();
  const mk = (size, seg, y, flat) => { const geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position, col = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, flat ? y : hillY(x, z) + y); groundCol(x, z, c); col.push(c.r, c.g, c.b); } geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.4 })); m.receiveShadow = true; g.add(m); };
  mk(1300, 200, -0.03); mk(64, 230, 0, true); return g;
}
const _t = {};
function bladeGeo() { const g = new THREE.BufferGeometry(); const w = 0.5, v = [-w, 0, 0, w, 0, 0, -w * 0.72, 0.5, 0.1, w * 0.72, 0.5, 0.1, 0, 1, 0.38]; g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0.1, 0, 1, 0.1, 0, 1, 0.1, 0, 1, 0.1, 0, 1, 0.2], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); return g; }
// real grass: instanced blades swaying in the wind. avoid = [[x,z,r]...]
export function makeGrass({ n = 52000, cx = 0.5, cz = 2, R = 17, avoid = [], seed = 5 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: 0.45 });
  m.onBeforeCompile = s => { s.uniforms.uT = wind; s.vertexShader = 'uniform float uT; varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vH=position.y; vec3 ip=instanceMatrix[3].xyz; float ws=sin(ip.x*.7+uT*1.7+sin(ip.z*.5+uT*.6)*1.4)*.5+sin(ip.z*1.9+ip.x*1.1+uT*3.6)*.22; transformed.z+=ws*.55*vH*vH; transformed.y-=abs(ws)*.12*vH;`);
    s.fragmentShader = 'varying float vH;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb*=mix(.62,1.32,vH);').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);'); };
  const im = new THREE.InstancedMesh(bladeGeo(), m, n), r = rng(seed), o = new THREE.Object3D(), c = new THREE.Color(); let i = 0, g = 0;
  while (i < n && g++ < n * 3) { const rr = R * Math.pow(r(), 0.62), a = r() * 6.2832, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr; if (dirtK(x, z) > r() * 0.8 + 0.12) continue; if (avoid.some(q => Math.hypot(x - q[0], z - q[1]) < q[2])) continue;
    const lx = x + 7, lz = z + 11, cs = Math.cos(-0.25), sn = Math.sin(-0.25); const hx = lx * cs + lz * sn, hz = -lx * sn + lz * cs; if (Math.abs(hx) < 4.4 && hz > -3.1 && hz < 5.3) continue;
    const far = rr / R, h = (0.055 + r() * 0.075) * (1 + far * 0.7) * (0.75 + vnoise(x * 0.6, z * 0.6) * 0.6); o.position.set(x, -0.004, z); o.rotation.set(0, r() * 6.28, 0); o.scale.set(0.017 + 0.022 * far + r() * 0.008, h, h); o.updateMatrix(); im.setMatrixAt(i, o.matrix); groundCol(x, z, c).multiplyScalar(0.92 + r() * 0.45); if (r() < 0.12) c.lerp(GC[2], 0.6); im.setColorAt(i, c); i++; }
  im.count = i; im.receiveShadow = true; im.frustumCulled = false; return im;
}
export function makeFlowers(n = 260, seed = 8, R = 16) {
  const g = new THREE.Group(), r = rng(seed), P = [0xffffff, 0xffd84a, 0xff8fb0, 0xb79bff], o = new THREE.Object3D(); const pg = new THREE.CircleGeometry(0.5, 7); pg.rotateX(-Math.PI / 2); const cp = pg.attributes.position; for (let i = 1; i < cp.count; i++) { const k = i % 2 ? 1 : 0.72; cp.setXYZ(i, cp.getX(i) * k, 0.08, cp.getZ(i) * k); }
  const pet = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 }), n), ctr = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshStandardMaterial({ color: 0xf2a71b }), n), st = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.005, 1, 4), new THREE.MeshStandardMaterial({ color: 0x4f8a2c }), n), c = new THREE.Color(); let i = 0, q = 0;
  while (i < n && q++ < n * 9) { const cl = Math.floor(r() * 26), a = hash3(cl, 1, 2) * 6.28, d = 2.8 + hash3(cl, 3, 4) * (R - 3), x = 1 + Math.cos(a) * d + (r() - 0.5) * 1.8, z = 2 + Math.sin(a) * d + (r() - 0.5) * 1.8; if (Math.hypot(x - 1.4, z - 0.6) < 1.6 || dirtK(x, z) > 0.05 || (z < -5 && x < 2)) continue; const h = 0.1 + r() * 0.09; o.position.set(x, h, z); o.rotation.set((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5); o.scale.setScalar(0.055 + r() * 0.035); o.updateMatrix(); pet.setMatrixAt(i, o.matrix); ctr.setMatrixAt(i, o.matrix); pet.setColorAt(i, c.set(P[cl % 4])); o.position.y = h / 2; o.rotation.set(0, 0, 0); o.scale.set(1, h, 1); o.updateMatrix(); st.setMatrixAt(i, o.matrix); i++; }
  for (const m of [pet, ctr, st]) { m.count = i; m.receiveShadow = true; m.frustumCulled = false; g.add(m); } return g;
}
function leafGeo(seed) { let g = new THREE.IcosahedronGeometry(1, 5); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); const p = g.attributes.position, col = [], a = new THREE.Color(0x2c6a24), b = new THREE.Color(0x86bf42), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), n = vnoise(v.x * 3.1 + seed * 7 + 20, v.y * 3.1 + 20, v.z * 3.1 + 20), f = vnoise(v.x * 9 + 40, v.y * 9 + 40 + seed, v.z * 9 + 40); v.multiplyScalar(0.72 + n * 0.42 + f * 0.13); p.setXYZ(i, v.x, v.y, v.z); c.copy(a).lerp(b, clamp(0.38 + v.y * 0.42 + (f - 0.5) * 0.75)); col.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; }
export function makeTree(s = 1, seed = 1) {
  _t.l = _t.l || [1, 2, 3].map(leafGeo); _t.m = _t.m || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.5 }); _t.b = _t.b || mat(0x6e4a30, { flat: false, r: 0.95 });
  const g = new THREE.Group(), r = rng(seed * 13 + 1), h = 2.2 * s;
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.34 * s, h, 9), _t.b); tr.position.y = h / 2; g.add(tr);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.12 * s, 1.5 * s, 6), _t.b); const a = i * 2.1 + r(); b.position.set(Math.cos(a) * 0.45 * s, h + 0.35 * s, Math.sin(a) * 0.45 * s); b.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); g.add(b); }
  for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(_t.l[i % 3], _t.m), a = i * 1.05 + r(), top = i === 6, d = top ? 0 : 0.95 * s; f.position.set(Math.cos(a) * d, h + (top ? 1.9 : 0.75 + (i % 2) * 0.6) * s, Math.sin(a) * d); f.scale.setScalar((top ? 1.05 : 0.95 + r() * 0.3) * s); f.rotation.y = r() * 6; g.add(f); }
  return shadowAll(g);
}
export const plankMat = (hex, vert = false, rep = 1) => { const key = hex + '' + vert + rep; if (_t[key]) return _t[key]; const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x = cv.getContext('2d'), r = rng(hex % 97 + 3), b = new THREE.Color(hex), n = 8; for (let i = 0; i < n; i++) { const k = 0.9 + r() * 0.16; x.fillStyle = '#' + b.clone().multiplyScalar(k).getHexString(); const a = i * 512 / n; vert ? x.fillRect(a, 0, 64, 512) : x.fillRect(0, a, 512, 64); x.globalAlpha = 0.09; x.strokeStyle = '#2a1408'; for (let j = 0; j < 9; j++) { x.lineWidth = 1 + r() * 1.5; const o = a + r() * 64; x.beginPath(); vert ? (x.moveTo(o, 0), x.bezierCurveTo(o + 5, 150, o - 5, 350, o + 2, 512)) : (x.moveTo(0, o), x.bezierCurveTo(150, o + 5, 350, o - 5, 512, o + 2)); x.stroke(); } x.globalAlpha = 0.5; x.fillStyle = '#23140c'; vert ? x.fillRect(a, 0, 3.5, 512) : x.fillRect(0, a, 512, 3.5); x.globalAlpha = 0.35; x.fillStyle = '#fff'; vert ? x.fillRect(a + 4, 0, 2, 512) : x.fillRect(0, a + 4, 512, 2); x.globalAlpha = 1; }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; return (_t[key] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, envMapIntensity: 0.6 })); };
function gable(w, h, d, m) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4); return new THREE.Mesh(g, m); }
function shingleRoof(w, h, d, over, hex) { // ridge along x; rows of overlapping shingles
  const g = new THREE.Group(), L = Math.hypot(d / 2 + over, h * (1 + over / (d / 2))), a = Math.atan2(h, d / 2), rows = Math.round(L / 0.42), cols = Math.round((w + over * 2) / 0.46), im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.44, 0.07, 0.56), new THREE.MeshStandardMaterial({ roughness: 0.8, envMapIntensity: 0.6 }), rows * cols * 2 + 4), o = new THREE.Object3D(), c = new THREE.Color(), r = rng(9); let i = 0;
  for (const s of [1, -1]) for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const q = (y + 0.5) / rows * L; o.position.set(-w / 2 - over + (x + 0.5 + (y % 2 ? 0.22 : -0.02)) * (w + 2 * over) / cols, h - Math.sin(a) * q + 0.07, s * Math.cos(a) * q); o.rotation.set(s * (a - 0.09), 0, (r() - 0.5) * 0.03); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(hex).multiplyScalar(0.78 + r() * 0.42)); i++; }
  im.count = i; im.castShadow = im.receiveShadow = true; g.add(im); const rd = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, w + over * 2, 10), mat(new THREE.Color(hex).multiplyScalar(0.7).getHex(), { flat: false })); rd.rotation.z = Math.PI / 2; rd.position.y = h + 0.1; g.add(rd); return g; }
export function makeHouse() {
  const g = new THREE.Group(), wall = plankMat(0xf4ead6, false, 1), trim = mat(0xffffff, { flat: false, r: 0.6 }), sh = mat(0x3f7f78, { flat: false }), add = (ge, m, x, y, z) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); g.add(o); return o; };
  const bx = new THREE.BoxGeometry(8, 3.9, 6), uv = bx.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.4, uv.getY(i) * 1.4); add(bx, wall, 0, 2.25, 0);
  add(new THREE.BoxGeometry(8.2, 0.5, 6.2), mat(0x9a928a, { flat: false, r: 0.95 }), 0, 0.25, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(new THREE.BoxGeometry(0.24, 3.9, 0.24), trim, x * 3.96, 2.25, z * 2.96);
  add(new THREE.BoxGeometry(8.5, 0.22, 6.5), trim, 0, 4.24, 0);
  const gb = gable(6.2, 2.5, 8, wall); gb.rotation.y = Math.PI / 2; gb.position.y = 4.3; g.add(gb); const rf = shingleRoof(8, 2.55, 6.2, 0.55, 0xc4452f); rf.position.y = 4.35; g.add(rf);
  const door = add(new THREE.BoxGeometry(1.3, 2.4, 0.15), plankMat(0x8a4a2a, true, 0.6), 0, 1.5, 3.05); door.position.y = 1.2; door.name = 'door'; const kn = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), mat(0xe0b04a, { flat: false, m: 0.8, r: 0.3 })); kn.position.set(0.5, 0, 0.11); door.add(kn);
  for (const x of [-0.75, 0.75]) add(new THREE.BoxGeometry(0.16, 2.6, 0.2), trim, x, 1.3, 3.06); add(new THREE.BoxGeometry(1.8, 0.2, 0.26), trim, 0, 2.62, 3.07);
  for (const x of [-2.6, 2.6]) { add(new THREE.BoxGeometry(1.15, 1.35, 0.08), mat(0x7fc4ee, { flat: false, r: 0.08, m: 0.1 }), x, 2.5, 3.02); for (const q of [-0.62, 0, 0.62]) add(new THREE.BoxGeometry(q ? 0.12 : 0.05, 1.5, 0.13), trim, x + q, 2.5, 3.05); for (const q of [-0.72, 0, 0.72]) add(new THREE.BoxGeometry(1.36, q ? 0.13 : 0.05, 0.13), trim, x, 2.5 + q, 3.05); for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.46, 1.5, 0.07), sh, x + s * 0.93, 2.5, 3.06); for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(0.36, 0.05, 0.05), mat(0x336a64, { flat: false }), x + s * 0.93, 1.92 + i * 0.23, 3.1); }
    add(new THREE.BoxGeometry(1.5, 0.22, 0.3), mat(0x8a5531, { flat: false }), x, 1.62, 3.2); for (let i = 0; i < 9; i++) { const f = add(new THREE.SphereGeometry(0.09, 8, 7), mat([0xff5d73, 0xffd84a, 0xffffff, 0x5a9a3a][i % 4], { flat: false }), x - 0.62 + i * 0.155, 1.78 + (i % 2) * 0.05, 3.22); f.scale.y = 0.8; } }
  add(new THREE.BoxGeometry(8.6, 0.3, 2.2), plankMat(0xa86d42, false, 1), 0, 0.15, 4.1); add(new THREE.BoxGeometry(2, 0.15, 0.5), plankMat(0xa86d42, false, 1), 0, 0.075, 5.4);
  const brick = mat(0xa9553f, { flat: false, r: 0.95 }); add(new THREE.BoxGeometry(0.85, 2.6, 0.85), brick, 2.4, 6.2, -0.8); add(new THREE.BoxGeometry(1.05, 0.2, 1.05), mat(0x8a4030, { flat: false }), 2.4, 7.45, -0.8);
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return g;
}
export function makeBarn() {
  const g = new THREE.Group(), red = plankMat(0xc23a2c, true, 1), tr = mat(0xfff6ea, { flat: false }), add = (ge, m, x, y, z) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); g.add(o); return o; };
  const prof = [[-4.5, 0], [-4.5, 5.4], [-3.1, 8], [0, 9.6], [3.1, 8], [4.5, 5.4], [4.5, 0]], s = new THREE.Shape(prof.map(p => new THREE.Vector2(...p))), ge = new THREE.ExtrudeGeometry(s, { depth: 10, bevelEnabled: false }); ge.translate(0, 0, -5); const uv = ge.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4); add(ge, red, 0, 0, 0);
  for (let i = 1; i < 5; i++) { const a = prof[i], b = prof[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.35, o = add(new THREE.BoxGeometry(L, 0.18, 11), plankMat(0x6b5446, true, 1), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.08, 0); o.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]); const e = add(new THREE.BoxGeometry(L, 0.28, 0.12), tr, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.05, 5.5); e.rotation.z = o.rotation.z; }
  add(new THREE.BoxGeometry(3.6, 4.2, 0.12), red, 0, 2.1, 5.05); for (const [x, y, w, h, r] of [[-1.75, 2.1, 0.24, 4.3, 0], [1.75, 2.1, 0.24, 4.3, 0], [0, 4.2, 3.74, 0.24, 0], [0, 0.12, 3.74, 0.24, 0], [0, 2.1, 0.2, 4.2, 0], [-0.88, 2.1, 0.17, 4.3, 0.38], [-0.88, 2.1, 0.17, 4.3, -0.38], [0.88, 2.1, 0.17, 4.3, 0.38], [0.88, 2.1, 0.17, 4.3, -0.38]]) { const o = add(new THREE.BoxGeometry(w, h, 0.1), tr, x, y, 5.15); o.rotation.z = r; }
  add(new THREE.BoxGeometry(1.5, 1.5, 0.1), mat(0x2a1c16), 0, 6.7, 5.03); for (const q of [-0.8, 0.8]) { add(new THREE.BoxGeometry(0.18, 1.78, 0.12), tr, q, 6.7, 5.1); add(new THREE.BoxGeometry(1.78, 0.18, 0.12), tr, 0, 6.7 + q, 5.1); }
  return shadowAll(g);
}
export function makeFence(len = 20, n = 10) { // still n+3 children (posts + 2 rails)
  const g = new THREE.Group(), m = plankMat(0xb98a5e, true, 0.5), r = rng(len);
  for (let i = 0; i <= n; i++) { const ge = new THREE.CylinderGeometry(0.1, 0.13, 1.5, 8); const p = new THREE.Mesh(ge, m); p.position.set(-len / 2 + i * len / n, 0.72, 0); p.rotation.set((r() - 0.5) * 0.08, r() * 6, (r() - 0.5) * 0.08); g.add(p); }
  for (const y of [0.55, 1.12]) { const q = new THREE.CylinderGeometry(0.065, 0.075, len, 7, 24); q.rotateZ(Math.PI / 2); const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.sin(p.getX(i) * 1.9 + y * 9) * 0.03); q.computeVertexNormals(); const l = new THREE.Mesh(q, plankMat(0xb98a5e, false, 0.5)); l.position.y = y; g.add(l); }
  return shadowAll(g);
}
const glowTex = () => { if (_t.glow) return _t.glow; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return (_t.glow = new THREE.CanvasTexture(c)); };
export function makeKettle() {
  const g = new THREE.Group(), iron = mat(0x34343c, { r: 0.42, m: 0.55, flat: false });
  const pr = [[0.02, 0.42], [0.35, 0.46], [0.68, 0.68], [0.84, 1.0], [0.84, 1.3], [0.76, 1.52], [0.74, 1.58], [0.83, 1.66], [0.83, 1.7], [0.74, 1.7], [0.7, 1.6], [0.74, 1.4]].map(p => new THREE.Vector2(...p)); g.add(new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pr).getPoints(50), 48), iron));
  const soap = new THREE.Mesh(new THREE.CircleGeometry(0.735, 40), mat(0xf6e6b4, { r: 0.22, flat: false })); soap.rotation.x = -Math.PI / 2; soap.position.y = 1.55; soap.name = 'soap'; g.add(soap);
  const bub = []; for (let i = 0; i < 16; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshPhysicalMaterial({ color: 0xfff8df, roughness: 0.1, transparent: true, opacity: 0.75 })); const a = i * 2.4, d = 0.12 + (i % 5) * 0.12; b.userData = { x: Math.cos(a) * d, z: Math.sin(a) * d, o: hash3(i, 2, 3), s: 0.03 + hash3(i, 5, 1) * 0.045 }; bub.push(b); g.add(b); }
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + 0.5, l = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.0, 9), iron); l.position.set(Math.cos(a) * 0.72, 0.46, Math.sin(a) * 0.72); l.rotation.set(Math.sin(a) * -0.2, 0, Math.cos(a) * 0.2); g.add(l); }
  for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.95, 9), plankMat(0x6a4026, true, 0.5)), a = i * Math.PI / 3; l.position.set(Math.cos(a) * 0.33, 0.13 + (i % 2) * 0.03, Math.sin(a) * 0.33); l.rotation.set(0, -a, Math.PI / 2 - 0.22); g.add(l); }
  for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283, s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15 + hash3(i, 1, 1) * 0.06, 1), mat(0x8f8a86, { r: 0.95 })); s.scale.y = 0.75; s.position.set(Math.cos(a) * 0.98, 0.06, Math.sin(a) * 0.98); s.rotation.set(i, i * 2, 0); g.add(s); }
  shadowAll(g);
  const fire = new THREE.Group(); fire.name = 'fire'; const fl = new THREE.LatheGeometry(new THREE.SplineCurve([[0.001, 0], [0.13, 0.1], [0.14, 0.24], [0.07, 0.45], [0.001, 0.68]].map(p => new THREE.Vector2(...p))).getPoints(16), 14);
  for (let i = 0; i < 9; i++) { const f = new THREE.Mesh(fl, new THREE.MeshBasicMaterial({ color: new THREE.Color(...[[3.2, 0.75, 0.08], [3.6, 1.5, 0.2], [4, 2.8, 0.8]][i % 3]) })); const a = i * 0.7, d = i % 3 === 2 ? 0.06 : 0.24; f.position.set(Math.cos(a) * d, 0.12, Math.sin(a) * d); f.scale.setScalar([1, 0.85, 0.6][i % 3]); f.userData.s = f.scale.x; fire.add(f); } g.add(fire);
  const light = new THREE.PointLight(0xff8a30, 5, 5); light.position.y = 0.6; g.add(light);
  g.userData.update = t => { light.intensity = 5 + Math.sin(t * 17) + Math.sin(t * 29) * 0.8; fire.children.forEach((f, i) => { const s = f.userData.s; f.scale.set(s, s * (0.75 + 0.3 * Math.sin(t * 13 + i * 2) + 0.14 * Math.sin(t * 23 + i)), s); f.rotation.set(Math.sin(t * 9 + i) * 0.13, 0, Math.cos(t * 7 + i * 2) * 0.13); }); bub.forEach(b => { const d = b.userData, u = (t * 0.7 + d.o) % 1; b.position.set(d.x, 1.545 + u * 0.03, d.z); b.scale.setScalar(d.s * Math.sin(Math.min(1, u * 1.12) * Math.PI * 0.55 + 0.02) * (u > 0.93 ? 0.01 : 1)); b.scale.y *= 0.7; }); };
  return g;
}
export function makeSteam(n = 12) {
  const g = new THREE.Group(), r = rng(7); for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffffff, transparent: true, depthWrite: false })); s.userData.o = i / n; s.userData.a = r() * 6; g.add(s); }
  g.userData.update = t => g.children.forEach((s, i) => { const u = (t * 0.28 + s.userData.o) % 1, a = s.userData.a; s.position.set(Math.cos(a) * 0.25 * (1 - u) + Math.sin(t * 0.8 + i) * 0.22 * u + u * u * 0.5, u * 2.1, Math.sin(a) * 0.25); s.scale.setScalar(0.35 + u * 1.15); s.material.opacity = 0.3 * Math.sin(Math.min(1, u * 1.05) * Math.PI) ** 0.8; }); return g;
}
export function makeSplash(n = 26, seed = 4, color = 0xb0152a, size = 0.04) { // droplets thrown out ballistically; update(u seconds since impact)
  const g = new THREE.Group(), r = rng(seed), m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.15, clearcoat: 1 }); for (let i = 0; i < n; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), m), a = r() * 6.28, v = 0.5 + r() * 1.5; d.userData = { x: Math.cos(a) * v, z: Math.sin(a) * v, y: 1.4 + r() * 2.2, s: size * (0.35 + r() * 0.8) }; d.castShadow = true; g.add(d); }
  g.userData.update = u => g.children.forEach(d => { const q = d.userData, T = q.y / 4.9; d.visible = u > 0 && u < T; if (!d.visible) return; const vy = q.y - 9.8 * u; d.position.set(q.x * u, 0.05 + q.y * u - 4.9 * u * u, q.z * u); const st = 1 + Math.hypot(vy, 1) * 0.28; d.scale.set(q.s / Math.sqrt(st), q.s * st, q.s / Math.sqrt(st)); d.rotation.set(Math.atan2(q.z, vy) * 0.8, 0, -Math.atan2(q.x, vy) * 0.8); }); return g; }

// ---------- meat v2: marbled, wet, fat cap ----------
const meatGeos = {};
function meatGeo(seed, hi) {
  const k = seed % 6, key = k + (hi ? 'h' : ''); if (meatGeos[key]) return meatGeos[key];
  let g = new THREE.IcosahedronGeometry(1, hi ? 26 : 3); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const p = g.attributes.position, col = [], red = new THREE.Color(0xc4202e), dk = new THREE.Color(0x7e0d1c), fat = new THREE.Color(0xffe3d3), c = new THREE.Color(), S = k * 5.3 + 11;
  for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), n1 = vnoise(v.x * 1.5 + S, v.y * 1.5 + S, v.z * 1.5 + S), n2 = vnoise(v.x * 4.5 + S, v.y * 4.5 + 3, v.z * 4.5 + S), n3 = vnoise(v.x * 13 + S, v.y * 13, v.z * 13 + S);
    const w = vnoise(v.x * 2.3 + S + n2 * 1.3, v.y * 2.3 + 7, v.z * 2.3 + S), vein = 1 - Math.min(1, Math.abs(w - 0.5) * (hi ? 15 : 9)), cap = clamp((v.x * Math.cos(k) + v.z * Math.sin(k) - 0.68 + n2 * 0.22) * 9);
    v.multiplyScalar(0.66 + n1 * 0.55 + n2 * 0.12 + (hi ? n3 * 0.035 : 0) + cap * 0.05 + vein * 0.012); v.y *= 0.5; v.y = v.y < -0.24 ? -0.24 + (v.y + 0.24) * 0.3 : v.y; p.setXYZ(i, v.x, v.y, v.z);
    c.copy(red).lerp(dk, clamp(n2 * 1.3 - 0.35) * 0.75); c.lerp(fat, Math.max(vein * vein * 0.8 * clamp(n1 * 2.2 - 0.5), cap * 0.92)); c.multiplyScalar(0.88 + n3 * 0.24); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return (meatGeos[key] = g);
}
let _meatMat;
export function makeMeat(size = 0.15, seed = 1, hi = size >= 0.18) {
  _meatMat = _meatMat || new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.12, envMap: glossEnv(), envMapIntensity: 0.75 });
  const m = new THREE.Mesh(meatGeo(seed, hi), _meatMat); m.scale.setScalar(size); m.castShadow = true; m.receiveShadow = true; return m;
}
// A deterministic meat rain field. Pieces fall from y0 onto groundY inside rect [x0,x1]x[z0,z1],
// starting between tStart..tEnd. update(t) positions them; landed pieces rest (flattened slightly) — no clipping.
export function makeMeatRain({ n = 300, x0 = -15, x1 = 15, z0 = -40, z1 = 40, y0 = 60, groundY = 0.05, tStart = 0, tEnd = 6, size = [0.06, 0.22], speed = 22, seed = 9 } = {}) {
  const g = new THREE.Group(), r = rng(seed); const items = [];
  for (let i = 0; i < n; i++) {
    const s = lerp(size[0], size[1], Math.pow(r(), 2)); const m = makeMeat(s, i + seed);
    const it = { m, x: lerp(x0, x1, r()), z: lerp(z0, z1, r()), t0: lerp(tStart, tEnd, r()), spin: (r() - .5) * 10, ry: r() * 6, wob: r() * 6 };
    items.push(it); g.add(m);
  }
  g.userData.items = items;
  g.userData.update = t => items.forEach(it => {
    const fall = (y0 - groundY) / speed; const u = t - it.t0;
    if (u < 0) { it.m.visible = false; return; }
    it.m.visible = true;
    if (u < fall) {
      it.m.position.set(it.x + Math.sin(u * 3 + it.wob) * 0.3, y0 - u * speed, it.z);
      it.m.rotation.set(u * it.spin, it.ry, u * it.spin * 0.7); it.m.scale.y = it.m.scale.x;
    } else {
      const b = u - fall; const bounce = Math.max(0, Math.sin(b * 18) * 0.15 * Math.exp(-b * 9)) * it.m.scale.x * 4;
      it.m.position.set(it.x, groundY + it.m.scale.x * 0.45 + bounce, it.z); it.m.rotation.set(0, it.ry, 0);
      it.m.scale.y = it.m.scale.x * (b < 0.08 ? 0.6 : 0.85);
    }
  });
  return g;
}

// ---------- characters: smooth one-piece forms (rounded limbs flow into each other, no joints) ----------
function fabric(hex, kind, rx, ry) { const key = 'f' + hex + kind + rx; if (_t[key]) return _t[key]; const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), c = new THREE.Color(hex); x.fillStyle = '#' + c.getHexString(); x.fillRect(0, 0, 128, 128);
  if (kind === 'plaid') { x.globalAlpha = 0.5; x.fillStyle = '#' + c.clone().multiplyScalar(0.3).getHexString(); x.fillRect(0, 0, 44, 128); x.fillRect(0, 0, 128, 44); x.globalAlpha = 0.55; x.fillStyle = '#ffe2a8'; x.fillRect(82, 0, 5, 128); x.fillRect(0, 82, 128, 5); }
  else if (kind === 'dots') { x.globalAlpha = 0.85; x.fillStyle = '#ffffff'; for (const [a, b] of [[32, 32], [96, 96]]) { x.beginPath(); x.arc(a, b, 8, 0, 7); x.fill(); } }
  else if (kind === 'denim') { x.globalAlpha = 0.12; for (let i = -128; i < 128; i += 6) { x.strokeStyle = '#ffffff'; x.lineWidth = 2; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.stroke(); } }
  else if (kind === 'stripe') { x.globalAlpha = 0.35; x.fillStyle = '#' + c.clone().multiplyScalar(0.45).getHexString(); for (let i = 0; i < 128; i += 32) x.fillRect(i, 0, 7, 128); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return (_t[key] = t); }
let CLOTH = {}; // hex -> kind for the person being built
function clothe(m, hex, rx, ry) { const k = CLOTH[hex]; if (k) { m.material.map = fabric(hex, k, rx, ry); m.material.color.set(0xffffff); m.material.roughness = 0.9; } return m; }
function limb(len, r0, r1, color) {
  const pts = [], N = 7;
  for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + i / N * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r1), -len + Math.sin(a) * r1)); }
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r0), Math.sin(a) * r0)); }
  return clothe(new THREE.Mesh(new THREE.LatheGeometry(pts, 26), mat(color, { flat: false, r: 0.75 })), color, 6, 5);
}
function lathe(pts, color, o = {}) { // pts [[r,y]...] smoothed
  const c = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(28).map(p => new THREE.Vector2(Math.max(0.0001, p.x), p.y));
  const a = o.half ?? Math.PI, m = new THREE.Mesh(new THREE.LatheGeometry(c, 56, (o.at ?? 0) - a, a * 2), mat(color, { flat: false, r: o.r ?? 0.75, extra: { side: THREE.DoubleSide } }));
  return clothe(m, color, Math.max(1, Math.round(16 * a / Math.PI)), 8);
}
const grow = (p, d, y0, y1) => { // sample profile p between y0..y1 pushed outward by d
  const c = new THREE.SplineCurve(p.map(q => new THREE.Vector2(...q))).getPoints(80).filter(q => q.y >= y0 && q.y <= y1); const st = Math.max(1, Math.floor(c.length / 10));
  return c.filter((_, i) => i % st === 0 || i === c.length - 1).map(q => [q.x + d, q.y]);
};
function makeHand(skin, side) {
  const m = mat(skin, { flat: false, r: 0.6 });
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 18, 14), m); hand.scale.set(1, 1.15, 0.7);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0215, 0.06, 5, 10), m); f.position.set(-0.05 + i * 0.033, -0.082 - (i === 1 || i === 2 ? 0.012 : 0), 0.012); f.rotation.x = -0.25; hand.add(f); }
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.055, 5, 10), m); th.position.set(-side * 0.075, -0.02, 0.035); th.rotation.set(-0.3, 0, -side * 0.7); hand.add(th);
  return hand;
}
const skinTex = {};
function face(head, r, skin, opts = {}) {
  const eyeW = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0xffffff, emissiveIntensity: 0.16 }), iris = new THREE.MeshStandardMaterial({ color: opts.iris ?? 0x6b3f1d, roughness: 0.3 }), blk = new THREE.MeshStandardMaterial({ color: 0x0d0a10, roughness: 0.15 }), glint = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.6) }), sk = mat(new THREE.Color(skin).multiplyScalar(0.95).getHex(), { flat: false, r: 0.6 });
  const eyes = [], lids = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(r * 0.21, 30, 22), eyeW); e.scale.set(1, 1.15, 0.6); e.position.set(s * r * 0.36, r * 0.1, r * 0.86); head.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(r * 0.125, 24, 16), iris); p.scale.z = 0.75; p.position.set(0, 0, r * 0.13); e.add(p); eyes.push({ e, p });
    const pu = new THREE.Mesh(new THREE.SphereGeometry(r * 0.085, 20, 14), blk); pu.position.z = r * 0.052; p.add(pu);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(r * 0.03, 10, 8), glint); gl.position.set(r * 0.045, r * 0.05, r * 0.118); p.add(gl);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(r * 0.236, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: sk.color, roughness: 0.6, side: THREE.DoubleSide })); e.add(lid); lids.push(lid);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.05, r * 0.25, 6, 12), mat(opts.brow ?? 0x4a2e1a, { flat: false })); brow.geometry.rotateZ(Math.PI / 2 - s * 0.12); brow.geometry.rotateY(s * 0.35); brow.position.set(s * r * 0.36, r * 0.44, r * 0.88); brow.name = s < 0 ? 'browL' : 'browR'; head.add(brow);
    const ck = new THREE.Mesh(new THREE.SphereGeometry(r * 0.17, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf08a7a, transparent: true, opacity: 0.4, roughness: 0.9, depthWrite: false })); ck.scale.set(1, 0.75, 0.25); ck.position.set(s * r * 0.58, -r * 0.24, r * 0.76); ck.rotation.y = s * 0.65; ck.name = 'cheek'; head.add(ck);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(r * 0.15, 22, 16), mat(opts.noseColor ?? 0xeaa581, { flat: false })); nose.scale.set(0.95, 0.85, 0.95); nose.position.set(0, -r * 0.1, r * 1.0); head.add(nose);
  // mouth: three layered strips bent onto the head, rebuilt from {w, open, curve, skew}
  const NX = 22, NY = 8, strip = (color, off, rough) => { const g = new THREE.PlaneGeometry(1, 1, NX, NY), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: rough, side: THREE.DoubleSide })); m.userData.off = off; m.frustumCulled = false; head.add(m); return m; };
  const lip = strip(0xa8463f, 0.02, 0.45), cav = strip(0x3d0d14, 0.028, 0.7), teeth = strip(0xfffaf0, 0.036, 0.3), tongue = strip(0xe8626e, 0.038, 0.35);
  const put = (m, w, y0, y1) => { const p = m.geometry.attributes.position; let i = 0; for (let j = 0; j <= NY; j++) for (let k = 0; k <= NX; k++) { const u = k / NX * 2 - 1, x = u * w * r, y = lerp(y1(u), y0(u), j / NY) * r, z = Math.sqrt(Math.max(r * r * 0.05, r * r - x * x - y * y)); p.setXYZ(i++, x, y, z + m.userData.off * r); } p.needsUpdate = true; m.geometry.computeVertexNormals(); };
  const M = { w: 0.24, open: 0, curve: 0.08, skew: 0, tongue: 0, cy: opts.mouthY ?? -0.44 };
  const drawMouth = () => { const { w, open, curve, skew, cy } = M, mid = u => cy + curve * (u * u - 0.35) + skew * u, h = u => open * Math.sqrt(Math.max(0, 1 - u * u)); const t = 0.028;
    put(lip, w * 1.09 + 0.01, u => mid(u) - h(u) - t * Math.sqrt(Math.max(0, 1 - u * u * 0.98)), u => mid(u) + h(u) + t * Math.sqrt(Math.max(0, 1 - u * u * 0.98)));
    const o = open > 0.02; cav.visible = o; teeth.visible = o && open > 0.05 && w > 0.17; tongue.visible = o && (open > 0.07 || M.tongue > 0);
    if (o) { put(cav, w, u => mid(u) - h(u), u => mid(u) + h(u)); put(teeth, w * 0.86, u => mid(u) + h(u) * 0.55, u => mid(u) + h(u) * 0.97); put(tongue, w * 0.6, u => mid(u) - h(u) * 0.95 - M.tongue * Math.sqrt(1 - u * u * .98), u => mid(u) - h(u) * 0.35 - 0.1 * h(0) * u * u); } };
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(r * 0.19, 18, 14), mat(skin, { flat: false })); e.scale.set(0.5, 1, 0.8); e.position.set(s * r * 0.98, 0, 0); head.add(e); }
  const F = { eyes, lids, nose, M, drawMouth, lid: 0.12, blinkV: 0, mouth: { scale: new THREE.Vector3(1, 1, 1), visible: true }, setLids() { const L = Math.max(F.lid, F.blinkV); lids.forEach(l => { l.rotation.x = lerp(-1.05, 1.35, L); }); } };
  drawMouth(); F.setLids(); return F;
}
export function makePerson({ kind = 'woman', shirt = C.shirt1, pants = C.overall, hatColor = C.hat, skin = C.skin, beard = false, vest = null } = {}) {
  const g = new THREE.Group(), R = {}, woman = kind === 'woman', cloth = woman ? C.dress : shirt;
  CLOTH = woman ? { [C.dress]: 'dots' } : { [shirt]: vest === null ? (shirt === C.shirt2 ? 'plaid' : 'stripe') : null, [pants]: 'denim', ...(vest !== null ? { [vest]: 'stripe' } : {}) };
  const hips = new THREE.Group(); hips.position.y = 1.0; g.add(hips); R.hips = hips;
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * (woman ? 0.13 : 0.16), 0, 0); hips.add(leg);
    const lc = woman ? 0x3a2a22 : pants; leg.add(limb(0.52, woman ? 0.09 : 0.15, woman ? 0.09 : 0.115, lc));
    const knee = new THREE.Group(); knee.position.y = -0.52; leg.add(knee); knee.add(limb(0.36, woman ? 0.09 : 0.115, woman ? 0.08 : 0.1, lc));
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.16, 8, 16), mat(0x3a2416, { flat: false, r: 0.5 })); boot.geometry.rotateX(Math.PI / 2); boot.scale.set(1, 0.85, 1); boot.position.set(0, -0.4, 0.07); knee.add(boot);
    R[s < 0 ? 'legL' : 'legR'] = leg; R[s < 0 ? 'kneeL' : 'kneeR'] = knee;
  }
  const torso = new THREE.Group(); hips.add(torso); R.torso = torso;
  const prof = woman ? [[0.2, -0.12], [0.265, 0.0], [0.25, 0.15], [0.285, 0.4], [0.3, 0.58], [0.25, 0.72], [0.12, 0.8], [0.09, 0.84]] : [[0.2, -0.2], [0.33, -0.08], [0.35, 0.12], [0.345, 0.4], [0.35, 0.58], [0.29, 0.72], [0.13, 0.8], [0.095, 0.84]];
  torso.add(lathe(prof, cloth));
  if (woman) {
    const sk = [[0.262, 0.04], [0.33, -0.12], [0.46, -0.45], [0.58, -0.8], [0.6, -0.88], [0.575, -0.885]];
    hips.add(lathe(sk, C.dress)); hips.add(lathe(sk.slice(0, 5).map(([a, b]) => [a + 0.014, b * 0.94 + 0.005]), C.apron, { half: 0.85 }));
    torso.add(lathe(grow(prof, 0.012, 0.1, 0.56), C.apron, { half: 0.5 }));
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.272, 0.022, 8, 36), mat(C.apron, { flat: false })); belt.rotation.x = Math.PI / 2; belt.position.y = 0.045; hips.add(belt);
    const col = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.03, 8, 24), mat(C.apron, { flat: false })); col.rotation.x = Math.PI / 2; col.position.y = 0.795; torso.add(col);
  } else if (vest !== null) {
    const v = lathe(grow(prof, 0.014, -0.1, 0.74), vest, { half: Math.PI - 0.22, at: Math.PI }); torso.add(v);
    hips.add(lathe([[0.2, -0.2], [0.34, -0.1], [0.36, 0.0], [0.355, 0.03]], pants));
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), mat(0xd9a441, { flat: false, m: 0.7, r: 0.3 })); const y = 0.08 + i * 0.13; b.position.set(0.1, y, 0.35); torso.add(b); }
    const col = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.032, 8, 24), mat(0xffffff, { flat: false })); col.rotation.x = Math.PI / 2; col.position.y = 0.795; torso.add(col);
  } else {
    torso.add(lathe([[0.15, -0.24], [0.335, -0.12], ...grow(prof, 0.014, -0.05, 0.24)], pants));
    torso.add(lathe(grow(prof, 0.016, 0.2, 0.52), pants, { half: 0.62 }));
    for (const s of [-1, 1]) {
      torso.add(lathe(grow(prof, 0.017, 0.48, 0.765), pants, { half: 0.13, at: s * 0.45 })); torso.add(lathe(grow(prof, 0.017, 0.2, 0.765), pants, { half: 0.13, at: Math.PI + s * 0.45 }));
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 8), mat(0xe6b94a, { flat: false, m: 0.7, r: 0.3 })); b.scale.z = 0.5; b.position.set(Math.sin(s * 0.45) * 0.372, 0.49, Math.cos(0.45) * 0.372); torso.add(b);
    }
    const pk = lathe(grow(prof, 0.024, 0.28, 0.42), new THREE.Color(pants).multiplyScalar(0.8).getHex(), { half: 0.28 }); torso.add(pk);
    const col = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.032, 8, 24), mat(shirt, { flat: false })); col.rotation.x = Math.PI / 2; col.position.y = 0.795; torso.add(col);
  }
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * (woman ? 0.3 : 0.355), woman ? 0.6 : 0.6, 0); torso.add(sh);
    sh.add(limb(0.4, woman ? 0.105 : 0.12, 0.085, cloth));
    const el = new THREE.Group(); el.position.y = -0.4; sh.add(el); el.add(limb(0.3, 0.085, 0.068, cloth));
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.06, 20), mat(woman ? C.apron : cloth, { flat: false })); cuff.position.y = -0.315; el.add(cuff);
    const hand = makeHand(skin, s); hand.position.y = -0.4; el.add(hand);
    sh.rotation.z = s * 0.12;
    R[s < 0 ? 'armL' : 'armR'] = sh; R[s < 0 ? 'foreL' : 'foreR'] = el; R[s < 0 ? 'handL' : 'handR'] = hand;
  }
  const neck = new THREE.Group(); neck.position.y = 0.8; torso.add(neck); R.neck = neck;
  const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.1, 0.22, 20), mat(skin, { flat: false })); nk.position.y = 0.05; neck.add(nk);
  const hr = 0.3, head = new THREE.Mesh(new THREE.SphereGeometry(hr, 64, 48), mat(skin, { flat: false, r: 0.65 })); head.scale.set(1, 1.08, 1); head.position.y = 0.38; neck.add(head); R.head = head;
  const hairC = woman ? C.hair : (beard ? 0x6b4a2e : 0x3a2414);
  R.face = face(head, hr, skin, { brow: woman ? 0x4a2c18 : hairC });
  const hair = new THREE.Mesh(new THREE.SphereGeometry(hr * 1.06, 104, 30, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(hairC, { flat: false, r: 0.6, extra: { side: THREE.DoubleSide } })); hair.rotation.x = woman ? -0.8 : -0.95; hair.position.y = 0.004; hair.name = 'hair'; { const p = hair.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.012 * Math.sin(a * 26) * (1 - y / hr * 0.6) + 0.02; p.setXYZ(i, x * k, y * k, z * k); } hair.geometry.computeVertexNormals(); } head.add(hair);
  if (woman) {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.42, 24, 18), mat(hairC, { flat: false, r: 0.6 })); bun.position.set(0, hr * 0.75, -hr * 0.85); head.add(bun);
    const rb = new THREE.Mesh(new THREE.TorusGeometry(hr * 0.3, hr * 0.06, 8, 24), mat(0xe2414f, { flat: false })); rb.position.set(0, hr * 0.6, -hr * 0.68); rb.rotation.x = 0.85; head.add(rb);
  } else {
    const hm = mat(hatColor, { flat: false, r: 0.85 });
    const hat = lathe([[hr * 1.66, hr * 0.72], [hr * 1.6, hr * 0.68], [hr * 1.2, hr * 0.62], [hr * 0.93, hr * 0.68]], hatColor, { r: 0.85 }); hat.position.y = 0.18 - 0.0001; hat.geometry.translate(0, -0.18 + 0.012, 0); hat.position.y = 0.1801; head.add(hat);
    const crown = lathe([[hr * 0.93, hr * 0.66], [hr * 0.92, hr * 1.0], [hr * 0.86, hr * 1.35], [hr * 0.7, hr * 1.46], [0.001, hr * 1.4]], hatColor, { r: 0.85 }); crown.geometry.translate(0, -0.18, 0); crown.position.y = 0.1801; head.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.945, hr * 0.955, hr * 0.17, 36, 1, true), mat(0x2a1a10, { flat: false })); band.position.y = hr * 0.8; head.add(band);
    if (beard) { const b = new THREE.Mesh(new THREE.SphereGeometry(hr * 1.05, 36, 24, 0, Math.PI * 2, Math.PI * 0.66, Math.PI * 0.34), mat(hairC, { flat: false, r: 0.9, extra: { side: THREE.DoubleSide } })); b.rotation.x = -0.04; b.name = 'beard'; b.scale.y = 1.12; head.add(b); }
  }
  shadowAll(g); g.userData.rig = R; return g;
}
// procedural poses
// ---------- acting ----------
export function setMouth(rig, o) { Object.assign(rig.face.M, { skew: 0, tongue: 0 }, o); rig.face.drawMouth(); }
export function brows(rig, y = 0, tilt = 0, asym = 0) { const r = 0.3; for (const [n, s] of [['browL', -1], ['browR', 1]]) { const b = rig.head.getObjectByName(n); b.position.y = r * (0.44 + y + asym * s); b.rotation.z = s * tilt; } }
export function lid(rig, v) { rig.face.lid = v; rig.face.setLids(); }
export function blink(rig, t, seed = 0) { const q = (t + seed) % 2.9; rig.face.blinkV = q < 0.16 ? Math.sin(q / 0.16 * Math.PI) : 0; rig.face.setLids(); }
export function lookEyes(rig, x = 0, y = 0) { rig.face.eyes.forEach(e => e.p.position.set(x * 0.026, y * 0.03, 0.039 - (x * x + y * y) * 0.006)); }
export function eyeSize(rig, k) { rig.face.eyes.forEach(e => e.e.scale.set(1 + 0.16 * k, 1.15 + 0.28 * k, 0.6)); }
export function mouthShape(rig, open = 0, smile = 1) { setMouth(rig, { w: 0.24 - open * 0.03, open: open * 0.09, curve: 0.09 * smile }); }
export function surprise(rig, k) { brows(rig, 0.2 * k, -0.18 * k); eyeSize(rig, k); rig.face.lid = lerp(0.14, 0, Math.min(1, k * 2)); rig.face.setLids(); setMouth(rig, k < 0.25 ? { w: 0.2, open: 0.02, curve: 0.03 } : { w: lerp(0.15, 0.2, k), open: lerp(0.04, 0.2, k), curve: -0.05 }); }
export function disgust(rig, k, t = 0) { brows(rig, -0.13 * k, 0.42 * k, 0.04 * k); eyeSize(rig, 0); rig.face.lid = 0.12 + 0.36 * k; rig.face.setLids(); setMouth(rig, { w: 0.25, open: 0.045 + 0.06 * k, curve: -0.17 * k, skew: 0.05 * k * Math.sin(t * 9) }); }
export function gag(rig, k, t = 0) { disgust(rig, k, t); setMouth(rig, { w: 0.2, open: 0.05 + 0.13 * k, curve: -0.1, tongue: 0.2 * k }); rig.face.lid = 0.12 + 0.6 * k; rig.face.setLids(); }
export function worry(rig, k) { brows(rig, 0.1 * k, -0.4 * k); eyeSize(rig, 0.4 * k); lid(rig, 0.06); setMouth(rig, { w: 0.2, open: 0.02, curve: -0.13 * k }); }
export function happy(rig, k = 1) { brows(rig, 0.05 * k, -0.08); eyeSize(rig, 0); lid(rig, 0.16); setMouth(rig, { w: 0.27, open: 0.05 * k, curve: 0.17 * k }); }
// 2-bone arm IK to a world-space target; pole sign bends the elbow outward/down
export function armIK(rig, side, target) {
  const sh = rig['arm' + side], el = rig['fore' + side], torso = rig.torso; torso.updateWorldMatrix(true, false); const loc = torso.worldToLocal(target.clone()).sub(sh.position), l = 0.4, d = clamp(loc.length(), 0.12, 2 * l - 0.002);
  const bend = Math.PI - Math.acos(clamp((2 * l * l - d * d) / (2 * l * l), -1, 1)), al = Math.acos(clamp(d / (2 * l), -1, 1)), dir = loc.normalize(), s = side === 'R' ? 1 : -1;
  const down = new THREE.Vector3(s * 0.55, -1, -0.35), pole = down.sub(dir.clone().multiplyScalar(down.dot(dir))).normalize(), up = dir.clone().multiplyScalar(-1), x = new THREE.Vector3().crossVectors(up, pole.clone().multiplyScalar(-1)).normalize();
  const m = new THREE.Matrix4().makeBasis(x, up, new THREE.Vector3().crossVectors(x, up)); sh.quaternion.setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), al)); el.rotation.set(-bend, 0, 0);
}
export function walkCycle(rig, phase, amt = 1) {
  const s = Math.sin(phase) * 0.55 * amt;
  rig.legL.rotation.x = s; rig.legR.rotation.x = -s; rig.kneeL.rotation.x = Math.max(0, -s) * 0.9; rig.kneeR.rotation.x = Math.max(0, s) * 0.9;
  rig.armL.rotation.x = -s * 0.8; rig.armR.rotation.x = s * 0.8; rig.hips.position.y = 1.0 + Math.abs(Math.cos(phase)) * 0.05 * amt;
}

// ---------- vulture ----------
export function makeVulture() {
  const g = new THREE.Group(), dk = mat(0x4a3c34, { flat: false, r: 0.8 }), md = mat(0x6b584c, { flat: false, r: 0.8, extra: { side: THREE.DoubleSide } }), lt = mat(0xb7a698, { flat: false, r: 0.8, extra: { side: THREE.DoubleSide } });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 22), dk); body.scale.set(0.72, 0.66, 1.4); g.add(body);
  const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.12, 12, 28), mat(0xd9cbb8, { flat: false, r: 1 })); ruff.position.set(0, 0.13, 0.6); ruff.rotation.x = -0.25; g.add(ruff);
  const neck = new THREE.Group(); neck.position.set(0, 0.15, 0.65); g.add(neck);
  const red = mat(C.vultureHead, { flat: false, r: 0.55 });
  const nk = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 8, 18), red); nk.rotation.x = 1.0; nk.position.set(0, 0.0, 0.02); neck.add(nk);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 20), red); head.scale.set(0.9, 0.9, 1.15); head.position.set(0, 0.1, 0.18); neck.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.28, 18), mat(0xf6e3b0, { flat: false, r: 0.4 })); beak.rotation.x = Math.PI / 2 + 0.35; beak.position.set(0, 0.075, 0.44); beak.scale.y = 1.1; neck.add(beak);
  const jaw = new THREE.Group(); jaw.position.set(0, 0.02, 0.3); neck.add(jaw); const jm = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 18), beak.material); jm.rotation.x = Math.PI / 2 + 0.2; jm.position.set(0, -0.015, 0.11); jaw.add(jm);
  const gul = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), mat(0x5a0f18, { flat: false })); gul.scale.set(0.9, 0.7, 0.8); gul.position.set(0, 0.02, 0.33); neck.add(gul); const vb = [];
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.09, 5, 10), mat(0x7a1c24, { flat: false })); b.geometry.rotateZ(Math.PI / 2); b.position.set(s * 0.11, 0.262, 0.315); neck.add(b); vb.push(b); }
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })); e.position.set(s * 0.11, 0.19, 0.3); neck.add(e); e.name = 'veye'; const p = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 })); p.position.set(s * 0.015, 0.005, 0.038); e.add(p); }
  const feather = (len, wid, m) => { const sh = new THREE.Shape(); sh.moveTo(0, -wid * 0.35); sh.quadraticCurveTo(len * 0.5, -wid * 0.62, len * 0.92, -wid * 0.3); sh.quadraticCurveTo(len * 1.04, 0, len * 0.92, wid * 0.3); sh.quadraticCurveTo(len * 0.5, wid * 0.62, 0, wid * 0.35); const ge = new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: false, curveSegments: 6 }); ge.rotateX(Math.PI / 2); return new THREE.Mesh(ge, m); };
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(s * 0.28, 0.12, 0.1); g.add(w); const f = new THREE.Group(); f.scale.x = s; w.add(f);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 1.35, 8, 16), dk); arm.rotation.z = Math.PI / 2; arm.scale.set(0.6, 1, 1.5); arm.position.set(0.72, 0.03, 0.12); f.add(arm);
    for (let i = 0; i < 8; i++) { const q = feather(0.78 - 0.02 * i, 0.27, lt); q.position.set(0.08 + i * 0.175, -0.012 - i * 0.002, 0.05); q.rotation.y = Math.PI / 2 - i * 0.06; f.add(q); }       // trailing row, light
    for (let i = 0; i < 8; i++) { const q = feather(0.46, 0.26, md); q.position.set(0.08 + i * 0.175, 0.014 + i * 0.002, 0.08); q.rotation.y = Math.PI / 2 - i * 0.06; f.add(q); }                      // coverts
    for (let i = 0; i < 6; i++) { const q = feather(0.98 - Math.abs(i - 2) * 0.05, 0.2, i % 2 ? md : dk); q.position.set(1.42, 0.02 - i * 0.004, 0.14 - i * 0.03); q.rotation.y = -0.28 + i * 0.27; f.add(q); } // finger feathers
    wings.push(w);
  }
  for (let i = -2; i <= 2; i++) { const q = feather(0.75, 0.2, i % 2 ? md : dk); q.position.set(0, 0.02 - Math.abs(i) * 0.006, -0.5); q.rotation.y = Math.PI / 2 + i * 0.2; g.add(q); }
  shadowAll(g);
  g.userData.rig = { neck, head, wings, jaw, vb, eyes: neck.children.filter(c => c.name === 'veye') };
  g.userData.face = (open, wide, angry) => { jaw.rotation.x = open * 0.75; g.userData.rig.eyes.forEach(e => e.scale.setScalar(1 + wide * 0.45)); vb.forEach((b, i) => { b.position.y = 0.262 + wide * 0.05 - angry * 0.018; b.rotation.z = (i ? 1 : -1) * (angry * 0.45 - wide * 0.3); }); }; g.userData.face(0, 0, 0.6);
  g.userData.flap = (t, amp = 0.5, speed = 6) => { const a = Math.sin(t * speed) * amp; wings[0].rotation.z = -a; wings[1].rotation.z = a; };
  g.userData.glide = t => { const a = 0.12 + Math.sin(t * 1.5) * 0.04; wings[0].rotation.z = -a; wings[1].rotation.z = a; };
  return g;
}

// ---------- lab props ----------
export function makeMicroscope() {
  const g = new THREE.Group(), b = mat(0xe0a83c, { r: 0.28, m: 0.55, flat: false }), k = mat(0x2a2522, { r: 0.4, m: 0.3, flat: false }), add = (ge, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
  add(new THREE.CylinderGeometry(0.42, 0.48, 0.1, 40), k, 0, 0.05, 0.05); add(new THREE.CylinderGeometry(0.3, 0.42, 0.06, 40), b, 0, 0.13, 0.05);
  add(new THREE.CylinderGeometry(0.07, 0.09, 1.0, 24), b, 0, 0.62, -0.3);                 // pillar
  add(new THREE.SphereGeometry(0.1, 24, 16), b, 0, 1.12, -0.3);
  const br = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.38, 8, 18), b); br.rotation.x = Math.PI / 2; br.position.set(0, 1.12, -0.1); g.add(br); // bracket to tube
  add(new THREE.BoxGeometry(0.62, 0.05, 0.62), k, 0, 0.58, 0.02);                             // stage
  add(new THREE.CylinderGeometry(0.105, 0.105, 0.75, 30), b, 0, 1.22, 0.1); for (const y of [0.88, 1.12, 1.55]) add(new THREE.CylinderGeometry(0.125, 0.125, 0.05, 30), b, 0, y, 0.1);
  add(new THREE.CylinderGeometry(0.075, 0.04, 0.2, 24), b, 0, 0.76, 0.1);                     // objective
  const eye = add(new THREE.CylinderGeometry(0.1, 0.085, 0.14, 28), k, 0, 1.66, 0.1); eye.name = 'eyepiece';
  for (const s of [-1, 1]) { const kn = add(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 24), b, s * 0.14, 1.0, -0.3); kn.rotation.z = Math.PI / 2; }
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.025, 28), new THREE.MeshStandardMaterial({ color: 0xe8f6ff, metalness: 0.2, roughness: 0.1 }), 0, 0.32, 0.1, 0.6); // mirror
  add(new THREE.BoxGeometry(0.4, 0.015, 0.14), glassMat(), 0, 0.613, 0.1);
  const spec = makeMeat(0.04, 3); spec.position.set(0, 0.63, 0.1); g.add(spec);
  return shadowAll(g);
}
export function makeJar({ label = true } = {}) {
  const g = new THREE.Group();
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 32, 1, true), glassMat()); jar.position.y = 0.55; g.add(jar);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), glassMat()); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.01; g.add(bottom);
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 32), new THREE.MeshPhysicalMaterial({ color: 0xf4e7a8, transparent: true, opacity: 0.16, roughness: 0.1, depthWrite: false })); liquid.position.y = 0.47; g.add(liquid);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 32), mat(0x3a3a3a, { r: 0.4, m: 0.6, flat: false })); lid.position.y = 1.15; g.add(lid);
  const spec = makeMeat(0.22, 4); spec.position.y = 0.45; spec.rotation.set(0.4, 1, 0.2); g.add(spec);
  if (label) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.425, 0.35, 32, 1, true, -0.7, 1.4), mat(0xf2e6c4, { flat: false })); l.position.y = 0.7; g.add(l); }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}

// ---------- 2D overlays: captions + pop-up cards ----------
export const FONT = '"Inter Tight", "Inter", sans-serif';
let WORDS = [];
export function setWords(w) { WORDS = w; }
// Caption: shows the current phrase (2-4 words grouped by pauses). Style: heavy white type with thick dark stroke + soft shadow,
// pop-in scale per phrase, NO pill / NO word highlight. y = vertical centre (px). key words in KEYS get meat-red fill.
const KEYS = new Set(['meat', 'meat.', 'raw', 'red', 'football', 'field.', 'taste', 'lung,', 'cartilage,', 'muscle', 'horse', 'baby.', 'vultures.', 'flock', 'jar', 'birds', 'mutton', 'deer.']);
let PHR = null;
function phrases() {
  if (PHR) return PHR; PHR = []; let cur = [];
  WORDS.forEach((w, i) => {
    cur.push(w); const nx = WORDS[i + 1];
    const brk = !nx || nx[0] - w[1] > 0.28 || cur.length >= 3 || /[.,?]$/.test(w[2]) && cur.length >= 2;
    if (brk) { PHR.push({ t0: cur[0][0], t1: nx ? Math.min(nx[0], cur[cur.length - 1][1] + 0.6) : cur[cur.length - 1][1] + 0.8, words: cur }); cur = []; }
  });
  return PHR;
}
export function caption(t, y = 1350, opts = {}) {
  if (opts.hide) return;
  const p = phrases().find(p => t >= p.t0 - 0.04 && t < p.t1); if (!p) return;
  const k = back(seg(t, p.t0 - 0.04, p.t0 + 0.14));
  const txt = p.words.map(w => w[2].toUpperCase());
  ctx.save(); ctx.translate(W / 2, y); ctx.scale(0.8 + 0.2 * k, 0.8 + 0.2 * k); ctx.globalAlpha = clamp(k * 1.5);
  ctx.font = `900 84px ${FONT}`; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const sp = 22; const ws = txt.map(s => ctx.measureText(s).width); let tw = ws.reduce((a, b) => a + b, 0) + sp * (txt.length - 1);
  let sc = tw > W - 120 ? (W - 120) / tw : 1; ctx.scale(sc, sc);
  let x = -tw / 2;
  txt.forEach((s, i) => {
    const key = KEYS.has(p.words[i][2].toLowerCase());
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
    ctx.lineWidth = 16; ctx.strokeStyle = '#141018'; ctx.strokeText(s, x, 0);
    ctx.shadowColor = 'transparent'; ctx.fillStyle = key ? '#ff3b4e' : '#ffffff'; ctx.fillText(s, x, 0);
    x += ws[i] + sp;
  });
  ctx.restore();
}
// Premium pop-up card: rounded, gradient, soft shadow, little icon slot. k = 0..1 appearance (use back easing outside).
export function popCard(x, y, k, { title = '', sub = '', accent = '#ff3b4e', w = 640, h = 170, icon = null, rot = -0.03 } = {}) {
  if (k <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot * (1 - k) * 4 + rot); ctx.scale(k, k); ctx.globalAlpha = clamp(k * 2);
  ctx.shadowColor = 'rgba(20,10,30,0.35)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
  rr(-w / 2, -h / 2, w, h, 34); const gr = ctx.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#f1ecf4'); ctx.fillStyle = gr; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
  rr(-w / 2, -h / 2, 18, h, 9); ctx.fillStyle = accent; ctx.fill();
  let tx = -w / 2 + 50;
  if (icon) { ctx.save(); ctx.translate(tx + 45, 0); icon(ctx); ctx.restore(); tx += 110; }
  ctx.fillStyle = '#16121c'; ctx.textBaseline = 'middle'; ctx.font = `900 ${sub ? 58 : 66}px ${FONT}`; ctx.fillText(title, tx, sub ? -24 : 0);
  if (sub) { ctx.fillStyle = '#6a6274'; ctx.font = `700 36px ${FONT}`; ctx.fillText(sub, tx, 36); }
  ctx.restore();
}
// round sticker with emoji-free vector icon drawn by fn(ctx) at origin, r radius
export function sticker(x, y, k, r, fn, { bg = '#ffffff', ring = '#ff3b4e', rot = 0 } = {}) {
  if (k <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k); ctx.globalAlpha = clamp(k * 2);
  ctx.shadowColor = 'rgba(20,10,30,0.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = bg; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.lineWidth = 10; ctx.strokeStyle = ring; ctx.stroke();
  fn(ctx, r); ctx.restore();
}
export function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
// subtle vignette + warm grade applied after compositing
export function grade() {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,10,0,0.28)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
// white flash/whip transition helper: amount 0..1
export function flash(a) { if (a <= 0) return; ctx.fillStyle = `rgba(255,255,255,${clamp(a)})`; ctx.fillRect(0, 0, W, H); }
// project a 3D point to screen px (for pinning overlays to objects)
export function toScreen(vec, cam) { const v = vec.clone().project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z]; }

// ---------- chicken ----------
export function makeChicken() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mat(0xfaf7f0, { flat: false })); body.scale.set(0.9, 0.85, 1.2); body.position.y = 0.3; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mat(0xfaf7f0, { flat: false })); head.position.set(0, 0.5, 0.2); g.add(head);
  const comb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.12), mat(0xe2312f)); comb.position.set(0, 0.62, 0.2); g.add(comb);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 6), mat(0xf2a71b)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.49, 0.33); g.add(beak);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), mat(0x111111)); e.position.set(s * 0.07, 0.53, 0.28); g.add(e); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 5), mat(0xf2a71b)); l.position.set(s * 0.07, 0.09, 0); g.add(l); }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 5), mat(0xfaf7f0)); tail.rotation.x = -0.9; tail.position.set(0, 0.42, -0.25); g.add(tail);
  shadowAll(g); return g;
}

// ---------- THE Crouch farm: one shared layout for every shot ----------
// Kettle at origin. Mrs. Crouch default spot (1.3,0,0.3) facing kettle. House behind kettle, barn right, fence line, trees on hills.
export const FARM = { kettle: [0, 0, 0], crouch: [1.3, 0, 0.3], house: [-7, 0, -11], barn: [17, 0, -24], church: [-60, 0, -140] };
export function makeFarmSet(scene, { chickens = 5, seed = 2 } = {}) {
  const r = rng(seed); const set = {};
  scene.add(makeGround()); scene.add(makeGrass({})); scene.add(makeFlowers());
  const house = makeHouse(); house.position.set(...FARM.house); house.rotation.y = 0.25; scene.add(house); set.house = house;
  const barn = makeBarn(); barn.position.set(...FARM.barn); barn.rotation.y = -0.4; scene.add(barn);
  const kettle = makeKettle(); scene.add(kettle); set.kettle = kettle;
  const steam = makeSteam(); steam.position.y = 1.6; scene.add(steam); set.steam = steam;
  const f1 = makeFence(30, 15); f1.position.set(2, 0, -3.8); scene.add(f1);
  const f2 = makeFence(24, 12); f2.rotation.y = Math.PI / 2; f2.position.set(-14, 0, 6); scene.add(f2);
  // small church far away on a hill (for the preacher line)
  const ch = new THREE.Group();
  const cb = new THREE.Mesh(new THREE.BoxGeometry(7, 6, 11), mat(C.white)); cb.position.y = 3; ch.add(cb);
  const cr = new THREE.Mesh((() => { const gg = new THREE.CylinderGeometry(0.01, 6.5, 3.5, 4); gg.rotateY(Math.PI / 4); return gg; })(), mat(0x5b4636)); cr.scale.set(0.75, 1, 1.1); cr.position.y = 7.7; ch.add(cr);
  const tw = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6, 2.4), mat(C.white)); tw.position.set(0, 9, 5); ch.add(tw);
  const sp = new THREE.Mesh(new THREE.ConeGeometry(1.8, 5, 4), mat(0x5b4636)); sp.rotation.y = Math.PI / 4; sp.position.set(0, 14.5, 5); ch.add(sp);
  const crx = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.4, 0.2), mat(0xd9a441)); crx.position.set(0, 17.6, 5); ch.add(crx);
  const crx2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.2, 0.2), mat(0xd9a441)); crx2.position.set(0, 17.8, 5); ch.add(crx2);
  shadowAll(ch); ch.position.set(...FARM.church); ch.rotation.y = 0.5; scene.add(ch); set.church = ch;
  const trees = [];
  for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, d = 26 + r() * 90; const t = makeTree(1 + r() * 0.9, i + 1); t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d - 10); if (d > 34) t.traverse(m => { m.castShadow = false; }); if (Math.hypot(t.position.x - FARM.church[0], t.position.z - FARM.church[2]) < 14) continue; scene.add(t); trees.push(t); }
  const hens = [];
  for (let i = 0; i < chickens; i++) { const c = makeChicken(); c.position.set(-4 + r() * 10, 0, 2 + r() * 6); c.rotation.y = r() * 6; scene.add(c); hens.push(c); }
  set.hens = hens;
  set.update = t => { wind.value = t; kettle.userData.update(t); steam.userData.update(t); hens.forEach((h, i) => { h.position.y = Math.max(0, Math.sin(t * 9 + i * 2)) * 0.03; h.rotation.x = Math.sin(t * 4 + i) > 0.85 ? 0.35 : 0; }); };
  return set;
}
