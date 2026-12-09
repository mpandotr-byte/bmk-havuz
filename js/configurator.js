// =====================================================================
// BMK Havuz — 3D Havuz Tasarlayıcı + canlı fiyat
// =====================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { PoolWorld, FINISHES, COPINGS, COPING_TONES, LED_COLORS, outline, offsetPoly, perimeter, area } from './pool-engine.js?v=15';
import { priceOf, weeks, tl, tlShort, EXTRA_LABELS } from './pricing.js?v=3';

const WA_NUMBER = '905076855835';
const MAIL = 'info@bmkhavuz.com';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const form = $('#cfgForm');
const fmt1 = v => (+v).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmt2 = v => (+v).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SHAPES = { rect: 'Dikdörtgen', lshape: 'L tipi', oval: 'Oval', free: 'Serbest form' };

const PRESETS = {
  villa:    { shape: 'rect', len: 8, wid: 4, dmin: 1.2, dmax: 1.6, system: 'skimmer', finish: 'p1225', color: 'blue', coping: 'travertine', deck: 1.5, steps: 'ladder', build: 'concrete', place: 'out', ex: ['led', 'winter'] },
  infinity: { shape: 'rect', len: 10, wid: 4, dmin: 1.4, dmax: 1.4, system: 'overflow', finish: 'p3366', color: 'grey', coping: 'porcelain', deck: 2, steps: 'wide', build: 'concrete', place: 'out', ex: ['led', 'heat', 'auto', 'winter'] },
  kids:     { shape: 'oval', len: 5, wid: 3, dmin: 1.0, dmax: 1.3, system: 'skimmer', finish: 'liner', color: 'sky', coping: 'deck', deck: 1.25, steps: 'wide', build: 'prefab', place: 'out', ex: ['led', 'winter'] },
  site:     { shape: 'lshape', len: 15, wid: 7, dmin: 1.0, dmax: 1.8, system: 'overflow', finish: 'mosaic', color: 'turq', coping: 'travertine', deck: 3, steps: 'wide', build: 'concrete', place: 'out', ex: ['led', 'salt', 'auto', 'winter', 'care'] },
  semi:     { shape: 'rect', len: 25, wid: 12.5, dmin: 1.4, dmax: 2.0, system: 'overflow', finish: 'p1225', color: 'white', coping: 'porcelain', deck: 3, steps: 'ladder', build: 'concrete', place: 'in', ex: ['led', 'heat', 'auto', 'robot'] },
};

/* ---------------- form <-> cfg ---------------- */
const OPTS = { shape: ['rect', 'lshape', 'oval', 'free'], place: ['out', 'in'], build: ['concrete', 'prefab'], system: ['skimmer', 'overflow'],
  steps: ['ladder', 'wide', 'corner'], finish: Object.keys(FINISHES), coping: Object.keys(COPINGS), ledc: Object.keys(LED_COLORS) };
const LED_NAMES = { white: 'sıcak beyaz', blue: 'mavi', cyan: 'turkuaz', green: 'yeşil', magenta: 'mor', rgb: 'RGB' };
const toneOf = c => { const t = COPING_TONES[c.coping] || []; return t.find(x => x.id === c.copingc) || t[0] || { id: '', name: '' }; };
function readCfg() {
  // Değerler doğrudan alanlardan okunur (FormData devre dışı alanları atlar); geçersiz/boş değerler varsayılana döner.
  const el = n => form.elements[n];
  const opt = n => { const v = el(n) ? el(n).value : ''; return OPTS[n].includes(v) ? v : OPTS[n][0]; };
  const num = n => { const i = el(n), v = parseFloat(i.value); return Math.min(+i.max, Math.max(+i.min, isFinite(v) ? v : +i.defaultValue)); };
  const finish = opt('finish'), cols = FINISHES[finish].colors.map(x => x.id);
  const colEl = form.querySelector('input[name=color]:checked');
  const cp = ((form.querySelector('input[name=cop]:checked') || {}).value || '').split(':');
  const coping = COPING_TONES[cp[0]] ? cp[0] : 'travertine', tIds = COPING_TONES[coping].map(x => x.id);
  return {
    shape: opt('shape'), len: num('len'), wid: num('wid'), dmin: num('dmin'), dmax: num('dmax'),
    place: opt('place'), build: opt('build'), system: opt('system'), steps: opt('steps'),
    finish, color: colEl && cols.includes(colEl.value) ? colEl.value : cols[0], coping, copingc: tIds.includes(cp[1]) ? cp[1] : tIds[0], deck: num('deck'),
    ex: new Set($$('input[name=ex]:checked').map(e => e.value)), ledc: opt('ledc'),
  };
}
function writeCfg(c) {
  if (!c || typeof c !== 'object') return;
  Object.keys(OPTS).forEach(k => { if (OPTS[k].includes(c[k])) $$(`input[name=${k}]`).forEach(e => { e.checked = e.value === c[k]; }); });
  ['len', 'wid', 'dmin', 'dmax', 'deck'].forEach(k => { const v = parseFloat(c[k]); if (isFinite(v)) form.elements[k].value = v; });
  const ex = c.ex instanceof Set ? [...c.ex] : Array.isArray(c.ex) ? c.ex : [];
  $$('input[name=ex]').forEach(e => { e.checked = ex.includes(e.value); });
  renderSwatches(typeof c.color === 'string' ? c.color : null);
  renderTones(c.coping, c.copingc);
}

