// Galaxia: golul din centru, inelul neregulat, brațele spirale, fundalul, nebuloasele.
import * as THREE from 'three';
import { scene, PR } from './core.js';
import { TAU, MOBILE, mulberry32, rnd, gauss, glowSprite, flareTexture } from './util.js';
import { starMaterial, pointCloud } from './stele.js';

// Forma galaxiei: în centru un GOL (doar găurile negre și câteva stele), în jurul lui un INEL
// dens și luminos, iar din inel pornesc BRAȚELE spiralei, până la marginea RADIUS.
export const RADIUS = 72, ARMS = 4, SPIN = 4.6;
export const VOID_R = 11;             // raza golului din centru
export const RING_R = 16;             // raza inelului dens de stele
export const galaxy = new THREE.Group();           // tot ce se rotește odată cu galaxia
scene.add(galaxy);

// Poziția exactă pe un braț al spiralei (folosită și pentru sistemele solare).
// Brațele încep din inel (r = RING_R), de aceea răsucirea se calculează de acolo.
export function spiralPoint(arm, r){
  const a = arm/ARMS*TAU + Math.max(0, r - RING_R)/(RADIUS - RING_R)*SPIN;
  return new THREE.Vector3(Math.cos(a)*r, 0, Math.sin(a)*r);
}

export const cCore = new THREE.Color('#ffd9a8'), cEdge = new THREE.Color('#8494ff'), cPink = new THREE.Color('#ff7cc0');
export const cWhite = new THREE.Color('#e4eaff');   // stele alb-albăstrui, mai strălucitoare, mai ales spre margini
export const N = innerWidth < 700 ? 55000 : 120000;

export const galaxyMat = starMaterial(2.6, 1);

// ---- Inelul neregulat ----
// Raza și înălțimea inelului variază lin cu unghiul (sume de sinusuri cu faze aleatoare),
// așa că pe alocuri e mai spre centru, pe alocuri mai spre exterior, mai sus sau mai jos.
export const ringRand = mulberry32(2025);                    // sămânță fixă: aceeași formă la fiecare încărcare
export const RP = Array.from({length:6}, () => ringRand()*TAU);
export const ringRadiusAt = a => RING_R + 2.4*Math.sin(2*a + RP[0]) + 1.4*Math.sin(3*a + RP[1]) + 0.8*Math.sin(5*a + RP[2]);
export const ringHeightAt = a => 1.2*Math.sin(2*a + RP[3]) + 0.6*Math.sin(3*a + RP[4]);
// Paleta inelului: majoritatea aurii, dar și portocalii, roz, alb-albastre și violete
export const RING_COLORS = [['#ffd9a8', 0.46], ['#ffab6b', 0.16], ['#ff7cc0', 0.15], ['#dfe7ff', 0.14], ['#b48cff', 0.09]]
  .map(([c, w]) => [new THREE.Color(c), w]);
export function ringColor(){ let x = Math.random(); for (const [c, w] of RING_COLORS){ if ((x -= w) < 0) return c; } return RING_COLORS[0][0]; }
// „Grămezi" de stele (roiuri) de-a lungul inelului, fiecare cu poziția, mărimea și culoarea ei
export const CLUMPS = Array.from({length:14}, () => ({
  a: ringRand()*TAU, w: 0.08 + ringRand()*0.25,       // unghi și lățime pe cerc
  dr: (ringRand() - 0.5)*6, dy: (ringRand() - 0.5)*2.4, // mai spre interior/exterior, mai sus/jos
  rw: 0.8 + ringRand()*2, color: RING_COLORS[Math.floor(ringRand()*RING_COLORS.length)][0],
}));


