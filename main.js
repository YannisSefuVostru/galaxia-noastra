// Punctul de pornire: leagă interfața (intro, butoane, contor, adresă) și rulează bucla de animație.
import * as THREE from 'three';
import { renderer, scene, camera, controls, HOME_POS, HOME_TARGET, nav, labelsEl, reveal } from './core.js';
import { show, MOBILE } from './util.js';
import { CONFIG } from './continut.js';
import { galaxy, galaxyMat, bgMat, hazeSprites } from './galaxie.js';
import { stepPlanetJobs } from './planete.js';
import { systems, updateSystems } from './sisteme.js';
import { blackHoles, centerLabel, BH_R, updateBlackHoles } from './gauri-negre.js';
import { updateBursts, heartBurst } from './efecte.js';
import { flyTo, focusSystem, focusCenter, backToGalaxy, updateFlight } from './navigatie.js';
import { panel, lightbox, openPanel, closePanel } from './subpagini.js';
import { renderFrame, resizePost, bloomPass, lensPass } from './postprocesare.js';
import { updateQuality } from './calitate.js';

document.getElementById('introTitle').innerHTML = CONFIG.titlu;   // permite <em> în titlu
document.getElementById('introSub').textContent = CONFIG.subtitlu;
const days = Math.max(0, Math.floor((Date.now() - new Date(CONFIG.dataInceput + 'T00:00:00')) / 86400000));
document.getElementById('counter').innerHTML = `Împreună de<b>${days} ${days === 1 ? 'zi' : 'de zile'}</b>`;

// ---- Aniversarea (27.12) ----
// În ziua în care contorul atinge 365 de zile: cifra are un gradient portocaliu-roz în mișcare și, prima
// oară când intri în ziua aceea, apare mesajul mare. Pentru test: adaugă ?aniversare=1 la adresă.
const ANIV = CONFIG.aniversare;
const isAniv = !!ANIV && (days === ANIV.zile || new URLSearchParams(location.search).get('aniversare') === '1');
if (isAniv) document.querySelector('#counter b').classList.add('aniv');
function showAnniversary(){
  if (!isAniv) return;
  const KEY = 'galaxie-aniversare-' + ANIV.zile;
  try { if (localStorage.getItem(KEY) && !location.search.includes('aniversare=1')) return; localStorage.setItem(KEY, '1'); } catch (_){}
  const el = document.getElementById('anivMsg');
  el.innerHTML = ''; el.appendChild(document.createElement('span')).textContent = ANIV.mesaj;
  el.classList.add('show');
  heartBurst(new THREE.Vector3(0, 0, 0), '#ff9a5c', 3.5);             // o inimă mare de stele în centrul galaxiei
  const close = () => el.classList.remove('show');
  el.onclick = close;                                                  // click = închide
  setTimeout(close, 10000);                                            // sau se stinge singur după 10 secunde
}

document.getElementById('enter').onclick = () => {
  document.getElementById('intro').style.opacity = 0;
  setTimeout(() => document.getElementById('intro').remove(), 1400);
  nav.state = 'flying';
  setTimeout(() => reveal.on = true, 500);              // sistemele încep să apară, toate deodată
  flyTo(HOME_POS, HOME_TARGET, 3.2, () => {
    nav.state = 'galaxy';
    labelsEl.classList.remove('hidden');
    show('#hint', true); show('#counter', true);
    if (fsOK) show('#fsBtn', true);
    showAnniversary();
    const i = systems.findIndex(s => '#' + s.def.id === location.hash);   // link direct, ex. ...#scrisoare
    if (i >= 0) focusSystem(i);
    else if (location.hash === '#inima') focusCenter();
  });
};
// ---- Ecran complet ----
// Browserul permite ecranul complet doar după un click. Dacă nu e posibil (de ex. iPhone sau pagina e
// afișată într-un cadru care nu-l permite), ascundem butoanele, ca să nu existe butoane care nu fac nimic.
const fsOK = document.fullscreenEnabled || document.webkitFullscreenEnabled;
const isFS = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function toggleFullscreen(){
  try {
    const el = document.documentElement;
    const p = isFS() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document)
                     : (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
    p?.catch?.(() => {});                              // dacă browserul refuză, nu se întâmplă nimic rău
  } catch (_){}
}
const fsBtn = document.getElementById('fsBtn'), fsIntro = document.getElementById('fsIntro');
if (!fsOK){ fsIntro.remove(); fsBtn.remove(); }
else {
  fsIntro.onclick = toggleFullscreen; fsBtn.onclick = toggleFullscreen;
  const sync = () => {                               // textul butonului urmează starea reală
    const t = isFS() ? 'Ieși din ecran complet' : 'Ecran complet';
    fsBtn.title = t; fsBtn.setAttribute('aria-label', t);
    fsIntro.lastChild.textContent = isFS() ? ' Ecran complet activat' : ' Ecran complet';
  };
  document.addEventListener('fullscreenchange', sync); document.addEventListener('webkitfullscreenchange', sync);
}