/* ---------------- çevre kaplama tonları ---------------- */
function renderTones(kind, tone) {
  const box = $('#tones'); if (!box) return;
  if (!box.firstChild) box.innerHTML = Object.keys(COPINGS).map(k => `<div class="copgrid__g"><b>${COPINGS[k]}</b><div class="copgrid__o">` +
    COPING_TONES[k].map(t => `<label class="sw sw--stone sw--sm"><input type="radio" name="cop" value="${k}:${t.id}"><span style="--c:${t.c}"></span><em>${t.name}</em></label>`).join('') + '</div></div>').join('');
  const cur = form.querySelector('input[name=cop]:checked');
  if (!COPING_TONES[kind]) { if (cur) return; kind = 'travertine'; }
  const ids = COPING_TONES[kind].map(t => t.id), v = kind + ':' + (ids.includes(tone) ? tone : ids[0]);
  $$('input[name=cop]', box).forEach(e => { e.checked = e.value === v; });
}

/* ---------------- renk örnekleri ---------------- */
function renderSwatches(keep) {
  const fv = form.elements.finish.value, fin = FINISHES[fv] ? fv : 'p1225', box = $('#swatches');
  const cur = form.querySelector('input[name=color]:checked');
  const prev = keep || (cur && cur.value);
  box.innerHTML = FINISHES[fin].colors.map((c, i) => {
    const bg = c.c.length > 1 ? `conic-gradient(${c.c.concat(c.c[0]).join(',')})` : `linear-gradient(135deg,rgba(255,255,255,.35),rgba(255,255,255,0) 55%),${c.c[0]}`;
    return `<label class="sw"><input type="radio" name="color" value="${c.id}"><span style="--c:${bg}"></span><em>${c.name}</em></label>`;
  }).join('');
  const ids = FINISHES[fin].colors.map(c => c.id);
  const pick = ids.includes(prev) ? prev : ids[fin === 'p1225' ? 1 : 0];
  $$('input[name=color]', box).forEach(e => { e.checked = e.value === pick; });
}

/* ---------------- geometri ölçüleri ---------------- */
function geoOf(c) {
  const out = outline(c.shape, c.len, c.wid);
  const gut = c.system === 'overflow' ? .24 : 0;
  const A = area(out), P = perimeter(out), avgD = (c.dmin + c.dmax) / 2;
  const r2 = offsetPoly(out, gut + .33), r3 = offsetPoly(out, gut + .33 + c.deck);
  return { A, P, V: A * avgD, S: A + P * avgD, Pc: perimeter(offsetPoly(out, gut + .17)), Ad: area(r3) - area(r2), Aexc: area(offsetPoly(out, .5)) };
}
function ledCountOf(c) { return c.ex.has('led') ? Math.max(2, Math.ceil(perimeter(outline(c.shape, c.len, c.wid)) / 6)) : 0; }

