import * as THREE from 'three';

const CHUNK_SIZE = 64;
const SEGMENTS = 32;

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

function makeTerrain(scene: THREE.Scene, cx: number, cz: number): THREE.Group {
  const group = new THREE.Group();
  const geometry = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, SEGMENTS, SEGMENTS);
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
    if (slope > 1.15) color.set('#8d9a79');
    else if (y > 5) color.set('#a8b18a');
    else color.set('#91ad82');
    const variation = .92 + hash(Math.floor(x / 3), Math.floor(z / 3)) * .13;
    colors.push(color.r * variation, color.g * variation, color.b * variation);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  mesh.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE);
  mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}

function makeForest(scene: THREE.Scene): THREE.Group {
  const group = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(.13, .2, 1.8, 5);
  const crownGeo = new THREE.ConeGeometry(1.05, 2.8, 5);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#765b43', flatShading: true });
  const crownMats = ['#456b4e', '#527b57', '#64865c'].map(c => new THREE.MeshStandardMaterial({ color: c, flatShading: true }));
  const trunks: THREE.Matrix4[] = [], crowns: THREE.Matrix4[] = [], crownColors: number[] = [];
  const dummy = new THREE.Object3D();
  for (let x = -155; x <= 155; x += 5) {
    for (let z = -155; z <= 155; z += 5) {
      const jx = x + (hash(x, z) - .5) * 4;
      const jz = z + (hash(z + 71, x - 19) - .5) * 4;
      const riverDist = Math.abs(jz - Math.sin(jx * .018) * 17);
      const trackDist = Math.abs(jz);
      if (riverDist < 9 || trackDist < 5 || hash(x + 8, z - 4) < .24) continue;
      const y = terrainHeight(jx, jz);
      dummy.position.set(jx, y + .9, jz);
      dummy.rotation.set(0, hash(x, z + 9) * Math.PI * 2, 0);
      dummy.scale.setScalar(.75 + hash(x - 4, z + 3) * .55);
      dummy.updateMatrix();
      trunks.push(dummy.matrix.clone());
      dummy.position.y = y + 2.2 * dummy.scale.y;
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      crowns.push(dummy.matrix.clone());
      crownColors.push(Math.floor(hash(x * 2, z * 2) * 3));
    }
  }
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, trunks.length);
  trunks.forEach((m, i) => trunkMesh.setMatrixAt(i, m));
  const crownMesh = new THREE.InstancedMesh(crownGeo, crownMats, crowns.length);
  crowns.forEach((m, i) => { crownMesh.setMatrixAt(i, m); crownMesh.setColorAt(i, new THREE.Color(['#456b4e', '#527b57', '#64865c'][crownColors[i]])); });
  trunkMesh.castShadow = true;
  crownMesh.castShadow = true;
  group.add(trunkMesh, crownMesh);
  return group;
}

function makeRiver(): THREE.Mesh {
  const points: THREE.Vector3[] = [];
  for (let x = -190; x <= 190; x += 4) {
    const z = Math.sin(x * .018) * 17;
    points.push(new THREE.Vector3(x, terrainHeight(x, z) + .12, z));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, 220, 2.1, 7, false);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: '#77b9c0', roughness: .28, metalness: .08, flatShading: true }));
  mesh.receiveShadow = true;
  return mesh;
}

function makeRailway(): THREE.Group {
  const group = new THREE.Group();
  const railMat = new THREE.MeshStandardMaterial({ color: '#555b59', metalness: .65, roughness: .42 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: '#604d3b', roughness: 1 });
  const railGeo = new THREE.BoxGeometry(380, .18, .16);
  for (const z of [-1.05, 1.05]) {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(0, 0, z);
    rail.castShadow = true;
    group.add(rail);
  }
  const sleeperGeo = new THREE.BoxGeometry(1.05, .16, 3.2);
  for (let x = -188; x <= 188; x += 2.2) {
    const sleeper = new THREE.Mesh(sleeperGeo, sleeperMat);
    sleeper.position.set(x, -.12, 0);
    group.add(sleeper);
  }
  group.position.y = terrainHeight(0, 0) + .24;
  return group;
}

function makeLocomotive(): THREE.Group {
  const train = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: '#315b48', roughness: .72, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: '#293a35', roughness: .65 });
  const brass = new THREE.MeshStandardMaterial({ color: '#c4a66a', metalness: .5, roughness: .4 });
  const glass = new THREE.MeshStandardMaterial({ color: '#a8d1d0', metalness: .15, roughness: .2 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(7, 2.2, 2.7), green);
  body.position.y = 2.05; train.add(body);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.3, 2.55), green);
  cab.position.set(-1.6, 3.9, 0); train.add(cab);
  const window = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.1, 1.7), glass);
  window.position.set(-.31, 4.1, 0); train.add(window);
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(.22, .3, 1.1, 7), dark);
  chimney.position.set(2.3, 3.7, 0); train.add(chimney);
  const front = new THREE.Mesh(new THREE.BoxGeometry(.35, .45, 2.9), brass);
  front.position.set(3.55, 1.55, 0); train.add(front);
  for (const x of [-2.2, 2.2]) for (const z of [-1.35, 1.35]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.72, .72, .22, 12), dark);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(x, .95, z);
    train.add(wheel);
  }
  train.traverse(o => { if (o instanceof THREE.Mesh) o.castShadow = true; });
  train.position.set(-5, terrainHeight(-5, 0) + .35, 0);
  return train;
}

export function createWorld(scene: THREE.Scene): void {
  const ground = new THREE.Group();
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) ground.add(makeTerrain(scene, x, z));
  scene.add(ground);
  scene.add(makeRiver());
  scene.add(makeForest(scene));
  scene.add(makeRailway());
  scene.add(makeLocomotive());
  const meadow = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: '#b5c69a', roughness: 1 }));
  meadow.rotation.x = -Math.PI / 2;
  meadow.position.y = -4.5;
  meadow.receiveShadow = true;
  scene.add(meadow);
}