import * as THREE from 'three';

export const CHUNK_SIZE = 64;

export type BiomeMode = 'auto' | 'meadow' | 'woodland' | 'pine' | 'highland';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export interface WorldSettings {
  biome: BiomeMode;
  season: Season;
  treeDensity: number;
  viewDistance: number;
  generateDistance: number;
  highLodDistance: number;
  mediumLodDistance: number;
  lowLodDistance: number;
}
let activeSettings: WorldSettings = {
  biome: 'auto', season: 'summer', treeDensity: 1, viewDistance: 3,
  generateDistance: 4, highLodDistance: 1, mediumLodDistance: 2, lowLodDistance: 4
};
const TREE_NEAR = 5;
const TREE_MID = 9;
const TREE_FAR = 16;

const trunkGeometry = new THREE.CylinderGeometry(.13, .2, 1.8, 5);
const crownGeometry = new THREE.ConeGeometry(1.05, 2.8, 5);
const trunkMaterial = new THREE.MeshStandardMaterial({ color: '#765b43', flatShading: true });
const crownMaterial = new THREE.MeshStandardMaterial({ color: '#fff', flatShading: true });
const terrainMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
const skirtMaterial = new THREE.MeshStandardMaterial({ color: '#91ad82', roughness: 1, side: THREE.DoubleSide });
const treePalette = ['#456b4e', '#527b57', '#64865c'].map(color => new THREE.Color(color));

function hash(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function smooth(t: number): number { return t * t * (3 - 2 * t); }
function noise(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = smooth(x - ix), fz = smooth(z - iz);
  const a = hash(ix, iz), b = hash(ix + 1, iz);
  const c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, fx), THREE.MathUtils.lerp(c, d, fx), fz);
}

export function terrainHeight(x: number, z: number): number {
  const broad = (noise(x * .012, z * .012) - .5) * 12;
  const detail = (noise(x * .045 + 30, z * .045 - 10) - .5) * 3;
  const valley = Math.abs(z - Math.sin(x * .018) * 17);
  const riverCut = Math.max(0, 1 - valley / 11) * 2.5;
  return broad + detail - riverCut;
}

type Biome = 'meadow' | 'woodland' | 'pine' | 'highland';

function biomeAt(x: number, z: number, height = terrainHeight(x, z)): Biome {
  if (activeSettings.biome !== 'auto') return activeSettings.biome;
  if (height > 4.5) return 'highland';
  const climate = noise(x * .0028 + 83, z * .0028 - 41);
  if (climate < .30) return 'meadow';
  if (climate > .68) return 'pine';
  return 'woodland';
}

function terrainColor(x: number, z: number, height: number, slope: number): THREE.Color {
  if (slope > 1.15) return new THREE.Color('#8d9285');
  const colors: Record<Biome, string> = {
    meadow: '#a6b887', pine: '#718b70', highland: '#b5b39d', woodland: '#91ad82'
  };
  const seasonal: Record<Season, string> = {
    spring: '#b9c99a', summer: '#ffffff', autumn: '#d8a56e', winter: '#dce4e0'
  };
  return new THREE.Color(colors[biomeAt(x, z, height)]).multiply(new THREE.Color(seasonal[activeSettings.season]));
}

interface Chunk {
  group: THREE.Group;
  terrain: THREE.BufferGeometry;
  skirt: THREE.BufferGeometry;
  lod: number;
  key: string;
}

