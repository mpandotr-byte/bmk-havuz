import * as T from './vendor/three-r170.js';
import { rnd } from './pool-scenery.js?v=7';

const tau=Math.PI*2, up=new T.Vector3(0,1,0);
const owned=m=>Object.assign(m,{_own:true});
export const matte=(color,props)=>owned(new T.MeshStandardMaterial({color,roughness:.86,...props}));

// Malzeme ve geometriyi paylaşan parçalar (dallar, taşlar, mobilya) tek çizimde.
export function instances(parent, geometry, material, shadows=true) {
  const matrices=[], colors=[];
  const add=(x,y,z,w,h,d,ry=0,rx=0,color=null)=>{
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,0,'YXZ'));
    matrices.push(m.scale(new T.Vector3(w,h,d)).setPosition(x,y,z));
    colors.push(color);
  };
  add.flush=()=>{
    if(!matrices.length) return;
    const mesh=new T.InstancedMesh(geometry,material,matrices.length);
    matrices.forEach((m,i)=>{
      mesh.setMatrixAt(i,m);
      if(colors[i]) mesh.setColorAt(i,colors[i]);
    });
    mesh.castShadow=mesh.receiveShadow=shadows;
    parent.add(mesh);
    return mesh;
  };
  return add;
}

// Dal başına tek kesit. Çok sayıda bağımsız, keskin alfa testli yaprak yerine
// mipmap'li dal demetleri kullan. Her iki yüzde de tacın dış normalini koru.
let branchMat;
function leaves() {
  if(branchMat) return branchMat;
  const c=document.createElement('canvas'); c.width=c.height=256;
  const ctx=c.getContext('2d'), r=rnd(69);
  function twig(x,y,a,length,level) {
    const dx=Math.sin(a)*length, dy=-Math.cos(a)*length;
    ctx.strokeStyle='#77664b';ctx.lineWidth=level+1;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y+dy);ctx.stroke();
    for(let i=0;i<9;i++) {
      const t=.1+i*.105, side=i%2?1:-1;
      const b=a+side*(.44+r()*.85)*(1.25-.48*t);
      const px=x+dx*t,py=y+dy*t;
      if(level) twig(px,py,b,length*(.39+r()*.18)*(1.1-.55*t),level-1);
      else {
        const k=.67+r()*.48;
        ctx.fillStyle='hsl('+(70+r()*22)+' 30% '+(24+r()*25)+'%)';
        ctx.beginPath();ctx.ellipse(px+7*Math.sin(b),py-7*Math.cos(b),3.9*k,13*k,b,0,tau);ctx.fill();
      }
    }
  }
  twig(125,244,.02,205,2);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  branchMat=new T.MeshStandardMaterial({map,vertexColors:true,roughness:1,side:T.DoubleSide,
    alphaTest:.39,envMapIntensity:.62});
  branchMat.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>',
      T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  };
  return branchMat;
}

