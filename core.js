// Nucleul 3D: renderer-ul, scena, camera, controalele și starea navigării.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const canvas = document.getElementById('scene');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias:true });
export const PR = Math.min(window.devicePixelRatio, 2);
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor('#04030a');

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(55, innerWidth/innerHeight, 0.05, 3000);
// Pe ecrane înguste (telefon ținut vertical) camera stă puțin mai departe, ca galaxia să încapă mai bine pe lățime
const narrow = Math.min(1.7, Math.pow(Math.max(1, 1/(innerWidth/innerHeight)), 0.6));
export const HOME_POS = new THREE.Vector3(0, 64, 124).multiplyScalar(narrow);
export const HOME_TARGET = new THREE.Vector3(0, 0, 0);
camera.position.set(0, 165, 265);

export const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 12;
controls.maxDistance = 330*1.7;
controls.rotateSpeed = 0.6;
controls.enabled = false;

scene.add(new THREE.AmbientLight('#ffffff', 0.22));


// Starea navigării, comună tuturor fișierelor:
//   state: intro | galaxy | flying | focused · current: -1 = galaxia, -2 = centrul, 0..n = un sistem solar
export const nav = { state:'intro', current:-1 };

// Apariția sistemelor solare și a găurilor negre: 0 = ascunse (pe ecranul de start), 1 = complet vizibile.
// Pornește la click pe „Intră în galaxie" și crește lin în ~3 secunde (vezi main.js).
export const reveal = { v:0, on:false, k:0 };          // k = valoarea „netezită", folosită de celelalte fișiere

// Etichetele de pe ecran și obiectele pe care se poate da click (sisteme, găuri negre, planete)
export const labelsEl = document.getElementById('labels');
export const hitMeshes = [];
