// =====================================================================
// BMK Havuz — ortak 3D havuz motoru (Three.js)
// Hem "kaydırmalı inşa sahnesi" hem de "havuz tasarlayıcı" bunu kullanır.
// Fayans dokuları kodla üretilir; gökyüzü (HDRI) ve taş/çim/ahşap/beton PBR
// dokuları assets/ph klasöründedir (Poly Haven, CC0 lisans).
// =====================================================================
import * as THREE from './vendor/three-r170.js';
const { RGBELoader, EffectComposer, RenderPass, GTAOPass, OutputPass, RoundedBoxGeometry } = THREE;
import { buildVilla, sunBeds } from './pool-villa.js?v=3';
import { makeSky, makeWater } from './pool-scenery.js?v=7';
import { garden, courtyard } from './pool-garden.js?v=2';
import { buildLanes } from './pool-lanes.js?v=2';
import { treads, ladderAnchor, exposedEdges } from './pool-details.js?v=2';
import { FINISHES, COPING_TONES, LED_COLORS } from './pool-catalog.js';

const PH = new URL('../assets/ph/', import.meta.url).href;
const textures = new Map();
const texLoader = new THREE.TextureLoader();
/* Poly Haven dokusu yükle. srgb: renk dokusu mu; rx,ry: tekrar */
function phTex(file, srgb = false, rx = 1, ry = rx) {
  const key = [file, srgb, rx, ry].join(':');
  if (textures.has(key)) return textures.get(key);
  // Boş normal/renk dokuları ilk kareyi siyaha boyamasın.
  const sample = canvas(1), ctx = sample.getContext('2d');
  ctx.fillStyle = file.includes('_nor_') ? '#8080ff' : srgb ? '#c3b69e' : '#eeeeee';
  ctx.fillRect(0,0,1,1);
  const t = texLoader.load(PH + file, texture => { texture.dispose(); texture.needsUpdate = true; },
    undefined, () => console.warn('Doku yüklenemedi:', file));
  t.image = sample;
  t.needsUpdate = true;
  textures.set(key, t);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(rx, ry);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/* Bir dokunun ayrıntısını koruyup rengini değiştir (ör. bej taş -> beyaz mermer, yapraklı çim -> yeşil çim) */
function phTint(file, tint, contrast = 1, rx = 1, ry = rx) {
  const c = document.createElement('canvas'); c.width = c.height = 8;
  const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = tint; x.fillRect(0, 0, 8, 8);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace;
  const img = new Image();
  img.onload = () => {
    c.width = img.width; c.height = img.height; x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), a = d.data, col = new THREE.Color(tint);
    let sum = 0; for (let i = 0; i < a.length; i += 16) sum += a[i] + a[i + 1] + a[i + 2];
    const avg = sum / (a.length / 16) / 3, R = col.r * 255, G = col.g * 255, B = col.b * 255;
    // THREE.Color sRGB girdiyi lineere çevirir; tuvale yazarken sRGB değerini kullan
    const sr = parseInt(tint.slice(1, 3), 16), sg = parseInt(tint.slice(3, 5), 16), sb = parseInt(tint.slice(5, 7), 16);
    for (let i = 0; i < a.length; i += 4) {
      const k = Math.min(1.6, Math.max(.35, 1 + ((a[i] + a[i + 1] + a[i + 2]) / 3 / avg - 1) * contrast));
      a[i] = Math.min(255, sr * k); a[i + 1] = Math.min(255, sg * k); a[i + 2] = Math.min(255, sb * k);
    }
    x.putImageData(d, 0, 0); t.dispose(); t.needsUpdate = true; // boyut değişti: GPU dokusunu yeniden oluştur
  };
  img.src = PH + file;
  return t;
}


/* ------------------------------------------------------------------ */
/*  Yardımcılar                                                       */
/* ------------------------------------------------------------------ */
const rand = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function texFrom(c, rep = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; t.repeat.set(rep, rep); return t;
}
function shade(hex, k) { const c = new THREE.Color(hex); c.offsetHSL(0, 0, k); return '#' + c.getHexString(); }
function noise(ctx, w, h, n, alpha, light = true) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = `rgba(${light ? 255 : 0},${light ? 255 : 0},${light ? 255 : 0},${alpha * rand()})`;
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
  }
}

/* Fayans dokusu. Döndürdüğü "patch" değeri dokunun kaç metreyi kapladığıdır. */
const tileCache = new Map();
export function tileTexture(kind, colors, opt = {}) {
  const key = kind + colors.join() + (opt.g || '') + (opt.pat || '');
  if (tileCache.has(key)) return tileCache.get(key);
  const S = kind === 'liner' && !opt.pat || window.innerWidth <= 820 ? 512 : 1024, c = canvas(S), x = c.getContext('2d');
  const bc = canvas(S), bx = bc.getContext('2d'); bx.fillStyle = '#fff'; bx.fillRect(0, 0, S, S);
  let patch = 1;
  const grout = opt.g || (kind === 'mosaic' ? '#E9EEF0' : '#F7FAFB');
  if (kind === 'liner' && !opt.pat) {
    patch = 2; x.fillStyle = colors[0]; x.fillRect(0, 0, S, S);
    x.strokeStyle = shade(colors[0], 0.06); x.lineWidth = 3; x.globalAlpha = .35;
    for (let i = 0; i < 9; i++) { x.beginPath(); for (let px = 0; px <= S; px += 8) { const py = i * 60 + Math.sin(px / 40 + i) * 10; px ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
    x.globalAlpha = 1; noise(x, S, S, 2500, .05);
  } else if (kind === 'liner') {
    // mozaik baskılı PVC membran: desen var, kabartma yok
    patch = 1; const n = 32, t = S / n;
    x.fillStyle = shade(colors[0], .16); x.fillRect(0, 0, S, S);
    for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) {
      x.fillStyle = shade(colors[Math.floor(rand() * colors.length)], (rand() - .5) * .05);
      x.fillRect(q * t + 1.5, r * t + 1.5, t - 3, t - 3);
    }
    noise(x, S, S, 6000, .04);
  } else {
    let cols, rows;
    if (kind === 'p1225') { patch = 1; cols = 4; rows = 8; }
    else if (kind === 'p3366') { patch = 1.32; cols = 2; rows = 4; }
    else { patch = 0.5; cols = 20; rows = 20; }
    const tw = S / cols, th = S / rows, g = (kind === 'mosaic' ? 2.2 : (kind === 'p3366' ? 2 : 3)) * S / 512;
    x.fillStyle = grout; x.fillRect(0, 0, S, S);
    noise(x, S, S, 1600, .08, false);                       // derzde hafif kum dokusu
    bx.fillStyle = '#404040'; bx.fillRect(0, 0, S, S);
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      const base = colors[Math.floor(rand() * colors.length)];
      const X = q * tw + g / 2, Y = r * th + g / 2, W = tw - g, H = th - g;
      x.fillStyle = shade(base, (rand() - .5) * (kind === 'mosaic' ? .08 : .03));
      x.fillRect(X, Y, W, H);
      // sır: her karoda hafif ışık geçişi (karolar tek tek seçilsin)
      const gr = x.createLinearGradient(X, Y, X + W, Y + H);
      const hi = kind === 'mosaic' ? .3 : .1;
      gr.addColorStop(0, `rgba(255,255,255,${hi})`); gr.addColorStop(.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.06)');
      x.fillStyle = gr; x.fillRect(X, Y, W, H);
      if (kind === 'p3366' && colors.length > 1) {           // taş görünümlü porselen: damar
        x.strokeStyle = 'rgba(255,255,255,.10)'; x.lineWidth = 1.5;
        for (let v = 0; v < 3; v++) { x.beginPath(); let yy = Y + rand() * H; x.moveTo(X, yy); for (let px = X; px <= X + W; px += 24) { yy += (rand() - .5) * 14; x.lineTo(px, Math.min(Y + H, Math.max(Y, yy))); } x.stroke(); }
      }
      // kabartma: pahlı kenar (dış halka gri, iç beyaz)
      bx.fillStyle = '#9A9A9A'; bx.fillRect(X, Y, W, H);
      const bv = Math.max(1.5, g * .7); bx.fillStyle = '#fff'; bx.fillRect(X + bv, Y + bv, W - 2 * bv, H - 2 * bv);
    }
    if (kind === 'p3366') noise(x, S, S, 3200, .05, false);
  }
  const t = texFrom(c); t.anisotropy = 16; const bump = texFrom(bc); bump.colorSpace = THREE.NoColorSpace;
  const out = { map: t, bump, patch };
  // Dokular GPU belleğinde de yer kaplar. Yalnızca son seçenekleri tut.
  if (tileCache.size >= 5) {
    const oldest = tileCache.keys().next().value;
    const entry = tileCache.get(oldest);
    entry.map.dispose(); entry.bump.dispose(); tileCache.delete(oldest);
  }
  t.repeat.setScalar(1 / patch); bump.repeat.copy(t.repeat);
  tileCache.set(key, out); return out;
}