document.getElementById('back').onclick = backToGalaxy;
document.getElementById('reopen').onclick = () => nav.current >= 0 && openPanel(nav.current);
document.getElementById('closePanel').onclick = closePanel;
addEventListener('keydown', e => { if (e.key === 'Escape'){ if (!lightbox.classList.contains('off')) show('#lightbox', false); else backToGalaxy(); } });

addEventListener('hashchange', () => {
  const i = systems.findIndex(s => '#' + s.def.id === location.hash);
  if (i >= 0 && i !== nav.current && nav.state === 'galaxy') focusSystem(i);
  else if (location.hash === '#inima'){ if (nav.state === 'galaxy') focusCenter(); }
  else if (i < 0 && nav.state === 'focused') backToGalaxy();
});

// Dacă browserul „pierde" placa video (se întâmplă rar pe telefoane, de ex. după ce aplicația
// stă mult în fundal), arătăm un mesaj; când revine, îl ascundem.
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); window.__galaxieFatal?.('lost'); });
renderer.domElement.addEventListener('webglcontextrestored', () => window.__galaxieFatal?.(null));

addEventListener('resize', () => {
  camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  resizePost();
});

const clock = new THREE.Clock(), tmp = new THREE.Vector3(), bhN = new THREE.Vector3();
// Bucla rulează protejată: dacă un cadru dă o eroare, o scriem în consolă (o singură dată)
// și mergem mai departe, în loc ca toată animația să înghețe.
let errLogged = false, firstFrame = true;
function tick(){
  requestAnimationFrame(tick);
  try { frame(); }
  catch (err){ if (!errLogged){ console.error('[galaxie] eroare într-un cadru:', err); errLogged = true; } }
  if (firstFrame){ firstFrame = false; window.__galaxieReady?.(); }   // ascunde ecranul de încărcare
}
function frame(){
  const raw = clock.getDelta(), dt = Math.min(raw, 0.05), t = clock.elapsedTime;   // dt limitat pentru animații
  updateQuality(raw);
  // apariția sistemelor: 0 → 1 în ~3 secunde, cu pornire și oprire lină
  if (reveal.on && reveal.v < 1){ reveal.v = Math.min(1, reveal.v + raw/3); }
  reveal.k = reveal.v*reveal.v*(3 - 2*reveal.v);
  galaxyMat.uniforms.uTime.value = t; bgMat.uniforms.uTime.value = t;
  stepPlanetJobs(MOBILE ? 5 : 7);                         // texturile planetelor: câteva ms pe cadru
  // Când ești într-un sistem solar, stelele galaxiei se estompează, ca să iasă în evidență planetele
  const dimTarget = nav.current !== -1 ? 0.45 : 1;
  galaxyMat.uniforms.uDim.value += (dimTarget - galaxyMat.uniforms.uDim.value) * Math.min(1, dt*2);
  const hz = nav.current === -2 ? 0.35 : galaxyMat.uniforms.uDim.value;
  for (const sp of hazeSprites) sp.material.opacity = sp.userData.base * hz * 0.6;   // în HDR ceața se adună mai tare

  if (nav.state === 'galaxy' || nav.state === 'intro') galaxy.rotation.y += dt * 0.012;   // rotație lentă

  // Când ești într-un sistem, stelele decorative din jurul lui se estompează pe o rază de ~2.2× mărimea
  // sistemului: cele rămase sunt departe și arată ca un cer înstelat, nu ca niște puncte lângă planete.
  const fu = galaxyMat.uniforms;
  const fr = nav.current >= 0 ? systems[nav.current].extent*2.2 + 4 : 0;
  if (nav.current >= 0) systems[nav.current].group.getWorldPosition(fu.uFocus.value);
  fu.uFocusR.value += (fr - fu.uFocusR.value) * Math.min(1, dt*1.5);
  if (fu.uFocusR.value < 0.05 && fr === 0) fu.uFocusR.value = 0;

  updateSystems(dt, t);
  updateBlackHoles(dt, t);
  updateFlight(Math.min(raw, 0.25));                      // zborul folosește timpul real

  updateViewShift();
  updateBursts(dt);

  // Mută etichetele HTML peste pozițiile 3D de pe ecran
  for (const s of systems){
    s.group.getWorldPosition(tmp).project(camera);
    const visible = tmp.z < 1;
    s.label.style.display = visible ? '' : 'none';
    if (visible) s.label.style.transform =
      `translate(${(tmp.x*0.5+0.5)*innerWidth}px, ${(-tmp.y*0.5+0.5)*innerHeight}px) translate(-50%, -11px)`;
  }
  placeOnScreen(centerLabel, tmp.set(0, 3.5, 0).applyMatrix4(galaxy.matrixWorld), '-11px');
  // Numele stau deasupra fiecărei găuri negre și o urmăresc pe orbită. Ca să nu se suprapună,
  // numele găurii din stânga se întinde spre stânga, iar al celei din dreapta spre dreapta.
  const sx = blackHoles.map(b => b.group.getWorldPosition(tmp).project(camera).x);
  blackHoles.forEach((b, k) => {
    const isLeft = sx[k] <= sx[1 - k];
    placeOnScreen(b.name, b.group.getWorldPosition(tmp).add(bhN.set(0, BH_R*2.6, 0)), '-100%',
      isLeft ? 'calc(-100% + 24px)' : '-24px');
  });

  renderFrame();                                           // desenare + lentilă + bloom + ACES
}