export const galaxyPoints = pointCloud(N, (i, p, c) => {
  const kind = Math.random();
  if (kind < 0.006){                                  // golul: doar câteva stele rare, slabe
    const a = Math.random()*TAU, r = 2 + Math.sqrt(Math.random())*(VOID_R - 2);
    p.set(Math.cos(a)*r, rnd(1)*1.2, Math.sin(a)*r);
    c.copy(cWhite).multiplyScalar(0.35 + Math.random()*0.4);
    return;
  }
  if (kind < 0.2){                                    // inelul din jurul golului
    if (Math.random() < 0.42){                        // ...o parte din stele stau în roiuri
      const k = CLUMPS[Math.floor(Math.random()*CLUMPS.length)];
      const a = k.a + gauss()*k.w, r = ringRadiusAt(a) + k.dr + gauss()*k.rw;
      p.set(Math.cos(a)*r, ringHeightAt(a) + k.dy + gauss()*0.6, Math.sin(a)*r);
      c.copy(k.color).lerp(ringColor(), 0.3).multiplyScalar(0.55 + Math.random()*0.45);
    } else {                                          // ...restul, împrăștiate în jurul cercului deformat
      const a = Math.random()*TAU, r = ringRadiusAt(a) + rnd(1.5)*5.5;
      p.set(Math.cos(a)*r, ringHeightAt(a) + rnd(1.4)*(2.2 - Math.min(1.4, Math.abs(r - ringRadiusAt(a))*0.25)), Math.sin(a)*r);
      c.copy(ringColor()).multiplyScalar(0.4 + Math.random()*0.55);
    }
    keepOutOfVoid(p, c);
    return;
  }
  const r = RING_R - 2 + Math.pow(Math.random(), 1.45)*(RADIUS - RING_R + 2);   // mai multe stele spre interior
  const edge = Math.max(0, (r - RING_R)/(RADIUS - RING_R));   // 0 = la inel, 1 = la margine
  if (kind < 0.3){                                    // praf difuz între brațe
    const a = Math.random()*TAU;
    p.set(Math.cos(a)*r, rnd(2)*1.5, Math.sin(a)*r);
  } else {                                            // brațele spirale: groase lângă inel, mai subțiri spre margine
    p.copy(spiralPoint(Math.floor(Math.random()*ARMS), r));
    const spread = 2 + 7*Math.pow(1 - edge, 2) + 4*edge;
    const pw = 1.8 + 0.8*edge;                        // lângă centru, stelele umplu tot brațul, nu doar mijlocul lui
    p.x += rnd(pw)*spread; p.z += rnd(pw)*spread;
    p.y += rnd(2)*(3.2*Math.exp(-edge*3) + 0.7);
  }
  c.copy(cCore).lerp(cEdge, Math.min(1, edge*1.25));
  if (Math.random() < 0.13) c.lerp(cPink, 0.6);
  if (Math.random() < 0.15 + edge*0.25) c.lerp(cWhite, 0.55);
  c.multiplyScalar((0.75 + Math.random()*0.35) * (0.55 + edge*0.8));   // marginile primesc un plus de luminozitate
  keepOutOfVoid(p, c);
}, galaxyMat);
// Stelele care, din cauza împrăștierii, ar ajunge în gol sunt „stinse" (culoare neagră = invizibilă,
// pentru că stelele se adună prin lumină). Rămân doar câteva, ca golul să nu fie complet gol.
export function keepOutOfVoid(p, c){
  const d = Math.hypot(p.x, p.z);
  const kill = d < VOID_R - 2.5 ? 0.97 : d < VOID_R ? 0.97*(VOID_R - d)/2.5 : 0;   // margine treptată
  if (Math.random() < kill) c.setRGB(0, 0, 0);
}
galaxy.add(galaxyPoints);

// ---- Benzile de praf întunecat ----
// La galaxiile reale, praful dintre stele formează dâre întunecate pe marginea interioară a
// brațelor. Aici: mii de particule moi, închise la culoare, care NU adaugă lumină (ca stelele),
// ci acoperă parțial ce e în spatele lor. De foarte aproape dispar, ca să nu devină pete uriașe.
const DUST_N = MOBILE ? 4000 : 9000;
const dustPos = new Float32Array(DUST_N*3), dustSize = new Float32Array(DUST_N);
for (let i=0;i<DUST_N;i++){
  let x, y, z;
  if (i < DUST_N*0.82){                               // pe brațe, puțin în urma liniei lor
    const r = RING_R + 3 + Math.pow(Math.random(), 1.3)*(RADIUS*0.88 - RING_R - 3);
    const p = spiralPoint(Math.floor(Math.random()*ARMS), r);
    const a = Math.atan2(p.z, p.x) - 0.13 + gauss()*0.035, spread = 0.8 + r*0.025;
    x = Math.cos(a)*r + gauss()*spread; z = Math.sin(a)*r + gauss()*spread; y = gauss()*0.35;
  } else {                                            // câteva pete pe marginea interioară a inelului
    const a = Math.random()*TAU, r = ringRadiusAt(a) - 2.5 + gauss()*1.2;
    x = Math.cos(a)*r; z = Math.sin(a)*r; y = ringHeightAt(a) + gauss()*0.3;
  }
  dustPos.set([x, y, z], i*3);
  dustSize[i] = 2 + Math.random()*4;                  // mărimea în unități ale lumii
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSize, 1));
export const dustMat = new THREE.ShaderMaterial({
  uniforms:{ uScale:{ value:innerHeight*PR/(2*Math.tan(27.5*Math.PI/180)) }, uPR:{ value:PR }, uDim:{ value:1 } },
  vertexShader:`attribute float aSize; uniform float uScale, uPR; varying float vA;
    void main(){
      vec4 mv = modelViewMatrix*vec4(position, 1.0); gl_Position = projectionMatrix*mv;
      float d = -mv.z;
      gl_PointSize = clamp(aSize*uScale/d, 1.0, 80.0*uPR);
      vA = smoothstep(4.0, 22.0, d);
    }`,
  fragmentShader:`uniform float uDim; varying float vA;
    void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
      gl_FragColor = vec4(0.03, 0.015, 0.02, a*a*0.2*vA*uDim); }`,
  transparent:true, depthWrite:false, blending:THREE.NormalBlending,
});
const dust = new THREE.Points(dustGeo, dustMat);
dust.renderOrder = 1;                                 // după stele, ca să le poată acoperi
// Dezactivate (nu au plăcut). Pune `true` ca să apară din nou.
export const DUST_ENABLED = false;
if (DUST_ENABLED) galaxy.add(dust);