/* ---------------- 3D ---------------- */
let world, controls, labelRenderer, camAnim = null, visible = true, started = false;
function init3D() {
  if (started) return; started = true;
  const el = $('#pool3d');
  try {
    world = new PoolWorld(el, { labels: CSS2DObject, umbrella: false, rich: true, adaptive: !/q=max/.test(location.search) });
  } catch (e) {
    $('#cfgLoading').innerHTML = '3D önizleme bu cihazda desteklenmiyor. Fiyat hesaplayıcı çalışmaya devam eder.'; return;
  }
  labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  el.appendChild(labelRenderer.domElement); world.labelRenderer = labelRenderer;
  controls = new OrbitControls(world.camera, world.renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = .08; controls.maxPolarAngle = Math.PI * .495; controls.minDistance = 4; controls.maxDistance = 90;
  controls.autoRotate = true; controls.autoRotateSpeed = .25;
  controls.addEventListener('start', () => { controls.autoRotate = false; camAnim = null; });
  new ResizeObserver(() => world.resize()).observe(el);
  new IntersectionObserver(([e]) => visible = e.isIntersecting, { rootMargin: '100px' }).observe(el);
  rebuild(true); setView('persp', true); window.__bmkQ = () => world.qLevel;
  $('#cfgLoading').classList.add('is-done');
  const loop = () => {
    requestAnimationFrame(loop);
    if (!visible || document.hidden) return;
    if (camAnim) {
      const k = Math.min(1, (performance.now() - camAnim.t0) / 900), e = 1 - Math.pow(1 - k, 3);
      world.camera.position.lerpVectors(camAnim.p0, camAnim.p1, e); controls.target.lerpVectors(camAnim.q0, camAnim.q1, e);
      if (k >= 1) camAnim = null;
    }
    controls.update(); world.tick();
  };
  loop();
}
function setView(v, instant) {
  if (!world) return;
  const asp = world.camera.aspect, zk = asp < 1.4 ? Math.pow(1.4 / asp, 1.05) : 1;
  const R = (world.radius() + 1) * zk, tgt = new THREE.Vector3(0, -.3, 0);
  const pos = { persp: new THREE.Vector3(R * .95, R * .42 + 2.2, R * 1.45), top: new THREE.Vector3(0.01, R * 2.5 + 5, 0.01), eye: new THREE.Vector3(R * .55 + 1.5, 1.65, R * 1.0 + 2.5) }[v];
  if (v === 'eye') tgt.set(0, .5, -1); if (v === 'persp') tgt.set(0, .2, -.8);
  controls.autoRotate = v === 'persp';
  if (instant) { world.camera.position.copy(pos); controls.target.copy(tgt); return; }
  camAnim = { t0: performance.now(), p0: world.camera.position.clone(), p1: pos, q0: controls.target.clone(), q1: tgt };
}

/* ---------------- gerçekçi şablon görselleri ---------------- */
const PHOTO_NAMES = { villa: 'Villa 8×4', infinity: 'Taşmalı 10×4', kids: 'Bahçe 5×3', site: 'Site 15×7', semi: 'Yarı olimpik 25×12,5' };
let activePreset = null;
function showPhoto(on) {
  const fig = $('#cfgPhoto'), img = $('#cfgPhotoImg'), btn = $('#photoBtn');
  on = !!on && !!activePreset;
  if (on) {
    const src = `assets/presets/${activePreset}.jpg`;
    if (img.getAttribute('src') !== src) { img.classList.remove('is-loaded'); img.src = src; }
    $('#cfgPhotoCap').textContent = `${PHOTO_NAMES[activePreset]} · temsili gerçekçi görsel`;
    $$('.tbtn[data-view]').forEach(x => x.classList.remove('is-on'));
  } else if (fig.classList.contains('is-on') && !$('.tbtn[data-view].is-on')) {
    $('.tbtn[data-view="persp"]').classList.add('is-on');
  }
  fig.classList.toggle('is-on', on); fig.setAttribute('aria-hidden', String(!on));
  btn.classList.toggle('is-on', on);
  $('.cfg__stage').classList.toggle('is-photo', on);
}
function setPreset(key, show) {
  activePreset = key && PHOTO_NAMES[key] ? key : null;
  $('#photoBtn').hidden = true; show = false; // fotoğraf katmanı kapalı: tasarlayıcı tamamen 3D
  $$('#presets .chip').forEach(c => c.classList.toggle('is-on', c.dataset.preset === activePreset));
  showPhoto(show && !!activePreset);
}

/* ---------------- yeniden hesap ---------------- */
let lastSig = '', lastTotal = 0, pending = false, lastRadius = 0;
function rebuild(force) {
  let c = readCfg();
  // kurallar
  if (c.dmax < c.dmin) { form.elements.dmax.value = c.dmin; c.dmax = c.dmin; }
  const prefab = c.build === 'prefab';
  $$('#finishTiles input').forEach(i => { i.disabled = prefab && i.value !== 'liner'; i.closest('.tile').classList.toggle('is-disabled', i.disabled); });
  if (prefab && c.finish !== 'liner') { $$('input[name=finish]').forEach(e => { e.checked = e.value === 'liner'; }); renderSwatches(); c = readCfg(); }
  $('#prefabNote').hidden = !prefab;
  $('#placeNote').hidden = c.place !== 'in';
  $('#ledColors').classList.toggle('is-off', !c.ex.has('led'));

  // kaydırıcı çıktıları
  $('#lenO').textContent = fmt1(c.len) + ' m'; $('#widO').textContent = fmt1(c.wid) + ' m';
  $('#dminO').textContent = fmt2(c.dmin) + ' m'; $('#dmaxO').textContent = fmt2(c.dmax) + ' m';
  $('#deckO').textContent = fmt2(c.deck).replace(/0$/, '') + ' m';
  $$('input[type=range]').forEach(r => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%'));
  const colObj = FINISHES[c.finish].colors.find(x => x.id === c.color) || FINISHES[c.finish].colors[0];
  $('#colorName').textContent = colObj.name;
  const tn = $('#toneName'); if (tn) tn.textContent = COPINGS[c.coping] + ' · ' + toneOf(c).name;

  // fiyat
  const geo = geoOf(c), leds = ledCountOf(c), pr = priceOf(c, geo, leds), wk = weeks(c, geo);
  $('#fArea').textContent = fmt1(geo.A) + ' m²';
  $('#fVol').textContent = Math.round(geo.V).toLocaleString('tr-TR') + ' m³';
  $('#fClad').textContent = Math.round(geo.S).toLocaleString('tr-TR') + ' m²';
  $('#fTime').textContent = `${wk[0]}–${wk[1]} hafta`;
  $('#ledCount').textContent = `${Math.max(2, Math.ceil(perimeter(outline(c.shape, c.len, c.wid)) / 6))} adet · ölçüye göre`;
  // ekstra fiyat etiketleri
  const cAll = Object.assign({}, c, { ex: new Set(Object.keys(EXTRA_LABELS)) });
  const allEx = priceOf(cAll, geo, Math.max(2, Math.ceil(geo.P / 6))).extras;
  $$('.ex__p').forEach(i => { const k = i.dataset.price; i.textContent = '+' + tlShort(allEx[k]); });

  const rangeTxt = `${tlShort(pr.low)} – ${tlShort(pr.high)}`;
  const pv = $('#priceRange');
  if (pv.textContent !== rangeTxt) { pv.textContent = rangeTxt; if (lastTotal) { pv.classList.remove('is-bump'); void pv.offsetWidth; pv.classList.add('is-bump'); } }
  lastTotal = pr.total;
  const code = designCode(c); $('#designCode').textContent = 'Tasarım kodu: ' + code;
  renderSummary(c, geo, pr, wk, rangeTxt);
  window.__bmkLast = { c, geo, pr, wk, rangeTxt, code };

  // 3D — yalnızca görsel imza değişince
  const sig = JSON.stringify([c.shape, c.len, c.wid, c.dmin, c.dmax, c.place, c.system, c.steps, c.finish, c.color, c.coping, c.copingc, c.deck, [...c.ex].sort(), c.ledc]);
  if (world && (force || sig !== lastSig)) {
    lastSig = sig; world.build(c); world.setLabelsVisible($('#dimToggle').getAttribute('aria-pressed') === 'true');
    const R = world.radius(); if (Math.abs(R - lastRadius) > 1.5 && lastRadius) setView(document.querySelector('.tbtn.is-on')?.dataset.view || 'persp'); lastRadius = R;
  }
}
function schedule() { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; rebuild(); }); }

