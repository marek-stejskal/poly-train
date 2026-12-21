import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createWorld, terrainHeight } from './world';
import './style.css';

const app = document.querySelector<HTMLDivElement>('#app')!;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#c7e1d4');
scene.fog = new THREE.Fog('#c7e1d4', 145, 390);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, .1, 900);
camera.position.set(0, 9, -18);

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
controls.enabled = true;

const hemisphere = new THREE.HemisphereLight('#f0f7e9', '#65765e', 2.0);
scene.add(hemisphere);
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
const cameraType = document.querySelector<HTMLSelectElement>('#camera-type')!;
const cameraFollow = document.querySelector<HTMLInputElement>('#camera-follow')!;
let activeCameraMode = 'third-person';
let cameraFollowEnabled = true;
let cameraInitialized = false;
const cameraTarget = new THREE.Vector3();
const desiredCamera = new THREE.Vector3();
function applyCameraMode(): void {
  activeCameraMode = cameraType.value;
  controls.enabled = activeCameraMode !== 'cockpit';
  controls.maxPolarAngle = activeCameraMode === 'top' ? 0.035 : Math.PI * .48;
  if (activeCameraMode === 'cockpit') cameraFollowEnabled = true;
  cameraFollow.checked = cameraFollowEnabled;
  cameraInitialized = false;
}
cameraType.addEventListener('change', applyCameraMode);
cameraFollow.addEventListener('change', () => {
  cameraFollowEnabled = cameraFollow.checked;
  controls.enabled = activeCameraMode !== 'cockpit';
  cameraInitialized = false;
});
applyCameraMode();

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
const weatherType = document.querySelector<HTMLSelectElement>('#weather-type')!;
const windInput = document.querySelector<HTMLInputElement>('#wind-strength')!;
const windValue = document.querySelector<HTMLElement>('#wind-strength-value')!;
let windStrength = Number(windInput.value) / 100;
const precipitationInput = document.querySelector<HTMLInputElement>('#precipitation-density')!;
const precipitationValue = document.querySelector<HTMLElement>('#precipitation-density-value')!;
let precipitationDensity = Number(precipitationInput.value);
function applyPrecipitationDensity(): void {
  precipitationDensity = Number(precipitationInput.value);
  weatherGeometry.setDrawRange(0, Math.round(weatherCount * precipitationDensity / 100));
  precipitationValue.textContent = `${precipitationDensity} %`;
  weatherParticles.visible = weatherType.value !== 'clear' && precipitationDensity > 0;
}
let weatherTime = 0;
let lightningTimer = 0;
const weatherCount = 16000;
const weatherPositions = new Float32Array(weatherCount * 3);
const weatherGeometry = new THREE.BufferGeometry();
weatherGeometry.setAttribute('position', new THREE.BufferAttribute(weatherPositions, 3));
const rainMaterial = new THREE.PointsMaterial({ color: '#c9e8ff', size: .62, transparent: true, opacity: .9, depthWrite: false });
const snowMaterial = new THREE.PointsMaterial({ color: '#ffffff', size: 1.15, transparent: true, opacity: .98, depthWrite: false });
const weatherParticles = new THREE.Points(weatherGeometry, rainMaterial);
weatherParticles.frustumCulled = false;
scene.add(weatherParticles);
const lightning = new THREE.PointLight('#dceaff', 0, 260, 1.6);
scene.add(lightning);
function setWeatherMode(): void {
  const mode = weatherType.value;
  weatherParticles.material = mode === 'snow' ? snowMaterial : rainMaterial;
  applyPrecipitationDensity();
  if (mode === 'storm') { cloudMaterial.color.set('#596575'); cloudMaterial.opacity = .98; }
  else { cloudMaterial.color.set('#ffffff'); cloudMaterial.opacity = .94; }
}
for (let i = 0; i < weatherCount; i++) {
  weatherPositions[i * 3] = -5 + (Math.random() - .5) * 150;
  weatherPositions[i * 3 + 1] = Math.random() * 110;
  weatherPositions[i * 3 + 2] = (Math.random() - .5) * 150;
}
weatherGeometry.setDrawRange(0, Math.round(weatherCount * precipitationDensity / 100));
weatherGeometry.attributes.position.needsUpdate = true;
weatherType.addEventListener('change', setWeatherMode);
windInput.addEventListener('input', () => { windStrength = Number(windInput.value) / 100; windValue.textContent = `${windInput.value} %`; });
precipitationInput.addEventListener('input', applyPrecipitationDensity);
setWeatherMode();

