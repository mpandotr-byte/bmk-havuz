// =====================================================================
// BMK Havuz — sahne ayrıntıları: gerçekçi su, 3D çim, yapraklı ağaç/çit,
// hazır 3D modeller (Poly Haven, CC0). pool-engine.js tarafından kullanılır.
// =====================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const ASSETS = new URL('../assets/models/', import.meta.url).href;
export const rnd = (seed) => { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

/* ---------------- su: kırılma + yansıma (fiziksel malzeme) ---------------- */
function waterNormals(size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'), img = x.createImageData(size, size), d = img.data, r = rnd(7), waves = [];
  for (let i = 0; i < 20; i++) {
    const m = 2 + i * .8, fx = Math.round((r() * 2 - 1) * m), fy = Math.round((r() * 2 - 1) * m), f = Math.hypot(fx, fy) || 1;
    waves.push([fx, fy, r() * 6.2832, 1 / Math.pow(f, 1.2)]);
  }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = i / size, v = j / size; let du = 0, dv = 0;
    for (const [fx, fy, ph, a] of waves) { const cs = Math.cos((u * fx + v * fy) * 6.2831853 + ph) * a; du += cs * fx; dv += cs * fy; }
    const k = .11, nx = -du * k, ny = -dv * k, l = Math.hypot(nx, ny, 1), o = (j * size + i) * 4;
    d[o] = (nx / l * .5 + .5) * 255; d[o + 1] = (ny / l * .5 + .5) * 255; d[o + 2] = (1 / l * .5 + .5) * 255; d[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(1 / 2.6, 1 / 2.6);
  return t;
}
export function makeWater(uTime) {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#FFFFFF', roughness: .035, metalness: 0, transmission: 1, ior: 1.33, thickness: .28,
    attenuationColor: new THREE.Color('#4FC6EC'), attenuationDistance: 2.4,
    normalMap: waterNormals(), normalScale: new THREE.Vector2(.3, .3), envMapIntensity: 1.5, emissive: new THREE.Color('#000000'),
  });
  m.userData.refl = { uRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = uTime; Object.assign(sh.uniforms, m.userData.refl);
    sh.fragmentShader = 'uniform float uT; uniform sampler2D uRefl; uniform mat4 uReflM; uniform float uReflOn; vec2 wDist;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      #ifdef USE_TRANSMISSION
        vec4 rcp = uReflM * vec4( vWorldPosition, 1. );
        vec4 rsm = texture2D( uRefl, rcp.xy / rcp.w + wDist * .045 );
        float rfr = .06 + .94 * pow( 1. - saturate( dot( normalize( vViewPosition ), normal ) ), 5. );
        outgoingLight = mix( outgoingLight, rsm.rgb, rsm.a * rfr * uReflOn );
      #endif
      #include <opaque_fragment>`).replace('#include <normal_fragment_maps>', `
      vec3 wn1 = texture2D( normalMap, vNormalMapUv + vec2( uT * .021, uT * .013 ) ).xyz * 2. - 1.;
      vec3 wn2 = texture2D( normalMap, vNormalMapUv * 2.7 + vec2( -uT * .017, uT * .026 ) ).xyz * 2. - 1.;
      vec3 wmapN = normalize( vec3( ( wn1.xy + wn2.xy * .6 ) * normalScale, 1. ) );
      wDist = wmapN.xy;
      normal = normalize( tbn * wmapN );`);
  };
  return m;
}

/* ---------------- 3D çim: tek çizimde yüz binlerce yaprak ---------------- */
export class Grass {
  constructor(uTime, max) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, 0, 1, 0]), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 2, 1, 0]); g._shared = true;
    const m = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: .82, envMapIntensity: .55 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uT = uTime;
      sh.vertexShader = 'uniform float uT; varying float vH;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vH = position.y;
        #ifdef USE_INSTANCING
          float ph = instanceMatrix[3].x * .9 + instanceMatrix[3].z * .7;
          transformed.z += vH * vH * ( .3 + .28 * sin( uT * 1.6 + ph ) + .12 * sin( uT * 3.3 + ph * 1.7 ) );
        #endif`);
      sh.fragmentShader = 'varying float vH;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix( .36, 1.18, vH );`);
    };
    this.max = max;
    this.mesh = new THREE.InstancedMesh(g, m, max);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0;
  }
  /* dikdörtgen alanı doldur; blocked(x,z) true dönerse oraya çim konmaz */
  fill(x0, x1, z0, z1, blocked, count, seed = 3) {
    const r = rnd(seed), a = this.mesh.instanceMatrix.array, c = this.mesh.instanceColor.array, col = new THREE.Color();
    const N = Math.min(count, this.max); let n = 0;
    for (let tries = 0; n < N && tries < N * 1.7; tries++) {
      const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (blocked(x, z)) continue;
      const yaw = r() * 6.2832, cs = Math.cos(yaw), sn = Math.sin(yaw), sx = .024 + r() * .02, sy = .045 + r() * r() * .075, o = n * 16;
      a[o] = cs * sx; a[o + 1] = 0; a[o + 2] = -sn * sx; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = sy; a[o + 6] = 0; a[o + 7] = 0;
      a[o + 8] = sn * sy; a[o + 9] = 0; a[o + 10] = cs * sy; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = -.012; a[o + 14] = z; a[o + 15] = 1;
      const band = (Math.floor((x + 200) / 1.15) & 1) ? .028 : -.022; // biçme şeritleri
      col.setHSL(.24 + r() * .055, .4 + r() * .2, .2 + r() * .13 + band + .022 * Math.sin(x * .8 + 1) * Math.sin(z * .6)); c[n * 3] = col.r; c[n * 3 + 1] = col.g; c[n * 3 + 2] = col.b; n++;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}

/* ---------------- yaprak kartları: ağaç tacı ve canlı çit ---------------- */
let leafMat = null, coreMat = null, barkMat = null;
export function foliageMats(onLoad) {
  if (!leafMat) {
    const t = new THREE.TextureLoader().load(ASSETS + 'leaf.png', () => onLoad && onLoad());
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    leafMat = new THREE.MeshStandardMaterial({ map: t, alphaTest: .45, vertexColors: true, roughness: .62, envMapIntensity: .7 });
    coreMat = new THREE.MeshStandardMaterial({ color: '#1F3A19', roughness: 1, envMapIntensity: .25 });
    barkMat = new THREE.MeshStandardMaterial({ color: '#5A4634', roughness: 1 });
  }
  return { leafMat, coreMat, barkMat };
}
/* cards: [{p:Vector3, n:Vector3 (aydınlatma yönü), s:boyut, k:parlaklık}] -> tek geometri (iki yüzü de görünür) */
function cardCloud(cards, r, tint = [1, 1, 1]) {
  const N = cards.length, pos = new Float32Array(N * 12), nor = new Float32Array(N * 12), uv = new Float32Array(N * 8), col = new Float32Array(N * 12), idx = [];
  const u = new THREE.Vector3(), v = new THREE.Vector3(), d = new THREE.Vector3(), Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  cards.forEach((c, i) => {
    d.set(r() - .5, r() - .5, r() - .5).normalize().lerp(c.n, .5).normalize();
    u.set(r() - .5, r() - .5, r() - .5).cross(d).normalize(); v.crossVectors(d, u);
    const h = c.s / 2, rot = Math.floor(r() * 4), kr = c.k * (.9 + r() * .2), kg = c.k * (.92 + r() * .16);
    Q.forEach(([a, b], j) => {
      const o = i * 12 + j * 3;
      pos[o] = c.p.x + (u.x * a + v.x * b) * h; pos[o + 1] = c.p.y + (u.y * a + v.y * b) * h; pos[o + 2] = c.p.z + (u.z * a + v.z * b) * h;
      nor[o] = c.n.x; nor[o + 1] = c.n.y; nor[o + 2] = c.n.z;
      col[o] = kr * tint[0]; col[o + 1] = kg * tint[1]; col[o + 2] = c.k * tint[2];
      const t = Q[(j + rot) % 4]; uv[i * 8 + j * 2] = t[0] * .5 + .5; uv[i * 8 + j * 2 + 1] = t[1] * .5 + .5;
    });
    const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 2, b + 1, b, b + 3, b + 2, b);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx); g._shared = true; return g;
}
const cache = new Map();
const cached = (key, fn) => { if (!cache.has(key)) { if (cache.size > 60) { cache.forEach(g => g.dispose()); cache.clear(); } cache.set(key, fn()); } return cache.get(key); };
const UP = new THREE.Vector3(0, 1, 0);
const mesh = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; return o; };

