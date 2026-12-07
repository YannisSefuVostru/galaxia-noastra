// Sistemele solare: steaua, planetele pe orbite, eticheta de pe ecran.
import * as THREE from 'three';
import { camera, labelsEl, hitMeshes, reveal } from './core.js';
import { TAU, mulberry32, glowSprite, esc } from './util.js';
import { SISTEME } from './continut.js';
import { galaxy, spiralPoint } from './galaxie.js';
import { PLANET_SIZE, MOONS, RING_CHANCE, autoPlanetTypes, planetJobs } from './planete.js';
import { focusSystem } from './navigatie.js';
import { createSun, SUN_R } from './soare.js';

export const systems = SISTEME.map((def, idx) => {
  const group = new THREE.Group();
  group.position.copy(spiralPoint(def.brat, def.raza)).add(new THREE.Vector3(0, 1.4, 0));
  galaxy.add(group);

  const color = new THREE.Color(def.culoare);
  const sun = createSun(color, idx*3.7 + 1.3);        // suprafață animată + coroană (vezi soare.js)
  const glow = glowSprite(color, 4.6, 0.55);           // strălucirea care se vede de departe
  const halo = glowSprite(color, 12, 0.25);
  group.add(sun.surface, sun.corona, glow, halo);
  const light = new THREE.PointLight(new THREE.Color('#ffffff').lerp(color, 0.35), 9, 12, 1.1);
  group.add(light);

  // Planete pe orbite. Tipurile se aleg automat (stâncoase în interior, gazoase în exterior, ca în realitate),
  // sau le poți alege tu în SISTEME cu  planete:['terra','gaz']. Tipuri: terra, ocean, jungla, desert, toxic,
  // stanca, gheata, lava, cristal, gaz, iubire
  const planets = [], orbits = [];
  const rand = mulberry32(1000 + idx*7919);           // random „cu sămânță": aceleași planete la fiecare încărcare
  const types = def.planete || autoPlanetTypes(3 + (idx % 3), rand);   // 3–5 planete
  let orbitR = SUN_R + 0.7;                           // prima orbită începe la distanță de soarele (acum mai mare)
  types.forEach((type, k) => {
    const [a, b] = PLANET_SIZE[type];
    const R = a + rand()*(b - a);
    const [m0, m1] = MOONS[type] || [0, 0];
    const moonCount = m0 + Math.floor(rand()*(m1 - m0 + 1));
    const ring = rand() < (RING_CHANCE[type] || 0);
    const reach = Math.max(ring ? R*2.3 : R, moonCount ? R*(1.9 + moonCount*0.7) + 0.06 : R);   // cât spațiu ocupă cu inele/luni
    orbitR += reach + (k ? 0.35 : 0.2);
    const pivot = new THREE.Group();                  // se mișcă pe orbită
    const tilt = new THREE.Group();                   // înclinarea axei planetei
    tilt.rotation.z = (rand() - 0.5) * 0.6;
    pivot.add(tilt);
    const body = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 40),
      new THREE.MeshStandardMaterial({ color:'#6d6878', roughness:0.9 }));   // culoare provizorie până se desenează textura
    tilt.add(body);
    const planet = { type, R, reach, pivot, body, clouds:null, moons:[], starView:null, r:orbitR, angle:rand()*TAU, speed:0.4/Math.sqrt(orbitR), spin:0.15 + rand()*0.35 };
    // sferă invizibilă, puțin mai mare decât planeta, ca să fie ușor de nimerit cu click-ul
    planet.hit = new THREE.Mesh(new THREE.SphereGeometry(Math.max(R*1.8, 0.35), 8, 8), new THREE.MeshBasicMaterial({ visible:false }));
    planet.hit.userData.planet = k; pivot.add(planet.hit);
    for (let mI = 0; mI < moonCount; mI++){
      const mr = R*(1.9 + mI*0.7), orbitTilt = new THREE.Group();
      orbitTilt.rotation.x = (rand() - 0.5)*0.6;          // orbitele lunilor sunt puțin înclinate
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(R*(0.16 + rand()*0.12), 24, 16),
        new THREE.MeshStandardMaterial({ color:'#888', roughness:1 }));
      orbitTilt.add(mesh); pivot.add(orbitTilt);
      planet.moons.push({ mesh, r:mr, angle:rand()*TAU, speed:0.9/Math.sqrt(mr) });
    }
    planets.push(planet);
    planetJobs.push({ sys:idx, type, seed:Math.floor(rand()*1e9), R, planet, tilt, ring, done:false });

    const orbitPts = Array.from({length:160}, (_,j) => new THREE.Vector3(Math.cos(j/160*TAU)*orbitR, 0, Math.sin(j/160*TAU)*orbitR));
    const orbitLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(orbitPts),
      new THREE.LineBasicMaterial({ color, transparent:true, opacity:0.18 }));
    orbits.push(orbitLine);
    group.add(pivot, orbitLine);
    orbitR += reach;
  });
  const extent = orbitR;                              // raza totală a sistemului (pentru cameră și lumină)
  light.distance = extent*2 + 4;

  // Sferă invizibilă, mai mare, ca să fie ușor de nimerit cu click-ul
  const hit = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 8), new THREE.MeshBasicMaterial({ visible:false }));
  hit.userData.idx = idx; group.add(hit); hitMeshes.push(hit);

  // Eticheta HTML care îl urmărește pe ecran
  const label = document.createElement('button');
  label.className = 'label'; label.dataset.id = def.id; label.style.setProperty('--c', def.culoare);
  label.innerHTML = `<span class="ring"></span><span class="name">${esc(def.nume)}</span>`;
  label.addEventListener('click', () => focusSystem(idx));
  labelsEl.appendChild(label);

  return { def, group, glow, halo, sun, light, orbits, planets, label, extent, phase:Math.random()*TAU };
});


