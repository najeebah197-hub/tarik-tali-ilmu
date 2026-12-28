/* Pentas 3D (Three.js + aset Blender). Watak kartun dan tali tetap dilukis oleh arena.js; pentas ini memberi dunia, cahaya, bayang dan pantulan.
   1 unit dunia = 100 unit arena. Satah watak ialah z = 0 dan sentiasa sepadan tepat dengan kanvas 2D, walaupun mata kamera bergerak. */
import * as T from '../vendor/three.tarik.min.js?v=10';

const D = 14, DEKAT = .5, JAUH = 170, AIR = -.16, ASET = 'assets/3d/', V = '?v=10';
export const TAHAP = {
  1: { px: .75, msaa: 0, bayang: 1024, rumput: 3500, udara: 0, pantul: 256, ssr: 0, zarah: 60 },
  2: { px: 1, msaa: 2, bayang: 1024, rumput: 9000, udara: 10, pantul: 512, ssr: 18, zarah: 130 },
  3: { px: 1.5, msaa: 4, bayang: 2048, rumput: 18000, udara: 18, pantul: 768, ssr: 30, zarah: 220 }
};
// Arah cahaya matahari; cakera matahari dilukis sedikit lebih rendah supaya kelihatan di langit
const SURIA = new T.Vector3(-.42, .56, -.71).normalize(), CAKERA = new T.Vector3(-4.6, 2.15, -14).normalize();
const SUASANA = {
  siang: { atas: '#0f62c4', ufuk: '#a9d6f2', hangat: '#ffd592', suria: '#ffedc8', kuat: 4.2, langit: '#a8d4ff', tanah: '#6d8a4a', ambien: .55, env: .5, kabus: .0062, kabut: .34, dedah: .8, lampu: 0, gelap: 0 },
  malam: { atas: '#0a1236', ufuk: '#33457c', hangat: '#7f93d0', suria: '#a9c0ff', kuat: 1.15, langit: '#5a75c8', tanah: '#1a2a2a', ambien: .55, env: .5, kabus: .013, kabut: .6, dedah: 1.05, lampu: 1, gelap: 1 }
};

// ---------- GLSL bersama ----------
const HINGAR = `
float acak(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float hingar(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(acak(i),acak(i+vec2(1,0)),f.x),mix(acak(i+vec2(0,1)),acak(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*hingar(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }`;
const LANGIT = `
uniform vec3 uAtas,uUfuk,uHangat,uCakera; uniform float uGelap,uMasa;
vec3 langit(vec3 d,float cakera){
  float h=max(d.y,0.), m=max(dot(d,uCakera),0.);
  // Rayleigh: biru pekat di atas, pucat di ufuk. Mie: cahaya hangat di sekeliling matahari
  vec3 c=mix(uUfuk,uAtas,1.-exp(-h*3.1)); c+=uHangat*(.28*pow(m,7.)+.45*pow(m,60.))*mix(1.,.55,uGelap);
  vec2 q=d.xz/(h+.17); float a=fbm(q*.62+uMasa*.006), b=fbm(q*1.5-uMasa*.004);
  float awan=smoothstep(.47,.78,a*.78+b*.32)*smoothstep(.015,.16,h);
  vec3 cw=mix(mix(vec3(.6,.7,.84),vec3(1.25,1.2,1.12),smoothstep(.35,.75,b+m*.25)),uUfuk*1.25,uGelap); c=mix(c,cw,awan*mix(.86,.5,uGelap));
  if(uGelap>.5){ vec2 s=d.xy/max(-d.z,.2)*70.; vec2 i=floor(s); float r=acak(i); vec2 o=fract(s)-.5-(vec2(acak(i+3.),acak(i+7.))-.5)*.6;
    c+=vec3(.9,.95,1.)*smoothstep(.13,.0,length(o))*step(.955,r)*(.6+.4*sin(uMasa*2.+r*90.))*(1.-awan)*smoothstep(.02,.2,h); }
  return c+uHangat*cakera*mix(smoothstep(.99915,.9995,m)*9.,smoothstep(.9993,.99955,m)*3.2,uGelap)*(1.-awan*.7);
}`;
const PENUH = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
// Titik dunia daripada koordinat skrin: garisan mata -> tingkap pada z = 0
const DUNIA = `
uniform vec3 uMata; uniform vec4 uTingkap; uniform sampler2D tDalam;
const float DEKAT=${DEKAT.toFixed(2)}, JAUH=${JAUH.toFixed(1)}, JARAK=${D.toFixed(1)};
float jarak(vec2 uv){ float d=texture2D(tDalam,uv).r; return DEKAT*JAUH/(JAUH-(JAUH-DEKAT)*d); }
vec3 sinar(vec2 uv){ return vec3(mix(uTingkap.xy,uTingkap.zw,uv),0.)-uMata; }
vec3 kepadaUv(vec3 p){ float t=JARAK/(uMata.z-p.z); vec2 q=uMata.xy+(p.xy-uMata.xy)*t; return vec3((q-uTingkap.xy)/(uTingkap.zw-uTingkap.xy),uMata.z-p.z); }`;

