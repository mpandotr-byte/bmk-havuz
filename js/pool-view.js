import { Spherical, OrbitControls, CSS2DObject, CSS2DRenderer } from './vendor/three-r170.js';
import { PoolWorld } from './pool-engine.js?v=20';
import { captureShape, beginMorph } from './pool-morph.js?v=3';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, a, b) => Math.max(a, Math.min(x, b));

// Açılar yalnızca görünüm düğmeleriyle seçilir. Fareyle dönerken lens,
// yörünge yarıçapı ve bakış noktası sabit kalır.
const directions={persp:[.27,.96],top:[0,.0001],eye:[1.47,1.385]};

// Varsayılan açının dört köşesine göre bir kez mesafe seç. Şeklin uçları,
// imleç ve anlık kamera açısı bu hesaba katılmaz.
function viewDistance(len,wid,pose,halfW,halfH) {
  const [theta,phi]=pose;
  const sn=Math.sin(theta), cs=Math.cos(theta);
  let distance=0;
  for(const x of [-len/2,len/2]) for(const z of [-wid/2,wid/2]) {
    const along=x*sn+z*cs;
    const horizontal=Math.abs(x*cs-z*sn)/halfW;
    const vertical=Math.abs(along*Math.cos(phi))/halfH;
    distance=Math.max(distance,along*Math.sin(phi)+Math.max(horizontal,vertical));
  }
  return Math.max(distance,Math.hypot(len,wid)*1.24);
}

export function framePool(camera,orbit,cfg,framing,width,height) {
  if(!width || !height) return;
  const compact=width<=600, top=compact?61:72, bottom=compact?64:103;
  const aspect=width/height;
  // Varsayılan yakınlıkta yatay görüş 56 dereceyi geçmez.
  const tangent=Math.min(Math.tan(17*Math.PI/180),Math.tan(28*Math.PI/180)/aspect);
  const halfW=tangent*aspect*Math.max(.4,1-(compact?42:74)/width);
  const halfH=tangent*Math.max(.39,1-(top+bottom)/height);
  const distance=framing.reduce((total,weight,i)=>weight===0?total:
    total+weight*viewDistance(cfg.len,cfg.wid,poses[i],halfW,halfH),0);
  camera.position.setFromSphericalCoords(distance,orbit.phi,orbit.theta);
  camera.lookAt(0,0,0);
  // Alt bilgi şeridine küçük, sabit bir pay bırak. Lens eksenini kaydırma.
  camera.rotateX(-Math.atan(tangent*((bottom-top)/height+.038)));
  const fov=2*Math.atan(tangent)*180/Math.PI, zoom=10/orbit.radius;
  if(camera.fov!==fov || camera.aspect!==aspect || Math.abs(camera.zoom-zoom)>1e-8) {
    camera.fov=fov;
    camera.aspect=aspect;
    camera.zoom=zoom;
    camera.updateProjectionMatrix();
  }
}
const poses=Object.values(directions);

