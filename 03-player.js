// ============ PLAYER UNIFIED SCULPTED HAIR ============
const HAIRLINE_KEYS = [
  [-Math.PI, -0.66],
  [-2.35, -0.50],
  [-1.85, -0.14],
  [-1.57,  0.18],
  [-1.30,  0.02],
  [-1.14, -0.18],
  [-0.95,  0.22],
  [-0.62,  0.46],
  [-0.34,  0.60],
  [-0.10,  0.53],
  [ 0.18,  0.48],
  [ 0.58,  0.44],
  [ 0.95,  0.22],
  [ 1.14, -0.18],
  [ 1.30,  0.02],
  [ 1.57,  0.18],
  [ 1.85, -0.14],
  [ 2.35, -0.50],
  [ Math.PI, -0.66]
];

function createUnifiedHairGeo() {
  const azSegs = 128;
  const elSegs = 46;
  const latMax = Math.PI / 2 - 0.018;

  const positions = [];
  const colors = [];
  const indices = [];

  const RX = 0.1674 * 1.135;
  const RY = 0.1890 * 1.145;
  const RZ = 0.1728 * 1.150;

  for (let i = 0; i < azSegs; i++) {
    const a = -Math.PI + (i / azSegs) * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const absA = Math.abs(a);

    let latEdge = sampleKeys(HAIRLINE_KEYS, a);

    const frontMask = smoothstep(0.10, 0.65, cosA) * (1 - smoothstep(1.05, 1.35, absA));
    latEdge += 0.018 * Math.sin(a * 12.0 + 0.6) * frontMask;

    for (let j = 0; j <= elSegs; j++) {
      const v = j / elSegs;
      const lat = latEdge + (latMax - latEdge) * Math.pow(v, 0.92);
      const cosLat = Math.cos(lat);
      const sinLat = Math.sin(lat);

      const topVol   = 0.029 * smoothstep(0.35, 1.20, lat);
      const backVol  = 0.019 * Math.max(0, -cosA) * smoothstep(-0.15, 0.55, lat);
      const sideVol  = 0.013 * (sinA * sinA) * smoothstep(0.05, 0.65, lat);

      const partDip = 1 - 0.35 * Math.exp(-Math.pow((a + 0.34) / 0.22, 2));
      const sweepCrest = 1 + 0.30 * Math.exp(-Math.pow((a - 0.45) / 0.38, 2));
      const bangAmp = 0.026 * smoothstep(-0.10, 0.35, cosA) *
                      (1 - smoothstep(0.85, 1.22, absA)) *
                      partDip * sweepCrest;

      const bangBump = bangAmp * Math.sin(Math.min(1, v / 0.52) * Math.PI);

      const backW = smoothstep(0.25, -0.25, cosA);
      const phaseBack  = a * 6.5 + 0.35 * Math.sin(lat * 2.0);
      const phaseFront = (a - 0.55 * (lat - 0.4)) * 6.0 + 0.8;
      const phase = phaseBack * backW + phaseFront * (1 - backW);

      const lockRaw = 0.5 + 0.5 * Math.cos(phase);
      const lockWave = Math.pow(lockRaw, 0.68);
      const vEnv = smoothstep(0.06, 0.28, v) * (1 - 0.25 * smoothstep(0.86, 1.0, v));
      const lockDisp = (lockWave - 0.5) * 0.017 * vEnv;

      const organic = 0.003 * Math.sin(phase * 2.0 + lat * 3.0) * vEnv;
      const edgeTuck = -0.0145 * (1 - smoothstep(0.0, 0.14, v));

      const totalOff = topVol + backVol + sideVol + bangBump + lockDisp + organic + edgeTuck;

      const napeT = smoothstep(-0.12, -0.70, lat) * Math.max(0, -cosA);
      const taperX = 1 - 0.08 * napeT;
      const taperZ = 1 - 0.15 * napeT;

      const rx = (RX + totalOff) * taperX;
      const ry = (RY + totalOff);
      const rz = (RZ + totalOff) * taperZ;

      const x = rx * cosLat * sinA;
      const y = ry * sinLat + 0.010 * smoothstep(0.4, 1.2, lat);
      const z = rz * cosLat * cosA - 0.010 * Math.max(0, -cosA) * smoothstep(-0.4, 0.4, lat);

      positions.push(x, y, z);

      const shade = 0.64 + 0.36 * lockWave * (0.85 + 0.15 * smoothstep(0.1, 0.8, v));
      const c = Math.min(1, shade);
      colors.push(c, c, c);
    }
  }

  const row = elSegs + 1;
  for (let i = 0; i < azSegs; i++) {
    const iNext = (i + 1) % azSegs;
    for (let j = 0; j < elSegs; j++) {
      const a0 = i * row + j;
      const b0 = iNext * row + j;
      const a1 = a0 + 1;
      const b1 = b0 + 1;
      indices.push(a0, b0, a1);
      indices.push(b0, b1, a1);
    }
  }

  const apexIndex = azSegs * row;
  positions.push(0, RY + 0.039, -0.006);
  colors.push(0.95, 0.95, 0.95);

  for (let i = 0; i < azSegs; i++) {
    const iNext = (i + 1) % azSegs;
    const topA = i * row + elSegs;
    const topB = iNext * row + elSegs;
    indices.push(topA, topB, apexIndex);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ============ PLAYER CHARACTER ============
const player = new THREE.Group();
scene.add(player);

const HIP_Y = 0.92;
const hips = new THREE.Group();
hips.position.set(0, HIP_Y, 0);
player.add(hips);

const pelvisPts = [
  [0.0001, -0.115],
  [0.070, -0.108],
  [0.115, -0.065],
  [0.145, -0.015],
  [0.153, 0.045],
  [0.148, 0.095],
  [0.132, 0.135],
  [0.0001, 0.15]
];
const pelvis = addMesh(hips, makeProfileGeo(pelvisPts, 24), jeansMat);
pelvis.scale.z = 0.72;

function buildLeg(side) {
  const hip = new THREE.Group();
  hip.position.set(side * 0.085, 0, 0);
  hip.rotation.z = side * 0.03;
  hips.add(hip);

  addMesh(hip, makeLimbGeo(0.087, 0.072, 0.44), jeansMat);

  const knee = new THREE.Group();
  knee.position.y = -0.44;
  hip.add(knee);

  addMesh(knee, makeLimbGeo(0.070, 0.052, 0.40), jeansMat);

  const ankle = new THREE.Group();
  ankle.position.y = -0.40;
  knee.add(ankle);

  const shoe = addMesh(ankle, new THREE.SphereGeometry(0.075, 18, 14), shoeMat);
  shoe.scale.set(1.0, 0.78, 1.85);
  shoe.position.set(0, -0.018, 0.055);

  const sole = addMesh(ankle, new THREE.SphereGeometry(0.075, 18, 10), soleMat);
  sole.scale.set(1.02, 0.24, 1.9);
  sole.position.set(0, -0.061, 0.055);

  return { hip, knee, ankle };
}
const legL = buildLeg(-1);
const legR = buildLeg( 1);

const spine = new THREE.Group();
spine.position.set(0, 0.03, 0);
hips.add(spine);

const torsoPts = [
  [0.0001, 0.00],
  [0.115, 0.012],
  [0.142, 0.05],
  [0.148, 0.12],
  [0.154, 0.20],
  [0.166, 0.28],
  [0.174, 0.35],
  [0.170, 0.405],
  [0.148, 0.448],
  [0.095, 0.478],
  [0.0001, 0.49]
];

// One whole torso mesh on the spine. It bends above the waist in animate().
// The chest group carries the arms, neck and head, so they follow the turn.
const PLAYER_CHEST_Y = 0.20;
const chest = new THREE.Group();
chest.position.set(0, PLAYER_CHEST_Y, 0);
spine.add(chest);

const torso = addMesh(spine, makeProfileGeo(torsoPts, 28), shirtMat);
torso.scale.z = 0.70;

// Neck pivots at its base so it bends with the head look.
const neckGroup = new THREE.Group();
neckGroup.position.set(0, 0.450 - PLAYER_CHEST_Y, 0);
chest.add(neckGroup);
const neck = addMesh(
  neckGroup,
  new THREE.CylinderGeometry(0.050, 0.058, 0.09, 16),
  skinMat
);
neck.position.y = 0.045;

const headGroup = new THREE.Group();
headGroup.position.set(0, 0.695 - PLAYER_CHEST_Y, 0);
chest.add(headGroup);

const head = addMesh(headGroup, createSculptedHeadGeometry(0.22), skinMat);
head.receiveShadow = false;

for (const side of [-1, 1]) {
  const blush = new THREE.Mesh(new THREE.SphereGeometry(0.024, 14, 10), blushMat);
  blush.position.set(side * 0.088, -0.024, 0.144);
  blush.scale.set(1.15, 0.72, 0.22);
  blush.rotation.y = side * 0.48;
  headGroup.add(blush);
}

function buildEye(side) {
  const eyeGroup = new THREE.Group();
  eyeGroup.position.set(side * 0.060, 0.016, 0.146);
  eyeGroup.rotation.y = -side * 0.12;
  headGroup.add(eyeGroup);
  eyeGroup.scale.setScalar(1.25);

  const eyeball = new THREE.Group();
  eyeGroup.add(eyeball);

  const sclera = addMesh(eyeball, new THREE.SphereGeometry(0.029, 22, 16), scleraMat, false);
  sclera.scale.set(0.94, 1.06, 0.56);

  const irisRing = addMesh(eyeball, new THREE.SphereGeometry(0.0178, 18, 12), irisRingMat, false);
  irisRing.position.set(0, 0, 0.0140);
  irisRing.scale.set(1.0, 1.04, 0.28);

  const iris = addMesh(eyeball, new THREE.SphereGeometry(0.0154, 18, 12), irisMat, false);
  iris.position.set(0, 0, 0.0152);
  iris.scale.set(1.0, 1.04, 0.28);

  const pupil = addMesh(eyeball, new THREE.SphereGeometry(0.0088, 14, 10), pupilMat, false);
  pupil.position.set(0, 0, 0.0168);
  pupil.scale.set(1.0, 1.04, 0.26);

  const glint1 = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 6), glintMat);
  glint1.position.set(-0.0058, 0.0075, 0.0186);
  eyeball.add(glint1);

  const glint2 = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 6), glintMat);
  glint2.position.set(0.0062, -0.005, 0.0182);
  eyeball.add(glint2);

  const lashPts = [
    new THREE.Vector3(side * -0.029,  0.010, 0.011),
    new THREE.Vector3(side * -0.015,  0.025, 0.019),
    new THREE.Vector3( 0.000,         0.029, 0.022),
    new THREE.Vector3(side *  0.016,  0.025, 0.018),
    new THREE.Vector3(side *  0.030,  0.011, 0.009)
  ];
  const lash = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lashPts), 14, 0.0030, 6, false),
    browMat
  );
  eyeGroup.add(lash);

  return { eyeGroup, eyeball, lash, glint1, glint2, baseLashY: lash.position.y };
}

