# Galaxia noastră

Site-cadou: o galaxie 3D în care fiecare sistem solar deschide o amintire.

## Ce e unde

| Fișier | Ce conține |
|---|---|
| `js/continut.js` | **tot ce e personal**: titlu, data, sistemele solare, texte, poze, rebus, numele găurilor negre. De obicei doar asta se modifică. |
| `index.html` | structura paginii (ecran de început, butoane, panou, mesaje de eroare) |
| `css/style.css` | aspectul (culori, fonturi, panou, rebus) |
| `js/main.js` | pornirea și bucla de animație |
| `js/core.js` | renderer, scenă, cameră, controale, starea navigării |
| `js/galaxie.js` | galaxia: golul din centru, inelul, brațele, praful, fundalul |
| `js/stele.js` | shaderul stelelor |
| `js/sisteme.js` | sistemele solare (soare, planete, etichete) |
| `js/soare.js` | sorii animați (granulație, coroană, erupții) |
| `js/planete.js` | fabrica de planete (11 tipuri, relief, luni, inele, umbre) |
| `js/gauri-negre.js` | cele două găuri negre din centru |
| `js/postprocesare.js` | lentila gravitațională, bloom, HDR (ACES) |
| `js/calitate.js` | calitatea adaptivă (coboară singură pe dispozitive slabe) |
| `js/navigatie.js` | zborurile camerei, click pe sisteme și planete |
| `js/subpagini.js` | panoul: galerie, scrisoare, cronologie, motive, listă, rebus |
| `js/efecte.js` | inima din stele de la finalul rebusului |

## Pozele

Pozele stau în `poze/` (WebP micșorate, fără date GPS). Descrierile lor sunt în `js/continut.js`, la `id:'poze'`.

## Rulare locală

Modulele JavaScript nu merg deschizând `index.html` direct din folder; e nevoie de un mic server:
`python -m http.server` în folderul proiectului, apoi deschide `http://localhost:8000`.

Opțional, `?calitate=0` … `?calitate=3` la finalul adresei fixează nivelul de calitate (pentru teste).

## Publicare (GitHub Pages)

Orice modificare: încarci din nou fișierele schimbate în repository; linkul rămâne același.