function makeSkirts(positions: THREE.BufferAttribute, segments: number): THREE.BufferGeometry {
  const vertices: number[] = [];
  const indices: number[] = [];
  const edgeIndices: number[][] = [];
  for (let i = 0; i <= segments; i++) {
    edgeIndices.push([i, segments * (segments + 1) + i, i * (segments + 1), i * (segments + 1) + segments]);
  }
  for (let edge = 0; edge < 4; edge++) {
    for (let i = 0; i <= segments; i++) {
      const index = edgeIndices[i][edge];
      const x = positions.getX(index), y = positions.getY(index), z = positions.getZ(index);
      vertices.push(x, y, z, x, y - 8, z);
    }
    const base = edge * (segments + 1) * 2;
    for (let i = 0; i < segments; i++) {
      const a = base + i * 2, b = a + 2;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeTerrain(cx: number, cz: number, segments: number): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const color = new THREE.Color();

  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i) + cx * CHUNK_SIZE;
    const z = positions.getZ(i) + cz * CHUNK_SIZE;
    const y = terrainHeight(x, z);
    positions.setY(i, y);
    const slope = Math.abs(y - terrainHeight(x + 1, z)) + Math.abs(y - terrainHeight(x, z + 1));
    color.copy(terrainColor(x, z, y, slope));
    const variation = .92 + hash(Math.floor(x / 3), Math.floor(z / 3)) * .13;
    colors.push(color.r * variation, color.g * variation, color.b * variation);
  }

  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function makeForest(cx: number, cz: number, spacing: number): THREE.Group {
  const group = new THREE.Group();
  const trunks: THREE.Matrix4[] = [];
  const crowns: THREE.Matrix4[] = [];
  const colors: THREE.Color[] = [];
  const dummy = new THREE.Object3D();

  for (let lx = -CHUNK_SIZE / 2 + 4; lx < CHUNK_SIZE / 2; lx += spacing) {
    for (let lz = -CHUNK_SIZE / 2 + 4; lz < CHUNK_SIZE / 2; lz += spacing) {
      const wx = cx * CHUNK_SIZE + lx;
      const wz = cz * CHUNK_SIZE + lz;
      const jx = lx + (hash(wx, wz) - .5) * 3.5;
      const jz = lz + (hash(wz + 71, wx - 19) - .5) * 3.5;
      const worldX = cx * CHUNK_SIZE + jx;
      const worldZ = cz * CHUNK_SIZE + jz;
      const riverDist = Math.abs(worldZ - Math.sin(worldX * .018) * 17);
      if (riverDist < 9 || Math.abs(worldZ) < 5) continue;

      const y = terrainHeight(worldX, worldZ);
      const biome = biomeAt(worldX, worldZ, y);
      const density = biome === 'meadow' ? .04 : biome === 'highland' ? .10 : biome === 'pine' ? .72 : .42;
      if (hash(wx + 8, wz - 4) < 1 - (1 - density) * activeSettings.treeDensity) continue;
      const scale = (biome === 'pine' ? 1.05 : .75) + hash(wx - 4, wz + 3) * .55;
      dummy.position.set(jx, y + .9 * scale, jz);
      dummy.rotation.set(0, hash(wx, wz + 9) * Math.PI * 2, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      trunks.push(dummy.matrix.clone());

      dummy.position.y = y + 2.2 * scale;
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      crowns.push(dummy.matrix.clone());
      const paletteOffset = biome === 'pine' ? 1 : biome === 'woodland' ? 0 : 2;
      const seasonalTreeTint: Record<Season, string> = {
        spring: '#b8d2a0', summer: '#ffffff', autumn: '#d38b4e', winter: '#c7d1d0'
      };
      colors.push(treePalette[(paletteOffset + Math.floor(hash(wx * 2, wz * 2) * treePalette.length)) % treePalette.length]
        .clone().multiply(new THREE.Color(seasonalTreeTint[activeSettings.season])));
    }
  }

  if (trunks.length === 0) return group;
  const trunkMesh = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, trunks.length);
  const crownMesh = new THREE.InstancedMesh(crownGeometry, crownMaterial, crowns.length);
  trunks.forEach((matrix, index) => trunkMesh.setMatrixAt(index, matrix));
  crowns.forEach((matrix, index) => {
    crownMesh.setMatrixAt(index, matrix);
    crownMesh.setColorAt(index, colors[index]);
  });
  trunkMesh.castShadow = true;
  crownMesh.castShadow = true;
  trunkMesh.instanceMatrix.needsUpdate = true;
  crownMesh.instanceMatrix.needsUpdate = true;
  group.add(trunkMesh, crownMesh);
  return group;
}

function makeChunk(cx: number, cz: number, distance: number): Chunk {
  const segments = distance <= activeSettings.highLodDistance ? 32
    : distance <= activeSettings.mediumLodDistance ? 16 : 8;
  const treeSpacing = distance <= activeSettings.highLodDistance ? TREE_NEAR
    : distance <= activeSettings.mediumLodDistance ? TREE_MID : TREE_FAR;
  const group = new THREE.Group();
  const terrain = makeTerrain(cx, cz, segments);
  const skirt = makeSkirts(terrain.attributes.position as THREE.BufferAttribute, segments);
  const skirtMesh = new THREE.Mesh(skirt, skirtMaterial);
  skirtMesh.receiveShadow = distance <= 2;
  group.add(skirtMesh);
  const terrainMesh = new THREE.Mesh(terrain, terrainMaterial);
  terrainMesh.receiveShadow = distance <= 2;
  terrainMesh.castShadow = false;
  group.add(terrainMesh);
  group.add(makeForest(cx, cz, treeSpacing));
  group.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE);
  group.name = `chunk-${cx}-${cz}-lod${segments}`;
  return { group, terrain, skirt, lod: segments, key: `${cx},${cz}` };
}

