// ============ NPC FEMALE MATERIALS ============
const npc3BlushMat     = new THREE.MeshBasicMaterial({ color: 0xe86a7a, transparent: true, opacity: 0.30, depthWrite: false });
const npc3TopMat       = new THREE.MeshStandardMaterial({ color: 0x44b08a, roughness: 0.84 });
const npc3CollarMat    = new THREE.MeshStandardMaterial({ color: 0xf4ede2, roughness: 0.85 });
const npc3SkirtMat     = new THREE.MeshStandardMaterial({
  color: 0x4a3b7a,
  roughness: 0.86,
  vertexColors: true,
  side: THREE.DoubleSide
});
const npc3WaistMat     = new THREE.MeshStandardMaterial({ color: 0x352a5c, roughness: 0.82 });
const npc3TightsMat    = new THREE.MeshStandardMaterial({ color: 0x23202c, roughness: 0.90 });
const npc3ShoeMat      = new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.55 });
const npc3SoleMat      = new THREE.MeshStandardMaterial({ color: 0x44b08a, roughness: 0.65 });
const npc3BrowMat      = new THREE.MeshStandardMaterial({ color: 0x241c20, roughness: 0.72 });
const npc3IrisMat      = new THREE.MeshStandardMaterial({ color: 0x3d78c8, roughness: 0.25 });
const npc3IrisRingMat  = new THREE.MeshStandardMaterial({ color: 0x16273f, roughness: 0.30 });
const npc3HairMat      = new THREE.MeshStandardMaterial({
  color: 0x1a1a1a,
  roughness: 0.58,
  metalness: 0.0,
  vertexColors: true,
  side: THREE.DoubleSide
});
const clip3Mat         = new THREE.MeshStandardMaterial({ color: 0xe8c15a, roughness: 0.32, metalness: 0.25 });


// ============ NPC SKIRT GEOMETRY ============
function createSkirtGeo3(w = 1) {
  const azSegs = 84;
  const vSegs = 22;
  const positions = [];
  const colors = [];
  const indices = [];

  const yWaist = 0.142;
  const yHem   = -0.70;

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
        r = 0.140 + (0.120 - 0.140) * s;
      } else {
        const dt = 1 - v / 0.72;
        r = 0.140 + 0.030 * Math.pow(dt, 0.86);
      }

      const pleatEnv = smoothstep(0.02, 0.65, 1 - v) * (0.35 + 0.65 * (1 - v));
      r += 0.0095 * pleat * pleatEnv;
      r -= 0.010 * smoothstep(0.92, 1.0, 1 - v);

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