/* geniş yapraklı ağaç: gövde + koyu çekirdek + yaprak kartları */
export function broadleaf(h, R, seed, lite) {
  const { leafMat, coreMat, barkMat } = foliageMats(), g = new THREE.Group(), cy = h * .64, ry = h * .36;
  const trunk = cached('tr' + h.toFixed(1), () => { const t = new THREE.CylinderGeometry(.07, .16, h * .55, 8); t.translate(0, h * .275, 0); t._shared = true; return t; });
  const core = cached('co' + seed, () => { const c = new THREE.IcosahedronGeometry(1, 2); c._shared = true; return c; });
  const leaves = cached('bl' + seed + (lite ? 'l' : ''), () => {
    const r = rnd(seed * 97 + 5), cards = [], n = lite ? 200 : 520;
    for (let i = 0; i < n; i++) {
      const th = r() * 6.2832, cp = r() * 2 - 1, sp = Math.sqrt(1 - cp * cp), f = .5 + .5 * Math.pow(r(), .6);
      const lump = 1 + .22 * Math.sin(th * 3 + seed) * sp + .14 * Math.sin(cp * 7 + seed * 2);
      const dir = new THREE.Vector3(Math.cos(th) * sp, cp, Math.sin(th) * sp);
      const p = new THREE.Vector3(dir.x * R * f * lump, cy + dir.y * ry * f * lump, dir.z * R * f * lump);
      cards.push({ p, n: dir.clone().lerp(UP, .35).normalize(), s: .42 + r() * .3, k: .42 + .58 * f * (.75 + .25 * (cp * .5 + .5)) });
    }
    return cardCloud(cards, r);
  });
  const cm = mesh(core, coreMat); cm.scale.set(R * .62, ry * .66, R * .62); cm.position.y = cy;
  g.add(mesh(trunk, barkMat), cm, mesh(leaves, leafMat)); return g;
}
/* servi: ince uzun, sık yapraklı */
export function cypress(h, rad, seed, lite) {
  const { leafMat, coreMat, barkMat } = foliageMats(), g = new THREE.Group();
  const prof = (t) => Math.max(.03, rad * Math.pow(Math.sin(Math.PI * Math.min(1, t * .92 + .08)), .7) * (1 - t * .3));
  const trunk = cached('ct', () => { const t = new THREE.CylinderGeometry(.06, .1, .7, 6); t.translate(0, .35, 0); t._shared = true; return t; });
  const core = cached('cc' + h.toFixed(1) + rad.toFixed(2), () => { const pts = []; for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector2(prof(i / 10) * .72, .45 + i / 10 * h * .97)); const c = new THREE.LatheGeometry(pts, 10); c._shared = true; return c; });
  const leaves = cached('cl' + seed + h.toFixed(1) + (lite ? 'l' : ''), () => {
    const r = rnd(seed * 131 + 9), cards = [], n = lite ? 150 : 380;
    for (let i = 0; i < n; i++) {
      const t = Math.pow(r(), .85), th = r() * 6.2832, pr = prof(t) * (.78 + r() * .3);
      const p = new THREE.Vector3(Math.cos(th) * pr, .45 + t * h, Math.sin(th) * pr);
      cards.push({ p, n: new THREE.Vector3(Math.cos(th), .45, Math.sin(th)).normalize(), s: .3 + r() * .2, k: .5 + r() * .35 + t * .15 });
    }
    return cardCloud(cards, r, [.62, .8, .66]);
  });
  g.add(mesh(trunk, barkMat), mesh(core, coreMat), mesh(leaves, leafMat)); return g;
}
/* canlı çit: koyu kutu + yüzeyde yaprak kartları */
export function hedge(sx, sz, h, lite) {
  const { leafMat, coreMat } = foliageMats(), g = new THREE.Group();
  const key = 'h' + sx.toFixed(1) + '_' + sz.toFixed(1) + (lite ? 'l' : '');
  const core = cached(key + 'c', () => { const c = new THREE.BoxGeometry(sx - .22, h - .12, sz - .22); c.translate(0, (h - .12) / 2, 0); c._shared = true; return c; });
  const leaves = cached(key, () => {
    const r = rnd(Math.round(sx * 13 + sz * 7)), cards = [], hx = sx / 2, hz = sz / 2, per = lite ? 9 : 22;
    const face = (n, area, pt) => { for (let i = 0, c = Math.ceil(area * per); i < c; i++) { const p = pt(); p.x += (r() - .5) * .12; p.y += (r() - .5) * .1; p.z += (r() - .5) * .12; cards.push({ p, n: n.clone().lerp(UP, .3).normalize(), s: .26 + r() * .14, k: .55 + r() * .45 * (.5 + .5 * p.y / h) }); } };
    face(new THREE.Vector3(0, 1, 0), sx * sz, () => new THREE.Vector3((r() * 2 - 1) * hx, h, (r() * 2 - 1) * hz));
    face(new THREE.Vector3(1, 0, 0), sz * h, () => new THREE.Vector3(hx, r() * h, (r() * 2 - 1) * hz));
    face(new THREE.Vector3(-1, 0, 0), sz * h, () => new THREE.Vector3(-hx, r() * h, (r() * 2 - 1) * hz));
    face(new THREE.Vector3(0, 0, 1), sx * h, () => new THREE.Vector3((r() * 2 - 1) * hx, r() * h, hz));
    face(new THREE.Vector3(0, 0, -1), sx * h, () => new THREE.Vector3((r() * 2 - 1) * hx, r() * h, -hz));
    return cardCloud(cards, r, [.78, .88, .74]);
  });
  g.add(mesh(core, coreMat), mesh(leaves, leafMat)); return g;
}

