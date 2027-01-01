// ============ NPC FEMALE MATERIALS ============
const npcBlushMat     = new THREE.MeshBasicMaterial({ color: 0xe86a7a, transparent: true, opacity: 0.30, depthWrite: false });
const npcTopMat       = new THREE.MeshStandardMaterial({ color: 0xdd5872, roughness: 0.84 });
const npcCollarMat    = new THREE.MeshStandardMaterial({ color: 0xf4ede2, roughness: 0.85 });
const npcSkirtMat     = new THREE.MeshStandardMaterial({
  color: 0x2b4078,
  roughness: 0.86,
  vertexColors: true,
  side: THREE.DoubleSide
});
const npcWaistMat     = new THREE.MeshStandardMaterial({ color: 0x1e2f5c, roughness: 0.82 });
const npcTightsMat    = new THREE.MeshStandardMaterial({ color: 0x191b22, roughness: 0.90 });
const npcShoeMat      = new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.55 });
const npcSoleMat      = new THREE.MeshStandardMaterial({ color: 0xdd5872, roughness: 0.65 });
const npcBrowMat      = new THREE.MeshStandardMaterial({ color: 0x4a2b19, roughness: 0.72 });
const npcIrisMat      = new THREE.MeshStandardMaterial({ color: 0x3d7d68, roughness: 0.25 });
const npcIrisRingMat  = new THREE.MeshStandardMaterial({ color: 0x1a2e26, roughness: 0.30 });
const npcHairMat      = new THREE.MeshStandardMaterial({
  color: 0x7a4226,
  roughness: 0.58,
  metalness: 0.0,
  vertexColors: true,
  side: THREE.DoubleSide
});
const clipMat         = new THREE.MeshStandardMaterial({ color: 0xf5cf6e, roughness: 0.32, metalness: 0.25 });
const heartMat        = new THREE.MeshStandardMaterial({
  color: 0xff5678,
  emissive: 0x4a0e1c,
  roughness: 0.35,
  metalness: 0.1
});