function designCode(c) {
  const s = JSON.stringify(c, (k, v) => v instanceof Set ? [...v].sort() : v);
  let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return `BMK-${c.shape[0].toUpperCase()}${c.len}x${c.wid}-${c.system === 'overflow' ? 'T' : 'S'}-${h.toString(36).slice(-4).toUpperCase()}`;
}

function renderSummary(c, geo, pr, wk, rangeTxt) {
  const fin = FINISHES[c.finish], col = (fin.colors.find(x => x.id === c.color) || fin.colors[0]).name;
  const tags = [SHAPES[c.shape], `${fmt1(c.len)} × ${fmt1(c.wid)} m`, `${fmt2(c.dmin)}–${fmt2(c.dmax)} m derinlik`, c.build === 'prefab' ? 'Prefabrik' : 'Betonarme',
    c.system === 'overflow' ? 'Taşmalı' : 'Skimmerli', `${fin.name} · ${col}`, `${COPINGS[c.coping]} · ${toneOf(c).name}`, c.place === 'in' ? 'Kapalı' : 'Açık'];
  $('#summary').innerHTML = `<div class="summary__l">Tahmini yatırım aralığı · KDV hariç</div><div class="summary__v">${rangeTxt}</div>
    <div class="summary__tags">${tags.map(t => `<span>${t}</span>`).join('')}<span>${Math.round(geo.V)} m³ su</span><span>${wk[0]}–${wk[1]} hafta</span></div>`;
  $('#breakdown').innerHTML = pr.items.map(([l, v]) => `<tr><td>${l}</td><td>${tl(v)}</td></tr>`).join('') +
    `<tr class="total"><td>Tahmini toplam (orta değer)</td><td>${tl(Math.round(pr.total / 1000) * 1000)}</td></tr>`;
}

