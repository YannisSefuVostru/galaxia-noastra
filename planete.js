// Fabrica de planete: texturi desenate din cod (culoare, relief, luciu, lumină proprie),
// atmosfere, inele, luni. Nu depinde de restul scenei.
import * as THREE from 'three';
import { TAU, MOBILE, mulberry32, makeNoise, hex, mixC, ramp, smooth } from './util.js';

// Desenează texturile unei planete ca „hărți ale lumii" (equirectangulare): pentru fiecare pixel
// calculăm punctul de pe sferă (x,y,z) și rețeta îi dă culoarea (o.c) și, opțional:
//   o.h = relief (0–1)  -> bumpMap: lumina „simte" munții, craterele, dunele
//   o.r = asprime (0–1) -> roughnessMap: oceanele lucesc în soare, uscatul e mat
//   o.e = lumină proprie -> emissiveMap: lavă, cristale, orașe pe partea de noapte
export let PAINT_SIZE = null;          // pentru luni folosim temporar o textură mai mică
export function* paintMaps(fn, { w = PAINT_SIZE?.w ?? (MOBILE ? 320 : 512), h = PAINT_SIZE?.h ?? (MOBILE ? 160 : 256), height = false, rough = false, emissive = false } = {}){
  const mk = () => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); return { cv, g, img:g.createImageData(w, h) }; };
  const C = mk(), H = height && mk(), R = rough && mk(), E = emissive && mk();
  const o = { c:[0,0,0,255], h:0.5, r:1, e:[0,0,0] };
  for (let j=0;j<h;j++){
    const lat = (0.5 - (j + 0.5)/h)*Math.PI, cy = Math.sin(lat), cl = Math.cos(lat);
    for (let i=0;i<w;i++){
      const lon = (i + 0.5)/w*TAU, k = (j*w + i)*4;
      o.c[3] = 255; o.h = 0.5; o.r = 1; o.e[0] = o.e[1] = o.e[2] = 0;
      fn(cl*Math.cos(lon), cy, cl*Math.sin(lon), o);
      C.img.data.set(o.c, k);
      if (H){ const v = Math.max(0, Math.min(255, o.h*255)); H.img.data[k] = H.img.data[k+1] = H.img.data[k+2] = v; H.img.data[k+3] = 255; }
      if (R){ const v = o.r*255; R.img.data[k] = R.img.data[k+1] = R.img.data[k+2] = v; R.img.data[k+3] = 255; }
      if (E){ E.img.data[k] = o.e[0]; E.img.data[k+1] = o.e[1]; E.img.data[k+2] = o.e[2]; E.img.data[k+3] = 255; }
    }
    if (j % 6 === 5) yield;                           // pauză: restul se desenează la cadrul următor
  }
  const tex = (X, srgb) => { if (!X) return null; X.g.putImageData(X.img, 0, 0);
    const t = new THREE.CanvasTexture(X.cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  return { map:tex(C, true), bump:tex(H), rough:tex(R), emissive:tex(E, true) };
}
export const setC = (o, c) => { o.c[0] = c[0]; o.c[1] = c[1]; o.c[2] = c[2]; };
export const setE = (o, c, k) => { o.e[0] = c[0]*k; o.e[1] = c[1]*k; o.e[2] = c[2]*k; };
// direcție aleatoare (dar „cu sămânță") pe sferă
export const randDir = rand => { const u = rand()*2 - 1, t = rand()*TAU, s = Math.sqrt(1 - u*u); return [s*Math.cos(t), u, s*Math.sin(t)]; };

export const GAS_PALETTES = [
  { pal:['#7d4f33','#d8b48a','#f1e2c6','#a8754f','#ead2ab'], ring:'#d9c39a', storm:'#b5532f' },   // ca Jupiter
  { pal:['#9c7f4c','#e9d6a6','#f6ecd0','#c9a66b'],           ring:'#e6d3a8', storm:'#fff6dc' },   // ca Saturn
  { pal:['#1b2c78','#2b4fbf','#5a8cff','#a9c8ff'],           ring:'#a9c0e8', storm:'#0e1a52' },   // ca Neptun
  { pal:['#2d7a83','#4fb3b8','#9fe0dc','#d9f6f2'],           ring:'#bfe6e0', storm:'#e9fffb' },   // ca Uranus
  { pal:['#7a3fb4','#c66bd6','#ff9ccf','#ffd6ec'],           ring:'#f3c2e4', storm:'#5a2490' },   // roz-violet
  { pal:['#5a1f1f','#a8432e','#e0874f','#f6c98a'],           ring:'#e8b68a', storm:'#fff0c8' },   // roșu-portocaliu
];
// Ce scrie pe fișa care apare când dai click pe o planetă
export const PLANET_INFO = {
  terra:['Planetă ca Pământul', 'Oceane, continente și nori. Noaptea i se aprind orașele.'],
  ocean:['Lumea-ocean', 'Aproape numai apă, câteva insule turcoaz și furtuni lungi.'],
  jungla:['Planeta-junglă', 'Verde din pol în pol, cu râuri care o brăzdează.'],
  desert:['Planeta-deșert', 'Dune nesfârșite și canioane adânci, ca Arrakis.'],
  toxic:['Lumea toxică', 'Ascunsă sub nori groși, galbeni, care nu se opresc niciodată.'],
  stanca:['Planetă stâncoasă', 'Fără aer, plină de cratere vechi de miliarde de ani.'],
  gheata:['Lumea de gheață', 'Înghețată și crăpată, sclipește în lumina stelei.'],
  lava:['Planeta de lavă', 'Rocă neagră și fisuri prin care curge foc.'],
  cristal:['Planeta de cristal', 'Fațete lucioase cu vene de lumină între ele.'],
  gaz:['Gigant gazos', 'Benzi de nori și furtuni mai mari decât Pământul.'],
  iubire:['Planeta noastră', 'Are un continent în formă de inimă. Așteaptă să se întoarcă spre tine.'],
};
export const PLANET_SIZE = {
  gaz:[0.3,0.38], terra:[0.19,0.24], ocean:[0.2,0.26], jungla:[0.19,0.24], desert:[0.15,0.21], toxic:[0.17,0.22],
  stanca:[0.12,0.17], gheata:[0.15,0.2], lava:[0.13,0.18], cristal:[0.13,0.18], iubire:[0.21,0.25],
};
// Alegerea automată, ca în sistemele reale: stâncoase/fierbinți lângă stea, locuibile la mijloc,
// giganți gazoși sau gheață spre exterior. Încercăm să nu repetăm același tip în același sistem.
export function autoPlanetTypes(count, rand){
  const used = new Set();
  const pick = arr => { const free = arr.filter(t => !used.has(t)), list = free.length ? free : arr;
    const t = list[Math.floor(rand()*list.length)]; used.add(t); return t; };
  return Array.from({length:count}, (_, k) =>
    k === 0 ? pick(['stanca','lava','desert','toxic','cristal'])
    : k === count - 1 ? pick(['gaz','gaz','gaz','gheata'])
    : pick(['terra','ocean','jungla','desert','gheata','cristal','terra']));
}

// Nori: un strat separat, transparent, care se rotește puțin mai repede decât planeta
export function* cloudMap(nc, { scaleY = 3.2, lo = 0.5, hi = 0.72, tint = [255,255,255], alpha = 235 } = {}){
  return (yield* paintMaps((x,y,z,o) => {
    o.c[0] = tint[0]; o.c[1] = tint[1]; o.c[2] = tint[2];
    o.c[3] = smooth(lo, hi, nc(x*2.2 + nc(x*4, y*4, z*4, 2)*0.6, y*scaleY, z*2.2, 5))*alpha;
  })).map;
}

// Rețetele. Fiecare primește zgomotul (n), un random cu sămânță (rand) și întoarce texturile + setări.
export const PLANET_RECIPES = {
  // Gigant gazos: benzi răsucite, detalii fine, poli mai întunecați, 1–3 furtuni ovale cu margine luminoasă
  *gaz(n, rand){
    const P = GAS_PALETTES[Math.floor(rand()*GAS_PALETTES.length)], pal = P.pal.map(hex), sc = hex(P.storm), lite = hex('#fffaf0');
    const bands = 6 + rand()*8;
    const storms = Array.from({length:1 + Math.floor(rand()*3)}, () => {
      const lat = (rand() - 0.5)*1.1, lon = rand()*TAU;
      return [Math.cos(lat)*Math.cos(lon), Math.sin(lat), Math.cos(lat)*Math.sin(lon), 0.006 + rand()*0.03];
    });
    const m = yield* paintMaps((x,y,z,o) => {
      const turb = n(x*2.5, y*7, z*2.5, 5), fine = n(x*9, y*34, z*9, 3);
      ramp(pal, 0.5 + 0.5*Math.sin(y*bands*Math.PI + turb*5 + fine*1.3), o.c);
      mixC(o.c, pal[0], Math.pow(Math.abs(y), 6)*0.55, o.c);
      for (const [sx,sy,sz,s] of storms){
        const d = (x-sx)**2 + ((y-sy)*2.3)**2 + (z-sz)**2;
        if (d < s){ const k = 1 - d/s; mixC(o.c, sc, smooth(0, 0.5, k)*0.85, o.c); if (k < 0.22) mixC(o.c, lite, (0.22 - k)*1.8, o.c); }
      }
    });
    return { ...m, roughness:0.6, atmo:P.pal[2], atmoStr:0.7, ring:P.ring };
  },
  // Ca Pământul: oceane lucioase, relief, păduri, deșerturi, gheață la poli, nori și ORAȘE luminate noaptea
  *terra(n, rand){
    const deep = hex('#0a2656'), shallow = hex('#1f6fa8'), sand = hex('#cdb57c'), green = hex('#3f7d3a'), dry = hex('#9a8a4a'),
          forest = hex('#25502a'), rock = hex('#7a6a55'), snow = hex('#f2f6ff'), city = hex('#ffc27a');
    const sea = 0.48 + rand()*0.05, nc = makeNoise(Math.floor(rand()*1e9)), nl = makeNoise(Math.floor(rand()*1e9));
    const m = yield* paintMaps((x,y,z,o) => {
      const h = n(x*1.8, y*1.8, z*1.8, 6);
      const pole = Math.abs(y) + (n(x*5, y*5, z*5, 3) - 0.5)*0.25;
      if (pole > 0.87){ setC(o, snow); o.h = 0.6; o.r = 0.6; return; }
      if (h < sea){ mixC(deep, shallow, Math.pow(h/sea, 4), o.c); o.h = 0.4; o.r = 0.22; return; }
      const e = (h - sea)/(1 - sea), arid = smooth(0.15, 0.45, 1 - Math.abs(y)) * smooth(0.55, 0.7, n(x*3 + 9, y*3, z*3, 3));
      if (e < 0.05) mixC(sand, green, e/0.05, o.c);
      else if (e < 0.35) mixC(green, forest, (e - 0.05)/0.3, o.c);
      else if (e < 0.6) mixC(forest, rock, (e - 0.35)/0.25, o.c);
      else mixC(rock, snow, (e - 0.6)/0.25, o.c);
      mixC(o.c, dry, arid*0.8, o.c);                                  // deșerturi aproape de ecuator
      o.h = 0.5 + e*0.5; o.r = 0.92;
      if (e < 0.4 && nl(x*16, y*16, z*16, 3) > 0.6) setE(o, city, smooth(0.6, 0.72, nl(x*16, y*16, z*16, 3)));
    }, { height:true, rough:true, emissive:true });
    return { ...m, clouds: yield* cloudMap(nc), roughness:1, bumpScale:5, nightLights:true, atmo:'#6fb6ff', atmoStr:1.1 };
  },
  // Planetă-ocean: aproape numai apă, câteva insule turcoaz și mulți nori în benzi
  *ocean(n, rand){
    const deep = hex('#04204d'), mid = hex('#0b4f9c'), turq = hex('#2fc0c9'), sand = hex('#efe0b0'), green = hex('#4c9a4a');
    const nc = makeNoise(Math.floor(rand()*1e9));
    const m = yield* paintMaps((x,y,z,o) => {
      const h = n(x*2.2, y*2.2, z*2.2, 6);
      if (h > 0.68){ mixC(sand, green, smooth(0.69, 0.74, h), o.c); o.h = 0.7; o.r = 0.9; return; }
      ramp([deep, mid, turq], smooth(0.3, 0.68, h)*0.98, o.c); o.h = 0.45; o.r = 0.18;
    }, { height:true, rough:true });
    return { ...m, clouds: yield* cloudMap(nc, { scaleY:5, lo:0.45, hi:0.7 }), roughness:1, bumpScale:2, atmo:'#5fc6ff', atmoStr:1.25 };
  },
  // Planetă-junglă: verde intens, râuri și lacuri, munți
  *jungla(n, rand){
    const g1 = hex('#1f5a24'), g2 = hex('#3f8f2f'), g3 = hex('#7fbf4a'), water = hex('#1b4e7a'), mount = hex('#6a5a44');
    const nc = makeNoise(Math.floor(rand()*1e9));
    const m = yield* paintMaps((x,y,z,o) => {
      const h = n(x*2, y*2, z*2, 6), river = Math.abs(n(x*3 + 70, y*3, z*3, 5) - 0.5);
      if (h < 0.4 || river < 0.011){ setC(o, water); o.h = 0.35; o.r = 0.25; return; }
      ramp([g1, g2, g3], n(x*6, y*6, z*6, 4), o.c);
      if (h > 0.68) mixC(o.c, mount, smooth(0.68, 0.8, h), o.c);
      o.h = 0.4 + h*0.6; o.r = 0.95;
    }, { height:true, rough:true });
    return { ...m, clouds: yield* cloudMap(nc, { lo:0.55, hi:0.75, alpha:200 }), roughness:1, bumpScale:5, atmo:'#8fe0a0', atmoStr:0.9 };
  },
  // Deșert (ca Arrakis din Dune): dune fine, canioane adânci, atmosferă prăfoasă
  *desert(n, rand){
    const pal = ['#6e3f1c','#b07a40','#dcae6e','#f0d29c'].map(hex), canyon = hex('#4a2814');
    const m = yield* paintMaps((x,y,z,o) => {
      const base = n(x*2, y*2, z*2, 5), warp = n(x*3, y*3, z*3, 3);
      const dune = 0.5 + 0.5*Math.sin((x*30 + z*18 + warp*10)), c = Math.abs(n(x*2.2 + 50, y*2.2, z*2.2, 5) - 0.5);
      ramp(pal, base*1.2 - 0.1 + dune*0.06, o.c); o.h = base*0.6 + dune*0.12;
      if (c < 0.02){ mixC(o.c, canyon, 1 - c/0.02, o.c); o.h -= (1 - c/0.02)*0.3; }
    }, { height:true });
    return { ...m, roughness:1, bumpScale:6, atmo:'#ffb36b', atmoStr:0.55 };
  },
  // Planetă toxică (ca Venus): acoperită complet de nori groși, galben-verzui, care se învârt
  *toxic(n, rand){
    const pal = ['#5c4c18','#a88e34','#e0cd78','#c4d064'].map(hex);
    const m = yield* paintMaps((x,y,z,o) => {
      const w = n(x*3, y*3, z*3, 3)*1.6;
      ramp(pal, n(x*1.5 + w, y*4 + w*0.5, z*1.5, 5)*1.3 - 0.15, o.c);
    });
    return { ...m, roughness:1, atmo:'#e8e27a', atmoStr:1.4 };
  },
  // Stâncoasă (ca Luna sau Marte), cu cratere cu margine ridicată (relief real)
  *stanca(n, rand){
    const pal = (rand() < 0.5 ? ['#34302d','#6e655c','#9a8f83','#c4baa9'] : ['#3f1f14','#8a4528','#b8653a','#d9925f']).map(hex);
    const craters = Array.from({length:34}, () => { const [cx,cy,cz] = randDir(rand), r = 0.04 + Math.pow(rand(), 2)*0.2; return [cx,cy,cz, r*r/2]; });
    const m = yield* paintMaps((x,y,z,o) => {
      const b = n(x*3, y*3, z*3, 5);
      ramp(pal, b*1.4 - 0.2, o.c); o.h = b*0.5 + 0.25;
      for (const [cx,cy,cz,rr] of craters){
        const d = 1 - (x*cx + y*cy + z*cz);
        if (d < rr*1.4){ const t = d/rr, k = t < 1 ? 0.72 + 0.2*t : 1.12;
          o.c[0] = Math.min(255, o.c[0]*k); o.c[1] = Math.min(255, o.c[1]*k); o.c[2] = Math.min(255, o.c[2]*k);
          o.h += t < 1 ? -(1 - t*t)*0.25 : (1.4 - t)*0.5; }
      }
    }, { height:true });
    return { ...m, roughness:1, bumpScale:6 };
  },
  // Înghețată: alb-albastru, crăpături adânci, gheață lucioasă
  *gheata(n, rand){
    const pal = ['#6f9cc0','#cfe6f5','#f4fbff'].map(hex), crack = hex('#3f6f98');
    const m = yield* paintMaps((x,y,z,o) => {
      const b = n(x*2, y*2, z*2, 5), c = Math.abs(n(x*3.5 + 40, y*3.5, z*3.5, 4) - 0.5);
      ramp(pal, b*1.3 - 0.1, o.c); o.h = 0.5 + b*0.3; o.r = 0.35;
      if (c < 0.025){ mixC(o.c, crack, 1 - c/0.025, o.c); o.h -= (1 - c/0.025)*0.35; o.r = 0.8; }
    }, { height:true, rough:true });
    return { ...m, roughness:1, bumpScale:5, atmo:'#bfe7ff', atmoStr:0.6, ring:'#dceefa' };
  },
  // Lavă: rocă neagră, fisuri care strălucesc singure și sunt mai adânci în relief
  *lava(n, rand){
    const dark = hex('#140d0c'), basalt = hex('#3a2622'), hot = hex('#ff5a12'), white = hex('#ffd27a');
    const m = yield* paintMaps((x,y,z,o) => {
      const g = 1 - smooth(0, 0.05, Math.abs(n(x*2.5 + 20, y*2.5, z*2.5, 5) - 0.5)), b = n(x*4, y*4, z*4, 4);
      mixC(dark, basalt, b, o.c); mixC(o.c, hot, g, o.c); o.h = 0.3 + b*0.5 - g*0.3;
      mixC([0,0,0], hot, g, o.e); if (g > 0.8) mixC(o.e, white, (g - 0.8)*4, o.e);
    }, { height:true, emissive:true });
    return { ...m, roughness:0.9, bumpScale:5, emissiveIntensity:1.4, atmo:'#ff6a2a', atmoStr:0.5 };
  },
  // Cristal: fațete (celule Voronoi) violet-albăstrui, lucioase, cu „vene" de lumină între ele
  *cristal(n, rand){
    const seeds = Array.from({length:48}, () => randDir(rand)), shades = seeds.map(() => rand());
    const pal = ['#1a0f2e','#3b2266','#6a4bb8','#9b8cff'].map(hex), glowA = hex('#7ff0ff'), glowB = hex('#ff7fe0');
    const m = yield* paintMaps((x,y,z,o) => {
      let d1 = 9, d2 = 9, id = 0;
      for (let s=0;s<seeds.length;s++){ const [a,b,c] = seeds[s], d = (x-a)**2 + (y-b)**2 + (z-c)**2;
        if (d < d1){ d2 = d1; d1 = d; id = s; } else if (d < d2) d2 = d; }
      const edge = 1 - smooth(0, 0.012, d2 - d1);                    // aproape de marginea dintre două fațete
      ramp(pal, shades[id]*0.85 + 0.1, o.c); o.h = 0.4 + shades[id]*0.5 - edge*0.3; o.r = 0.2;
      if (edge > 0){ const gc = shades[id] > 0.5 ? glowA : glowB; mixC(o.c, gc, edge, o.c); setE(o, gc, edge); }
    }, { height:true, rough:true, emissive:true });
    return { ...m, roughness:1, metalness:0.35, bumpScale:3, emissiveIntensity:1.2, atmo:'#c08aff', atmoStr:0.8, ring:'#d8c8ff' };
  },
  // Planeta voastră: oceane roz și un continent în formă de INIMĂ (se vede când se rotește spre tine)
  *iubire(n, rand){
    const deep = hex('#9c2f6b'), sea = hex('#e86aa6'), shore = hex('#ffc2dc'), land = hex('#ff8fbf'), hill = hex('#c2457e'), snow = hex('#fff0f6');
    const cx = [1, 0.2, 0], len = Math.hypot(...cx); const C = cx.map(v => v/len);       // centrul inimii
    const east = [0, 0, 1], north = [-C[1], C[0], 0]; const nl = Math.hypot(...north); north.forEach((v, i) => north[i] = v/nl);
    const nc = makeNoise(Math.floor(rand()*1e9));
    const m = yield* paintMaps((x,y,z,o) => {
      const facing = x*C[0] + y*C[1] + z*C[2];
      const u = (x*east[0] + y*east[1] + z*east[2])/0.62, v = (x*north[0] + y*north[1] + z*north[2])/0.62 + 0.15;
      const heart = facing > 0 ? Math.pow(u*u + v*v - 1, 3) - u*u*v*v*v : 1;   // < 0 în interiorul inimii
      const h = n(x*2.5, y*2.5, z*2.5, 5), wob = (n(x*8, y*8, z*8, 3) - 0.5)*0.12;
      const inside = heart + wob < 0 || h > 0.72;                     // inima + câteva insulițe
      if (Math.abs(y) > 0.9){ setC(o, snow); o.h = 0.6; o.r = 0.6; return; }
      if (!inside){ ramp([deep, sea, shore], smooth(0.2, 0.72, h)*0.98, o.c); o.h = 0.4; o.r = 0.2; return; }
      mixC(land, hill, smooth(0.45, 0.75, h), o.c); o.h = 0.55 + h*0.4; o.r = 0.9;
    }, { height:true, rough:true });
    return { ...m, clouds: yield* cloudMap(nc, { lo:0.68, hi:0.85, tint:[255,228,240], alpha:150 }), roughness:1, bumpScale:4,
      atmo:'#ff9ad1', atmoStr:1.25 };
  },
};

// Atmosfera: o sferă puțin mai mare, din care desenăm doar partea din SPATE (BackSide).
// Strălucirea e maximă chiar lângă marginea planetei și scade lin până la 0 la marginea
// atmosferei, așa că nu mai apare un contur tăiat (ca un balon de sticlă).
export function atmosphere(color, R, strength){
  const S = 1.16, limb = Math.sqrt(1 - 1/(S*S));    // unde cade marginea planetei pe sfera atmosferei
  const mat = new THREE.ShaderMaterial({
    uniforms:{ uColor:{ value:new THREE.Color(color) }, uStr:{ value:strength } },
    vertexShader:`varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader:`uniform vec3 uColor; uniform float uStr; varying vec3 vN; varying vec3 vV;
      void main(){ float f = clamp(-dot(vN, vV) / ${limb.toFixed(3)}, 0.0, 1.0);
        gl_FragColor = vec4(uColor * pow(f, 2.2) * uStr * 0.55, 1.0); }`,   // 0.55: în HDR atmosfera ieșea prea puternică
    side:THREE.BackSide, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(R*S, 48, 32), mat);
}

// Inele (ca la Saturn): un disc cu găuri, cu textură de benzi fine
export function makeRing(R, rand, tint){
  const inner = R*1.35, outer = R*2.3, g = new THREE.RingGeometry(inner, outer, 128, 1);
  const pos = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3();
  for (let i=0;i<pos.count;i++){ v.fromBufferAttribute(pos, i); uv.setXY(i, (v.length() - inner)/(outer - inner), 0.5); }
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 1;
  const c = cv.getContext('2d'), img = c.createImageData(256, 1), base = hex(tint);
  let a = 0.5;
  for (let i=0;i<256;i++){
    a = 0.6*a + 0.4*(rand() < 0.07 ? 0.05 : 0.35 + 0.65*rand());   // benzi netede + câteva goluri
    const edge = Math.sin(Math.PI*i/255);
    img.data.set([base[0]*0.85, base[1]*0.85, base[2]*0.85, a*edge*230], i*4);
  }
  c.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  // Shader propriu ca inelul să primească UMBRA planetei: un punct de pe inel e în umbră dacă se
  // află „în spatele" planetei față de stea și la mai puțin de o rază de linia stea–planetă.
  const u = { map:{ value:tex }, uC:{ value:new THREE.Vector3() }, uL:{ value:new THREE.Vector3(1,0,0) }, uR:{ value:R } };
  const mat = new THREE.ShaderMaterial({
    uniforms:u, transparent:true, side:THREE.DoubleSide, depthWrite:false,
    vertexShader:`varying vec2 vUv; varying vec3 vW;
      void main(){ vUv = uv; vW = (modelMatrix*vec4(position,1.0)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.0); }`,
    fragmentShader:`uniform sampler2D map; uniform vec3 uC, uL; uniform float uR; varying vec2 vUv; varying vec3 vW;
      void main(){
        vec4 tx = texture2D(map, vUv);
        vec3 p = vW - uC; float s = dot(p, uL); float d = length(p - s*uL);
        float lit = s < 0.0 ? smoothstep(uR*0.9, uR*1.04, d) : 1.0;
        gl_FragColor = vec4(tx.rgb*(0.18 + 0.82*lit), tx.a);
      }`,
  });
  const ring = new THREE.Mesh(g, mat);
  ring.rotation.x = -Math.PI/2 + 0.12;
  ring.userData = { u, inner, outer, tex };
  return ring;
}

// Luminile orașelor trebuie să se vadă DOAR pe partea de noapte. Modificăm puțin shaderul
// standard al Three.js: lumina proprie (emissive) se înmulțește cu cât de „întuneric" e acel punct
// (adică cât de departe e întors de stea). uStarView = poziția stelei, văzută din cameră.
// Mai multe modificări de shader pe același material: le „înlănțuim". Cheia de cache spune
// Three.js-ului ce combinație are materialul, ca să nu refolosească greșit alt program compilat.
function chainCompile(mat, tag, fn){
  const prev = mat.onBeforeCompile, tags = (mat.userData.tags ??= []);
  tags.push(tag);
  mat.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); fn(sh); };
  mat.customProgramCacheKey = () => tags.join('+');
}
export function nightOnlyEmissive(mat, planet){
  planet.starView = { value:new THREE.Vector3() };
  chainCompile(mat, 'night', sh => {
    sh.uniforms.uStarView = planet.starView;
    sh.fragmentShader = 'uniform vec3 uStarView;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       { vec3 L = normalize(uStarView + vViewPosition);
         totalEmissiveRadiance *= smoothstep(0.08, -0.25, dot(normal, L)); }`);
  });
}