const nada = (() => { const g = new Map(); return (x, z) => { const i = Math.floor(x), j = Math.floor(z), r = (a, b) => { const k = a * 7919 + b; if (!g.has(k)) { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; g.set(k, s - Math.floor(s)); } return g.get(k); }, l = t => t * t * (3 - 2 * t), u = l(x - i), v = l(z - j); return (r(i, j) * (1 - u) + r(i + 1, j) * u) * (1 - v) + (r(i, j + 1) * (1 - u) + r(i + 1, j + 1) * u) * v; }; })();
const had = (v, a, b) => Math.max(a, Math.min(b, v)), licin = (a, b, v) => { v = had((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
/** Ketinggian tanah: padang rata, tebing sungai, kemudian tebing seberang */
function tanah(x, z) {
  const tepi = -8.4 - nada(x * .35 + 9, 2) * 1.5, seberang = -25 - nada(x * .16, 7) * 5;
  let y = -.85 * licin(tepi + .5, tepi - 1.6, z); y += (1.15 + nada(x * .12, z * .12) * 1.1) * licin(seberang + 1.2, seberang - 3.5, z);
  return y + (z > -8 ? (nada(x * .5, z * .5) - .5) * .1 * licin(-1.6, -4, z) : 0);
}

export async function buat(kanvas, tahapMula, gagal) {
  const R = new T.WebGLRenderer({ canvas: kanvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  R.toneMapping = T.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.autoClear = true; R.info.autoReset = false;
  kanvas.addEventListener('webglcontextlost', e => { e.preventDefault(); gagal(); });
  const muatT = new T.TextureLoader(), aniso = Math.min(8, R.capabilities.getMaxAnisotropy());
  const tekstur = async (n, warna, ulang = true) => { const t = await muatT.loadAsync(ASET + n + '.webp' + V); if (ulang) t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = warna ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = aniso; return t; };
  const pbr = n => Promise.all([tekstur(n + '_warna', true), tekstur(n + '_normal'), tekstur(n + '_orm')]).then(([map, normalMap, orm]) => ({ map, normalMap, roughnessMap: orm, aoMap: orm }));
  const [rumput, kulit, batu, tDaun, tBukit, tAliran, glb] = await Promise.all([pbr('rumput'), pbr('kulit'), pbr('batu'), tekstur('daun', true, false), tekstur('bukit'), tekstur('aliran'), new T.GLTFLoader().loadAsync(ASET + 'pentas.glb' + V)]);
  const geo = {}; glb.scene.traverse(o => { if (o.isMesh) geo[o.name] = o.geometry; });

  // ---------- Keadaan bersama ----------
  const U = {
    uMasa: { value: 0 }, uAtas: { value: new T.Color() }, uUfuk: { value: new T.Color() }, uHangat: { value: new T.Color() }, uCakera: { value: CAKERA }, uGelap: { value: 0 },
    uSuria: { value: SURIA }, uCahaya: { value: new T.Color() }, uMata: { value: new T.Vector3(0, 2.2, D) }, uTingkap: { value: new T.Vector4(-7, -.42, 7, 4.5) },
    uKaki: { value: Array.from({ length: 6 }, () => new T.Vector4(0, 0, 0, 0)) }, uLampu: { value: 0 }
  };
  const lukisan = new T.Scene(), kamera = new T.PerspectiveCamera(30, 1, DEKAT, JAUH), cermin = new T.PerspectiveCamera(30, 1, DEKAT, JAUH);
  lukisan.fog = new T.FogExp2(0xffffff, .01);
  const suria = new T.DirectionalLight(0xffffff, 3), kubah = new T.HemisphereLight(0xffffff, 0x446633, 1);
  suria.position.copy(SURIA).multiplyScalar(30).add(new T.Vector3(0, 0, -3)); suria.target.position.set(0, 0, -3); suria.castShadow = true;
  Object.assign(suria.shadow.camera, { left: -15, right: 15, top: 11, bottom: -9, near: 4, far: 60 }); suria.shadow.bias = -.0006; suria.shadow.normalBias = .03; suria.shadow.radius = 3.2;
  lukisan.add(suria, suria.target, kubah);
  const tampal = (m, f) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, U); f(s); }; return m; };
  const ganti = (s, bahagian, cari, isi) => { if (!s[bahagian].includes(cari)) throw new Error('GLSL: ' + cari); s[bahagian] = s[bahagian].replace(cari, isi); };

  // ---------- Langit ----------
  const matLangit = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { ...U, uCak: { value: 1 } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: HINGAR + LANGIT + 'uniform float uCak; varying vec3 vD; void main(){ gl_FragColor=vec4(langit(normalize(vD),uCak),1.); }' });
  const langit = new T.Mesh(new T.SphereGeometry(50, 40, 24), matLangit); langit.frustumCulled = false; langit.renderOrder = -10; lukisan.add(langit);
  const pmrem = new T.PMREMGenerator(R), bilik = new T.Scene(), kubahEnv = new T.Mesh(langit.geometry, matLangit); kubahEnv.frustumCulled = false; bilik.add(kubahEnv); let env;

  // ---------- Padang: PBR + peta normal + bump prosedur + lopak basah + bayang sentuh ----------
  const gPadang = new T.PlaneGeometry(130, 66, 260, 200).rotateX(-Math.PI / 2).translate(0, 0, -29);
  { const p = gPadang.attributes.position, uv = gPadang.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, tanah(x, z)); uv.setXY(i, x * .22, z * .22); } gPadang.computeVertexNormals(); }
  const matPadang = tampal(new T.MeshStandardMaterial({ ...rumput, normalScale: new T.Vector2(.9, .9), aoMapIntensity: 1 }), s => {
    ganti(s, 'vertexShader', '#include <common>', '#include <common>\nvarying vec3 vW;'); ganti(s, 'vertexShader', '#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    ganti(s, 'fragmentShader', '#include <common>', `#include <common>\nvarying vec3 vW; uniform vec4 uKaki[6]; float gBasah; float gTanah;${HINGAR}
      float garis(float x,float w){ float f=fwidth(vW.x)+.001; return smoothstep(w+f,w-f,abs(vW.x-x)); }`);
    ganti(s, 'fragmentShader', '#include <map_fragment>', `#include <map_fragment>
      float n1=fbm(vW.xz*vec2(.55,1.1)+3.7), n2=fbm(vW.xz*3.1);
      diffuseColor.rgb*=mix(vec3(.82,.95,.7),vec3(1.16,1.1,.95),fbm(vW.xz*.23+8.));                         // tompok warna besar
      diffuseColor.rgb*=.94+.12*step(.5,fract(vW.x*.19+.25))*step(-8.,vW.z);                                 // jalur potongan padang
      gTanah=smoothstep(.36,.62,n1*.55+n2*.25+.34*exp(-vW.z*vW.z*.9))*smoothstep(-3.4,-1.2,vW.z)*smoothstep(3.6,1.6,vW.z)*smoothstep(9.,6.4,abs(vW.x));
      gTanah=max(gTanah,smoothstep(-.02,-.13,vW.y)*step(vW.z,-5.));                                          // tebing berpasir
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.30,.19,.10),vec3(.50,.35,.20),n2),gTanah*.88);
      float lopak=n1*.75+.27*exp(-pow(vW.x*.62,2.)-pow((vW.z+.7)*.75,2.));
      gBasah=smoothstep(.485,.56,lopak)*smoothstep(-4.6,-3.2,vW.z)*smoothstep(1.3,.5,vW.z)*smoothstep(-.12,-.02,vW.y);
      diffuseColor.rgb*=1.-.5*gBasah;
      float kapur=max(garis(-1.3,.075),garis(1.3,.075))*smoothstep(-2.7,-2.6,vW.z), putus=garis(0.,.035)*step(.42,fract(vW.z*1.6))*smoothstep(-2.7,-2.6,vW.z);
      kapur*=.75+.25*n2; diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.06,.85,.3),min(kapur*1.2,1.)),vec3(.9),putus*.8*(1.-gBasah*.6));`);
    ganti(s, 'fragmentShader', '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.07,gBasah);');
    ganti(s, 'fragmentShader', '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { // bump prosedur pada tanah: normal daripada kecerunan hingar
        float hb=(fbm(vW.xz*7.)*.05+fbm(vW.xz*19.)*.02)*gTanah*(1.-gBasah); vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float dt=dot(sx,r1);
        normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(hb)*r1+dFdy(hb)*r2)); normal=normalize(mix(normal,normalize(vNormal),gBasah*.96)); }`);
    ganti(s, 'fragmentShader', '#include <opaque_fragment>', `float sentuh=1.; for(int i=0;i<6;i++){ vec2 q=(vW.xz-uKaki[i].xy)/vec2(.95,.34); sentuh*=1.-.62*uKaki[i].z*exp(-dot(q,q)*1.7); q=(vW.xz-uKaki[i].xy-vec2(.1,.25))/vec2(1.5,.8); sentuh*=1.-.2*uKaki[i].z*exp(-dot(q,q)*1.4); }
      outgoingLight*=sentuh;\n#include <opaque_fragment>`);
    s.fragmentShader = s.fragmentShader.replace(/}\s*$/, 'gl_FragColor.a=1.-gBasah*(1.-min(kapur,1.)*.85);\n}');                       // alfa = topeng basah untuk pantulan ruang skrin
  });
  const padang = new T.Mesh(gPadang, matPadang); padang.receiveShadow = true; lukisan.add(padang);

  // ---------- Bukit: displacement map ----------
  const matBukit = tampal(new T.MeshStandardMaterial({ color: 0x5d8a48, roughness: 1, displacementMap: tBukit, displacementScale: 1 }), s => {
    ganti(s, 'vertexShader', '#include <beginnormal_vertex>', `vec2 e=vec2(1./256.,1./64.); float hx=texture2D(displacementMap,uv+vec2(e.x,0.)).x-texture2D(displacementMap,uv-vec2(e.x,0.)).x, hy=texture2D(displacementMap,uv+vec2(0.,e.y)).x-texture2D(displacementMap,uv-vec2(0.,e.y)).x;
      vec3 objectNormal=normalize(vec3(-hx*displacementScale/(200.*2.*e.x),-hy*displacementScale/(44.*2.*e.y),1.));`);
    ganti(s, 'vertexShader', '#include <common>', '#include <common>\nvarying vec3 vW;'); ganti(s, 'vertexShader', '#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    ganti(s, 'fragmentShader', '#include <common>', '#include <common>\nvarying vec3 vW;' + HINGAR);
    ganti(s, 'fragmentShader', '#include <map_fragment>', 'float hut=fbm(vec2(vW.x,vW.z*.7+vW.y*1.6)*.9); diffuseColor.rgb*=mix(.55,1.35,hut)*mix(vec3(1.),vec3(1.12,1.05,.75),smoothstep(.5,.7,fbm(vW.xz*.08)));');
  });
  matBukit.displacementMap.flipY = false; matBukit.displacementMap.needsUpdate = true;
  for (const [z, skala, geser, warna] of [[-66, 12, 0, 0x5f8f4b], [-100, 27, .37, 0x57805a]]) {
    const g = new T.PlaneGeometry(200, 44, 160, 32), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + geser);
    const m = matBukit.clone(); m.onBeforeCompile = matBukit.onBeforeCompile; m.displacementScale = skala; m.color.set(warna);
    const b = new T.Mesh(g, m); b.rotation.x = -Math.PI / 2; b.position.set(0, .4, z); b.frustumCulled = false; lukisan.add(b);
  }

  // ---------- Pokok fraktal, batu, lampu (model Blender, AO dibakar) ----------
  const ANGIN = 'float ay=sin(uMasa*1.3+instanceMatrix[3].x*1.7+position.y*.5)*.5+sin(uMasa*2.9+position.x*2.+position.z*3.)*.18; transformed.x+=ay*.018*position.y*position.y*.35; transformed.z+=ay*.008*position.y*position.y*.35;';
  const goyang = s => { ganti(s, 'vertexShader', '#include <common>', '#include <common>\nuniform float uMasa;'); ganti(s, 'vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\n' + ANGIN); };
  const matKulit = tampal(new T.MeshStandardMaterial({ ...kulit, vertexColors: true, normalScale: new T.Vector2(1.2, 1.2) }), goyang);
  const matDaun = tampal(new T.MeshStandardMaterial({ map: tDaun, alphaTest: .38, side: T.DoubleSide, roughness: .75, vertexColors: true }), s => {
    goyang(s); ganti(s, 'fragmentShader', '#include <common>', '#include <common>\nuniform vec3 uSuria,uCahaya;');
    ganti(s, 'fragmentShader', '#include <color_fragment>', 'diffuseColor.rgb*=mix(.42,1.25,vColor.r);');
    ganti(s, 'fragmentShader', '#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
    // Serakan bawah permukaan: cahaya matahari menembusi daun + cahaya tepi Fresnel
    ganti(s, 'fragmentShader', '#include <opaque_fragment>', `vec3 vL=normalize((viewMatrix*vec4(uSuria,0.)).xyz), vv=normalize(vViewPosition); float tembus=pow(max(dot(vv,-normalize(vL+normal*.35)),0.),2.5)*.9+max(dot(-normal,vL),0.)*.28;
      outgoingLight+=diffuseColor.rgb*vec3(1.15,1.2,.45)*uCahaya*tembus*.3+uCahaya*pow(1.-max(dot(normal,vv),0.),4.)*.02;\n#include <opaque_fragment>`);
  });
  const dedalu = new T.MeshDepthMaterial({ map: tDaun, alphaTest: .38, side: T.DoubleSide });
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
  const salinan = (g, m, L, bayang, dalam) => { const o = new T.InstancedMesh(g, m, L.length); L.forEach(([x, z, s, r, y = tanah(x, z), c], i) => { M4.compose(new T.Vector3(x, y, z), Q.setFromEuler(E.set(0, r, 0)), new T.Vector3(s, s, s)); o.setMatrixAt(i, M4); if (c) o.setColorAt(i, new T.Color(c)); }); o.castShadow = bayang; o.receiveShadow = bayang; if (dalam) o.customDepthMaterial = dalam; o.frustumCulled = false; lukisan.add(o); return o; };
  const POKOK = { a: [[-9.4, -6.2, .95, .4], [10.6, -7.1, .9, 2.2], [-15, -30.5, 1.15, 1], [4.5, -33, 1.2, 4], [23, -31, 1.1, 3]], b: [[-13.6, -4.4, .9, 2.5], [14.4, -5, 1, .7], [-22, -32, 1.2, 5], [-5.5, -32, 1.05, 2], [13.5, -31.5, 1.25, 1]], c: [[-31, -33, 1.5, 2], [-10.5, -34, 1.3, 1], [-1, -35, 1.2, 3], [9, -35.5, 1.5, 5], [18, -35, 1.3, 2], [31, -33, 1.5, 4], [-18.5, -36, 1.6, .3], [27, -37, 1.6, 1.3]] };
  for (const k of 'abc') { salinan(geo['Kulit_' + k], matKulit, POKOK[k], true); salinan(geo['Daun_' + k], matDaun, POKOK[k], true, dedalu); }
  const matBatu = new T.MeshStandardMaterial({ ...batu, vertexColors: true });
  salinan(geo.Batu_a, matBatu, [[-5.9, -8.7, .62, .5], [3.3, -9.1, .5, 2], [9.2, -8.8, .8, 1], [-12.5, -8.9, .9, 4], [-2, -26.5, 1, 1, .1]], true);
  salinan(geo.Batu_b, matBatu, [[-5, -8.9, .34, 1.5], [4.2, -8.9, .3, .2], [8, -9.1, .4, 3], [.4, -9.3, .26, 1], [11, -27, 1.2, 1, .1], [-14, -27, 1.1, 2, .1]], true);
  const LAMPU = [[-7.1, -5.6], [-2.6, -7.2], [2.6, -7.2], [7.1, -5.6]].map(([x, z]) => new T.Vector3(x, tanah(x, z) + 3.5 * 1.05, z));
  const letakLampu = LAMPU.map(p => [p.x, p.z, 1.05, 0]);
  salinan(geo.Tiang_lampu, new T.MeshStandardMaterial({ color: 0x2c3540, roughness: .45, metalness: .7 }), letakLampu, true);
  salinan(geo.Tiang_topi, new T.MeshStandardMaterial({ color: 0x2c3540, roughness: .45, metalness: .7 }), letakLampu, true);
  const matBohlam = new T.MeshStandardMaterial({ color: 0xfff3dc, roughness: .3, emissive: 0xffb65c, emissiveIntensity: 0 }); salinan(geo.Bohlam_lampu, matBohlam, letakLampu, false);
  const titik = [LAMPU[1], LAMPU[2]].map(p => { const l = new T.PointLight(0xffb060, 0, 14, 1.6); l.position.copy(p).add(new T.Vector3(0, -.2, .5)); lukisan.add(l); return l; });

  // Bendera garisan menang
  const matBendera = tampal(new T.MeshStandardMaterial({ color: 0x18a657, side: T.DoubleSide, roughness: .7 }), s => { ganti(s, 'vertexShader', '#include <common>', '#include <common>\nuniform float uMasa;'); ganti(s, 'vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nfloat kb=uv.x; transformed.y*=1.-kb*.92; transformed.z+=sin(kb*7.-uMasa*5.)*.06*kb; transformed.y+=sin(kb*5.-uMasa*4.)*.025*kb;'); });
  for (const x of [-1.3, 1.3]) {
    const t = new T.Mesh(new T.CylinderGeometry(.028, .034, 1.5, 10), new T.MeshStandardMaterial({ color: 0xf7f7f2, roughness: .4 })); t.position.set(x, .75, -.55); t.castShadow = true; lukisan.add(t);
    const k = new T.Mesh(new T.PlaneGeometry(.52, .36, 14, 2), matBendera); k.position.set(x + .28, 1.3, -.55); k.castShadow = true; lukisan.add(k);
  }

  // ---------- Rumput tiga dimensi ----------
  const gHelai = new T.BufferGeometry(); gHelai.setAttribute('position', new T.BufferAttribute(new Float32Array([-.022, 0, 0, .022, 0, 0, -.014, .55, 0, .014, .55, 0, 0, 1, 0]), 3)); gHelai.setAttribute('normal', new T.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); gHelai.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const matHelai = tampal(new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide }), s => {
    ganti(s, 'vertexShader', '#include <common>', '#include <common>\nuniform float uMasa; varying float vT;');
    ganti(s, 'vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvT=position.y; vec2 gp=instanceMatrix[3].xz; float an=sin(uMasa*1.8+gp.x*.9+gp.y*.6)*.16+sin(uMasa*4.1+gp.x*3.)*.05; transformed.x+=an*position.y*position.y+.0; transformed.z+=position.y*position.y*.18;');
    ganti(s, 'fragmentShader', '#include <common>', '#include <common>\nvarying float vT;'); ganti(s, 'fragmentShader', '#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(.45,1.25,vT);');
    ganti(s, 'fragmentShader', '#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
    s.fragmentShader = s.fragmentShader.replace(/}\s*$/, 'gl_FragColor.a=2.;\n}');                               // tanda: boleh berada di hadapan watak
  });
  const bilRumput = TAHAP[3].rumput, helai = new T.InstancedMesh(gHelai, matHelai, bilRumput); helai.receiveShadow = true; helai.frustumCulled = false; lukisan.add(helai);
  { let i = 0; const c = new T.Color(); let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    while (i < bilRumput) {
      const depan = i % 9 === 0, z = depan ? 1.15 + rnd() * 1.1 : -1.1 - rnd() ** .8 * 7.6, x = (rnd() - .5) * (depan ? 22 : 30), g = nada(x * .55 + 3, z * 1.1 + 5);
      if (depan ? g < .5 : g < .28 + .35 * licin(-3.2, -1.1, z) || tanah(x, z) < -.12) { if (rnd() < .92) continue; if (tanah(x, z) < -.12) continue; }
      if (Math.abs(Math.abs(x) - 1.3) < .2 || (depan && Math.abs(x) < .1)) { if (z > -2.7) continue; }           // garisan penamat mesti sentiasa nampak
      const t = (depan ? .1 : .09) + rnd() * (depan ? .13 : .13) + (z < -6.5 ? .12 : 0);
      M4.compose(new T.Vector3(x, tanah(x, z) - .02, z), Q.setFromEuler(E.set((rnd() - .5) * .5, (rnd() - .5) * 1.6, (rnd() - .5) * .6)), new T.Vector3(1 + rnd(), t, 1)); helai.setMatrixAt(i, M4);
      helai.setColorAt(i, c.setHSL(.235 + rnd() * .06, .5 + rnd() * .15, .27 + rnd() * .13)); i++;
    } }

  // ---------- Sungai: peta aliran + pantulan satah + Fresnel ----------
  const rtCermin = new T.WebGLRenderTarget(512, 256, { type: T.HalfFloatType });
  const matAir = new T.ShaderMaterial({ uniforms: { ...U, tCermin: { value: rtCermin.texture }, tNormal: { value: rumput.normalMap }, tAliran: { value: tAliran }, uKabus: { value: .01 } },
    vertexShader: 'varying vec3 vW; varying vec4 vP; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; vP=projectionMatrix*viewMatrix*vec4(vW,1.); gl_Position=vP; }',
    fragmentShader: HINGAR + LANGIT + `varying vec3 vW; varying vec4 vP; uniform sampler2D tCermin,tNormal,tAliran; uniform vec3 uMata,uSuria,uCahaya; uniform float uKabus;
      vec2 riak(vec2 uv){ return texture2D(tNormal,uv).xy*2.-1.; }
      void main(){
        vec2 al=(texture2D(tAliran,vW.xz*vec2(.03,.06)).rg*2.-1.)*vec2(1.,-.6), uv=vW.xz*vec2(.11,.2);   // dua fasa supaya aliran tidak meregang
        float f0=fract(uMasa*.11), f1=fract(uMasa*.11+.5), w=abs(1.-2.*f0);
        vec2 n=mix(riak(uv-al*f0*.6),riak(uv+.37-al*f1*.6),w)+.5*mix(riak(uv*2.7-al*f0*1.3),riak(uv*2.7+.61-al*f1*1.3),w);
        vec3 N=normalize(vec3(n.x*.12,1.,n.y*.16)), Vv=normalize(uMata-vW); float jauh=length(uMata-vW);
        vec2 s=vP.xy/vP.w*.5+.5; s.y=1.-s.y; vec3 pantul=min(texture2D(tCermin,clamp(s+n*vec2(.014,.03),.002,.998)).rgb,vec3(1.05));
        float fr=.03+.97*pow(1.-max(dot(N,Vv),0.),4.);                                                      // Fresnel
        vec3 dasar=mix(vec3(.05,.23,.25),vec3(.12,.36,.33),fbm(vW.xz*.4))*mix(1.,.16,uGelap);
        vec3 c=mix(dasar,pantul,clamp(fr*1.15+.12,0.,.94));
        vec3 Nk=normalize(vec3(n.x*.3,1.,n.y*.34)); c+=min(uCahaya*pow(max(dot(Nk,normalize(Vv+uCakera)),0.),700.)*.5,vec3(1.3))*mix(1.,.6,uGelap);                                       // kilauan
        float buih=smoothstep(.62,.8,fbm(vW.xz*vec2(1.2,2.6)-al*uMasa*.35)+.32*smoothstep(-10.6,-8.6,vW.z)); c+=buih*.22*mix(1.,.3,uGelap);
        float k=1.-exp(-uKabus*uKabus*jauh*jauh); gl_FragColor=vec4(mix(c,uUfuk,k),1.); }` });
  const air = new T.Mesh(new T.PlaneGeometry(130, 24).rotateX(-Math.PI / 2), matAir); air.position.set(0, AIR, -19.5); lukisan.add(air);

  // ---------- Kabut berlapis ----------
  const matKabut = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, uniforms: { ...U, uPekat: { value: .5 } },
    vertexShader: 'varying vec2 vU; varying float vZ; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vZ=w.z; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: HINGAR + `uniform float uMasa,uPekat; uniform vec3 uUfuk,uHangat; varying vec2 vU; varying float vZ; void main(){ float n=fbm(vec2(vU.x*9.+uMasa*.02+vZ,vU.y*1.8-uMasa*.012)); float a=smoothstep(.3,.75,n)*smoothstep(0.,.18,vU.y)*pow(max(1.-vU.y,0.),1.6)*uPekat; gl_FragColor=vec4(mix(uUfuk,uHangat,.18)*1.02,a); }` });
  const kabut = [[-9.6, 1.5], [-17, 2.2], [-25.5, 3.4], [-40, 6.5]].map(([z, t]) => { const m = new T.Mesh(new T.PlaneGeometry(130, t), matKabut); m.position.set(0, AIR + t / 2, z); m.renderOrder = 5; lukisan.add(m); return m; });

  // ---------- Zarah: debunga, daun gugur, kelip-kelip, debu kaki ----------
  const N1 = TAHAP[3].zarah, gZarah = new T.BufferGeometry(); { const p = new Float32Array(N1 * 3), b = new Float32Array(N1 * 3); for (let i = 0; i < N1; i++) { p.set([(Math.random() - .5) * 22, Math.random() * 6, 1.5 - Math.random() * 10], i * 3); b.set([Math.random(), Math.random(), i % 5 === 0 ? 1 : 0], i * 3); } gZarah.setAttribute('position', new T.BufferAttribute(p, 3)); gZarah.setAttribute('benih', new T.BufferAttribute(b, 3)); }
  const matZarah = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, uniforms: { ...U, uTinggi: { value: 500 } },
    vertexShader: `attribute vec3 benih; uniform float uMasa,uTinggi,uGelap; varying vec3 vB; varying float vA; void main(){ vec3 p=position; float t=uMasa+benih.x*100.; vB=benih;
      if(benih.z>.5&&uGelap<.5){ p.y=mod(p.y-t*.38,6.); p.x+=sin(t*.9+benih.y*6.)*.9+mod(t*.25,4.)-2.; vA=smoothstep(0.,.4,p.y)*smoothstep(6.,5.,p.y); } else { p.x+=sin(t*.31)*1.2; p.y=mod(p.y+sin(t*.4)*.5,5.)*mix(1.,.55,uGelap)+.15; p.z+=cos(t*.27)*.6; vA=.5+.5*sin(t*(1.+benih.y*1.6)); }
      vec4 q=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position=q; gl_PointSize=uTinggi*(benih.z>.5&&uGelap<.5?.42:mix(.09,.2,uGelap))*(.6+benih.y*.7)/q.w; }`,
    fragmentShader: `uniform float uMasa,uGelap; varying vec3 vB; varying float vA; void main(){ vec2 q=gl_PointCoord*2.-1.; if(vB.z>.5&&uGelap<.5){ float a=uMasa*(1.+vB.x)+vB.y*6.; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; q.y/=.25+.35*abs(sin(a*.7)); float d=abs(q.y)-(1.-q.x*q.x)*.8; if(d>0.||abs(q.x)>1.)discard; gl_FragColor=vec4(mix(vec3(.62,.5,.1),vec3(.35,.55,.12),vB.y),vA); }
      else { float d=length(q), g=smoothstep(1.,0.,d); gl_FragColor=mix(vec4(1.25,1.15,.85,g*g*vA*.55),vec4(3.2,3.6,1.1,g*g*g*vA),uGelap); } }` });
  const zarah = new T.Points(gZarah, matZarah); zarah.frustumCulled = false; zarah.renderOrder = 6; lukisan.add(zarah);
  const N2 = 90, debu = [], gDebu = new T.BufferGeometry(); gDebu.setAttribute('position', new T.BufferAttribute(new Float32Array(N2 * 3), 3)); gDebu.setAttribute('sifat', new T.BufferAttribute(new Float32Array(N2 * 2), 2));
  const matDebu = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, uniforms: matZarah.uniforms,
    vertexShader: 'attribute vec2 sifat; uniform float uTinggi; varying float vA; void main(){ vA=sifat.x; vec4 q=projectionMatrix*viewMatrix*vec4(position,1.); gl_Position=q; gl_PointSize=uTinggi*sifat.y/q.w; }',
    fragmentShader: 'uniform float uGelap; varying float vA; void main(){ float g=smoothstep(1.,.1,length(gl_PointCoord*2.-1.)); gl_FragColor=vec4(vec3(.72,.6,.43)*mix(1.,.3,uGelap),g*vA*.5); }' });
  const awanDebu = new T.Points(gDebu, matDebu); awanDebu.frustumCulled = false; awanDebu.renderOrder = 7; lukisan.add(awanDebu);

  // ---------- Satah watak: bayang, pantulan dan kedalaman ----------
  const tWatak = new T.CanvasTexture(document.createElement('canvas')); tWatak.colorSpace = T.NoColorSpace; tWatak.premultiplyAlpha = true; tWatak.generateMipmaps = false; tWatak.minFilter = T.LinearFilter;
  const satah = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...U, map: { value: tWatak } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D map; uniform float uGelap; varying vec2 vU; void main(){ vec4 c=texture2D(map,vU); if(c.a<.5)discard; gl_FragColor=vec4(pow(c.rgb/c.a,vec3(2.2))*mix(.85,.4,uGelap),1.); }' }));
  satah.customDepthMaterial = new T.MeshDepthMaterial({ map: tWatak, alphaTest: .5, side: T.DoubleSide }); satah.castShadow = true; satah.frustumCulled = false; lukisan.add(satah);

  // ---------- Pasca proses ----------
  const layar = new T.Scene(), kosong = new T.PerspectiveCamera(), segi = new T.Mesh(new T.PlaneGeometry(2, 2)); segi.frustumCulled = false; layar.add(segi);
  const laluan = (fs, uniforms, lain = {}) => new T.ShaderMaterial({ vertexShader: PENUH, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...lain });
  const jalan = (m, rt) => { segi.material = m; R.setRenderTarget(rt); R.render(layar, kosong); };
  const hdr = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, ...o });
  let rt, rtUdara, rantai = [], cfg = TAHAP[tahapMula], tahap = tahapMula, saizLama = [0, 0, 0];

  const mUdara = laluan(`precision highp sampler2DShadow; varying vec2 vUv; ${HINGAR}${DUNIA}
    uniform sampler2DShadow tBayang; uniform mat4 uMatBayang; uniform vec3 uHangat,uCahaya,uCakera; uniform vec3 uTitik[4]; uniform float uMasa,uGelap,uLampu; uniform vec2 uSuriaUv;
    void main(){
      vec3 d=sinar(vUv); float j=min(jarak(vUv),34.), g=acak(gl_FragCoord.xy+fract(uMasa)*7.); vec3 c=vec3(0.);
      // Pencahayaan isi padu: berjalan di sepanjang sinar, periksa peta bayang di setiap langkah
      float mula=8., langkah=(j-mula)/float(LANGKAH), m=pow(max(dot(normalize(d),uCakera),0.),6.);
      if(langkah>0.) for(int i=0;i<LANGKAH;i++){ float t=mula+(float(i)+g)*langkah; vec3 p=uMata+d*(t/JARAK); float tumpat=exp(-max(p.y,0.)*.42)*(.45+.9*hingar(p.xy*vec2(.5,.9)+vec2(uMasa*.12,p.z*.4)));
        vec4 q=uMatBayang*vec4(p,1.); q.xyz/=q.w; float b=(all(greaterThan(q.xy,vec2(0.)))&&all(lessThan(q.xy,vec2(1.))))?texture(tBayang,vec3(q.xy,q.z-.002)):1.;
        c+=uCahaya*b*tumpat*langkah*(mix(.00028,.0011,uGelap)+mix(.0021,.0075,uGelap)*m);
        if(uLampu>0.) for(int k=0;k<4;k++){ vec3 v=uTitik[k]-p; float r=dot(v,v), kon=smoothstep(-.35,.9,v.y/sqrt(r)); c+=vec3(1.,.55,.2)*tumpat*langkah*.05*(.3+kon)/(.35+r)*uLampu; } }
      // Jejari matahari: kesan awan dan pokok yang menghalang cakera matahari
      vec2 u=vUv, s=(uSuriaUv-vUv)/20.; float jej=0., a=1.; u+=s*g; for(int i=0;i<20;i++){ float buka=(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))?1.:step(120.,jarak(clamp(u,0.,1.))); jej+=buka*a; a*=.95; u+=s; }
      vec2 e=(uSuriaUv-vUv)*vec2((uTingkap.z-uTingkap.x)/(uTingkap.w-uTingkap.y),1.); jej=jej/13.*exp(-dot(e,e)*1.5);
      gl_FragColor=vec4(c+uHangat*jej*mix(.2,.12,uGelap),1.); }`,
    { ...U, tDalam: { value: null }, tBayang: { value: null }, uMatBayang: { value: new T.Matrix4() }, uTitik: { value: LAMPU }, uSuriaUv: { value: new T.Vector2() } }, { defines: { LANGKAH: 10 } });
  const mTurun = laluan('varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; uniform float uAwal; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i%2==0?-1.:1.,i<2?-1.:1.); vec3 q=min(texture2D(t,vUv+o*uPx).rgb,vec3(12.)); if(!(q.r>=0.&&q.g>=0.&&q.b>=0.)) q=vec3(0.); if(uAwal>.5){ float l=max(q.r,max(q.g,q.b)); q*=smoothstep(1.15,2.4,l); q/=1.+l*.15; } c+=q; } gl_FragColor=vec4(c*.25,1.); }', { t: { value: null }, uPx: { value: new T.Vector2() }, uAwal: { value: 0 } });
  const mNaik = laluan('varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 o=vec2(i==0?1.:i==1?-1.:0.,i==2?1.:i==3?-1.:0.)*uPx; c+=texture2D(t,vUv+o).rgb*2.; vec2 q=vec2(i%2==0?-1.:1.,i<2?-1.:1.)*uPx; c+=texture2D(t,vUv+q).rgb; } gl_FragColor=vec4(c/16.*.8,1.); }', { t: { value: null }, uPx: { value: new T.Vector2() } }, { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor });
  const mAkhir = laluan(`varying vec2 vUv; ${HINGAR}${DUNIA}${LANGIT}
    uniform sampler2D tWarna,tUdara,tSinar,tWatak; uniform vec3 uCahaya; uniform float uDedah; uniform vec2 uPx,uSuriaUv;
    vec3 ACES(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(.0001)),vec3(1./2.4))-.055,step(.0031308,c)); }
    // Pantulan ruang skrin pada lopak: sinar pantulan dijejak dalam penimbal kedalaman
    vec3 ssr(vec3 p,vec3 d,out float ada){ vec3 n=normalize(vec3((fbm(p.xz*2.2+uMasa*.12)-.5)*.03,1.,(fbm(p.xz*2.2+9.-uMasa*.1)-.5)*.03)), r=reflect(normalize(d),n); float t=.05, l=.1; ada=0.; vec3 q=vec3(0.);
      for(int i=0;i<SSR;i++){ t+=l; l*=1.23; q=kepadaUv(p+r*t); if(any(lessThan(q.xy,vec2(0.)))||any(greaterThan(q.xy,vec2(1.)))) break; float z=jarak(q.xy); if(z<q.z-.02&&q.z-z<l*1.6+.3){ ada=1.; break; } }
      vec2 tepi=smoothstep(vec2(0.),vec2(.08),q.xy)*smoothstep(vec2(1.),vec2(.92),q.xy); vec3 lt=langit(r,0.); if(ada>.5){ float k=tepi.x*tepi.y; return mix(lt,texture2D(tWarna,clamp(q.xy,0.,1.)).rgb,k); } return lt; }
    void main(){
      vec4 s=texture2D(tWarna,vUv); vec3 c=s.rgb; float j=jarak(vUv); vec3 d=sinar(vUv);
      #if SSR>0
      float basah=clamp(1.-s.a,0.,1.); if(basah>.02){ float ada; vec3 q=ssr(uMata+d*(j/JARAK),d,ada); q=min(q,vec3(1.1)); float fr=.04+.96*pow(1.-clamp(-normalize(d).y,0.,1.),5.); c=mix(c,q,basah*clamp(fr*1.25,0.,.85)); }
      #endif
      vec3 udara=vec3(0.);
      #if UDARA>0
      for(int i=0;i<4;i++) udara+=texture2D(tUdara,vUv+vec2(i%2==0?-1.:1.,i<2?-1.:1.)*uPx*3.).rgb; udara*=.25;
      #endif
      vec3 sinar_=texture2D(tSinar,vUv).rgb*.42;
      c=srgb(ACES((c+udara+sinar_)*uDedah));
      // Gred warna: bayang sejuk, cahaya hangat, tepu sedikit
      float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,mix(1.16,1.05,uGelap)); c+=mix(vec3(-.012,.0,.022),vec3(.022,.008,-.02),l)*(1.-uGelap*.5); c=mix(c,c*c*(3.-2.*c),.22);
      // Watak kartun digabung selepas tone mapping supaya warna yang dipilih murid kekal tepat
      vec4 w=texture2D(tWatak,vUv);
      if(w.a>.003){
        vec3 k=w.rgb/w.a; vec2 a=normalize((uSuriaUv-vUv)*vec2(1.,uPx.x/uPx.y))*vec2(uPx.x,uPx.y);
        float t1=texture2D(tWatak,vUv+a*3.).a, t2=texture2D(tWatak,vUv+a*9.).a, t3=texture2D(tWatak,vUv+a*20.).a, b1=texture2D(tWatak,vUv-a*14.).a;
        float rim=clamp(1.-t1*.6-t2*.4,0.,1.), kulit=smoothstep(.12,.3,k.r-k.b)*smoothstep(.55,.8,k.r)*smoothstep(-.02,.08,k.r-k.g)*smoothstep(.35,.5,k.g);
        k*=mix(vec3(1.),vec3(.74,.8,1.),uGelap); k*=1.-.1*(1.-b1);                                             // sisi jauh dari matahari
        k+=kulit*vec3(.2,.055,.015)*(1.-t3)*mix(1.,.4,uGelap);                                                // serakan bawah permukaan pada kulit
        k+=mix(vec3(1.,.86,.55),vec3(.45,.6,1.),uGelap)*rim*.5*(.35+k);                                       // cahaya tepi
        float y=(uMata+d).y; k*=1.-.2*smoothstep(.45,.0,y); k+=udara*.35*(1.-k);
        float hadapan=clamp(s.a-1.,0.,1.)*step(j,JARAK-.05); c=mix(c,k,w.a*(1.-hadapan)); }
      c+=(acak(gl_FragCoord.xy)-.5)/255.; gl_FragColor=vec4(c,1.); }`,
    { ...U, tWarna: { value: null }, tDalam: { value: null }, tUdara: { value: null }, tSinar: { value: null }, tWatak: { value: tWatak }, uDedah: { value: 1 }, uPx: { value: new T.Vector2() }, uSuriaUv: mUdara.uniforms.uSuriaUv }, { defines: { SSR: 0, UDARA: 0 } });

  // ---------- Kawalan ----------
  function setTahap(n) {
    tahap = n; cfg = TAHAP[n]; suria.shadow.mapSize.set(cfg.bayang, cfg.bayang); suria.shadow.map?.dispose(); suria.shadow.map = null;
    helai.count = cfg.rumput; gZarah.setDrawRange(0, cfg.zarah); mUdara.defines.LANGKAH = cfg.udara || 1; mAkhir.defines.SSR = cfg.ssr; mAkhir.defines.UDARA = cfg.udara; mUdara.needsUpdate = mAkhir.needsUpdate = true; saizLama = [0, 0, 0];
  }
  /** W, H dalam piksel CSS; tingkap = [kiri, bawah, kanan, atas] dalam unit dunia. Pulangkan skala piksel untuk kanvas watak. */
  function saiz(W, H, dpr, tingkap) {
    const p = Math.min(dpr, cfg.px); U.uTingkap.value.fromArray(tingkap); satah.scale.set(tingkap[2] - tingkap[0], tingkap[3] - tingkap[1], 1); satah.position.set((tingkap[0] + tingkap[2]) / 2, (tingkap[1] + tingkap[3]) / 2, 0);
    const w = Math.max(2, Math.round(W * p)), h = Math.max(2, Math.round(H * p));
    if (w !== saizLama[0] || h !== saizLama[1] || tahap !== saizLama[2]) {
      saizLama = [w, h, tahap]; R.setPixelRatio(1); R.setSize(w, h, false); rt?.depthTexture?.dispose(); rt?.dispose(); rtUdara?.dispose(); rantai.forEach(r => r.dispose());
      rt = hdr(w, h, { depthBuffer: true, samples: cfg.msaa, depthTexture: new T.DepthTexture(w, h, T.FloatType) }); rtUdara = hdr(w >> 2 || 1, h >> 2 || 1); rantai = []; for (let i = 1; i < 6; i++) rantai.push(hdr(Math.max(1, w >> i), Math.max(1, h >> i)));
      rtCermin.setSize(cfg.pantul, Math.max(64, Math.round(cfg.pantul * h / w))); mAkhir.uniforms.uPx.value.set(1 / w, 1 / h); matZarah.uniforms.uTinggi.value = h * D / (tingkap[3] - tingkap[1]);
      mAkhir.uniforms.tWarna.value = rt.texture; mAkhir.uniforms.tDalam.value = mUdara.uniforms.tDalam.value = rt.depthTexture; mAkhir.uniforms.tUdara.value = rtUdara.texture; mAkhir.uniforms.tSinar.value = rantai[0].texture; tWatak.dispose();
    }
  }
  function suasana(malam) {
    const s = SUASANA[malam ? 'malam' : 'siang']; for (const [k, v] of [['uAtas', s.atas], ['uUfuk', s.ufuk], ['uHangat', s.hangat], ['uCahaya', s.suria]]) U[k].value.set(v); U.uCahaya.value.multiplyScalar(s.kuat);
    U.uGelap.value = s.gelap; U.uLampu.value = s.lampu; suria.color.set(s.suria); suria.intensity = s.kuat; kubah.color.set(s.langit); kubah.groundColor.set(s.tanah); kubah.intensity = s.ambien; lukisan.fog.color.set(s.ufuk); lukisan.fog.density = matAir.uniforms.uKabus.value = s.kabus;
    matKabut.uniforms.uPekat.value = s.kabut; matBohlam.emissiveIntensity = s.lampu * 9; titik.forEach(l => { l.intensity = s.lampu * 22; }); mAkhir.uniforms.uDedah.value = s.dedah;
    matLangit.uniforms.uCak.value = 0; env?.dispose(); env = pmrem.fromScene(bilik, 0, .1, 100); lukisan.environment = env.texture; lukisan.environmentIntensity = s.env; matLangit.uniforms.uCak.value = 1;
  }
  function tiup(x, arah) { for (let i = 0; i < 7 && debu.length < N2; i++) debu.push({ x: x + (Math.random() - .5) * .3, y: .05, z: .25 + Math.random() * .5, vx: arah * (.3 + Math.random()), vy: .25 + Math.random() * .6, h: 1, r: .18 + Math.random() * .25 }); }
  const unjuran = (c, k, b, a, t) => { const n = DEKAT / D; c.projectionMatrix.makePerspective(k * n, a * n, t * n, b * n, DEKAT, JAUH); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); };
  let bingkai = 0;
  function lukis(t, dt, kanvasWatak, kead) {
    U.uMasa.value = t; tWatak.image = kanvasWatak; tWatak.needsUpdate = true;
    const m = U.uMata.value, [k, b, a, at] = U.uTingkap.value.toArray(); m.x += (kead.pandang - m.x) * Math.min(1, dt * 2.2); m.y += (2.2 + kead.angkat - m.y) * Math.min(1, dt * 1.6);
    kead.kaki.forEach(([x, naik], i) => U.uKaki.value[i].set(x, .06, 1 - had(naik * 1.8, 0, .75), 0));
    for (let i = debu.length - 1; i >= 0; i--) { const d = debu[i]; d.h -= dt * 1.25; if (d.h <= 0) { debu.splice(i, 1); continue; } d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= .96; d.vy *= .97; }
    { const p = gDebu.attributes.position, s = gDebu.attributes.sifat; for (let i = 0; i < debu.length; i++) { const d = debu[i]; p.setXYZ(i, d.x, d.y, d.z); s.setXY(i, d.h, d.r * (2.4 - d.h * 1.4)); } p.needsUpdate = s.needsUpdate = true; gDebu.setDrawRange(0, debu.length); awanDebu.visible = debu.length > 0; }
    kamera.position.copy(m); unjuran(kamera, k - m.x, b - m.y, a - m.x, at - m.y); kamera.updateMatrixWorld();
    const c = CAKERA, su = D / -c.z; mUdara.uniforms.uSuriaUv.value.set((m.x + c.x * su - k) / (a - k), (m.y + c.y * su - b) / (at - b)); langit.position.copy(m);

    // 1. Pantulan satah: dunia dilihat dari bawah permukaan air
    if (bingkai++ % (tahap === 1 ? 3 : 1) === 0) {
      const mata = 2 * AIR - m.y; cermin.position.set(m.x, mata, m.z); unjuran(cermin, k - m.x, -(at - m.y), a - m.x, -(b - m.y)); cermin.updateMatrixWorld();
      const sorok = [air, padang, helai, zarah, awanDebu, satah, ...kabut], asal = sorok.map(o => o.visible); sorok.forEach(o => { o.visible = false; }); padang.visible = true; R.clippingPlanes = [new T.Plane(new T.Vector3(0, 1, 0), -AIR)]; const auto = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
      matLangit.uniforms.uCak.value = .08; R.setRenderTarget(rtCermin); R.render(lukisan, cermin); matLangit.uniforms.uCak.value = 1; R.clippingPlanes = []; R.shadowMap.autoUpdate = auto; sorok.forEach((o, i) => { o.visible = asal[i]; });
    }
    // 2. Dunia (peta bayang dikemas kini di sini)
    R.setRenderTarget(rt); R.render(lukisan, kamera);
    // 3. Cahaya isi padu + jejari matahari pada 1/4 resolusi
    if (cfg.udara && suria.shadow.map) { mUdara.uniforms.tBayang.value = suria.shadow.map.depthTexture || suria.shadow.map.texture; mUdara.uniforms.uMatBayang.value.copy(suria.shadow.matrix); jalan(mUdara, rtUdara); }
    // 4. Bloom: turun lima aras kemudian naik semula
    let sumber = rt; rantai.forEach((r, i) => { mTurun.uniforms.t.value = sumber.texture; mTurun.uniforms.uPx.value.set(.5 / sumber.width * 2, .5 / sumber.height * 2); mTurun.uniforms.uAwal.value = i ? 0 : 1; jalan(mTurun, r); sumber = r; });
    R.autoClear = false; for (let i = rantai.length - 1; i > 0; i--) { mNaik.uniforms.t.value = rantai[i].texture; mNaik.uniforms.uPx.value.set(1 / rantai[i].width, 1 / rantai[i].height); jalan(mNaik, rantai[i - 1]); } R.autoClear = true;
    // 5. SSR, ACES, gred warna dan watak
    jalan(mAkhir, null);
  }
  setTahap(tahapMula); suasana(false);
  return { saiz, lukis, suasana, setTahap, tiup, get tahap() { return tahap; }, piksel: dpr => Math.min(dpr, cfg.px), R };
}
