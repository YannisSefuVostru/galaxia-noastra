// Calitate adaptivă: pagina măsoară câte cadre pe secundă (FPS) reușește dispozitivul și, dacă
// nu face față, coboară calitatea treaptă cu treaptă, până când animația merge fluid.
//   nivel 0: rezoluție maximă (până la 2x), bloom, lentilă
//   nivel 1: rezoluție 1.5x
//   nivel 2: rezoluție 1x, fără bloom
//   nivel 3: rezoluție 0.75x, fără bloom
// Lentila gravitațională rămâne pornită pe TOATE nivelurile: e un singur pas peste imagine, costă puțin.
// Calitatea doar coboară, nu urcă la loc, ca să nu „pâlpâie" între niveluri.
import { renderer, PR } from './core.js';
import { MOBILE } from './util.js';
import { composer, bloomPass, lensPass, setPostEnabled } from './postprocesare.js';
import { dustMat } from './galaxie.js';

const LEVELS = [
  { pr:PR,                 bloom:true,  lens:true, post:true },
  { pr:Math.min(PR, 1.5),  bloom:true,  lens:true, post:true },
  { pr:1,                  bloom:false, lens:true, post:true },
  { pr:0.75,               bloom:false, lens:true, post:true },
];
// Pentru teste: ?calitate=0..3 fixează un nivel (adresa locală); altfel pornim de la 0 (calculator) sau 1 (telefon)
const forced = new URLSearchParams(location.search).get('calitate');
export let level = forced !== null ? +forced : (MOBILE ? 1 : 0);
apply(level);

function apply(l){
  const L = LEVELS[l];
  renderer.setPixelRatio(L.pr);
  composer.setPixelRatio(L.pr);
  composer.setSize(innerWidth, innerHeight);
  bloomPass.enabled = L.bloom;
  lensPass.enabled = L.lens;
  setPostEnabled(L.post);
  dustMat.uniforms.uDim.value = L.post ? 1 : 0.45;     // fără HDR stelele sunt mai slabe, deci și praful trebuie să fie mai discret
}

let frames = 0, time = 0, warmup = 1.5;
// Apelat la fiecare cadru cu timpul real dintre cadre (secunde)
export function updateQuality(raw){
  if (forced !== null || level >= LEVELS.length - 1) return;
  if (document.hidden) return;                         // tab ascuns: browserul încetinește oricum
  if (warmup > 0){ warmup -= raw; return; }            // primele momente (încărcare) nu contează
  frames++; time += raw;
  if (time < 2.5) return;                              // judecăm pe ferestre de 2.5 secunde
  const fps = frames/time;
  frames = 0; time = 0;
  if (fps < 32){                                       // sub 32 FPS se simte sacadat
    level++; apply(level);
    console.info(`[galaxie] ${fps.toFixed(0)} FPS → calitate redusă la nivelul ${level}`);
    warmup = 1;                                        // lăsăm noul nivel să se „așeze" înainte de a judeca din nou
  }
}
