import { BufferGeometry, BufferAttribute, DynamicDrawUsage, Vector2, ShapeUtils, MathUtils } from './vendor/three-r170.js';
import { treads, ladderAnchor, exposedEdges } from './pool-details.js?v=2';

const { lerp } = MathUtils;

// Her köşe kendi yerini korur. Özellikle L'nin iç köşesi karşı formun
// sağ alt köşesine gider. Eğrilerdeki bütün örnekleri iki tarafta da tut.
function knots(shape,n) {
  if (shape==='rect') return [0,.25,.50,.75];
  if (shape==='lshape') return [0,.25,.38,.5,.66,.75];
  if (shape==='free') return Array.from({length:n},(_,i)=>.375+i/n);
  // İki yarım daire arasında düz kenar yoksa çakışan iki uç zaten çıkarıldı.
  if (n===56) return Array.from({length:n},(_,i)=>.125+i/n);
  return Array.from({length:n},(_,i)=>.1875+Math.floor(i/29)*.5+(i%29)*.375/28);
}

export function profile(c,rings) {
  const times=knots(c.shape,rings[0].length);
  const order=times.map((t,i)=>({t:t%1,i})).sort((a,b)=>a.t-b.t);
  return {times:order.map(v=>v.t), rings:rings.map(r=>order.map(v=>r[v.i]))};
}

function sample(source,times) {
  const keys=source.times, n=keys.length;
  return source.rings.map(ring=>times.map(t=>{
    const hi=keys.findIndex(k=>k>=t);
    const b=hi<0?0:hi, a=(b+n-1)%n;
    const start=keys[a]-(hi===0?1:0), end=keys[b]+(hi<0?1:0);
    return ring[a].clone().lerp(ring[b],(t-start)/(end-start));
  }));
}

export function interpolateProfiles(from,to) {
  const times=[...new Set([...from.times,...to.times])].sort((a,b)=>a-b);
  const a=sample(from,times), b=sample(to,times);
  const rings=a.map(r=>r.map(()=>new Vector2()));
  return k=>{
    rings.forEach((ring,j)=>ring.forEach((v,i)=>v.lerpVectors(a[j][i],b[j][i],k)));
    return {times,rings};
  };
}

// Geçiş süresince her yüzeyin aynı GPU tamponunu yenile. İçbükey şekillerde
// yalnızca üçgen bağlantıları değişir. Bitişte asıl geometriye geri dön.
function movingMesh(mesh,size,restore) {
  const original=mesh.geometry, geo=new BufferGeometry();
  const position=new BufferAttribute(new Float32Array(size*3),3).setUsage(DynamicDrawUsage);
  const uv=new BufferAttribute(new Float32Array(size*2),2).setUsage(DynamicDrawUsage);
  const index=new BufferAttribute(new Uint16Array(size*3+6),1).setUsage(DynamicDrawUsage);
  geo.setAttribute('position',position);geo.setAttribute('uv',uv);geo.setIndex(index);
  mesh.geometry=geo; mesh.frustumCulled=false;
  restore.push(()=>{mesh.geometry=original;mesh.frustumCulled=true;geo.dispose();});
  function update(n) {
    geo.setDrawRange(0,n);
    index.array.fill(0,n);
    index.needsUpdate=position.needsUpdate=uv.needsUpdate=true;
    geo.computeVertexNormals();
    geo.boundingSphere=null;
  }
  return {
    flat(path,y,faces,outer=[]) {
      let i=0, j=0;
      for(const ring of [outer,path]) for(const p of ring) {
        position.setXYZ(i,p.x,y(p.x),p.y);uv.setXY(i++,p.x,p.y);
      }
      for(const [a,b,c] of faces) {
        index.array[j++]=a;index.array[j++]=c;index.array[j++]=b;
      }
      update(j);
    },
    wall(path,top,bottom,other=path,repeat=1,edges) {
      let u=0, j=0;
      for(let i=0;i<=path.length;i++) {
        const k=i%path.length, a=path[k], b=other[k], v=i*2;
        if(i) u+=a.distanceTo(path[i-1])/repeat;
        position.setXYZ(v,a.x,top(a.x),a.y);position.setXYZ(v+1,b.x,bottom(b.x),b.y);
        uv.setXY(v,u,top(a.x));uv.setXY(v+1,u,bottom(b.x));
        if(i<path.length && (!edges || edges[i])) {
          index.array[j++]=v;index.array[j++]=v+1;index.array[j++]=v+2;
          index.array[j++]=v+1;index.array[j++]=v+3;index.array[j++]=v+2;
        }
      }
      update(j);
    }
  };
}

const rect=(x0,x1,z0,z1)=>[new Vector2(x0,z0),new Vector2(x1,z0),new Vector2(x1,z1),new Vector2(x0,z1)];
const lawn=rect(-60,60,-60,60);