const eyeL = buildEye(-1);
const eyeR = buildEye( 1);

function buildEyebrow(side) {
  const pts = [
    new THREE.Vector3(side * 0.026, 0.068, 0.163),
    new THREE.Vector3(side * 0.050, 0.074, 0.164),
    new THREE.Vector3(side * 0.076, 0.070, 0.154),
    new THREE.Vector3(side * 0.096, 0.060, 0.138)
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 14, 0.0046, 6, false);
  const brow = new THREE.Mesh(geo, browMat);
  brow.scale.set(1.15, 0.82, 0.75);
  brow.castShadow = false;
  headGroup.add(brow);
}
buildEyebrow(-1);
buildEyebrow( 1);

const nose = addMesh(headGroup, new THREE.SphereGeometry(0.0155, 16, 12), skinMat, false);
nose.position.set(0, -0.014, 0.172);
nose.scale.set(0.95, 0.86, 1.00);

const noseUnder = addMesh(headGroup, new THREE.SphereGeometry(0.0105, 12, 8), noseShadeMat, false);
noseUnder.position.set(0, -0.023, 0.168);
noseUnder.scale.set(0.95, 0.42, 0.70);

const mouthGroup = new THREE.Group();
mouthGroup.position.set(0, -0.056, 0.165);
headGroup.add(mouthGroup);
mouthGroup.scale.setScalar(1.30);