/* ---------------- adımlar ---------------- */
let step = 0;
function goStep(n) {
  step = Math.max(0, Math.min(4, n));
  $$('.step').forEach((b, i) => { b.classList.toggle('is-on', i === step); b.classList.toggle('is-done', i < step); b.setAttribute('aria-selected', i === step); });
  $$('.pane').forEach((p, i) => p.classList.toggle('is-on', i === step));
  $('#prevStep').disabled = step === 0;
  $('#nextStep').style.visibility = step === 4 ? 'hidden' : 'visible';
  $('#nextStep').textContent = step === 3 ? 'Fiyatı gör →' : 'Devam →';
  const panel = $('.cfg__panel'); const top = panel.getBoundingClientRect().top;
  if (top < 0 || top > innerHeight * .6) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------------- paylaş / URL ---------------- */
function encode(c) { return btoa(unescape(encodeURIComponent(JSON.stringify(c, (k, v) => v instanceof Set ? [...v] : v)))).replace(/=+$/, ''); }
function loadFromHash() {
  const m = location.hash.match(/cfg=([\w+/-]+)/); if (!m) return false;
  try { const c = JSON.parse(decodeURIComponent(escape(atob(m[1])))); if (!c || typeof c !== 'object') return false; writeCfg(c); return true; } catch { return false; }
}

/* ---------------- teklif gönder ---------------- */
function leadText() {
  const { c, geo, rangeTxt, code, wk } = window.__bmkLast; const fd = new FormData(form);
  const fin = FINISHES[c.finish], col = (fin.colors.find(x => x.id === c.color) || fin.colors[0]).name;
  const ex = [...c.ex].map(k => EXTRA_LABELS[k] + (k === 'led' ? ` (${LED_NAMES[c.ledc]})` : '')).join(', ') || '—';
  const link = location.origin + location.pathname + '#cfg=' + encode(c);
  return `Merhaba BMK Havuz, web sitenizden havuz tasarladım. Keşif ve kesin teklif rica ediyorum.

🏊 Tasarım kodu: ${code}
• Form: ${SHAPES[c.shape]} — ${fmt1(c.len)} × ${fmt1(c.wid)} m, derinlik ${fmt2(c.dmin)}–${fmt2(c.dmax)} m
• Yapı: ${c.build === 'prefab' ? 'Prefabrik panel' : 'Betonarme'} · ${c.system === 'overflow' ? 'Taşmalı (ızgaralı)' : 'Skimmerli'} · ${c.place === 'in' ? 'Kapalı' : 'Açık'} havuz
• Kaplama: ${fin.name} (${col}) · Çevre: ${COPINGS[c.coping]} (${toneOf(c).name}), ${fmt2(c.deck)} m
• Giriş: ${({ ladder: 'Paslanmaz merdiven', wide: 'Geniş basamak', corner: 'Köşe basamak' })[c.steps]}
• Ekipman: ${ex}
• Su: ${Math.round(geo.V)} m³ · Yüzey ${fmt1(geo.A)} m² · Süre ${wk[0]}–${wk[1]} hafta
💰 Sitedeki tahmini aralık: ${rangeTxt} (KDV hariç)

👤 ${fd.get('lName')} · 📞 ${fd.get('lPhone')}
📍 ${fd.get('lCity') || '-'} · Proje: ${fd.get('lType')} · Zaman: ${fd.get('lWhen')}
${fd.get('lNote') ? '📝 ' + fd.get('lNote') + '\n' : ''}🔗 ${link}`;
}
function validate() {
  const msg = $('#formMsg'); msg.classList.remove('is-err');
  const name = $('#lName'), phone = $('#lPhone'), k = $('#lKvkk');
  [name, phone].forEach(i => i.classList.remove('is-err'));
  const digits = phone.value.replace(/\D/g, '');
  if (name.value.trim().length < 3) { name.classList.add('is-err'); name.focus(); msg.textContent = 'Lütfen adınızı ve soyadınızı yazın.'; msg.classList.add('is-err'); return false; }
  if (digits.length < 10) { phone.classList.add('is-err'); phone.focus(); msg.textContent = 'Lütfen geçerli bir telefon numarası yazın.'; msg.classList.add('is-err'); return false; }
  if (!k.checked) { msg.textContent = 'Devam etmek için KVKK onayını işaretleyin.'; msg.classList.add('is-err'); return false; }
  return true;
}

/* ---------------- olaylar ---------------- */
form.addEventListener('input', e => {
  const n = e.target.name, F = form.elements;
  if (n === 'finish') renderSwatches();
  // derin uç hiçbir zaman sığ uçtan sığ olamaz: hangisi oynatılırsa diğeri onu izler
  if (n === 'dmin' && +F.dmin.value > +F.dmax.value) F.dmax.value = F.dmin.value;
  if (n === 'dmax' && +F.dmax.value < +F.dmin.value) F.dmin.value = Math.max(+F.dmin.min, +F.dmax.value);
  schedule();
});
form.addEventListener('change', e => {
  if (e.target.name === 'finish') renderSwatches(); schedule();
  if (!/^l[A-Z]/.test(e.target.name || e.target.id || '')) setPreset(null); // seçim değişti: görsel artık tasarımı göstermiyor, 3D'ye dön
});
// kaydırıcılara − / + düğmeleri (özellikle telefonda hassas ayar için)
$$('input[type=range]', form).forEach(r => {
  const wrap = document.createElement('div'); wrap.className = 'rng';
  const mk = (txt, dir, lbl) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'rng__b'; b.textContent = txt; b.setAttribute('aria-label', lbl);
    b.addEventListener('click', () => { if (dir > 0) r.stepUp(); else r.stepDown(); r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
    return b;
  };
  r.parentNode.insertBefore(wrap, r); wrap.append(mk('−', -1, 'Azalt'), r, mk('+', 1, 'Artır'));
});
$$('#presets .chip').forEach(b => b.addEventListener('click', () => {
  writeCfg(PRESETS[b.dataset.preset]); rebuild();
  if (world) { $$('.tbtn[data-view]').forEach(x => x.classList.toggle('is-on', x.dataset.view === 'persp')); setView('persp'); }
  setPreset(b.dataset.preset, false);
}));
$$('.step').forEach(b => b.addEventListener('click', () => goStep(+b.dataset.step)));
$('#nextStep').addEventListener('click', () => goStep(step + 1));
$('#prevStep').addEventListener('click', () => goStep(step - 1));
$('#goQuote').addEventListener('click', () => goStep(4));
$$('.tbtn[data-view]').forEach(b => b.addEventListener('click', () => { $$('.tbtn[data-view]').forEach(x => x.classList.toggle('is-on', x === b)); showPhoto(false); setView(b.dataset.view); }));
$('#photoBtn').addEventListener('click', () => showPhoto(!$('#cfgPhoto').classList.contains('is-on')));
$('#photoTo3d').addEventListener('click', () => { showPhoto(false); $$('.tbtn[data-view]').forEach(x => x.classList.toggle('is-on', x.dataset.view === 'persp')); setView('persp'); });
$('#cfgPhotoImg').addEventListener('load', e => e.currentTarget.classList.add('is-loaded'));
$('#cfgPhotoImg').addEventListener('error', () => { $('#photoBtn').hidden = true; showPhoto(false); });
['dayNight', 'dimToggle'].forEach(id => $('#' + id).addEventListener('click', () => showPhoto(false)));
$('#dayNight').addEventListener('click', e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.querySelector('.dn-lbl').textContent = on ? 'Gündüz' : 'Gece'; world && world.setNight(on); });
$('#dimToggle').addEventListener('click', e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); world && world.setLabelsVisible(on); });
$('#shareBtn').addEventListener('click', async () => {
  const url = location.origin + location.pathname + '#cfg=' + encode(readCfg());
  history.replaceState(null, '', url);
  try { await navigator.clipboard.writeText(url); $('#formMsg').textContent = 'Tasarım bağlantısı kopyalandı. İstediğiniz kişiyle paylaşabilirsiniz.'; }
  catch { $('#formMsg').textContent = 'Bağlantı adres çubuğunda; oradan kopyalayabilirsiniz.'; }
});
form.addEventListener('submit', e => {
  e.preventDefault(); if (!validate()) return;
  const via = e.submitter?.dataset.send || 'wa', text = leadText();
  if (via === 'wa') window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  else location.href = `mailto:${MAIL}?subject=${encodeURIComponent('Havuz teklif talebi – ' + window.__bmkLast.code)}&body=${encodeURIComponent(text)}`;
  $('#formMsg').textContent = 'Teşekkürler! Talebiniz hazırlandı; gönderdikten sonra en kısa sürede sizi arayacağız.';
  try { window.dataLayer && window.dataLayer.push({ event: 'generate_lead', method: via, value: window.__bmkLast.pr.total }); } catch {}
});

