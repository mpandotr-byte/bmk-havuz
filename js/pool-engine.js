// =====================================================================
// BMK Havuz — ortak 3D havuz motoru (Three.js)
// Hem "kaydırmalı inşa sahnesi" hem de "havuz tasarlayıcı" bunu kullanır.
// Fayans dokuları kodla üretilir; gökyüzü (HDRI) ve taş/çim/ahşap/beton PBR
// dokuları assets/ph klasöründedir (Poly Haven, CC0 lisans).
// =====================================================================
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { makeWater, Grass, foliageMats, broadleaf, cypress as cypressTree, hedge as hedgeRow, loadProps, prop } from './pool-scenery.js?v=4';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const PH = new URL('../assets/ph/', import.meta.url).href;
const texLoader = new THREE.TextureLoader();
/* Poly Haven dokusu yükle. srgb: renk dokusu mu; rx,ry: tekrar */
function phTex(file, srgb = false, rx = 1, ry = rx) {
  const t = texLoader.load(PH + file);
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
/*  Kaplama ve renk kataloğu                                          */
/* ------------------------------------------------------------------ */
export const FINISHES = {
  liner:  { name: 'Liner', colors: [
    { id: 'sky',   name: 'Açık mavi', c: ['#6EC6E8'] },
    { id: 'adr',   name: 'Adriyatik', c: ['#2E8FC4'] },
    { id: 'white', name: 'Beyaz',     c: ['#E9F0F2'] },
    { id: 'carib', name: 'Karayip',   c: ['#49BFAE'] },
    { id: 'sand',  name: 'Kum beji',  c: ['#D9C9A8'] },
    { id: 'grey',  name: 'Gri',       c: ['#9AA7AE'] },
    { id: 'anth',  name: 'Antrasit',  c: ['#56616A'] },
    { id: 'mos',   name: 'Mozaik desen', c: ['#3C9BD0', '#58B4E0', '#2A7FB8', '#7CC7EA'], pat: 'mosaic' } ] },
  p1225:  { name: 'Porselen 12×25', colors: [
    { id: 'white', name: 'Beyaz',     c: ['#F2F5F6'] },
    { id: 'blue',  name: 'Açık mavi', c: ['#A9DDF0'] },
    { id: 'mix',   name: 'Mavi karışım', c: ['#A9DDF0', '#7CC7E6', '#CDEBF5'] },
    { id: 'turq',  name: 'Turkuaz',   c: ['#4FC1D6'] },
    { id: 'cobalt', name: 'Kobalt',   c: ['#2F6FB5'] },
    { id: 'green', name: 'Su yeşili', c: ['#7FD1BD'] },
    { id: 'grey',  name: 'Açık gri',  c: ['#C9D1D4'] } ] },
  p3366:  { name: 'Porselen 33×66', colors: [
    { id: 'white', name: 'Beyaz',     c: ['#EEF0EF'] },
    { id: 'beige', name: 'Bej',       c: ['#DCCFB8'] },
    { id: 'grey',  name: 'Gri',       c: ['#B5BCBF'] },
    { id: 'bali',  name: 'Bali yeşili', c: ['#6F8F7E', '#7D9C8A', '#5F7F70'], g: '#9FB0A6' },
    { id: 'bstone', name: 'Mavi taş', c: ['#5E7F97', '#6C8DA5', '#527389'], g: '#9DB0BD' },
    { id: 'anth',  name: 'Antrasit',  c: ['#4A5257'], g: '#8D9498' },
    { id: 'black', name: 'Siyah',     c: ['#2B2F33'], g: '#6A7074' } ] },
  mosaic: { name: 'Cam mozaik', colors: [
    { id: 'turq',  name: 'Turkuaz karışım',  c: ['#1BA3B9', '#36C2D3', '#0E8AA6', '#5FD3E0'] },
    { id: 'aqua',  name: 'Aqua – beyaz',     c: ['#BFE9F2', '#8FD8EA', '#F2FAFB', '#5FC6E0'] },
    { id: 'navy',  name: 'Lacivert karışım', c: ['#1F4E8C', '#2D6BB0', '#153A6B', '#3D7CC4'] },
    { id: 'cobalt', name: 'Kobalt',          c: ['#1C3FA0', '#2A55C0', '#14308A', '#3D6BD8'] },
    { id: 'green', name: 'Yeşil karışım',    c: ['#2FA58B', '#3CC2A4', '#1E8470', '#62D1B8'] },
    { id: 'pearl', name: 'Sedef',            c: ['#E8EEF0', '#D6E2E6', '#F5F7F8', '#C9D9DE'] },
    { id: 'gold',  name: 'Altın dokunuş',    c: ['#1BA3B9', '#36C2D3', '#0E8AA6', '#1BA3B9', '#36C2D3', '#D9B36A'] },
    { id: 'black', name: 'Siyah inci',       c: ['#2B3238', '#3B444B', '#1F252A', '#4C5860'], g: '#7B848A' } ] },
};
export const COPINGS = {
  travertine: 'Traverten', marble: 'Mermer', granite: 'Granit', porcelain: 'Porselen tutamak', deck: 'Kompozit deck',
};
/* Çevre kaplama tonları: ilk ton dokunun doğal hâli (t yok), diğerleri aynı dokunun renklendirilmiş hâli */
export const COPING_TONES = {
  travertine: [ { id: 'classic', name: 'Klasik', c: '#D9C7A7' }, { id: 'ivory', name: 'Fildişi', c: '#E9E1CF', t: '#E9E1CF', k: .8 },
                { id: 'noce', name: 'Noce', c: '#A98866', t: '#A98866', k: 1 }, { id: 'silver', name: 'Silver', c: '#B9B7B0', t: '#B9B7B0', k: .9 } ],
  marble:     [ { id: 'white', name: 'Beyaz', c: '#ECEAE5', t: '#ECEAE5', k: .9, r: .55 }, { id: 'crema', name: 'Krema', c: '#E6D9C0', t: '#E6D9C0', k: .85, r: .55 },
                { id: 'grey', name: 'Gri', c: '#B4B7B9', t: '#B4B7B9', k: 1, r: .55 }, { id: 'black', name: 'Siyah', c: '#3A3C3F', t: '#3A3C3F', k: 1.3, r: .45 } ],
  granite:    [ { id: 'grey', name: 'Gri', c: '#8E9195' }, { id: 'light', name: 'Açık gri', c: '#B9BCBE', t: '#B9BCBE', k: .9 },
                { id: 'basalt', name: 'Bazalt', c: '#3C4045', t: '#3C4045', k: 1.1 }, { id: 'rose', name: 'Pembe granit', c: '#B59A93', t: '#B59A93', k: 1 } ],
  porcelain:  [ { id: 'white', name: 'Beyaz', c: '#E9EEF1', t: '#D9DEE1', k: .5, r: .7 }, { id: 'sand', name: 'Kum', c: '#D2C5AC', t: '#CDBFA6', k: .5, r: .7 },
                { id: 'grey', name: 'Gri', c: '#A3A9AD', t: '#9EA4A8', k: .5, r: .7 }, { id: 'anth', name: 'Antrasit', c: '#555B60', t: '#50565B', k: .6, r: .7 } ],
  deck:       [ { id: 'teak', name: 'Tik', c: '#9A6B45' }, { id: 'walnut', name: 'Ceviz', c: '#6B4730', t: '#6B4730', k: 1.1 },
                { id: 'grey', name: 'Gri', c: '#8F8D89', t: '#8F8D89', k: 1 }, { id: 'anth', name: 'Antrasit', c: '#4C4B4B', t: '#4C4B4B', k: 1.1 } ],
};
export const LED_COLORS = { white: '#FFE7B8', blue: '#39B8FF', cyan: '#3FE0D0', green: '#4BE28A', magenta: '#E45BD8', rgb: '#B86BFF' };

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
  const S = kind === 'liner' && !opt.pat ? 512 : 1024, c = canvas(S), x = c.getContext('2d');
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
    noise(x, S, S, 9000, .08, false);                       // derzde hafif kum dokusu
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
    if (kind === 'p3366') noise(x, S, S, 14000, .05, false);
  }
  const t = texFrom(c); t.anisotropy = 16; const bump = texFrom(bc); bump.colorSpace = THREE.NoColorSpace;
  const out = { map: t, bump, patch };
  tileCache.set(key, out); return out;
}

