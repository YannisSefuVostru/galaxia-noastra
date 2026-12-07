// Subpaginile din panou: galerie, scrisoare, cronologie, motive, listă, rebus; plus lightbox-ul pentru poze.
import * as THREE from 'three';
import { nav } from './core.js';
import { esc, show } from './util.js';
import { systems } from './sisteme.js';
import { heartBurst } from './efecte.js';

// În grilă folosim miniatura (mic), în lightbox poza mare (src). Fără src => un pătrat colorat provizoriu.
export const photoHTML = (ph, i, full = false) => ph.src
  ? `<img src="${esc(full ? ph.src : (ph.mic || ph.src))}" alt="${esc(ph.text||'')}" loading="lazy" decoding="async">`
  : `<div class="ph" style="--h:${(i*47+300)%360}">Poza ${i+1}</div>`;

export const RENDER = {
  poveste: c => `<h2 class="ptitle">${esc(c.titlu)}</h2><div class="prose">${c.paragrafe.map(p=>`<p>${esc(p)}</p>`).join('')}</div>`,
  // Galeria: cartonașe care se întorc (ca la „De ce te iubesc") — pe față DOAR poza, pe spate descrierea
  galerie: c => `<h2 class="ptitle">${esc(c.titlu)}</h2>
    <p class="rebus-help">Apasă pe o poză ca s-o întorci.</p>
    <div class="pgrid">${c.poze.map((ph, i) =>
      `<button class="pcard${ph.lat ? ' lat' : ''}" aria-label="Poza ${i+1}"${ph.raport ? ` style="aspect-ratio:${esc(ph.raport)}"` : ''}><div class="in">
        <div class="f">${ph.src
          ? `<img src="${esc(ph.src)}" alt="" loading="lazy" decoding="async"${ph.pozitie ? ` style="object-position:${esc(ph.pozitie)}"` : ''}>`
          : `<div class="ph" style="--h:${(i*47+300)%360}">Poza ${i+1}</div>`}</div>
        <div class="b"><span>${esc(ph.text || '')}</span></div>
      </div></button>`).join('')}</div>`,
  cronologie: c => `<h2 class="ptitle">${esc(c.titlu)}</h2><div class="timeline">${c.momente.map(m=>
      `<div class="moment">${m.data ? `<div class="d">${esc(m.data)}</div>` : ''}${m.titlu ? `<h3>${esc(m.titlu)}</h3>` : ''}<p>${esc(m.text)}</p></div>`).join('')}</div>`,
  scrisoare: c => `<div class="letter"><p>${esc(c.catre)}</p>${c.paragrafe.map(p=>`<p>${esc(p)}</p>`).join('')}<div class="sig">${esc(c.semnatura)}</div></div>`,
  motive: c => `<h2 class="ptitle">${esc(c.titlu)}</h2><div class="reasons">${c.motive.map((m,i)=>
      // dacă final:true, ultimul motiv e un card lat, special (pe tot rândul, cu o inimă în loc de număr)
      (c.final && i === c.motive.length - 1)
        ? `<button class="reason final"><div class="in"><div class="f"><div>♥<small>ULTIMUL</small></div></div><div class="b">${esc(m)}</div></div></button>`
        : `<button class="reason"><div class="in"><div class="f"><div>✦<small>${i+1}</small></div></div><div class="b">${esc(m)}</div></div></button>`).join('')}</div>`,
  lista: c => `<h2 class="ptitle">${esc(c.titlu)}</h2><ul class="wishes">${c.elemente.map(e=>`<li>${esc(e)}</li>`).join('')}</ul>`,
  rebus: c => {
    const L = rebusLayout(c);
    const cells = L.rows.map((row, r) => {
      let html = `<div class="rnum" data-r="${r}">${r + 1}</div>`;
      for (let col = 0; col < L.width; col++){
        const i = col - row.start;
        html += i >= 0 && i < row.letters.length
          ? `<input class="rcell${col === L.keyCol ? ' key' : ''}" data-r="${r}" data-i="${i}" maxlength="2" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Rândul ${r+1}, litera ${i+1}">`
          : `<div></div>`;
      }
      return html;
    }).join('');
    return `<h2 class="ptitle">${esc(c.titlu)}</h2>
      <p class="rebus-help">Completează fiecare rând după indiciu. Coloana evidențiată ascunde un mesaj.</p>
      <div class="rgrid" style="--w:${L.width}">${cells}</div>
      <div class="rebus-actions"><button class="pill" data-act="hint">Dă-mi o literă</button></div>
      <ol class="clues">${L.rows.map((row, r) => `<li data-r="${r}"><b>${r + 1}</b><span>${esc(row.indiciu)}</span></li>`).join('')}</ol>
      <div class="rebus-final"><div class="big">${esc(c.mesaj)}</div><p>✦</p></div>`;
  },
};

