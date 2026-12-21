import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createWorld, terrainHeight } from './world';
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

const world = createWorld(scene);

// 3D cloud clusters: each cloud is a group of low-poly icosahedrons.
const cloudGroup = new THREE.Group();
const cloudMaterial = new THREE.MeshStandardMaterial({
  color: '#ffffff', roughness: 1, flatShading: true, transparent: true, opacity: .94
});
const cloudGeometry = new THREE.IcosahedronGeometry(1, 1);
for (let i = 0; i < 18; i++) {
  const cloud = new THREE.Group();
  const seed = i * 17.31;
  const width = 8 + (i % 4) * 2.5;
  for (let j = 0; j < 5; j++) {
    const puff = new THREE.Mesh(cloudGeometry, cloudMaterial);
    puff.position.set((j - 2) * width * .34, Math.sin(seed + j) * 1.4, Math.cos(seed * .7 + j) * 2.5);
    puff.scale.set(width * (.48 + (j % 2) * .12), 3.2 + (j % 3), 4.5 + (j % 2));
    cloud.add(puff);
  }
  cloud.position.set(Math.sin(seed) * 260, 48 + (i % 4) * 7, Math.cos(seed * .8) * 260);
  cloud.userData.drift = .7 + (i % 5) * .16;
  cloudGroup.add(cloud);
}
scene.add(cloudGroup);

// Height-adjustable visible fog banks. Their vertical position is measured from the terrain.
const fogGroup = new THREE.Group();
const fogMaterial = new THREE.MeshBasicMaterial({
  color: '#dce8e7', transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide
});
const fogGeometry = new THREE.SphereGeometry(1, 12, 8);
for (let i = 0; i < 12; i++) {
  const bank = new THREE.Mesh(fogGeometry, fogMaterial);
  bank.scale.set(34 + (i % 4) * 12, 5 + (i % 3) * 2, 24 + (i % 5) * 8);
  bank.position.set(Math.sin(i * 8.7) * 150, 0, Math.cos(i * 8.7) * 150);
  fogGroup.add(bank);
}
scene.add(fogGroup);
let fogDensity = 25;
let fogHeight = 8;
function applyVisibleFog(): void {
  fogMaterial.opacity = fogDensity / 100 * .34;
  fogGroup.visible = fogDensity > 0;
  for (const bank of fogGroup.children) {
    bank.position.y = terrainHeight(bank.position.x, bank.position.z) + fogHeight + 3 + Math.sin(bank.position.x * .03) * 1.2;
  }
}
let season: 'spring' | 'summer' | 'autumn' | 'winter' = 'summer';
let timeOfDay = 14;

function applyAtmosphere(): void {
  const daylight = Math.max(0, Math.sin((timeOfDay - 6) / 12 * Math.PI));
  const angle = (timeOfDay - 6) / 24 * Math.PI * 2;
  sun.position.set(Math.cos(angle) * 90, 18 + daylight * 105, Math.sin(angle) * 75);
  sun.intensity = .18 + daylight * 2.7;
  sun.color.set(timeOfDay < 7 || timeOfDay > 18 ? '#f0a36d' : '#fff1d2');
  const sky = timeOfDay < 6 || timeOfDay > 19 ? '#26384b'
    : timeOfDay < 8 || timeOfDay > 17 ? '#d9b49a'
    : season === 'winter' ? '#cbd8df' : '#c7e1d4';
  scene.background = new THREE.Color(sky);
  const fogRange = Number(document.querySelector<HTMLInputElement>('#view-distance')?.value ?? 3) * 64;
  scene.fog = new THREE.Fog(sky, fogRange * .72, fogRange);
  applyVisibleFog();
}

