// Unelte folosite peste tot: matematică, zgomot, culori, texturi de strălucire, mici ajutoare pentru pagină.
import * as THREE from 'three';
export const TAU = Math.PI*2;
export const MOBILE = innerWidth < 700;

// Generator de numere aleatoare „cu sămânță": aceeași sămânță => aceleași numere
export function mulberry32(a){ return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// „Value noise" 3D: un zgomot neted, ca un relief. Suprapunând mai multe straturi (fbm)
// obținem forme naturale: continente, nori, benzi de gaz. Îl calculăm în 3D pe suprafața
// sferei, ca textura să nu aibă nicio „cusătură" vizibilă.
export function makeNoise(seed){
  const rand = mulberry32(seed), perm = new Uint8Array(512), val = new Float32Array(256);
  const p = Array.from({length:256}, (_, i) => i);
  for (let i=255;i>0;i--){ const j = Math.floor(rand()*(i+1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i=0;i<512;i++) perm[i] = p[i & 255];
  for (let i=0;i<256;i++) val[i] = rand();
  const h = (x,y,z) => val[perm[perm[perm[x & 255] + (y & 255)] + (z & 255)]];
  const sm = t => t*t*(3 - 2*t), L = (a,b,t) => a + (b - a)*t;
  const noise = (x,y,z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const u = sm(x - xi), v = sm(y - yi), w = sm(z - zi);
    return L(L(L(h(xi,yi,zi), h(xi+1,yi,zi), u), L(h(xi,yi+1,zi), h(xi+1,yi+1,zi), u), v),
             L(L(h(xi,yi,zi+1), h(xi+1,yi,zi+1), u), L(h(xi,yi+1,zi+1), h(xi+1,yi+1,zi+1), u), v), w);
  };
  return (x,y,z,oct=5) => { let s=0, a=0.5, f=1, n=0;
    for (let i=0;i<oct;i++){ s += a*noise(x*f+31.7, y*f+17.3, z*f+9.1); n += a; a *= 0.5; f *= 2.03; } return s/n; };
}

export const hex = c => [parseInt(c.slice(1,3),16), parseInt(c.slice(3,5),16), parseInt(c.slice(5,7),16)];
export const mixC = (a, b, t, o) => { t = Math.min(1, Math.max(0, t)); o[0]=a[0]+(b[0]-a[0])*t; o[1]=a[1]+(b[1]-a[1])*t; o[2]=a[2]+(b[2]-a[2])*t; return o; };
export const ramp = (pal, t, o) => { t = Math.min(0.9999, Math.max(0, t))*(pal.length - 1); const i = Math.floor(t); return mixC(pal[i], pal[i+1], t - i, o); };
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a)/(b - a))); return t*t*(3 - 2*t); };


export const rnd = (pow) => Math.pow(Math.random(), pow) * (Math.random()<0.5 ? -1 : 1);
export const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2)*0.87;   // ~ distribuție normală

// Textură de „strălucire" desenată din cod (un cerc care se estompează)
export function glowTexture(){
  const s = 128, cv = document.createElement('canvas'); cv.width = cv.height = s;
  const g = cv.getContext('2d'), grd = g.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
  grd.addColorStop(0,'rgba(255,255,255,1)'); grd.addColorStop(0.2,'rgba(255,255,255,.55)');
  grd.addColorStop(0.5,'rgba(255,255,255,.12)'); grd.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0,0,s,s);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const GLOW = glowTexture();
export function flareTexture(){
  const s = 128, cv = document.createElement('canvas'); cv.width = cv.height = s;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2*0.45);
  grd.addColorStop(0,'rgba(255,255,255,1)'); grd.addColorStop(0.25,'rgba(255,255,255,.35)'); grd.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0,0,s,s);
  for (const [w,h] of [[s,2],[2,s]]){                 // o rază orizontală și una verticală
    const lg = w > h ? g.createLinearGradient(0,0,s,0) : g.createLinearGradient(0,0,0,s);
    lg.addColorStop(0,'rgba(255,255,255,0)'); lg.addColorStop(0.5,'rgba(255,255,255,.9)'); lg.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle = lg; g.fillRect((s-w)/2,(s-h)/2,w,h);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function glowSprite(color, scale, opacity=1){
  const m = new THREE.SpriteMaterial({ map:GLOW, color, transparent:true, opacity, depthWrite:false, blending:THREE.AdditiveBlending });
  const s = new THREE.Sprite(m); s.scale.setScalar(scale); return s;
}

// Zgomot 3D pe placa video (GLSL), folosit la discurile găurilor negre și la sori
export const GLSL_NOISE = `
  float hash(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x + p.y + p.z)); }
  float vnoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0 - 2.0*f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ s += a*vnoise(p); p *= 2.03; a *= 0.5; } return s/0.94; }
`;

export function esc(s){ return String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }

// Arată / ascunde un element (clasa .off)
export function show(sel, on){ document.querySelector(sel).classList.toggle('off', !on); }

// Adresa paginii (#scrisoare etc.), ca să se poată trimite link direct spre un sistem
export function setHash(id){ try { if (location.hash !== (id ? '#'+id : '')) location.hash = id; } catch(_){} }