/* ---------------- başlat ---------------- */
renderSwatches(); renderTones();
const fromHash = loadFromHash();
rebuild();
// açılıştaki varsayılan seçimler "Villa 8×4" şablonuyla aynı: gerçekçi görseli hazır tut
if (!fromHash) setPreset('villa', false);
if (fromHash) goStep(4);

/* ---------------- hero'daki hızlı fiyat çubuğu ---------------- */
const quickCfg = o => ({ ...PRESETS.villa, ...o });
window.bmkQuick = {
  quote(o) {
    const c = quickCfg(o); c.ex = new Set(c.ex);
    const g = geoOf(c), pr = priceOf(c, g, ledCountOf(c)), wk = weeks(c, g);
    const m = v => (v / 1e6).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const range = pr.high >= 1e6 ? `${m(pr.low)} – ${m(pr.high)} milyon ₺` : `${tlShort(pr.low)} – ${tlShort(pr.high)}`;
    return { range, area: Math.round(g.A), weeks: `${wk[0]}–${wk[1]} hafta` };
  },
  apply(o) { writeCfg(quickCfg(o)); rebuild(); goStep(0); }
};
document.dispatchEvent(new Event('bmk:quick'));
// 3D'yi bölüm görünür olmaya yaklaşınca başlat (ilk açılışı hızlı tutar)
const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { init3D(); io.disconnect(); } }, { rootMargin: '600px' });
io.observe($('#pool3d'));
if (fromHash) init3D();