// Çapraz, değişik eğimli dallar ve renkleri tek arabellekte toplanır.
function foliage(parent,r) {
  const pos=[],uv=[],norm=[],colors=[],index=[];
  function spray(x,y,z,yaw,tilt,w,h,tint) {
    const a=Math.cos(yaw),b=Math.sin(yaw), c=Math.cos(tilt),s=Math.sin(tilt);
    const start=pos.length/3;
    const n=new T.Vector3(.63*b,.68+r()*.4,.63*a).normalize();
    for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]){
      const across=(i-.5)*w;
      pos.push(x+a*across+b*j*h*s,y+j*h*c,z-b*across+a*j*h*s);
      norm.push(n.x,n.y,n.z);uv.push(i,j);
      const k=.45+j*.48;
      colors.push(tint.r*k,tint.g*k,tint.b*k);
    }
    index.push(start,start+1,start+2,start,start+2,start+3);
  }
  spray.flush=()=>{
    const g=new T.BufferGeometry();
    for(const [name,array,size] of [['position',pos,3],['normal',norm,3],['uv',uv,2],['color',colors,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(array,size));
    g.setIndex(index);
    const tree=new T.Mesh(g,leaves());
    tree.castShadow=tree.receiveShadow=true; parent.add(tree);
  };
  return spray;
}

function plantBed(parent,lite) {
  const r=rnd(1049), spray=foliage(parent,r);
  const bark=instances(parent,new T.CylinderGeometry(.54,1,1,7),matte('#796450'));
  const beam=(a,b,rad)=>{
    const dir=b.clone().sub(a),p=a.clone().lerp(b,.5);
    bark(p.x,p.y,p.z,rad,dir.length()+.04,rad,Math.atan2(dir.x,dir.z),dir.angleTo(up));
  };
  // Düz bir gövde üzerinde küre yerine çatallanan dalların ucunda ayrı taçlar.
  function olive(x,y,z,height,radius) {
    const foot=new T.Vector3(x,y-.04,z);
    const fork=foot.clone().add(new T.Vector3(.104,height*.195,-.053));
    beam(foot,fork,height*.033);
    for(let i=0;i<6;i++){
      const a=i*2.4+r()*1.3, d=i===0?.13:.41+r()*.48;
      const knee=fork.clone().add(new T.Vector3(Math.sin(a)*radius*d*.27,height*(.09+r()*.13),Math.cos(a)*radius*d*.33));
      const joint=knee.clone().add(new T.Vector3(Math.sin(a+.51)*radius*d*.39,height*(.065+r()*.079),Math.cos(a+.51)*radius*d*.34));
      beam(fork,knee,height*.016);beam(knee,joint,height*.012);
      for(let j=0;j<3;j++){
        const b=a+(j-1)*.53;
        const tip=foot.clone().add(new T.Vector3(radius*d*Math.sin(b),height*(.78-d*.39+r()*.24),radius*d*Math.cos(b)));
        const elbow=joint.clone().lerp(tip,.55);
        elbow.x+=r()*.24-.12;elbow.z+=r()*.24-.12;elbow.y+=.07;
        beam(joint,elbow,height*.007);beam(elbow,tip,height*.004);
        const light=.31+r()*.48;
        const tint=new T.Color().setRGB(light*.81,light,light*1.16);
        for(let k=0;k<(lite?23:44);k++){
          const th=r()*tau,dist=radius*r()*.39;
          const size=radius*(lite?.43:.35)*(.69+r()*.7);
          spray(tip.x+dist*Math.sin(th),tip.y+radius*(r()-.47)*.51,tip.z+dist*Math.cos(th),
            th,r()*2.48,size,size,tint);
        }
      }
    }
  }
  function shrub(x,y,z,h,rad,tint) {
    const count=Math.round((lite?21:35)*Math.max(1,h));
    for(let i=0;i<count;i++){
      const a=i*2.39996,d=Math.sqrt(r()),s=rad*(.65+r()*.55);
      spray(x+Math.sin(a)*d*rad*.58,y+h*(1-d*d)*r()*.46,z+Math.cos(a)*d*rad*.58,
        a,.05+d*d*1.32,s,h*(.54+r()*.47),tint);
    }
  }
  function row(x,z,len,angle) {
    const n=Math.ceil(len/.79);
    for(let i=0;i<n;i++){
      const offset=len*((i+.5)/n-.5);
      const h=1.74+.34*Math.sin(i*.65)+r()*.62;
      const col=new T.Color().setRGB(.34+r()*.15,.46+r()*.17,.27+r()*.21);
      const px=x+Math.cos(angle)*offset, pz=z+Math.sin(angle)*offset;
      shrub(px,h-.59,pz,1.24,.89,col);
      shrub(px-.27,.76,pz+.21,1.1,.9,col);
    }
  }
  return {olive,shrub,row,flush(){spray.flush();bark.flush();}};
}

// Farklı boylarda bükülen şerit yapraklar, lavanta başakları ve bodur çalılar.
function grasses(parent,lite) {
  const r=rnd(321),pos=[],colors=[],norm=[],idx=[];
  const bud=instances(parent,new T.SphereGeometry(1,5,3),matte('#b495de'),false);
  function clump(x,y,z,size,bloom) {
    const n=lite?18:32;
    for(let i=0;i<n;i++){
      const a=r()*tau,dx=Math.sin(a),dz=Math.cos(a),reach=r(),s=size*(.63+r()*.44);
      const col=new T.Color(bloom?'#83976e':'#949c51').multiplyScalar(.39+r()*.58);
      const start=pos.length/3;
      let px,py,pz;
      for(let j=0;j<=3;j++){
        const t=j/3,w=s*(.036+.02*r())*(1-t*t);
        px=x+dx*s*reach*(.15+.53*t*t);
        pz=z+dz*s*reach*(.15+.53*t*t);
        py=y+s*t*(1-.58*reach*reach*t);
        for(const sign of [-1,1]){
          pos.push(px+sign*w*dz,py,pz-sign*w*dx);
          norm.push(dx*.6,.8,dz*.6);
          const k=.23+t*.94;
          colors.push(col.r*k,col.g*k,col.b*k);
        }
        const v=start+j*2;
        if(j<3) idx.push(v,v+1,v+2,v+1,v+3,v+2);
      }
      if(bloom && i%4===0) bud(px,py,pz,.021,.071,.021,a,reach*.72,new T.Color().setScalar(.36+r()*.8));
    }
  }
  clump.flush=()=>{
    const geo=new T.BufferGeometry();
    for(const [name,array] of [['position',pos],['normal',norm],['color',colors]])
      geo.setAttribute(name,new T.Float32BufferAttribute(array,3));
    geo.setIndex(idx);
    const m=matte('#ffffff',{vertexColors:true,side:T.DoubleSide});
    const mesh=new T.Mesh(geo,m);
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);bud.flush();
  };
  return clump;
}