export function createViewer(el, onFailure) {
  const world = new PoolWorld(el, { labels: CSS2DObject, umbrella: false, rich: true, adaptive: !/q=max/.test(location.search) });
  const { renderer } = world, canvas = renderer.domElement;
  const camera=world.camera, input=camera.clone(), orbit=new Spherical();
  const loading = el.querySelector('#cfgLoading');
  const labels = world.labelRenderer = new CSS2DRenderer();
  labels.domElement.className = 'pool-dimensions';
  el.append(labels.domElement);
  // Sayfayı kaydırırken havuzun yanlışlıkla yakınlaşmasını önle.
  canvas.addEventListener('wheel', e => {
    if (!e.ctrlKey && !e.metaKey) e.stopImmediatePropagation();
  }, { capture: true, passive: true });
  const controls = new OrbitControls(input, canvas);
  controls.minDistance=5; controls.maxDistance=12.5;
  controls.enableDamping = true;
  controls.dampingFactor = .12;
  controls.enablePan = false;
  controls.maxPolarAngle = 1.39;
  controls.rotateSpeed = .48;
  controls.zoomSpeed = .65;
  let view = document.querySelector('.tbtn[data-view].is-on')?.dataset.view || 'persp';
  const framing=[1,0,0];
  let animation, frameId, queued, lastBuild = 0, visible = true, stopped = false;
  let showLabels = true, morph;
  controls.addEventListener('start', () => { animation = null; refreshVisibility(); });

  function fit(instant) {
    const [theta,phi]=directions[view];
    const weights=poses.map(p=>Number(p===directions[view]));
    animation=null;
    if(instant || motion.matches) {
      input.position.setFromSphericalCoords(10,phi,theta);
      framing.splice(0,3,...weights);
    } else {
      const from=new Spherical().setFromVector3(input.position);
      const turn=theta-from.theta;
      const to=new Spherical(10,phi,from.theta+Math.atan2(Math.sin(turn),Math.cos(turn)));
      animation={from,to,previous:framing.slice(),weights,start:performance.now(),duration:700};
    }
  }
  fit(true);
  function resize() {
    world.resize();
    refreshVisibility();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(el);
  // Hızlı kaydırma ve yapışkan yerleşim aynı turda birden fazla kayıt üretebilir.
  function refreshVisibility() {
    const rect = el.getBoundingClientRect();
    visible = rect.bottom > -100 && rect.top < innerHeight + 100;
    if (visible) wake();
  }
  const observer = new IntersectionObserver(refreshVisibility, { rootMargin: '100px' });
  observer.observe(el);
  function wake() {
    if (!frameId && !stopped && visible && !document.hidden) frameId = requestAnimationFrame(render);
  }
  document.addEventListener('visibilitychange', refreshVisibility);
  function lost(event) {
    event.preventDefault();
    onFailure(new Error('WebGL bağlantısı kesildi.'));
  }
  canvas.addEventListener('webglcontextlost', lost);

  function progress(now, transition) {
    const t=motion.matches?1:clamp((now-transition.start)/transition.duration,0,1);
    return t*t*(3-2*t);
  }

  function render(now) {
    frameId = 0;
    if (stopped || !visible || document.hidden) return;
    try {
      if (queued && (!queued.sliding || now-lastBuild>=100)) {
        const {config,sliding}=queued;
        const old=world.cfg;
        const formChanged=old && old.shape!==config.shape;
        const animate=old && !motion.matches && (morph || formChanged || sliding);
        const source=animate && captureShape(world,morph);
        morph?.finish(); morph=null;
        queued=null; lastBuild=now;
        world.build(config,!motion.matches);
        world.setLabelsVisible(showLabels);
        const duration=formChanged?840:sliding?240:540;
        if(animate) {
          morph=beginMorph(world,source);
          morph.start=performance.now(); morph.duration=duration;
        }

        if(!old) loading?.classList.add('is-done');
      }
      if(morph) {
        const k=progress(now,morph);
        morph.move(k);
        if(k===1){morph.finish();morph=null;}
      }
      if(animation) {
        const k=progress(now,animation);
        const {from,to}=animation;
        for(const key of ['radius','phi','theta']) orbit[key]=from[key]+(to[key]-from[key])*k;
        input.position.setFromSpherical(orbit);
        for(let i=0;i<3;i++) framing[i]=animation.previous[i]*(1-k)+animation.weights[i]*k;
        if(k===1) animation=null;
      }
      controls.update();
      orbit.setFromVector3(input.position);
      framePool(camera,orbit,morph?.state.cfg||world.cfg,framing,el.clientWidth,el.clientHeight);
      // Büyük havuzlarda uzun kamera mesafesi suyu sis içinde bırakmasın.
      const fog=world.scene.fog;
      fog.near=Math.max(35,camera.position.length()+8);
      fog.far=fog.near+60;
      world.tick();
      wake();
    } catch (error) { onFailure(error); }
  }
  return {
    build(config, initial) {
      const old = world.cfg;
      const sliding = old && ['len','wid','deck','dmin','dmax'].some(k => old[k] !== config[k]);
      queued = { config, sliding: !initial && sliding };
      refreshVisibility();
    },
    setView(key) { view = key; fit(false); refreshVisibility(); },
    setNight(on, instant) {
      world.setNight(on);
      refreshVisibility();
      if (instant || motion.matches) { world.night = world.nightTarget; world.applyNight(true); }
    },
    setLabelsVisible(on) { showLabels = on; world.setLabelsVisible(on); if (!visible) refreshVisibility(); },
    dispose() {
      stopped = true;
      cancelAnimationFrame(frameId);
      canvas.removeEventListener('webglcontextlost', lost);
      document.removeEventListener('visibilitychange', refreshVisibility);
      observer.disconnect(); resizeObserver.disconnect();
      morph?.finish();
      controls.dispose(); renderer.dispose();
    },
  };
}
