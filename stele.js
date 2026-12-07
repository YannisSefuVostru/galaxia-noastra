// Stelele: shaderul care desenează fiecare stea și funcția care creează un nor de stele.
import * as THREE from 'three';
import { PR } from './core.js';
import { TAU } from './util.js';

// Shader = mic program care rulează pe placa video și desenează fiecare stea
export const starVertex = `
  attribute float aSize; attribute float aPhase; attribute vec3 aColor;
  uniform float uTime, uSize, uPR;
  uniform vec3 uFocus; uniform float uFocusR;        // „bula": centrul și raza zonei golite de stele decorative
  varying vec3 vColor; varying float vDepth; varying float vBright; varying float vFocus;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
    vFocus = uFocusR > 0.0 ? smoothstep(uFocusR*0.55, uFocusR, distance(wp, uFocus)) : 1.0;
    gl_Position = projectionMatrix * mv;
    float twinkle = 0.7 + 0.3*sin(uTime*1.6 + aPhase);
    gl_PointSize = clamp(uSize * aSize * uPR * twinkle * (100.0 / -mv.z), 2.0*uPR, 15.0*uPR);
    vColor = aColor; vDepth = -mv.z;
    vBright = clamp(aSize / 2.2, 0.35, 1.0) * twinkle;   // stelele mari au un miez mai alb
  }`;
// Fiecare stea = miez alb fierbinte + halou colorat care se stinge treptat (ca o stea reală, nu ca un punct de pix)
export const starFragment = `
  uniform float uNearFade, uDim;
  varying vec3 vColor; varying float vDepth; varying float vBright; varying float vFocus;
  void main(){
    float d = length(gl_PointCoord - 0.5);
    float halo = exp(-d*d*26.0);
    float core = smoothstep(0.14, 0.0, d);
    vec3 col = vColor * halo * 1.35 + vec3(1.0) * core * 0.9 * vBright;
    col *= mix(1.0, smoothstep(1.0, 10.0, vDepth), uNearFade);  // stelele foarte apropiate se estompează
    gl_FragColor = vec4(col * uDim * vFocus, 1.0);
  }`;
export function starMaterial(size, nearFade){
  return new THREE.ShaderMaterial({
    vertexShader: starVertex, fragmentShader: starFragment,
    uniforms:{ uTime:{value:0}, uSize:{value:size}, uPR:{value:PR}, uNearFade:{value:nearFade}, uDim:{value:1},
                uFocus:{value:new THREE.Vector3()}, uFocusR:{value:0} },
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
  });
}
export function pointCloud(count, placeFn, material){
  const pos = new Float32Array(count*3), col = new Float32Array(count*3);
  const size = new Float32Array(count), phase = new Float32Array(count);
  const p = new THREE.Vector3(), c = new THREE.Color();
  for (let i=0;i<count;i++){
    placeFn(i, p, c);
    p.toArray(pos, i*3); c.toArray(col, i*3);
    // majoritatea stelelor mici, câteva medii și ~3% foarte strălucitoare
    size[i] = Math.random() < 0.03 ? 3 + Math.random()*2.5 : 0.7 + Math.pow(Math.random(), 3)*2.6;
    phase[i] = Math.random()*TAU;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos,3));
  g.setAttribute('aColor',   new THREE.BufferAttribute(col,3));
  g.setAttribute('aSize',    new THREE.BufferAttribute(size,1));
  g.setAttribute('aPhase',   new THREE.BufferAttribute(phase,1));
  return new THREE.Points(g, material);
}

