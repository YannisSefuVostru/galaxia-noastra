// Efecte speciale: inima din stele (la rezolvarea rebusului).
import * as THREE from 'three';
import { scene, camera } from './core.js';
import { TAU } from './util.js';
import { starMaterial, pointCloud } from './stele.js';

// ~1400 de stele pornesc din steaua sistemului: o parte zboară și se așază pe conturul unei
// inimi (orientată spre cameră), restul sunt scântei care se împrăștie. După câteva secunde dispar.
export const bursts = [];
// scale = mărimea inimii (1 = pentru un sistem solar întreg; mai mic pentru o planetă).
// track (opțional) = funcție care dă poziția curentă a obiectului, ca inima să-l urmărească.
export function heartBurst(center, color, scale = 1, track = null){
  const H = 900, S = 500, n = H + S, c1 = new THREE.Color(color), c2 = new THREE.Color('#ff8fc7');
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);   // direcțiile ecranului în 3D
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const toCam = camera.position.clone().sub(center).normalize();
  const offset = toCam.clone().multiplyScalar(1.2*scale);                 // puțin în fața obiectului
  const origin = center.clone().add(offset);
  const targets = [], vels = [];
  for (let i=0;i<n;i++){
    if (i < H){
      const t = Math.random()*TAU, fill = i % 4 === 0 ? Math.sqrt(Math.random()) : 1;   // contur + puțin „umplut"
      const x = 16*Math.pow(Math.sin(t), 3), y = 13*Math.cos(t) - 5*Math.cos(2*t) - 2*Math.cos(3*t) - Math.cos(4*t);
      targets.push(right.clone().multiplyScalar(x*0.15*fill*scale).add(up.clone().multiplyScalar((y + 2)*0.15*fill*scale))
        .add(toCam.clone().multiplyScalar((Math.random() - 0.5)*0.3*scale)));
    } else vels.push(new THREE.Vector3().randomDirection().multiplyScalar((1.5 + Math.random()*3.5)*scale));
  }
  const pts = pointCloud(n, (i, p, c) => { p.copy(origin); c.copy(i % 3 ? c2 : c1).lerp(new THREE.Color('#ffffff'), Math.random()*0.4); },
    starMaterial(0.34*scale, 0));
  pts.frustumCulled = false;
  scene.add(pts);
  bursts.push({ pts, origin, offset, track, targets, vels, H, t:0 });
}
export function updateBursts(dt){
  for (let b = bursts.length - 1; b >= 0; b--){
    const B = bursts[b]; B.t += dt;
    if (B.track) B.origin.copy(B.track()).add(B.offset);   // inima urmărește obiectul (ex. planeta pe orbită)
    const pos = B.pts.geometry.attributes.position, k = 1 - Math.pow(1 - Math.min(1, B.t/1.6), 3);
    for (let i=0;i<pos.count;i++){
      if (i < B.H) tmpV.copy(B.targets[i]).multiplyScalar(k * (1 + 0.04*Math.sin(B.t*6)));   // inima „bate" ușor
      else tmpV.copy(B.vels[i - B.H]).multiplyScalar(B.t*(1 - Math.min(0.9, B.t*0.12)));
      pos.setXYZ(i, B.origin.x + tmpV.x, B.origin.y + tmpV.y, B.origin.z + tmpV.z);
    }
    pos.needsUpdate = true;
    const u = B.pts.material.uniforms; u.uTime.value += dt;
    u.uDim.value = B.t < 5 ? Math.min(1, B.t*3) : Math.max(0, 1 - (B.t - 5)/2);           // apare repede, dispare lent
    if (B.t > 7){ scene.remove(B.pts); B.pts.geometry.dispose(); B.pts.material.dispose(); bursts.splice(b, 1); }
  }
}
export const tmpV = new THREE.Vector3();