// ============ NPC FEMALE HAIR GEOMETRY (short bob) ============
function createBobHairGeo3(yCut) {
  const azSegs = 120;
  const vSegs = 40;
  const positions = [];
  const colors = [];
  const indices = [];

  const RX_head = 0.186;
  const RY_head = 0.202;
  const RZ_head = 0.190;

  for (let i = 0; i < azSegs; i++) {
    const a = -Math.PI + (i / azSegs) * Math.PI * 2;
    const absA = Math.abs(a);
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);

    let yBottom;
    if (absA < 0.62) {
      const partLift = 0.018 * Math.exp(-Math.pow((a + 0.30) / 0.16, 2));
      const sweepDip = -0.006 * Math.exp(-Math.pow((a - 0.28) / 0.32, 2));
      const scallop  =  0.0060 * Math.sin(a * 14.0 + 0.4) + 0.0030 * Math.sin(a * 23.0 - 0.7);
      yBottom = 0.070 + partLift + sweepDip + scallop;
    } else if (absA < 1.05) {
      const t = smoothstep(0.62, 1.05, absA);
      yBottom = 0.070 + (-0.160 - 0.070) * t;
    } else if (absA < 1.95) {
      const t = smoothstep(1.05, 1.95, absA);
      yBottom = -0.160 + (-0.195 - (-0.160)) * t;
    } else {
      const t = smoothstep(1.95, Math.PI, absA);
      const backHem = -0.195 + 0.006 * Math.cos(a * 8.0);
      yBottom = -0.195 + (backHem - (-0.195)) * t;
    }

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

      const below = Math.max(0, 0.030 - y);
      if (below > 0) {
        const tDown = Math.min(1, below / 0.32);
        const blend = smoothstep(0.0, 0.14, tDown);

        const sidePuff = 0.022 * (sinA * sinA);
        const hang = 0.030 * Math.pow(tDown, 0.9);
        const tipTuck = -0.010 * smoothstep(0.84, 1.0, tDown);

        const bobX = 0.192 + sidePuff + hang + tipTuck;
        const bobZ = 0.188 + hang * 0.85 + tipTuck * 0.85;

        rx = rx * (1 - blend) + bobX * blend;
        rz = rz * (1 - blend) + bobZ * blend;

        const sideBackShift = smoothstep(1.10, 1.55, absA) * (1 - smoothstep(2.3, Math.PI, absA));
        if (sideBackShift > 0) {
          rz *= 1 - 0.07 * sideBackShift * smoothstep(0.0, 0.8, tDown);
        }
      }

      const crownBoost = 0.060 * smoothstep(0.05, 0.16, y);
      const topFill    = 0.020 * smoothstep(0.08, 0.17, y);
      const partGroove = -0.034 * Math.exp(-Math.pow((a + 0.30) / 0.08, 2)) * smoothstep(0.05, 0.20, y);
      const backVol    = 0.022 * Math.max(0, -cosA) * smoothstep(-0.20, 0.12, y);
      const sideVol    = 0.020 * (sinA * sinA) * smoothstep(-0.14, 0.10, y);

      const partDip = 1 - 0.38 * Math.exp(-Math.pow((a + 0.30) / 0.18, 2));
      const sweepCrest = 1 + 0.26 * Math.exp(-Math.pow((a - 0.30) / 0.34, 2));
      const frontMask = smoothstep(0.05, 0.45, cosA) * (1 - smoothstep(0.68, 1.02, absA));
      const bangAmp = 0.050 * frontMask * partDip * sweepCrest;
      const bangHeight = Math.max(0.04, y - yBottom);
      const bangBump = bangAmp * Math.sin(Math.min(1, bangHeight / 0.078) * Math.PI);

      const bangClump = 0.0045 * Math.sin(a * 19.0 + 0.3) * frontMask * smoothstep(0.02, 0.10, bangHeight);

      const backW = smoothstep(0.30, -0.25, cosA);
      const phase = a * 12.0 + (1 - backW) * (y * 19.0) + 0.45 * Math.sin(y * 24.0);
      const lockRaw = 0.5 + 0.5 * Math.cos(phase);
      const lockWave = Math.pow(lockRaw, 0.66);

      const bottomEnv = smoothstep(0.0, 0.10, v) * (1 - 0.30 * smoothstep(0.88, 1.0, v));
      const lockAmp = 0.040 * (0.68 + 0.32 * below / 0.32);
      const lockDisp = (lockWave - 0.5) * lockAmp * bottomEnv;

      const bottomTuck = -0.008 * (1 - smoothstep(0.0, 0.08, v));
      const frontEdgeTuck = -0.005 * (1 - smoothstep(0.0, 0.06, v)) * smoothstep(-0.2, 0.5, cosA);

      const offset = crownBoost + topFill + partGroove + backVol + sideVol + bangBump + bangClump + lockDisp + bottomTuck + frontEdgeTuck;

      rx += offset;
      rz += offset;

      const x = rx * sinA;
      const zBackOffset = -0.007 * Math.max(0, -cosA) - 0.005 * smoothstep(1.0, 1.5, absA) * (1 - smoothstep(2.0, 2.6, absA));
      const z = rz * cosA + zBackOffset;
      const yFinal = y + 0.007 * smoothstep(0.3, 1.1, y / RY_head);

      positions.push(x, yFinal, z);

      const topHighlight = 1 + 0.11 * smoothstep(0.10, 0.19, y);
      const tipLift = 1 + 0.07 * smoothstep(0.65, 0.0, v);
      const grooveDark = 1 - 0.16 * Math.exp(-Math.pow((a + 0.30) / 0.10, 2)) * smoothstep(0.08, 0.18, y);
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
  positions.push(0, RY_head * 0.985, -0.008);
  colors.push(0.90, 0.88, 0.85);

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


// ============ NPC RIG ============
const npc3 = new THREE.Group();
npc3.position.set(-2.2, 0, -1.2);
npc3.rotation.y = 0.9;
scene.add(npc3);

// Mia: child body type. About half the player's height, big head, short legs.
const NPC3_SCALE = FEMALE_BODY_TYPES.child.scale;
const NPC3_HEAD_SCALE = FEMALE_BODY_TYPES.child.headScale;
const npc3Rig = new THREE.Group();
npc3Rig.scale.setScalar(NPC3_SCALE);
npc3.add(npc3Rig);
const NPC3_LIMB = FEMALE_BODY_TYPES.child.limb;
const NPC3_TORSO = FEMALE_BODY_TYPES.child.torso;

const NPC3_HIP_Y = 0.841;
const NPC3_UPLEG = 0.39;
const NPC3_LOLEG = 0.35;
const npc3Hips = new THREE.Group();
npc3Hips.position.set(0, NPC3_HIP_Y, 0);
npc3Rig.add(npc3Hips);

const npc3PelvisPts = [
  [0.0001, -0.105],
  [0.086, -0.100],
  [0.137, -0.058],
  [0.174, -0.010],
  [0.186, 0.045],
  [0.172, 0.095],
  [0.145, 0.135],
  [0.0001, 0.145]
];
const npc3Pelvis = addMesh(npc3Hips, makeProfileGeo(npc3PelvisPts, 24), npc3TightsMat);
npc3Pelvis.scale.z = 0.74;

function buildNpc3Leg(side) {
  const hip = new THREE.Group();
  hip.position.set(side * 0.086, 0, 0);
  hip.rotation.z = side * 0.02;
  npc3Hips.add(hip);

  addMesh(hip, makeLimbGeo(0.072 * NPC3_LIMB, 0.056 * NPC3_LIMB, NPC3_UPLEG), npc3TightsMat);

  const knee = new THREE.Group();
  knee.position.y = -NPC3_UPLEG;
  hip.add(knee);

  addMesh(knee, makeLimbGeo(0.054 * NPC3_LIMB, 0.040 * NPC3_LIMB, NPC3_LOLEG), npc3TightsMat);

  const ankle = new THREE.Group();
  ankle.position.y = -NPC3_LOLEG;
  knee.add(ankle);

  const shoe = addMesh(ankle, new THREE.SphereGeometry(0.064, 18, 14), npc3ShoeMat);
  shoe.scale.set(0.92, 0.74, 1.78);
  shoe.position.set(0, -0.018, 0.048);

  const sole = addMesh(ankle, new THREE.SphereGeometry(0.064, 18, 10), npc3SoleMat);
  sole.scale.set(0.95, 0.24, 1.84);
  sole.position.set(0, -0.056, 0.048);

  return { hip, knee, ankle };
}
const npc3LegL = buildNpc3Leg(-1);
const npc3LegR = buildNpc3Leg( 1);

const npc3Spine = new THREE.Group();
npc3Spine.position.set(0, 0.03, 0);
npc3Hips.add(npc3Spine);

const npc3TorsoPts = [
  [0.0001, 0.00],
  [0.104 * NPC3_TORSO, 0.014],
  [0.114 * NPC3_TORSO, 0.055],
  [0.104 * NPC3_TORSO, 0.130],
  [0.112 * NPC3_TORSO, 0.195],
  [0.120 * NPC3_TORSO, 0.275],
  [0.114 * NPC3_TORSO, 0.340],
  [0.102 * NPC3_TORSO, 0.400],
  [0.074 * NPC3_TORSO, 0.442],
  [0.054 * NPC3_TORSO, 0.474],
  [0.0001, 0.488]
];
// One whole torso mesh on the spine. It bends above the waist in animate().
// The chest group carries the arms, neck and head, so they follow the turn.
const NPC3_CHEST_Y = 0.195;
const npc3Chest = new THREE.Group();
npc3Chest.position.set(0, NPC3_CHEST_Y, 0);
npc3Spine.add(npc3Chest);

const npc3Torso = addMesh(npc3Spine, makeProfileGeo(npc3TorsoPts, 28), npc3TopMat);
npc3Torso.scale.z = 0.76;

// Skirt width for her body.
const NPC3_SKIRT = 1.0;
const npc3Skirt = addMesh(npc3Hips, createSkirtGeo3(NPC3_SKIRT), npc3SkirtMat);
npc3Skirt.receiveShadow = false;
npc3Skirt.frustumCulled = false;
npc3Skirt.visible = false;

const npc3WaistBand = addMesh(
  npc3Hips,
  new THREE.CylinderGeometry(0.122 * NPC3_SKIRT, 0.124 * NPC3_SKIRT, 0.034, 28),
  npc3WaistMat
);
npc3WaistBand.position.set(0, 0.106, 0);
npc3WaistBand.scale.z = 0.78;
npc3WaistBand.visible = false;

const npc3Collar = addMesh(
  npc3Chest,
  new THREE.TorusGeometry(0.056, 0.011, 10, 24),
  npc3CollarMat
);
npc3Collar.rotation.x = Math.PI / 2;
npc3Collar.position.set(0, 0.497 - NPC3_CHEST_Y, 0.004);
npc3Collar.scale.set(1.0, 0.85, 1.0);

// Neck pivots at its base so it bends with the head look.
const npc3NeckGroup = new THREE.Group();
npc3NeckGroup.position.set(0, 0.450 - NPC3_CHEST_Y, 0);
npc3Chest.add(npc3NeckGroup);
const npc3Neck = addMesh(
  npc3NeckGroup,
  new THREE.CylinderGeometry(0.041, 0.048, 0.12, 16),
  skinMat
);
npc3Neck.position.y = 0.063;

const npc3HeadGroup = new THREE.Group();
npc3HeadGroup.position.set(0, 0.730 - NPC3_CHEST_Y, 0);
npc3HeadGroup.scale.setScalar(NPC3_HEAD_SCALE);
npc3Chest.add(npc3HeadGroup);

const npc3Head = addMesh(npc3HeadGroup, createSculptedHeadGeometry(0.08, 0.98, 1.00, 0.98), skinMat);
npc3Head.receiveShadow = false;

for (const side of [-1, 1]) {
  const blush = new THREE.Mesh(new THREE.SphereGeometry(0.025, 14, 10), npc3BlushMat);
  blush.position.set(side * 0.086, -0.022, 0.143);
  blush.scale.set(1.18, 0.75, 0.22);
  blush.rotation.y = side * 0.48;
  npc3HeadGroup.add(blush);
}

// Loads a face picture and makes its colors stronger. Room light makes
// the pictures look pale, so the picture is redrawn with more color.
function loadMiaVividTex(url, saturate) {
  const t = new THREE.Texture();
  new THREE.ImageLoader().load(url, (img) => {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d');
    if (ctx) {
      if (typeof ctx.filter === 'string') ctx.filter = 'saturate(' + saturate + ') contrast(1.05)';
      ctx.drawImage(img, 0, 0);
      t.image = c;
      t.needsUpdate = true;
    }
  });
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const MIA_VIVID = 1.55;

// Mia eyes: two flat pictures from images/mia. The open picture has the
// eyes and brows. The closed picture is swapped in for the blink.
const miaEyesOpenTex = loadMiaVividTex('images/mia/eyes-open.png?v=243', MIA_VIVID);
const miaEyesClosedTex = loadMiaVividTex('images/mia/eyes-closed.png?v=243', MIA_VIVID);
// Face curvature radius must match the head sphere radius (0.18 local).
// The head group scale (1.36) makes Mia's head bigger, so keep the radius
// in local space.
const MIA_FACE = 0.27 / 0.22;
const MIA_HR = 0.18;
function makeMiaFaceGroup(tex, w, h, y, lift, order, gap) {
  return makePlayerFaceGroup(tex, w * MIA_FACE, h * MIA_FACE, y * MIA_FACE, lift, order, gap * MIA_FACE, MIA_HR);
}
// Mia's eyes are 1.46 times bigger than Luna's. A larger gap pulls the two
// eye halves closer to each other. The center is moved down a little.
const miaFaceDecal = makeMiaFaceGroup(miaEyesOpenTex, 0.181, 0.1297, 0.025, 0.005, 4, 0.0);
npc3HeadGroup.add(miaFaceDecal);
const miaFaceDecalClosed = makeMiaFaceGroup(miaEyesClosedTex, 0.181, 0.1297, 0.025, 0.005, 4, 0.0);
miaFaceDecalClosed.visible = false;
npc3HeadGroup.add(miaFaceDecalClosed);

// Eyes: flat pictures laid on the face like stickers.
const npc3EyeL = createFlatEye('half', '#3d78c8', '#16273f', -1);
const npc3EyeR = createFlatEye('half', '#3d78c8', '#16273f',  1);
npc3HeadGroup.add(npc3EyeL.eyeGroup);
npc3HeadGroup.add(npc3EyeR.eyeGroup);
// The flat eyes are hidden because the picture eyes are used instead.
npc3EyeL.eyeGroup.visible = false;
npc3EyeR.eyeGroup.visible = false;

// Eyebrows: flat pictures laid on the face like stickers.
const npc3BrowL = createFlatBrow('female', '#241c20', -1);
const npc3BrowR = createFlatBrow('female', '#241c20',  1);
npc3BrowL.visible = false;
npc3BrowR.visible = false;
npc3HeadGroup.add(npc3BrowL);
npc3HeadGroup.add(npc3BrowR);

const npc3Nose = addMesh(npc3HeadGroup, new THREE.SphereGeometry(0.0142, 16, 12), skinMat, false);
npc3Nose.position.set(0, -0.014, 0.172);
npc3Nose.scale.set(0.93, 0.84, 0.98);

const npc3NoseUnder = addMesh(npc3HeadGroup, new THREE.SphereGeometry(0.0095, 12, 8), noseShadeMat, false);
npc3NoseUnder.position.set(0, -0.022, 0.168);
npc3NoseUnder.scale.set(0.92, 0.40, 0.68);

const npc3MouthGroup = new THREE.Group();
npc3HeadGroup.add(npc3MouthGroup);

const npc3Mouth = createFlatMouth('female', 0.088, 0.044, -0.056, false);
npc3Mouth.visible = false;
npc3MouthGroup.add(npc3Mouth);

const npc3MouthOpen = createFlatMouth('female', 0.088, 0.044, -0.056, true);
npc3MouthOpen.visible = false;
npc3MouthGroup.add(npc3MouthOpen);

// Mia mouth: flat pictures from images/mia laid on the face like a sticker.
const miaMouthTex = [
  loadMiaVividTex('images/mia/mouth-1-neutral.png?v=243', MIA_VIVID),
  loadMiaVividTex('images/mia/mouth-2-open.png?v=243', MIA_VIVID),
  loadMiaVividTex('images/mia/mouth-3-open-wide.png?v=243', MIA_VIVID),
  loadMiaVividTex('images/mia/mouth-4-wide.png?v=243', MIA_VIVID),
  loadMiaVividTex('images/mia/mouth-5-o.png?v=243', MIA_VIVID)
];
const MIA_MOUTH_W = 0.325 * MIA_FACE;
const MIA_MOUTH_H = MIA_MOUTH_W * 620 / 1336;
const MIA_MOUTH_Y = -0.0400 * MIA_FACE;
const miaMouthMeshes = [];
for (let i = 0; i < miaMouthTex.length; i++) {
  const m = createFaceImage(miaMouthTex[i], MIA_MOUTH_W, MIA_MOUTH_H, 0, MIA_MOUTH_Y, 0.0058, 0, 1, MIA_HR);
  m.renderOrder = 5;
  m.visible = (i === 0);
  npc3HeadGroup.add(m);
  miaMouthMeshes.push(m);
}
let miaTalkAnim = 0;
let miaTalkClock = 0;
let miaMouthShown = 0;
let miaTalkPrev = 0;
function startMiaTalk() {
  miaTalkAnim = 1.0;
  miaTalkClock = 0;
}
window.startMiaTalk = startMiaTalk;
function updateMiaMouth(dt) {
  const anim = (typeof npc3TalkAnim !== 'undefined') ? npc3TalkAnim : miaTalkAnim;
  if (anim > miaTalkPrev + 0.001) miaTalkClock = 0;
  miaTalkPrev = anim;
  miaTalkAnim = anim;
  let idx = 0;
  if (anim > 0) {
    miaTalkClock += dt;
    const seq = [1, 2, 4, 3, 2];
    idx = seq[Math.floor(miaTalkClock / 0.085) % seq.length];
  } else {
    miaTalkClock = 0;
  }
  if (idx !== miaMouthShown) {
    miaMouthShown = idx;
    for (let i = 0; i < miaMouthMeshes.length; i++) {
      miaMouthMeshes[i].visible = (i === idx);
    }
  }
}
window.updateMiaMouth = updateMiaMouth;

const npc3HairMesh = addMesh(npc3HeadGroup, createBobHairGeo3(), npc3HairMat);
npc3HairMesh.receiveShadow = false;
npc3HairMesh.frustumCulled = false;

const npc3HairInnerMesh = addMesh(npc3HeadGroup, createBobHairGeo3(), npc3HairMat);
npc3HairInnerMesh.receiveShadow = false;
npc3HairInnerMesh.frustumCulled = false;

// Player-style hair underneath as a static base.
const npc3PlayerHairMesh = addMesh(npc3HeadGroup, createUnifiedHairGeo(), npc3HairMat);
npc3PlayerHairMesh.receiveShadow = false;
npc3PlayerHairMesh.frustumCulled = false;

// (old hair clips removed for the new bob hairstyle)

function buildNpc3Arm(side) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.096, 0.392 - NPC3_CHEST_Y, 0);
  shoulder.rotation.z = side * 0.08;
  npc3Chest.add(shoulder);

  addMesh(shoulder, makeLimbGeo(0.048 * NPC3_LIMB, 0.044 * NPC3_LIMB, 0.068), npc3TopMat);
  addMesh(shoulder, makeLimbGeo(0.039 * NPC3_LIMB, 0.034 * NPC3_LIMB, 0.285), skinMat);

  const elbow = new THREE.Group();
  elbow.position.y = -0.285;
  shoulder.add(elbow);

  addMesh(elbow, makeLimbGeo(0.033 * NPC3_LIMB, 0.026 * NPC3_LIMB, 0.255), skinMat);

  const wrist = new THREE.Group();
  wrist.position.y = -0.255;
  elbow.add(wrist);

  const palm = addMesh(wrist, new THREE.SphereGeometry(0.048 * NPC3_LIMB, 14, 12), skinMat);
  palm.scale.set(0.75, 1.10, 0.55);
  palm.position.y = -0.040;

  const thumb = addMesh(wrist, new THREE.SphereGeometry(0.020 * NPC3_LIMB, 10, 8), skinMat);
  thumb.scale.set(0.76, 1.18, 0.86);
  thumb.position.set(side * -0.028, -0.020, 0.022);

  return { shoulder, elbow, wrist };
}
const npc3ArmL = buildNpc3Arm(-1);
const npc3ArmR = buildNpc3Arm( 1 );

