// Centrul galaxiei: cele două găuri negre supermasive care orbitează una în jurul celeilalte.
import * as THREE from 'three';
import { camera, labelsEl, hitMeshes, reveal } from './core.js';
import { GLSL_NOISE, glowSprite } from './util.js';
import { GAURI_NEGRE } from './continut.js';
import { galaxy } from './galaxie.js';
import { focusCenter } from './navigatie.js';

export const BH_R = 0.9;              // raza umbrei negre
export const BH_ORBIT = 3.5;          // cât de departe e fiecare de centru (distanța dintre ele = dublul)
export const DISK_IN = BH_R*1.35, DISK_OUT = BH_R*3.8;   // disc puțin mai mic, ca să nu se suprapună


// Discul de acreție: gaz fierbinte care se rotește. Partea dinăuntru se rotește mai repede
// (ca în realitate). Ca dungile să nu se „încolăcească" la infinit, amestecăm lin două
// copii ale animației decalate în timp. Partea discului care vine spre cameră e mai
// strălucitoare (efectul Doppler relativist), exact ca în filmul Interstellar.
export function accretionDisk(hot, warm, layerBright, seed){
  const g = new THREE.RingGeometry(DISK_IN, DISK_OUT, 256, 6);
  const mat = new THREE.ShaderMaterial({
    uniforms:{ uTime:{value:0}, uHot:{value:new THREE.Color(hot)}, uWarm:{value:new THREE.Color(warm)},
               uBright:{value:layerBright}, uSeed:{value:seed}, uDim:{value:1} },
    vertexShader:`
      varying vec2 vP; varying vec3 vWorld; varying vec3 vTan;
      void main(){
        vP = position.xy;
        vWorld = (modelMatrix*vec4(position,1.0)).xyz;
        vTan = normalize(mat3(modelMatrix)*vec3(-position.y, position.x, 0.0));   // direcția de mișcare a gazului
        gl_Position = projectionMatrix*viewMatrix*vec4(vWorld,1.0);
      }`,
    fragmentShader: GLSL_NOISE + `
      uniform float uTime, uBright, uSeed, uDim; uniform vec3 uHot, uWarm;
      varying vec2 vP; varying vec3 vWorld; varying vec3 vTan;
      float streaks(float a, float r){
        vec3 q = vec3(cos(a), sin(a), 0.0);
        return 0.6*fbm(vec3(q.xy*2.2, r*7.0 + uSeed)) + 0.4*fbm(vec3(q.xy*6.0, r*22.0 + uSeed));
      }
      void main(){
        float r = length(vP), t = (r - ${DISK_IN.toFixed(3)})/${(DISK_OUT - DISK_IN).toFixed(3)};
        float ang = atan(vP.y, vP.x);
        float speed = 2.2/pow(r, 1.5);
        float T = 10.0, p1 = fract(uTime/T), p2 = fract(uTime/T + 0.5);
        float w1 = 1.0 - abs(p1*2.0 - 1.0);
        float s = mix(streaks(ang - p2*T*speed + 1.7, r), streaks(ang - p1*T*speed, r), w1);
        float shape = smoothstep(0.0, 0.06, t)*pow(1.0 - t, 1.7);
        float I = shape*(0.25 + 1.1*s*s)*(0.6 + 2.2*exp(-t*5.0));
        vec3 view = normalize(cameraPosition - vWorld);
        float doppler = 1.0 + 0.75*dot(vTan, view);
        vec3 col = mix(uWarm, uHot, exp(-t*3.5));
        gl_FragColor = vec4(col*I*doppler*uBright*uDim*1.8, 1.0);
      }`,
    transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending,
  });
  const m = new THREE.Mesh(g, mat); m.rotation.x = -Math.PI/2; return m;
}

