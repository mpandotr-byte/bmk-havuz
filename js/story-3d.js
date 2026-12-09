// =====================================================================
// BMK Havuz — kaydırmalı inşa hikâyesi
// Sayfa aşağı kaydırıldıkça 3D havuz sıfırdan inşa edilir:
// 01 Kazı → 02 Betonarme → 03 Kaplama → 04 Su → 05 Işık & teslim
// =====================================================================
import * as THREE from 'three';
import { PoolWorld } from './pool-engine.js?v=15';

const sec = document.querySelector('#insa');
const el = document.querySelector('#story3d');
if (sec && el) start();

function start() {
  let world;
  try { world = new PoolWorld(el, { house: true }); } catch { sec.classList.add('no-3d'); return; }
  const cfg = { shape: 'rect', len: 10, wid: 4.5, dmin: 1.2, dmax: 1.7, place: 'out', build: 'concrete', system: 'overflow', steps: 'wide',
    finish: 'p3366', color: 'white', coping: 'travertine', deck: 2.2, ex: new Set(['led', 'fall', 'heat']), ledc: 'blue' };
  world.build(cfg);
  const M = world.mats, S = world.shell;
  const dirtWall = new THREE.MeshStandardMaterial({ map: M.dirt.map, roughness: 1, side: THREE.DoubleSide });
  S.cFloor.visible = S.cWall.visible = true;

  // demir donatı ağı
  const L = cfg.len, W = cfg.wid, pts = [], step = .3;
  const dAt = x => -(cfg.dmin + (cfg.dmax - cfg.dmin) * ((x + L / 2) / L));
  for (let x = -L / 2; x <= L / 2 + 1e-3; x += step) pts.push(x, dAt(x) + .03, -W / 2, x, dAt(x) + .03, W / 2);
  for (let z = -W / 2; z <= W / 2 + 1e-3; z += step) for (let x = -L / 2; x < L / 2 - 1e-3; x += step) pts.push(x, dAt(x) + .03, z, x + step, dAt(x + step) + .03, z);
  for (let y = -.1; y > -cfg.dmax; y -= step) { pts.push(-L / 2 + .02, y, -W / 2, L / 2 - .02, y, -W / 2, -L / 2 + .02, y, W / 2, L / 2 - .02, y, W / 2); }
  for (let x = -L / 2; x <= L / 2 + 1e-3; x += step) { pts.push(x, 0, -W / 2 + .02, x, dAt(x), -W / 2 + .02, x, 0, W / 2 - .02, x, dAt(x), W / 2 - .02); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const rebarMat = new THREE.LineBasicMaterial({ color: '#B4622D', transparent: true, opacity: 0 });
  const rebar = new THREE.LineSegments(rg, rebarMat); world.group.add(rebar);
  // toprak yığını
  const mound = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.6, 9, 1), M.dirt); mound.position.set(L / 2 + 6, 0, 3.5); mound.castShadow = true; world.group.add(mound);

  const slides = [...sec.querySelectorAll('.story__slide')];
  const rail = [...sec.querySelectorAll('.story__rail li')];
  const pctEl = sec.querySelector('#storyPct');
  const fill = sec.querySelector('.story__fill');
  let target = 0, prog = 0, visible = false, lastIdx = -1;

  const clamp01 = v => Math.max(0, Math.min(1, v));
  const ease = t => t * t * (3 - 2 * t);
  function onScroll() {
    const r = sec.getBoundingClientRect(), total = r.height - innerHeight;
    target = clamp01(-r.top / total);
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(sec);
  new ResizeObserver(() => world.resize()).observe(el);
  rail.forEach((li, i) => li.addEventListener('click', () => {
    const r = sec.getBoundingClientRect(), total = r.height - innerHeight;
    scrollTo({ top: scrollY + r.top + total * ((i + .55) / 5), behavior: 'smooth' });
  }));

  function apply(p) {
    const s = p * 5;
    const f = i => clamp01(s - i); // her aşamanın 0..1 ilerlemesi
    const dig = ease(f(0)), con = ease(f(1)), til = ease(f(2)), wat = ease(f(3)), lit = ease(f(4));

    // 01 kazı — çukur derinleşir
    const dd = Math.max(.04, dig);
    S.cFloor.scale.y = S.cWall.scale.y = dd;
    const concreteOn = con > .02;
    S.cFloor.material = S.cWall.material = concreteOn ? M.concrete : dirtWall;
    world.pit.visible = til < .6;
    mound.scale.setScalar(Math.max(.001, dig * (1 - con)));
    mound.visible = dig * (1 - con) > .01;
    // 02 betonarme — demir görünür, sonra betonla kapanır
    rebarMat.opacity = Math.sin(Math.PI * clamp01(s - .75) / 1.25 * (s < 2 ? 1 : 0)) * .95;
    rebar.visible = rebarMat.opacity > .01;
    // 03 kaplama — fayans ve çevre taşları
    const tm = world.tileMat; tm.opacity = til; tm.transparent = til < .999; tm.depthWrite = til > .5;
    S.floor.visible = S.wall.visible = til > .01;
    world.decor.forEach(m => { if (m !== world.fall) m.visible = til > .5; });
    world.surround.forEach(m => { m.visible = til > .02; m.position.y = (til - 1) * .45; });
    world.group.children.forEach(o => { if (o.userData.isStep === undefined && o.geometry && o.geometry.type === 'BoxGeometry' && o.material === tm) o.visible = til > .3; });
    // 04 su
    world.water.visible = wat > .01;
    world.water.position.y = THREE.MathUtils.lerp(-cfg.dmax + .05, world.waterY, wat);
    world.waterU.uOpacity.value = .6 + .24 * wat;
    world.caustics.visible = wat > .2; world.causticU.uAmt.value = wat;
    if (world.fall) world.fall.visible = wat > .9;
    // 05 ışık
    world.night = world.nightTarget = lit * .92; world.applyNight(true);
    { const k = Math.max(.001, ease(clamp01((s - 3.6) / .8))); world.loungers.children.forEach(c => c.scale.setScalar(k)); }
    world.loungers.visible = s > 3.6;

    // kamera yolu
    const asp = world.camera.aspect, zk = asp < 1.1 ? Math.pow(1.1 / asp, .8) : 1; // dikey ekranlarda uzaklaş
    const a = -.95 + p * 1.75, R = THREE.MathUtils.lerp(17, 12.5, p) * zk, h = THREE.MathUtils.lerp(12.5, 5.2, ease(p)) * (1 + (zk - 1) * .8);
    world.camera.position.set(Math.sin(a) * R, h, Math.cos(a) * R);
    world.camera.lookAt(0, THREE.MathUtils.lerp(-1.2, -.2, p), 0);

    // arayüz
    const idx = Math.min(4, Math.floor(s));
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
    prog += (target - prog) * .09;
    apply(prog);
    world.tick();
  }
  window.__bmkStory = p => { target = prog = p; apply(p); world.tick(); }; // test/önizleme yardımcısı
  apply(0); world.tick(); loop();
  sec.classList.add('is-ready');
}
