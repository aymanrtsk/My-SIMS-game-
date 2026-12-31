// ============ NPC FEMALE MATERIALS ============
const npc2BlushMat     = new THREE.MeshBasicMaterial({ color: 0xe86a7a, transparent: true, opacity: 0.30, depthWrite: false });
const npc2TopMat       = new THREE.MeshStandardMaterial({ color: 0xdd5872, roughness: 0.84 });
const npc2CollarMat    = new THREE.MeshStandardMaterial({ color: 0xf4ede2, roughness: 0.85 });
const npc2SkirtMat     = new THREE.MeshStandardMaterial({
  color: 0x2b4078,
  roughness: 0.86,
  vertexColors: true,
  side: THREE.DoubleSide
});
const npc2WaistMat     = new THREE.MeshStandardMaterial({ color: 0x1e2f5c, roughness: 0.82 });
const npc2TightsMat    = new THREE.MeshStandardMaterial({ color: 0x191b22, roughness: 0.90 });
const npc2ShoeMat      = new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.55 });
const npc2SoleMat      = new THREE.MeshStandardMaterial({ color: 0xdd5872, roughness: 0.65 });
const npc2BrowMat      = new THREE.MeshStandardMaterial({ color: 0x4a2b19, roughness: 0.72 });
const npc2IrisMat      = new THREE.MeshStandardMaterial({ color: 0x3d7d68, roughness: 0.25 });
const npc2IrisRingMat  = new THREE.MeshStandardMaterial({ color: 0x1a2e26, roughness: 0.30 });
const npc2HairMat      = new THREE.MeshStandardMaterial({
  color: 0xd4b06a,
  roughness: 0.58,
  metalness: 0.0,
  vertexColors: true,
  side: THREE.DoubleSide
});
const clip2Mat         = new THREE.MeshStandardMaterial({ color: 0xf5cf6e, roughness: 0.32, metalness: 0.25 });