/* Taş / deck dokuları (çevre kaplama) */
const stoneCache = new Map();
export function stoneTexture(kind, toneId) {
  const tones = COPING_TONES[kind] || COPING_TONES.travertine, tone = tones.find(t => t.id === toneId) || tones[0];
  const key = kind + ':' + tone.id;
  if (stoneCache.has(key)) return stoneCache.get(key);
  const src = kind === 'deck' ? ['wood_floor_deck', 1.6, 1] : kind === 'granite' ? ['granite_tile', 1.8, .9] : ['marble_01', 2, 1];
  const map = tone.t ? phTint(src[0] + '_diff.jpg', tone.t, tone.k || 1) : phTex(src[0] + '_diff.jpg', true);
  const out = { map, normalMap: phTex(src[0] + '_nor_gl.jpg'), roughnessMap: phTex(src[0] + '_rough.jpg'), patch: src[1], rough: tone.r || src[2] };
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
function skyTexture(top, mid, bot) {
  const c = canvas(4, 256), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, top); g.addColorStop(.55, mid); g.addColorStop(1, bot);
  x.fillStyle = g; x.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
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
function wallGeo(pts, topFn, botFn, uvPatch = 1, uvPatchY = uvPatch) {
  const pos = [], uv = [], idx = []; let acc = 0; const n = pts.length;
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n]; if (i > 0) acc += p.distanceTo(pts[(i - 1) % n]);
    const yt = topFn(p.x, p.y), yb = botFn(p.x, p.y);
    pos.push(p.x, yt, p.y, p.x, yb, p.y);
    uv.push(acc / uvPatch, yt / uvPatchY, acc / uvPatch, yb / uvPatchY);
    if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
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

/* ------------------------------------------------------------------ */
/*  PoolWorld: sahne + havuz + çevre                                   */
/* ------------------------------------------------------------------ */
export class PoolWorld {
  constructor(container, opts = {}) {
    this.opts = Object.assign({ house: true, shadows: true, labels: null, umbrella: true, rich: false }, opts);
    this.el = container;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = this.opts.shadows; r.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(r.domElement);

    const s = this.scene = new THREE.Scene();
    this.skyDay = skyTexture('#5FA8D8', '#A9D5EE', '#E8F1F2');
    this.skyNight = skyTexture('#02060E', '#0B1A30', '#1C2E46');
    s.background = this.skyDay;
    s.fog = new THREE.Fog('#DDEBF0', 40, 110);
    // gerçek gökyüzü (HDRI): hem arka plan hem ortam ışığı/yansıma
    this.envDay = this.envNight = null;
    const hdr = new RGBELoader();
    const useEnv = (key) => (t) => { t.mapping = THREE.EquirectangularReflectionMapping; this[key] = t; this.applyNight(true); };
    hdr.load(PH + 'sky_day.hdr', useEnv('envDay'));
    hdr.load(PH + 'sky_night.hdr', useEnv('envNight'));

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
    this.camera.position.set(14, 9, 14);

    this.hemi = new THREE.HemisphereLight('#E6F4FF', '#6B7B5A', 1.1); s.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight('#FFF1DC', 3.2);
    sun.position.set(18, 26, 10); sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03;
    const sc = sun.shadow.camera; sc.left = sc.bottom = -26; sc.right = sc.top = 26; sc.near = 1; sc.far = 80;
    s.add(sun); s.add(sun.target);

    // zemin malzemeleri (tekrar kullanılır)
    const deckT = stoneTexture('deck');
    this.mats = {
      grass: new THREE.MeshStandardMaterial({ map: phTint('leafy_grass_diff.jpg', '#5F8442', 1.5, 1 / 3), normalMap: phTex('leafy_grass_nor_gl.jpg', false, 1 / 3), roughnessMap: phTex('leafy_grass_rough.jpg', false, 1 / 3), roughness: 1, envMapIntensity: .5 }),
      dirt: new THREE.MeshStandardMaterial({ map: phTex('brown_mud_02_diff.jpg', true, 1 / 3), normalMap: phTex('brown_mud_02_nor_gl.jpg', false, 1 / 3), roughnessMap: phTex('brown_mud_02_rough.jpg', false, 1 / 3), roughness: 1, envMapIntensity: .5 }),
      indoor: new THREE.MeshStandardMaterial({ map: groundTexture('indoor'), roughness: .35 }),
      concrete: new THREE.MeshStandardMaterial({ map: phTex('concrete_floor_01_diff.jpg', true, .5), normalMap: phTex('concrete_floor_01_nor_gl.jpg', false, .5), roughnessMap: phTex('concrete_floor_01_rough.jpg', false, .5), roughness: 1, side: THREE.DoubleSide }),
      chrome: new THREE.MeshStandardMaterial({ color: '#E8EEF2', metalness: 1, roughness: .12 }),
      white: new THREE.MeshStandardMaterial({ color: '#F1EEE8', roughness: .92, normalMap: phTex('concrete_floor_01_nor_gl.jpg', false, 3, 1.5), normalScale: new THREE.Vector2(.35, .35) }),
      dark: new THREE.MeshStandardMaterial({ color: '#262E38', roughness: .55, metalness: .3 }),
      wood: new THREE.MeshStandardMaterial({ map: deckT.map, normalMap: deckT.normalMap, roughnessMap: deckT.roughnessMap, roughness: 1 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#9FC6D8', roughness: .03, metalness: .2, transparent: true, opacity: .32, envMapIntensity: 1.6 }),
      glassLit: (() => { const t = texLoader.load(new URL('../assets/models/interior.jpg', import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.MirroredRepeatWrapping; t.anisotropy = 8;
        return new THREE.MeshPhysicalMaterial({ map: t, color: '#5A5F66', roughness: 1, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 0, envMapIntensity: 3 }); })(),
      grating: new THREE.MeshStandardMaterial({ color: '#E9EEF0', roughness: .5 }),
      leaf: new THREE.MeshStandardMaterial({ map: phTint('leafy_grass_diff.jpg', '#46752F', 1.5, 2, 2), normalMap: phTex('leafy_grass_nor_gl.jpg', false, 2, 2), normalScale: new THREE.Vector2(1.2, 1.2), roughness: .95, envMapIntensity: .6 }),
      hedge: new THREE.MeshStandardMaterial({ map: phTint('leafy_grass_diff.jpg', '#3B6A2B', 1.5, 10, 1), normalMap: phTex('leafy_grass_nor_gl.jpg', false, 10, 1), normalScale: new THREE.Vector2(2.5, 2.5), roughness: .95, envMapIntensity: .5 }),
      trunk: new THREE.MeshStandardMaterial({ color: '#4A3A2A', roughness: 1 }),
      cypress: new THREE.MeshStandardMaterial({ map: phTint('leafy_grass_diff.jpg', '#2F5A2A', 1.6, 3, 6), normalMap: phTex('leafy_grass_nor_gl.jpg', false, 3, 6), normalScale: new THREE.Vector2(2.2, 2.2), roughness: .95, envMapIntensity: .45 }),
      inner: new THREE.MeshStandardMaterial({ color: '#1B2026', roughness: .9, emissive: '#FFC27A', emissiveIntensity: 0 }),
    };

    // pencereler: aşağı bakan yansımalar zemini değil gökyüzünü göstersin (karşıdaki bahçenin parlaklığını taklit eder)
    this.mats.glassLit.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );', 'reflectVec = inverseTransformDirection( reflectVec, viewMatrix ); reflectVec.y = abs( reflectVec.y ) * .7 + .06; reflectVec = normalize( reflectVec );')); };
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
    // zengin sahne: kırılmalı su, 3D çim, yapraklı ağaçlar, hazır modeller
    this.lite = window.innerWidth < 900; this.qLevel = 0; this._fa = 0; this._fn = 0; this._slow = 0; this._shT = 0;
    if (this.opts.rich) {
      const refresh = () => { this.renderer.shadowMap.needsUpdate = true; };
      r.shadowMap.autoUpdate = false; r.transmissionResolutionScale = this.lite ? .5 : .65;
      if (this.lite) sun.shadow.mapSize.set(2048, 2048);
      this.waterPhys = makeWater(this.waterU.uTime);
      if (!this.lite) {
        this.reflRT = new THREE.WebGLRenderTarget(768, 432, { type: THREE.HalfFloatType });
        this.reflCam = new THREE.PerspectiveCamera(); this.reflCam.layers.set(1);
        this.waterPhys.userData.refl.uRefl.value = this.reflRT.texture;
        [sun, this.hemi, ...this.ledLights].forEach(l => l.layers.enable(1));
      }
      this.causticMat.transparent = false; // kırılma tamponuna girsin diye opak geçişte çizilir
      this.grass = new Grass(this.waterU.uTime, this.lite ? 60000 : 200000); s.add(this.grass.mesh);
      foliageMats(refresh);
      loadProps(() => { if (this.cfg) this.build(this.cfg); }, this.lite);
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

  clear() {
    this.group.traverse(o => { if (o.geometry && !o.geometry._shared) o.geometry.dispose(); if (o.material && o.material._own) o.material.dispose(); });
    this.group.clear();
    if (this.labels) this.labels.forEach(l => l.removeFromParent());
    this.labels = [];
  }

  /* cfg: { shape,len,wid,dmin,dmax,place,build,system,steps,finish,color,coping,deck,ex:Set,ledc } */
  build(cfg) {
    this.clear(); this.cfg = cfg; this.decor = []; this.house = this.hall = this.hallRoof = null;
    const G = this.group, M = this.mats;
    const L = cfg.len, W = cfg.wid, dmin = Math.min(cfg.dmin, cfg.dmax), dmax = Math.max(cfg.dmin, cfg.dmax);
    const overflow = cfg.system === 'overflow', indoor = cfg.place === 'in';
    const depth = (x) => -(dmin + (dmax - dmin) * THREE.MathUtils.clamp((x + L / 2) / L, 0, 1));
    const out = this.outline = outline(cfg.shape, L, W);
    const gut = overflow ? 0.24 : 0, cop = 0.33, deckW = cfg.deck;
    const ring1 = offsetPoly(out, gut), ring2 = offsetPoly(out, gut + cop), ring3 = offsetPoly(out, gut + cop + deckW);
    this.bounds = new THREE.Box2().setFromPoints(ring3);

    // --- fayans malzemesi
    const fin = FINISHES[cfg.finish] || FINISHES.p1225;
    const colObj = fin.colors.find(c => c.id === cfg.color) || fin.colors[0], col = colObj.c;
    const tt = tileTexture(cfg.finish, col, colObj);
    const tileMat = new THREE.MeshStandardMaterial({ map: tt.map, bumpMap: tt.bump, bumpScale: cfg.finish === 'liner' ? 0 : 1.6, roughness: cfg.finish === 'mosaic' ? .16 : (cfg.finish === 'liner' ? .5 : .28), side: THREE.DoubleSide, transparent: false, opacity: 1 }); tileMat._own = true;
    this.tileMat = tileMat;
    const st = stoneTexture(cfg.coping, cfg.copingc);
    const stoneMat = new THREE.MeshStandardMaterial({ map: st.map, normalMap: st.normalMap, roughnessMap: st.roughnessMap, roughness: st.rough, side: THREE.DoubleSide }); stoneMat._own = true;
    this.stoneMat = stoneMat;

    // --- havuz kabuğu (taban + duvar)
    const floor = new THREE.Mesh(flatGeo(out, [], (x) => depth(x), tt.patch), tileMat); floor.receiveShadow = true;
    const wall = new THREE.Mesh(wallGeo(out, () => 0, (x) => depth(x), tt.patch), tileMat); wall.receiveShadow = true;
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
    const water = new THREE.Mesh(flatGeo(offsetPoly(out, -0.005), [], () => 0), this.waterPhys || this.waterMat);
    water.position.y = waterY; water.renderOrder = 5; G.add(water); this.water = water;
    const u = this.waterU; u.uL.value = L; u.uDmin.value = dmin; u.uDmax.value = dmax;
    const tint = new THREE.Color(col[0]);
    u.uShallow.value.copy(new THREE.Color('#14AEE0').lerp(tint, .15));
    u.uDeep.value.copy(new THREE.Color('#04588F').lerp(tint.clone().multiplyScalar(.6), .25));
    if (this.waterPhys) { this.waterPhys.attenuationColor.copy(new THREE.Color('#5CCBE8').lerp(tint, .22)); this.waterPhys.thickness = .28; this.waterPhys.attenuationDistance = .5 / (.75 + (dmin + dmax) * .22); }

    // --- taşma ızgarası
    if (overflow) {
      const gr = new THREE.Mesh(flatGeo(ring1, [out], () => -0.03, .05), M.grating);
      const gtex = (() => { const c = canvas(64, 8), x = c.getContext('2d'); x.fillStyle = '#F2F5F7'; x.fillRect(0, 0, 64, 8); x.fillStyle = '#6B7C88'; for (let i = 0; i < 64; i += 8) x.fillRect(i, 0, 3, 8); return texFrom(c); })();
      gr.material = new THREE.MeshStandardMaterial({ map: gtex, roughness: .5 }); gr.material._own = true;
      gr.receiveShadow = true; G.add(gr);
      const gw = new THREE.Mesh(wallGeo(ring1, () => 0, () => -0.03), stoneMat); G.add(gw);
      this.decor.push(gr, gw);
    }
    // --- tutamak + deck
    const coping = new THREE.Mesh(flatGeo(ring2, [ring1], () => 0.04, st.patch), stoneMat);
    const copEdge = new THREE.Mesh(wallGeo(ring1, () => 0.04, () => overflow ? -0.03 : -0.06, st.patch), stoneMat);
    const copOuter = new THREE.Mesh(wallGeo(ring2, () => 0.04, () => 0.0, st.patch), stoneMat);
    const deck = new THREE.Mesh(flatGeo(ring3, [ring2], () => 0.0, st.patch), stoneMat);
    [coping, deck, copEdge].forEach(m => { m.receiveShadow = true; });
    coping.castShadow = true;
    this.surround = [coping, copEdge, copOuter, deck];
    G.add(coping, copEdge, copOuter, deck);

    // --- zemin (çim ya da iç mekan) — deck dış sınırında delik
    const sq = 60;
    const outer = [new THREE.Vector2(-sq, -sq), new THREE.Vector2(sq, -sq), new THREE.Vector2(sq, sq), new THREE.Vector2(-sq, sq)];
    const ground = new THREE.Mesh(flatGeo(outer, [ring3], () => -0.01, 1), M.grass);
    ground.receiveShadow = true; G.add(ground); this.ground = ground;
    // toprak çukuru (inşaat aşaması) — zemin altı
    const pit = new THREE.Mesh(flatGeo(ring3, [out], () => -0.005, 1), M.dirt); pit.visible = false; G.add(pit); this.pit = pit;

    // --- basamak / merdiven
    this.buildSteps(cfg, out, depth, tileMat);
    // --- LED
    this.buildLeds(cfg, out, depth);
    // --- ekstralar
    const n0 = G.children.length;
    this.buildExtras(cfg, out, ring2, ring3, waterY, depth);
    this.decor.push(...G.children.slice(n0));
    // --- çevre: ev, şezlong, iç mekan
    if (this.opts.house && !indoor) this.buildHouse(ring3);
    if (indoor) this.buildHall(ring3);
    this.buildLoungers(ring2, ring3, cfg);

    // --- ölçü etiketleri
    if (this.opts.labels) this.buildLabels(L, W, dmax, ring2);

    // 3D çim: çit içindeki bahçeyi doldur; havuz çevresi, ev ve teras boş kalır
    if (this.grass) {
      const b = this.bounds, hw = Math.max(12, (b.max.x - b.min.x) + 4), hz = b.min.y - 4.5, hx = hw / 2 + 7.5, z0 = hz - 9, z1 = b.max.y + 9;
      const poly = ring3, np = poly.length, bx0 = b.min.x - .04, bx1 = b.max.x + .04, bz0 = b.min.y - .04, bz1 = b.max.y + .04;
      const inDeck = (x, z) => { let c = false; for (let i = 0, j = np - 1; i < np; j = i++) { const a = poly[i], q = poly[j]; if ((a.y > z) !== (q.y > z) && x < (q.x - a.x) * (z - a.y) / (q.y - a.y) + a.x) c = !c; } return c; };
      const blocked = (x, z) => (Math.abs(x) < hw / 2 + .45 && z > hz - 7.3 && z < hz + 2.45) || (x > bx0 && x < bx1 && z > bz0 && z < bz1 && inDeck(x, z));
      const areaM2 = (hx * 2 - 1.4) * (z1 + 5 - z0), per = this.lite ? 60 : (this.qLevel >= 3 ? 50 : this.qLevel >= 2 ? 100 : 190);
      this.grass.mesh.visible = this.opts.house;
      if (indoor && this.hallRect) { const [a0, a1, c0, c1] = this.hallRect; this.grass.fill(a0 - 6, a1 + 5, c0 - 6, c1 + 5, (x, z) => x > a0 && x < a1 && z > c0 && z < c1, Math.round(((a1 - a0 + 11) * (c1 - c0 + 11) - (a1 - a0) * (c1 - c0)) * (this.lite ? 60 : 170)), 11); } else
      if (this.grass.mesh.visible) this.grass.fill(-hx + .7, hx - .7, z0 + .7, z1 + 5, blocked, Math.round(areaM2 * per), 11);
    }

    // gölge kamerasını havuza göre ayarla
    const span = Math.max(this.bounds.max.x - this.bounds.min.x, this.bounds.max.y - this.bounds.min.y) / 2 + 8;
    const scam = this.sun.shadow.camera; scam.left = scam.bottom = -span; scam.right = scam.top = span; scam.updateProjectionMatrix();
    this.sun.position.set(span * .6, span * .81, span * .42); // HDRI'deki güneşle aynı yön

    // su yansımasına girecek nesneler (su üstünde kalanlar)
    [this.house, this.hall, this.loungers].forEach(o => o && o.parent && o.traverse(c => c.layers.enable(1)));
    this.indoor = indoor;
    this.applyNight(true);
    this.renderer.shadowMap.needsUpdate = true;
    return this;
  }

  buildSteps(cfg, out, depth, tileMat) {
    const G = this.group, L = cfg.len, W = cfg.wid;
    if (cfg.steps === 'ladder') {
      // dış çizgide (+x, -z) bölgesine en yakın nokta
      const target = new THREE.Vector2(L * 0.28, -W);
      let best = 0, bd = 1e9; out.forEach((p, i) => { const d = p.distanceTo(target); if (d < bd) { bd = d; best = i; } });
      const n = out.length, a = out[best], b = out[(best + 1) % n];
      const t = b.clone().sub(a).normalize(), nin = new THREE.Vector2(-t.y, t.x); // içe doğru normal
      const mid = a.clone().add(b).multiplyScalar(.5); const base = out[best].distanceTo(out[(best + 1) % n]) > 1.2 ? mid : a;
      const g = new THREE.Group();
      const tubeMat = this.mats.chrome;
      [-0.28, 0.28].forEach(off => {
        const o = base.clone().add(t.clone().multiplyScalar(off));
        const P = (u, y) => new THREE.Vector3(o.x + nin.x * u, y, o.y + nin.y * u);
        const curve = new THREE.CatmullRomCurve3([P(-0.45, 0.04), P(-0.4, 0.75), P(-0.05, 0.95), P(0.18, 0.7), P(0.16, 0.1), P(0.12, -1.0)]);
        const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.024, 10), tubeMat); m.castShadow = true; g.add(m);
      });
      for (let k = 0; k < 3; k++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.12), tubeMat);
        const p = base.clone().add(nin.clone().multiplyScalar(0.12));
        step.position.set(p.x, -0.3 - k * 0.3, p.y); step.rotation.y = -Math.atan2(t.y, t.x); g.add(step);
      }
      G.add(g);
    } else {
      const minX = Math.min(...out.map(p => p.x));
      const wide = cfg.steps === 'wide';
      const sw = wide ? (cfg.shape === 'rect' || cfg.shape === 'lshape' ? W * (cfg.shape === 'lshape' ? 1 : 1) : W * 0.55) : 1.6;
      const z0 = cfg.shape === 'lshape' ? 0 : 0;
      const dTop = -depth(minX);
      const n = Math.max(2, Math.round(dTop / 0.3));
      const stepMat = tileMat;
      if (wide) {
        // Oval/serbest formda eğri duvara oturması için basamaklar biraz içeri uzatılır
        const inset = (cfg.shape === 'oval' || cfg.shape === 'free') ? Math.min(W * .28, L * .18) : 0;
        const width = cfg.shape === 'lshape' ? W : sw;
        const zc = cfg.shape === 'lshape' ? 0 : z0;
        for (let k = 1; k <= n; k++) {
          const hh = dTop * (n - k + 1) / (n + 1), len = k * 0.4 + inset;
          const box = new THREE.Mesh(new THREE.BoxGeometry(len, hh, width), stepMat);
          box.position.set(minX + len / 2, -dTop + hh / 2, zc); box.receiveShadow = true; G.add(box);
        }
      } else {
        // köşe basamak: çeyrek daire
        const cx = minX, cz = -W / 2;
        for (let k = 0; k < n; k++) {
          const r = 1.35 - k * 0.32, hh = (k + 1) * (dTop / (n + 0.4));
          if (r <= 0.2) break;
          const geo = new THREE.CylinderGeometry(r, r, hh, 24, 1, false, 0, Math.PI / 2);
          const m = new THREE.Mesh(geo, stepMat);
          if (cfg.shape === 'rect' || cfg.shape === 'lshape') { m.position.set(cx, -dTop + hh / 2, cz); }
          else { m.position.set(minX + Math.min(W * .25, 1.2), -dTop + hh / 2, -0.2); m.rotation.y = Math.PI / 4; }
          G.add(m);
        }
      }
    }
  }

  buildLeds(cfg, out, depth) {
    this.leds = [];
    const on = cfg.ex.has('led');
    const per = perimeter(out); const n = on ? Math.max(2, Math.ceil(per / 6)) : 0;
    this.ledCount = n;
    const color = new THREE.Color(LED_COLORS[cfg.ledc] || LED_COLORS.blue);
    this.waterU.uGlow.value.copy(on ? color : new THREE.Color('#0A3A5A'));
    const geo = new THREE.CircleGeometry(0.13, 20);
    for (let i = 0; i < n; i++) {
      const s = (i + .5) / n * per; let acc = 0, p, t;
      for (let k = 0; k < out.length; k++) { const a = out[k], b = out[(k + 1) % out.length], d = a.distanceTo(b); if (acc + d >= s) { const f = (s - acc) / d; p = a.clone().lerp(b, f); t = b.clone().sub(a).normalize(); break; } acc += d; }
      if (!p) continue;
      const nin = new THREE.Vector2(-t.y, t.x);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: color, emissiveIntensity: .3 }));
      m.material._own = true;
      const y = Math.max(depth(p.x) + 0.35, -0.55);
      m.position.set(p.x + nin.x * 0.01, y, p.y + nin.y * 0.01);
      m.lookAt(p.x + nin.x, y, p.y + nin.y);
      this.group.add(m); this.decor.push(m); this.leds.push({ mesh: m, pos: new THREE.Vector3(p.x + nin.x * 0.6, y, p.y + nin.y * 0.6) });
    }
    const pick = this.leds.filter((_, i) => this.leds.length <= 4 || i % Math.ceil(this.leds.length / 4) === 0).slice(0, 4);
    this.ledLights.forEach((l, i) => { const d = pick[i]; l.color.copy(color); l.userData.on = !!d; if (d) l.position.copy(d.pos); });
    this.ledRgb = cfg.ledc === 'rgb' && on;
  }

  buildExtras(cfg, out, ring2, ring3, waterY, depth) {
    const G = this.group, M = this.mats, b = new THREE.Box2().setFromPoints(ring2);
    this.fall = null;
    if (cfg.ex.has('heat')) { // ısı pompası
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, .85, .42), M.white); body.position.y = .43; body.castShadow = true;
      const fan = new THREE.Mesh(new THREE.CircleGeometry(.3, 28), M.dark); fan.position.set(-.15, .45, .215);
      g.add(body, fan); g.position.set(b.max.x + cfg.deck + 1.2, 0, b.min.y + .6); g.rotation.y = -Math.PI / 2; G.add(g);
    }
    if (cfg.ex.has('cover')) { // otomatik örtü makarası (bank tipi)
      const len = (b.max.y - b.min.y) * .92;
      const bench = new THREE.Mesh(new THREE.BoxGeometry(.6, .45, len), M.wood); bench.position.set(b.max.x + .35, .23, (b.max.y + b.min.y) / 2); bench.castShadow = true; G.add(bench);
    }
    if (cfg.ex.has('jet')) { // karşı akıntı
      const minX = Math.min(...out.map(p => p.x));
      const j = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .05, 24), M.chrome); j.rotation.z = Math.PI / 2; j.position.set(minX + .03, -0.42, 0); G.add(j);
    }
    if (cfg.ex.has('fall')) { // su perdesi: arkada alçak taş duvar + paslanmaz bıçak + su tabakası
      const zEdge = b.min.y - 0.05, cx = (b.max.x + b.min.x) / 2, len = Math.min(2.4, (b.max.x - b.min.x) * .4);
      const wallM = new THREE.Mesh(new THREE.BoxGeometry(len + .6, .8, .35), this.stoneMat); wallM.position.set(cx, .4, zEdge - .2); wallM.castShadow = true; G.add(wallM);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(len, .04, .22), M.chrome); blade.position.set(cx, .62, zEdge + .05); G.add(blade);
      const inner = out.reduce((m, p) => Math.min(m, p.y), 1e9);
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, .6, zEdge + .16), new THREE.Vector3(0, .45, inner + .1), new THREE.Vector3(0, waterY, inner + .35));
      const pts = curve.getPoints(16); const pos = [], uv = [], idx = [];
      pts.forEach((p, i) => { pos.push(cx - len / 2, p.y, p.z, cx + len / 2, p.y, p.z); uv.push(0, i / 16, 1, i / 16); if (i < 16) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.setIndex(idx);
      const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: this.waterU.uTime },
        vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'uniform float uTime; varying vec2 vU; void main(){ float s = .55+.45*sin(vU.x*90.+sin(vU.x*13.)*3.) * sin(vU.y*20.-uTime*9.); gl_FragColor=vec4(vec3(.88,.97,1.), .38+.25*s); }' });
      fm._own = true; const sheet = new THREE.Mesh(gg, fm); sheet.renderOrder = 6; G.add(sheet); this.fall = sheet;
    }
  }

  buildHouse(ring3) {
    const b = new THREE.Box2().setFromPoints(ring3), M = this.mats, g = new THREE.Group();
    const w = Math.max(12, (b.max.x - b.min.x) + 4), z = b.min.y - 4.5;
    const ground = new THREE.Mesh(new THREE.BoxGeometry(w, 3.2, 7), M.white); ground.position.set(0, 1.6, z - 3.5);
    // pencere: koyu doğrama + dikmeler + cam + arkada loş iç mekân
    const win = (wd, ht, px, py, pz, n) => {
      const wg = new THREE.Group(), fr = .07;
      const inner = new THREE.Mesh(new THREE.BoxGeometry(wd, ht, .04), M.inner); inner.position.z = -.14; wg.add(inner);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(wd - fr, ht - fr, .03), M.glassLit); wg.add(gl);
      { const uvA = gl.geometry.attributes.uv, k = Math.max(1, (wd / ht) / 2.33), o = px * .07; for (let i = 0; i < uvA.count; i++) uvA.setX(i, uvA.getX(i) * k + o); }
      const bar = (bw, bh, bx, by) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, .1), M.dark); m.position.set(bx, by, .02); m.castShadow = true; wg.add(m); };
      bar(wd + fr, fr, 0, ht / 2); bar(wd + fr, fr, 0, -ht / 2);
      for (let i = 0; i <= n; i++) bar(fr, ht, -wd / 2 + wd * i / n, 0);
      wg.position.set(px, py, pz); g.add(wg); return wg;
    };
    const glass1 = win(w * .62, 2.55, -w * .12, 1.42, z + .03, Math.max(3, Math.round(w * .62 / 1.7)));
    const patio = new THREE.Mesh(new THREE.BoxGeometry(w + .6, .08, 2.4), M.concrete); patio.position.set(0, .04, z + 1.2); patio.receiveShadow = true; g.add(patio);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w * .7, 2.9, 7.6), M.white); upper.position.set(w * .12, 4.65, z - 3.6);
    const wood = new THREE.Mesh(new THREE.BoxGeometry(w * .3, 2.9, .1), M.wood); wood.position.set(w * .3, 4.65, z + .25);
    const glass2 = win(w * .36, 2.05, -w * .02, 4.6, z + .24, 3);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w * .3, 1.0, .03), M.glass); rail.position.set(-w * .34, 3.8, z + .2); g.add(rail);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w * .78, .22, 8.6), M.dark); roof.position.set(w * .12, 6.2, z - 3.6);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w + .6, .2, 8.2), M.dark); slab.position.set(0, 3.2, z - 3.3);
    [ground, upper, roof, slab, wood].forEach(m => { m.castShadow = true; m.receiveShadow = true; });
    g.add(ground, upper, wood, roof, slab);
    const lite = this.lite || this.qLevel >= 2, put = (o, x, y, zz, ry = 0, sc = 1) => { if (!o) return null; o.position.set(x, y, zz); o.rotation.y = ry; o.scale.setScalar(sc); g.add(o); return o; };
    const hxT = w / 2 + 6.0, zBack = z - 7.6, zFront = b.max.y + 7, zMid = (zBack + zFront) / 2;
    // serviler (arka köşeler ve ev yanları)
    [[-hxT, zBack + 1, 6.2, .62], [-hxT, zBack + 4.2, 5.4, .55], [hxT, zBack + 1.4, 5.8, .6], [hxT, zBack + 5, 6.4, .66], [-w / 2 - 1.6, z - 1.2, 4.6, .5], [w / 2 + 1.6, z - 1.6, 5, .52]]
      .forEach(([x, zz, h, rad], i) => put(cypressTree(h, rad, i + 1, lite), x, 0, zz, i * 1.3));
    // geniş yapraklı ağaçlar (bahçe kenarları)
    [[-hxT + .5, zMid, 5.6, 2.1], [hxT - .5, zFront - 3, 5.0, 1.9], [-hxT + .3, zFront - .5, 4.4, 1.6], [hxT - .4, zMid - 2.5, 4.8, 1.7]]
      .forEach(([x, zz, h, R], i) => put(broadleaf(h, R, i + 1, lite), x, 0, zz, i * 2.1));
    // bahçe sınırı: canlı çit
    const hx = w / 2 + 7.5, z0 = z - 9, z1 = b.max.y + 9;
    put(hedgeRow(1.1, z1 - z0, 2.3, lite), -hx, 0, (z0 + z1) / 2); put(hedgeRow(1.1, z1 - z0, 2.3, lite), hx, 0, (z0 + z1) / 2); put(hedgeRow(hx * 2, 1.1, 2.3, lite), 0, 0, z0);
    // hazır modeller: teras masası, saksılar, çit dibi bitkileri (yüklendiyse)
    const tb = put(prop('table'), w * .3, .08, z + 1.25, .5);
    if (tb) { const sc = prop('succ'); if (sc) { sc.position.set(-.08, .735, .08); sc.scale.setScalar(1.25); tb.add(sc); } }
    put(prop('pot'), -w * .43 - .55, .08, z + .6, .8, 1.55); put(prop('pot'), w * .19 + .55, .08, z + .6, 2.3, 1.45);
    const sr = (i) => { const v = Math.sin(i * 127.1 + 3.3) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0, n = lite ? 8 : 24; i < n; i++) {
      const side = i % 2 ? 1 : -1, t = (Math.floor(i / 2) + sr(i) * .7) / (n / 2);
      put(prop('shrub', ['_a', '_b', '_c', '_d'][i % 4]), side * (hx - .95 - sr(i + 9) * .35), 0, z0 + 2 + t * (z1 - z0 - 3), sr(i + 5) * 6.28, 2.2 + sr(i + 2) * 1.3);
    }
    this.house = g; this.group.add(g);
  }

  /* kapalı havuz salonu: içe bakan duvarlar (dışarıdan bakınca yakın duvarlar görünmez, içerisi görünür) */
  buildHall(ring3) {
    const b = new THREE.Box2().setFromPoints(ring3), M = this.mats, g = new THREE.Group(), roof = new THREE.Group();
    const m = 2.4, x0 = b.min.x - m, x1 = b.max.x + m, z0 = b.min.y - m, z1 = b.max.y + m, H = 5.4, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sx = x1 - x0, sz = z1 - z0;
    const own = (mat) => { mat._own = true; return mat; };
    const wallM = own(new THREE.MeshStandardMaterial({ color: '#F4F2EC', roughness: .92 }));
    const tileM = own(new THREE.MeshStandardMaterial({ map: M.indoor.map, color: '#9FC4D6', roughness: .3 }));
    const steel = own(new THREE.MeshStandardMaterial({ color: '#EEF1F3', metalness: .35, roughness: .45 }));
    const frame = own(new THREE.MeshStandardMaterial({ color: '#2A323C', metalness: .4, roughness: .5 }));
    const pane = own(new THREE.MeshPhysicalMaterial({ color: '#CFE6F2', roughness: .03, metalness: 0, transparent: true, opacity: .16, side: THREE.DoubleSide, envMapIntensity: 2.4, depthWrite: false }));
    const led = this.hallLed = own(new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#FFF4DC', emissiveIntensity: 1.2 }));
    const plane = (w, h, mat, x, y, z, ry, rx = 0) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.receiveShadow = true; g.add(p); return p; };
    const box = (w, h, d, mat, x, y, z, parent = g) => { const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); p.position.set(x, y, z); parent.add(p); return p; };
    // zemin: havuz çevresinden duvarlara kadar kaymaz seramik
    const rect = [new THREE.Vector2(x0, z0), new THREE.Vector2(x1, z0), new THREE.Vector2(x1, z1), new THREE.Vector2(x0, z1)];
    const floor = new THREE.Mesh(flatGeo(rect, [ring3], () => -0.004, 1), M.indoor); floor.receiveShadow = true; this.group.add(floor);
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
    };
    glaze(sx, cx, z0, 0); glaze(sz, x0, cz, Math.PI / 2);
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
    const lite = this.lite || this.qLevel >= 2, add = (o, x, z, ry = 0) => { o.position.set(x, 0, z); o.rotation.y = ry; g.add(o); };
    add(hedgeRow(sx + 16, 1.1, 2.3, lite), cx - 3, z0 - 6.5); add(hedgeRow(1.1, sz + 16, 2.3, lite), x0 - 6.5, cz - 3);
    [[x0 - 3.6, z0 - 3.2, 5.6, 2], [cx, z0 - 4.2, 5, 1.8], [x1 + 1, z0 - 3.6, 4.6, 1.7], [x0 - 4.2, cz, 5.2, 1.9], [x0 - 3.6, z1 + 1, 4.8, 1.7]].forEach(([x, z, h, R], i) => add(broadleaf(h, R, i + 1, lite), x, z, i * 2));
    M.indoor.color.set('#D2D8DC');
    this.hallRect = [x0, x1, z0, z1];
    g.add(roof); this.hallRoof = roof; this.hall = g; this.group.add(g);
  }

  buildLoungers(ring2, ring3, cfg) {
    const b2 = new THREE.Box2().setFromPoints(ring2), M = this.mats;
    const z = b2.max.y + Math.max(1.0, Math.min(cfg.deck, 2.2) * .55) + .3;
    const cx = (b2.min.x + b2.max.x) / 2;
    const cushion = new THREE.MeshStandardMaterial({ color: '#F3EEE6', roughness: .9 }); cushion._own = true;
    const make = (x) => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.95, .06, .7), M.wood); base.position.y = .28;
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.32, .11, .64), cushion); pad.position.set(-.27, .365, 0);
      const back = new THREE.Mesh(new THREE.BoxGeometry(.66, .11, .64), cushion); back.position.set(.64, .53, 0); back.rotation.z = .55;
      const backW = new THREE.Mesh(new THREE.BoxGeometry(.68, .04, .7), M.wood); backW.position.set(.67, .47, 0); backW.rotation.z = .55;
      const parts = [base, pad, back, backW];
      [[-.88, -.3], [-.88, .3], [.3, -.3], [.3, .3], [.9, -.3], [.9, .3]].forEach(([lx, lz]) => { const leg = new THREE.Mesh(new THREE.BoxGeometry(.06, .26, .06), M.wood); leg.position.set(lx, .13, lz); parts.push(leg); });
      parts.forEach(m => { m.castShadow = true; m.receiveShadow = true; });
      g.add(...parts); g.position.set(x, 0, z); g.rotation.y = Math.PI / 2; return g;
    };
    this.loungers = new THREE.Group();
    if (true) { this.loungers.add(make(cx - 1.1), make(cx + .1)); }
    else { this.loungers.add(make(b2.min.x + .4), make(b2.min.x + 1.6)); }
    // şemsiye
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 2.2, 8), M.chrome); pole.position.y = 1.1;
    const umb = new THREE.Mesh(new THREE.ConeGeometry(1.0, .35, 16, 1, true), cushion); umb.position.y = 2.15; umb.castShadow = true;
    const ug = new THREE.Group(); ug.add(pole, umb); ug.position.set((false ? b2.min.x + 2.9 : cx + 1.5), 0, z + .2);
    if (this.opts.umbrella) this.loungers.add(ug);
    this.group.add(this.loungers);
  }

  buildLabels(L, W, dmax, ring2) {
    const CSS2DObject = this.opts.labels;
    const mk = (txt, x, y, z, cls = '') => { const d = document.createElement('div'); d.className = 'dim-lbl ' + cls; d.textContent = txt; const o = new CSS2DObject(d); o.position.set(x, y, z); this.group.add(o); this.labels.push(o); return o; };
    const b = new THREE.Box2().setFromPoints(ring2);
    const f = (v) => v.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' m';
    mk(f(L), 0, .25, b.max.y + .35);
    mk(f(W), b.max.x + .45, .25, 0);
    mk('↓ ' + dmax.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' m', L / 2 - .9, -dmax * .55, 0, 'dim-lbl--d');
  }

  setLabelsVisible(v) { (this.labels || []).forEach(l => l.visible = v); }

  setNight(v) { this.nightTarget = v ? 1 : 0; }
  applyNight(force) {
    const n = this.night;
    if (force !== true && Math.abs(n - this.nightTarget) < 1e-3 && !this.ledRgb) return;
    const env = n > .5 ? (this.envNight || this.envDay) : this.envDay;
    this.scene.background = env || (n > .5 ? this.skyNight : this.skyDay);
    this.scene.environment = env || null;
    this.scene.backgroundIntensity = env && n > .5 ? .8 : 1;
    // HDRI güneşi de içerir; gölgeler kaybolmasın diye ortam ışığını kıs, doğrudan güneşi öne çıkar
    this.scene.environmentIntensity = env ? THREE.MathUtils.lerp(.42, 1, n) : 1;
    this.waterU.uEnv.value = env; this.waterU.uHasEnv.value = env ? 1 : 0;
    this.scene.fog.color.set(new THREE.Color('#DCE8EE').lerp(new THREE.Color('#0A1626'), n));
    this.hemi.intensity = env ? THREE.MathUtils.lerp(.22, .05, n) : THREE.MathUtils.lerp(1.1, .12, n);
    this.sun.intensity = THREE.MathUtils.lerp(this.indoor ? 2.6 : 4.2, .12, n);
    if (this.indoor) { this.scene.environmentIntensity = THREE.MathUtils.lerp(.7, .5, n); this.hemi.intensity = THREE.MathUtils.lerp(.5, 1.5, n); }
    if (this.hallLed) this.hallLed.emissiveIntensity = THREE.MathUtils.lerp(1.2, 3.2, n);
    this.sun.color.set(new THREE.Color('#FFF1DC').lerp(new THREE.Color('#8FA8FF'), n));
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.0, 1.35, n);
    this.waterU.uNight.value = n * (this.ledCount ? 1 : .25);
    this.waterU.uSky.value.set(new THREE.Color('#CFE9F5').lerp(new THREE.Color('#0D1B2C'), n));
    this.causticU.uAmt.value = (this.ledCount ? 1 : 1 - n * .8) * (this.waterPhys ? .5 : 1);
    this.ledLights.forEach(l => l.intensity = l.userData.on ? n * 14 : 0);
    (this.leds || []).forEach(d => d.mesh.material.emissiveIntensity = .3 + n * 3.5);
    this.mats.glassLit.emissiveIntensity = n * .8; this.mats.glassLit.envMapIntensity = THREE.MathUtils.lerp(3, .7, n);
    this.mats.inner.emissiveIntensity = n * .5;
    if (this.waterPhys) { this.waterPhys.emissive.copy(this.waterU.uGlow.value); this.waterPhys.emissiveIntensity = n * (this.ledCount ? .22 : .02); this.waterPhys.envMapIntensity = THREE.MathUtils.lerp(1.5, 2.2, n); }
    if (this.opts.rich) this.renderer.shadowMap.needsUpdate = true;
  }

  tick() {
    const raw = this.clock.getDelta(), dt = Math.min(raw, .05), t = this.clock.elapsedTime;
    if (this.opts.rich) {
      if (t < 25 && t - this._shT > 1.2) { this._shT = t; this.renderer.shadowMap.needsUpdate = true; } // dokular yüklenirken gölgeyi tazele
      if (this.waterPhys && this.ledRgb && this.night > .02) this.waterPhys.emissive.copy(this.waterU.uGlow.value);
      // yavaş cihazlarda kaliteyi kademeli düşür
      if (this.opts.adaptive !== false && t > 4) {
        this._fa += Math.min(raw, .3); this._fn++;
        if (this._fn >= 50) { const avg = this._fa / this._fn; this._fa = this._fn = 0; if (avg > .066 && this.qLevel < 3) { if (++this._slow >= 2) { this._slow = 0; this.lowerQuality(); } } else this._slow = 0; }
      }
    }
    this.waterU.uTime.value = t;
    if (Math.abs(this.night - this.nightTarget) > 1e-3) { this.night += (this.nightTarget - this.night) * Math.min(1, dt * 3.2); this.applyNight(); }
    if (this.ledRgb && this.night > .02) {
      const c = new THREE.Color().setHSL((t * .08) % 1, .9, .6);
      this.waterU.uGlow.value.copy(c); this.ledLights.forEach(l => l.color.copy(c)); (this.leds || []).forEach(d => d.mesh.material.emissive.copy(c));
    }
    if (this.hallRoof) this.hallRoof.visible = this.camera.position.y < 5.1;
    if (this.reflRT && this.water) {
      const on = this.qLevel < 2 && this.camera.position.y < 14;
      this.waterPhys.userData.refl.uReflOn.value = on ? 1 : 0;
      if (on && (this._rf = !this._rf)) this.renderReflection();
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
    this.scene.background = null; r.setRenderTarget(this.reflRT); r.setClearAlpha(0); r.clear(); r.render(this.scene, v);
    r.setRenderTarget(rt0); r.setClearAlpha(a0); this.scene.background = bg;
  }

  lowerQuality() {
    const q = ++this.qLevel, r = this.renderer;
    if (q === 1) { r.setPixelRatio(Math.min(window.devicePixelRatio, 1.25)); this.composer = null; }
    if (q === 2) { r.setPixelRatio(1); this.sun.shadow.mapSize.set(2048, 2048); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    if (q === 3) r.transmissionResolutionScale = .4;
    this.resize(); if (q >= 2 && this.cfg) this.build(this.cfg);
  }

  /* Pool sınırları: kamera çerçevelemesi için yarıçap */
  radius() { const b = this.bounds; return Math.max(b.max.x - b.min.x, b.max.y - b.min.y) / 2; }
}
