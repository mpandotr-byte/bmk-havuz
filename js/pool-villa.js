import { contacts, instances, matte } from './pool-garden.js?v=2';
import * as T from './vendor/three-r170.js';

// Aynı malzemedeki cephe elemanlarını tek çizimde birleştir.
// Verilen konumlar terasın arka kenarına göre metre cinsinden.
export function buildVilla(parent, width, z, M) {
  const villa = new T.Group(), batches = new Map();
  villa.position.z = z;
  parent.add(villa);
  const own = m => Object.assign(m, { _own:true });
  const solid = (color, props) => own(new T.MeshStandardMaterial({color, roughness:.74, ...props}));
  const plaster = solid('#e3ded2', { normalMap:M.white.normalMap, normalScale:new T.Vector2(.13,.13) });
  const bronze = solid('#413b36', {metalness:.48, roughness:.38});
  const oak = solid('#e7c9a7', {map:M.wood.map, normalMap:M.wood.normalMap, normalScale:new T.Vector2(.12,.12)});
  const oakLight = solid('#fff0d9',{map:M.wood.map});
  const soffit = solid('#875f42');
  const limestone = solid('#cbbaa6', {normalMap:M.concrete.normalMap, normalScale:new T.Vector2(.18,.18)});
  const recess = solid('#302a26');
  const linen = solid('#cabba1',{emissive:'#ffbd7e',emissiveIntensity:0});
  const bedroom = solid('#867a6d',{emissive:'#ffbb78',emissiveIntensity:0});
  // Pencere ve mobilya arkalarında tavana ve döşemeye doğru azalan dolaylı ışık.
  bedroom.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge = min(vRoomUv.y,1.-vRoomUv.y);
      float pool = .5+.5*cos(19.*vRoomUv.x);
      outgoingLight *= (.35+.65*smoothstep(0.,.34,edge))*(.44+.56*pool);
      #include <opaque_fragment>
    `);
    shader.vertexShader='varying vec2 vRoomUv;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vRoomUv=uv;');
    shader.fragmentShader='varying vec2 vRoomUv;\n'+shader.fragmentShader;
  };
  const light = own(new T.MeshBasicMaterial({color:0x554739}));
  const box = (mat, x,y,d, w,h,b, yaw=0) => {
    if (!batches.has(mat)) batches.set(mat, []);
    const transform = new T.Matrix4().makeRotationY(yaw);
    transform.scale(new T.Vector3(w,h,b)).setPosition(x,y,d);
    batches.get(mat).push(transform);
  };
  const half=width/2;
  // Geri çekilmiş salon, taş kaide, konsol döşemesi ve gölge derzleri.
  // Çevresinde dönülebilen salonu arka ve yan duvarlarla sınırla.
  box(plaster, 0,1.57,-5.79,width,3.14,2.38);
  box(plaster, -.5*width+.57,1.54,-2.5,1.14,3.02,4.2);
  box(plaster, .36*width,1.54,-2.5,.28*width,3.02,4.2);
  box(soffit,0,2.96,-2.55,width-.08,.07,4.2);
  box(oakLight,0,.061,-2.61,width-.1,.104,3.96);
  const paving=matte('#cbbca7',{normalMap:M.concrete.normalMap,normalScale:new T.Vector2(.18,.18)});
  const joint=instances(villa,new T.BoxGeometry(),paving);
  const bays=Math.ceil((width+.9)/1.26), bay=(width+.9)/bays;
  for(let i=0;i<bays;i++)for(let j=0;j<4;j++)
    joint((i+.5-bays/2)*bay,.102,-.216+j*.812,bay-.013,.022,.802,0,0,new T.Color().setScalar(.91+.055*Math.sin(i*3+j)));
  joint.flush();
  box(limestone, 0,.044,1, width+.9,.097,3.25);
  box(limestone, 0,.027,2.78, width*.69,.054,.36);
  box(bronze, 0,3.05,-2.86, width+.45,.12,8.76);
  box(plaster, 0,3.22,-2.86, width+.61,.255,8.86);
  box(soffit, 0,2.968,.51, width+.24,.05,1.98);
  box(light, 0,2.936,1.32, width-.5,.019,.024);
  // Üst katın önü açık balkon. Cam birleşimlerinde ince metal profiller.
  box(plaster, .08*width,4.7,-5.13, .75*width,2.8,4.08);
  box(plaster,-.29*width,4.7,-1.77,.18,2.8,2.64);
  box(plaster,.345*width,4.7,-1.77,.22*width,2.8,2.64);
  box(plaster,.08*width,5.905,-1.594,.749*width,.31,2.978);
  box(bronze, .08*width,6.13,-3.33, .8*width,.13,8.18);
  box(plaster, .08*width,6.26,-3.33, .805*width,.17,8.22);
  box(soffit, .08*width,6.04,.04, .786*width,.065,1.32);
  box(light, .08*width,5.99,.49, .76*width,.018,.026);
  box(M.glass, -.16*width,3.86,1.34, .64*width-.032,.94,.024);
  box(bronze, -.16*width,4.36,1.34, .64*width,.032,.045);
  box(bronze, -.16*width,3.37,1.34, .64*width,.055,.05);
  for(let i=0;i<=6;i++) box(bronze, (-.48+.64*i/6)*width,3.86,1.34,.019,1,.032);
  // Taş yüzeyin yatay sıraları, şaşırtmalı derzler ve gömme çift yönlü aplikler.
  const stonePier = (x,y,w,h,d) => {
    box(recess,x,y,d-.275,w-.018,h-.018,.51);
    const rows=Math.round(h/.38);
    for(let i=0;i<rows;i++) {
      const a=w*(i%2?.33:.67), cy=y-h/2+(i+.5)*h/rows;
      box(limestone,x-w/2+a/2,cy,d,a-.014,h/rows-.012,.07);
      box(limestone,x+a/2,cy,d,w-a-.014,h/rows-.012,.07);
    }
    box(bronze,x,y+.14,d+.102,.135,.34,.14);
    for (const s of [-1,1]) box(light,x,y+.14+s*.17,d+.105,.113,.019,.1);
  };
  stonePier(-half+.58,1.54,1.16,2.86,.12);
  stonePier(width*.217,1.54,1.14,2.86,.12);
  stonePier(width*.217,4.69,1.14,2.68,.12);
  // Güneş kırıcılar, dikey kaplama ve teras pergolası.
  const screen = (x,y,d,w,h) => {
    box(recess,x,y,d-.14,w,h,.19);
    const n=Math.round(w/.12);
    for(let i=0;i<n;i++) box(i%3===1?oakLight:oak,x-w/2+(i+.5)*w/n,y,d,.082,h,.14,.18);
  };
  screen(.376*width,1.54,.055,.245*width,2.84);
  screen(.359*width,4.685,.04,.196*width,2.67);
  for(let i=0;i<14;i++) box(oakLight,width*(.253+.019*i),2.87,1.51,.076,.155,2.74);
  box(bronze,.377*width,2.77,2.69,.28*width,.1,.12);
  for(const x of [.247,.51]) box(bronze,x*width,1.41,2.69,.105,2.76,.105);

  // Salon ve dış oturma grubu ayrı derinliklerde, gerçek hacimli minderlerle.
  const cushions=instances(villa,new T.RoundedBoxGeometry(1,1,1,2,.13),linen);
  const fabric=solid('#6d8077');
  const accent=instances(villa,new T.RoundedBoxGeometry(1,1,1,2,.19),fabric);
  const shade=contacts(villa);
  const globes=instances(villa,new T.SphereGeometry(1,16,10),light,false);
  const vase=instances(villa,new T.CylinderGeometry(1,.81,1,20),limestone);
  function settee(x,z,w,n){
    box(oak,x,.305,z,w-.012,.22,.88);
    for(const s of [-1,1]) {
      box(bronze,x+s*(w/2-.12),.17,z,.072,.12,.77);
      box(oakLight,x+s*(w/2-.044),.55,z,.088,.39,.89);
      accent(x+s*(w/2-.37),.77,z-.03,.43,.48,.22,s*.34,-.18);
    }
    for(let i=0;i<n;i++) {
      const length=(w-.2)/n, px=x+(i+.5-n/2)*length;
      cushions(px,.487,z+.042,length-.012,.18,.81);
      cushions(px,.797,z-.31,length-.015,.6,.22,0,-.16);
    }
    shade(x,z<0?.139:.118,z,w*1.35,1,1.45);
    vase(x,.489,z+.98,.405,.062,.405);
    vase(x,.284,z+.98,.185,.352,.185);
    vase(x+.08,.635,z+.96,.075,.23,.075);
    shade(x,z<0?.139:.12,z+.98,1.3,1,1.18);
  }
  settee(.372*width,.945,Math.min(3.35,.216*width),2);
  settee(-.19*width,-2.21,3.42,3);
  box(bedroom,-.11*width,1.51,-4.53,.58*width,2.83,.095);
  box(oak,-.18*width,.462,-4.21,4.9,.55,.51);
  box(recess,-.18*width,1.68,-4.415,2.14,1.18,.085);
  for(let j=0;j<3;j++){
    box(oakLight,.09*width,.85+j*.708,-4.28,1.94,.066,.4);
    box(light,.09*width,.81+j*.708,-4.155,1.82,.015,.05);
    vase(.09*width+(j%2?.48:-.42),1.035+j*.708,-4.25,.11,.303,.11);
  }
  for(const side of [-1,1]){
    const x=-.19*width+side*2.27;
    box(bronze,x,2.45,-2.7,.023,.93,.023);
    globes(x,1.97,-2.7,.212,.174,.212);
  }
  box(light,-width*.13,2.892,-4.18,width*.55,.022,.056);
  // Oturma grubunun altındaki dokuma, sehpa ve alçak dolap.
  box(fabric,-.19*width,.125,-1.89,4.42,.019,2.34);
  box(oakLight,.025*width,.438,-2.35,.74,.65,.77);
  vase(.025*width,.924,-2.35,.15,.32,.15);
  for(let i=0;i<12;i++) box(oak,-width*.329+i*.056,1.5,-4.36,.036,2.7,.11);
  for(let j=0;j<3;j++)box(oakLight,-.18*width+.45*j,.43,-3.93,.42,.47,.035);
  shade.flush();cushions.flush();accent.flush();globes.flush();vase.flush();

  const glazing = (left,right,y,h,d,upstairs) => {
    const w=right-left, x=(left+right)/2, n=Math.max(3,Math.round(w/1.42));
    if (upstairs) {
      // Cam arkasında üç metre derinliğinde yatak odası ve iki sarkıt.
      const bed=x+w*.12;
      box(bedroom,x,4.55,-2.99,w,2.37,.1);
      box(oak,bed,3.98,-2.82,3.37,1.15,.09);
      box(bronze,bed,3.58,-1.72,2.08,.42,2.16);
      box(linen,bed,3.89,-1.72,2.13,.25,2.18);
      box(oakLight,bed,4.03,-1.03,2.15,.055,.51);
      for(const side of [-1,1]){
        box(linen,bed+side*.5,4.11,-2.31,.89,.22,.42);
        box(oakLight,bed+side*1.36,3.8,-2.41,.52,.22,.54);
        box(bronze,bed+side*1.36,5.28,-2.37,.013,.96,.013);
        box(light,bed+side*1.36,4.7,-2.37,.17,.24,.17);
      }
      for (let k=0;k<14;k++) box(oak,x-w/2+.15+k*.08,4.53,-2.78,.05,2.45,.12);
      box(light,x,5.72,-2.69,w-.3,.032,.045);
    }
    // Tek yüzey, üst üste iki saydam cam katmanının sıralama hatalarını önler.
    const pane=new T.Mesh(new T.PlaneGeometry(w,h),M.glass);
    pane.position.set(x,y,d-.026);
    villa.add(pane);
    for(const s of [-1,1]) box(bronze,x,y+s*h/2,d,w+.085,.076,.17);
    for(let i=0;i<=n;i++) {
      const px=left+i*w/n;
      box(bronze,px,y,d,.052,h,.14);
      if(i===1||i===n-1) box(bronze,px+.046,y-.24,d+.09,.022,.43,.042);
      if(i===0||i===n||upstairs&&i===2) {
        const side=i===n?-1:1;
        const folds=upstairs?10:6;
        for(let k=0;k<folds;k++) box(linen,px+side*(k+.5)*.075,y,d-.18,.09,h-.09,.05,k%2?.59:-.59);
      }
    }
  };
  glazing(-half+1.19,.217*width-.6,1.49,2.65,.012,false);
  glazing(-.295*width+.11,.217*width-.6,4.59,2.36,-.12,true);
  // Derin söveler, teras kolonları ve yan cephe pencereleri.
  for (const s of [-1,1]) {
    box(plaster,s*(half-.17),1.55,.2875,.34,2.88,1.375);
    for (let j=0;j<3;j++){
      box(bronze,s*(half+.02),1.57,-1.65-j*2.1,.055,2.49,1.57);
      box(j===1?linen:recess,s*(half+.057),1.57,-1.65-j*2.1,.017,2.35,1.42);
      box(M.glass,s*(half+.08),1.57,-1.65-j*2.1,.019,2.35,1.42);
    }
  }
  // Alçak bahçe armatürleri ve güneş kırıcıların altındaki sıcak ışık.
  for (const side of [-1,1]) {
    const x=side*(half-1.47);
    box(bronze,x,.19,3.47,.094,.38,.094);
    box(light,x,.418,3.47,.085,.075,.085);
    box(bronze,x,.47,3.47,.122,.03,.122);
  }
  for(let j=0;j<3;j++) box(light,width*(.31+j*.065),2.77,1.8,.09,.025,.09);
  for (const [material,matrices] of batches) {
    const item=new T.InstancedMesh(new T.BoxGeometry(),material,matrices.length);
    matrices.forEach((m,i)=>{
      item.setMatrixAt(i,m);
      if(material===limestone) item.setColorAt(i,new T.Color().setScalar(i<2?.69:.82+.13*Math.sin(57*i)));
    });
    item.castShadow = item.receiveShadow = material!==M.glass && material!==light;
    villa.add(item);
  }
  // Apliklerin taşta, saçakların zeminde bıraktığı ışık lekeleri tek ek çizimdir.
  const glow = own(new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{ amount:{value:0} },
    vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float amount; varying vec2 v;
      void main(){
        float r=length((v-.5)*2.);
        float f=pow(max(0.,1.-r),2.);
        gl_FragColor=vec4(1.,.59,.25,amount*f);
      }`
  }));
  const spots = new T.InstancedMesh(new T.PlaneGeometry(),glow,12);
  let i=0;
  for(const [x,y] of [[-half+.58,1.68],[width*.217,1.68],[width*.217,4.83]]) {
    spots.setMatrixAt(i++,new T.Matrix4().makeScale(1.14,2.4,1).setPosition(x,y,.163));
  }
  for(let j=0;j<6;j++) spots.setMatrixAt(i++, new T.Matrix4().makeRotationX(-Math.PI/2)
    .scale(new T.Vector3(width*.38,4.8,1)).setPosition(width*(j-2.5)/6,.119,.33));
  for(const side of [-1,1]) spots.setMatrixAt(i++,new T.Matrix4().makeRotationX(-Math.PI/2)
    .scale(new T.Vector3(3.1,2.45,1)).setPosition(side*(half-1.47),.014,3.49));
  spots.setMatrixAt(i++,new T.Matrix4().makeRotationX(-Math.PI/2)
    .scale(new T.Vector3(4.1,3.55,1)).setPosition(.36*width,.119,1.64));
  villa.add(spots);
  return night => {
    glow.uniforms.amount.value=night*.64;
    light.color.setRGB(.19+night*4,.13+night*2.05,.07+night*.73);
    linen.emissiveIntensity=.028+night*.21;
    soffit.emissive.setRGB(.16*night,.073*night,.029*night);
    fabric.emissive.setRGB(.02*night,.024*night,.019*night);
    bedroom.emissiveIntensity=.076+night*.54;
    oak.emissive.setRGB(.068*night,.027*night,.011*night);
    oakLight.emissive.setRGB(.094*night,.039*night,.018*night);
  };
}