// ============ NPC SKIRT GEOMETRY ============
function createSkirtGeo2(w = 1) {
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

      r *= w;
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
function createFemaleHairGeo2(yCut) {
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
      yBottom = 0.100 + (-0.260 - 0.100) * t;
    } else if (absA < 1.85) {
      const t = smoothstep(1.16, 1.85, absA);
      yBottom = -0.260 + (-0.420 - (-0.260)) * t;
    } else {
      const t = smoothstep(1.85, Math.PI, absA);
      const backHem = -0.460 + 0.008 * Math.cos(a * 8.0);
      yBottom = -0.420 + (backHem - (-0.420)) * t;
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
        const tDown = Math.min(1, below / 0.480);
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
      const lockAmp = 0.018 * (0.68 + 0.32 * below / 0.48);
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
function createBoobGeo2(side) {
  const R = 0.072;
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

// ============ NPC RIG ============
const npc2 = new THREE.Group();
npc2.position.set(2.2, 0, -1.2);
npc2.rotation.y = -0.9;
scene.add(npc2);

// Luna: teen body type. Slim, shorter legs, modest chest.
const NPC2_SCALE = FEMALE_BODY_TYPES.teen.scale;
const NPC2_UPLEG = 0.40;
const NPC2_LOLEG = 0.36;
const npc2Rig = new THREE.Group();
npc2Rig.scale.setScalar(NPC2_SCALE);
npc2.add(npc2Rig);
const NPC2_LIMB = FEMALE_BODY_TYPES.teen.limb;
const NPC2_TORSO = FEMALE_BODY_TYPES.teen.torso;
// Skirt width follows the torso thickness, so it sits on her waist.
const NPC2_SKIRT = NPC2_TORSO / 1.10;

const NPC2_HIP_Y = 0.85;
const npc2Hips = new THREE.Group();
npc2Hips.position.set(0, NPC2_HIP_Y, 0);
npc2Rig.add(npc2Hips);

const npc2PelvisPts = [
  [0.0001, -0.105],
  [0.070, -0.100],
  [0.112, -0.058],
  [0.142, -0.010],
  [0.150, 0.045],
  [0.140, 0.095],
  [0.118, 0.135],
  [0.0001, 0.145]
];
const npc2Pelvis = addMesh(npc2Hips, makeProfileGeo(npc2PelvisPts, 24), npc2TightsMat);
npc2Pelvis.scale.z = 0.74;

const npc2Skirt = addMesh(npc2Hips, createSkirtGeo2(NPC2_SKIRT), npc2SkirtMat);
npc2Skirt.receiveShadow = false;
npc2Skirt.frustumCulled = false;
npc2Skirt.visible = false;


const npc2WaistBand = addMesh(
  npc2Hips,
  new THREE.CylinderGeometry(0.122 * NPC2_SKIRT, 0.124 * NPC2_SKIRT, 0.034, 28),
  npc2WaistMat
);
npc2WaistBand.position.set(0, 0.106, 0);
npc2WaistBand.scale.z = 0.78;


function buildNpc2Leg(side) {
  const hip = new THREE.Group();
  hip.position.set(side * 0.076, 0, 0);
  hip.rotation.z = side * 0.02;
  npc2Hips.add(hip);

  addMesh(hip, makeLimbGeo(0.072 * NPC2_LIMB, 0.056 * NPC2_LIMB, NPC2_UPLEG), npc2TightsMat);

  const knee = new THREE.Group();
  knee.position.y = -NPC2_UPLEG;
  hip.add(knee);

  addMesh(knee, makeLimbGeo(0.054 * NPC2_LIMB, 0.040 * NPC2_LIMB, NPC2_LOLEG), npc2TightsMat);

  const ankle = new THREE.Group();
  ankle.position.y = -NPC2_LOLEG;
  knee.add(ankle);

  const shoe = addMesh(ankle, new THREE.SphereGeometry(0.064, 18, 14), npc2ShoeMat);
  shoe.scale.set(0.92, 0.74, 1.78);
  shoe.position.set(0, -0.018, 0.048);

  const sole = addMesh(ankle, new THREE.SphereGeometry(0.064, 18, 10), npc2SoleMat);
  sole.scale.set(0.95, 0.24, 1.84);
  sole.position.set(0, -0.056, 0.048);

  return { hip, knee, ankle };
}
const npc2LegL = buildNpc2Leg(-1);
const npc2LegR = buildNpc2Leg( 1);

const npc2Spine = new THREE.Group();
npc2Spine.position.set(0, 0.03, 0);
npc2Hips.add(npc2Spine);

const npc2TorsoPts = [
  [0.0001, 0.00],
  [0.104 * NPC2_TORSO, 0.014],
  [0.114 * NPC2_TORSO, 0.055],
  [0.104 * NPC2_TORSO, 0.130],
  [0.112 * NPC2_TORSO, 0.195],
  [0.128 * NPC2_TORSO, 0.275],
  [0.136 * NPC2_TORSO, 0.340],
  [0.130 * NPC2_TORSO, 0.400],
  [0.104 * NPC2_TORSO, 0.442],
  [0.070 * NPC2_TORSO, 0.474],
  [0.0001, 0.488]
];
// One whole torso mesh on the spine. It bends above the waist in animate().
// The chest group carries the arms, neck and head, so they follow the turn.
const NPC2_CHEST_Y = 0.195;
const npc2Chest = new THREE.Group();
npc2Chest.position.set(0, NPC2_CHEST_Y, 0);
npc2Spine.add(npc2Chest);

const npc2Torso = addMesh(npc2Spine, makeProfileGeo(npc2TorsoPts, 28), npc2TopMat);
npc2Torso.scale.z = 0.76;

// ---- Teen modest chest (jiggle meshes) ----
const npc2BoobL = addMesh(npc2Chest, createBoobGeo2(-1), npc2TopMat);
const npc2BoobR = addMesh(npc2Chest, createBoobGeo2( 1), npc2TopMat);
npc2BoobL.scale.setScalar(0.82);
npc2BoobR.scale.setScalar(0.82);

const npc2BoobBaseL = new THREE.Vector3(-0.068, 0.340 - NPC2_CHEST_Y, 0.105);
const npc2BoobBaseR = new THREE.Vector3( 0.068, 0.340 - NPC2_CHEST_Y, 0.105);

npc2BoobL.position.copy(npc2BoobBaseL);
npc2BoobR.position.copy(npc2BoobBaseR);
npc2BoobL.rotation.set(-0.05,  0.14, -0.05);
npc2BoobR.rotation.set(-0.05, -0.14,  0.05);

const npc2Collar = addMesh(
  npc2Chest,
  new THREE.TorusGeometry(0.056, 0.011, 10, 24),
  npc2CollarMat
);
npc2Collar.rotation.x = Math.PI / 2;
npc2Collar.position.set(0, 0.482 - NPC2_CHEST_Y, 0.004);
npc2Collar.scale.set(1.0, 0.85, 1.0);

// Neck pivots at its base so it bends with the head look.
const npc2NeckGroup = new THREE.Group();
npc2NeckGroup.position.set(0, 0.450 - NPC2_CHEST_Y, 0);
npc2Chest.add(npc2NeckGroup);
const npc2Neck = addMesh(
  npc2NeckGroup,
  new THREE.CylinderGeometry(0.041, 0.048, 0.09, 16),
  skinMat
);
npc2Neck.position.y = 0.048;

const npc2HeadGroup = new THREE.Group();
npc2HeadGroup.position.set(0, 0.700 - NPC2_CHEST_Y, 0);
npc2HeadGroup.scale.setScalar(FEMALE_BODY_TYPES.teen.headScale);
npc2Chest.add(npc2HeadGroup);

const npc2Head = addMesh(npc2HeadGroup, createSculptedHeadGeometry(0.27), skinMat);
npc2Head.receiveShadow = false;

// Luna eyes: two flat pictures from images/luna. The open picture has the
// eyes and brows. The closed picture is swapped in for the blink.
const lunaEyesOpenTex = new THREE.TextureLoader().load('images/luna/eyes-open.png');
const lunaEyesClosedTex = new THREE.TextureLoader().load('images/luna/eyes-closed.png');
for (const t of [lunaEyesOpenTex, lunaEyesClosedTex]) {
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
}
// Luna's head is bigger than the player's, so scale the decal to match.
const LUNA_FACE = 0.27 / 0.22;
function makeLunaFaceGroup(tex, w, h, y, lift, order, gap) {
  return makePlayerFaceGroup(tex, w * LUNA_FACE, h * LUNA_FACE, y * LUNA_FACE, lift, order, gap * LUNA_FACE, 0.27);
}
const lunaFaceDecal = makeLunaFaceGroup(lunaEyesOpenTex, 0.12613, 0.08950, 0.03886, 0.005, 4, 0.004);
npc2HeadGroup.add(lunaFaceDecal);
const lunaFaceDecalClosed = makeLunaFaceGroup(lunaEyesClosedTex, 0.12613, 0.08950, 0.03886, 0.005, 4, 0.004);
lunaFaceDecalClosed.visible = false;
npc2HeadGroup.add(lunaFaceDecalClosed);

// Luna mouth: flat pictures from images/luna laid on the face like a sticker.
const lunaMouthTex = [
  new THREE.TextureLoader().load('images/luna/mouth-1-neutral.png'),
  new THREE.TextureLoader().load('images/luna/mouth-2-open.png'),
  new THREE.TextureLoader().load('images/luna/mouth-3-open-wide.png'),
  new THREE.TextureLoader().load('images/luna/mouth-4-wide.png')
];
for (const t of lunaMouthTex) {
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
}
const LUNA_MOUTH_W = 0.200 * LUNA_FACE;
const LUNA_MOUTH_H = LUNA_MOUTH_W * 620 / 1336;
const LUNA_MOUTH_Y = -0.0580 * LUNA_FACE;
const lunaMouthMeshes = [];
for (let i = 0; i < lunaMouthTex.length; i++) {
  const m = createFaceImage(lunaMouthTex[i], LUNA_MOUTH_W, LUNA_MOUTH_H, 0, LUNA_MOUTH_Y, 0.0058, 0, 1, 0.27);
  m.renderOrder = 5;
  m.visible = (i === 0);
  npc2HeadGroup.add(m);
  lunaMouthMeshes.push(m);
}
let lunaTalkAnim = 0;
let lunaTalkClock = 0;
let lunaMouthShown = 0;
let lunaTalkPrev = 0;
function startLunaTalk() {
  lunaTalkAnim = 1.0;
  lunaTalkClock = 0;
}
window.startLunaTalk = startLunaTalk;
function updateLunaMouth(dt) {
  const anim = (typeof npc2TalkAnim !== 'undefined') ? npc2TalkAnim : lunaTalkAnim;
  if (anim > lunaTalkPrev + 0.001) lunaTalkClock = 0;
  lunaTalkPrev = anim;
  lunaTalkAnim = anim;
  let idx = 0;
  if (anim > 0) {
    lunaTalkClock += dt;
    const seq = [1, 2, 3, 2];
    idx = seq[Math.floor(lunaTalkClock / 0.085) % seq.length];
  } else {
    lunaTalkClock = 0;
  }
  if (idx !== lunaMouthShown) {
    lunaMouthShown = idx;
    for (let i = 0; i < lunaMouthMeshes.length; i++) {
      lunaMouthMeshes[i].visible = (i === idx);
    }
  }
}
window.updateLunaMouth = updateLunaMouth;

for (const side of [-1, 1]) {
  const blush = new THREE.Mesh(new THREE.SphereGeometry(0.025, 14, 10), npc2BlushMat);
  blush.position.set(side * 0.086, -0.022, 0.143);
  blush.scale.set(1.18, 0.75, 0.22);
  blush.rotation.y = side * 0.48;
  npc2HeadGroup.add(blush);
}

// Eyes: flat pictures laid on the face like stickers.
const npc2EyeL = createFlatEye('half', '#3d7d68', '#1a2e26', -1);
const npc2EyeR = createFlatEye('half', '#3d7d68', '#1a2e26',  1);
npc2HeadGroup.add(npc2EyeL.eyeGroup);
npc2HeadGroup.add(npc2EyeR.eyeGroup);
// The flat eyes are hidden because the picture eyes are used instead.
npc2EyeL.eyeGroup.visible = false;
npc2EyeR.eyeGroup.visible = false;

// Eyebrows: flat pictures laid on the face like stickers.
const npc2BrowL = createFlatBrow('female', '#4a2b19', -1);
const npc2BrowR = createFlatBrow('female', '#4a2b19',  1);
npc2BrowL.visible = false;
npc2BrowR.visible = false;
npc2HeadGroup.add(npc2BrowL);
npc2HeadGroup.add(npc2BrowR);

const npc2Nose = addMesh(npc2HeadGroup, new THREE.SphereGeometry(0.0142, 16, 12), skinMat, false);
npc2Nose.position.set(0, -0.014, 0.172);
npc2Nose.scale.set(0.93, 0.84, 0.98);

const npc2NoseUnder = addMesh(npc2HeadGroup, new THREE.SphereGeometry(0.0095, 12, 8), noseShadeMat, false);
npc2NoseUnder.position.set(0, -0.022, 0.168);
npc2NoseUnder.scale.set(0.92, 0.40, 0.68);

const npc2MouthGroup = new THREE.Group();
npc2HeadGroup.add(npc2MouthGroup);

const npc2Mouth = createFlatMouth('female', 0.088, 0.044, -0.056, false);
npc2MouthGroup.add(npc2Mouth);

const npc2MouthOpen = createFlatMouth('female', 0.088, 0.044, -0.056, true);
npc2MouthOpen.visible = false;
npc2MouthGroup.add(npc2MouthOpen);
// The flat mouth is hidden because the picture mouths are used instead.
npc2Mouth.visible = false;
npc2MouthOpen.visible = false;
npc2MouthGroup.visible = false;

const npc2HairMesh = addMesh(npc2HeadGroup, createFemaleHairGeo2(), npc2HairMat);
npc2HairMesh.receiveShadow = false;
npc2HairMesh.frustumCulled = false;

const npc2HairInnerMesh = addMesh(npc2HeadGroup, createFemaleHairGeo2(), npc2HairMat);
npc2HairInnerMesh.receiveShadow = false;
npc2HairInnerMesh.frustumCulled = false;

// Static inner hair base layer — SHORT (ends around ear/jaw level)
const npc2HairBaseMesh = addMesh(npc2HeadGroup, createFemaleHairGeo2(-0.02), npc2HairMat);
npc2HairBaseMesh.scale.setScalar(0.945);
npc2HairBaseMesh.receiveShadow = false;
npc2HairBaseMesh.frustumCulled = false;

function addHairClip2(x, y, z, rotZ, rotY) {
  const clip = addMesh(
    npc2HeadGroup,
    new THREE.CapsuleGeometry(0.0055, 0.038, 6, 8),
    clip2Mat
  );
  clip.position.set(x, y, z);
  clip.rotation.set(0.12, rotY, rotZ);
  clip.scale.set(0.75, 1.0, 1.5);
}
addHairClip2(-0.072, 0.132, 0.160, 0.68, 0.26);
addHairClip2(-0.046, 0.140, 0.164, 0.62, 0.20);

function buildNpc2Arm(side) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.148, 0.392 - NPC2_CHEST_Y, 0);
  shoulder.rotation.z = side * 0.08;
  npc2Chest.add(shoulder);

  addMesh(shoulder, makeLimbGeo(0.048 * NPC2_LIMB, 0.044 * NPC2_LIMB, 0.068), npc2TopMat);
  addMesh(shoulder, makeLimbGeo(0.039 * NPC2_LIMB, 0.034 * NPC2_LIMB, 0.285), skinMat);

  const elbow = new THREE.Group();
  elbow.position.y = -0.285;
  shoulder.add(elbow);

  addMesh(elbow, makeLimbGeo(0.033 * NPC2_LIMB, 0.026 * NPC2_LIMB, 0.255), skinMat);

  const wrist = new THREE.Group();
  wrist.position.y = -0.255;
  elbow.add(wrist);

  const palm = addMesh(wrist, new THREE.SphereGeometry(0.048 * NPC2_LIMB, 14, 12), skinMat);
  palm.scale.set(0.75, 1.10, 0.55);
  palm.position.y = -0.040;

  const thumb = addMesh(wrist, new THREE.SphereGeometry(0.020 * NPC2_LIMB, 10, 8), skinMat);
  thumb.scale.set(0.76, 1.18, 0.86);
  thumb.position.set(side * -0.028, -0.020, 0.022);

  return { shoulder, elbow, wrist };
}
const npc2ArmL = buildNpc2Arm(-1);
const npc2ArmR = buildNpc2Arm( 1 );

