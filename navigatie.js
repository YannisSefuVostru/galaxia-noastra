// Navigarea: zborurile camerei (spre un sistem, o planetă, centru, înapoi) și click-ul direct pe obiecte.
import * as THREE from 'three';
import { canvas, camera, controls, HOME_POS, HOME_TARGET, nav, labelsEl, hitMeshes } from './core.js';
import { show, setHash } from './util.js';
import { systems } from './sisteme.js';
import { blackHoles, centerLabel, BH_ORBIT, DISK_OUT } from './gauri-negre.js';
import { planetJobs, buildPlanet, PLANET_INFO } from './planete.js';
import { openPanel, closePanel } from './subpagini.js';
import { CONFIG } from './continut.js';
import { heartBurst } from './efecte.js';

// Zboruri pe curbe: camera nu merge în linie dreaptă (prin stele și planete), ci pe un arc lin
// (curbă Bézier) care se ridică deasupra drumului direct. Pune `false` ca să revii la linie dreaptă.
export const CURVED_FLIGHTS = true;

nav.planet = -1;                                       // planeta urmărită (-1 = niciuna)
let tween = null;
export const ease = t => t<0.5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2;
const V = () => new THREE.Vector3();

// pos/target = unde ajunge camera și unde privește. `dynamic` (opțional) = o funcție care le
// recalculează la fiecare cadru — pentru ținte care se mișcă (o planetă pe orbită).
export function flyTo(pos, target, dur, done, dynamic = null){
  const fromP = camera.position.clone();
  const [toP, toT] = dynamic ? dynamic() : [pos.clone(), target.clone()];
  // Punctul de control al curbei: deasupra mijlocului drumului, perpendicular pe el, cu înălțimea
  // proporțională cu lungimea zborului (zborurile scurte abia se curbează).
  const line = toP.clone().sub(fromP), L = line.length();
  const lift = V().set(0, 1, 0).addScaledVector(line, -line.y/(L*L || 1));
  if (lift.lengthSq() < 1e-6) lift.setFromMatrixColumn(camera.matrixWorld, 0);
  lift.normalize().multiplyScalar(CURVED_FLIGHTS ? Math.min(L*0.22, 30) : 0);
  zoomLog = 0;                                         // un zbor nou anulează zoom-ul în curs
  const fromT = controls.target.clone().add(lookOff);  // pornim de unde privește camera acum (poate în afara centrului)
  lookOff.set(0, 0, 0);
  tween = { fromP, toP, fromT, toT, lift, t:0, dur, done, dynamic };
  controls.enabled = false;
}

function setBackLabel(){
  document.getElementById('back').textContent = nav.planet >= 0 ? '← Înapoi la sistem' : '← Înapoi la galaxie';
}

// withPanel = false când revii de la o planetă la sistemul ei (panoul nu se redeschide singur)
export function focusSystem(idx, withPanel = true){
  if (nav.state === 'flying' || nav.state === 'intro') return;
  const s = systems[idx];
  nav.current = idx; nav.planet = -1; nav.state = 'flying';
  setBackLabel(); show('#planetInfo', false);
  planetJobs.filter(j => j.sys === idx).forEach(buildPlanet);   // dacă planetele lui nu sunt gata, le terminăm acum
  closePanel();
  labelsEl.classList.add('hidden');
  const p = s.group.getWorldPosition(V());
  const dir = camera.position.clone().sub(p).normalize();
  dir.y = Math.max(dir.y, 0.4); dir.normalize();
  flyTo(p.clone().add(dir.multiplyScalar(Math.max(8.5, s.extent*1.9))), p, 2.0, () => {
    nav.state = 'focused';
    controls.minDistance = 1.5; controls.maxDistance = Math.max(30, s.extent*5);
    show('#topbar', true); show('#hint', false);
    if (withPanel) setTimeout(() => openPanel(idx), 250); else show('#reopen', true);
  });
  setHash(s.def.id);
}