const debugPanel = document.querySelector<HTMLElement>('#debug-panel')!;
const debugToggle = document.querySelector<HTMLButtonElement>('#debug-toggle')!;
debugToggle.addEventListener('click', () => debugPanel.classList.toggle('collapsed'));
document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('[data-tab], [data-panel]').forEach(element => element.classList.remove('active'));
    button.classList.add('active');
    document.querySelector<HTMLElement>(`[data-panel="${button.dataset.tab}"]`)?.classList.add('active');
  });
});
const biomeSelect = document.querySelector<HTMLSelectElement>('#biome-select')!;
const seasonSelect = document.querySelector<HTMLSelectElement>('#season-select')!;
const timeSlider = document.querySelector<HTMLInputElement>('#time-slider')!;
const timeValue = document.querySelector<HTMLElement>('#time-value')!;
const treeDensity = document.querySelector<HTMLInputElement>('#tree-density')!;
const treeDensityValue = document.querySelector<HTMLElement>('#tree-density-value')!;
const viewDistance = document.querySelector<HTMLInputElement>('#view-distance')!;
const viewDistanceValue = document.querySelector<HTMLElement>('#view-distance-value')!;
const generateDistance = document.querySelector<HTMLInputElement>('#generate-distance')!;
const generateDistanceValue = document.querySelector<HTMLElement>('#generate-distance-value')!;
const lodHigh = document.querySelector<HTMLInputElement>('#lod-high')!;
const lodMedium = document.querySelector<HTMLInputElement>('#lod-medium')!;
const lodLow = document.querySelector<HTMLInputElement>('#lod-low')!;
const lodHighValue = document.querySelector<HTMLElement>('#lod-high-value')!;
const lodMediumValue = document.querySelector<HTMLElement>('#lod-medium-value')!;
const lodLowValue = document.querySelector<HTMLElement>('#lod-low-value')!;
const fogDensityInput = document.querySelector<HTMLInputElement>('#fog-density')!;
const fogDensityValue = document.querySelector<HTMLElement>('#fog-density-value')!;
const fogHeightInput = document.querySelector<HTMLInputElement>('#fog-height')!;
const fogHeightValue = document.querySelector<HTMLElement>('#fog-height-value')!;
const cloudDensityInput = document.querySelector<HTMLInputElement>('#cloud-density')!;
const cloudDensityValue = document.querySelector<HTMLElement>('#cloud-density-value')!;
function updateDebugValues(): void {
  treeDensityValue.textContent = `${treeDensity.value} %`;
  viewDistanceValue.textContent = `${viewDistance.value} chunků`;
  generateDistanceValue.textContent = `${generateDistance.value} chunků`;
  lodHighValue.textContent = `${lodHigh.value} chunků`;
  lodMediumValue.textContent = `${lodMedium.value} chunků`;
  lodLowValue.textContent = `${lodLow.value} chunků`;
  fogDensityValue.textContent = `${fogDensityInput.value} %`;
  fogHeightValue.textContent = `${fogHeightInput.value} m`;
  cloudDensityValue.textContent = `${cloudDensityInput.value} / 18`;
}
function applyWorldSettings(): void {
  const generate = Number(generateDistance.value);
  const high = Math.min(Number(lodHigh.value), generate);
  const medium = Math.max(high, Math.min(Number(lodMedium.value), generate));
  const low = Math.max(medium, Math.min(Number(lodLow.value), generate));
  lodHigh.value = String(high);
  lodMedium.value = String(medium);
  lodLow.value = String(low);
  viewDistance.max = String(generate);
  viewDistance.value = String(Math.min(Number(viewDistance.value), generate));
  world.setSettings({
    biome: biomeSelect.value as 'auto' | 'meadow' | 'woodland' | 'pine' | 'highland',
    season,
    treeDensity: Number(treeDensity.value) / 100,
    viewDistance: Number(viewDistance.value),
    generateDistance: generate,
    highLodDistance: high,
    mediumLodDistance: medium,
    lowLodDistance: low
  });
  const range = Number(viewDistance.value) * 64;
  camera.far = Math.max(900, range + 100);
  camera.updateProjectionMatrix();
  scene.fog = new THREE.Fog(scene.background as THREE.Color, range * .72, range);
  updateDebugValues();
  fogDensity = Number(fogDensityInput.value);
  fogHeight = Number(fogHeightInput.value);
  fogGroup.visible = fogDensity > 0;
  cloudGroup.children.forEach((cloud, index) => { cloud.visible = index < Number(cloudDensityInput.value); });
  applyVisibleFog();
  applyAtmosphere();
}
biomeSelect.addEventListener('change', applyWorldSettings);
seasonSelect.addEventListener('change', () => {
  season = seasonSelect.value as typeof season;
  applyWorldSettings();
});
[treeDensity, viewDistance, generateDistance, lodHigh, lodMedium, lodLow].forEach(input => {
  input.addEventListener('change', applyWorldSettings);
});
[fogDensityInput, fogHeightInput, cloudDensityInput].forEach(input => {
  input.addEventListener('input', () => {
    fogDensity = Number(fogDensityInput.value);
    fogHeight = Number(fogHeightInput.value);
    cloudGroup.children.forEach((cloud, index) => { cloud.visible = index < Number(cloudDensityInput.value); });
    updateDebugValues();
    applyVisibleFog();
  });
});
updateDebugValues();
timeSlider.addEventListener('input', () => {
  timeOfDay = Number(timeSlider.value);
  timeValue.textContent = `${String(Math.floor(timeOfDay)).padStart(2, '0')}:${String(Math.round((timeOfDay % 1) * 60)).padStart(2, '0')}`;
  applyAtmosphere();
});
applyAtmosphere();
const clock = new THREE.Clock();
const trainAccelerate = document.querySelector<HTMLButtonElement>('#train-accelerate')!;
const trainStop = document.querySelector<HTMLButtonElement>('#train-stop')!;
const trainSpeedValue = document.querySelector<HTMLElement>('#train-speed-value')!;
trainAccelerate.addEventListener('click', () => world.setTrainSpeed(24));
trainStop.addEventListener('click', () => world.setTrainSpeed(0));

function animate(): void {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), .05);
  controls.update();
  world.update(camera.position, delta);
  trainSpeedValue.textContent = `${world.getTrainSpeed().toFixed(1)} km/h`;
  for (const cloud of cloudGroup.children) {
    cloud.position.x += Number(cloud.userData.drift) * delta;
    if (cloud.position.x > 320) cloud.position.x = -320;
  }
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