// Yumuşak temas gölgeleri geceleri de basamak ve bitkileri zemine bağlar.
export function contacts(parent) {
  const material=owned(new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){vec2 q=abs(2.*v-1.);float a=1.-smoothstep(.32,1.,max(q.x,q.y));gl_FragColor=vec4(.035,.024,.014,.43*a);}'
  }));
  return instances(parent,new T.PlaneGeometry().rotateX(-Math.PI/2),material,false);
}

function border(parent,M,lite){
  const plants=plantBed(parent,lite), blades=grasses(parent,lite);
  const stone=instances(parent,new T.BoxGeometry(),matte('#c5b9a6',{normalMap:M.white.normalMap,normalScale:new T.Vector2(.19,.19)}));
  const soil=instances(parent,new T.BoxGeometry(),matte('#605043'));
  const shade=contacts(parent);
  return {plants,blades,stone,soil,shade,flush(){
    plants.flush();blades.flush();stone.flush();soil.flush();shade.flush();
  }};
}

// Yataklar bahçenin dış kenarlarını izler. Ölçü değişiminde hiçbir dal,
// mobilya ya da mimari parça yeniden üretilmez veya esnetilmez.
export function garden(parent,rear,M,half,lite) {
  const r=rnd(871), z=0, side=half+3.7, back=-9, run=42;
  const sides=[], front=new T.Group();
  parent.add(front);
  const olive=new T.Color(.5,.65,.42);
  // Arka sınırda karışık boylarda yeşil doku ve bahçeyi kapatan alçak duvar.
  for(const sign of [-1,1]){
    const group=new T.Group();
    parent.add(group); sides.push(group);
    const {plants,blades,stone,shade,soil,flush}=border(group,M,lite);
    const x=sign*side;
    stone(x,.854,back+run/2,.22,1.73,run);
    stone(x,1.74,back+run/2,.32,.059,run+.04);
    plants.row(x+sign*.58,back+run/2,run,Math.PI/2);
    shade(x,.004,back+run/2,4,1,run*1.43);
    // Uzun saksıların taş alnı, toprak dolgusu ve ayrık bitki kümeleri.
    const bedX=sign*(half+.48), len=27.2;
    stone(bedX,.189,z+2+len/2,1.84,.407,len);
    soil(bedX,.399,z+2+len/2,1.63,.03,len-.21);
    shade(bedX,.004,z+2+len/2,3.4,1,len*1.41);
    plants.olive(bedX,.41,z+(sign<0?3.29:4.63),sign<0?5.86:4.69,sign<0?2.13:1.81);
    plants.olive(x-sign*1.73,0,z+17.4,4.6+r(),2.04);
    plants.olive(x-sign*1.39,0,z-3.65,5.4+r(),1.84);
    const n=Math.ceil(len/.61);
    for(let i=0;i<n;i++){
      const p=z+2.36+(len-.72)*i/(n-1);
      plants.shrub(bedX+sign*.31,.41,p,.44+r()*.59,.63,olive);
      blades(bedX-sign*(.19+r()*.33),.41,p+r()*.16,.43+r()*.49,i%9<4);
    }
    flush();
  }
  const {plants,blades,stone,shade,soil,flush}=border(rear,M,lite);
  for(const sign of [-1,1]){
    const px=sign*(half-1.18);
    stone(px,.168,z+2.96,2.25,.35,.72);
    soil(px,.348,z+2.96,2.14,.03,.58);
    for(let i=0;i<8;i++)blades(px+(i-3.5)*.25,.359,z+2.99,.36+r()*.31,i%3!==1);
    for(let i=-1;i<=1;i++)plants.shrub(px+i*.65,.35,z+2.89,.52,.37,olive);
    shade(px,.004,z+2.98,3.3,1,1.45);
    // İki farklı boyda daralan, toprak dolgulu seramik küp.
    if(sign<0)for(let i=0;i<2;i++){
      const h=i?.44:.71,tx=sign*(half-1.18-i*.55);
      const pot=new T.Mesh(new T.LatheGeometry([[.16,0],[.23,.07],[.28,.34],[.28,.74],[.235,.95],[.24,1],[.204,1],[.2,.89]]
        .map(([a,b])=>new T.Vector2(a*h/.65,b*h)),24),matte(i?'#bc9170':'#706054'));
      pot.position.set(tx,.111,z+.66);pot.castShadow=pot.receiveShadow=true;rear.add(pot);
      blades(tx,.11+h*.89,z+.66,i?.51:.94,false);
      shade(tx,.115,z+.66,.85,1,.77);
    }
  }
  plants.row(0,back,41,0);
  // Havuz ile ev arasında çim derzli adım taşları.
  for(let j=0;j<3;j++)for(let i=-1;i<2;i++){
    const x=i*1.33, d=z+3.23+j*.49;
    stone(x,.006,d,1.26,.041,.42);
    shade(x,.003,d,1.68,1,.66);
  }
  shade(0,.004,z+2.37,half*2.7,1,1.75);
  flush();
  const far=border(front,M,lite);
  far.plants.row(0,.58,43,0);
  far.stone(0,.85,0,43,1.72,.21);
  far.shade(0,.004,0,52,1,4.7);
  for(let i=-20;i<=20;i++){
    far.plants.shrub(i,0,-.77,.68+r()*.88,.74,olive);
    far.blades(i,0,-1.38,.55+r()*.42,i%4===0);
  }
  far.flush();
  return {
    place(x,d) {
      parent.position.z=-d-4.5;
      front.position.z=2*d+11.3;
      sides[1].position.x=Math.max(0,x+2-half);
      sides[0].position.x=-sides[1].position.x;
    },
    cutaway({x,z},show) {
      // Kameraya yakın bahçe sınırı havuz ile izleyici arasına girmesin.
      const limit=half+sides[1].position.x-1;
      show(sides[0],x>-limit);
      show(sides[1],x<limit);
      show(rear,z>parent.position.z+2);
      show(front,z<parent.position.z+front.position.z-1.5);
    }
  };
}

// Peyzaj camın yerel ekseninde. Cephe kesitten çıkınca ağaçlar da çıkar.
export function courtyard(windows,sx,sz,lite) {
  for(const [wall,length] of [[windows[0],sx],[windows[1],sz]]) {
    const plants=plantBed(wall,lite);
    plants.row(0,-6,length+16,0);
    for(let x=-length/2;x<length/2+1;x+=6.2) plants.olive(x,0,-3.4,5.4,2.1);
    plants.flush();
  }
}
