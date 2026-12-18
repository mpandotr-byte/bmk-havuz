import * as T from './vendor/three-r170.js';
import { instances, matte } from './pool-garden.js?v=2';

// Salonun uzun eksenine paralel kulvarlar. T çizgileri tabanın eğimini,
// ayırıcılar su kotunu, çıkış platformları ise derin kenarı izler.
export function buildLanes(parent,cfg) {
  const count=Math.round(cfg.wid/2.5);
  const group=new T.Group();
  parent.add(group);
  const lines=new T.InstancedMesh(new T.BoxGeometry(),matte('#103a61'),count*3);
  lines.frustumCulled=false;
  group.add(lines);

  const floats=instances(group,new T.CylinderGeometry(1,1,1,8).rotateZ(Math.PI/2),matte('#ffffff'),false);
  const red=new T.Color('#da4136'), white=new T.Color('#f9f8ed');
  const segments=Math.round(cfg.len/.16);
  for(let j=1;j<count;j++) {
    for(let i=0;i<segments;i++){
      const x=(i+.5)/segments-.5;
      floats(x,0,j/count-.5,.988/segments,.06,.06/cfg.wid,0,0,Math.abs(x)>.30?red:white);
    }
  }
  const ropes=floats.flush();
  // Örtü kasası ve platformlar aynı kenara oturamaz.
  const blocks=new T.Group();
  group.add(blocks);
  if(!cfg.ex.has('cover') && cfg.deck>=1) {
    const frame=instances(blocks,new T.BoxGeometry(),matte('#e4edf2'));
    const grip=instances(blocks,new T.BoxGeometry(),matte('#196896'));
    for(let i=0;i<count;i++){
      const z=cfg.wid*((i+.5)/count-.5);
      frame(.18,.08,z,.58,.08,.55);
      frame(.16,.358,z,.26,.48,.41);
      frame(0,.628,z,.78,.07,.61);
      grip(0,.68,z,.78,.034,.61);
      frame(.414,.303,z,.25,.06,.47);
      grip(.414,.34,z,.25,.014,.47);
    }
    frame.flush();grip.flush();
  }

  const matrix=new T.Matrix4();
  function layout(c,waterY,amount=1) {
    group.visible=amount>.0001;
    if(!group.visible) return;
    const angle=Math.atan2(c.dmin-c.dmax,c.len);
    const run=Math.max(.2,c.len-4.22)*amount;
    const slope=(c.dmin-c.dmax)/c.len;
    function mark(i,x,z,w,d) {
      const y=-(c.dmin+c.dmax)/2+x*slope+.003;
      matrix.makeRotationZ(angle).scale(new T.Vector3(w/Math.cos(angle),.003,d)).setPosition(x,y,z);
      lines.setMatrixAt(i,matrix);
    }
    for(let i=0;i<count;i++){
      const z=c.wid*((i+.5)/count-.5);
      mark(i*3,0,z,run,.22*amount);
      for(let j=0;j<2;j++) mark(i*3+1+j,(j-.5)*(run+.22*amount),z,.22*amount,amount);
    }
    lines.instanceMatrix.needsUpdate=true;
    ropes.position.y=waterY+.016;
    ropes.scale.set(c.len*amount,amount,c.wid);
    blocks.position.x=c.len/2+(c.system==='overflow'?.52:.33);
    blocks.scale.set(1,amount,c.wid/cfg.wid);
    blocks.visible=amount>.1;
  }
  return layout;
}
