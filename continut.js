// =====================================================================
// CONȚINUTUL — tot ce e personal se schimbă DOAR aici (texte, poze, cuvinte, nume).
// Restul fișierelor sunt codul care desenează galaxia; nu trebuie atinse pentru conținut.
// =====================================================================

export const CONFIG = {
  titlu: 'Galaxia <em>noastră</em>',
  subtitlu: 'Un an. O galaxie întreagă de amintiri.',
  dataInceput: '2025-12-27',          // ziua în care ați început (pentru contorul de zile)
  // Easter egg: o singură planetă ascunde un mesaj. Când dai click pe ea, apare mesajul și o inimă din stele.
  // sistem = id-ul sistemului din SISTEME, planeta = a câta planetă de la stea (numărând de la 0)
  easterEgg: { sistem:'viitor', planeta:2, mesaj:'Te iubesc! <3' },
  // Aniversarea: în ziua în care contorul ajunge la 365 de zile (27 decembrie), contorul are un gradient
  // portocaliu-roz în mișcare și, prima oară când intri în ziua aceea, apare mesajul mare de mai jos.
  aniversare: { zile:365, mesaj:'HAPPY 1 YEAR ANNIVERSARY BABY I LOVE YOU SO MUCH!!!' },
};

// Fiecare obiect = un sistem solar în galaxie + subpagina lui.
// brat: pe care braț al spiralei stă (0–3) · raza: cât de departe de centru (20–68; inelul e la 16)
// Pozițiile de acum sunt alese ca sistemele să fie răspândite în jurul galaxiei (~60° între ele), nu pe aceeași linie.
// tip: poveste | galerie | cronologie | scrisoare | motive | lista
export const SISTEME = [
  // Rebus: fiecare cuvânt trebuie să conțină, în ordine, câte o literă din „mesaj" (fără spații).
  // Literele acelea se aliniază automat pe o coloană care, la final, se citește de sus în jos.
  // Dacă litera apare de mai multe ori în cuvânt, se folosește prima apariție (sau pune  poz:  indexul dorit, de la 0).
  { id:'rebus', nume:'Rebusul nostru', sub:'Un mic joc pentru tine', culoare:'#ffc27a', brat:0, raza:21, tip:'rebus',
    continut:{ titlu:'Rezolvă rebusul', mesaj:'Te iubesc', cuvinte:[
      { cuvant:'ATENTĂ',    indiciu:'Cu mine ești mereu...' },
      { cuvant:'CES',       indiciu:'Luca are...' },
      { cuvant:'GEORGIANA', indiciu:'Fata cu nasu\' mare' },
      { cuvant:'UNICĂ',     indiciu:'Ești... la fel ca o amprentă' },
      { cuvant:'ZÂMBIND',   indiciu:'Aș vrea să te văd mai des...' },
      { cuvant:'STEA',      indiciu:'Ești luminoasă ca o...' },
      { cuvant:'VIS',       indiciu:'Noaptea îmi apari în...' },
      { cuvant:'DULCEAȚĂ',  indiciu:'Ești dulce ca...' } ]}},
  // Galeria: cartonașe care se întorc la click — pe față poza, pe spate descrierea.
  // src = fișierul din folderul poze/ · pozitie (opțional) = ce parte a pozei rămâne vizibilă pe cartonaș
  // („50% 30%" = centrat pe orizontală, puțin spre partea de sus) · lat:true = cartonaș pe tot rândul
  // raport (opțional) = forma cartonașului, lățime/înălțime (ex. '3/4' = vertical, '4/3' = orizontal)
  { id:'poze', nume:'Galeria noastră', sub:'Momente prinse în cadru', culoare:'#ff8fc7', brat:1, raza:40, tip:'galerie',
    continut:{ titlu:'Galeria noastră', poze:[
      { src:'01-primul-story.gif', lat:true, raport:'3/4', text:'Primul nostru story! Very cute, aveam 2 drăguțe în metrul meu pătrat.' },
      { src:'02-prima-poza.webp', text:'Prima noastră poză! (de la mine din telefon cel puțin, în acest moment când fac chestia asta nu te pot ruga să mi-o trimit, too obvious..) Da tot nu-mi dau seama la ce oră am făcut-o.' },
      { src:'03-date.webp', pozitie:'50% 30%', text:'Deja calificați, la date, ca doi îndrăgostiți!! 🥰🥰🥰' },
      { src:'04-ziua-lui-pepe.webp', pozitie:'50% 40%', text:'Ziua lui Pepe. Mi-a plăcut foarte mult floarea pe care o aveai în cap :)' },
      { src:'05-absolventa.webp', pozitie:'50% 45%', text:'Absolventa mea!! 🥰🥰🥰 M-ai făcut foarte mândru în acele zile. Very smart girl!! 😮' },
      { src:'06-two-cuties.webp', pozitie:'50% 35%', text:'AWWWHHHH!!!! Two cuties, poza mea preferată cu tine! 🥰' },
      { src:'07-mafia.webp', pozitie:'36% 50%', text:'Ciaces mafiaaaa, Al Capone, El Salvador, El Chapo și așa mai departe 😉🤟🏾' } ]}},
  { id:'amintiri', nume:'Amintiri', sub:'Un an, lună cu lună', culoare:'#9fd4ff', brat:0, raza:34, tip:'cronologie',
    // titlu = perioada (apare mare); data (opțional) = o etichetă mică deasupra
    continut:{ titlu:'Anul nostru', momente:[
      { titlu:'Noiembrie 2025', text:'De prima oară când am stat împreună mai mult de câteva minute, te-am privit mai atent decât știi tu. Am văzut încă de atunci cât de frumoasă ești și cu cât de puțin efort mi-ai atras atenția. Am ignorat chestia asta, nu am încercat nimic.' },
      { titlu:'Decembrie 2025', text:'Aici am început să apreciez nu doar felul în care arăți, dar și felul în care vorbești, personalitatea ta, umorul tău, gusturile tale. Mașina pe care mi-ai luat-o atunci încă o țin pe birou :). Când am împărțit prima masă și ți-am atins pentru prima oară buzele, mi-am dat seama că vreau să te păstrez toată viața mea. Apoi... am devenit oficiali!!!' },
      { titlu:'Ianuarie 2026', text:'De Revelion gândul mi-a stat doar la tine. Ce s-a întâmplat după ce ți-am închis nu mai zic... Restul lunii m-am simțit atât de bine alături de tine, nu îți imaginezi.' },
      { titlu:'Martie – Mai 2026', text:'O primăvară corectă, dacă îmi permit. Multe amintiri frumoase, multe ieșiri. Începeam să ne apropiem din ce în ce mai mult.' },
      { titlu:'Iunie – Iulie 2026', text:'Cea mai frumoasă vară!!! Să petrec aproape fiecare zi alături de tine este visul meu și mi s-a îndeplinit în vară.' },
      { titlu:'August 2026', text:'Asta trebuie separat )). Am așteptat ziua ta de naștere mai mult decât am așteptat-o pe a mea.. Sper că dintre toate zilele tale de naștere (alea trecute aparent fiind proaste după spusele tale) am reușit să-ți fac ziua aceasta mai bună decât restul :).' },
      { titlu:'Septembrie 2026', text:'La ziua mea m-am distrat atât de mult și m-am simțit atât de bine cu tine, nu îți imaginezi. A început liceul da plm..' },
      { titlu:'Octombrie – Noiembrie 2026', text:'Recent, simt că ne-am apropiat mult mult mai mult decât înainte. Am avut mai multe certuri într-adevăr, dar de fiecare dată am rezolvat și am trecut peste împreună, fără ură, fără să ținem pică. Cred că asta e o dovadă că nimic nu ne poate rupe legătura și astfel, legătura s-a strâns și mai tare, după fiecare fază proastă.' },
      { titlu:'Decembrie 2026', text:'Ne întoarcem de unde am plecat (oficial). HAPPY 1 YEAR ANNIVERSARY, BABY!!!!! <3 Te iubesc din tot sufletul meu, am făcut-o un an și o voi face în continuare. I love you to the moon & back <3' } ]}},
  { id:'scrisoare', nume:'Scrisoarea', sub:'Pentru tine', culoare:'#ffe08a', brat:2, raza:47, tip:'scrisoare',
    continut:{ catre:'Draga mea,', paragrafe:[
      'Nici nu știu de unde să încep. Încerc să scriu această scrisoare scurt și la obiect, să-mi rezum gândurile așa cum pot. Vreau în primul rând să îți mulțumesc pentru acest an minunat pe care mi l-ai oferit. În acest an m-am schimbat mai mult decât în ceilalți 16 ani de viață ai mei, și într-un sens bun, iar persoana care m-a ajutat să evoluez ești chiar tu. DATORITĂ ție, oricât de corny ar suna, am ajuns un om mai bun și m-am dezlipit de niște oameni care probabil mi-ar fi făcut rău, nu în sensul că m-ar fi ars, ci în sensul că nu mă ajutau să evoluez, doar mă făceau să stagnez într-un punct prost.',
      'Toate lucrurile rele care mi s-au întâmplat de-a lungul anului nu le-am cărat singur. Îți mulțumesc pentru asta.', 'După fiecare ceartă, te înțelegeam puțin mai bine și parcă ne clădeam în jurul nostru niște ziduri din ce în ce mai puternice. Cu bune bune și rele rele, m-ai făcut să simt niște emoții, să trăiesc niște experiențe și să am niște gânduri pe care nu le-am mai avut până acum cu o altă persoană, și cred că asta este ceva foarte frumos.',
      'Ești persoana mea preferată, și asta din mai multe motive: frumusețea ta, personalitatea ta, felul în care uneori mă faci să mă simt ca un copil, fluturii pe care mi-i pui în stomac, momentele de liniște în care ne auzim respirația unul celuilalt, momentele în care râdem efectiv ca doi idioți. Îmi faci zilele mai bune. Ești motivul principal pentru care creierul îmi produce dopamină și oxitocină. Inima îmi pompează sânge pentru a te iubi.',
      'Te iubesc din tot sufletul, cu fiecare gând, emoție și sentiment trăit, cu fiecare litru de sânge pompat în corpul meu.'], semnatura:'Yannis' }},
  // planete: tipurile alese de mână; „iubire" = planeta roz cu un continent în formă de inimă
  { id:'motive', nume:'De ce te iubesc', sub:'Apasă pe fiecare stea', culoare:'#c9a2ff', brat:1, raza:53, tip:'motive',
    planete:['cristal','iubire','terra','gaz'],
    continut:{ titlu:'Motive pentru care te iubesc', motive:[
      'Ochii tăi',
      'Zâmbetul tău',
      'Părul tău',
      'Corpul tău',
      'Râsul tău',
      'Felul în care mă faci să mă simt în siguranță',
      'Dragostea pe care poți să mi-o oferi',
      'Efortul pe care îl depui pentru mine',
      'Glumele tale, uneori stupide, care mă fac să râd cu lacrimi )',
      'TOT CE ÎNSEMNI TU' ],
      final:true }},   // final:true = ultimul motiv e un card special, pe tot rândul
  { id:'viitor', nume:'Viitorul nostru', sub:'Ce urmează', culoare:'#8affd4', brat:3, raza:66, tip:'lista',
    continut:{ titlu:'Lucruri pe care vreau să le facem împreună', elemente:[
      'Să ne mutăm împreună',
      'Să ne luăm unu... NU! 2 dog, unu small și unu big ass dog, și un pis, adică Gucci',
      'Să mergem peste tot în lumea asta (mai puțin Israel)',
      'Să începem familia Petre :)',
      'Să trăim fericiți până la adânci bătrâneți!' ]}},
];


// Cele două găuri negre din centru: numele care apar și culorile discurilor
// apare = după câte secunde apare numele, când intri în „Inima galaxiei" (Sarah prima, apoi Yannis)
export const GAURI_NEGRE = [
  { nume:'Yannis', fierbinte:'#fff3dc', cald:'#d9883a', apare:0.5 },   // auriu, ca în Interstellar
  { nume:'Sarah',  fierbinte:'#fff0f3', cald:'#e07a98', apare:0   },   // auriu-roz
];