/* Taş / deck dokuları (çevre kaplama) */
const stoneCache = new Map();
export function stoneTexture(kind, toneId) {
  const tones = COPING_TONES[kind] || COPING_TONES.travertine, tone = tones.find(t => t.id === toneId) || tones[0];
  const key = kind + ':' + tone.id;
  if (stoneCache.has(key)) return stoneCache.get(key);
  const src = kind === 'deck' ? ['wood_floor_deck', 1.6, 1] : kind === 'granite' ? ['granite_tile', 1.8, .9] : ['marble_01', 2, 1];
  const map = tone.t ? phTint(src[0] + '_diff.jpg', tone.t, tone.k || 1, 1 / src[1]) : phTex(src[0] + '_diff.jpg', true, 1 / src[1]);
  const out = { map, normalMap: phTex(src[0] + '_nor_gl.jpg', false, 1 / src[1]), roughnessMap: phTex(src[0] + '_rough.jpg', false, 1 / src[1]), patch: src[1], rough: tone.r || src[2] };
  if (stoneCache.size >= 6) {
    const oldest = stoneCache.keys().next().value;
    const oldMap = stoneCache.get(oldest).map;
    if (oldMap.isCanvasTexture) oldMap.dispose();
    stoneCache.delete(oldest);
  }
  stoneCache.set(key, out); return out;
}
function groundTexture(kind) {
  const S = 512, c = canvas(S), x = c.getContext('2d');
  if (kind === 'grass') {
    x.fillStyle = '#5E8546'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 22000; i++) { const g = 80 + rand() * 60 | 0; x.fillStyle = `rgba(${g * .6 | 0},${g},${g * .45 | 0},.5)`; x.fillRect(rand() * S, rand() * S, 1, 2 + rand() * 4); }
  } else if (kind === 'dirt') {
    x.fillStyle = '#8A6A4A'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 16000; i++) { const g = rand(); x.fillStyle = g > .5 ? 'rgba(60,40,22,.35)' : 'rgba(190,160,120,.3)'; const r = rand() * 3; x.fillRect(rand() * S, rand() * S, r, r); }
  } else if (kind === 'concrete') {
    x.fillStyle = '#B9BAB6'; x.fillRect(0, 0, S, S); noise(x, S, S, 18000, .12, false); noise(x, S, S, 8000, .15, true);
    x.strokeStyle = 'rgba(80,80,80,.25)'; x.lineWidth = 2; for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(0, i * S / 4); x.lineTo(S, i * S / 4); x.stroke(); }
  } else { // iç mekan zemin
    x.fillStyle = '#D8D4CC'; x.fillRect(0, 0, S, S); noise(x, S, S, 5000, .06, false);
    x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(0, i * S / 4); x.lineTo(S, i * S / 4); x.moveTo(i * S / 4, 0); x.lineTo(i * S / 4, S); x.stroke(); }
  }
  return texFrom(c);
}
/* ------------------------------------------------------------------ */
/*  Geometri: havuz çevresi (polygon), offset, üçgenleme               */
/* ------------------------------------------------------------------ */
export function outline(shape, L, W) {
  const hl = L / 2, hw = W / 2, P = [];
  if (shape === 'lshape') {
    const wMain = W * 0.52, lLeg = Math.min(L * 0.38, Math.max(2.2, L * 0.3));
    P.push([-hl, -hw], [hl, -hw], [hl, -hw + wMain], [-hl + lLeg, -hw + wMain], [-hl + lLeg, hw], [-hl, hw]);
  } else if (shape === 'oval') {
    const r = Math.min(hw, hl), sx = hl - r, n = 28;
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n; P.push([sx + Math.cos(a) * r, Math.sin(a) * r * (hw / r)]); }
    for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + Math.PI * i / n; P.push([-sx + Math.cos(a) * r, Math.sin(a) * r * (hw / r)]); }
  } else if (shape === 'free') {
    const n = 84;
    for (let i = 0; i < n; i++) {
      const t = i / n * Math.PI * 2;
      let x = Math.cos(t) * hl, z = Math.sin(t) * hw;
      z *= 1 + 0.16 * Math.cos(t);                                   // bir ucu daha geniş
      z -= W * 0.26 * Math.exp(-Math.pow(t - Math.PI / 2, 2) / 0.32); // böbrek girintisi
      x *= 1 - 0.04 * Math.sin(2 * t);
      P.push([x, z]);
    }
  } else {
    P.push([-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]);
  }
  const pts = P.map(([a, b]) => new THREE.Vector2(a, b));
  if (THREE.ShapeUtils.area(pts) < 0) pts.reverse();               // saat yönü tersi (CCW) garanti
  return dedupe(pts);
}
function dedupe(p) { return p.filter((v, i) => v.distanceTo(p[(i + 1) % p.length]) > 1e-4); }

export function offsetPoly(pts, d) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
    const e1 = b.clone().sub(a).normalize(), e2 = c.clone().sub(b).normalize();
    const n1 = new THREE.Vector2(e1.y, -e1.x), n2 = new THREE.Vector2(e2.y, -e2.x); // CCW için dış normal
    const m = n1.clone().add(n2); if (m.lengthSq() < 1e-8) m.copy(n1);
    m.normalize(); const s = Math.min(d / Math.max(m.dot(n1), 0.25), d * 3);
    out.push(b.clone().add(m.multiplyScalar(s)));
  }
  // İçbükey bir girintide ofset, eğrilik yarıçapını aşabilir. Kendi
  // üstüne katlanan yayı kesişimden geçir, eşlenen köşe sayısını koru.
  if (n>6 && d>0) {
    for (let i=0;i<n-2;i++) {
      const a=out[i], b=out[i+1], u=b.clone().sub(a);
      for(let j=i+2;j<n;j++) {
        if(i===0 && j===n-1) continue;
        const c=out[j], e=out[(j+1)%n], v=e.clone().sub(c);
        const det=u.cross(v);
        if(Math.abs(det)<1e-9) continue;
        const ac=c.clone().sub(a), t=ac.cross(v)/det, r=ac.cross(u)/det;
        if(t<=0 || t>=1 || r<=0 || r>=1) continue;
        const hit=a.clone().lerp(b,t), mid=Math.floor((i+j+1)/2);
        for(let k=i+1;k<=mid;k++) out[k].lerpVectors(a,hit,(k-i)/(mid-i));
        for(let k=mid+1;k<=j;k++) out[k].lerpVectors(hit,e,(k-mid)/(j+1-mid));
        i=j-1; break;
      }
    }
  }
  return out;
}
export function perimeter(p) { let s = 0; for (let i = 0; i < p.length; i++) s += p[i].distanceTo(p[(i + 1) % p.length]); return s; }
export function area(p) { return Math.abs(THREE.ShapeUtils.area(p)); }