// Umbra inelului pe planetă: pentru fiecare punct al planetei „tragem" o rază spre stea și vedem
// dacă trece prin planul inelului între raza interioară și cea exterioară. Dacă da, lumina directă
// scade după cât de des e inelul acolo (canalul alfa al texturii lui).
export function ringShadows(planet, ring){
  const { u:ru, inner, outer, tex } = ring.userData;
  const u = { uRingC:{ value:new THREE.Vector3() }, uRingN:{ value:new THREE.Vector3(0,1,0) }, uRingL:{ value:new THREE.Vector3(1,0,0) },
              uRingIn:{ value:inner }, uRingOut:{ value:outer }, uRingMap:{ value:tex } };
  chainCompile(planet.body.material, 'ring', sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vRingWP;\n' + sh.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n  vRingWP = (modelMatrix*vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `varying vec3 vRingWP; uniform vec3 uRingC, uRingN, uRingL; uniform float uRingIn, uRingOut; uniform sampler2D uRingMap;\n`
      + sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float den = dot(uRingL, uRingN);
        if (abs(den) > 1e-4){
          float tt = dot(uRingC - vRingWP, uRingN)/den;
          if (tt > 0.0){
            float dd = length(vRingWP + uRingL*tt - uRingC);
            if (dd > uRingIn && dd < uRingOut){
              float a = texture2D(uRingMap, vec2((dd - uRingIn)/(uRingOut - uRingIn), 0.5)).a;
              float shade = 1.0 - a*0.85;
              reflectedLight.directDiffuse *= shade; reflectedLight.directSpecular *= shade;
            } } } }`);
  });
  const c = new THREE.Vector3(), q = new THREE.Quaternion();
  planet.ringShadow = sunWorld => {               // apelat la fiecare cadru din sisteme.js
    planet.body.getWorldPosition(c);
    const L = ru.uL.value.copy(sunWorld).sub(c).normalize();
    ru.uC.value.copy(c);
    u.uRingC.value.copy(c); u.uRingL.value.copy(L);
    u.uRingN.value.set(0, 0, 1).applyQuaternion(ring.getWorldQuaternion(q));   // RingGeometry stă în planul XY
  };
}
export function applyMaps(m, res){
  m.map = res.map; m.color.set('#ffffff');
  m.roughness = res.roughness ?? 1; m.metalness = res.metalness ?? 0;
  if (res.bump){ m.bumpMap = res.bump; m.bumpScale = res.bumpScale ?? 3; }
  if (res.rough) m.roughnessMap = res.rough;
  if (res.emissive){ m.emissiveMap = res.emissive; m.emissive.set('#ffffff'); m.emissiveIntensity = res.emissiveIntensity ?? 1.2; }
  m.needsUpdate = true;
}

// Desenarea texturilor durează câteva zeci de milisecunde pe planetă, așa că le facem
// una câte una (câte una pe cadru), ca pagina să nu „înghețe" la încărcare.
export const planetJobs = [];
function* buildPlanetSteps(job){
  const res = yield* PLANET_RECIPES[job.type](makeNoise(job.seed), mulberry32(job.seed + 1));
  const m = job.planet.body.material;
  applyMaps(m, res);
  if (res.nightLights) nightOnlyEmissive(m, job.planet);
  if (res.clouds){
    const cl = new THREE.Mesh(new THREE.SphereGeometry(job.R*1.025, 48, 32),
      new THREE.MeshStandardMaterial({ map:res.clouds, transparent:true, depthWrite:false, roughness:1 }));
    job.tilt.add(cl); job.planet.clouds = cl;
  }
  if (res.atmo) job.tilt.add(atmosphere(res.atmo, job.R, res.atmoStr));
  if (job.ring){
    const ring = makeRing(job.R, mulberry32(job.seed + 2), res.ring || '#d9c7a0');
    job.tilt.add(ring);
    ringShadows(job.planet, ring);
  }
  // Lunile: mici, stâncoase sau înghețate, cu textură mai mică
  PAINT_SIZE = { w:128, h:64 };
  job.planet.moons.forEach((mo, i) => {
    const kind = mulberry32(job.seed + 20 + i)() < 0.3 ? 'gheata' : 'stanca';
    applyMaps(mo.mesh.material, runAll(PLANET_RECIPES[kind](makeNoise(job.seed + 11 + i), mulberry32(job.seed + 12 + i))));
  });
  PAINT_SIZE = null;
  job.done = true;
}
const runAll = it => { let r; do r = it.next(); while (!r.done); return r.value; };

// Termină imediat o planetă (când zbori spre sistemul ei și nu e gata)
export function buildPlanet(job){
  if (job.done) return;
  job.steps ??= buildPlanetSteps(job);
  runAll(job.steps);
}
// La fiecare cadru: lucrează la planete doar câteva milisecunde, apoi lasă animația să meargă mai departe
export function stepPlanetJobs(budgetMs){
  const t0 = performance.now();
  for (const job of planetJobs){
    if (job.done) continue;
    job.steps ??= buildPlanetSteps(job);
    while (performance.now() - t0 < budgetMs){ if (job.steps.next().done) break; }
    if (performance.now() - t0 >= budgetMs) return;
  }
}


// Câte luni poate avea fiecare tip [minim, maxim] și ce șanse are să aibă inele
export const MOONS = { gaz:[1,2], terra:[0,1], ocean:[0,1], jungla:[0,1], desert:[0,2], stanca:[0,1], gheata:[0,1], cristal:[0,1], iubire:[1,1] };
export const RING_CHANCE = { gaz:0.75, gheata:0.25, cristal:0.3 };

