import * as THREE from './vendor/three-r170.js';
export const rnd = (seed) => { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

/* ---------------- su: kırılma + yansıma (fiziksel malzeme) ---------------- */
function waterNormals(size = 256) {
  // Alfa burada saydamlık değil ışık yoğunluğu. Canvas renkleri alfayla çarparsa
  // karanlık piksellerde dalga normalleri bozulur. Ham veriyi doğrudan yükle.
  const d = new Uint8ClampedArray(size * size * 4), r = rnd(7), waves = [];
  for (let i = 0; i < 20; i++) {
    const m = 2 + i * .8, fx = Math.round((r() * 2 - 1) * m), fy = Math.round((r() * 2 - 1) * m), f = Math.hypot(fx, fy) || 1;
    waves.push([fx, fy, r() * 6.2832, 1 / Math.pow(f, 1.2)]);
  }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = i / size, v = j / size; let du = 0, dv = 0;
    for (const [fx, fy, ph, a] of waves) { const cs = Math.cos((u * fx + v * fy) * 6.2831853 + ph) * a; du += cs * fx; dv += cs * fy; }
    const k = .11, nx = -du * k, ny = -dv * k, l = Math.hypot(nx, ny, 1), o = (j * size + i) * 4;
    d[o] = (nx / l * .5 + .5) * 255; d[o + 1] = (ny / l * .5 + .5) * 255; d[o + 2] = (1 / l * .5 + .5) * 255; d[o + 3] = 255;
  }
  // Kırılan ışınları normal yönünde tabana dağıt. Yoğunluk, dalga dokusunun alfa kanalında.
  const light = new Float32Array(size * size);
  for (let i = 0; i < light.length; i++) {
    const px = i % size + (d[i*4] - 128) * .23 + size;
    const py = Math.floor(i / size) + (d[i*4+1] - 128) * .23 + size;
    const x0 = Math.floor(px), y0 = Math.floor(py), dx = px-x0, dy = py-y0;
    for (let a = 0; a <= 1; a++) for (let b = 0; b <= 1; b++) {
      light[((y0+b)%size)*size + (x0+a)%size] += (a ? dx : 1-dx)*(b ? dy : 1-dy);
    }
  }
  for (let i = 0; i < light.length; i++) d[i*4+3] = Math.min(255, 58*light[i]);
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), size, size);
  t.generateMipmaps = true; t.flipY = true; t.needsUpdate = true;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(1 / 2.6, 1 / 2.6);
  return t;
}
export function makeWater(uTime) {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#FFFFFF', roughness: .115, metalness: 0, transmission: 1, ior: 1.33, thickness: .28,
    attenuationColor: new THREE.Color('#4FC6EC'), attenuationDistance: 2.4,
    normalMap: waterNormals(), normalScale: new THREE.Vector2(.27, .27), envMapIntensity: 1.5, emissive: new THREE.Color('#000000'),
  });
  m.userData.dark = { value: 0 };
  m.userData.refl = { uRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = uTime; sh.uniforms.uDark = m.userData.dark; Object.assign(sh.uniforms, m.userData.refl);
    sh.fragmentShader = 'uniform float uT, uDark; uniform sampler2D uRefl; uniform mat4 uReflM; uniform float uReflOn; vec2 wDist;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      #ifdef USE_TRANSMISSION
        vec4 rcp = uReflM * vec4( vWorldPosition, 1. );
        vec4 rsm = texture2D( uRefl, rcp.xy / max(rcp.w, .001) + wDist * .047 );
        float rfr = .12 + .88 * pow( 1. - saturate( dot( normalize( vViewPosition ), normal ) ), 5. );
        outgoingLight = mix( outgoingLight, rsm.rgb, rsm.a * rfr * uReflOn );
        vec3 ray = reflect(-normalize(vViewPosition), normal);
        float sun = max(dot(ray, normalize(mat3(viewMatrix) * vec3(-.38, .64, -.8))), 0.);
        outgoingLight += vec3(1.,.95,.8) * (pow(sun, 185.) * .14 + pow(sun, 36.) * .048) * (1.-uDark);
        outgoingLight *= vec3(.84,.99,1.);
      #endif
      #include <opaque_fragment>`).replace('#include <normal_fragment_maps>', `
      vec3 wn1 = texture2D( normalMap, vNormalMapUv + vec2( uT * .021, uT * .013 ) ).xyz * 2. - 1.;
      vec3 wn2 = texture2D( normalMap, vNormalMapUv * 2.7 + vec2( -uT * .017, uT * .026 ) ).xyz * 2. - 1.;
      float slope = smoothstep(.04, .57, dot(normalize(vViewPosition), normal));
      vec3 wmapN = normalize( vec3( ( wn1.xy + wn2.xy * .6 ) * normalScale * mix(.45,1.,slope), 1. ) );
      wDist = wmapN.xy;
      normal = normalize( tbn * wmapN );`);
  };
  return m;
}

// Gökyüzünü ufuk ve bakış açısına göre karıştır. HDR yalnızca yansımalar için
// değiştirilmeden kalır, geçişin ortasında siyah kare oluşmaz.
export function makeSky() {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180,32,16),new THREE.ShaderMaterial({
    side:THREE.BackSide, depthWrite:false,
    uniforms:{ daylight:{value:null}, loaded:{value:0}, night:{value:0} },
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*dir,1.);}`,
    fragmentShader:`varying vec3 dir;
      uniform sampler2D daylight;
      uniform float loaded,night;
      void main(){
        vec3 d=normalize(dir);
        vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);
        vec3 sky=texture2D(daylight,uv).rgb;
        float height=smoothstep(-.03,.45,d.y);
        vec3 day=mix(vec3(.42,.65,.89),sky,loaded);
        vec3 eve=mix(vec3(.072,.107,.19),vec3(.005,.014,.052),height);
        float clouds=clamp(dot(sky,vec3(.22,.65,.13)),0.,1.);
        eve*=.83+.29*clouds;
        vec2 grid=uv*vec2(840.,420.);
        float seed=fract(sin(dot(floor(grid),vec2(127.1,311.7)))*43758.);
        float star=(1.-smoothstep(.02,.18,length(fract(grid)-.5)))*smoothstep(.96,1.,seed);
        eve+=vec3(.65,.78,1.)*star*smoothstep(.035,.29,d.y);
        float moon=length(d-normalize(vec3(-.68,.31,-1.)));
        eve+=vec3(.65,.77,1.)*(.045*exp(-moon*9.)+1.4*(1.-smoothstep(.014,.016,moon)));
        vec3 dusk=vec3(.36,.11,.028)*(1.-height)*sin(3.14159*night);
        gl_FragColor=vec4(mix(day,eve,night)+dusk,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false;
  sky.renderOrder=-1;
  return sky;
}
