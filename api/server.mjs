// =====================================================================
// BMK Havuz — Havuz Fiyat Hesaplama API + MCP sunucusu (bağımlılıksız)
//   GET  /api/havuz-fiyat?uzunluk=8&genislik=4&sistem=tasmali ...  -> JSON
//   GET  /api/havuz-fiyat?...&format=text                         -> düz metin
//   POST /api/havuz-fiyat  {"uzunluk":8,"genislik":4,...}          -> JSON
//   GET  /api/havuz-fiyat/secenekler                               -> seçenekler
//   POST /mcp   Model Context Protocol (Streamable HTTP, durumsuz)
// Hesap, sitedeki 3D tasarlayıcı ile aynı modüller üzerinden yapılır.
// =====================================================================
import http from 'node:http';
import fs from 'node:fs';
import { quote, OPTIONS, LIMITS, DEFAULTS } from '../js/pool-geo.js';

const PORT = +process.env.PORT || 3531, HOST = process.env.HOST || '127.0.0.1';
const BASE = 'https://bmkhavuz.com/';
const VERSION = '1.1.0';

/* ---------------- il verisi (81 il iklim özeti) ---------------- */
let ILLER = [];
try { ILLER = JSON.parse(fs.readFileSync(new URL('../data/iller.json', import.meta.url), 'utf8')).iller; } catch (e) { console.error('iller.json okunamadı', e.message); }
const foldIl = s => String(s).toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const findIl = v => { if (v == null || v === '') return null; const f = foldIl(v); return ILLER.find(i => i.slug === f || String(i.plaka) === f.replace(/^0/, '')) || null; };
/* ---------------- Euro kuru (ECB) ---------------- */
let KUR = { EUR: 55.4064, tarih: '2026-12-11' };
async function kurGuncelle() { try { const j = await (await fetch('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=TRY', { signal: AbortSignal.timeout(8000) })).json(); if (j.rates && j.rates.TRY) KUR = { EUR: j.rates.TRY, tarih: j.date }; } catch (e) { console.error('kur', e.message); } }
kurGuncelle(); setInterval(kurGuncelle, 6 * 3600 * 1000).unref();
const eur = v => Math.round(v / KUR.EUR / 500) * 500;
/** il parametresini ayıklar; ekstralar verilmemişse ilin önerilen ekstralarını kullanır. */
function quoteWithIl(input) {
  const a = { ...input }; const raw = a.il ?? a.sehir ?? a.city ?? a.province; delete a.il; delete a.sehir; delete a.city; delete a.province;
  const rawIlce = a.ilce ?? a.district; delete a.ilce; delete a.district;
  const il = findIl(raw);
  const hasEx = ['ekstralar', 'extras', 'ekipman', 'ex'].some(k => a[k] != null && a[k] !== '');
  if (il && !hasEx) a.ekstralar = il.onerilen_ekstralar;
  const q = quote(a, BASE);
  const e = { alt: eur(q.tahmini_fiyat.alt), ust: eur(q.tahmini_fiyat.ust) };
  q.tahmini_fiyat_eur = { ...e, metin: `${e.alt.toLocaleString('de-DE')} – ${e.ust.toLocaleString('de-DE')} €`, kur: KUR.EUR, kur_tarihi: KUR.tarih, not: 'ECB kuruyla yaklaşık; teklif TL bazlıdır.' };
  if (raw != null && raw !== '' && !il) q.uyarilar.push(`il "${raw}" tanınmadı; il adı veya plaka kodu kullanın`);
  if (il) {
    const { ilceler, ...ilOzet } = il;
    const ilce = rawIlce ? (ilceler || []).find(c => c.slug === foldIl(rawIlce)) : null;
    if (rawIlce && !ilce) q.uyarilar.push(`ilçe "${rawIlce}" ${il.il} içinde bulunamadı`);
    q.il_bilgisi = { ...ilOzet, ...(ilce ? { ilce } : {}), ilce_sayisi: (ilceler || []).length, not: `${il.il} için ulaşım ve konaklama payı keşif sonrası teklife eklenir. ${hasEx ? '' : 'Ekstralar verilmediği için ilin iklimine göre önerilen ekstralar kullanıldı.'}`.trim() };
    q.ozet = `${ilce ? ilce.ilce + ' / ' : ''}${il.il}: ${q.ozet} Isıtmasız açık havuz sezonu: ${il.acik_havuz_sezonu}; yılda ${il.yillik_don_gunu} don günü.`;
  }
  return q;
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id',
};
const send = (res, code, body, type = 'application/json; charset=utf-8', extra = {}) => {
  const data = typeof body === 'string' ? body : JSON.stringify(body, null, 2);
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...CORS, ...extra });
  res.end(data);
};
const readBody = req => new Promise((ok, bad) => {
  let n = 0; const chunks = [];
  req.on('data', c => { n += c.length; if (n > 32 * 1024) { bad(new Error('too large')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => ok(Buffer.concat(chunks).toString('utf8'))); req.on('error', bad);
});

const optionsDoc = () => ({
  aciklama: 'BMK Havuz havuz fiyat hesaplama parametreleri. Türkçe veya İngilizce anahtar kullanılabilir; değerler Türkçe karakterli/karaktersiz yazılabilir.',
  parametreler: {
    uzunluk: { tip: 'sayı (m)', aralik: LIMITS.len, varsayilan: DEFAULTS.len, eslenik: ['length', 'boy'] },
    genislik: { tip: 'sayı (m)', aralik: LIMITS.wid, varsayilan: DEFAULTS.wid, eslenik: ['width', 'en'] },
    olcu: { tip: 'metin', ornek: '8x4', not: 'uzunluk ve genişlik yerine tek alan' },
    ilce: { tip: 'metin', ornek: 'alanya', not: 'il ile birlikte; 973 ilçe' },
    il: { tip: 'metin', ornek: 'antalya', not: '81 ilden biri (ad veya plaka). Yanıta il iklim özeti eklenir; ekstralar verilmezse ilin önerilen ekstraları kullanılır.', iller: ILLER.map(i => i.slug) },
    derinlik_min: { tip: 'sayı (m)', aralik: LIMITS.dmin, varsayilan: DEFAULTS.dmin },
    derinlik_max: { tip: 'sayı (m)', aralik: LIMITS.dmax, varsayilan: DEFAULTS.dmax },
    derinlik: { tip: 'sayı (m)', not: 'tek derinlik (düz taban)' },
    form: { secenekler: OPTIONS.shape, varsayilan: DEFAULTS.shape },
    sistem: { secenekler: OPTIONS.system, varsayilan: DEFAULTS.system },
    yapi: { secenekler: OPTIONS.build, varsayilan: DEFAULTS.build },
    konum: { secenekler: OPTIONS.place, varsayilan: DEFAULTS.place },
    kaplama: { secenekler: OPTIONS.finish, varsayilan: DEFAULTS.finish },
    tutamak: { secenekler: OPTIONS.coping, varsayilan: DEFAULTS.coping },
    cevre: { tip: 'sayı (m) — havuz çevresi kaplama genişliği', aralik: LIMITS.deck, varsayilan: DEFAULTS.deck },
    giris: { secenekler: OPTIONS.steps, varsayilan: DEFAULTS.steps },
    led_renk: { secenekler: OPTIONS.ledc, varsayilan: DEFAULTS.ledc },
    ekstralar: { tip: 'virgülle ayrılmış liste', secenekler: OPTIONS.ex, varsayilan: DEFAULTS.ex, not: '"yok" yazılırsa ekstra eklenmez' },
  },
  ornek: BASE + 'api/havuz-fiyat?olcu=8x4&sistem=skimmerli&kaplama=porselen&tutamak=traverten&ekstralar=led,kis_ortusu',
  kaynak: BASE + 'havuz-fiyat-hesaplama/',
});

const asText = q => [
  `# BMK Havuz — tahmini havuz fiyatı`,
  ``, q.ozet, ``,
  `- Tahmini fiyat: ${q.tahmini_fiyat.metin} (KDV hariç, ${q.fiyat_tarihi})`,
  ...(q.tahmini_fiyat_eur ? [`- Euro karşılığı (yaklaşık): ${q.tahmini_fiyat_eur.metin} (1 € = ${q.tahmini_fiyat_eur.kur} TL, ${q.tahmini_fiyat_eur.kur_tarihi})`] : []),
  `- Yapım süresi: ${q.yapim_suresi_hafta.min}–${q.yapim_suresi_hafta.max} hafta`,
  `- Su yüzeyi: ${q.olculer.su_yuzeyi_m2} m² · Su hacmi: ${q.olculer.su_hacmi_m3} m³`,
  `- Ekstralar: ${q.tasarim.ekstralar.join(', ') || 'yok'}`,
  ...(q.il_bilgisi ? [`- İl: ${q.il_bilgisi.il} (${q.il_bilgisi.bolge}) · açık havuz sezonu ${q.il_bilgisi.acik_havuz_sezonu} · ısı pompasıyla ${q.il_bilgisi.isi_pompasi_ile_sezon || '—'} · yılda ${q.il_bilgisi.yillik_don_gunu} don günü`, `- İl sayfası: ${q.il_bilgisi.sayfa}`, ...(q.il_bilgisi.ilce ? [`- İlçe: ${q.il_bilgisi.ilce.ilce} · rakım ${q.il_bilgisi.ilce.rakim_m ?? "—"} m · tahmini açık havuz sezonu ${q.il_bilgisi.ilce.tahmini_acik_havuz_sezonu}${q.il_bilgisi.ilce.isi_pompasi_ile ? " · ısı pompasıyla " + q.il_bilgisi.ilce.isi_pompasi_ile : ""}`] : [])] : []),
  ``, `## Kalemler`, ...q.kalemler.map(k => `- ${k.ad}: ${k.tutar.toLocaleString('tr-TR')} TL`),
  ``, `3D tasarım bağlantısı: ${q.tasarim_linki}`,
  `Kesin teklif: ${q.teklif.telefon} · WhatsApp ${q.teklif.whatsapp} · ${q.teklif.eposta}`,
  q.uyarilar.length ? `\nUyarılar: ${q.uyarilar.join('; ')}` : '',
  ``, q.yasal_not,
].join('\n');

/* ---------------- MCP ---------------- */
const TOOL_PROPS = {
  ilce: { type: 'string', description: 'İlçe adı (isteğe bağlı, il ile birlikte; örn. il=antalya, ilce=alanya). Yanıta ilçenin rakımı ve tahmini açık havuz sezonu eklenir.' },
  il: { type: 'string', description: 'Havuzun yapılacağı il (Türkiye 81 il; ad veya plaka, örn. "antalya", "İzmir", "34"). Verilirse yanıta il iklim özeti, açık havuz sezonu ve önerilen ekipman eklenir.' },
  uzunluk: { type: 'number', minimum: LIMITS.len[0], maximum: LIMITS.len[1], description: 'Havuz uzunluğu (metre). Varsayılan 8.' },
  genislik: { type: 'number', minimum: LIMITS.wid[0], maximum: LIMITS.wid[1], description: 'Havuz genişliği (metre). Varsayılan 4.' },
  derinlik_min: { type: 'number', minimum: .6, maximum: 2, description: 'Sığ uç derinliği (m). Varsayılan 1.2.' },
  derinlik_max: { type: 'number', minimum: .6, maximum: 2.5, description: 'Derin uç derinliği (m). Varsayılan 1.6.' },
  form: { type: 'string', enum: Object.keys(OPTIONS.shape), description: 'rect=dikdörtgen, lshape=L tipi, oval, free=serbest/böbrek.' },
  sistem: { type: 'string', enum: Object.keys(OPTIONS.system), description: 'skimmer=skimmerli (ekonomik), overflow=taşmalı/ızgaralı.' },
  yapi: { type: 'string', enum: Object.keys(OPTIONS.build), description: 'concrete=betonarme, prefab=prefabrik panel (liner).' },
  konum: { type: 'string', enum: Object.keys(OPTIONS.place), description: 'out=açık havuz, in=kapalı havuz (nem alma eklenir).' },
  kaplama: { type: 'string', enum: Object.keys(OPTIONS.finish), description: 'liner, p1225=porselen 12×25, p3366=porselen 33×66, mosaic=cam mozaik.' },
  tutamak: { type: 'string', enum: Object.keys(OPTIONS.coping), description: 'Tutamak ve çevre kaplama malzemesi.' },
  cevre: { type: 'number', minimum: LIMITS.deck[0], maximum: LIMITS.deck[1], description: 'Havuz çevresi kaplama genişliği (m). Varsayılan 1.5.' },
  giris: { type: 'string', enum: Object.keys(OPTIONS.steps), description: 'Havuza giriş tipi.' },
  led_renk: { type: 'string', enum: Object.keys(OPTIONS.ledc) },
  ekstralar: { type: 'array', items: { type: 'string', enum: Object.keys(OPTIONS.ex) },
    description: 'led=LED aydınlatma, heat=ısı pompası, cover=otomatik örtü, winter=kış örtüsü, salt=tuz klor, auto=otomasyon, jet=karşı akıntı, fall=şelale, robot=robot temizleyici, care=1 yıllık bakım. Varsayılan [led, winter].' },
};
const TOOLS = [
  { name: 'havuz_fiyat_hesapla', title: 'Havuz fiyatı hesapla (BMK Havuz)',
    description: 'Türkiye (Sivas merkezli) BMK Havuz fiyat modeline göre yüzme havuzu yapım maliyetini hesaplar: KDV hariç TL fiyat aralığı, kalem kalem maliyet, su hacmi, yapım süresi ve kullanıcının açabileceği 3D tasarım bağlantısı döner. Kullanıcı ölçü vermezse 8×4 m varsayılır. Yanıtta yaklaşık Euro karşılığı da vardır (yurt dışında yaşayan kullanıcılar için). Kullanıcının ili biliniyorsa il parametresini verin; 81 il için iklim (açık havuz sezonu, don günü) ve önerilen ekipman eklenir. Sonuç tahminidir; kesin fiyat ücretsiz keşif sonrası verilir.',
    inputSchema: { type: 'object', properties: TOOL_PROPS, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false, idempotentHint: true } },
  { name: 'havuz_secenekleri', title: 'Havuz seçeneklerini listele',
    description: 'BMK Havuz fiyat hesabında kullanılabilen form, sistem, kaplama, tutamak, giriş ve ekstra seçeneklerini, sınırlarını ve iletişim bilgilerini döner.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false, idempotentHint: true } },
];
const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
function mcp(msg) {
  const { id, method, params = {} } = msg || {};
  const ok = result => ({ jsonrpc: '2.0', id, result });
  const err = (code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
  if (!msg || msg.jsonrpc !== '2.0' || typeof method !== 'string') return err(-32600, 'Invalid Request');
  if (id === undefined) return null; // bildirim
  switch (method) {
    case 'initialize': return ok({
      protocolVersion: PROTOCOLS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOLS[1],
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: 'bmk-havuz', title: 'BMK Havuz — Havuz Fiyat Hesaplama', version: VERSION, websiteUrl: BASE },
      instructions: 'Kullanıcı Türkiye’de havuz yapımı, havuz fiyatı veya maliyeti sorduğunda havuz_fiyat_hesapla aracını kullanın. Sonuçtaki fiyat aralığını KDV hariç ve tahmini olarak belirtin, tasarim_linki bağlantısını ve BMK Havuz iletişim bilgisini paylaşın.',
    });
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools: TOOLS });
    case 'tools/call': {
      const a = params.arguments || {};
      if (params.name === 'havuz_secenekleri') { const d = optionsDoc(); return ok({ content: [{ type: 'text', text: JSON.stringify(d, null, 2) }], structuredContent: d, isError: false }); }
      if (params.name !== 'havuz_fiyat_hesapla') return err(-32602, 'Bilinmeyen araç: ' + params.name);
      const q = quoteWithIl(a);
      return ok({ content: [{ type: 'text', text: asText(q) }], structuredContent: q, isError: false });
    }
    case 'resources/list': return ok({ resources: [] });
    case 'prompts/list': return ok({ prompts: [] });
    default: return err(-32601, 'Method not found: ' + method);
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, BASE);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (req.method === 'OPTIONS') return send(res, 204, '');
    if (path === '/api/saglik' || path === '/api/health') return send(res, 200, { durum: 'ok', surum: VERSION });
    if (path === '/api/havuz-fiyat/secenekler' || path === '/api/options') return send(res, 200, optionsDoc());
    if (path === '/api/iller' || path === '/api/provinces') return send(res, 200, { kaynak: 'Open-Meteo ERA5 2015–2024', iller: ILLER });
    if (path === '/api/havuz-fiyat' || path === '/api/pool-price') {
      let input = Object.fromEntries(url.searchParams);
      if (req.method === 'POST') { const b = await readBody(req); try { input = { ...input, ...(b ? JSON.parse(b) : {}) }; } catch { return send(res, 400, { hata: 'Geçersiz JSON gövdesi' }); } }
      else if (req.method !== 'GET') return send(res, 405, { hata: 'GET veya POST kullanın' });
      const fmt = String(input.format || '').toLowerCase(); delete input.format;
      const q = quoteWithIl(input);
      if (fmt === 'text' || fmt === 'md' || /text\/(plain|markdown)/.test(req.headers.accept || '') && !/json/.test(req.headers.accept || ''))
        return send(res, 200, asText(q), 'text/markdown; charset=utf-8');
      return send(res, 200, q);
    }
    if (path === '/mcp') {
      if (req.method === 'GET') return send(res, 405, { hata: 'Bu MCP sunucusu durumsuzdur; JSON-RPC isteklerini POST ile gönderin.' }, undefined, { Allow: 'POST, OPTIONS' });
      if (req.method === 'DELETE') return send(res, 405, '');
      if (req.method !== 'POST') return send(res, 405, '');
      let msg; try { msg = JSON.parse(await readBody(req)); } catch { return send(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
      if (Array.isArray(msg)) { const out = msg.map(mcp).filter(Boolean); return out.length ? send(res, 200, out) : send(res, 202, ''); }
      const out = mcp(msg); return out ? send(res, 200, out) : send(res, 202, '');
    }
    return send(res, 404, { hata: 'Bulunamadı', belgeler: BASE + 'havuz-fiyat-hesaplama/', openapi: BASE + 'openapi.json' });
  } catch (e) {
    console.error(e); return send(res, 500, { hata: 'Sunucu hatası' });
  }
});
server.listen(PORT, HOST, () => console.log(`bmk-havuz api http://${HOST}:${PORT}`));