// Inelul de fotoni: lumina discului curbată de gravitație în jurul umbrei. Îl desenăm pe un
// pătrat care stă mereu cu fața spre cameră; e mai lat când privești discul din lateral.
export function photonRing(hot, warm){
  const S = BH_R*5.6;
  const mat = new THREE.ShaderMaterial({
    uniforms:{ uTime:{value:0}, uHot:{value:new THREE.Color(hot)}, uWarm:{value:new THREE.Color(warm)}, uEdge:{value:0}, uDim:{value:1} },
    vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: GLSL_NOISE + `
      uniform float uTime, uEdge, uDim; uniform vec3 uHot, uWarm; varying vec2 vUv;
      void main(){
        vec2 p = (vUv*2.0 - 1.0)*${(S/2/BH_R).toFixed(3)};        // în unități de rază a umbrei
        float d = length(p), a = atan(p.y, p.x);
        float n = fbm(vec3(cos(a)*3.0, sin(a)*3.0, d*6.0 - uTime*0.15));
        float thin = exp(-pow((d - 1.04)/0.035, 2.0));                 // linia subțire, foarte luminoasă
        float wide = exp(-pow((d - 1.32)/0.3, 2.0))*(0.2 + 1.4*n*n);   // arcul gros de gaz curbat, cu dungi
        float vert = 0.2 + 0.8*pow(abs(p.y)/max(d, 0.001), 1.5);       // mai gros sus și jos (ca în imagine)
        float haze = exp(-pow((d - 1.0)/0.9, 2.0))*0.12;               // strălucire difuză
        float I = thin*1.3 + wide*vert*(0.5 + 1.4*uEdge)*1.5 + haze;
        I *= smoothstep(0.99, 1.01, d) * smoothstep(2.8, 2.3, d);      // nimic în umbră, margini line
        vec3 col = mix(uWarm, uHot, clamp(thin + 0.4, 0.0, 1.0));
        gl_FragColor = vec4(col*I*uDim, 1.0);
      }`,
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(S, S), mat);
}

export const blackHoles = GAURI_NEGRE.map((def, k) => {
  const group = new THREE.Group();
  galaxy.add(group);
  const tilt = new THREE.Group();                    // fiecare disc puțin înclinat altfel
  tilt.rotation.set(k ? -0.12 : 0.14, 0, k ? 0.08 : -0.1);
  group.add(tilt);
  // Umbra: o sferă perfect neagră care ascunde tot ce e în spatele ei
  // renderOrder: umbra se desenează DUPĂ stelele galaxiei (le acoperă cu negru), iar discul și inelul
  // DUPĂ umbră (partea din față a discului trece peste ea, cea din spate rămâne ascunsă).
  const shadow = new THREE.Mesh(new THREE.SphereGeometry(BH_R, 64, 48),
    new THREE.MeshBasicMaterial({ color:'#000000', transparent:true, opacity:1, depthWrite:true }));
  shadow.renderOrder = 5;
  tilt.add(shadow);
  // Disc „gros": cinci straturi foarte apropiate dau senzația de gaz cu volum
  const disks = [[-0.14, 0.28], [-0.07, 0.55], [0, 1], [0.07, 0.55], [0.14, 0.28]].map(([y, b], j) => {
    const d = accretionDisk(def.fierbinte, def.cald, b, k*13.7 + j*3.1); d.position.y = y; d.renderOrder = 10; tilt.add(d); return d;
  });
  const ring = photonRing(def.fierbinte, def.cald);
  ring.renderOrder = 10;
  group.add(ring);
  const glow = glowSprite(def.cald, 16, 0.22); group.add(glow);

  const hit = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 8), new THREE.MeshBasicMaterial({ visible:false }));
  hit.userData.idx = -2; group.add(hit); hitMeshes.push(hit);   // -2 = „centrul galaxiei"

  const name = document.createElement('div');
  name.className = 'bhname'; name.textContent = def.nume;
  name.style.setProperty('--c', def.cald);
  name.style.transitionDelay = (def.apare ?? 0) + 's';   // ordinea apariției se alege din continut.js
  document.body.appendChild(name);
  // Tot ce ține de gaura neagră trece pe stratul 1: se desenează DUPĂ lentila gravitațională
  // (vezi postprocesare.js). Sfera invizibilă pentru click rămâne pe stratul 0.
  group.traverse(o => { if (o !== hit) o.layers.set(1); });
  return { def, group, tilt, disks, ring, name, mats:[...disks.map(d => d.material), ring.material] };
});
let bhAngle = 0;

// Eticheta din vederea de ansamblu (doar un indiciu; numele apar abia când intri)
export const centerLabel = document.createElement('button');
centerLabel.dataset.id = 'inima';
centerLabel.className = 'label'; centerLabel.style.setProperty('--c', '#ffd7a0');
centerLabel.innerHTML = `<span class="ring"></span><span class="name">Inima galaxiei</span>`;
centerLabel.addEventListener('click', () => focusCenter());
labelsEl.appendChild(centerLabel);


// Animația (la fiecare cadru)
const tmp = new THREE.Vector3(), bhQ = new THREE.Quaternion(), bhN = new THREE.Vector3();
export function updateBlackHoles(dt, t){
  // Găurile negre: orbitează una în jurul celeilalte, discurile se rotesc, inelul privește spre cameră
  bhAngle += dt*0.09;                                     // mai aproape => orbitează mai repede (ca în realitate)
  blackHoles.forEach((b, k) => {
    const a = bhAngle + k*Math.PI;
    b.group.position.set(Math.cos(a)*BH_ORBIT, 0, Math.sin(a)*BH_ORBIT);
    b.group.scale.setScalar(Math.max(reveal.k, 1e-4));      // apar odată cu sistemele solare
    b.mats.forEach(m => { m.uniforms.uTime.value = t; });
    b.ring.parent.getWorldQuaternion(bhQ);
    b.ring.quaternion.copy(bhQ.invert().multiply(camera.quaternion));     // „billboard"
    // cât de „din lateral" privim discul: 0 = de sus, 1 = exact din lateral
    const n = bhN.set(0, 1, 0).applyQuaternion(b.tilt.getWorldQuaternion(bhQ));
    const v = b.group.getWorldPosition(tmp).sub(camera.position).normalize();
    b.ring.material.uniforms.uEdge.value = 1 - Math.abs(n.dot(v));
  });

}