// Unele tipuri de subpagini au și interacțiune după ce sunt desenate
export const SETUP = {
  motive: root => root.querySelectorAll('.reason').forEach(b => b.onclick = () => b.classList.toggle('flip')),
  galerie: root => root.querySelectorAll('.pcard').forEach(b => b.onclick = () => b.classList.toggle('flip')),
  rebus: (root, d, idx) => setupRebus(root, d, idx),
};

/* ---------- Rebusul ---------- */
// Scoate diacriticele și face totul cu majuscule: „ă" = „a", „ș" = „s" (ca să nu conteze tastatura)
export const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
export function rebusLayout(c){
  const key = norm(c.mesaj).replace(/[^A-Z]/g, '').split('');
  const rows = c.cuvinte.map((w, r) => {
    const letters = norm(w.cuvant).replace(/[^A-Z]/g, '').split('');
    let k = w.poz ?? letters.indexOf(key[r]);
    if (k < 0 || letters[k] !== key[r]){ console.warn(`Rebus: cuvântul „${w.cuvant}" nu conține litera ${key[r]}`); k = 0; }
    return { letters, k, indiciu:w.indiciu };
  });
  const keyCol = Math.max(...rows.map(x => x.k));
  rows.forEach(x => x.start = keyCol - x.k);       // decalăm fiecare rând ca litera-cheie să cadă pe aceeași coloană
  return { rows, keyCol, width:Math.max(...rows.map(x => x.start + x.letters.length)) };
}
export const rebusState = {};                              // ce a completat deja (rămâne cât timp pagina e deschisă)
export function setupRebus(root, d, idx){
  const L = rebusLayout(d.continut);
  const st = rebusState[d.id] ??= { vals:L.rows.map(x => x.letters.map(() => '')), hints:new Set(), solved:false };
  const inputs = [...root.querySelectorAll('.rcell')];
  const cell = (r, i) => inputs.find(e => +e.dataset.r === r && +e.dataset.i === i);
  const rowCells = r => inputs.filter(e => +e.dataset.r === r);
  let activeRow = 0;

  inputs.forEach(e => { e.value = st.vals[+e.dataset.r][+e.dataset.i]; if (st.hints.has(e.dataset.r + ':' + e.dataset.i)) e.classList.add('hint'); });
  L.rows.forEach((_, r) => checkRow(r, false));
  if (st.solved){ root.querySelectorAll('.rcell.key').forEach(e => e.classList.add('reveal')); root.querySelector('.rebus-final').classList.add('show'); }

  function setActive(r){
    activeRow = r;
    inputs.forEach(e => e.classList.toggle('inrow', +e.dataset.r === r));
    root.querySelectorAll('.clues li, .rnum').forEach(e => e.classList.toggle(e.matches('li') ? 'active' : 'rrow-active', +e.dataset.r === r));
  }
  function checkRow(r, celebrate = true){
    const ok = L.rows[r].letters.every((ch, i) => st.vals[r][i] === ch);
    rowCells(r).forEach(e => e.classList.toggle('done', ok));
    root.querySelector(`.clues li[data-r="${r}"]`).classList.toggle('done', ok);
    if (ok && celebrate) checkAll();
    return ok;
  }
  function checkAll(){
    if (st.solved || !L.rows.every((_, r) => L.rows[r].letters.every((ch, i) => st.vals[r][i] === ch))) return;
    st.solved = true;
    document.activeElement?.blur();
    // coloana-cheie se aprinde literă cu literă, de sus în jos, apoi apare mesajul și inima de stele
    root.querySelectorAll('.rcell.key').forEach((e, k) => setTimeout(() => e.classList.add('reveal'), 300 + k*220));
    const t = 300 + L.rows.length*220 + 500;
    setTimeout(() => { const f = root.querySelector('.rebus-final'); f.classList.add('show'); f.scrollIntoView({ behavior:'smooth', block:'center' }); }, t);
    setTimeout(() => heartBurst(systems[idx].group.getWorldPosition(new THREE.Vector3()), d.culoare), t - 300);
  }
  function write(e, ch){
    const r = +e.dataset.r, i = +e.dataset.i;
    st.vals[r][i] = ch; e.value = ch; checkRow(r);
  }

  inputs.forEach(e => {
    e.addEventListener('focus', () => { setActive(+e.dataset.r); e.select(); });
    e.addEventListener('input', () => {
      const ch = norm(e.value).replace(/[^A-Z]/g, '').slice(-1);
      write(e, ch);
      if (ch){ const nx = cell(+e.dataset.r, +e.dataset.i + 1); if (nx) nx.focus(); }   // sari la căsuța următoare
    });
    e.addEventListener('keydown', ev => {
      const r = +e.dataset.r, i = +e.dataset.i;
      const go = (rr, ii) => { const t = cell(rr, ii); if (t){ t.focus(); ev.preventDefault(); return true; } return false; };
      if (ev.key === 'Backspace' && !e.value){ const pv = cell(r, i - 1); if (pv){ write(pv, ''); pv.focus(); ev.preventDefault(); } }
      else if (ev.key === 'ArrowRight') go(r, i + 1);
      else if (ev.key === 'ArrowLeft') go(r, i - 1);
      else if (ev.key === 'ArrowDown' || ev.key === 'Enter'){
        // pe aceeași coloană în rândul de jos (sau primul pătrățel al lui)
        const col = L.rows[r].start + i, nr = r + 1;
        if (nr < L.rows.length && !go(nr, col - L.rows[nr].start)) go(nr, 0);
        if (ev.key === 'Enter') ev.preventDefault();
      } else if (ev.key === 'ArrowUp'){
        const col = L.rows[r].start + i, nr = r - 1;
        if (nr >= 0 && !go(nr, col - L.rows[nr].start)) go(nr, 0);
      }
      ev.stopPropagation();                         // Escape & co. nu mai închid galaxia cât scrie
    });
  });
  root.querySelectorAll('.clues li').forEach(li => li.onclick = () => {
    const r = +li.dataset.r; (rowCells(r).find(e => !e.value) || rowCells(r)[0]).focus();
  });
  root.querySelector('[data-act="hint"]').onclick = () => {
    // completează prima literă lipsă sau greșită din rândul activ (sau din primul rând nerezolvat)
    let r = activeRow;
    if (checkRow(r, false)) r = L.rows.findIndex((_, k) => !checkRow(k, false));
    if (r < 0) return;
    const i = L.rows[r].letters.findIndex((ch, k) => st.vals[r][k] !== ch);
    const e = cell(r, i);
    st.hints.add(r + ':' + i); e.classList.add('hint');
    write(e, L.rows[r].letters[i]); setActive(r);
  };
  setActive(0);
}

export const panel = document.getElementById('panel'), panelBody = document.getElementById('panelBody');
export function openPanel(idx){
  const d = systems[idx].def;
  panel.style.setProperty('--c', d.culoare);
  panelBody.innerHTML = `<div class="kicker">${esc(d.sub)}</div>` + RENDER[d.tip](d.continut);
  panel.scrollTop = 0;
  panel.classList.add('open'); show('#reopen', false);
  SETUP[d.tip]?.(panelBody, d, idx);
}
export function closePanel(){
  panel.classList.remove('open');
  if (nav.state === 'focused') show('#reopen', true);
}
export const lightbox = document.getElementById('lightbox');
export function openLightbox(ph, i){
  lightbox.innerHTML = photoHTML(ph, i, true) + (ph.text ? `<p>${esc(ph.text)}</p>` : '');
  lightbox.firstElementChild.style.borderRadius = '10px';
  show('#lightbox', true);
}
lightbox.onclick = () => show('#lightbox', false);