/* ---------------- hazır 3D modeller (glTF) ---------------- */
const PROPS = { table: 'outdoor_table_chair_set_01', pot: 'potted_plant_02', succ: 'potted_plant_04', shrub: 'shrub_03' };
const parts = {}; let propsState = 0;
export function loadProps(onReady, lite) {
  if (propsState) { if (propsState === 2) onReady(); return; }
  propsState = 1;
  const loader = new GLTFLoader(), keys = Object.keys(PROPS).filter(k => !(lite && k === 'pot')); let left = keys.length;
  const done = () => { if (--left === 0) { propsState = 2; onReady(); } };
  keys.forEach(k => loader.load(ASSETS + PROPS[k] + '/' + PROPS[k] + '.gltf', (gl) => {
    gl.scene.updateMatrixWorld(true);
    gl.scene.traverse(o => { if (o.isMesh) { o.geometry._shared = true; o.castShadow = true; o.receiveShadow = true; o.material.envMapIntensity = .8; if (o.material.alphaTest === 0 && o.material.transparent) { o.material.transparent = false; o.material.alphaTest = .5; } } });
    parts[k] = gl.scene; done();
  }, undefined, done));
}
/* modelin kopyası (geometri/malzeme paylaşılır). child: yalnızca adı bu metni içeren düğüm */
export function prop(key, child) {
  const src = parts[key]; if (!src) return null;
  if (!child) return src.clone();
  const n = src.children.find(c => c.name.includes(child)) || src.getObjectByName(child); if (!n) return null;
  const c = n.clone(); c.position.set(0, 0, 0); return c;
}