// Stelele îndepărtate din fundal (nu se rotesc cu galaxia)
export const bgMat = starMaterial(17, 0);
scene.add(pointCloud(6000, (i, p, c) => {
  p.randomDirection().multiplyScalar(500 + Math.random()*500);
  const k = Math.random();                            // culori reale de stele: albastre, albe, gălbui, portocalii
  if (k < 0.45)      c.setHSL(0.62, 0.55, 0.82);
  else if (k < 0.8)  c.setHSL(0.6, 0.1, 0.92);
  else if (k < 0.93) c.setHSL(0.13, 0.6, 0.8);
  else               c.setHSL(0.06, 0.75, 0.72);
  c.multiplyScalar(0.7 + Math.random()*0.5);
}, bgMat));

// Câteva zeci de stele foarte strălucitoare în fundal, cu „raze" în cruce (ca în fotografiile astronomice)
export const FLARE = flareTexture();
for (let i=0;i<70;i++){
  const m = new THREE.SpriteMaterial({ map:FLARE, color:new THREE.Color().setHSL(Math.random()<0.6?0.6:0.1, 0.5, 0.85),
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, opacity:0.55 + Math.random()*0.45 });
  const s = new THREE.Sprite(m);
  s.position.randomDirection().multiplyScalar(560 + Math.random()*300);
  s.scale.setScalar(9 + Math.random()*16);
  s.material.rotation = Math.random()*0.6;
  scene.add(s);
}
export const hazeSprites = [];                               // ceața (se estompează când intri în centru sau într-un sistem)
// Lumina caldă a inelului: un disc plat, cu o textură care e luminoasă doar pe cerc și se stinge
// spre interior (golul rămâne întunecat) și spre exterior.
{
  const inner = VOID_R - 3, outer = RING_R + 9, g = new THREE.RingGeometry(inner, outer, 160, 1);
  const pos = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3();
  for (let i=0;i<pos.count;i++){ v.fromBufferAttribute(pos, i); uv.setXY(i, (v.length() - inner)/(outer - inner), 0.5); }
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 1;
  const cx = cv.getContext('2d'), lg = cx.createLinearGradient(0, 0, 256, 0);
  const peak = (RING_R - inner)/(outer - inner);
  lg.addColorStop(0, 'rgba(255,200,150,0)'); lg.addColorStop(peak*0.6, 'rgba(255,200,150,.25)');
  lg.addColorStop(peak, 'rgba(255,214,170,1)'); lg.addColorStop(Math.min(1, peak + 0.25), 'rgba(255,170,200,.3)');
  lg.addColorStop(1, 'rgba(255,170,200,0)');
  cx.fillStyle = lg; cx.fillRect(0, 0, 256, 1);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const aura = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map:tex, transparent:true, opacity:0.22,
    depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending }));
  aura.rotation.x = -Math.PI/2; aura.userData.base = 0.09; aura.material.opacity = 0.09;
  galaxy.add(aura); hazeSprites.push(aura);
  // Lumină difuză pe fiecare roi de stele, în culoarea lui (inelul nu mai strălucește uniform)
  for (const k of CLUMPS){
    const r = ringRadiusAt(k.a) + k.dr, o = 0.08 + ringRand()*0.1;
    const s = glowSprite(k.color, 7 + k.w*30, o);
    s.position.set(Math.cos(k.a)*r, ringHeightAt(k.a) + k.dy, Math.sin(k.a)*r);
    s.userData.base = o; galaxy.add(s); hazeSprites.push(s);
  }
}

// Nebuloase: pete mari, colorate, foarte transparente
export const nebulaColors = ['#7a4dff','#ff5fa8','#4d7aff','#b84dff'];
for (let i=0;i<64;i++){
  const p = spiralPoint(i%ARMS, RING_R + 2 + Math.random()*(RADIUS - RING_R - 8));
  p.x += rnd(1)*5; p.z += rnd(1)*5;
  const s = glowSprite(nebulaColors[i%4], 18 + Math.random()*26, 0.05 + Math.random()*0.07);
  s.position.copy(p); s.userData.base = s.material.opacity; galaxy.add(s); hazeSprites.push(s);
}