// Click pe o planetă: camera zboară la ea (din partea luminată) și apoi o URMĂREȘTE pe orbită;
// poți în continuare s-o rotești și să faci zoom în jurul ei.
// ---- Easter egg-ul ----
const eggEl = document.getElementById('eggMsg');
const isEgg = (sys, pi) => CONFIG.easterEgg && systems[sys]?.def.id === CONFIG.easterEgg.sistem && pi === CONFIG.easterEgg.planeta;
function showEgg(p){
  eggEl.textContent = CONFIG.easterEgg.mesaj;          // textContent: „<3" apare exact așa, ca text
  eggEl.classList.remove('show'); void eggEl.offsetWidth; eggEl.classList.add('show');   // repornește animația
  const track = () => p.body.getWorldPosition(V());
  heartBurst(track(), '#ff8fc7', Math.max(p.R*1.6, 0.25), track);
}
const hideEgg = () => eggEl.classList.remove('show');

export function focusPlanet(pi){
  if (nav.state !== 'focused' || nav.current < 0) return;
  const s = systems[nav.current], p = s.planets[pi];
  closePanel(); show('#reopen', false); hideEgg();
  nav.state = 'flying'; nav.planet = pi; setBackLabel();
  const c0 = p.body.getWorldPosition(V()), sun = s.group.getWorldPosition(V());
  const dir = camera.position.clone().sub(c0).normalize().multiplyScalar(0.5)
    .add(sun.clone().sub(c0).normalize().multiplyScalar(0.7));   // spre cameră + spre stea = partea de zi
  dir.y = Math.max(dir.y, 0.25); dir.normalize();
  const dist = Math.max(p.R*5, p.reach*2.4 + p.R*2);
  const offset = dir.multiplyScalar(dist);
  flyTo(null, null, 1.8, () => {
    nav.state = 'focused';
    controls.minDistance = p.R*1.6; controls.maxDistance = dist*4;
    follow.copy(p.body.getWorldPosition(V()));
    const [name, desc] = PLANET_INFO[p.type] || ['Planetă', ''];
    document.getElementById('planetInfo').innerHTML = `<b>${name}</b><span>${desc}</span>`;
    show('#planetInfo', true);
    if (isEgg(nav.current, pi)) setTimeout(() => showEgg(p), 300);
  }, () => { const c = p.body.getWorldPosition(V()); return [c.clone().add(offset), c]; });
}

// Zborul spre cele două găuri negre: camera ajunge aproape din lateral (ca în imaginea din
// Interstellar), la o distanță la care încap amândouă pe ecran, și apar numele — fără subpagină.
export function focusCenter(){
  if (nav.state === 'flying' || nav.state === 'intro') return;
  nav.current = -2; nav.planet = -1; nav.state = 'flying';   // -2 = centrul galaxiei
  setBackLabel(); show('#planetInfo', false);
  closePanel();
  labelsEl.classList.add('hidden');
  const flat = Math.hypot(camera.position.x, camera.position.z) || 1;
  const dir = V().set(camera.position.x/flat, 0.2, camera.position.z/flat).normalize();
  const halfW = BH_ORBIT + DISK_OUT + 0.8;            // cât trebuie să încapă pe lățime
  // Pe ecran lat, camera intră în golul din centru, iar inelul de stele rămâne fundal în jur.
  // Pe telefon (ecran îngust) trebuie să stea mai departe, ca să încapă amândouă.
  const dist = Math.max(9.5, halfW / (Math.tan(THREE.MathUtils.degToRad(camera.fov/2)) * camera.aspect));
  flyTo(dir.multiplyScalar(dist), V(), 2.8, () => {
    nav.state = 'focused';
    controls.minDistance = 4; controls.maxDistance = Math.max(70, dist*1.5);
    show('#topbar', true); show('#reopen', false); show('#hint', false);
    blackHoles.forEach(b => b.name.classList.add('show'));
  });
  setHash('inima');
}

// „Înapoi": de la o planetă la sistemul ei; de la un sistem (sau centru) la galaxie
export function backToGalaxy(){
  if (nav.state !== 'focused') return;
  if (nav.planet >= 0){ show('#planetInfo', false); hideEgg(); focusSystem(nav.current, false); return; }
  blackHoles.forEach(b => b.name.classList.remove('show'));
  closePanel(); nav.state = 'flying'; nav.current = -1;
  show('#topbar', false); setHash('');
  // Ne întoarcem la vederea de ansamblu, dar din direcția în care privești acum
  // (păstrăm unghiul camerei în jurul centrului), ca zborul să fie doar „înapoi", fără ocoluri.
  const az = Math.atan2(camera.position.x, camera.position.z);
  const flat = Math.hypot(HOME_POS.x, HOME_POS.z);
  const home = V().set(Math.sin(az)*flat, HOME_POS.y, Math.cos(az)*flat);
  flyTo(home, HOME_TARGET, 2.4, () => {
    nav.state = 'galaxy';
    controls.minDistance = 12; controls.maxDistance = 330*1.7;
    labelsEl.classList.remove('hidden'); show('#hint', true);
  });
}

