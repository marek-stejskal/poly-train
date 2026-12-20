import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createWorld } from './world';
import './style.css';

const app = document.querySelector<HTMLDivElement>('#app')!;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#c7e1d4');
scene.fog = new THREE.Fog('#c7e1d4', 145, 390);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, .1, 900);
camera.position.set(78, 66, 92);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
app.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2, 0);
controls.enableDamping = true;
controls.dampingFactor = .055;
controls.maxPolarAngle = Math.PI * .48;
controls.minDistance = 18;
controls.maxDistance = 260;

scene.add(new THREE.HemisphereLight('#f0f7e9', '#65765e', 2.0));
const sun = new THREE.DirectionalLight('#fff1d2', 2.7);
sun.position.set(-65, 110, 55);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -140;
sun.shadow.camera.right = 140;
sun.shadow.camera.top = 140;
sun.shadow.camera.bottom = -140;
scene.add(sun);

const updateWorld = createWorld(scene);
const clock = new THREE.Clock();

function animate(): void {
  requestAnimationFrame(animate);
  clock.getDelta();
  controls.update();
  updateWorld(camera.position);
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
});

const loading = document.querySelector<HTMLDivElement>('#loading');
requestAnimationFrame(() => setTimeout(() => loading?.classList.add('hidden'), 900));
