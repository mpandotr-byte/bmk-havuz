// =====================================================================
// BMK Havuz — havuz geometrisi + fiyat hesabı (Three.js gerektirmez)
// Tarayıcıda (/havuz-fiyat-hesaplama/) ve sunucuda (/api/, /mcp) aynı
// sonucu üretmek için pool-engine.js içindeki outline/offsetPoly mantığının
// birebir düz JavaScript karşılığıdır. Fiyatlar: pricing.js
// =====================================================================
import { priceOf, weeks, EXTRA_LABELS, PRICES } from './pricing.js?v=3';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = v => Math.hypot(v[0], v[1]);
const norm = v => { const l = len(v) || 1; return [v[0] / l, v[1] / l]; };
const dist = (a, b) => len(sub(a, b));

export function area(p) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); }
function signedArea(p) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
export function perimeter(p) { let s = 0; for (let i = 0; i < p.length; i++) s += dist(p[i], p[(i + 1) % p.length]); return s; }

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
      z *= 1 + 0.16 * Math.cos(t);
      z -= W * 0.26 * Math.exp(-Math.pow(t - Math.PI / 2, 2) / 0.32);
      x *= 1 - 0.04 * Math.sin(2 * t);
      P.push([x, z]);
    }
  } else {
    P.push([-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]);
  }
  if (signedArea(P) < 0) P.reverse();
  return P.filter((v, i) => dist(v, P[(i + 1) % P.length]) > 1e-4);
}

export function offsetPoly(pts, d) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
    const e1 = norm(sub(b, a)), e2 = norm(sub(c, b));
    const n1 = [e1[1], -e1[0]], n2 = [e2[1], -e2[0]];
    let m = [n1[0] + n2[0], n1[1] + n2[1]]; if (m[0] * m[0] + m[1] * m[1] < 1e-8) m = n1.slice();
    m = norm(m); const s = Math.min(d / Math.max(m[0] * n1[0] + m[1] * n1[1], 0.25), d * 3);
    out.push([b[0] + m[0] * s, b[1] + m[1] * s]);
  }
  return out;
}

export function geoOf(c) {
  const out = outline(c.shape, c.len, c.wid);
  const gut = c.system === 'overflow' ? .24 : 0;
  const A = area(out), P = perimeter(out), avgD = (c.dmin + c.dmax) / 2;
  const r2 = offsetPoly(out, gut + .33), r3 = offsetPoly(out, gut + .33 + c.deck);
  return { A, P, V: A * avgD, S: A + P * avgD, Pc: perimeter(offsetPoly(out, gut + .17)), Ad: area(r3) - area(r2), Aexc: area(offsetPoly(out, .5)) };
}
export function ledCountOf(c) { return c.ex.has('led') ? Math.max(2, Math.ceil(perimeter(outline(c.shape, c.len, c.wid)) / 6)) : 0; }

/* ---------- seçenekler (API / yapay zekâ ajanları için) ---------- */
export const OPTIONS = {
  shape: { rect: 'Dikdörtgen', lshape: 'L tipi', oval: 'Oval', free: 'Serbest form (böbrek)' },
  system: { skimmer: 'Skimmerli', overflow: 'Taşmalı (ızgaralı)' },
  build: { concrete: 'Betonarme', prefab: 'Prefabrik panel (liner)' },
  place: { out: 'Açık havuz', in: 'Kapalı havuz (nem alma dahil)' },
  finish: { liner: 'Liner (PVC membran)', p1225: 'Porselen 12×25', p3366: 'Porselen 33×66', mosaic: 'Cam mozaik' },
  coping: { travertine: 'Traverten', marble: 'Mermer', granite: 'Granit', porcelain: 'Porselen tutamak', deck: 'Kompozit deck' },
  steps: { ladder: 'Paslanmaz merdiven', wide: 'Geniş basamak', corner: 'Köşe basamak' },
  ledc: { white: 'Sıcak beyaz', blue: 'Mavi', cyan: 'Turkuaz', green: 'Yeşil', magenta: 'Mor', rgb: 'RGB (renk değiştiren)' },
  ex: EXTRA_LABELS,
};
export const LIMITS = { len: [3, 25], wid: [2, 12.5], dmin: [0.6, 2], dmax: [0.6, 2.5], deck: [0.5, 4] };
export const DEFAULTS = { shape: 'rect', len: 8, wid: 4, dmin: 1.2, dmax: 1.6, system: 'skimmer', build: 'concrete', place: 'out', finish: 'p1225', color: 'blue', coping: 'travertine', deck: 1.5, steps: 'ladder', ledc: 'white', ex: ['led', 'winter'] };