// ---- Click direct pe obiecte (raycasting: o „rază" trasă din punctul apăsat) ----
export const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
let downAt = null;
function cast(e, objects){
  mouse.set(e.clientX/innerWidth*2-1, -(e.clientY/innerHeight)*2+1);
  ray.setFromCamera(mouse, camera);
  return ray.intersectObjects(objects)[0];
}
// În galaxie: sisteme solare (0..n) sau centrul (-2). Într-un sistem: planetele lui.
export function pick(e){
  if (nav.state === 'galaxy'){ const h = cast(e, hitMeshes); return h ? { idx:h.object.userData.idx } : null; }
  if (nav.state === 'focused' && nav.current >= 0){
    const h = cast(e, systems[nav.current].planets.map(p => p.hit));
    return h ? { planet:h.object.userData.planet } : null;
  }
  return null;
}
canvas.addEventListener('pointerdown', e => downAt = [e.clientX, e.clientY]);
canvas.addEventListener('pointerup', e => {
  if (!downAt) return;
  const moved = Math.hypot(e.clientX-downAt[0], e.clientY-downAt[1]);
  downAt = null;
  if (moved >= 6) return;                              // a fost o tragere (rotire), nu un click
  const h = pick(e);
  if (!h) return;
  if (h.planet !== undefined){
    if (h.planet !== nav.planet) focusPlanet(h.planet);
    else if (isEgg(nav.current, h.planet)) showEgg(systems[nav.current].planets[h.planet]);   // încă o dată
  }
  else if (h.idx >= 0) focusSystem(h.idx);
  else if (h.idx === -2) focusCenter();
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || (nav.state !== 'galaxy' && nav.state !== 'focused')) return;
  const h = pick(e);
  canvas.style.cursor = h ? 'pointer' : 'grab';
  if (nav.state === 'galaxy'){
    systems.forEach((s, k) => s.label.classList.toggle('hot', h?.idx === k));
    centerLabel.classList.toggle('hot', h?.idx === -2);
  }
});

// ---- Zoom spre cursor (ca în Google Maps) ----
// Punctul de sub cursor rămâne FIX pe ecran cât timp dai zoom. Rotirea se face tot în jurul centrului
// (galaxiei sau al sistemului), dar camera poate privi puțin în afara lui: `lookOff` = cât de departe
// de centru privește. Pune `false` ca să revii la zoom-ul vechi, spre centru.
export const ZOOM_TO_CURSOR = false;                 // dezactivat: nici varianta 1 nu a plăcut (zoom-ul e spre centru)
const zoomQ = new THREE.Vector3(), zoomPlane = new THREE.Plane(), zoomHit = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const lookOff = new THREE.Vector3();                   // decalajul privirii față de centru
let zoomLog = 0;                                       // cât mai e de făcut din zoom (logaritmic; < 0 = apropiere)
window.addEventListener('wheel', e => {
  // pe scenă sau deasupra unei etichete (altfel rotița peste „Inima galaxiei" nu făcea nimic)
  if (!ZOOM_TO_CURSOR || tween || !(e.target === canvas || labelsEl.contains(e.target))) return;
  // doar în galaxie și într-un sistem; la o planetă urmărită (sau în intro) lăsăm zoom-ul obișnuit
  if (!(nav.state === 'galaxy' || (nav.state === 'focused' && nav.planet < 0))) return;
  e.preventDefault(); e.stopImmediatePropagation();   // controalele Three.js nu mai primesc rotița
  mouse.set(e.clientX/innerWidth*2-1, -(e.clientY/innerHeight)*2+1);
  ray.setFromCamera(mouse, camera);
  // punctul de sub cursor: unde raza taie planul (orizontal) care trece prin centru; dacă raza e
  // aproape paralelă cu planul, un punct pe rază, la distanța la care privește camera
  const d = camera.position.distanceTo(tmpL.copy(controls.target).add(lookOff));
  zoomPlane.setFromNormalAndCoplanarPoint(UP, controls.target);
  if (!ray.ray.intersectPlane(zoomPlane, zoomHit) || zoomHit.distanceTo(camera.position) > d*3)
    zoomHit.copy(ray.ray.origin).addScaledVector(ray.ray.direction, d);
  zoomQ.copy(zoomHit);
  const notch = Math.max(-1.5, Math.min(1.5, e.deltaY/100));   // o „treaptă" de rotiță ≈ 1 (și la touchpad)
  zoomLog += notch*0.16;
}, { capture:true, passive:false });