function makeRiver(): THREE.Mesh {
  const points: THREE.Vector3[] = [];
  for (let x = -900; x <= 900; x += 8) {
    const z = Math.sin(x * .018) * 17;
    points.push(new THREE.Vector3(x, terrainHeight(x, z) + .12, z));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, 500, 2.1, 7, false);
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: '#77b9c0', roughness: .28, metalness: .08, flatShading: true
  }));
}

function makeRailway(): THREE.Group {
  const group = new THREE.Group();
  const railMat = new THREE.MeshStandardMaterial({ color: '#555b59', metalness: .65, roughness: .42 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: '#604d3b', roughness: 1 });

  // Rails follow the sampled terrain profile instead of cutting through hills.
  for (const z of [-1.05, 1.05]) {
    const points: THREE.Vector3[] = [];
    for (let x = -600; x <= 600; x += 4) {
      points.push(new THREE.Vector3(x, terrainHeight(x, 0) + .24, z));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 600, .09, 6, false), railMat);
    rail.castShadow = true;
    group.add(rail);
  }

  const sleeperGeo = new THREE.BoxGeometry(1.05, .16, 3.2);
  const sleeperCount = Math.floor(1196 / 2.2) + 1;
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
  const transform = new THREE.Object3D();
  let index = 0;
  for (let x = -598; x <= 598; x += 2.2) {
    const height = terrainHeight(x, 0);
    const slope = Math.atan2(terrainHeight(x + 1, 0) - terrainHeight(x - 1, 0), 2);
    transform.position.set(x, height + .08, 0);
    transform.rotation.set(0, 0, slope);
    transform.updateMatrix();
    sleepers.setMatrixAt(index++, transform.matrix);
  }
  sleepers.count = index;
  sleepers.instanceMatrix.needsUpdate = true;
  group.add(sleepers);
  return group;
}

function makeLocomotive(): THREE.Group {
  const train = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: '#315b48', roughness: .72, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: '#293a35', roughness: .65 });
  const brass = new THREE.MeshStandardMaterial({ color: '#c4a66a', metalness: .5, roughness: .4 });
  const glass = new THREE.MeshStandardMaterial({ color: '#a8d1d0', metalness: .15, roughness: .2 });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    train.add(mesh);
  };
  add(new THREE.BoxGeometry(7, 2.2, 2.7), green, 0, 2.05, 0);
  add(new THREE.BoxGeometry(2.5, 2.3, 2.55), green, -1.6, 3.9, 0);
  add(new THREE.BoxGeometry(.08, 1.1, 1.7), glass, -.31, 4.1, 0);
  add(new THREE.CylinderGeometry(.22, .3, 1.1, 7), dark, 2.3, 3.7, 0);
  add(new THREE.BoxGeometry(.35, .45, 2.9), brass, 3.55, 1.55, 0);
  for (const x of [-2.2, 2.2]) for (const z of [-1.35, 1.35]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.72, .72, .22, 12), dark);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(x, .95, z);
    wheel.castShadow = true;
    train.add(wheel);
  }
  train.position.set(-5, terrainHeight(-5, 0) + .35, 0);
  return train;
}