// Türkçe / İngilizce parametre ve değer eşanlamlıları
const KEY = { uzunluk: 'len', length: 'len', boy: 'len', genislik: 'wid', width: 'wid', en: 'wid',
  derinlik_min: 'dmin', sig: 'dmin', min_depth: 'dmin', derinlik_max: 'dmax', derin: 'dmax', max_depth: 'dmax', derinlik: 'depth', depth: 'depth',
  form: 'shape', sekil: 'shape', sistem: 'system', yapi: 'build', konum: 'place', yer: 'place', mekan: 'place', location: 'place', kaplama: 'finish', ic_kaplama: 'finish',
  tutamak: 'coping', cevre_kaplama: 'coping', cevre: 'deck', cevre_genislik: 'deck', deck_width: 'deck', giris: 'steps', merdiven: 'steps',
  led_renk: 'ledc', led_color: 'ledc', ekstralar: 'ex', extras: 'ex', ekipman: 'ex' };
const VAL = {
  shape: { dikdortgen: 'rect', rectangle: 'rect', l: 'lshape', l_tipi: 'lshape', oval: 'oval', serbest: 'free', bobrek: 'free', freeform: 'free' },
  system: { skimmerli: 'skimmer', tasmali: 'overflow', infinity: 'overflow', izgarali: 'overflow' },
  build: { betonarme: 'concrete', prefabrik: 'prefab' },
  place: { acik: 'out', outdoor: 'out', kapali: 'in', indoor: 'in' },
  finish: { porselen: 'p1225', porselen_12x25: 'p1225', porselen_33x66: 'p3366', mozaik: 'mosaic', cam_mozaik: 'mosaic' },
  coping: { traverten: 'travertine', mermer: 'marble', granit: 'granite', porselen: 'porcelain' },
  steps: { merdiven: 'ladder', genis: 'wide', kose: 'corner' },
  ex: { isi_pompasi: 'heat', isitma: 'heat', heat_pump: 'heat', ortu: 'cover', otomatik_ortu: 'cover', kis_ortusu: 'winter', tuz: 'salt', tuz_klor: 'salt',
    otomasyon: 'auto', karsi_akinti: 'jet', selale: 'fall', su_perdesi: 'fall', robot_temizleyici: 'robot', bakim: 'care' },
};
const fold = s => String(s).trim().toLowerCase().replace(/[ıİ]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[×x*]/g, 'x').replace(/[\s-]+/g, '_');

/** Serbest parametreleri (TR/EN) doğrulanmış tasarım nesnesine çevirir. Bilinmeyen değerler varsayılana döner ve uyarı üretir. */
export function normalize(input = {}) {
  const raw = {}, warn = [];
  for (const [k0, v] of Object.entries(input)) { if (v == null || v === '') continue; const k = KEY[fold(k0)] || k0; raw[k] = v; }
  if (raw.olcu || raw.size) { const m = String(raw.olcu || raw.size).replace(',', '.').match(/([\d.]+)\s*[x×*]\s*([\d.]+)/i); if (m) { raw.len ??= m[1]; raw.wid ??= m[2]; } }
  const c = { ...DEFAULTS };
  const num = (k) => { if (raw[k] == null) return; const v = parseFloat(String(raw[k]).replace(',', '.')); if (!isFinite(v)) { warn.push(`${k} sayı değil, varsayılan kullanıldı`); return; }
    const [lo, hi] = LIMITS[k]; const cl = Math.min(hi, Math.max(lo, v)); if (cl !== v) warn.push(`${k} ${lo}–${hi} aralığına sınırlandı`); c[k] = cl; };
  ['len', 'wid', 'dmin', 'dmax', 'deck'].forEach(num);
  if (raw.depth != null && raw.dmin == null && raw.dmax == null) { const v = parseFloat(String(raw.depth).replace(',', '.')); if (isFinite(v)) { c.dmin = Math.min(2, Math.max(.6, v)); c.dmax = Math.min(2.5, Math.max(.6, v)); } }
  if (c.wid > c.len) { const t = c.len; c.len = Math.min(25, c.wid); c.wid = Math.min(12.5, t); }
  if (c.dmax < c.dmin) c.dmax = c.dmin;
  for (const k of ['shape', 'system', 'build', 'place', 'finish', 'coping', 'steps', 'ledc']) {
    if (raw[k] == null) continue; const f = fold(raw[k]); const v = OPTIONS[k][raw[k]] ? raw[k] : (VAL[k] && VAL[k][f]) || (OPTIONS[k][f] ? f : null);
    if (v) c[k] = v; else warn.push(`${k}="${raw[k]}" tanınmadı, "${c[k]}" kullanıldı`);
  }
  if (raw.ex != null) {
    const list = (Array.isArray(raw.ex) ? raw.ex : String(raw.ex).split(/[,;|]/)).map(s => s && String(s).trim()).filter(Boolean);
    c.ex = [];
    for (const e of list) { const f = fold(e); const v = OPTIONS.ex[e] ? e : VAL.ex[f] || (OPTIONS.ex[f] ? f : null); if (v) { if (!c.ex.includes(v)) c.ex.push(v); } else if (!['yok', 'none', '-'].includes(f)) warn.push(`ekstra "${e}" tanınmadı`); }
  }
  if (c.build === 'prefab') { if (c.finish !== 'liner') { c.finish = 'liner'; warn.push('prefabrik havuz liner kaplama ile yapılır; kaplama liner yapıldı'); } }
  return { cfg: c, warnings: warn };
}

