// Post-procesarea: imaginea nu se mai desenează direct pe ecran, ci trece prin mai multe etape.
//   1. fundalul (stele, galaxie, planete) se desenează într-o textură HDR (poate avea lumini > 1)
//   2. LENTILA GRAVITAȚIONALĂ: un shader îndoaie acea textură în jurul fiecărei găuri negre
//   3. găurile negre (umbra, discul, inelul) se desenează PESTE imaginea îndoită — așa doar ce e
//      în spatele lor se deformează, nu și discul din față (exact ca în realitate)
//   4. BLOOM: tot ce e foarte luminos „radiază" lumină în jur, ca la o cameră reală
//   5. TONE MAPPING ACES: luminile foarte puternice sunt „comprimate" frumos, nu arse în alb
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { renderer, scene, camera, PR, reveal } from './core.js';
import { blackHoles, BH_R } from './gauri-negre.js';

// Straturi (layers): 0 = tot ce e normal, 1 = găurile negre (desenate separat, după lentilă)
export const LAYER_BH = 1;
camera.layers.enable(LAYER_BH);

renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;

// O trecere de desenare care vede doar anumite straturi
class LayerPass extends RenderPass {
  constructor(scene, camera, mask){ super(scene, camera); this.mask = mask; }
  render(...args){
    const old = this.camera.layers.mask;
    this.camera.layers.mask = this.mask;
    super.render(...args);
    this.camera.layers.mask = old;
  }
}

// Shaderul lentilei. Pentru fiecare pixel de pe ecran calculăm de unde ar fi venit lumina dacă
// n-ar fi fost gaura neagră: sursa = θ - θE²/θ (formula lentilei gravitaționale pentru o masă
// punctiformă). Lângă umbră, sursa ajunge pe partea opusă — de aici „inelul Einstein" și imaginile
// dublate ale stelelor din spate.
const LensShader = {
  uniforms:{ tDiffuse:{ value:null }, uC:{ value:[new THREE.Vector2(), new THREE.Vector2()] },
             uRs:{ value:[0, 0] }, uAspect:{ value:1 }, uStrength:{ value:1.6 } },
  vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader:`
    uniform sampler2D tDiffuse; uniform vec2 uC[2]; uniform float uRs[2]; uniform float uAspect, uStrength;
    varying vec2 vUv;
    vec2 lens(vec2 uv, vec2 c, float rs){
      if (rs <= 0.0) return uv;
      vec2 d = (uv - c)*vec2(uAspect, 1.0);             // lucrăm în pixeli „pătrați"
      float r = length(d);
      if (r < rs*0.97) return uv;                       // în umbră: nimic (umbra se desenează oricum deasupra)
      float thetaE = rs*uStrength;                      // raza inelului Einstein
      float fall = 1.0 - smoothstep(rs*4.0, rs*10.0, r); // efectul se stinge lin departe de gaura neagră
      vec2 nd = d - (d/r)*(thetaE*thetaE/r)*fall;
      return c + nd/vec2(uAspect, 1.0);
    }
    void main(){
      vec2 uv = lens(vUv, uC[0], uRs[0]);
      uv = lens(uv, uC[1], uRs[1]);
      gl_FragColor = texture2D(tDiffuse, uv);
    }`,
};

const size = new THREE.Vector2(innerWidth, innerHeight);
export const composer = new EffectComposer(renderer);
composer.setPixelRatio(PR);
composer.setSize(innerWidth, innerHeight);

const bgPass = new LayerPass(scene, camera, 1 << 0);
export const lensPass = new ShaderPass(LensShader);
const bhPass = new LayerPass(scene, camera, 1 << LAYER_BH);
bhPass.clear = false; bhPass.clearDepth = true;       // peste imaginea îndoită, fără s-o șteargă
export const bloomPass = new UnrealBloomPass(size, 0.55, 0.3, 2.2);    // putere, rază, prag (în HDR: doar ce e > 2.2)
const outputPass = new OutputPass();                  // ACES + conversia de culoare pentru ecran
// Ordinea contează: bloom-ul se aplică pe fundal ÎNAINTE de găurile negre, ca lumina lui să nu
// se reverse peste umbre (altfel umbrele ar deveni gri). Discurile au oricum strălucirea lor.
composer.addPass(bgPass);
composer.addPass(lensPass);
composer.addPass(bloomPass);
composer.addPass(bhPass);
composer.addPass(outputPass);

// Pozițiile găurilor negre pe ecran (actualizate la fiecare cadru)
const tmp = new THREE.Vector3(), right = new THREE.Vector3();
function updateLens(){
  const u = lensPass.uniforms;
  u.uAspect.value = innerWidth/innerHeight;
  right.setFromMatrixColumn(camera.matrixWorld, 0);
  blackHoles.forEach((b, k) => {
    b.group.getWorldPosition(tmp);
    const c = tmp.clone().project(camera);
    if (c.z > 1 || c.z < -1){ u.uRs.value[k] = 0; return; }   // în spatele camerei
    const e = tmp.add(right.clone().multiplyScalar(BH_R)).project(camera);
    u.uC.value[k].set(c.x*0.5 + 0.5, c.y*0.5 + 0.5);
    u.uRs.value[k] = Math.hypot((e.x - c.x)*0.5*u.uAspect.value, (e.y - c.y)*0.5)*reveal.k;   // lentila crește odată cu gaura neagră
  });
}

export let postEnabled = true;
export function setPostEnabled(on){ postEnabled = on; }
export function renderFrame(){
  if (!postEnabled){ renderer.render(scene, camera); return; }
  updateLens();
  composer.render();
}
export function resizePost(){
  composer.setSize(innerWidth, innerHeight);
  bloomPass.setSize(innerWidth, innerHeight);
}