export function createWorld(scene: THREE.Scene): {
  update: (cameraPosition: THREE.Vector3, deltaSeconds?: number) => void;
  setSettings: (settings: Partial<WorldSettings>) => void;
  setTrainSpeed: (speed: number) => void;
  getTrainSpeed: () => number;
  getTrainPosition: () => THREE.Vector3;
} {
  const chunks = new Map<string, Chunk>();
  let pending: Array<{ x: number; z: number; distance: number; key: string }> = [];
  let centerX = Number.NaN;
  let centerZ = Number.NaN;

  scene.add(makeRiver());
  scene.add(makeRailway());
  const train = makeLocomotive();
  scene.add(train);
  let trainPosition = -5;
  let targetTrainSpeed = 0;
  let currentTrainSpeed = 0;

  const update = (cameraPosition: THREE.Vector3, deltaSeconds = 1 / 60): void => {
    currentTrainSpeed = THREE.MathUtils.damp(currentTrainSpeed, targetTrainSpeed, 2.4, deltaSeconds);
    trainPosition += currentTrainSpeed * deltaSeconds;
    if (trainPosition > 600) trainPosition = -600;
    const trainSlope = Math.atan2(terrainHeight(trainPosition + 1, 0) - terrainHeight(trainPosition - 1, 0), 2);
    train.position.set(trainPosition, terrainHeight(trainPosition, 0) + .35, 0);
    train.rotation.set(0, 0, trainSlope);
    const nextX = Math.floor(cameraPosition.x / CHUNK_SIZE);
    const nextZ = Math.floor(cameraPosition.z / CHUNK_SIZE);
    if (nextX !== centerX || nextZ !== centerZ) {
      centerX = nextX;
      centerZ = nextZ;
      const wanted = new Set<string>();
      pending = [];
      for (let x = centerX - activeSettings.generateDistance; x <= centerX + activeSettings.generateDistance; x++) {
        for (let z = centerZ - activeSettings.generateDistance; z <= centerZ + activeSettings.generateDistance; z++) {
          const key = `${x},${z}`;
          wanted.add(key);
          const distance = Math.max(Math.abs(x - centerX), Math.abs(z - centerZ));
          const wantedLod = distance <= activeSettings.highLodDistance ? 32
            : distance <= activeSettings.mediumLodDistance ? 16 : 8;
          const existing = chunks.get(key);
          if (existing && existing.lod !== wantedLod) {
            scene.remove(existing.group);
            existing.terrain.dispose();
            existing.skirt.dispose();
            existing.group.traverse(object => { if (object instanceof THREE.InstancedMesh) object.dispose(); });
            chunks.delete(key);
          }
          if (!chunks.has(key)) pending.push({ x, z, distance, key });
        }
      }
      pending.sort((a, b) => a.distance - b.distance);
      for (const [key, chunk] of chunks) {
        if (!wanted.has(key)) {
          scene.remove(chunk.group);
          chunk.terrain.dispose();
          chunk.skirt.dispose();
          chunk.group.traverse(object => {
            if (object instanceof THREE.InstancedMesh) {
              object.dispose();
            }
          });
          chunks.delete(key);
        }
      }
    }

    // Spread chunk generation over frames to avoid a single large hitch.
    for (let i = 0; i < 2 && pending.length > 0; i++) {
      const item = pending.shift()!;
      if (chunks.has(item.key)) continue;
      const chunk = makeChunk(item.x, item.z, item.distance);
      chunk.group.visible = item.distance <= Math.min(activeSettings.viewDistance, activeSettings.lowLodDistance);
      chunks.set(item.key, chunk);
      scene.add(chunk.group);
    }
    for (const chunk of chunks.values()) {
      const [x, z] = chunk.key.split(',').map(Number);
      const distance = Math.max(Math.abs(x - centerX), Math.abs(z - centerZ));
      chunk.group.visible = distance <= Math.min(activeSettings.viewDistance, activeSettings.lowLodDistance);
    }
  };

  const setSettings = (settings: Partial<WorldSettings>): void => {
    activeSettings = { ...activeSettings, ...settings };
    activeSettings.generateDistance = THREE.MathUtils.clamp(Math.round(activeSettings.generateDistance), 1, 12);
    activeSettings.viewDistance = THREE.MathUtils.clamp(Math.round(activeSettings.viewDistance), 1, activeSettings.generateDistance);
    activeSettings.highLodDistance = THREE.MathUtils.clamp(Math.round(activeSettings.highLodDistance), 0, activeSettings.generateDistance);
    activeSettings.mediumLodDistance = THREE.MathUtils.clamp(Math.round(activeSettings.mediumLodDistance), activeSettings.highLodDistance, activeSettings.generateDistance);
    activeSettings.lowLodDistance = THREE.MathUtils.clamp(Math.round(activeSettings.lowLodDistance), activeSettings.mediumLodDistance, activeSettings.generateDistance);
    activeSettings.treeDensity = THREE.MathUtils.clamp(activeSettings.treeDensity, 0, 2);
    for (const chunk of chunks.values()) {
      scene.remove(chunk.group);
      chunk.terrain.dispose();
      chunk.skirt.dispose();
      chunk.group.traverse(object => { if (object instanceof THREE.InstancedMesh) object.dispose(); });
    }
    chunks.clear();
    pending = [];
    centerX = Number.NaN;
    centerZ = Number.NaN;
  };

  const setTrainSpeed = (speed: number): void => {
    targetTrainSpeed = THREE.MathUtils.clamp(speed, 0, 32);
  };

  return { update, setSettings, setTrainSpeed, getTrainSpeed: () => currentTrainSpeed, getTrainPosition: () => new THREE.Vector3(trainPosition, terrainHeight(trainPosition, 0) + 2.2, 0) };
}