const fmtTL = v => Math.round(v).toLocaleString('tr-TR') + ' TL';
const r2 = v => Math.round(v * 100) / 100;

/** Tam hesap: fiyat aralığı, kalemler, ölçüler, süre ve 3D tasarlayıcı bağlantısı. */
export function quote(input = {}, base = 'https://bmkhavuz.com/') {
  const { cfg, warnings } = normalize(input);
  const c = { ...cfg, ex: new Set(cfg.ex) };
  const geo = geoOf(c), pr = priceOf(c, geo, ledCountOf(c)), wk = weeks(c, geo);
  const json = JSON.stringify({ ...cfg, ex: cfg.ex });
  const b64 = (typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(json))) : Buffer.from(json, 'utf8').toString('base64')).replace(/=+$/, '');
  const opt = (k) => OPTIONS[k][cfg[k]];
  const ozet = `${opt('shape')} ${String(cfg.len).replace('.', ',')}×${String(cfg.wid).replace('.', ',')} m ${opt('build').toLowerCase()} ${opt('system').toLowerCase()} ${opt('place').toLowerCase()}, ${opt('finish')} kaplama, ${opt('coping').toLowerCase()} çevre: tahmini ${fmtTL(pr.low)} – ${fmtTL(pr.high)} (KDV hariç), yapım süresi ${wk[0]}–${wk[1]} hafta.`;
  return {
    firma: 'BMK Havuz', para_birimi: 'TRY', kdv: 'hariç', fiyat_tarihi: '2026-12',
    tahmini_fiyat: { alt: pr.low, ust: pr.high, metin: `${fmtTL(pr.low)} – ${fmtTL(pr.high)}` },
    ozet,
    yapim_suresi_hafta: { min: wk[0], max: wk[1] },
    olculer: { su_yuzeyi_m2: r2(geo.A), su_hacmi_m3: r2(geo.V), ic_yuzey_m2: r2(geo.S), cevre_m: r2(geo.P), cevre_kaplama_m2: r2(geo.Ad) },
    kalemler: pr.items.map(([ad, tutar]) => ({ ad, tutar })),
    tasarim: { ...cfg, aciklama: Object.fromEntries(['shape', 'system', 'build', 'place', 'finish', 'coping', 'steps'].map(k => [k, opt(k)])), ekstralar: cfg.ex.map(k => EXTRA_LABELS[k]) },
    tasarim_linki: base + '#cfg=' + b64,
    teklif: { telefon: '+90 346 226 26 56', whatsapp: 'https://wa.me/905076855835', eposta: 'info@bmkhavuz.com', not: 'Kesin fiyat ücretsiz keşif sonrası yazılı teklifle verilir.' },
    uyarilar: warnings,
    yasal_not: 'Tahmini, bilgilendirme amaçlıdır; teklif niteliği taşımaz. Zemin, kazı koşulları, ulaşım, ekipman markası ve çevre düzenlemesine göre değişir.',
  };
}
export { PRICES };