// ============ NPC SKIRT GEOMETRY ============
function createSkirtGeo() {
  const azSegs = 84;
  const vSegs = 22;
  const positions = [];
  const colors = [];
  const indices = [];

  const yWaist = 0.142;
  const yHem   = -0.265;

  for (let i = 0; i < azSegs; i++) {
    const a = (i / azSegs) * Math.PI * 2;
    const pleat = Math.cos(a * 12.0);
    const pleatShade = 0.5 + 0.5 * pleat;
    const hemScallop = 0.006 * pleat;

    for (let j = 0; j <= vSegs; j++) {
      const v = j / vSegs;
      const y = (yHem + hemScallop) + (yWaist - (yHem + hemScallop)) * v;

      let r;
      if (v > 0.72) {
        const wt = (v - 0.72) / 0.28;
        const s = wt * wt * (3 - 2 * wt);
        r = 0.168 + (0.123 - 0.168) * s;
      } else {
        const dt = 1 - v / 0.72;
        r = 0.168 + 0.067 * Math.pow(dt, 0.86);
      }

      const pleatEnv = smoothstep(0.02, 0.65, 1 - v) * (0.35 + 0.65 * (1 - v));
      r += 0.0095 * pleat * pleatEnv;
      r -= 0.012 * smoothstep(0.92, 1.0, 1 - v);

      const x = r * Math.sin(a);
      const z = r * Math.cos(a) * 0.78;

      positions.push(x, y, z);

      const shade = 0.76 + 0.24 * pleatShade;
      colors.push(shade, shade, shade);
    }
  }

  const row = vSegs + 1;
  for (let i = 0; i < azSegs; i++) {
    const iNext = (i + 1) % azSegs;
    for (let j = 0; j < vSegs; j++) {
      const a0 = i * row + j;
      const b0 = iNext * row + j;
      const a1 = a0 + 1;
      const b1 = b0 + 1;
      indices.push(a0, b0, a1);
      indices.push(b0, b1, a1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ============ NPC FEMALE HAIR GEOMETRY (yCut = optional short hem clamp) ============
function createFemaleHairGeo(yCut) {
  const azSegs = 144;
  const vSegs = 52;
  const positions = [];
  const colors = [];
  const indices = [];

  const RX_head = 0.180;
  const RY_head = 0.196;
  const RZ_head = 0.184;

  for (let i = 0; i < azSegs; i++) {
    const a = -Math.PI + (i / azSegs) * Math.PI * 2;
    const absA = Math.abs(a);
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);

    let yBottom;
    if (absA < 0.76) {
      const partLift = 0.020 * Math.exp(-Math.pow((a + 0.34) / 0.17, 2));
      const sweepDip = -0.008 * Math.exp(-Math.pow((a - 0.30) / 0.34, 2));
      const scallop  =  0.0045 * Math.sin(a * 14.0 + 0.4) + 0.0020 * Math.sin(a * 23.0 - 0.7);
      yBottom = 0.100 + partLift + sweepDip + scallop;
    } else if (absA < 1.16) {
      const t = smoothstep(0.76, 1.16, absA);
      yBottom = 0.100 + (-0.180 - 0.100) * t;
    } else if (absA < 1.85) {
      const t = smoothstep(1.16, 1.85, absA);
      yBottom = -0.180 + (-0.305 - (-0.180)) * t;
    } else {
      const t = smoothstep(1.85, Math.PI, absA);
      const backHem = -0.325 + 0.008 * Math.cos(a * 8.0);
      yBottom = -0.305 + (backHem - (-0.305)) * t;
    }

    // Optional shorter hem for inner static layer
    if (yCut !== undefined) {
      yBottom = Math.max(yBottom, yCut);
    }

    const yTop = RY_head * 0.985;

    for (let j = 0; j <= vSegs; j++) {
      const v = j / vSegs;
      let y = yBottom + (yTop - yBottom) * v;

      const normY = Math.max(-0.98, Math.min(0.98, y / RY_head));
      const skullF = Math.sqrt(Math.max(0.02, 1 - normY * normY));

      let rx = RX_head * skullF;
      let rz = RZ_head * skullF;

      const below = Math.max(0, 0.035 - y);
      if (below > 0) {
        const tDown = Math.min(1, below / 0.365);
        const blend = smoothstep(0.0, 0.14, tDown);

        const sidePuff = 0.016 * (sinA * sinA);
        const hang = 0.026 * Math.pow(tDown, 0.9);
        const tipTuck = -0.012 * smoothstep(0.84, 1.0, tDown);

        const bobX = 0.190 + sidePuff + hang + tipTuck;
        const bobZ = 0.186 + hang * 0.88 + tipTuck * 0.88;

        rx = rx * (1 - blend) + bobX * blend;
        rz = rz * (1 - blend) + bobZ * blend;

        const sideBackShift = smoothstep(1.10, 1.55, absA) * (1 - smoothstep(2.3, Math.PI, absA));
        if (sideBackShift > 0) {
          rz *= 1 - 0.08 * sideBackShift * smoothstep(0.0, 0.8, tDown);
        }
      }

      const crownBoost = 0.036 * smoothstep(0.05, 0.16, y);
      const topFill    = 0.022 * smoothstep(0.08, 0.17, y);
      const partGroove = -0.012 * Math.exp(-Math.pow((a + 0.34) / 0.12, 2)) * smoothstep(0.07, 0.17, y);
      const backVol    = 0.026 * Math.max(0, -cosA) * smoothstep(-0.22, 0.12, y);
      const sideVol    = 0.022 * (sinA * sinA) * smoothstep(-0.14, 0.10, y);

      const partDip = 1 - 0.38 * Math.exp(-Math.pow((a + 0.34) / 0.18, 2));
      const sweepCrest = 1 + 0.28 * Math.exp(-Math.pow((a - 0.32) / 0.36, 2));
      const frontMask = smoothstep(0.05, 0.45, cosA) * (1 - smoothstep(0.68, 1.02, absA));
      const bangAmp = 0.024 * frontMask * partDip * sweepCrest;
      const bangHeight = Math.max(0.04, y - yBottom);
      const bangBump = bangAmp * Math.sin(Math.min(1, bangHeight / 0.078) * Math.PI);

      const bangClump = 0.0050 * Math.sin(a * 19.0 + 0.3) * frontMask * smoothstep(0.02, 0.10, bangHeight);

      const backW = smoothstep(0.30, -0.25, cosA);
      const phase = a * 12.0 + (1 - backW) * (y * 19.0) + 0.45 * Math.sin(y * 24.0);
      const lockRaw = 0.5 + 0.5 * Math.cos(phase);
      const lockWave = Math.pow(lockRaw, 0.66);

      const bottomEnv = smoothstep(0.0, 0.10, v) * (1 - 0.30 * smoothstep(0.88, 1.0, v));
      const lockAmp = 0.018 * (0.68 + 0.32 * below / 0.32);
      const lockDisp = (lockWave - 0.5) * lockAmp * bottomEnv;

      const bottomTuck = -0.009 * (1 - smoothstep(0.0, 0.08, v));
      const frontEdgeTuck = -0.006 * (1 - smoothstep(0.0, 0.06, v)) * smoothstep(-0.2, 0.5, cosA);

      const offset = crownBoost + topFill + partGroove + backVol + sideVol + bangBump + bangClump + lockDisp + bottomTuck + frontEdgeTuck;

      rx += offset;
      rz += offset;

      const x = rx * sinA;
      const zBackOffset = -0.008 * Math.max(0, -cosA) - 0.006 * smoothstep(1.0, 1.5, absA) * (1 - smoothstep(2.0, 2.6, absA));
      const z = rz * cosA + zBackOffset;
      const yFinal = y + 0.008 * smoothstep(0.3, 1.1, y / RY_head);

      positions.push(x, yFinal, z);

      const topHighlight = 1 + 0.12 * smoothstep(0.10, 0.19, y);
      const tipLift = 1 + 0.08 * smoothstep(0.65, 0.0, v);
      const grooveDark = 1 - 0.18 * Math.exp(-Math.pow((a + 0.34) / 0.10, 2)) * smoothstep(0.08, 0.18, y);
      const shade = Math.min(1, (0.58 + 0.42 * lockWave) * tipLift * topHighlight * grooveDark);
      colors.push(shade, shade * 0.97, shade * 0.93);
    }
  }

  const row = vSegs + 1;
  for (let i = 0; i < azSegs; i++) {
    const iNext = (i + 1) % azSegs;
    for (let j = 0; j < vSegs; j++) {
      const a0 = i * row + j;
      const b0 = iNext * row + j;
      const a1 = a0 + 1;
      const b1 = b0 + 1;
      indices.push(a0, b0, a1);
      indices.push(b0, b1, a1);
    }
  }

  const apexIndex = azSegs * row;
  positions.push(0, RY_head + 0.050, -0.008);
  colors.push(0.95, 0.93, 0.90);

  for (let i = 0; i < azSegs; i++) {
    const iNext = (i + 1) % azSegs;
    const topA = i * row + vSegs;
    const topB = iNext * row + vSegs;
    indices.push(topA, topB, apexIndex);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ============ NATURAL TEARDROP CHEST GEOMETRY ============
function createBoobGeo(side) {
  const R = 0.088;
  const geo = new THREE.SphereGeometry(R, 30, 24);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const nx = x / R;
    const ny = y / R;
    const nz = z / R;

    const topTaper = smoothstep(0.10, 0.95, ny);
    x *= 0.94 * (1 - 0.35 * topTaper);
    y *= 1.08;

    if (nz < 0) {
      z *= 1.35;
    } else {
      z *= 1.0;
    }

    if (nx * side < 0) {
      x *= 0.90;
    }

    const lower = smoothstep(0.10, -0.85, ny);
    z += 0.012 * lower;
    y -= 0.004 * lower;

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

// ============ SOFT ROUND BUTT CHEEK GEOMETRY ============
// One cheek: a wide, soft lobe that joins with the other cheek and the hips
// into one smooth seat shape. It is much wider and taller than it is deep.
function createButtGeo(side) {
  const R = 0.160;
  const geo = new THREE.SphereGeometry(R, 36, 28);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const nx = x / R;
    const ny = y / R;
    const nz = z / R;

    // A little fuller than before, but not too big.
    const topTaper = smoothstep(0.18, 1.0, ny);
    x *= 1.04 * (1 - 0.16 * topTaper);
    y *= 0.88;

    if (nz > 0) {
      // Front side sits deep inside the pelvis.
      z *= 0.40;
    } else {
      // Back side: a round, full curve that fades into the hips at the top.
      z *= 0.71 * (1 - 0.16 * topTaper);
    }

    // Inner side is pressed flat: the two cheeks touch along the center line
    // and make a narrow, flat crease like real cheeks.
    if (nx * side < 0) {
      if (side > 0) x = Math.max(x, -0.080);
      else x = Math.min(x, 0.080);
    }

    // The lower part is a little fuller and softer.
    const lower = smoothstep(0.10, -0.90, ny);
    if (nz < 0) z *= 1 + 0.08 * lower;
    x *= 1 + 0.05 * lower;
    y -= 0.006 * lower;

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

// ============ NPC RIG ============
const npc = new THREE.Group();
npc.position.set(-1.85, 0, -1.55);
npc.rotation.y = 0.86;
scene.add(npc);

// Chloe: adult body type.
const npcRig = new THREE.Group();
npcRig.scale.setScalar(FEMALE_BODY_TYPES.adult.scale);
npc.add(npcRig);
const NPC_LIMB = FEMALE_BODY_TYPES.adult.limb;
const NPC_TORSO = FEMALE_BODY_TYPES.adult.torso;
// Chloe: wider hips in X only, and thicker upper thighs.
const NPC_PELVIS_X = 1.20;
const NPC_HIP_X = 0.094;
const NPC_THIGH_TOP = 0.102;
const NPC_THIGH_BOT = 0.056;

const NPC_HIP_Y = 0.92;
const npcHips = new THREE.Group();
npcHips.position.set(0, NPC_HIP_Y, 0);
npcRig.add(npcHips);

const npcPelvisPts = [
  [0.0001, -0.105],
  [0.070, -0.100],
  [0.112, -0.058],
  [0.142, -0.010],
  [0.150, 0.045],
  [0.140, 0.095],
  [0.118, 0.135],
  [0.0001, 0.145]
];
const npcPelvis = addMesh(npcHips, makeProfileGeo(npcPelvisPts, 24), npcTightsMat);
npcPelvis.scale.x = NPC_PELVIS_X;
npcPelvis.scale.z = 0.74;

const npcSkirt = addMesh(npcHips, createSkirtGeo(), npcSkirtMat);
npcSkirt.receiveShadow = false;
npcSkirt.frustumCulled = false;
npcSkirt.visible = false;

const npcWaistBand = addMesh(
  npcHips,
  new THREE.CylinderGeometry(0.122, 0.124, 0.034, 28),
  npcWaistMat
);
npcWaistBand.position.set(0, 0.106, 0);
npcWaistBand.scale.x = NPC_PELVIS_X;
npcWaistBand.scale.z = 0.78;

// ---- Soft round butt cheeks (jiggle meshes) ----
const npcButtL = addMesh(npcHips, createButtGeo(-1), npcTightsMat);
const npcButtR = addMesh(npcHips, createButtGeo( 1), npcTightsMat);

const npcButtBaseL = new THREE.Vector3(-0.070, -0.006, -0.028);
const npcButtBaseR = new THREE.Vector3( 0.070, -0.006, -0.028);
npcButtL.position.copy(npcButtBaseL);
npcButtR.position.copy(npcButtBaseR);

function buildNpcLeg(side) {
  const hip = new THREE.Group();
  hip.position.set(side * NPC_HIP_X, 0, 0);
  hip.rotation.z = side * 0.02;
  npcHips.add(hip);

  addMesh(hip, makeLimbGeo(NPC_THIGH_TOP * NPC_LIMB, NPC_THIGH_BOT * NPC_LIMB, 0.43), npcTightsMat);

  const knee = new THREE.Group();
  knee.position.y = -0.43;
  hip.add(knee);

  addMesh(knee, makeLimbGeo(0.054 * NPC_LIMB, 0.040 * NPC_LIMB, 0.39), npcTightsMat);

  const ankle = new THREE.Group();
  ankle.position.y = -0.39;
  knee.add(ankle);

  const shoe = addMesh(ankle, new THREE.SphereGeometry(0.064, 18, 14), npcShoeMat);
  shoe.scale.set(0.92, 0.74, 1.78);
  shoe.position.set(0, -0.018, 0.048);

  const sole = addMesh(ankle, new THREE.SphereGeometry(0.064, 18, 10), npcSoleMat);
  sole.scale.set(0.95, 0.24, 1.84);
  sole.position.set(0, -0.056, 0.048);

  return { hip, knee, ankle };
}
const npcLegL = buildNpcLeg(-1);
const npcLegR = buildNpcLeg( 1);

const npcSpine = new THREE.Group();
npcSpine.position.set(0, 0.03, 0);
npcHips.add(npcSpine);

const npcTorsoPts = [
  [0.0001, 0.00],
  [0.104 * NPC_TORSO, 0.014],
  [0.114 * NPC_TORSO, 0.055],
  [0.104 * NPC_TORSO, 0.130],
  [0.112 * NPC_TORSO, 0.195],
  [0.128 * NPC_TORSO, 0.275],
  [0.136 * NPC_TORSO, 0.340],
  [0.130 * NPC_TORSO, 0.400],
  [0.104 * NPC_TORSO, 0.442],
  [0.070 * NPC_TORSO, 0.474],
  [0.0001, 0.488]
];
// One whole torso mesh on the spine. It bends above the waist in animate().
// The chest group carries the arms, neck and head, so they follow the turn.
const NPC_CHEST_Y = 0.195;
const npcChest = new THREE.Group();
npcChest.position.set(0, NPC_CHEST_Y, 0);
npcSpine.add(npcChest);

const npcTorso = addMesh(npcSpine, makeProfileGeo(npcTorsoPts, 28), npcTopMat);
npcTorso.scale.z = 0.76;

// ---- Natural Big Chest (jiggle meshes) ----
const npcBoobL = addMesh(npcChest, createBoobGeo(-1), npcTopMat);
const npcBoobR = addMesh(npcChest, createBoobGeo( 1), npcTopMat);

const npcBoobBaseL = new THREE.Vector3(-0.060, 0.352 - NPC_CHEST_Y, 0.078);
const npcBoobBaseR = new THREE.Vector3( 0.060, 0.352 - NPC_CHEST_Y, 0.078);

npcBoobL.position.copy(npcBoobBaseL);
npcBoobR.position.copy(npcBoobBaseR);
npcBoobL.rotation.set(-0.05,  0.14, -0.05);
npcBoobR.rotation.set(-0.05, -0.14,  0.05);

const npcCollar = addMesh(
  npcChest,
  new THREE.TorusGeometry(0.056, 0.011, 10, 24),
  npcCollarMat
);
npcCollar.rotation.x = Math.PI / 2;
npcCollar.position.set(0, 0.482 - NPC_CHEST_Y, 0.004);
npcCollar.scale.set(1.0, 0.85, 1.0);

// Neck pivots at its base so it bends with the head look.
const npcNeckGroup = new THREE.Group();
npcNeckGroup.position.set(0, 0.450 - NPC_CHEST_Y, 0);
npcChest.add(npcNeckGroup);
const npcNeck = addMesh(
  npcNeckGroup,
  new THREE.CylinderGeometry(0.041, 0.048, 0.09, 16),
  skinMat
);
npcNeck.position.y = 0.048;

const npcHeadGroup = new THREE.Group();
npcHeadGroup.position.set(0, 0.700 - NPC_CHEST_Y, 0);
npcHeadGroup.scale.setScalar(FEMALE_BODY_TYPES.adult.headScale);
npcChest.add(npcHeadGroup);

const npcHead = addMesh(npcHeadGroup, createSculptedHeadGeometry(0.08, 0.98, 1.00, 0.98), skinMat);
npcHead.receiveShadow = false;

for (const side of [-1, 1]) {
  const blush = new THREE.Mesh(new THREE.SphereGeometry(0.025, 14, 10), npcBlushMat);
  blush.position.set(side * 0.086, -0.022, 0.143);
  blush.scale.set(1.18, 0.75, 0.22);
  blush.rotation.y = side * 0.48;
  npcHeadGroup.add(blush);
}

// Chloe eyes: two flat pictures from images/chloe. The open picture has the
// eyes and brows. The closed picture is swapped in for the blink.
const chloeEyesOpenTex = new THREE.TextureLoader().load('images/chloe/eyes-open.png');
const chloeEyesClosedTex = new THREE.TextureLoader().load('images/chloe/eyes-closed.png');
for (const t of [chloeEyesOpenTex, chloeEyesClosedTex]) {
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
}
// Chloe's head is a bit bigger than the player's, so scale the decal to match.
const CHLOE_FACE = 0.27 / 0.22;
const CHLOE_HR = 0.18;
function makeChloeFaceGroup(tex, w, h, y, lift, order, gap) {
  return makePlayerFaceGroup(tex, w * CHLOE_FACE, h * CHLOE_FACE, y * CHLOE_FACE, lift, order, gap * CHLOE_FACE, CHLOE_HR);
}
const chloeFaceDecal = makeChloeFaceGroup(chloeEyesOpenTex, 0.113, 0.081, 0.034, 0.005, 4, 0.004);
npcHeadGroup.add(chloeFaceDecal);
const chloeFaceDecalClosed = makeChloeFaceGroup(chloeEyesClosedTex, 0.113, 0.081, 0.034, 0.005, 4, 0.004);
chloeFaceDecalClosed.visible = false;
npcHeadGroup.add(chloeFaceDecalClosed);

// Eyes: flat pictures laid on the face like stickers.
const npcEyeL = createFlatEye('half', '#3d7d68', '#1a2e26', -1);
const npcEyeR = createFlatEye('half', '#3d7d68', '#1a2e26',  1);
npcHeadGroup.add(npcEyeL.eyeGroup);
npcHeadGroup.add(npcEyeR.eyeGroup);
// The flat eyes are hidden because the picture eyes are used instead.
npcEyeL.eyeGroup.visible = false;
npcEyeR.eyeGroup.visible = false;

// Eyebrows: flat pictures laid on the face like stickers.
const npcBrowL = createFlatBrow('female', '#4a2b19', -1);
const npcBrowR = createFlatBrow('female', '#4a2b19',  1);
npcBrowL.visible = false;
npcBrowR.visible = false;
npcHeadGroup.add(npcBrowL);
npcHeadGroup.add(npcBrowR);

const npcNose = addMesh(npcHeadGroup, new THREE.SphereGeometry(0.0142, 16, 12), skinMat, false);
npcNose.position.set(0, -0.014, 0.172);
npcNose.scale.set(0.93, 0.84, 0.98);

const npcNoseUnder = addMesh(npcHeadGroup, new THREE.SphereGeometry(0.0095, 12, 8), noseShadeMat, false);
npcNoseUnder.position.set(0, -0.022, 0.168);
npcNoseUnder.scale.set(0.92, 0.40, 0.68);

const npcMouthGroup = new THREE.Group();
npcHeadGroup.add(npcMouthGroup);

const npcMouth = createFlatMouth('female', 0.088, 0.044, -0.056, false);
npcMouth.visible = false;
npcMouthGroup.add(npcMouth);

const npcMouthOpen = createFlatMouth('female', 0.088, 0.044, -0.056, true);
npcMouthOpen.visible = false;
npcMouthGroup.add(npcMouthOpen);

// Chloe mouth: flat pictures from images/chloe laid on the face like a sticker.
const chloeMouthTex = [
  new THREE.TextureLoader().load('images/chloe/mouth-1-neutral.png'),
  new THREE.TextureLoader().load('images/chloe/mouth-2-open.png'),
  new THREE.TextureLoader().load('images/chloe/mouth-3-open-wide.png'),
  new THREE.TextureLoader().load('images/chloe/mouth-4-wide.png'),
  new THREE.TextureLoader().load('images/chloe/mouth-5-o.png')
];
for (const t of chloeMouthTex) {
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
}
const CHLOE_MOUTH_W = 0.290 * CHLOE_FACE;
const CHLOE_MOUTH_H = CHLOE_MOUTH_W * 620 / 1336;
const CHLOE_MOUTH_Y = -0.0480 * CHLOE_FACE;
const chloeMouthMeshes = [];
for (let i = 0; i < chloeMouthTex.length; i++) {
  const m = createFaceImage(chloeMouthTex[i], CHLOE_MOUTH_W, CHLOE_MOUTH_H, 0, CHLOE_MOUTH_Y, 0.0058, 0, 1, CHLOE_HR);
  m.renderOrder = 5;
  m.visible = (i === 0);
  npcHeadGroup.add(m);
  chloeMouthMeshes.push(m);
}
let chloeTalkAnim = 0;
let chloeTalkClock = 0;
let chloeMouthShown = 0;
let chloeTalkPrev = 0;
function startChloeTalk() {
  chloeTalkAnim = 1.0;
  chloeTalkClock = 0;
}
window.startChloeTalk = startChloeTalk;
function updateChloeMouth(dt) {
  const anim = (typeof npcTalkAnim !== 'undefined') ? npcTalkAnim : chloeTalkAnim;
  if (anim > chloeTalkPrev + 0.001) chloeTalkClock = 0;
  chloeTalkPrev = anim;
  chloeTalkAnim = anim;
  let idx = 0;
  if (anim > 0) {
    chloeTalkClock += dt;
    const seq = [1, 2, 4, 3, 2];
    idx = seq[Math.floor(chloeTalkClock / 0.085) % seq.length];
  } else {
    chloeTalkClock = 0;
  }
  if (idx !== chloeMouthShown) {
    chloeMouthShown = idx;
    for (let i = 0; i < chloeMouthMeshes.length; i++) {
      chloeMouthMeshes[i].visible = (i === idx);
    }
  }
}
window.updateChloeMouth = updateChloeMouth;

const npcHairMesh = addMesh(npcHeadGroup, createFemaleHairGeo(), npcHairMat);
npcHairMesh.receiveShadow = false;
npcHairMesh.frustumCulled = false;

const npcHairInnerMesh = addMesh(npcHeadGroup, createFemaleHairGeo(), npcHairMat);
npcHairInnerMesh.receiveShadow = false;
npcHairInnerMesh.frustumCulled = false;

// Static inner hair base layer — SHORT (ends around ear/jaw level)
const npcHairBaseMesh = addMesh(npcHeadGroup, createFemaleHairGeo(-0.02), npcHairMat);
npcHairBaseMesh.scale.setScalar(0.945);
npcHairBaseMesh.receiveShadow = false;
npcHairBaseMesh.frustumCulled = false;

function addHairClip(x, y, z, rotZ, rotY) {
  const clip = addMesh(
    npcHeadGroup,
    new THREE.CapsuleGeometry(0.0055, 0.038, 6, 8),
    clipMat
  );
  clip.position.set(x, y, z);
  clip.rotation.set(0.12, rotY, rotZ);
  clip.scale.set(0.75, 1.0, 1.5);
}
addHairClip(-0.072, 0.132, 0.160, 0.68, 0.26);
addHairClip(-0.046, 0.140, 0.164, 0.62, 0.20);

function buildNpcArm(side) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.148, 0.392 - NPC_CHEST_Y, 0);
  shoulder.rotation.z = side * 0.08;
  npcChest.add(shoulder);

  addMesh(shoulder, makeLimbGeo(0.048 * NPC_LIMB, 0.044 * NPC_LIMB, 0.068), npcTopMat);
  addMesh(shoulder, makeLimbGeo(0.039 * NPC_LIMB, 0.034 * NPC_LIMB, 0.285), skinMat);

  const elbow = new THREE.Group();
  elbow.position.y = -0.285;
  shoulder.add(elbow);

  addMesh(elbow, makeLimbGeo(0.033 * NPC_LIMB, 0.026 * NPC_LIMB, 0.255), skinMat);

  const wrist = new THREE.Group();
  wrist.position.y = -0.255;
  elbow.add(wrist);

  const palm = addMesh(wrist, new THREE.SphereGeometry(0.048 * NPC_LIMB, 14, 12), skinMat);
  palm.scale.set(0.75, 1.10, 0.55);
  palm.position.y = -0.040;

  const thumb = addMesh(wrist, new THREE.SphereGeometry(0.020 * NPC_LIMB, 10, 8), skinMat);
  thumb.scale.set(0.76, 1.18, 0.86);
  thumb.position.set(side * -0.028, -0.020, 0.022);

  return { shoulder, elbow, wrist };
}
const npcArmL = buildNpcArm(-1);
const npcArmR = buildNpcArm( 1 );

// ============ CUTE 3D FLOATING HEARTS POOL ============
const hearts = [];
function createHeartMesh() {
  const g = new THREE.Group();
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), heartMat);
  s1.position.set(-0.040, 0.024, 0);
  s1.scale.set(1, 1, 0.55);

  const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), heartMat);
  s2.position.set(0.040, 0.024, 0);
  s2.scale.set(1, 1, 0.55);

  const c = new THREE.Mesh(new THREE.ConeGeometry(0.086, 0.105, 12), heartMat);
  c.position.set(0, -0.048, 0);
  c.rotation.x = Math.PI;
  c.scale.set(1, 1, 0.55);

  g.add(s1, s2, c);
  g.visible = false;
  scene.add(g);
  return g;
}
for (let i = 0; i < 8; i++) {
  hearts.push({ mesh: createHeartMesh(), life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, baseScale: 1 });
}