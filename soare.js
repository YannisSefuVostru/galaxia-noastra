// Sorii sistemelor solare: suprafață animată (granulație, pete solare, margini mai întunecate)
// + coroană cu raze de plasmă care se mișcă și erupții ocazionale.
import * as THREE from 'three';
import { GLSL_NOISE } from './util.js';

export const SUN_R = 0.75;          // de ~2 ori cât cel mai mare gigant gazos (0.38): steaua e obiectul dominant

// Suprafața: zgomot 3D pe sferă, animat în timp. Culorile sunt HDR (> 1), ca bloom-ul să le „simtă".
function sunSurface(color, seed){
  const mat = new THREE.ShaderMaterial({
    uniforms:{ uTime:{ value:0 }, uColor:{ value:new THREE.Color(color) }, uSeed:{ value:seed } },
    vertexShader:`
      varying vec3 vN; varying vec3 vViewN; varying vec3 vV;
      void main(){
        vN = normal;
        vec4 mv = modelViewMatrix*vec4(position, 1.0);
        vViewN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: GLSL_NOISE + `
      uniform float uTime, uSeed; uniform vec3 uColor;
      varying vec3 vN; varying vec3 vViewN; varying vec3 vV;
      void main(){
        vec3 p = vN + uSeed;
        float cells = fbm(p*7.0 + vec3(0.0, uTime*0.18, uTime*0.07));          // granulația (celule de convecție)
        float fine  = fbm(p*18.0 - vec3(uTime*0.35));
        float spots = smoothstep(0.64, 0.74, fbm(p*2.2 + vec3(uTime*0.015)));  // pete solare, se mișcă foarte încet
        float limb  = pow(max(dot(vViewN, vV), 0.0), 0.5);                     // marginea discului e mai întunecată
        vec3 hot = mix(uColor, vec3(1.0), 0.3);
        vec3 col = hot*(0.35 + 0.95*cells*cells + 0.3*fine);   // contrast mai mare: celulele se văd clar
        col = mix(col, uColor*0.35, spots*0.75);
        col *= mix(0.35, 1.0, limb)*1.35;                                       // puțin peste 1: detaliile rămân vizibile
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 48, 32), mat);
}

// Coroana: un pătrat întors mereu spre cameră. Strălucire care scade cu distanța, „raze" din
// zgomot care curg spre exterior și, din când în când (la ~7 secunde, la întâmplare), o erupție:
// un arc de plasmă care pornește de pe suprafață, urcă și se stinge.
function sunCorona(color, seed){
  const S = SUN_R*7;
  const mat = new THREE.ShaderMaterial({
    uniforms:{ uTime:{ value:0 }, uColor:{ value:new THREE.Color(color) }, uSeed:{ value:seed } },
    vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: GLSL_NOISE + `
      uniform float uTime, uSeed; uniform vec3 uColor; varying vec2 vUv;
      float h1(float x){ return fract(sin(x*127.1 + uSeed*31.7)*43758.5453); }
      void main(){
        vec2 p = (vUv*2.0 - 1.0)*${(S/2/SUN_R).toFixed(2)};                    // în raze solare
        float d = length(p), a = atan(p.y, p.x);
        float rays = fbm(vec3(cos(a)*4.0, sin(a)*4.0, d*1.2 - uTime*0.35 + uSeed));
        float glow = exp(-max(d - 1.0, 0.0)*3.2)*(0.35 + 1.0*rays*rays);
        float halo = exp(-max(d - 1.0, 0.0)*0.9)*0.05;
        // erupția
        float cyc = uTime/7.0 + uSeed, id = floor(cyc), ph = fract(cyc);
        float on = step(0.45, h1(id*1.7));                                      // nu la fiecare ciclu
        float fa = h1(id)*6.2831;
        float da = abs(atan(sin(a - fa), cos(a - fa)));
        float env = smoothstep(0.0, 0.12, ph)*smoothstep(0.75, 0.3, ph);
        float arc = exp(-pow(da/(0.08 + 0.1*ph), 2.0))*exp(-pow((d - 1.0 - 1.6*ph)/(0.25 + 0.4*ph), 2.0))*env*on;
        float I = (glow + halo + arc*3.0)*smoothstep(${(S/2/SUN_R).toFixed(2)}, ${(S/2/SUN_R*0.6).toFixed(2)}, d);
        gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.25)*I*0.9, 1.0);
      }`,
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(S, S), mat);
}

export function createSun(color, seed){
  const surface = sunSurface(color, seed), corona = sunCorona(color, seed);
  const q = new THREE.Quaternion();
  return {
    surface, corona,
    update(t, camera){
      surface.material.uniforms.uTime.value = t;
      corona.material.uniforms.uTime.value = t;
      corona.parent.getWorldQuaternion(q);
      corona.quaternion.copy(q.invert().multiply(camera.quaternion));     // mereu cu fața spre cameră
    },
  };
}