const smilePts = [
  new THREE.Vector3(-0.026,  0.004, -0.004),
  new THREE.Vector3(-0.013, -0.004,  0.004),
  new THREE.Vector3( 0.000, -0.006,  0.006),
  new THREE.Vector3( 0.013, -0.004,  0.004),
  new THREE.Vector3( 0.026,  0.004, -0.004)
];
const smile = new THREE.Mesh(
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(smilePts), 16, 0.0028, 6, false),
  mouthMat
);
mouthGroup.add(smile);

const lowerLip = addMesh(mouthGroup, new THREE.SphereGeometry(0.011, 12, 8), lipMat, false);
lowerLip.position.set(0, -0.0085, 0.002);
lowerLip.scale.set(1.65, 0.50, 0.52);

const upperLip = addMesh(mouthGroup, new THREE.SphereGeometry(0.008, 10, 8), lipMat, false);
upperLip.position.set(0, 0.0005, 0.002);
upperLip.scale.set(1.35, 0.36, 0.45);

function buildEar(side) {
  const earGroup = new THREE.Group();
  earGroup.position.set(side * 0.163, -0.006, -0.008);
  earGroup.rotation.set(0.04, side * 0.26, -side * 0.06);
  headGroup.add(earGroup);

  const body = addMesh(earGroup, new THREE.SphereGeometry(0.030, 14, 12), skinMat, false);
  body.scale.set(0.38, 0.90, 0.58);

  const inner = addMesh(earGroup, new THREE.SphereGeometry(0.018, 10, 8), innerSkinMat, false);
  inner.scale.set(0.28, 0.66, 0.40);
  inner.position.set(side * 0.004, -0.001, 0.006);
}
buildEar(-1);
buildEar( 1);

