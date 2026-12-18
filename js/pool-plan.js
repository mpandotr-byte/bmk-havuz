// WebGL başlatılamadığında veya bağlantı kaybolduğunda aynı ölçekte üst görünüş.
import { outline, offsetPoly } from './pool-geo.js';
import { treads, ladderAnchor } from './pool-details.js';
import { FINISHES, COPING_TONES, LED_COLORS } from './pool-catalog.js';

export function createPlan(el) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  const stage = el.closest('.cfg__stage');
  stage.classList.add('is-plan');
  el.setAttribute('aria-label', 'Havuzun ölçekli üst görünümü');
  el.replaceChildren(canvas);
  stage.querySelector('.cfg__hint').textContent = 'Bu cihazda ölçekli plan görünümü kullanılıyor.';
  let config, labels = true, night = stage.querySelector('#dayNight').getAttribute('aria-pressed') === 'true';
  function draw() {
    if (!config || !el.clientWidth || !el.clientHeight) return;
    const c = config, w = el.clientWidth, h = el.clientHeight, dpr = Math.min(2, devicePixelRatio);
    canvas.width = w * dpr; canvas.height = h * dpr;
    const edge = c.system === 'overflow' ? .57 : .33;
    const pool = outline(c.shape, c.len, c.wid);
    const scale = Math.min((w - 54) / (c.len + 2 * (edge + c.deck)), (h - 158) / (c.wid + 2 * (edge + c.deck)));
    ctx.scale(dpr, dpr);
    ctx.fillStyle = night ? '#122631' : c.place === 'in' ? '#c2cbd0' : '#748462';
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2 - 6);
    function surface(points, color, stroke) {
      ctx.beginPath();
      points.forEach(([x, y]) => ctx.lineTo(x * scale, y * scale));
      ctx.closePath(); ctx.fillStyle = color; ctx.fill();
      ctx.strokeStyle = stroke; ctx.stroke();
    }
    const stone = COPING_TONES[c.coping].find(v => v.id === c.copingc).c;
    ctx.shadowBlur = 12; ctx.shadowColor = '#0004';
    surface(offsetPoly(pool, edge + c.deck), stone, '#1113');
    ctx.shadowBlur = 0;
    surface(offsetPoly(pool, edge), stone, '#45362655');
    if (c.system === 'overflow') surface(offsetPoly(pool,.24), '#dde4e6', '#748795');
    const tile = FINISHES[c.finish].colors.find(v => v.id === c.color).c[0];
    const water = ctx.createLinearGradient(-c.len * scale / 2, 0, c.len * scale / 2, 0);
    water.addColorStop(0, night && c.ex.has('led') ? LED_COLORS[c.ledc] : tile);
    water.addColorStop(1, night ? '#05243d' : '#137399');
    surface(pool, water, '#183844aa');
    ctx.save(); ctx.clip();
    ctx.strokeStyle = '#ffffff32';
    const spacing = Math.max(5, scale * (c.finish === 'p3366' ? .66 : .25));
    if (c.finish !== 'liner') {
      for (let i = 0; i < w; i += spacing) ctx.strokeRect(i - w/2, -h/2, spacing, h);
      for (let j = 0; j < h; j += spacing) ctx.strokeRect(-w/2, j - h/2, w, spacing);
    }
    ctx.strokeStyle = '#ffffffbb'; ctx.lineWidth = 1.3;
    const x = c.len * scale / 2, z = c.wid * scale / 2;
    if (c.steps === 'ladder') {
      const a = ladderAnchor(c, pool);
      ctx.translate(a.x * scale, a.z * scale); ctx.rotate(Math.atan2(a.tz,a.tx));
      for (let i = 1; i <= 4; i++) ctx.strokeRect(-.29*scale, 0, .58*scale, i*3);
    } else {
      for (const step of treads(c, pool)) surface(step.poly, '#ffffff18', '#ffffffaf');
    }
    ctx.restore();
    if (!labels) return;
    function tag(value, x, y) {
      ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
      const width = ctx.measureText(value).width + 16;
      ctx.fillStyle = '#0b2135ec'; ctx.fillRect(x-width/2, y-12, width, 24);
      ctx.fillStyle = 'white'; ctx.fillText(value, x, y+4);
    }
    tag(c.len.toLocaleString('tr-TR')+' m', 0, z+18);
    tag(c.wid.toLocaleString('tr-TR')+' m', Math.min(x+32, w/2-35), 0);
    tag('↓ '+c.dmax.toLocaleString('tr-TR')+' m', 0, -z-18);
  }
  if (window.ResizeObserver) new ResizeObserver(draw).observe(el);
  else window.addEventListener('resize', draw);
  return {
    build(c) { config = c; draw(); },
    setLabelsVisible(on) { if (labels !== on) { labels = on; draw(); } },
    setNight(on) { night = on; draw(); },
    setView() {},
  };
}