function placeOnScreen(el, world, dy, dx = '-50%'){
  world.project(camera);
  const visible = world.z < 1;
  el.style.display = visible ? '' : 'none';
  if (visible) el.style.transform =
    `translate(${(world.x*0.5+0.5)*innerWidth}px, ${(-world.y*0.5+0.5)*innerHeight}px) translate(${dx}, ${dy})`;
}

// Când panoul e deschis, „împinge" imaginea ca steaua să stea lângă panou, nu sub el
let shiftX = 0, shiftY = 0;
function updateViewShift(){
  const open = panel.classList.contains('open'), mobile = innerWidth <= 700;
  const tx = open && !mobile ? panel.offsetWidth/2 : 0;
  const ty = open && mobile ? panel.offsetHeight/2 : 0;
  shiftX += (tx - shiftX) * 0.07; shiftY += (ty - shiftY) * 0.07;
  if (Math.abs(shiftX) < 0.5 && Math.abs(shiftY) < 0.5 && !open){ shiftX = shiftY = 0; camera.clearViewOffset(); return; }
  camera.setViewOffset(innerWidth, innerHeight, shiftX, shiftY, innerWidth, innerHeight);
}
tick();

// Acces pentru depanare din consola browserului (nu afectează nimic): window.__galaxie.camera etc.
window.__galaxie = { camera, controls, systems, nav, scene, renderer, bloomPass, lensPass };