export function beginMorph(world,source) {
  const target=world.cfg;
  const blend=interpolateProfiles(source.profile,profile(target,world.rings));
  const n=blend(0).times.length;
  const restore=[];
  const surface=(mesh,cap=n)=>movingMesh(mesh,cap,restore);
  const strip=mesh=>surface(mesh,2*(n+1));
  const floor=surface(world.shell.floor),wall=strip(world.shell.wall);
  const water=surface(world.water),caustics=surface(world.caustics);
  const [rim,inside,outside,deck]=world.surround;
  const coping=surface(rim,2*n),lip=strip(inside),edge=strip(outside),paving=surface(deck,2*n);
  const ground=surface(world.ground,n+4);
  const hall=world.indoor && surface(world.hallFloor,n+4);
  const drain=world.grating && strip(world.grating);
  const stairs=world.stairs.map(([step,face])=>[surface(step,n+40),surface(face,2*(n+41))]);
  const endChair=world.loungers?.position.clone();
  const endWater=world.waterY, c={...target};
  const endLabels=world.labels.map(o=>o.position.clone());
  const atZero=()=>0, atRim=()=>.04;
  const startExtent=source.extent, endExtent=world.extent;
  const kLeg=Number(target.shape==='lshape');
  const startLeg=source.leg;
  const state={extent:endExtent?.clone()};
  const startedWithLanes=source.lanes??0;
  function move(k) {
    const current=blend(k);
    const [path,slot,border,outer]=current.rings;
    const gutter=drain ? slot : path;
    for (const key of ['len','wid','deck','dmin','dmax']) c[key]=lerp(source.cfg[key],target[key],k);
    const depth=x=>-lerp(c.dmin,c.dmax,MathUtils.clamp(.5+x/c.len,0,1));
    const waterY=lerp(source.waterY,endWater,k);
    world.water.position.y=world.waterY=waterY;
    const high=()=>target.system==='overflow'?-.03:-.06;
    const faces=ShapeUtils.triangulateShape(path,[]);
    floor.flat(path,depth,faces);
    caustics.flat(path,x=>depth(x)+.006,faces);
    water.flat(path,atZero,faces);
    wall.wall(path,high,depth);
    if(drain) drain.wall(path,high,high,gutter,.18);
    lip.wall(gutter,atRim,high);
    edge.wall(border,atRim,atZero);
    coping.flat(gutter,atRim,ShapeUtils.triangulateShape(border,[gutter]),border);
    paving.flat(border,atZero,ShapeUtils.triangulateShape(outer,[border]),outer);
    ground.flat(outer,()=>world.indoor?-.05:0,ShapeUtils.triangulateShape(lawn,[outer]),lawn);
    if(hall) {
      const bounds=rect(...world.hallRect);
      hall.flat(outer,atZero,ShapeUtils.triangulateShape(bounds,[outer]),bounds);
    }
    const points=path.map(p=>[p.x,p.y]);
    if(world.ladder) {
      const a=ladderAnchor(c,points);
      if(a) {world.ladder.position.set(a.x,0,a.z);world.ladder.rotation.y=-Math.atan2(a.tz,a.tx);}
    } else {
      const steps=treads(c,points,stairs.length);
      steps.forEach(({poly,y},i)=>{
        const line=poly.map(([x,z])=>new Vector2(x,z));
        stairs[i][0].flat(line,()=>y,ShapeUtils.triangulateShape(line,[]));
        stairs[i][1].wall(line,()=>y,steps[i+1]?()=>steps[i+1].y:depth,line,1,exposedEdges(poly,points));
      });
    }
    if(source.chair && world.loungers) world.loungers.position.lerpVectors(source.chair,endChair,k);
    if(startExtent) {
      state.extent.lerpVectors(startExtent,endExtent,k);
      world.positionGarden?.(state.extent.x,state.extent.y);
    }
    if(world.layoutLanes) {
      // Eğri bir formdan gelirken kulvarlar köşeler açılınca belirsin.
      const start=source.cfg.shape==='rect' ? .18 : .89;
      state.lanes=lerp(startedWithLanes,1,MathUtils.smoothstep(k,start,1));
      world.layoutLanes(c,waterY,state.lanes);
    }
    // Konumu değişen nesnelerin gölgeleri ve yansıması aynı kareye ait olmalı.
    world.renderer.shadowMap.needsUpdate=true;
    const leg=lerp(startLeg,kLeg,k);
    if(world.robot) world.robot.position.set(c.len*.12,depth(c.len*.12)+.13,-c.wid*.24*leg);
    if(world.jet) world.jet.position.set(c.len/2-.04,-.39,-c.wid*.24*leg);
    world.placeLeds(path,depth);
    world.labels.forEach((o,i)=>o.position.lerpVectors(source.labels[i],endLabels[i],k));
    Object.assign(state,{profile:current,cfg:c,waterY,leg});
  }
  return {
    move,state,
    finish(){
      restore.forEach(fn=>fn());
      world.water.position.y=world.waterY=endWater;
      world.positionGarden?.(endExtent.x,endExtent.y);
      world.layoutLanes?.(target,endWater);
      world.labels.forEach((o,i)=>o.position.copy(endLabels[i]));
      world.placeLeds(world.outline,x=>-lerp(target.dmin,target.dmax,MathUtils.clamp(.5+x/target.len,0,1)));
      if(endChair) world.loungers.position.copy(endChair);
      world.renderer.shadowMap.needsUpdate=true;
    }
  };
}

export function captureShape(world,active) {
  return {
    profile:profile(world.cfg,world.rings),cfg:world.cfg,leg:Number(world.cfg.shape==='lshape'),
    waterY:world.waterY,extent:world.extent,lanes:world.layoutLanes?1:0,
    ...active?.state,
    chair:world.loungers?.position.clone(),
    labels:world.labels.map(o=>o.position.clone()),
  };
}