/* Düz yüzey (alt kenarı y fonksiyonu ile) — taban, su, deck halkası */
function flatGeo(contour, holes, yFn, uvPatch = 1) {
  const tris = THREE.ShapeUtils.triangulateShape(contour, holes);
  const all = contour.concat(...holes);
  const pos = [], uv = [];
  for (const p of all) { pos.push(p.x, yFn(p.x, p.y), p.y); uv.push(p.x / uvPatch, p.y / uvPatch); }
  const idx = [];
  for (const t of tris) idx.push(t[0], t[2], t[1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const ny = g.attributes.normal.getY(0); if (ny < 0) { idx.reverse(); g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
/* Duvar şeridi: çevre boyunca yukarıdan aşağı */
function wallGeo(pts, topFn, botFn, uvPatch = 1, uvPatchY = uvPatch, edges) {
  const pos = [], uv = [], idx = []; let acc = 0; const n = pts.length;
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n]; if (i > 0) acc += p.distanceTo(pts[(i - 1) % n]);
    const yt = topFn(p.x, p.y), yb = botFn(p.x, p.y);
    pos.push(p.x, yt, p.y, p.x, yb, p.y);
    uv.push(acc / uvPatch, yt / uvPatchY, acc / uvPatch, yb / uvPatchY);
    if (i < n && (!edges || edges[i])) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ------------------------------------------------------------------ */
/*  Shader'lar: su ve kostik ışık                                      */
/* ------------------------------------------------------------------ */
const WATER_VS = `
varying vec3 vW;
void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const WATER_FS = `
uniform float uTime,uNight,uOpacity,uL,uDmin,uDmax;
uniform vec3 uShallow,uDeep,uSky,uGlow;
uniform sampler2D uEnv; uniform float uHasEnv;
varying vec3 vW;
float h(vec2 p){ return sin(p.x*1.6+uTime*1.2)*.5+sin(p.y*2.1-uTime*1.05)*.45+sin((p.x+p.y)*3.3+uTime*1.8)*.22+sin((p.x-p.y)*5.7-uTime*2.3)*.12+sin(p.x*9.1+p.y*4.3+uTime*2.9)*.05+sin(p.y*11.3-p.x*3.7-uTime*3.4)*.04; }
void main(){
  vec2 p = vW.xz; float e=.05;
  float dx = h(p+vec2(e,0.))-h(p-vec2(e,0.)), dz = h(p+vec2(0.,e))-h(p-vec2(0.,e));
  vec3 n = normalize(vec3(-dx*.42,1.,-dz*.42));
  vec3 V = normalize(cameraPosition - vW);
  float fres = .025+.975*pow(1.-max(dot(n,V),0.),5.);
  float k = clamp((vW.x+uL*.5)/uL,0.,1.);
  float depth = mix(uDmin,uDmax,k);
  vec3 base = mix(uShallow,uDeep,smoothstep(.6,2.4,depth));
  vec3 R = reflect(-V,n); R.y = abs(R.y);
  vec2 euv = vec2(atan(R.z,R.x)*.15915494+.5, asin(clamp(R.y,-1.,1.))*.31830989+.5);
  vec3 sky = mix(uSky, min(texture2D(uEnv,euv).rgb, vec3(5.)), uHasEnv);
  vec3 col = mix(base, sky, fres);
  vec3 Ld = normalize(vec3(.45,.85,.25)); vec3 H = normalize(Ld+V);
  col += pow(max(dot(n,H),0.),260.)*2.2*(1.-uNight);
  col = mix(col, col*.35 + uGlow*(.34+.1*sin(p.x*3.+uTime)), uNight*.85);
  gl_FragColor = vec4(col, clamp(mix(uOpacity,1.,fres*1.4),0.,1.));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const CAUSTIC_FS = `
uniform float uTime,uNight,uAmt; uniform vec3 uGlow; varying vec3 vW;
#define TAU 6.28318530718
float caustic(vec2 uv){
  vec2 p = mod(uv*TAU,TAU)-250.; vec2 i=p; float c=1.; float inten=.005;
  for(int n=0;n<4;n++){ float t=uTime*.45*(1.-(3.5/float(n+1))); i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x)); c+=1./length(vec2(p.x/(sin(i.x+t)/inten),p.y/(cos(i.y+t)/inten))); }
  c/=4.; c=1.17-pow(c,1.4); return pow(abs(c),8.);
}
void main(){ float c = caustic(vW.xz*.32); vec3 col = mix(vec3(1.,1.,.95)*.55, uGlow*.9, uNight); gl_FragColor = vec4(col*c*uAmt,1.); }`;

const POOL_LIGHT = `
uniform sampler2D uWaves;
uniform float uTime, uNight, uAmt;
uniform vec3 uGlow;
varying vec3 vW;
void main() {
  vec2 uv = vW.xz * .37;
  vec4 a = texture2D(uWaves, uv + vec2(.023,.017)*uTime);
  vec4 b = texture2D(uWaves, uv.yx*.85 - vec2(.014,.019)*uTime + (a.xy-.5)*.075);
  float focus = smoothstep(.30,.85,a.a*.52 + b.a*.65);
  vec3 tint = mix(vec3(.67,1.,1.), uGlow*.34, uNight);
  gl_FragColor = vec4(tint * focus * uAmt, 1.);
}`;

/* ------------------------------------------------------------------ */
/*  PoolWorld: sahne + havuz + çevre                                   */
/* ------------------------------------------------------------------ */
// Geçiş yalnızca kaplama dokusuna uygulanır. Kamera, su ve çevre kesintisiz çizilir.
function finishMaterial() {
  const mat=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,flatShading:true});
  const uniforms={ oldSurface:{value:null}, uvRatio:{value:new THREE.Vector2(1,1)}, amount:{value:1} };
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.fragmentShader='uniform sampler2D oldSurface; uniform vec2 uvRatio; uniform float amount;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec4 surface=texture2D(map,vMapUv);
        if(amount<1.) surface=mix(texture2D(oldSurface,vMapUv*uvRatio),surface,amount);
        diffuseColor*=surface;
      `);
  };
  mat.change=(map,animate)=>{
    if(mat.map===map) return;
    const prev=animate && mat.map;
    uniforms.oldSurface.value=prev || map;
    uniforms.amount.value=prev?0:1;
    uniforms.uvRatio.value.copy((prev||map).repeat).divide(map.repeat);
    mat.map=map;
  };
  mat.advance=dt=>{
    if(uniforms.amount.value===1) return;
    uniforms.amount.value=Math.min(1,uniforms.amount.value+dt*3);
    if(uniforms.amount.value===1) uniforms.oldSurface.value=mat.map;
  };
  return mat;
}

export class PoolWorld {
  constructor(container, opts = {}) {
    this.opts = Object.assign({ house: true, shadows: true, labels: null, umbrella: true, rich: false }, opts);
    this.el = container;
    this.lite = container.clientWidth < 600 || navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, this.lite ? 1.65 : 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = this.opts.shadows; r.shadowMap.type = THREE.PCFSoftShadowMap;
    // Dönüş boyunca yalnız kesite giren veya çıkan parçaların gölgesi değişir.
    this.showPart=(part,visible)=>{
      if(part.visible===visible) return;
      part.visible=visible;
      r.shadowMap.needsUpdate=true;
    };
    container.appendChild(r.domElement);

    const s = this.scene = new THREE.Scene();
    this.sky = makeSky();
    s.add(this.sky);
    s.fog = new THREE.Fog('#DDEBF0', 35, 95);
    this.envDay = null;
    new RGBELoader().load(PH+'sky_day.hdr', t => {
      t.mapping = THREE.EquirectangularReflectionMapping;
      this.envDay = t; this.renderer.shadowMap.needsUpdate=true;
      this.sky.material.uniforms.daylight.value = t;
      this.sky.material.uniforms.loaded.value = 1;
      this.applyNight(true);
    }, undefined, () => console.warn('Gökyüzü dokusu yüklenemedi.'));

    this.camera = new THREE.PerspectiveCamera(38, 1, .28, 220);
    this.camera.position.set(14, 9, 14);

    this.hemi = new THREE.HemisphereLight('#E6F4FF', '#6B7B5A', 1.1); s.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight('#FFF1DC', 3.2);
    sun.position.set(18, 26, 10); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03;
    const sc = sun.shadow.camera; sc.left = sc.bottom = -26; sc.right = sc.top = 26; sc.near = 1; sc.far = 80;
    s.add(sun); s.add(sun.target);

    // zemin malzemeleri (tekrar kullanılır)
    const deckT = stoneTexture('deck');
    this.mats = {
      grass: new THREE.MeshStandardMaterial({map:phTint('leafy_grass_diff.jpg','#527338',.62,.39),
        normalMap:phTex('leafy_grass_nor_gl.jpg',false,.39), normalScale:new THREE.Vector2(.21,.21),roughness:1,envMapIntensity:.49}),
      dirt: this.opts.rich ? null : new THREE.MeshStandardMaterial({ map: phTex('brown_mud_02_diff.jpg', true, 1 / 3), normalMap: phTex('brown_mud_02_nor_gl.jpg', false, 1 / 3), roughnessMap: phTex('brown_mud_02_rough.jpg', false, 1 / 3), roughness: 1, envMapIntensity: .5 }),
      indoor: new THREE.MeshStandardMaterial({ map: groundTexture('indoor'), roughness: .35 }),
      concrete: new THREE.MeshStandardMaterial({ map: phTex('concrete_floor_01_diff.jpg', true, .5), normalMap: phTex('concrete_floor_01_nor_gl.jpg', false, .5), roughnessMap: phTex('concrete_floor_01_rough.jpg', false, .5), roughness: 1, side: THREE.DoubleSide }),
      chrome: new THREE.MeshStandardMaterial({ color: '#E8EEF2', metalness: .92, roughness: .23 }),
      white: new THREE.MeshStandardMaterial({ color: '#F1EEE8', roughness: .92, normalMap: phTex('concrete_floor_01_nor_gl.jpg', false, 3, 1.5), normalScale: new THREE.Vector2(.35, .35) }),
      dark: new THREE.MeshStandardMaterial({ color: '#262E38', roughness: .55, metalness: .3 }),
      wood: new THREE.MeshStandardMaterial({ map: deckT.map, normalMap: deckT.normalMap, roughnessMap: deckT.roughnessMap, roughness: 1 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#8EABB8', roughness: .06, metalness: .31, transparent: true, opacity: .18, depthWrite:false, envMapIntensity: 1.6 }),
      grating: new THREE.MeshStandardMaterial({ color: '#E9EEF0', roughness: .5 }),
    };

    // Biçilmiş çim: uzakta da örneklenebilen doku, geniş ton farkları.
    this.mats.grass.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 p=vMapUv;
        float v=sin(p.x*2.76+p.y*.91)*sin(p.y*2.37-p.x*.98);
        float stripe=smoothstep(-.27,.27,sin((p.x+.11*p.y)*7.));
        diffuseColor.rgb*=.82+.1*v+.095*stripe;
      `);
    };
    this.waterU = {
      uTime: { value: 0 }, uNight: { value: 0 }, uOpacity: { value: .84 }, uL: { value: 8 }, uDmin: { value: 1.2 }, uDmax: { value: 1.6 },
      uShallow: { value: new THREE.Color('#5FD0EA') }, uDeep: { value: new THREE.Color('#0F7FAE') },
      uSky: { value: new THREE.Color('#CFE9F5') }, uGlow: { value: new THREE.Color('#39B8FF') },
      uEnv: { value: null }, uHasEnv: { value: 0 },
    };
    this.waterMat = new THREE.ShaderMaterial({ vertexShader: WATER_VS, fragmentShader: WATER_FS, uniforms: this.waterU, transparent: true, depthWrite: false });
    this.causticU = { uTime: this.waterU.uTime, uNight: this.waterU.uNight, uGlow: this.waterU.uGlow, uAmt: { value: 1 } };
    this.causticMat = new THREE.ShaderMaterial({ vertexShader: WATER_VS, fragmentShader: CAUSTIC_FS, uniforms: this.causticU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 });

    this.group = new THREE.Group(); s.add(this.group);
    this.static = new THREE.Group(); s.add(this.static);
    this.ledLights = [];
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight('#39B8FF', 0, 9, 1.6); s.add(l); this.ledLights.push(l); }
    this.night = 0; this.nightTarget = 0;
    this.clock = new THREE.Clock();
    this.cfg = null;
    // Kırılma ve yansıma tamponları
    this.qLevel = 0; this._fa = 0; this._fn = 0; this._slow = 0;
    if (this.opts.rich) {
      r.shadowMap.autoUpdate = false; r.transmissionResolutionScale = this.lite ? .67 : .85;
      if (this.lite) sun.shadow.mapSize.set(1024, 1024);
      this.waterPhys = makeWater(this.waterU.uTime);
      this.causticU.uWaves = { value: this.waterPhys.normalMap };
      this.causticMat.fragmentShader = POOL_LIGHT;
      if (!this.lite && r.extensions.has('EXT_color_buffer_float')) {
        this.reflRT = new THREE.WebGLRenderTarget(640, 384, { type: THREE.HalfFloatType, generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter });
        this.reflView = new THREE.Matrix4();
        this.reflProjection = new THREE.Matrix4();
        this.reflCam = new THREE.PerspectiveCamera(); this.reflCam.layers.set(1);
        this.waterPhys.userData.refl.uRefl.value = this.reflRT.texture;
        [sun, this.hemi, ...this.ledLights].forEach(l => l.layers.enable(1));
      }
      this.causticMat.transparent = false; // kırılma tamponuna girsin diye opak geçişte çizilir
    }
    // ortam gölgelemesi (temas gölgeleri): yalnızca geniş ekranlarda, hata olursa düz çizime döner
    this.composer = null;
    if (this.opts.post && window.innerWidth >= 900) {
      try {
        const rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType });
        const comp = new EffectComposer(r, rt);
        comp.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        comp.addPass(new RenderPass(s, this.camera));
        const ao = this.aoPass = new GTAOPass(s, this.camera, 4, 4);
        ao.blendIntensity = .85;
        ao.updateGtaoMaterial({ radius: .5, distanceExponent: 1.2, thickness: 1, scale: 1.15, samples: 12, screenSpaceRadius: false });
        ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: 12 });
        comp.addPass(ao);
        comp.addPass(new OutputPass());
        this.composer = comp;
      } catch (e) { this.composer = null; }
    }
    this.resize();
  }

  resize() {
    const w = this.el.clientWidth || 800, h = this.el.clientHeight || 600;
    this.renderer.setSize(w, h, false);
    if (this.composer) this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.labelRenderer) this.labelRenderer.setSize(w, h);
  }

  release(group) {
    const resources = new Set();
    group.traverse(o => {
      if (o.isInstancedMesh) resources.add(o);
      if (o.geometry && !o.geometry._shared) resources.add(o.geometry);
      if (o.material?._own) resources.add(o.material);
    });
    resources.forEach(r => r.dispose());
    group.clear();
  }

  clear() {
    this.release(this.group);
    if (this.labels) this.labels.forEach(l => l.removeFromParent());
    this.labels = [];
  }

  updateMaterials(cfg,animate) {
    const col = FINISHES[cfg.finish].colors.find(c => c.id === cfg.color);
    const tt = tileTexture(cfg.finish, col.c, col);
    const st = stoneTexture(cfg.coping, cfg.copingc);
    this.tileMat ??= finishMaterial();
    this.stoneMat ??= finishMaterial();
    this.tileMat.change(tt.map,animate);
    this.stoneMat.change(st.map,animate);
    Object.assign(this.tileMat, { bumpMap: tt.bump, bumpScale: cfg.finish === 'liner' ? 0 : .026,
      roughness: cfg.finish === 'mosaic' ? .2 : cfg.finish === 'liner' ? .5 : .32 });
    Object.assign(this.stoneMat, { normalMap: st.normalMap, roughnessMap: st.roughnessMap, roughness: st.rough });
    const tint = new THREE.Color(col.c[0]);
    this.waterU.uShallow.value.set('#14AEE0').lerp(tint, .15);
    this.waterU.uDeep.value.set('#04588F').lerp(tint, .25);
    if (this.waterPhys) {
      this.waterPhys.attenuationColor.set('#31B9CB').lerp(tint, .23);
      this.waterPhys.thickness = .30;
      this.waterPhys.normalScale.setScalar(cfg.place==='in'?.14:.27);
      this.waterPhys.attenuationDistance = .34 / (.65 + (cfg.dmin + cfg.dmax) * .2);
    }
  }

  /* cfg: { shape,len,wid,dmin,dmax,place,build,system,steps,finish,color,coping,deck,ex:Set,ledc } */
  build(cfg,animate=false) {
    const prev = this.cfg;
    this.cfg = cfg;
    this.updateMaterials(cfg,animate);
    const layout = !prev || ['len','wid','shape','system','place','deck'].some(k => prev[k] !== cfg[k]);
    if (!layout && ['dmin','dmax','steps','ledc'].every(k => prev[k] === cfg[k]) &&
        ['led','heat','jet','cover','fall','robot'].every(k => prev.ex.has(k) === cfg.ex.has(k))) return;
    this.clear(); this.decor = [];
    const G = this.group, M = this.mats;
    const L = cfg.len, W = cfg.wid, dmin = Math.min(cfg.dmin, cfg.dmax), dmax = Math.max(cfg.dmin, cfg.dmax);
    const overflow = cfg.system === 'overflow', indoor = cfg.place === 'in';
    const depth = (x) => -(dmin + (dmax - dmin) * THREE.MathUtils.clamp((x + L / 2) / L, 0, 1));
    const out = this.outline = outline(cfg.shape, L, W);
    const gut = overflow ? 0.24 : 0, cop = 0.33, deckW = cfg.deck;
    const ring1 = offsetPoly(out, gut), ring2 = offsetPoly(out, gut + cop), ring3 = offsetPoly(out, gut + cop + deckW);
    this.rings = [out,ring1,ring2,ring3];
    this.grating = this.ladder = this.robot = this.jet = null;
    this.stairs = [];
    this.bounds = new THREE.Box2().setFromPoints(ring3);

    const { tileMat, stoneMat } = this;
    // --- havuz kabuğu (taban + duvar)
    const floor = new THREE.Mesh(flatGeo(out, [], (x) => depth(x)), tileMat); floor.receiveShadow = true;
    const wall = new THREE.Mesh(wallGeo(out, () => overflow ? -.03 : -.06, (x) => depth(x)), tileMat); wall.receiveShadow = true;
    // inşaat aşamaları için beton kabuk (aynı geometri)
    const cFloor = new THREE.Mesh(floor.geometry, M.concrete), cWall = new THREE.Mesh(wall.geometry, M.concrete);
    cFloor.position.y = cWall.position.y = -0.002; cFloor.visible = cWall.visible = false;
    this.shell = { floor, wall, cFloor, cWall };
    G.add(floor, wall, cFloor, cWall);

    // kostik ışık katmanı
    const caus = new THREE.Mesh(flatGeo(out, [], (x) => depth(x) + 0.006), this.causticMat);
    caus.renderOrder = 2; G.add(caus); this.caustics = caus;

    // --- su
    const waterY = overflow ? -0.015 : -0.16;
    this.waterY = waterY;
    this.layoutLanes=indoor && cfg.shape==='rect' && L>=20 && W>=5 ? buildLanes(G,cfg) : null;
    this.layoutLanes?.(cfg,waterY);
    const water = new THREE.Mesh(flatGeo(out, [], () => 0), this.waterPhys || this.waterMat);
    water.position.y = waterY; water.renderOrder = 5; G.add(water); this.water = water;
    const u = this.waterU; u.uL.value = L; u.uDmin.value = dmin; u.uDmax.value = dmax;
    // --- taşma ızgarası
    if (overflow) {
      const slot = wallGeo(out, () => -.03, () => -.03, .18);
      const vertices = slot.attributes.position;
      for (let i = 0; i <= out.length; i++) {
        const point = ring1[i % out.length];
        vertices.setXYZ(2*i+1, point.x, -.03, point.y);
      }
      slot.computeVertexNormals();
      const gr = this.grating = new THREE.Mesh(slot, M.grating);
      if (!M.grating.map) M.grating.map = (() => { const c = canvas(64, 8), x = c.getContext('2d'); x.fillStyle = '#F2F5F7'; x.fillRect(0, 0, 64, 8); x.fillStyle = '#6B7C88'; for (let i = 0; i < 64; i += 8) x.fillRect(i, 0, 3, 8); return texFrom(c); })();
      M.grating.side = THREE.DoubleSide;
      gr.receiveShadow = true; G.add(gr);
      this.decor.push(gr);
    }
    // --- tutamak + deck
    const coping = new THREE.Mesh(flatGeo(ring2, [ring1], () => 0.04), stoneMat);
    const copEdge = new THREE.Mesh(wallGeo(ring1, () => 0.04, () => overflow ? -0.03 : -0.06), stoneMat);
    const copOuter = new THREE.Mesh(wallGeo(ring2, () => 0.04, () => 0.0), stoneMat);
    const deck = new THREE.Mesh(flatGeo(ring3, [ring2], () => 0.0), stoneMat);
    [coping, deck, copEdge].forEach(m => { m.receiveShadow = true; });
    coping.castShadow = true;
    this.surround = [coping, copEdge, copOuter, deck];
    G.add(coping, copEdge, copOuter, deck);

    // --- zemin (çim ya da iç mekan) — deck dış sınırında delik
    const sq = 60;
    const outer = [new THREE.Vector2(-sq, -sq), new THREE.Vector2(sq, -sq), new THREE.Vector2(sq, sq), new THREE.Vector2(-sq, sq)];
    const ground = new THREE.Mesh(flatGeo(outer, [ring3], () => indoor ? -.05 : 0, 1), M.grass);
    ground.receiveShadow = true; G.add(ground); this.ground = ground;
    // toprak çukuru (inşaat aşaması) — zemin altı
    if (!this.opts.rich) {
      this.pit = new THREE.Mesh(flatGeo(ring3, [out], () => -0.005), M.dirt);
      this.pit.visible = false; G.add(this.pit);
    }

    // --- basamak / merdiven
    this.buildSteps(cfg, out, depth, tileMat);
    // --- LED
    this.buildLeds(cfg, out, depth);
    // --- ekstralar
    const n0 = G.children.length;
    this.buildExtras(cfg, out, ring2, ring3, waterY, depth);
    this.decor.push(...G.children.slice(n0));
    // --- çevre: ev, şezlong, iç mekan
    const extent=this.extent=new THREE.Vector2(L/2+gut+cop+deckW,W/2+gut+cop+deckW);
    if (!prev || prev.place!==cfg.place || (indoor && layout)) {
      this.release(this.static);
      this.villaLights=this.positionGarden=this.cutawayGarden=this.loungers=this.house=this.hall=this.hallRoof=this.hallLed=null;
      if(indoor) this.buildHall(ring3);
      else {
        if(this.opts.house) this.buildHouse();
        this.loungers=sunBeds(M,this.opts.umbrella);
        this.static.add(this.loungers);
      }
      this.static.traverse(o=>o.layers.enable(1));
    }
    this.positionGarden?.(extent.x,extent.y);
    if(!indoor) this.positionLoungers(ring2,cfg);
    // --- ölçü etiketleri
    if (this.opts.labels) this.buildLabels(L, W, dmax, ring2);

    // gölge kamerasını havuza göre ayarla
    const span = 19+Math.max(0,Math.ceil(Math.max(extent.x,extent.y)-9));
    const scam = this.sun.shadow.camera; scam.left = scam.bottom = -span; scam.right = scam.top = span; scam.updateProjectionMatrix();
    this.sun.position.set(-span * .95, span * .86, span * .64);


    this.indoor = indoor;
    this.applyNight(true);
    this.renderer.shadowMap.needsUpdate = true;
    return this;
  }

  buildSteps(cfg, out, depth, tileMat) {
    const points = out.map(p => [p.x, p.y]);
    const g = new THREE.Group();
    this.group.add(g);
    if (cfg.steps === 'ladder') {
      this.ladder = g;
      const { x,z,tx,tz } = ladderAnchor(cfg, points);
      g.position.set(x, 0, z); g.rotation.y = -Math.atan2(tz, tx);
      const chrome = this.mats.chrome;
      const foot = cfg.system === 'overflow' ? -.42 : -.23;
      const bottom = Math.min(1.2, -depth(x)-.08);
      for (const side of [-.28,.28]) {
        const path = [[foot,.04],[foot,.61],[foot*.8,.8],[-.035,.89],[.16,.76],[.20,.48],[.2,0],[.2,-bottom]];
        const rail = new THREE.CatmullRomCurve3(path.map(([u,y]) => new THREE.Vector3(side,y,u)));
        const pipe = new THREE.Mesh(new THREE.TubeGeometry(rail, 36, .025, 12), chrome);
        pipe.castShadow = true;
        const flange = new THREE.Mesh(new THREE.CylinderGeometry(.057,.075,.035,20), chrome);
        flange.position.set(side,.055,foot);
        g.add(pipe, flange);
      }
      for (let d = .26; d < bottom; d += .265) {
        const tread = new THREE.Mesh(new RoundedBoxGeometry(.58,.04,.12,1,.012), chrome);
        tread.position.set(0,-d,.2);
        const grip = new THREE.Mesh(new THREE.BoxGeometry(.46,.008,.065), this.mats.dark);
        grip.position.set(0,-d+.022,.2);
        g.add(tread,grip);
      }
      return;
    }
    const steps=treads(cfg,points);
    for (const [i,{poly,y}] of steps.entries()) {
      const edge = poly.map(p => new THREE.Vector2(...p));
      const tread = new THREE.Mesh(flatGeo(edge, [], () => y), tileMat);
      const bottom=steps[i+1] ? ()=>steps[i+1].y : depth;
      const riser = new THREE.Mesh(wallGeo(edge, () => y, bottom,1,1,exposedEdges(poly,points)), tileMat);
      tread.receiveShadow = riser.receiveShadow = true;
      g.add(tread,riser); this.stairs.push([tread,riser]);
    }
  }

  buildLeds(cfg, out, depth) {
    this.leds = [];
    const on = cfg.ex.has('led');
    const n = on ? Math.max(2, Math.ceil(perimeter(out) / 6)) : 0;
    this.ledCount = n;
    const color = new THREE.Color(LED_COLORS[cfg.ledc] || LED_COLORS.blue);
    this.waterU.uGlow.value.copy(on ? color : new THREE.Color('#0A3A5A'));
    if(!on){this.ledRgb=false;this.ledLights.forEach(l=>l.userData.on=false);return;}
    const geo = new THREE.CircleGeometry(.094,24), trim = new THREE.TorusGeometry(.102,.014,6,24);
    const lens = new THREE.MeshStandardMaterial({color:'#fff',emissive:color,emissiveIntensity:.3});
    lens._own = true;
    for (let i=0;i<n;i++) {
      const mesh = new THREE.Mesh(geo,lens);
      mesh.add(new THREE.Mesh(trim,this.mats.chrome));
      this.group.add(mesh); this.decor.push(mesh); this.leds.push({mesh});
    }
    this.ledLights.forEach((l,i)=>{l.color.copy(color);l.userData.on=i<n;});
    this.placeLeds(out,depth);
    this.ledRgb = cfg.ledc === 'rgb' && on;
  }

  // Aydınlatmaları aynı referanstan, çevre boyunca eşit aralıkla taşı.
  placeLeds(path,depth) {
    if (!this.leds.length) return;
    const n=path.length, per=perimeter(path);
    let start=0, best=Infinity;
    for(let i=0;i<n;i++) {
      const d=path[i].x/this.cfg.len+path[i].y/this.cfg.wid;
      if(d<best){best=d;start=i;}
    }
    let j=start, acc=0, light=0;
    for(let i=0;i<this.leds.length;i++) {
      const s=(i+.5)*per/this.leds.length;
      let a=path[j], b=path[(j+1)%n], len=a.distanceTo(b);
      while(acc+len<s || len<1e-8) {
        acc+=len; j=(j+1)%n; a=path[j]; b=path[(j+1)%n]; len=a.distanceTo(b);
      }
      const p=a.clone().lerp(b,(s-acc)/len), nx=(a.y-b.y)/len, nz=(b.x-a.x)/len;
      const y=Math.max(depth(p.x)+.30,-.55), mesh=this.leds[i].mesh;
      mesh.position.set(p.x+nx*.015,y,p.y+nz*.015);
      mesh.rotation.y=Math.atan2(nx,nz);
      if(light<4 && i===Math.floor(light*this.leds.length/Math.min(4,this.leds.length))) {
        this.ledLights[light++].position.set(p.x+nx*.48,y,p.y+nz*.48);
      }
    }
  }

  buildExtras(cfg, out, ring2, ring3, waterY, depth) {
    const G = this.group, M = this.mats, b = new THREE.Box2().setFromPoints(ring2);
    this.fall = null;
    if (cfg.ex.has('heat')) { // ısı pompası
      const g = new THREE.Group();
      const body = new THREE.Mesh(new RoundedBoxGeometry(1, .85, .42, 2, .045), M.white); body.position.y = .43; body.castShadow = true;
      const fan = new THREE.Mesh(new THREE.CircleGeometry(.3, 28), M.dark); fan.position.set(-.15, .45, .215);
      const vent = new THREE.Mesh(new THREE.TorusGeometry(.304,.019,8,32), M.chrome);
      vent.position.copy(fan.position);
      const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(.56,.012,.015), M.chrome, 13);
      for (let i=0;i<13;i++) slats.setMatrixAt(i,new THREE.Matrix4().makeTranslation(-.15,.19+i*.043,.238));
      g.add(vent,slats,body, fan); g.position.set(b.max.x + cfg.deck + 1.2, 0, b.min.y + .6); g.rotation.y = -Math.PI / 2; G.add(g);
    }
    if (cfg.ex.has('robot')) {
      const robot = this.robot = new THREE.Group();
      const shell = new THREE.Mesh(new RoundedBoxGeometry(.49,.22,.36,2,.07), M.white);
      const lid = new THREE.Mesh(new RoundedBoxGeometry(.34,.04,.25,1,.018), M.dark);
      lid.position.y = .108;
      robot.add(shell, lid);
      for (const side of [-1,1]) {
        const track = new THREE.Mesh(new RoundedBoxGeometry(.52,.16,.075,2,.036), M.dark);
        track.position.set(0,-.04,side*.195); robot.add(track);
      }
      const x = cfg.len*.12;
      robot.position.set(x,depth(x)+.13,cfg.shape === 'lshape' ? -cfg.wid*.24 : 0);
      robot.rotation.z = Math.atan2(cfg.dmin-cfg.dmax,cfg.len);
      G.add(robot);
    }
    if (cfg.ex.has('cover')) { // otomatik örtü makarası (bank tipi)
      const len = (b.max.y - b.min.y) * .92;
      const bench = new THREE.Group();
      const slats = new THREE.InstancedMesh(new RoundedBoxGeometry(.083,.048,len,1,.009),M.wood,6);
      for(let i=0;i<6;i++) slats.setMatrixAt(i,new THREE.Matrix4().makeTranslation((i-2.5)*.092,.452,0));
      slats.castShadow=true;
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(.158,.158,len-.1,24),M.white);
      roll.rotation.x=Math.PI/2;roll.position.y=.238;bench.add(slats,roll);
      for(const side of [-1,1]){
        const leg = new THREE.Mesh(new RoundedBoxGeometry(.53,.435,.065,1,.016),M.dark);
        leg.position.set(0,.22,side*(len/2-.04));bench.add(leg);
      }
      bench.position.set(b.max.x+.35,0,(b.max.y+b.min.y)/2); G.add(bench);
    }
    if (cfg.ex.has('jet')) { // karşı akıntı
      const jet = this.jet = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.12,.028,10,32), M.chrome);
      const nozzle = new THREE.Mesh(new THREE.CircleGeometry(.12,32), M.dark);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(.059,.011,8,24), M.chrome);
      jet.add(rim, nozzle, lip);
      jet.rotation.y = -Math.PI/2;
      jet.position.set(cfg.len/2-.04, -.39, cfg.shape === 'lshape' ? -cfg.wid*.24 : 0);
      G.add(jet);
    }
    if (cfg.ex.has('fall')) { // su perdesi: arkada alçak taş duvar + paslanmaz bıçak + su tabakası
      const zEdge = b.min.y - 0.05, cx = 0, len = Math.min(2.4, cfg.len * .32);
      const wallM = new THREE.Mesh(new THREE.BoxGeometry(len + .6, .8, .35), this.stoneMat); wallM.position.set(cx, .4, zEdge - .2); wallM.castShadow = true; G.add(wallM);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(len, .04, .22), M.chrome); blade.position.set(cx, .62, zEdge + .05); G.add(blade);
      const inner = out.reduce((m, p) => Math.min(m, p.y), 1e9);
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, .6, zEdge + .16), new THREE.Vector3(0, .45, inner + .1), new THREE.Vector3(0, waterY, inner + .35));
      const pts = curve.getPoints(16); const pos = [], uv = [], idx = [];
      pts.forEach((p, i) => { pos.push(cx - len / 2, p.y, p.z, cx + len / 2, p.y, p.z); uv.push(0, i / 16, 1, i / 16); if (i < 16) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.setIndex(idx);
      const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: this.waterU.uTime },
        vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform float uTime; varying vec2 vU;
          void main(){
            float x=vU.x+sin(vU.y*16.-uTime*7.)*.003;
            float stream=sin(x*157.+sin(x*37.)*5.)*.5+.5;
            float glint=pow(stream,6.)*(.6+.4*sin(vU.y*25.-uTime*10.+x*11.));
            float foam=smoothstep(.84,1.,vU.y);
            gl_FragColor=vec4(mix(vec3(.54,.83,.90),vec3(1.),glint+foam),.16+.24*stream+.32*glint+.35*foam);
          }` });
      fm._own = true; const sheet = new THREE.Mesh(gg, fm); sheet.renderOrder = 6; G.add(sheet); this.fall = sheet;
    }
  }

  buildHouse() {
    const w=15.66, g=new THREE.Group();
    const rear=new THREE.Group();
    g.add(rear);
    this.villaLights=buildVilla(rear,w,0,this.mats);
    const yard=garden(g,rear,this.mats,w/2,this.lite);
    this.positionGarden=yard.place;
    this.cutawayGarden=yard.cutaway;
    this.house = g; this.static.add(g);
  }

  /* kapalı havuz salonu: içe bakan duvarlar (dışarıdan bakınca yakın duvarlar görünmez, içerisi görünür) */
  buildHall(ring3) {
    const b = new THREE.Box2().setFromPoints(ring3), M = this.mats, g = new THREE.Group(), roof = new THREE.Group();
    const m = 2.4, endSpace=m+(this.layoutLanes?4:0);
    const x0 = b.min.x - endSpace, x1 = b.max.x + endSpace, z0 = b.min.y - m, z1 = b.max.y + m, H = this.layoutLanes?8.6:5.4, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sx = x1 - x0, sz = z1 - z0;
    const own = (mat) => { mat._own = true; return mat; };
    this.hallHeight=H;
    this.hallWindows=[];
    const wallM = own(new THREE.MeshStandardMaterial({ color: '#F4F2EC', roughness: .92 }));
    const tileM = own(new THREE.MeshStandardMaterial({ map: M.indoor.map, color: '#9FC4D6', roughness: .3 }));
    const steel = own(new THREE.MeshStandardMaterial({ color: '#EEF1F3', metalness: .35, roughness: .45 }));
    const frame = own(new THREE.MeshStandardMaterial({ color: '#2A323C', metalness: .4, roughness: .5 }));
    const pane = own(new THREE.MeshPhysicalMaterial({ color: '#CFE6F2', roughness: .03, metalness: 0, transparent: true, opacity: .16, side: THREE.DoubleSide, envMapIntensity: 2.4, depthWrite: false }));
    const led = this.hallLed = own(new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#FFF4DC', emissiveIntensity: 1.2 }));
    const plane = (w, h, mat, x, y, z, ry, rx = 0) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.receiveShadow = true; g.add(p); return p; };
    const box = (w, h, d, mat, x, y, z, parent = g) => { const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); p.position.set(x, y, z); parent.add(p); return p; };
    // zemin: havuz çevresinden duvarlara kadar kaymaz seramik
    // Kesitte dışarıdaki çim ancak camın arkasından görünür. Yan parçalar
    // ana döşemeyle aynı doku koordinatlarını kullanır ve üst üste binmez.
    const slab=(l,r,b,f,holes=[])=>{
      const rect=[new THREE.Vector2(l,b),new THREE.Vector2(r,b),new THREE.Vector2(r,f),new THREE.Vector2(l,f)];
      const tile=new THREE.Mesh(flatGeo(rect,holes,()=>0),M.indoor);
      tile.receiveShadow=true;
      g.add(tile);
      return tile;
    };
    this.hallRect=[x0,60,z0,60];
    this.hallFloor=slab(...this.hallRect,[ring3]);
    this.hallApron=[slab(x0,60,-60,z0),slab(-60,x0,z0,60),slab(-60,x0,-60,z0)];
    // dolu duvarlar (arka ve sol): sıva + fayans süpürgelik
    plane(sx, H, wallM, cx, H / 2, z1, Math.PI); plane(sx, 1.25, tileM, cx, .625, z1 - .012, Math.PI);
    plane(sz, H, wallM, x1, H / 2, cz, -Math.PI / 2); plane(sz, 1.25, tileM, x1 - .012, .625, cz, -Math.PI / 2);
    // camlı cepheler (ön ve sağ): doğrama + cam
    const glaze = (len, px, pz, ry) => {
      const n = Math.max(2, Math.round(len / 2.3)), w = new THREE.Group();
      for (let i = 0; i <= n; i++) box(.09, H, .12, frame, -len / 2 + len * i / n, H / 2, 0, w);
      [.06, 2.9, H - .06].forEach(y => box(len, .1, .12, frame, 0, y, 0, w));
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(len, H), pane); gl.position.y = H / 2; gl.renderOrder = 6; w.add(gl);
      w.position.set(px, 0, pz); w.rotation.y = ry; g.add(w);
      this.hallWindows.push(w);
    };
    glaze(sx, cx, z0, 0); glaze(sz, x0, cz, Math.PI / 2);
    // Havuz salonunda cephe boyunca oturma bankları ve gizli ışık kanalı.
    const windows=this.hallWindows[0];
    box(sx,.25,.19,frame,0,.125,.095,windows);
    box(sx,.032,.04,led,0,.24,.205,windows);
    box(sx,.17,.23,frame,0,H-.12,.08,windows);
    box(sx,.036,.045,led,0,H-.195,.21,windows);
    const benches=Math.max(2,Math.floor(sx/4.5));
    const seats=new THREE.InstancedMesh(new RoundedBoxGeometry(2.15,.06,.125,1,.014),M.wood,benches*3);
    const supports=new THREE.InstancedMesh(new THREE.BoxGeometry(.085,.414,.402),frame,benches*2);
    for(let i=0;i<benches;i++){
      const x=x0+sx*(i+.5)/benches;
      for(let j=0;j<3;j++) seats.setMatrixAt(i*3+j,new THREE.Matrix4().makeTranslation(x,.44,z0+.57+j*.14));
      for(let j=0;j<2;j++) supports.setMatrixAt(i*2+j,new THREE.Matrix4().makeTranslation(x-.84+j*1.68,.206,z0+.71));
    }
    seats.castShadow=true;g.add(seats,supports);
    // çatı: tavan + çelik makaslar + aydınlatma + havalandırma kanalı (kamera yukarıdayken gizlenir)
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), wallM); ceil.rotation.x = Math.PI / 2; ceil.position.set(cx, H, cz); roof.add(ceil);
    const nx = Math.max(2, Math.round(sx / 4.5));
    for (let i = 0; i <= nx; i++) {
      const x = x0 + sx * i / nx;
      box(.16, .5, sz, steel, x, H - .25, cz, roof); box(.1, .1, sz, steel, x, H - .75, cz, roof);
      for (let k = 0, kn = Math.max(3, Math.round(sz / 1.6)); k < kn; k++) { const d = box(.07, .62, .07, steel, x, H - .5, z0 + sz * (k + .5) / kn, roof); d.rotation.x = (k % 2 ? 1 : -1) * .55; }
      if (i < nx) box(.14, .05, sz * .78, led, x + sx / nx / 2, H - .08, cz, roof);
    }
    const duct = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, sx - .6, 20), M.chrome); duct.rotation.z = Math.PI / 2; duct.position.set(cx, H - 1.25, z1 - 1.1); roof.add(duct);
    // dış çevre: camın ardında çit ve ağaçlar
    courtyard(this.hallWindows,sx,sz,this.lite);
    M.indoor.color.set('#D2D8DC');
    this.wallBounds = [x0,z0];
    g.add(roof); this.hallRoof = roof; this.hall = g; this.static.add(g);
  }

  positionLoungers(ring2,cfg) {
    const g=this.loungers;
    const edge = new THREE.Box2().setFromPoints(ring2);
    const center = -Math.min(4.4, cfg.len*.235);
    // Sırtlar dışarı bakar. Dar terasta şezlongları havuzun soluna al.
    if (cfg.ex.has('fall')) {
      g.position.set(edge.min.x-1.32,0,.1);
      g.rotation.y = -Math.PI/2;
    } else {
      g.position.set(center,0,edge.min.y-Math.min(1.38,cfg.deck+.72));
      g.rotation.y = Math.PI;
    }
  }

  buildLabels(L, W, dmax, ring2) {
    const CSS2DObject = this.opts.labels;
    const projected = new THREE.Vector3(), occupied=[];
    const mk = (txt, x, y, z, cls = '') => {
      const el = document.createElement('div');
      el.className = 'dim-lbl ' + cls; el.textContent = txt;
      const label = new CSS2DObject(el);
      label.position.set(x, y, z);
      // Ekran koordinatlarında çakışmayı çöz. Etiketleri araç şeridinin ve
      // alt özetin dışında tut, kameranın arkasına geçen işaretleri gizle.
      label.onBeforeRender = renderer => {
        const {width,height}=renderer.getSize();
        if(label===this.labels[0]) occupied.length=0;
        projected.copy(label.position).project(this.camera);
        const px=(1+projected.x)*width/2,py=(1-projected.y)*height/2;
        const w=el.offsetWidth||68,h=el.offsetHeight||22;
        const x=THREE.MathUtils.clamp(px,w/2+5,width-w/2-5);
        const min=(width<=600?51:56)+h/2,max=height-(width<=600?55:94)-h/2;
        const y0=THREE.MathUtils.clamp(py,min,max);
        if(px<-w || px>width+w || py<0 || py>height || projected.z>1) {el.style.visibility='hidden';return;}
        const y=[y0,y0-h-5,y0+h+5,y0-2*h-10,y0+2*h+10].find(v=>
          v>=min && v<=max && occupied.every(b=>Math.abs(b.x-x)>(w+b.w)/2+5 || Math.abs(b.y-v)>h+3));
        el.style.visibility=y===undefined?'hidden':'';
        if(y===undefined)return;
        label.center.set(.5+(px-x)/w,.5+(py-y)/h);
        occupied.push({x,y,w});
      };
      this.group.add(label);
      this.labels.push(label);
    };
    const b = new THREE.Box2().setFromPoints(ring2);
    const f = (v) => v.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' m';
    mk(f(L), 0, .12, b.max.y + .08);
    mk(f(W), b.max.x, .12, 0);
    mk('↓ ' + dmax.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' m', 0, .02, -W * .22, 'dim-lbl--d');
  }

  setLabelsVisible(v) { (this.labels || []).forEach(l => l.visible = v); }

  setNight(v) { this.nightTarget = v ? 1 : 0; }
  applyNight() {
    const n = this.night;
    const env = this.envDay;
    const mix = THREE.MathUtils.lerp;
    const daylight = (1-n)**2;
    this.sky.material.uniforms.night.value = n;
    this.scene.environment = env;
    this.scene.environmentIntensity = this.indoor ? mix(.16,.49,daylight) : mix(.092,.41,daylight);
    this.waterU.uEnv.value = env; this.waterU.uHasEnv.value = env ? 1 : 0;
    this.scene.fog.color.set('#DCE8EE').lerp(new THREE.Color('#182946'),n);
    this.hemi.intensity = this.indoor ? mix(.5,.88,n) : mix(.28,env ? .36 : 1.15,daylight);
    this.hemi.color.set('#E6F4FF').lerp(new THREE.Color('#7092D3'),n);
    this.sun.intensity = mix(.34,this.indoor ? 1.54 : 3.35,daylight);
    this.sun.color.set('#FFE7C6').lerp(new THREE.Color('#93B7FF'),n);
    this.renderer.toneMappingExposure = mix(1,1.09,n);
    this.villaLights?.(n);
    if (this.hallLed) this.hallLed.emissiveIntensity = mix(1.2,3.2,n);
    this.waterU.uNight.value = n * (this.ledCount ? 1 : .25);
    this.waterU.uSky.value.set(new THREE.Color('#CFE9F5').lerp(new THREE.Color('#0D1B2C'), n));
    this.causticU.uAmt.value = (this.ledCount ? 1 : 1 - n * .8) * (this.waterPhys ? .43 : 1);
    this.ledLights.forEach(l => l.intensity = l.userData.on ? n * 4.6 : 0);
    (this.leds || []).forEach(d => d.mesh.material.emissiveIntensity = .3 + n * 3.5);
    if (this.waterPhys) { this.waterPhys.userData.dark.value = n; this.waterPhys.emissive.copy(this.waterU.uGlow.value); this.waterPhys.emissiveIntensity = n * (this.ledCount ? .046 : .004); this.waterPhys.envMapIntensity = THREE.MathUtils.lerp(1.28, .72, n); }

  }

  tick() {
    const raw = this.clock.getDelta(), dt = Math.min(raw, .05), t = this.clock.elapsedTime;
    if (this.opts.rich) {
      if (this.waterPhys && this.ledRgb && this.night > .02) this.waterPhys.emissive.copy(this.waterU.uGlow.value);
      // yavaş cihazlarda kaliteyi kademeli düşür
      if (this.opts.adaptive !== false && t > 4) {
        this._fa += Math.min(raw, .3); this._fn++;
        if (this._fn >= 50) { const avg = this._fa / this._fn; this._fa = this._fn = 0; if (avg > .066 && this.qLevel < 3) { if (++this._slow >= 2) { this._slow = 0; this.lowerQuality(); } } else this._slow = 0; }
      }
    }
    this.tileMat.advance(dt); this.stoneMat.advance(dt);
    this.waterU.uTime.value += dt;
    if (this.night!==this.nightTarget) {
      this.night += (this.nightTarget-this.night)*Math.min(1,dt*3.2);
      if(Math.abs(this.nightTarget-this.night)<.001) this.night=this.nightTarget;
      this.applyNight();
    }
    if (this.ledRgb && this.night > .02) {
      const c = new THREE.Color().setHSL((t * .08) % 1, .9, .6);
      this.waterU.uGlow.value.copy(c); this.ledLights.forEach(l => l.color.copy(c)); (this.leds || []).forEach(d => d.mesh.material.emissive.copy(c));
    }
    this.cutawayGarden?.(this.camera.position,this.showPart);
    if(this.hallRoof) {
      const {x,y,z}=this.camera.position;
      // Çatı makasları ve kameranın gerisinde kalması gereken cam doğramalar
      // dışarıdan yapılan kesit bakışında kadrajın önüne gelmesin.
      const [left,back]=this.wallBounds;
      this.hallRoof.visible=y<this.hallHeight-1.65;
      this.showPart(this.hallWindows[0],z>back);
      this.showPart(this.hallWindows[1],x>left);
      this.hallApron[0].visible=z<=back;
      this.hallApron[1].visible=x<=left;
      this.hallApron[2].visible=z<=back && x<=left;
    }
    if (this.reflRT && this.water) {
      // Yansımayı eski kamerayla tekrar kullanma. Durgun sahnede su dalgaları
      // yalnızca shader'da hareket eder, ikinci bir sahne çizimi gerekmez.
      const cam=this.camera;
      cam.updateMatrixWorld();
      const weight=this.qLevel<2 ? 1-THREE.MathUtils.smoothstep(cam.position.y,10,16) : 0;
      this.waterPhys.userData.refl.uReflOn.value=weight;
      if (weight && (this.renderer.shadowMap.needsUpdate || this.reflectedNight!==this.night ||
          this.reflectedWater!==this.waterY || !this.reflView.equals(cam.matrixWorld) ||
          !this.reflProjection.equals(cam.projectionMatrix))) {
        this.renderReflection();
        this.reflView.copy(cam.matrixWorld);
        this.reflProjection.copy(cam.projectionMatrix);
        this.reflectedNight=this.renderer.shadowMap.needsUpdate ? null : this.night;
        this.reflectedWater=this.waterY;
      }
    }
    if (this.composer) {
      try { this.composer.render(dt); } catch (e) { this.composer = null; this.renderer.render(this.scene, this.camera); }
    } else this.renderer.render(this.scene, this.camera);
    if (this.labelRenderer) this.labelRenderer.render(this.scene, this.camera);
  }

  /* su yüzeyi için düzlemsel yansıma: sahneyi su düzlemine göre aynalanmış kameradan çiz */
  renderReflection() {
    const cam = this.camera, v = this.reflCam, r = this.renderer, wy = this.waterY;
    const f = cam.getWorldDirection(this._v1 || (this._v1 = new THREE.Vector3())); f.y = -f.y;
    v.position.set(cam.position.x, 2 * wy - cam.position.y, cam.position.z);
    const up = (this._v2 || (this._v2 = new THREE.Vector3())).set(0, 1, 0).applyQuaternion(cam.quaternion); up.y = -up.y; v.up.copy(up);
    v.lookAt(v.position.x + f.x, v.position.y + f.y, v.position.z + f.z);
    v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrixInverse.copy(cam.projectionMatrixInverse); v.updateMatrixWorld(); v.matrixWorldInverse.copy(v.matrixWorld).invert();
    this.waterPhys.userData.refl.uReflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const bg = this.scene.background, rt0 = r.getRenderTarget(), a0 = r.getClearAlpha();
    // Gölge güncellemesini yalnız yansıma katmanıyla tüketme.
    const dirty=r.shadowMap.needsUpdate;
    r.shadowMap.needsUpdate=false;
    this.scene.background = null; r.setRenderTarget(this.reflRT); r.setClearAlpha(0); r.clear(); r.render(this.scene, v);
    r.shadowMap.needsUpdate=dirty;
    r.setRenderTarget(rt0); r.setClearAlpha(a0); this.scene.background = bg;
  }

  lowerQuality() {
    const q = ++this.qLevel, r = this.renderer;
    if (q === 1) { r.setPixelRatio(Math.min(window.devicePixelRatio, 1.25)); this.composer = null; }
    if (q === 2) { r.setPixelRatio(1); this.sun.shadow.mapSize.set(1024, 1024); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    if (q === 3) r.transmissionResolutionScale = .4;
    this.renderer.shadowMap.needsUpdate = true;
    this.resize();
  }

  /* Pool sınırları: kamera çerçevelemesi için yarıçap */
  radius() { const b = this.bounds; return Math.max(b.max.x - b.min.x, b.max.y - b.min.y) / 2; }
}