function applyAtmosphere(): void {
  const daylight = Math.max(0, Math.sin((timeOfDay - 6) / 12 * Math.PI));
  const angle = (timeOfDay - 6) / 24 * Math.PI * 2;
  sun.position.set(Math.cos(angle) * 90, 18 + daylight * 105, Math.sin(angle) * 75);
  const night = daylight < .08;
  hemisphere.intensity = night ? .075 : .28 + daylight * .72;
  sun.intensity = .012 + daylight * 2.7;
  sun.color.set(timeOfDay < 7 || timeOfDay > 18 ? '#c17c58' : '#fff1d2');
  const sky = night ? '#030711'
    : timeOfDay < 8 || timeOfDay > 17 ? '#b98e79'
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
  windValue.textContent = `${windInput.value} %`;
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
  trainSpeedValue.textContent = `${world.getTrainSpeed().toFixed(1)} u/s`;
  const train = world.getTrainPosition();
  const follow = cameraFollowEnabled || activeCameraMode === 'cockpit';
  if (follow) {
    cameraTarget.set(train.x, train.y, train.z);
    if (activeCameraMode === 'third-person') desiredCamera.set(train.x - 19, train.y + 10, train.z + 17);
    else if (activeCameraMode === 'cockpit') desiredCamera.set(train.x + 1.2, train.y + 4.1, train.z);
    else if (activeCameraMode === 'top') desiredCamera.set(train.x, train.y + 90, train.z + .01);
    else if (activeCameraMode === 'top-isometric') desiredCamera.set(train.x - 35, train.y + 48, train.z + 35);
    else desiredCamera.copy(camera.position);
    if (!cameraInitialized) {
      camera.position.copy(desiredCamera);
      controls.target.copy(cameraTarget);
      cameraInitialized = true;
    } else {
      const shift = cameraTarget.clone().sub(controls.target);
      camera.position.add(shift);
      controls.target.copy(cameraTarget);
    }
    if (activeCameraMode === 'cockpit') {
      camera.position.copy(desiredCamera);
      camera.lookAt(train.x + 24, train.y + 3, train.z);
    }
  }
  for (const cloud of cloudGroup.children) {
    cloud.position.x += (Number(cloud.userData.drift) + windStrength * 4) * delta;
    if (cloud.position.x > 320) cloud.position.x = -320;
  }
  weatherTime += delta;
  for (let i = 0; i < weatherCount; i++) {
    const p = i * 3, snow = weatherType.value === 'snow';
    weatherPositions[p] += (windStrength * (snow ? 12 : 22) + (snow ? Math.sin(weatherTime * .8 + i) * 1.1 : 0)) * delta;
    weatherPositions[p + 1] -= (snow ? 3.2 : 34 + windStrength * 48) * delta;
    weatherPositions[p + 2] += windStrength * 7 * delta;
    const px = weatherPositions[p], py = weatherPositions[p + 1], pz = weatherPositions[p + 2];
    if (py < terrainHeight(px, pz) + .5 || Math.abs(px - train.x) > 90 || Math.abs(pz - train.z) > 90) {
      weatherPositions[p] = train.x + (Math.random() - .5) * 150;
      weatherPositions[p + 1] = train.y + 55 + Math.random() * 65;
      weatherPositions[p + 2] = train.z + (Math.random() - .5) * 150;
    }
  }
  weatherGeometry.attributes.position.needsUpdate = true;
  if (weatherType.value === 'storm') {
    lightningTimer -= delta;
    if (lightningTimer <= 0) { lightningTimer = 2.5 + Math.random() * 7; lightning.intensity = 5 + Math.random() * 12; lightning.position.set(train.x + (Math.random() - .5) * 110, 75 + Math.random() * 35, train.z + (Math.random() - .5) * 110); }
  }
  lightning.intensity = Math.max(0, lightning.intensity - delta * 28);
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
