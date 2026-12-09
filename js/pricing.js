// =====================================================================
// BMK Havuz — FİYAT MODELİ (2026, KDV hariç, TL)
// ---------------------------------------------------------------------
// Bu dosyadaki birim fiyatları BMK Havuz kendi maliyetlerine göre
// güncellemelidir. Başlangıç değerleri 2026 Türkiye piyasa
// verilerinden kalibre edildi (Avrasya Havuz, havuzfirmalari.com.tr,
// Sermed Havuz fiyat listesi, Çilek Havuz; Nisan–Ekim 2026).
// Referans: 8×4 m, skimmerli, porselen, traverten → ~0,9–1,1 milyon TL
// Enflasyon için 3 ayda bir gözden geçirin.
// =====================================================================
export const PRICES = {
  excavation_m3: 650,          // kazı + hafriyat, m³
  concrete_m2: 3300,           // betonarme gövde (demir, kalıp, beton) — iç yüzey m²
  insulation_m2: 1250,         // su yalıtımı — iç yüzey m²
  finish_m2: { liner: 1900, p1225: 2600, p3366: 3600, mosaic: 4200 }, // malzeme + işçilik
  coping_m: { travertine: 2600, marble: 3500, granite: 3100, porcelain: 2200, deck: 2600 }, // tutamak, metre
  deck_m2: { travertine: 1500, marble: 2300, granite: 1900, porcelain: 1300, deck: 3000 },  // çevre kaplama, m²
  filtration_base: 85000, filtration_m3: 1100,                // filtre, pompa, makine dairesi
  plumbing_base: 40000, plumbing_m: 1300,                     // borulama + elektrik
  overflow_grate_m: 4800, overflow_tank: 150000, overflow_m3: 900, overflow_struct: 0.12,
  prefab_base: 180000, prefab_m2: 7500,                       // panel kit + liner + montaj (Sermed 4×8 ≈ 420 bin)
  prefab_slab_m2: 1200,
  steps: { ladder: 22000, wide_m: 14000, corner: 35000 },
  led_each: 9500, led_panel: 12000, led_rgb_factor: 1.25,
  heat_base: 55000, heat_kw: 5500,                            // ısı pompası (kW ≈ hacim × 0,35)
  cover_base: 120000, cover_m2: 9500, cover_freeform: 1.35,   // otomatik lamelli örtü
  winter_m2: 750,
  salt_base: 45000, salt_m3: 500,
  automation: 75000, jet: 95000, fall: 60000, robot: 55000,
  care_base: 48000, care_m3: 400,
  indoor_dehum_base: 180000, indoor_dehum_m2: 4500,           // kapalı havuz nem alma
  project_pct: 0.05,                                          // proje, statik, şantiye
  range_low: 0.9, range_high: 1.12,
};

export const EXTRA_LABELS = {
  led: 'LED aydınlatma', heat: 'Isı pompası', cover: 'Otomatik örtü', winter: 'Kış örtüsü', salt: 'Tuz klor jeneratörü',
  auto: 'Akıllı otomasyon', jet: 'Karşı akıntı', fall: 'Su perdesi / şelale', robot: 'Robot temizleyici', care: '1 yıllık bakım',
};

/** geo: { A (su yüzeyi m²), P (çevre m), V (hacim m³), S (iç yüzey m²), Pc (tutamak çevresi m), Ad (deck alanı m²), Aexc (kazı tabanı m²) } */
export function priceOf(cfg, geo, ledCount) {
  const p = PRICES, items = [], ex = cfg.ex;
  const add = (label, v) => { if (v > 0) items.push([label, Math.round(v)]); return v; };
  const prefab = cfg.build === 'prefab', overflow = cfg.system === 'overflow';
  const avgD = (cfg.dmin + cfg.dmax) / 2;

  add('Kazı ve hafriyat', geo.Aexc * (avgD + 0.4) * p.excavation_m3 * (prefab ? .85 : 1));
  if (prefab) {
    add('Prefabrik panel havuz (liner + montaj)', p.prefab_base + geo.A * p.prefab_m2);
    add('Grobeton taban', geo.Aexc * p.prefab_slab_m2);
  } else {
    add('Betonarme gövde', geo.S * p.concrete_m2 * (overflow ? 1 + p.overflow_struct : 1));
    add('Su yalıtımı', geo.S * p.insulation_m2);
    add('İç kaplama · ' + ({ liner: 'Liner', p1225: 'Porselen 12×25', p3366: 'Porselen 33×66', mosaic: 'Cam mozaik' })[cfg.finish], geo.S * p.finish_m2[cfg.finish]);
  }
  add('Tutamak ve çevre kaplama', geo.Pc * p.coping_m[cfg.coping] + geo.Ad * p.deck_m2[cfg.coping]);
  add('Filtrasyon ve makine dairesi', (prefab ? .55 : 1) * (p.filtration_base + geo.V * p.filtration_m3));
  add('Tesisat ve elektrik', p.plumbing_base + geo.P * p.plumbing_m);
  if (overflow) add('Taşma ızgarası ve denge tankı', geo.P * p.overflow_grate_m + p.overflow_tank + geo.V * p.overflow_m3);
  add('Giriş: ' + ({ ladder: 'paslanmaz merdiven', wide: 'geniş basamak', corner: 'köşe basamak' })[cfg.steps],
    cfg.steps === 'ladder' ? p.steps.ladder : cfg.steps === 'wide' ? p.steps.wide_m * Math.min(cfg.wid, 6) : p.steps.corner);
  if (cfg.place === 'in') add('Nem alma sistemi (kapalı havuz)', p.indoor_dehum_base + geo.A * p.indoor_dehum_m2);

  const kw = Math.max(6, geo.V * 0.35);
  const ex$ = {
    led: (ledCount * p.led_each + p.led_panel) * (cfg.ledc === 'rgb' ? p.led_rgb_factor : 1) * (prefab ? .6 : 1),
    heat: p.heat_base + kw * p.heat_kw,
    cover: (p.cover_base + geo.A * p.cover_m2) * (cfg.shape === 'rect' ? 1 : p.cover_freeform),
    winter: (geo.A + geo.P * .3) * p.winter_m2,
    salt: p.salt_base + geo.V * p.salt_m3,
    auto: p.automation, jet: p.jet, fall: p.fall, robot: p.robot,
    care: p.care_base + geo.V * p.care_m3,
  };
  for (const k of Object.keys(ex$)) if (ex.has(k)) add(EXTRA_LABELS[k], ex$[k]);

  const sub = items.reduce((s, [, v]) => s + v, 0);
  add('Proje, statik ve şantiye yönetimi', sub * p.project_pct);
  const total = items.reduce((s, [, v]) => s + v, 0);
  const r5 = v => Math.round(v / 5000) * 5000;
  return { items, total, low: r5(total * p.range_low), high: r5(total * p.range_high), extras: ex$ };
}

export function weeks(cfg, geo) {
  let w = cfg.build === 'prefab' ? 2 + geo.A / 60 : 5 + geo.A / 45;
  if (cfg.system === 'overflow') w += 1;
  if (cfg.finish === 'mosaic') w += .5;
  if (cfg.place === 'in') w += 1;
  const a = Math.max(2, Math.round(w)); return [a, a + (a > 6 ? 2 : 1)];
}

export const tl = v => v.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) + ' ₺';
export const tlShort = v => v >= 1e6 ? (v / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' milyon ₺' : Math.round(v / 1000).toLocaleString('tr-TR') + ' bin ₺';