// Ahşap şase, açılı sırt mekanizması ve silindir yastıklar.
export function sunBeds(M, umbrella){
  const group=new T.Group();
  const shade=contacts(group);
  const teak=matte('#986337',{normalMap:M.wood.normalMap,normalScale:new T.Vector2(.15,.15)});
  const canvas=matte('#f6ebd7',{normalMap:M.white.normalMap,normalScale:new T.Vector2(.09,.09)});
  const sage=matte('#608787');
  const rails=instances(group,new T.BoxGeometry(),teak);
  const seats=instances(group,new T.RoundedBoxGeometry(1,1,1,2,.099),canvas);
  const towel=instances(group,new T.RoundedBoxGeometry(1,1,1,1,.055),sage);
  const bolts=instances(group,new T.CylinderGeometry(1,1,1,20).rotateZ(Math.PI/2),M.dark);
  const roll=instances(group,new T.CylinderGeometry(1,1,1,24).rotateZ(Math.PI/2),canvas);
  const band=instances(group,new T.CylinderGeometry(1,1,1,24).rotateZ(Math.PI/2),sage);
  for(const s of [-1,1]){
    const x=s*.803;
    shade(x,.007,0,1.43,1,2.96);
    for(const dx of [-.39,.39]){
      rails(x+dx,.269,0,.064,.114,2.1);
      rails(x+dx,.531,.565,.059,.078,.91,0,-.56);
      rails(x+dx,.431,.78,.04,.432,.045,0,.66);
      for(const z of [-.85,.85])rails(x+dx,.127,z,.072,.262,.083);
      bolts(x+dx,.269,.196,.073,.026,.026);
    }
    for(let j=0;j<13;j++) rails(x,.286,-.979+j*.091,.729,.053,.072);
    rails(x,.289,1.02,.735,.066,.062);
    seats(x,.403,-.423,.754,.158,1.225);
    seats(x,.629,.54,.754,.161,.831,0,-.56);
    roll(x,.91,.658,.57,.097,.097);
    for(const dx of [-.225,.225])band(x+dx,.91,.658,.023,.099,.099);
    if(s===1){
      towel(x,.502,-.64,.774,.043,.372);
      for(const d of [-1,1]){
        towel(x+.38*d,.386,-.64,.034,.24,.371);
        for(const offset of [.11,.138])seats(x,.526,-.64+d*offset,.758,.007,.012);
      }
    }
  }
  const table=instances(group,new T.CylinderGeometry(1,1,1,32),teak);
  table(0,.455,0,.323,.049,.323);
  table(0,.231,0,.14,.421,.14);
  table(0,.027,0,.225,.047,.225);
  shade(0,.006,0,.96,1,.96);
  seats(.036,.503,.042,.248,.045,.167,.35);
  towel(.034,.531,.041,.252,.012,.169,.35);
  if(umbrella) {
    table(0,1.22,.68,.031,2.44,.031);
    const cover=new T.Mesh(new T.ConeGeometry(1.2,.38,24,1,true),canvas);
    cover.position.set(0,2.25,.68);group.add(cover);
  }
  for(const batch of [shade,rails,seats,towel,bolts,roll,band,table])batch.flush();
  return group;
}