// Zoom = „mărire" în jurul punctului de sub cursor: atât camera, cât și punctul în care privește se
// apropie de el în aceeași proporție. Direcția privirii nu se schimbă, deci punctul rămâne sub cursor.
function applyZoom(dt){
  if (Math.abs(zoomLog) < 1e-4){ zoomLog = 0; return; }
  const step = zoomLog*Math.min(1, dt*10); zoomLog -= step;
  const s = Math.exp(step), C = controls.target;
  const np = tmpC.copy(camera.position).sub(zoomQ).multiplyScalar(s).add(zoomQ);
  const L = np.distanceTo(C);
  if (L < controls.minDistance || L > controls.maxDistance){ zoomLog = 0; return; }   // limita de distanță
  const look = tmpL.copy(C).add(lookOff).sub(zoomQ).multiplyScalar(s).add(zoomQ);
  camera.position.copy(np);
  lookOff.copy(look).sub(C);
  if (step > 0) lookOff.multiplyScalar(Math.exp(-step*1.5));   // la zoom înapoi, privirea revine treptat spre centru
}

// ---- La fiecare cadru: avansează zborul sau urmărește planeta ----
const follow = V(), tmpC = V(), bez = V(), tmpL = V(), dir0 = V(), dir1 = V(), qRot = new THREE.Quaternion();
export function updateFlight(dt){
  if (tween){
    tween.t += dt / tween.dur;
    const k = ease(Math.min(1, tween.t));
    if (tween.dynamic){ const [p, t] = tween.dynamic(); tween.toP.copy(p); tween.toT.copy(t); }
    // curba Bézier pătratică: start → punct de control (ridicat) → destinație
    tmpC.copy(tween.fromP).add(tween.toP).multiplyScalar(0.5).add(tween.lift);
    bez.copy(tween.fromP).multiplyScalar((1-k)*(1-k)).addScaledVector(tmpC, 2*(1-k)*k).addScaledVector(tween.toP, k*k);
    camera.position.copy(bez);
    controls.target.lerpVectors(tween.fromT, tween.toT, k);
    camera.lookAt(controls.target);
    // IMPORTANT: întâi rulăm done() (care setează noile limite de zoom), abia apoi controls.update().
    // Invers, update() aplica limitele vechi (max 30) și „trăgea" camera brusc spre centru.
    if (tween.t >= 1){ const done = tween.done; tween = null; controls.enabled = true; done && done(); controls.update(); }
    return;
  }
  if (nav.state === 'intro'){ camera.lookAt(0, 0, 0); return; }
  if (nav.planet >= 0 && nav.current >= 0){
    // planeta s-a mișcat pe orbită: mutăm camera și ținta cu exact aceeași distanță
    const c = systems[nav.current].planets[nav.planet].body.getWorldPosition(tmpC);
    const d = bez.copy(c).sub(follow);
    camera.position.add(d); controls.target.add(d); follow.copy(c);
  }
  applyZoom(dt);
  dir0.copy(camera.position).sub(controls.target).normalize();
  controls.update();                                   // rotirea (în jurul centrului) + privirea spre centru
  if (lookOff.lengthSq() > 1e-8){
    // dacă utilizatorul a rotit, rotim și decalajul privirii cu exact același unghi, apoi privim acolo
    dir1.copy(camera.position).sub(controls.target).normalize();
    lookOff.applyQuaternion(qRot.setFromUnitVectors(dir0, dir1));
    camera.lookAt(tmpL.copy(controls.target).add(lookOff));
    camera.updateMatrixWorld();                        // altfel etichetele s-ar așeza după orientarea veche (spre centru)
  }
}
