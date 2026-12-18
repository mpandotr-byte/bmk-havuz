/* =====================================================================
   BMK Havuz — sayfa etkileşimleri ve animasyonlar
   ===================================================================== */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('#yr') && ($('#yr').textContent = new Date().getFullYear());

  /* ---------- açılış (loader) ---------- */
  var loader = $('#loader'), lf = $('#loaderFill'), lp = $('#loaderPct'), hero = $('.hero');
  var lg = $('#logoFill'), vid = $('#loaderVid'), heroImg = $('.hero__media img');
  var done = false, progress = 0, lastMove = performance.now(), fillStart = null;
  var fillDuration = reduce ? 600 : 2400;
  function finish() {
    if (done) return; done = true;
    document.documentElement.classList.add('is-loaded');
    loader && loader.classList.add('is-out');
    setTimeout(function () { hero && hero.classList.add('is-in'); }, 250);
    setTimeout(function () { loader && loader.remove(); }, 1400);
  }
  // Video engellenirse veya durursa aynı seviyeden devam et. Geç gelen video başa sarmasın.
  function startFill() {
    if (done || fillStart !== null) return;
    fillStart = performance.now() - progress * fillDuration;
    if (vid) vid.pause();
    if (lg) lg.classList.add(reduce ? 'is-full' : 'is-filling');
  }
  if (!vid || reduce) startFill();
  else {
    vid.muted = true;
    vid.playsInline = true;
    vid.playbackRate = 1.15;
    vid.addEventListener('error', startFill);
    vid.addEventListener('playing', function () {
      if (done || fillStart !== null) vid.pause();
    });
    var playLogo = vid.play();
    if (playLogo) playLogo.catch(startFill);
  }
  (function tick() {
    if (done) return;
    var now = performance.now();
    if (fillStart === null && progress < 1) {
      var position = vid.ended ? 1 : vid.currentTime / vid.duration;
      if (position > progress && vid.readyState >= 2) {
        if (!progress && lg) lg.classList.add('is-video');
        progress = Math.min(1, position);
        lastMove = now;
      } else if (now - lastMove >= 900) startFill();
    }
    if (fillStart !== null) {
      progress = Math.min(1, Math.max(progress, (now - fillStart) / fillDuration));
      if (lg && !reduce) lg.style.setProperty('--fill', (24 + progress * 73) + '%');
    }
    var ready = !heroImg || heroImg.complete;
    var p = Math.round((ready ? progress : Math.min(progress, .92)) * 100);
    if (lf) lf.style.transform = 'scaleX(' + p / 100 + ')'; if (lp) lp.textContent = p;
    if (p >= 100) return setTimeout(finish, 450);
    requestAnimationFrame(tick);
  })();
  setTimeout(finish, 6500); // güvenlik

  /* ---------- logo: en üste çık ve sayfayı yenile ---------- */
  $$('a.brand').forEach(function (b) {
    b.addEventListener('click', function (e) {
      e.preventDefault();
      try { history.scrollRestoration = 'manual'; history.replaceState(null, '', location.pathname + location.search); } catch (err) {}
      window.scrollTo(0, 0);
      location.reload();
    });
  });

  /* ---------- hero: hareketli arka plan (fotoğraf üstüne yumuşakça biner) ---------- */
  var hv = $('#heroVid');
  if (hv && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) && !(navigator.connection && navigator.connection.saveData)) {
    var hvStart = function () {
      if (hv.src) return;
      var small = window.innerWidth < 900, base = 'assets/hero/pool-loop' + (small ? '-960' : '-1920');
      hv.src = base + (hv.canPlayType('video/webm; codecs=vp9') ? '.webm' : '.mp4') + '?v=2';
      hv.addEventListener('playing', function () { hv.classList.add('is-on'); }, { once: true });
      var pr = hv.play(); if (pr && pr.catch) pr.catch(function () {});
    };
    setTimeout(hvStart, 4200); // açılış animasyonu bitsin, önce sayfa gelsin
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
      if (!hv.src) return; es[0].isIntersecting ? hv.play().catch(function () {}) : hv.pause();
    }).observe(hv);
  }

  /* ---------- hero: hızlı fiyat çubuğu ---------- */
  var hq = $('#heroQuick');
  if (hq) {
    var hqSel = function () {
      var o = {}; $$('.hq__opts', hq).forEach(function (g) { var b = $('.is-on', g); o[g.dataset.k] = b ? b.dataset.v : ''; });
      var sz = o.size.split('x'); return { len: +sz[0], wid: +sz[1], system: o.system, place: o.place };
    };
    var hqDraw = function () {
      if (!window.bmkQuick) return;
      try {
        var q = window.bmkQuick.quote(hqSel());
        $('#hqPrice').textContent = q.range;
        $('#hqMeta').textContent = q.area + ' m² su yüzeyi · ' + q.weeks + ' · betonarme, porselen, LED dahil';
        hq.classList.add('is-ready');
      } catch (e) { $('#hqPrice').textContent = 'Tasarlayıcıda hesaplayın'; }
    };
    hq.addEventListener('click', function (e) {
      var b = e.target.closest('.hq__opts button'); if (!b) return;
      $$('button', b.parentNode).forEach(function (x) { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', x === b); });
      hqDraw();
    });
    $$('.hq__opts button', hq).forEach(function (x) { x.setAttribute('aria-pressed', x.classList.contains('is-on')); });
    $('#hqGo').addEventListener('click', function () {
      try { window.bmkQuick && window.bmkQuick.apply(hqSel()); } catch (e) {}
      var t = $('#tasarla'); t && t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    document.addEventListener('bmk:quick', hqDraw); hqDraw();
    setTimeout(function () { if (!window.bmkQuick) $('#hqPrice').textContent = 'Tasarlayıcıda hesaplayın'; }, 9000);
  }

  /* ---------- hero başlığını kelimelere böl ---------- */
  var title = $('.hero__title');
  if (title) {
    var i = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (w) {
            if (!w) return;
            if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
            var o = document.createElement('span'); o.className = 'w';
            var inn = document.createElement('span'); inn.textContent = w; inn.style.setProperty('--i', i++);
            o.appendChild(inn); frag.appendChild(o);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    })(title);
    title.classList.add('split');
    $$('.hero .eyebrow, .hero__lead, .hero__actions, .hero__stats, .hq').forEach(function (el, k) { el.classList.add('fade-up'); el.style.setProperty('--d', (500 + k * 140) + 'ms'); });
  }

  /* ---------- menü ---------- */
  var nav = $('.nav'), lastY = 0;
  function onScroll() {
    var y = scrollY;
    nav.classList.toggle('is-solid', y > 40);
    nav.classList.toggle('is-hidden', y > 600 && y > lastY + 4 && !nav.classList.contains('is-open'));
    if (y < lastY - 4) nav.classList.remove('is-hidden');
    lastY = y;
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  var burger = $('.nav__burger');
  burger && burger.addEventListener('click', function () {
    var o = nav.classList.toggle('is-open'); burger.setAttribute('aria-expanded', o);
  });
  $$('.nav__links a').forEach(function (a) { a.addEventListener('click', function () { nav.classList.remove('is-open'); burger.setAttribute('aria-expanded', false); }); });
  // aktif bölüm
  var links = $$('.nav__links a');
  var secIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) links.forEach(function (a) { a.classList.toggle('is-cur', a.getAttribute('href') === '#' + e.target.id); }); });
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach(function (a) { var h = a.getAttribute('href'); var s = h.charAt(0) === '#' && $(h); s && secIO.observe(s); });

  /* ---------- kaydırınca belirme ---------- */
  var groups = [
    ['.sec-head', 0], ['.seg-card', 110], ['.climate__media', 0], ['.climate__txt > *', 90], ['.checks li', 90],
    ['.proc__list li', 100], ['.mt-row', 60], ['.faq__list details', 70], ['.faq__in > div:first-child', 0],
    ['.contact__txt > *', 80], ['.contact__map', 0], ['.cfg__app', 0], ['.flow', 0], ['.proj__more', 0], ['.foot__in > *', 80]
  ];
  groups.forEach(function (g) {
    $$(g[0]).forEach(function (el, k) {
      el.classList.add('rv'); el.style.setProperty('--d', (k % 6) * g[1] + 'ms');
    });
  });
  $$('.climate__media img, .seg-card img').forEach(function (el) { el.classList.add('rv-img'); });
  var rvIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); rvIO.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
  $$('.rv, .rv-img').forEach(function (el) { rvIO.observe(el); });

  /* ---------- sayaçlar ---------- */
  var cIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return; cIO.unobserve(e.target);
      var el = e.target, to = +el.dataset.count, s = performance.now();
      if (reduce) return;
      (function f() { var k = Math.min(1, (performance.now() - s) / 1800), v = Math.round(to * (1 - Math.pow(1 - k, 4))); el.textContent = v; if (k < 1) requestAnimationFrame(f); })();
    });
  });
  $$('[data-count]').forEach(function (el) { el.textContent = '0'; cIO.observe(el); });

  /* ---------- paralaks ---------- */
  var para = $$('.hero__media img, .hero__vid, .climate__media img');
  var ticking = false;
  function parallax() {
    ticking = false;
    para.forEach(function (img) {
      var r = img.parentElement.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      var k = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      img.style.translate = '0 ' + (k * -40).toFixed(1) + 'px';
    });
  }
  if (!reduce) addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(parallax); } }, { passive: true });

  /* ---------- buton ışık efekti ---------- */
  document.addEventListener('pointermove', function (e) {
    var b = e.target.closest && e.target.closest('.btn'); if (!b) return;
    var r = b.getBoundingClientRect(); b.style.setProperty('--mx', (e.clientX - r.left) + 'px'); b.style.setProperty('--my', (e.clientY - r.top) + 'px');
  });

  /* ---------- hizmetler 3D karusel ---------- */
  var flow = $('#flow');
  if (flow) {
    var cards = $$('.fcard', flow), dots = $('.flow__dots', flow), cur = 0, timer;
    cards.forEach(function (c, k) {
      var d = document.createElement('button'); d.type = 'button'; d.setAttribute('aria-label', (k + 1) + '. hizmet'); d.addEventListener('click', function () { go(k); }); dots.appendChild(d);
      c.addEventListener('click', function (e) { if (k !== cur) { e.preventDefault(); go(k); } });
    });
    function layout() {
      var w = flow.clientWidth, cw = cards[0].offsetWidth, gap = Math.min(cw * .78, w * .34);
      cards.forEach(function (c, k) {
        var o = k - cur, n = cards.length; if (o > n / 2) o -= n; if (o < -n / 2) o += n;
        var a = Math.abs(o);
        c.style.transform = 'translateX(' + (o * gap) + 'px) translateZ(' + (-a * 160) + 'px) rotateY(' + (-o * 28) + 'deg) scale(' + (1 - a * .06) + ')';
        c.style.opacity = a > 2 ? 0 : 1 - a * .25; c.style.zIndex = 10 - a;
        c.classList.toggle('is-cur', o === 0); c.style.pointerEvents = a > 2 ? 'none' : 'auto';
      });
      $$('button', dots).forEach(function (d, k) { d.classList.toggle('is-on', k === cur); });
    }
    function go(k) { cur = (k + cards.length) % cards.length; layout(); restart(); }
    function restart() { clearInterval(timer); if (!reduce) timer = setInterval(function () { go(cur + 1); }, 5200); }
    $$('.flow__btn', flow).forEach(function (b) { b.addEventListener('click', function () { go(cur + +b.dataset.dir); }); });
    var sx = null;
    flow.addEventListener('pointerdown', function (e) { sx = e.clientX; });
    flow.addEventListener('pointerup', function (e) { if (sx !== null && Math.abs(e.clientX - sx) > 40) go(cur + (e.clientX < sx ? 1 : -1)); sx = null; });
    flow.addEventListener('mouseenter', function () { clearInterval(timer); });
    flow.addEventListener('mouseleave', restart);
    addEventListener('resize', layout); layout(); restart();
  }

  /* ---------- proje galerisi ---------- */
  var U = 'https://bmkhavuz.com/wp-content/uploads/2025/01/';
  var P = [
    ['9-1536x1536.jpg', 'villa', 'Villa havuzu', 'Sivas · gün batımı', 'big'],
    ['1-4-1536x1536.jpg', 'public', 'Yarı olimpik havuz', 'GSB “Yüzme Bilmeyen Kalmasın” · 2022', 'tall'],
    ['IMG_6701-1536x1536.jpg', 'villa', 'Yüzme havuzu projesi', 'Serapool 33×66 Marin · Merkez/Sivas · 2024'],
    ['7-1-1536x1536.jpg', 'villa', 'LED aydınlatmalı havuz', 'Gece görünümü · Sivas'],
    ['IMG_7056-1536x1536.jpg', 'indoor', 'Kapalı havuz', 'Cam mozaik · mermer · 2024', 'tall'],
    ['5-3-1536x1536.jpg', 'villa', 'Villa havuzu', 'Liner · traverten · Zara/Sivas'],
    ['4-3-1536x1536.jpg', 'deco', 'Süs havuzu', 'Fıskiyeli · 12×25 porselen · Sivas'],
    ['3-1-1536x1536.jpg', 'public', 'Kulvarlı eğitim havuzu', 'Kapalı · çelik çatı'],
    ['7-1536x1536.jpg', 'indoor', 'Kapalı villa havuzu', 'Doğal taş duvar · Sivas'],
    ['1-7-1536x1536.jpg', 'villa', 'Bahçe havuzu', 'Taşmalı · porselen'],
    ['8-1-1536x1536.jpg', 'deco', 'Biyolojik gölet', 'Liner · Konya · 2022', 'big'],
    ['1-8-1536x1536.jpg', 'public', 'Açık yüzme havuzu', 'Kulvarlı · tutamak ve ızgara'],
    ['5-2-1536x1536.jpg', 'indoor', 'Kapalı havuz', 'Geniş basamak girişli'],
    ['4-2-1536x1536.jpg', 'villa', 'Traverten çevreli havuz', 'Yıldızeli/Sivas · 2021'],
    ['2-5-1536x1536.jpg', 'indoor', 'Spa havuzu', 'Cam mozaik · Sivas'],
    ['6-1536x1536.jpg', 'villa', 'Site havuzu', 'Pergolalı dinlenme alanı']
  ];
  var gal = $('#gallery');
  if (gal) {
    gal.innerHTML = P.map(function (p, k) {
      return '<figure class="g-item rv ' + (p[4] ? 'is-' + p[4] : '') + '" data-cat="' + p[1] + '" data-k="' + k + '" tabindex="0" style="--d:' + (k % 4) * 80 + 'ms"><img src="' + U + p[0] + '" alt="' + p[2] + ' – ' + p[3] + '" loading="lazy"><figcaption><b>' + p[2] + '</b>' + p[3] + '</figcaption></figure>';
    }).join('');
    $$('.g-item', gal).forEach(function (el) { rvIO.observe(el); });
    $$('.fbtn').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.fbtn').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        var f = b.dataset.f;
        $$('.g-item', gal).forEach(function (el) { var show = f === 'all' || el.dataset.cat === f; el.classList.toggle('is-out', !show); if (show) { el.classList.remove('is-in'); requestAnimationFrame(function () { el.classList.add('is-in'); }); } });
      });
    });
    // lightbox
    var lb = document.createElement('div'); lb.className = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true');
    lb.innerHTML = '<button class="lb-x" aria-label="Kapat">✕</button><button class="lb-prev" aria-label="Önceki">←</button><div><img alt=""><p></p></div><button class="lb-next" aria-label="Sonraki">→</button>';
    document.body.appendChild(lb);
    var li = 0;
    function vis() { return $$('.g-item:not(.is-out)', gal); }
    function show(k) { var v = vis(); li = (k + v.length) % v.length; var el = v[li], p = P[+el.dataset.k]; $('img', lb).src = U + p[0]; $('img', lb).alt = p[2]; $('p', lb).textContent = p[2] + ' — ' + p[3]; }
    gal.addEventListener('click', function (e) { var f = e.target.closest('.g-item'); if (!f) return; show(vis().indexOf(f)); lb.classList.add('is-on'); $('.lb-x', lb).focus(); });
    gal.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.classList.contains('g-item')) e.target.click(); });
    $('.lb-x', lb).addEventListener('click', function () { lb.classList.remove('is-on'); });
    $('.lb-prev', lb).addEventListener('click', function () { show(li - 1); });
    $('.lb-next', lb).addEventListener('click', function () { show(li + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) lb.classList.remove('is-on'); });
    addEventListener('keydown', function (e) { if (!lb.classList.contains('is-on')) return; if (e.key === 'Escape') lb.classList.remove('is-on'); if (e.key === 'ArrowLeft') show(li - 1); if (e.key === 'ArrowRight') show(li + 1); });
  }

  /* ---------- görsel yüklenemezse zarif yedek ---------- */
  document.addEventListener('error', function (e) {
    if (e.target.tagName === 'IMG') { e.target.style.opacity = 0; e.target.parentElement && e.target.parentElement.classList.add('img-fallback'); }
  }, true);
})();
