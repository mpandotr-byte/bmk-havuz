/* =====================================================================
   BMK Havuz — Referanslar
   Kaynak: bmkhavuz.com/havuz, /sauna, /hamam-2 ve Instagram @bmkhavuz
   paylaşım açıklamaları (konum · yıl · iç/dış kaplama).
   Yeni proje eklemek için REFS dizisine bir satır ekleyin.
   ===================================================================== */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  if (!$('#refGrid')) return;

  var U1 = 'https://bmkhavuz.com/wp-content/uploads/2025/01/';
  var U2 = 'https://bmkhavuz.com/wp-content/uploads/2025/02/';
  var IG = 'https://www.instagram.com/bmkhavuz/p/';

  var TYPES = {
    havuz: 'Yüzme havuzu', site: 'Site / çoklu', kamu: 'Kamu & eğitim',
    sus: 'Süs & gölet', sauna: 'Sauna', hamam: 'Hamam'
  };

  // t: tür, n: başlık, c: il, d: ilçe/yer, y: yıl, i: iç kaplama, o: dış kaplama,
  // k: adet, img: [klasör, dosya], ig: Instagram gönderi kodu, f: öne çıkan
  var REFS = [
    // ---- 2025 (Instagram) ----
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Değirmenboğazı, Hafik', y: 2025, i: '33×66 Serapool Oceano', o: 'Traverten', ig: 'DSubjLlDJC1', img: ['L', 'DSubjLlDJC1'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Merkez', y: 2025, i: '33×66 Serapool Verde Guatemala', o: 'Mermer tutamak ve ızgara', ig: 'DSubJwOjPO8', img: ['L', 'DSubJwOjPO8'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Kangal', y: 2025, i: 'Liner', o: 'Traverten', ig: 'DSuaM1ojF13', img: ['L', 'DSuaM1ojF13'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Merkez', y: 2025, i: 'Liner', o: 'Traverten', ig: 'DSuZy95DNDL', img: ['L', 'DSuZy95DNDL'] },
    { t: 'havuz', n: 'Yarı olimpik yüzme havuzu · 12,5×25 m', c: 'Mardin', d: 'Savur', y: 2025, i: '12×25 Serapool porselen', o: '25×25 tutamak', ig: 'DSmt9KtDDoV', img: ['L', 'DSmt9KtDDoV'] },
    { t: 'havuz', n: 'Yarı olimpik yüzme havuzu · 12,5×25 m', c: 'Malatya', d: 'Battalgazi', y: 2025, i: '12×25 Serapool porselen', o: '25×25 tutamak', ig: 'DSmt0K0jM2Y', img: ['L', 'DSmt0K0jM2Y'] },
    { t: 'havuz', n: 'Yarı olimpik yüzme havuzu · 12,5×25 m', c: 'Malatya', d: 'Doğanşehir', y: 2025, i: '12×25 Serapool porselen', o: '25×25 tutamak', ig: 'DSmtjLiDK_S', img: ['L', 'DSmtjLiDK_S'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Merkez', y: 2025, i: '12×25 Serapool porselen', o: 'Mermer', ig: 'DSmsrRYjFYE', img: ['L', 'DSmsrRYjFYE'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Merkez', y: 2025, i: '33×66 Serapool Marin', o: 'Mermer tutamak ve ızgara', ig: 'DSmsQoBjLPZ', img: ['L', 'DSmsQoBjLPZ'] },
    { t: 'sauna', n: 'Sauna', c: 'Sivas', d: '', y: 2025, i: 'Fin çamı duvar', o: 'Ayous oturma', ig: 'DSmtC56DMow', img: ['L', 'DSmtC56DMow'] },
    { t: 'sauna', n: 'Sauna', c: 'Sivas', d: '', y: 2025, i: 'Fin çamı duvar', o: 'Ayous oturma', ig: 'DSmoxa5DFJ5', img: ['L', 'DSmoxa5DFJ5'] },
    { t: 'hamam', n: 'Hamam ve sauna', c: 'Sivas', d: 'İmranlı', y: 2025, i: 'Plaka mermer duvar ve zemin', o: 'Sauna: Fin çamı · Ayous', ig: 'DSmof5ADJC2', img: [U2, 'Basliksiz-1'], f: 4 },
    // ---- 2024 ----
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Merkez', y: 2024, i: '33×66 Serapool Marin', o: 'Mermer tutamak ve ızgara', img: [U1, 'IMG_7056'] },
    { t: 'site', n: 'Double Comfort Sitesi', c: 'Sivas', d: 'Merkez', y: 2024, i: 'Cam mozaik', o: 'Mermer', k: 16, img: [U1, 'IMG_6701'], f: 2 },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Van', d: 'Bahçesaray', y: 2024, i: '12×25 Serapool porselen', o: '25×25 tutamak', img: [U1, '1-4'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Van', d: 'Edremit', y: 2024, i: '12×25 Serapool porselen', o: '25×25 tutamak', img: [U1, '2-1'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Van', d: 'Gürpınar', y: 2024, i: '12×25 Serapool porselen', o: '25×25 tutamak', img: [U1, '3-1'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Van', d: 'Çatak', y: 2024, i: '12×25 Serapool porselen', o: '25×25 tutamak', img: [U1, '4-1'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Nevşehir', d: 'Ürgüp', y: 2024, i: 'Liner', o: 'Mermer', img: [U1, '5-1'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Zara', y: 2024, i: 'Liner', o: 'Traverten', img: [U1, '6'] },
    { t: 'sauna', n: 'Sauna', c: 'Sivas', d: '', y: 2024, i: 'Fin çamı duvar', o: 'Ayous oturma', img: [U2, '1'] },
    { t: 'sauna', n: 'Sauna', c: 'Sivas', d: 'Şarkışla', y: 2024, i: 'Fin çamı duvar', o: 'Ayous oturma', img: [U2, '3'] },
    // ---- 2023 ----
    { t: 'site', n: 'Elitra Sitesi', c: 'Sivas', d: 'Merkez', y: 2023, i: 'Liner', o: 'Deck', k: 5, img: [U1, '9'], f: 3 },
    { t: 'site', n: '3 yüzme havuzu', c: 'Mardin', d: 'Nusaybin', y: 2023, i: 'Liner', o: 'Mermer', k: 3, img: [U1, '4-2'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Taşlıdere', y: 2023, i: 'Cam mozaik', o: '25×25 tutamak', img: [U1, '8'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Taşlıdere', y: 2023, i: 'Cam mozaik', o: '25×25 tutamak', img: [U1, '7'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Merkez', y: 2023, i: '12×25 porselen', o: '25×25 tutamak', img: [U1, '2-2'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Merkez', y: 2023, i: '12×25 porselen', o: '25×25 tutamak', img: [U1, '1-5'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Ağrı', d: 'Patnos', y: 2023, i: 'Liner', o: 'Mermer', img: [U1, '3-2'] },
    { t: 'sus', n: 'Süs havuzu', c: 'Sivas', d: 'Karşıyaka', y: 2023, img: [U1, '2-4'] },
    { t: 'sauna', n: 'Sauna', c: 'Sivas', d: 'Karşıyaka', y: 2023, i: 'Fin çamı duvar', o: 'Ayous oturma', img: [U2, '5'] },
    { t: 'sauna', n: 'Sauna', c: 'Sivas', d: 'Divriği', y: 2023, i: 'Fin çamı duvar', o: 'Ayous oturma', img: [U2, '6'] },
    { t: 'sauna', n: 'Sauna', c: 'Sivas', d: 'Taşlıdere', y: 2023, i: 'Fin çamı duvar', o: 'Ayous oturma', img: [U2, '4'] },
    { t: 'sauna', n: 'Sauna', c: 'Yozgat', d: 'Akdağmadeni', y: 2023, i: 'Fin çamı duvar', o: 'Ayous oturma', img: [U2, '7'] },
    // ---- 2022 ----
    { t: 'kamu', n: 'GSB “Yüzme Bilmeyen Kalmasın”', c: '25 il', d: 'Gençlik ve Spor Bakanlığı', y: 2022, k: 24, img: [U1, '9-1'], img2: [U1, '1-8'], f: 1, nomap: 1 },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Karşıyaka', y: 2022, i: '33×66 Serapool Oceano', o: 'Serapool tutamak ve ızgara', img: [U1, '1-7'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Kahramanmaraş', d: 'Elbistan', y: 2022, i: 'Cam mozaik', o: 'Mermer', img: [U1, '7-1'] },
    { t: 'sus', n: 'Biyolojik gölet', c: 'Konya', d: '', y: 2022, i: 'Liner', img: [U1, '8-1'] },
    // ---- 2021 ----
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Yıldızeli', y: 2021, i: '33×66 Serapool Oceano', o: 'Traverten', img: [U1, '6-1'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Yıldızeli', y: 2021, i: '33×66 Serapool Oceano', o: 'Traverten', img: [U1, '5-2'] },
    { t: 'sauna', n: 'Sauna', c: 'Sivas', d: 'Yıldızeli', y: 2021, i: 'Fin çamı duvar', o: 'Ayous oturma', img: [U2, '8'] },
    { t: 'sauna', n: 'Sauna', c: 'Sivas', d: 'Karşıyaka', y: 2021, i: 'Fin çamı duvar', o: 'Ayous oturma', img: [U2, '9'] },
    { t: 'sauna', n: 'Sauna', c: 'Sivas', d: 'Karşıyaka', y: 2021, i: 'Fin çamı duvar', o: 'Ayous oturma', img: [U2, '0-1'] },
    // ---- 2020 ----
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Merkez', y: 2020, i: '12×25 porselen', o: 'Traverten', img: [U1, '3-3'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Karşıyaka', y: 2020, i: 'Cam mozaik', o: 'Mermer', img: [U1, '2-5'] },
    { t: 'havuz', n: 'Yüzme havuzu', c: 'Sivas', d: 'Merkez', y: 2020, i: '12×25 porselen', o: 'Granit', img: [U1, '5-3'] },
    { t: 'sus', n: 'Süs havuzu', c: 'Sivas', d: 'Merkez', y: 2020, i: '12×25 porselen', o: 'Traverten', img: [U1, '6-2'] },
    { t: 'sus', n: 'Süs havuzu', c: 'Sivas', d: 'Merkez', y: 2020, i: '12×25 porselen', o: 'Traverten', img: [U1, '4-3'] },
    // ---- 2019 ----
    { t: 'kamu', n: 'Batı Koleji yüzme havuzu', c: 'Sivas', d: 'Merkez', y: 2019, i: '12×25 porselen', o: '25×25 tutamak', img: [U1, '9-2'] },
    { t: 'kamu', n: '2 aqua park projesi', c: 'Sivas', d: 'Merkez', y: 2019, i: '12×25 porselen', o: '25×25 tutamak', k: 2, img: [U1, '1-9'] },
    { t: 'sus', n: 'Süs havuzu', c: 'Sivas', d: 'Merkez', y: 2019, i: '12×25 porselen', o: 'Traverten', img: [U1, '7-2'] },
    { t: 'sus', n: 'Süs havuzu', c: 'Sivas', d: 'Karşıyaka', y: 2019, i: '12×25 porselen', o: 'Granit', img: [U1, '8-2'] }
  ];

  var POOL = { havuz: 1, site: 1, kamu: 1 };
  function src(r, big) {
    if (!r.img) return '';
    if (r.img[0] === 'L') return 'assets/refs/' + r.img[1] + (big ? '-l.jpg' : '-s.jpg'); // Instagram gönderisinden alınan yerel kopya
    return r.img[0] + r.img[1] + (big ? '-1536x1536.jpg' : '-768x768.jpg');
  }
  function loc(r) { return (r.d ? r.d + ' · ' : '') + r.c; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }

  /* ---------- rakamlar ---------- */
  var pools = 0, saunas = 0, cities = {}, years = {};
  REFS.forEach(function (r) {
    if (POOL[r.t]) pools += r.k || 1;
    if (r.t === 'sauna' || r.t === 'hamam') saunas++;
    if (!r.nomap) cities[r.c] = (cities[r.c] || 0) + 1;
    years[r.y] = (years[r.y] || 0) + (r.k || 1);
  });
  var cityNames = Object.keys(cities).sort(function (a, b) { return cities[b] - cities[a]; });
  var STATS = [
    [pools, '', 'Teslim edilen havuz', 'yüzme, site ve kamu havuzları'],
    [25, '', 'İl', 'GSB programı dahil'],
    [REFS.length, '', 'Belgelenmiş proje', 'konum, yıl ve malzemesiyle'],
    [saunas, '', 'Sauna ve hamam', 'Fin çamı · Ayous · mermer'],
    [new Date().getFullYear() - 2019, '+', 'Yıllık deneyim', '2019’dan bugüne']
  ];
  $('#refStats').innerHTML = STATS.map(function (s) {
    return '<div class="ref-stat"><b><span data-to="' + s[0] + '">0</span>' + s[1] + '</b><strong>' + s[2] + '</strong><small>' + s[3] + '</small></div>';
  }).join('');
  var stIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return; stIO.disconnect();
      $$('[data-to]', $('#refStats')).forEach(function (el) {
        var to = +el.dataset.to, t0 = performance.now();
        (function step(now) { var k = Math.min(1, (now - t0) / 1400), v = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * v); if (k < 1) requestAnimationFrame(step); })(t0);
      });
    });
  }, { threshold: .3 });
  stIO.observe($('#refStats'));

  /* ---------- öne çıkanlar ---------- */
  var feat = REFS.filter(function (r) { return r.f; }).sort(function (a, b) { return a.f - b.f; });
  var FTXT = {
    1: 'Gençlik ve Spor Bakanlığı’nın ülke çapındaki programı kapsamında 25 ilde 24 eğitim havuzunun yapımını üstlendik. Bugüne kadarki en geniş kapsamlı işimiz.',
    2: 'Tek sitede 16 ayrı yüzme havuzu. Cam mozaik iç kaplama ve mermer kenar taşıyla, seri üretim disipliniyle teslim edildi.',
    3: 'Sitenin 5 villası için 5 havuz: liner kaplama, ahşap deck çevre düzeni.',
    4: 'Plaka mermer hamam ile Fin çamı ve Ayous sauna tek projede: ıslak hacmin tamamı tek ekipten.'
  };
  $('#refFeat').innerHTML = feat.map(function (r, k) {
    return '<article class="rf rf--' + (k === 0 ? 'big' : 'sm') + '" data-idx="' + REFS.indexOf(r) + '" tabindex="0">' +
      '<img src="' + src(r, k === 0) + '" alt="' + esc(r.n) + ' – ' + esc(loc(r)) + '" loading="lazy">' +
      '<div class="rf__b"><span class="rf__tag">' + TYPES[r.t] + ' · ' + r.y + '</span>' +
      (r.k ? '<b class="rf__k">' + r.k + '<i>' + (r.t === 'kamu' ? 'havuz · 25 il' : 'havuz') + '</i></b>' : '') +
      '<h3>' + esc(r.n) + '</h3><p class="rf__loc">' + esc(loc(r)) + '</p><p class="rf__d">' + FTXT[r.f] + '</p></div></article>';
  }).join('');

  /* ---------- harita ---------- */
  var TR = [[26, 41.3], [26.6, 41.8], [27.5, 42], [28, 41.9], [28.2, 41.5], [29.1, 41.2], [30.3, 41.2], [31.4, 41.3], [32.3, 41.8], [33.3, 42], [34.9, 42], [35.2, 41.7], [36.1, 41.3], [36.7, 41.3], [37.5, 41], [38.4, 40.9], [39.7, 41], [40.5, 41.1], [41.5, 41.5], [42.5, 41.5], [43.5, 41.1], [43.7, 40.1], [44.6, 39.8], [44.8, 39.6], [44.4, 39.4], [44.1, 38.4], [44.5, 37.8], [44.8, 37.2], [44.2, 37], [42.8, 37.3], [42.3, 37.1], [41.2, 37.1], [40, 36.7], [38.8, 36.7], [37.8, 36.7], [36.7, 36.8], [36.6, 36.2], [36, 35.9], [35.8, 36.3], [36.2, 36.6], [35.5, 36.6], [34.6, 36.8], [33.6, 36.1], [32.8, 36], [32, 36.5], [30.6, 36.8], [30.4, 36.3], [29.7, 36.1], [29.1, 36.6], [28.3, 36.8], [27.4, 36.7], [27.3, 37.1], [27.2, 37.9], [26.3, 38.3], [26.8, 38.7], [26.7, 39.3], [26.1, 39.5], [26.2, 40], [26.7, 40.4], [27.5, 40.3], [29, 40.4], [29, 40.8], [27.5, 40.9], [26.2, 40.3], [26, 40.7]];
  var CXY = { 'Sivas': [37.02, 39.75], 'Van': [43.38, 38.49], 'Ağrı': [43.05, 39.72], 'Mardin': [40.74, 37.31], 'Nevşehir': [34.71, 38.62], 'Kahramanmaraş': [36.94, 37.58], 'Konya': [32.48, 37.87], 'Yozgat': [34.81, 39.82], 'Malatya': [38.31, 38.35] };
  function px(p) { return [((p[0] - 25.4) / 19.9 * 1000).toFixed(1), ((42.5 - p[1]) / 7 * 460).toFixed(1)]; }
  var S = px(CXY.Sivas);
  var map = '<path class="tr" d="M' + TR.map(function (p) { return px(p).join(' '); }).join('L') + 'Z"/>';
  cityNames.forEach(function (c) {
    if (c === 'Sivas' || !CXY[c]) return; var p = px(CXY[c]);
    var mx = (+S[0] + +p[0]) / 2, my = Math.min(S[1], p[1]) - 46;
    map += '<path class="arc" d="M' + S.join(' ') + 'Q' + mx + ' ' + my + ' ' + p.join(' ') + '"/>';
  });
  cityNames.forEach(function (c) {
    if (!CXY[c]) return; var p = px(CXY[c]), hq = c === 'Sivas', n = cities[c];
    map += '<g class="pin' + (hq ? ' pin--hq' : '') + '" data-city="' + c + '" tabindex="0" role="button" aria-label="' + c + ': ' + n + ' proje" transform="translate(' + p.join(' ') + ')">' +
      '<circle class="pin__p" r="' + (hq ? 26 : 16) + '"/><circle class="pin__c" r="' + (hq ? 11 : 7) + '"/>' +
      '<text y="' + (hq ? -22 : -15) + '">' + c + '</text><text class="pin__n" y="' + (hq ? 30 : 24) + '">' + n + ' proje</text></g>';
  });
  $('#refMap').innerHTML = map;

  $('#refCities').innerHTML = cityNames.map(function (c) {
    var ds = {}; REFS.forEach(function (r) { if (r.c === c && r.d) ds[r.d.split(', ').pop()] = 1; });
    return '<button class="rc" data-city="' + c + '" type="button"><b>' + c + '</b><span>' + (Object.keys(ds).join(' · ') || 'İl geneli') + '</span><i>' + cities[c] + '</i></button>';
  }).join('');

  var ymax = Math.max.apply(null, Object.keys(years).map(function (y) { return years[y]; }));
  $('#refYears').innerHTML = Object.keys(years).sort().reverse().map(function (y) {
    return '<button class="ry" data-year="' + y + '" type="button"><span>' + y + '</span><em><i style="--w:' + Math.max(6, years[y] / ymax * 100) + '%"></i></em><b>' + years[y] + '</b></button>';
  }).join('');

  /* ---------- arşiv ---------- */
  var st = { t: 'all', c: '', y: '', lim: 12 }, grid = $('#refGrid'), list = [];
  var tc = {}; REFS.forEach(function (r) { tc[r.t] = (tc[r.t] || 0) + 1; });
  $('#refTypes').innerHTML = '<button class="fbtn is-on" data-t="all" type="button">Tümü <i>' + REFS.length + '</i></button>' +
    Object.keys(TYPES).map(function (t) { return '<button class="fbtn" data-t="' + t + '" type="button">' + TYPES[t] + ' <i>' + (tc[t] || 0) + '</i></button>'; }).join('');
  $('#refCity').innerHTML += cityNames.map(function (c) { return '<option>' + c + '</option>'; }).join('');
  $('#refYear').innerHTML += Object.keys(years).sort().reverse().map(function (y) { return '<option>' + y + '</option>'; }).join('');

  function card(r, k) {
    var idx = REFS.indexOf(r);
    return '<article class="rcard" data-idx="' + idx + '" tabindex="0" style="--d:' + (k % 4) * 70 + 'ms">' +
      '<div class="rcard__m' + (r.img ? '' : ' rcard__m--none') + '">' +
      (r.img ? '<img src="' + src(r) + '" alt="' + esc(r.n) + ' – ' + esc(loc(r)) + '" loading="lazy">' : '<span>' + r.c + '</span>') +
      '<em class="rcard__y">' + r.y + '</em>' + (r.k ? '<em class="rcard__k">' + r.k + ' adet</em>' : '') + '</div>' +
      '<div class="rcard__b"><span class="rcard__t">' + TYPES[r.t] + '</span><h4>' + esc(r.n) + '</h4><p class="rcard__l">' + esc(loc(r)) + '</p>' +
      ((r.i || r.o) ? '<dl>' + (r.i ? '<div><dt>' + (r.t === 'sauna' ? 'Duvar' : 'İç') + '</dt><dd>' + esc(r.i) + '</dd></div>' : '') + (r.o ? '<div><dt>' + (r.t === 'sauna' ? 'Oturma' : 'Dış') + '</dt><dd>' + esc(r.o) + '</dd></div>' : '') + '</dl>' : '') +
      '</div></article>';
  }
  function render() {
    list = REFS.filter(function (r) { return (st.t === 'all' || r.t === st.t) && (!st.c || r.c === st.c) && (!st.y || r.y === +st.y); });
    grid.innerHTML = list.slice(0, st.lim).map(card).join('') || '<p class="ref-empty">Bu filtreyle eşleşen proje yok.</p>';
    requestAnimationFrame(function () { $$('.rcard', grid).forEach(function (el) { el.classList.add('is-in'); }); });
    $('#refCount').textContent = list.length + ' proje' + (st.c ? ' · ' + st.c : '') + (st.y ? ' · ' + st.y : '');
    $('#refMore').style.display = list.length > st.lim ? '' : 'none';
    $('#refMore').textContent = 'Daha fazla göster (' + Math.max(0, list.length - st.lim) + ')';
    $$('.fbtn', $('#refTypes')).forEach(function (b) { b.classList.toggle('is-on', b.dataset.t === st.t); });
    $('#refCity').value = st.c; $('#refYear').value = st.y;
    $$('[data-city]').forEach(function (el) { el.classList.toggle('is-on', el.dataset.city === st.c); });
    $$('.ry').forEach(function (el) { el.classList.toggle('is-on', el.dataset.year === st.y); });
  }
  function set(k, v, jump) { st[k] = v; st.lim = 12; render(); if (jump) $('#arsiv').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  $('#refTypes').addEventListener('click', function (e) { var b = e.target.closest('.fbtn'); if (b) set('t', b.dataset.t); });
  $('#refCity').addEventListener('change', function () { set('c', this.value); });
  $('#refYear').addEventListener('change', function () { set('y', this.value); });
  $('#refMore').addEventListener('click', function () { st.lim += 12; render(); });
  function cityPick(e) { var el = e.target.closest('[data-city]'); if (!el) return; st.t = 'all'; st.y = ''; set('c', st.c === el.dataset.city ? '' : el.dataset.city, true); }
  $('#refMap').addEventListener('click', cityPick); $('#refCities').addEventListener('click', cityPick);
  $('#refMap').addEventListener('keydown', function (e) { if (e.key === 'Enter') cityPick(e); });
  $('#refYears').addEventListener('click', function (e) { var el = e.target.closest('.ry'); if (!el) return; st.t = 'all'; st.c = ''; set('y', st.y === el.dataset.year ? '' : el.dataset.year, true); });

  /* ---------- detay penceresi ---------- */
  var lb = document.createElement('div'); lb.className = 'lb rlb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true');
  lb.innerHTML = '<button class="lb-x" aria-label="Kapat">✕</button><button class="lb-prev" aria-label="Önceki">←</button><div class="rlb__in"></div><button class="lb-next" aria-label="Sonraki">→</button>';
  document.body.appendChild(lb);
  var cur = 0, pool = [];
  function show(k) {
    cur = (k + pool.length) % pool.length; var r = pool[cur];
    var rows = [['Tür', TYPES[r.t]], ['Konum', loc(r)], ['Teslim', r.y], r.k ? ['Adet', r.k] : 0, r.i ? [r.t === 'sauna' ? 'Duvar kaplama' : 'İç kaplama', r.i] : 0, r.o ? [r.t === 'sauna' ? 'Oturma alanı' : 'Dış kaplama', r.o] : 0].filter(Boolean);
    var msg = 'Merhaba BMK Havuz, "' + r.n + ' – ' + loc(r) + ' (' + r.y + ')" projenize benzer bir iş için bilgi almak istiyorum.';
    $('.rlb__in', lb).innerHTML =
      '<div class="rlb__m' + (r.img ? '' : ' rcard__m--none') + '">' + (r.img ? '<img src="' + src(r, 1) + '" alt="' + esc(r.n) + '">' : '<span>' + r.c + '</span>') + '</div>' +
      '<div class="rlb__b"><span class="rcard__t">' + (cur + 1) + ' / ' + pool.length + '</span><h3>' + esc(r.n) + '</h3>' +
      '<dl>' + rows.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>' +
      '<div class="rlb__a"><a class="btn btn--wa" target="_blank" rel="noopener" href="https://wa.me/905076855835?text=' + encodeURIComponent(msg) + '">Benzerini isterim</a>' +
      (r.ig ? '<a class="btn btn--ghost" target="_blank" rel="noopener" href="' + IG + r.ig + '/">Instagram’da gör</a>' : '') + '</div></div>';
  }
  function open(idx, from) { pool = from; show(Math.max(0, pool.indexOf(REFS[idx]))); lb.classList.add('is-on'); $('.lb-x', lb).focus(); }
  function close() { lb.classList.remove('is-on'); }
  grid.addEventListener('click', function (e) { var c = e.target.closest('.rcard'); if (c) open(+c.dataset.idx, list); });
  $('#refFeat').addEventListener('click', function (e) { var c = e.target.closest('.rf'); if (c) open(+c.dataset.idx, feat); });
  [grid, $('#refFeat')].forEach(function (el) { el.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.dataset.idx) e.target.click(); }); });
  $('.lb-x', lb).addEventListener('click', close);
  $('.lb-prev', lb).addEventListener('click', function () { show(cur - 1); });
  $('.lb-next', lb).addEventListener('click', function () { show(cur + 1); });
  lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
  addEventListener('keydown', function (e) { if (!lb.classList.contains('is-on')) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1); });

  render();
})();
