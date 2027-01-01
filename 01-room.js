// ============ RENDERER ============
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.outputEncoding = THREE.sRGBEncoding;
document.body.appendChild(renderer.domElement);

// ============ SCENE + CAMERA ============
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fb0d0);
scene.fog = new THREE.Fog(0x8fb0d0, 30, 70);

const camera = new THREE.PerspectiveCamera(
  55,
  window.innerWidth / window.innerHeight,
  0.05,
  200
);

// ============ LIGHTS ============
scene.add(new THREE.HemisphereLight(0xdfeaff, 0x8a7a66, 0.72));

const sun = new THREE.DirectionalLight(0xfff0d8, 1.45);
sun.position.set(6, 12, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -10;
sun.shadow.camera.right = 10;
sun.shadow.camera.top = 10;
sun.shadow.camera.bottom = -10;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 40;
sun.shadow.bias = -0.0006;
scene.add(sun);

const fill = new THREE.DirectionalLight(0xbfd4ff, 0.35);
fill.position.set(-6, 8, -5);
scene.add(fill);

// ============ ROOM ============
const ROOM = 16;
const HALF = ROOM / 2;
const WALL_H = 2.4;
const WALL_T = 0.22;
const INNER = HALF - WALL_T / 2;

const floorMat = new THREE.MeshStandardMaterial({ color: 0xb09a78, roughness: 0.92 });
const floor = new THREE.Mesh(new THREE.BoxGeometry(ROOM, 0.2, ROOM), floorMat);
floor.position.y = -0.1;
floor.receiveShadow = true;
scene.add(floor);

const wallMat = new THREE.MeshStandardMaterial({ color: 0xd8d0c2, roughness: 0.95 });
wallMat.shadowSide = THREE.DoubleSide;

function addWall(x, z, rotY) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, WALL_H), wallMat);
  m.position.set(x, WALL_H / 2, z);
  m.rotation.y = rotY;
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
}
addWall(0, -INNER, 0);
addWall(0,  INNER, Math.PI);
addWall(-INNER, 0,  Math.PI / 2);
addWall( INNER, 0, -Math.PI / 2);

const baseMat = new THREE.MeshStandardMaterial({ color: 0xc4baa8, roughness: 0.85 });
function addBase(x, z, rotY) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, 0.13), baseMat);
  m.position.set(x, 0.065, z);
  m.rotation.y = rotY;
  m.receiveShadow = true;
  scene.add(m);
}
addBase(0, -INNER + 0.004, 0);
addBase(0,  INNER - 0.004, Math.PI);
addBase(-INNER + 0.004, 0,  Math.PI / 2);
addBase( INNER - 0.004, 0, -Math.PI / 2);