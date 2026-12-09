// =====================================================================
// BMK Havuz — kaydırmalı inşa hikâyesi (foto-gerçekçi video)
// Sayfa aşağı kaydırıldıkça video kare kare ilerler:
// 01 Kazı → 02 Betonarme → 03 Kaplama → 04 Su → 05 Işık & teslim
// Her aşama CLIP saniyelik bir geçiştir; kareler kaydırma konumuna bağlıdır.
// (Eski 3D sürüm: js/story-3d.js)
// =====================================================================
const sec = document.querySelector('#insa');
const el = document.querySelector('#story3d');
if (sec && el) start();

function start() {
  const STAGES = 5, CLIP = 5.2;            // 5 geçiş, her biri 5,2 sn
  const small = matchMedia('(max-width: 820px)').matches;
  const base = 'assets/story/';
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.disablePictureInPicture = true;
  v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
  v.poster = base + 'poster.jpg';
  v.className = 'story__video';
  el.appendChild(v);
  v.addEventListener('error', () => sec.classList.add('no-3d'));
  // Video tümüyle indirilip bellekten oynatılır: kare atlamak için sunucunun
  // "Range" desteğine gerek kalmaz ve kaydırırken takılma olmaz.
  const url = base + (small ? 'story-960.mp4' : 'story-1600.mp4');
  let asked = false;
  function fetchVideo() {
    if (asked) return; asked = true;
    fetch(url).then(r => r.ok ? r.blob() : Promise.reject(r.status))
      .then(b => { v.src = URL.createObjectURL(b); })
      .catch(() => { v.src = url; });
  }
  const idle = window.requestIdleCallback || (f => setTimeout(f, 1200));
  if (document.readyState === 'complete') idle(fetchVideo); else addEventListener('load', () => idle(fetchVideo));

  const slides = [...sec.querySelectorAll('.story__slide')];
  const rail = [...sec.querySelectorAll('.story__rail li')];
  const pctEl = sec.querySelector('#storyPct');
  const fill = sec.querySelector('.story__fill');
  let target = 0, prog = 0, visible = false, lastIdx = -1, lastT = -1;

  const clamp01 = x => Math.max(0, Math.min(1, x));
  const ease = t => t * t * (3 - 2 * t);
  function onScroll() {
    const r = sec.getBoundingClientRect(), total = r.height - innerHeight;
    target = clamp01(-r.top / total);
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) fetchVideo(); }, { rootMargin: '50% 0px' }).observe(sec);
  rail.forEach((li, i) => li.addEventListener('click', () => {
    const r = sec.getBoundingClientRect(), total = r.height - innerHeight;
    scrollTo({ top: scrollY + r.top + total * ((i + .92) / STAGES), behavior: 'smooth' });
  }));

  // kaydırma ilerlemesi → video zamanı. Her aşamanın başında ve sonunda kısa bir duraklama var.
  function timeAt(p) {
    const s = p * STAGES, i = Math.min(STAGES - 1, Math.floor(s)), f = s - i;
    const k = ease(clamp01((f - .06) / .84));
    return Math.min((i + k) * CLIP, STAGES * CLIP - .05);
  }

  function apply(p) {
    const t = timeAt(p);
    if (Math.abs(t - lastT) > .015 && v.readyState >= 1 && !v.seeking) { v.currentTime = t; lastT = t; }
    const idx = Math.min(STAGES - 1, Math.floor(p * STAGES));
    if (idx !== lastIdx) {
      slides.forEach((sl, i) => sl.classList.toggle('is-on', i === idx));
      rail.forEach((li, i) => { li.classList.toggle('is-on', i === idx); li.classList.toggle('is-done', i < idx); });
      lastIdx = idx;
    }
    pctEl.textContent = Math.round(p * 100);
    fill.style.transform = `scaleY(${p})`;
  }

  function loop() {
    requestAnimationFrame(loop);
    if (!visible || document.hidden) return;
    prog += (target - prog) * .1;
    apply(prog);
  }
  v.addEventListener('loadedmetadata', () => { lastT = -1; apply(prog); });
  v.addEventListener('seeked', () => { if (Math.abs(timeAt(prog) - lastT) > .015) apply(prog); });
  window.__bmkStory = p => { target = prog = p; apply(p); }; // test/önizleme yardımcısı
  apply(0); loop();
  sec.classList.add('is-ready');
}