// Animația sistemelor (rulează la fiecare cadru): planete pe orbite, rotații, luni, steaua care pulsează
const tmp = new THREE.Vector3(), sunW = new THREE.Vector3();
export function updateSystems(dt, t){
  for (const s of systems){
    s.group.getWorldPosition(sunW);
    const sw = tmp.copy(sunW).applyMatrix4(camera.matrixWorldInverse);   // steaua, văzută din cameră
    for (const p of s.planets){
      p.angle += dt*p.speed; p.pivot.position.set(Math.cos(p.angle)*p.r, 0, Math.sin(p.angle)*p.r);
      for (const mo of p.moons){ mo.angle += dt*mo.speed; mo.mesh.position.set(Math.cos(mo.angle)*mo.r, 0, Math.sin(mo.angle)*mo.r); mo.mesh.rotation.y += dt*0.2; }
      if (p.starView) p.starView.value.copy(sw);
      if (p.ringShadow) p.ringShadow(sunW);                  // umbrele inel ↔ planetă
      p.body.rotation.y += dt*p.spin;                         // planeta se rotește în jurul axei ei
      if (p.clouds) p.clouds.rotation.y += dt*p.spin*1.3;     // norii puțin mai repede
    }
    s.glow.scale.setScalar(4.6 * (1 + 0.1*Math.sin(t*2 + s.phase)));
    // De aproape, strălucirile „de departe" se estompează, ca să se vadă suprafața și coroana soarelui
    const near = THREE.MathUtils.smoothstep(sunW.distanceTo(camera.position), 3, 20);
    // apariția: sistemul crește de la 0 la mărimea lui, iar strălucirea, orbitele și lumina se aprind odată cu el
    const k = reveal.k;
    s.group.scale.setScalar(Math.max(k, 1e-4));
    s.glow.material.opacity = (0.12 + 0.43*near)*k; s.halo.material.opacity = (0.04 + 0.21*near)*k;
    for (const o of s.orbits) o.material.opacity = 0.18*k;
    s.light.intensity = 9*k;
    s.sun.update(t, camera);
  }

}