const hairMesh = addMesh(headGroup, createUnifiedHairGeo(), hairMat);
hairMesh.receiveShadow = false;

function buildArm(side) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.195, 0.40 - PLAYER_CHEST_Y, 0);
  chest.add(shoulder);

  addMesh(shoulder, makeLimbGeo(0.068, 0.064, 0.06), shirtMat);
  addMesh(shoulder, makeLimbGeo(0.053, 0.047, 0.30), skinMat);

  const elbow = new THREE.Group();
  elbow.position.y = -0.30;
  shoulder.add(elbow);

  addMesh(elbow, makeLimbGeo(0.046, 0.036, 0.27), skinMat);

  const wrist = new THREE.Group();
  wrist.position.y = -0.27;
  elbow.add(wrist);

  const palm = addMesh(wrist, new THREE.SphereGeometry(0.062, 14, 12), skinMat);
  palm.scale.set(0.78, 1.12, 0.60);
  palm.position.y = -0.045;

  const thumb = addMesh(wrist, new THREE.SphereGeometry(0.026, 10, 8), skinMat);
  thumb.scale.set(0.8, 1.2, 0.9);
  thumb.position.set(side * -0.035, -0.025, 0.028);

  return { shoulder, elbow, wrist };
}
const armL = buildArm(-1);
const armR = buildArm( 1);