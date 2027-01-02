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

// ============ PLAYER HIP PART (soft jiggle, shows when pants are off) ============
// One small part on the front of the hips, between the legs.
const hipPartPivot = new THREE.Group();
const HIP_PART_REST_X = -0.18;
const HIP_PART_PIVOT_Y = -0.055;
const HIP_PART_PIVOT_Z = 0.086;
const HIP_PART_LEN = 0.155;
hipPartPivot.position.set(0, HIP_PART_PIVOT_Y, HIP_PART_PIVOT_Z);
hipPartPivot.rotation.x = HIP_PART_REST_X;
hips.add(hipPartPivot);

// The anchor is the point on the hips where the part is tied on.
const hipPartAnchor = new THREE.Object3D();
hipPartAnchor.position.set(0, HIP_PART_PIVOT_Y, HIP_PART_PIVOT_Z);
hips.add(hipPartAnchor);

// The base sits on the hips (not on the swinging pivot) and is half inside them.
const hipPartBase = addMesh(hips, new THREE.SphereGeometry(1, 18, 14), skinMat);
hipPartBase.scale.set(0.046, 0.048, 0.044);
hipPartBase.position.set(0, -0.047, 0.062);
hipPartBase.visible = false;

// Two soft balls under the base. Each one hangs on a short soft string on
// the hips, like the part. Gravity and hip movement make it swing and jiggle.
const HIP_BALLS_POS = new THREE.Vector3(0, -0.104, 0.080);
const hipBalls = new THREE.Group();
hipBalls.position.copy(HIP_BALLS_POS);
hipBalls.visible = false;
hips.add(hipBalls);
const hipBallList = [];
for (const side of [-1, 1]) {
  const rest = new THREE.Vector3(side * 0.024, -0.110, 0.080);
  const pivot = new THREE.Vector3(side * 0.024, -0.076, 0.080);
  const ball = addMesh(hipBalls, new THREE.SphereGeometry(1, 18, 14), skinMat);
  ball.scale.set(0.034, 0.040, 0.036);
  ball.position.copy(rest).sub(HIP_BALLS_POS);
  hipBallList.push({
    rest, pivot, len: 0.034, ball,
    p: new THREE.Vector3(), v: new THREE.Vector3(),
    prevA: new THREE.Vector3(), init: false
  });
}

const hipPartShaft = addMesh(hipPartPivot, new THREE.SphereGeometry(1, 20, 16), skinMat);
hipPartShaft.scale.set(0.033, 0.080, 0.036);
hipPartShaft.position.set(0, -0.072, 0.010);

const hipPartTip = addMesh(hipPartPivot, new THREE.SphereGeometry(1, 18, 14), skinMat);
hipPartTip.scale.set(0.033, 0.036, 0.036);
hipPartTip.position.set(0, -0.138, 0.014);

hipPartPivot.visible = false;

// ---- Full physics: the tip of the part is a free weight on a soft string ----
// Only two things act on it: gravity, and the pull from the hips when he moves.
// There are no angle limits and no animation. It hangs, swings and stops on its own.
let hipPhysInit = false;
const _hpAnchor = new THREE.Vector3();
const _hpPrevAnchor = new THREE.Vector3();
const _hpAnchorVel = new THREE.Vector3();
const _hpP = new THREE.Vector3();      // tip position in the world
const _hpV = new THREE.Vector3();      // tip speed in the world
const _hpDir = new THREE.Vector3();
const _hpRel = new THREE.Vector3();
const _hpLocalDir = new THREE.Vector3();
const _hpHipsQ = new THREE.Quaternion();
const _hpInvQ = new THREE.Quaternion();
const _hpDown = new THREE.Vector3(0, -1, 0);
const _hpRestQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(HIP_PART_REST_X, 0, 0));

// Temp vectors for the ball jiggle physics.
const _hbHipsW = new THREE.Vector3();
const _hbPivotW = new THREE.Vector3();
const _hbDir = new THREE.Vector3();
const _hbVelB = new THREE.Vector3();
const _hbLocal = new THREE.Vector3();

// ---- Arousal: when he is close to a girl, the part slowly stands up ----
// It gets a little longer, thicker and harder, and swings much less.
// It never becomes fully stiff. The swing stays free, just with more air drag.
const HIP_PART_LEN_HARD = 0.190;
const HIP_PART_STAND_DIR = new THREE.Vector3(0, 0.28, 0.96).normalize(); // forward and a bit up, in hips space
const HIP_NEAR_FAR = 2.4;   // no reaction past this distance
const HIP_NEAR_HOT = 0.9;   // full reaction this close
let hipArousal = 0;         // 0 = soft, 1 = fully up
let hipPartLenCur = HIP_PART_LEN;
const _hpTargetDir = new THREE.Vector3();
const _hpMouth = new THREE.Vector3();
const _hpHeadQ = new THREE.Quaternion();
const _hpAim = new THREE.Vector3();
// How far inside her head the aim point is, behind the lips.
const HIP_MOUTH_INSIDE = 0.078;
// Luna's mouth point in her head local space, including her head scale (1.06).
// It sits on the mouth picture, a little inside the face.
const HIP_LUNA_MOUTH = new THREE.Vector3(
  0,
  -0.0480 * (0.27 / 0.22) * 1.06,
  0.143 * 1.06
);
// Chloe's and Mia's mouth picture point in their head local space, including
// their head scale. It sits on the mouth picture, a little inside the face,
// the same way as Luna's mouth point.
const HIP_CHLOE_MOUTH = new THREE.Vector3(
  0,
  -0.056 * 1.04,
  0.1628 * 0.834 * 1.04
);
// Mia's mouth picture center, the same way as Luna's: on the mouth picture
// and a little inside the face. Her head scale is 1.36.
const HIP_MIA_MOUTH = new THREE.Vector3(
  0,
  -0.0480 * (0.27 / 0.22) * 1.36,
  0.143 * 1.36
);

function hipNearestNpcDist() {
  let best = Infinity;
  if (typeof player === 'undefined') return best;
  for (const g of [
    typeof npc !== 'undefined' ? npc : null,
    typeof npc2 !== 'undefined' ? npc2 : null,
    typeof npc3 !== 'undefined' ? npc3 : null,
  ]) {
    if (!g) continue;
    const d = Math.hypot(g.position.x - player.position.x, g.position.z - player.position.z);
    if (d < best) best = d;
  }
  // System NPCs (15-npc-system.js).
  if (window.NPCSystem && window.NPCSystem.roots) {
    for (const g of window.NPCSystem.roots()) {
      const d = Math.hypot(g.position.x - player.position.x, g.position.z - player.position.z);
      if (d < best) best = d;
    }
  }
  return best;
}

function resetHipPartPhys() {
  hipPartAnchor.getWorldPosition(_hpAnchor);
  _hpP.copy(_hpAnchor).addScaledVector(_hpDown, hipPartLenCur);
  _hpV.set(0, 0, 0);
  _hpPrevAnchor.copy(_hpAnchor);
  hipPhysInit = true;
  for (const b of hipBallList) b.init = false;
}

function updatePlayerHipPart(dt) {
  if (!hipPartPivot.visible) {
    hipPhysInit = false;
    hipPartPivot.quaternion.copy(_hpRestQ);
    if (hipPartBase.visible) hipPartBase.visible = false;
    if (hipBalls.visible) hipBalls.visible = false;
    for (const b of hipBallList) {
      b.init = false;
      b.ball.position.copy(b.rest).sub(HIP_BALLS_POS);
    }
    hipArousal += (0 - hipArousal) * (1 - Math.exp(-Math.min(dt, 0.033) * 0.45));
    if (hipArousal < 0.0005) hipArousal = 0;
    hipPartLenCur = HIP_PART_LEN;
    return;
  }
  if (!hipPartBase.visible) hipPartBase.visible = true;
  if (!hipBalls.visible) hipBalls.visible = true;

  hipPartAnchor.getWorldPosition(_hpAnchor);
  hips.getWorldQuaternion(_hpHipsQ);

  // If he jumps far in one frame (ragdoll start or reset), start again from hanging.
  if (!hipPhysInit || _hpAnchor.distanceTo(_hpPrevAnchor) > 0.6) {
    resetHipPartPhys();
  }

  const safeDt = Math.max(dt, 0.001);
  _hpAnchorVel.subVectors(_hpAnchor, _hpPrevAnchor).divideScalar(safeDt);
  _hpPrevAnchor.copy(_hpAnchor);

  const stepDt = Math.min(dt, 0.033);
  _hpInvQ.copy(_hpHipsQ).invert();

  // ---- Balls: each ball is a small weight on a short soft string on the hips ----
  // Same idea as the part: gravity pulls it down, the hips pull it along.
  hips.getWorldPosition(_hbHipsW);
  const ballDrag = 2.4 + 1.6 * hipArousal;
  const ballSteps = 4;
  const bh = stepDt / ballSteps;
  for (const b of hipBallList) {
    _hbPivotW.copy(b.pivot).applyMatrix4(hips.matrixWorld);
    if (!b.init) {
      b.p.copy(_hbPivotW);
      b.p.y -= b.len;
      b.v.set(0, 0, 0);
      b.prevA.copy(_hbPivotW);
      b.init = true;
    }
    _hbVelB.subVectors(_hbPivotW, b.prevA).divideScalar(safeDt);
    b.prevA.copy(_hbPivotW);
    const avx = _hbVelB.x, avy = _hbVelB.y, avz = _hbVelB.z;
    for (let s = 0; s < ballSteps; s++) {
      b.v.y -= 9.8 * bh;
      b.p.addScaledVector(b.v, bh);
      _hbDir.subVectors(b.p, _hbPivotW);
      const blen = _hbDir.length() || 0.0001;
      _hbDir.multiplyScalar(1 / blen);
      b.p.copy(_hbPivotW).addScaledVector(_hbDir, b.len);
      const radial = b.v.dot(_hbDir);
      b.v.addScaledVector(_hbDir, -radial);
      const damp = Math.exp(-ballDrag * bh);
      b.v.x = avx + (b.v.x - avx) * damp;
      b.v.y = avy + (b.v.y - avy) * damp;
      b.v.z = avz + (b.v.z - avz) * damp;
    }
    if (!isFinite(b.p.x + b.p.y + b.p.z + b.v.x + b.v.y + b.v.z)) {
      b.init = false;
    } else {
      // Keep the swing small so the balls stay on the body.
      _hbDir.subVectors(b.p, _hbPivotW);
      const off = _hbDir.length();
      if (off > b.len + 0.030) {
        _hbDir.multiplyScalar((b.len + 0.030) / off);
        b.p.copy(_hbPivotW).add(_hbDir);
      }
      _hbLocal.copy(b.p).sub(_hbHipsW).applyQuaternion(_hpInvQ).sub(HIP_BALLS_POS);
      b.ball.position.copy(_hbLocal);
    }
  }

  // Arousal grows slowly when a girl is close, and fades when he moves away.
  const nearD = hipNearestNpcDist();
  let wantA = 0;
  if (nearD < HIP_NEAR_FAR) {
    let t = (HIP_NEAR_FAR - nearD) / (HIP_NEAR_FAR - HIP_NEAR_HOT);
    t = Math.max(0, Math.min(1, t));
    wantA = t * t * (3 - 2 * t);
  }
  // During the Sync Dance with Chloe or Luna, the part points at her mouth.
  let mouthW = 0;
  let mouthHold = 0;
  let _hpMouthObj = null;
  if (typeof activeNpc !== 'undefined') {
    if (activeNpc === 1 && typeof npcMouthGroup !== 'undefined') _hpMouthObj = npcMouthGroup;
    else if (activeNpc === 2 && typeof npc2HeadGroup !== 'undefined') _hpMouthObj = npc2HeadGroup;
    else if (activeNpc === 3 && typeof npc3MouthGroup !== 'undefined') _hpMouthObj = npc3MouthGroup;
  }
  if (typeof syncDanceBlend !== 'undefined' && syncDanceBlend > 0.001 && _hpMouthObj) {
    _hpMouthObj.getWorldPosition(_hpMouth);
    const _hpHeadObj = (typeof activeNpc !== 'undefined' && activeNpc === 3)
      ? (typeof npc3HeadGroup !== 'undefined' ? npc3HeadGroup : null)
      : ((typeof activeNpc !== 'undefined' && activeNpc === 2)
        ? (typeof npc2HeadGroup !== 'undefined' ? npc2HeadGroup : null)
        : (typeof npcHeadGroup !== 'undefined' ? npcHeadGroup : null));
    // Aim at the point on her mouth picture, a little inside her face.
    if (_hpHeadObj) {
      _hpHeadObj.getWorldPosition(_hpMouth);
      _hpHeadObj.getWorldQuaternion(_hpHeadQ);
      if (typeof activeNpc !== 'undefined' && activeNpc === 2) {
        _hpAim.copy(HIP_LUNA_MOUTH);
      } else if (typeof activeNpc !== 'undefined' && activeNpc === 3) {
        _hpAim.copy(HIP_MIA_MOUTH);
      } else {
        _hpAim.copy(HIP_CHLOE_MOUTH);
      }
      _hpAim.applyQuaternion(_hpHeadQ);
      _hpMouth.add(_hpAim);
    }
    // Mia is small. Point the part straight forward from the hips at her mouth
    // height, with no side tilt, so it goes straight in and out of her mouth.
    if (typeof player !== 'undefined' && typeof activeNpc !== 'undefined' && activeNpc === 3) {
      const miaFwdX = Math.sin(player.rotation.y);
      const miaFwdZ = Math.cos(player.rotation.y);
      let miaAhead = (_hpMouth.x - _hpAnchor.x) * miaFwdX + (_hpMouth.z - _hpAnchor.z) * miaFwdZ;
      if (miaAhead < 0.05) miaAhead = 0.05;
      _hpMouth.set(_hpAnchor.x + miaFwdX * miaAhead, _hpMouth.y, _hpAnchor.z + miaFwdZ * miaAhead);
    }
    // Distance from the hips point to her lips.
    const hpLipDist = _hpMouth.distanceTo(_hpAnchor);
    // When he pushes fully in, his hips pass her mouth point. Then keep the
    // aim point a little in front of the hips, so the part stays at her mouth
    // height and points forward into her mouth. It does not turn back out.
    if (typeof player !== 'undefined') {
      const fwdX = Math.sin(player.rotation.y);
      const fwdZ = Math.cos(player.rotation.y);
      const ahead = (_hpMouth.x - _hpAnchor.x) * fwdX + (_hpMouth.z - _hpAnchor.z) * fwdZ;
      const MIN_AHEAD = 0.05;
      if (ahead < MIN_AHEAD) {
        const fix = MIN_AHEAD - ahead;
        _hpMouth.x += fwdX * fix;
        _hpMouth.z += fwdZ * fix;
      }
    }
    // The part is held still in her mouth only while its tip reaches her lips.
    // When he pulls back and the tip leaves her mouth, the part is free again
    // and jiggles. While the tip is in her mouth, it does not jiggle.
    const hpReach = hipPartLenCur;
    const hpInMouth = Math.max(0, Math.min(1, (hpReach - hpLipDist) / 0.04));
    mouthW = Math.min(1, syncDanceBlend);
    mouthHold = mouthW * hpInMouth;
    // He stays aroused for the whole dance, so the free part stands up and jiggles.
    wantA = Math.max(wantA, mouthW);
  }
  const aRate = wantA > hipArousal ? 0.18 : 0.5;
  hipArousal += (wantA - hipArousal) * (1 - Math.exp(-stepDt * aRate));
  if (hipArousal < 0.0005) hipArousal = 0;
  const a = hipArousal;

  // Size and shape: a little longer and thicker as it stands up.
  hipPartLenCur = HIP_PART_LEN + (HIP_PART_LEN_HARD - HIP_PART_LEN) * a;
  const girth = 1 + 0.09 * a;
  const shaftHalf = 0.080 * (hipPartLenCur / HIP_PART_LEN) * (1 + 0.05 * a);
  hipPartShaft.scale.set(0.033 * girth, shaftHalf, 0.036 * girth);
  hipPartShaft.position.y = -(shaftHalf - 0.008);
  hipPartTip.scale.set(0.033 * girth, 0.036 * girth, 0.036 * girth);
  hipPartTip.position.y = -(hipPartLenCur - 0.017 * girth);

  const steps = 4;
  const h = stepDt / steps;
  // While the tip is in her mouth, hold it there. Out of her mouth it is free.
  const inMouthW = mouthHold;
  // More drag when hard: the swing and jiggle get smaller, but never stop.
  // In her mouth a lot of drag stops the jiggle, so the part stays still.
  const airDrag = 1.6 + 1.6 * a + 3.6 * mouthW + 26 * inMouthW;

  for (let s = 0; s < steps; s++) {
    // Gravity pulls the tip down. Her mouth holds it, so it does not droop.
    _hpV.y -= 9.8 * h * (1 - 0.98 * inMouthW);
    _hpP.addScaledVector(_hpV, h);

    // The part stays tied to the hips: the tip stays one length from the anchor.
    _hpDir.subVectors(_hpP, _hpAnchor);
    const len = _hpDir.length() || 0.0001;
    _hpDir.multiplyScalar(1 / len);
    _hpP.copy(_hpAnchor).addScaledVector(_hpDir, hipPartLenCur);

    // Keep only the sideways swing speed. No speed along the part.
    const radial = _hpV.dot(_hpDir);
    _hpV.addScaledVector(_hpDir, -radial);

    // Air slows the swing a little. This makes it soft and lets it settle.
    _hpRel.subVectors(_hpV, _hpAnchorVel).multiplyScalar(Math.exp(-airDrag * h));
    _hpV.copy(_hpAnchorVel).add(_hpRel);

    // When aroused, a real force lifts the part toward the front and up.
    // No position changes: it is a spring force, so the swing stays real physics.
    if (a > 0.001 || mouthW > 0.001) {
      _hpDir.subVectors(_hpP, _hpAnchor);
      const curLen = _hpDir.length() || 0.0001;
      _hpDir.multiplyScalar(1 / curLen);
      if (mouthW > 0.001) {
        // Held in her mouth: point from the hips to the point inside her
        // mouth again every step. It follows her head and does not move
        // around when the hips shake.
        _hpTargetDir.copy(_hpMouth).sub(_hpAnchor);
        if (_hpTargetDir.lengthSq() > 1e-8) _hpTargetDir.normalize();
        else _hpTargetDir.copy(_hpDir);
      } else {
        _hpTargetDir.copy(HIP_PART_STAND_DIR).applyQuaternion(_hpHipsQ);
      }
      const along = _hpDir.dot(_hpTargetDir);
      _hpRel.copy(_hpTargetDir).addScaledVector(_hpDir, -along);
      // In her mouth the pull is much stronger, so the part stays on target.
      const pull = a * (34 + 26 * mouthW) + inMouthW * 260;
      _hpV.addScaledVector(_hpRel, pull * h);
    }
  }

  if (!isFinite(_hpP.x) || !isFinite(_hpP.y) || !isFinite(_hpP.z) ||
      !isFinite(_hpV.x) || !isFinite(_hpV.y) || !isFinite(_hpV.z)) {
    resetHipPartPhys();
  }

  // Point the part from the anchor to the tip.
  _hpDir.subVectors(_hpP, _hpAnchor);
  if (_hpDir.lengthSq() < 1e-10) _hpDir.copy(_hpDown);
  _hpDir.normalize();
  _hpLocalDir.copy(_hpDir).applyQuaternion(_hpInvQ);
  hipPartPivot.quaternion.setFromUnitVectors(_hpDown, _hpLocalDir);
}

window.updatePlayerHipPart = updatePlayerHipPart;
window.resetPlayerHipPart = resetHipPartPhys;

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

const head = addMesh(headGroup, createSculptedHeadGeometry(0.08, 0.98, 1.00, 0.98), skinMat);
head.receiveShadow = false;

for (const side of [-1, 1]) {
  const blush = new THREE.Mesh(new THREE.SphereGeometry(0.024, 14, 10), blushMat);
  blush.position.set(side * 0.088, -0.024, 0.144);
  blush.scale.set(1.15, 0.72, 0.22);
  blush.rotation.y = side * 0.48;
  headGroup.add(blush);
}

// Player eyes: two flat pictures from images/player. The open picture has the
// eyes and irises. The closed picture is swapped in for the blink.
const playerEyesOpenTex = new THREE.TextureLoader().load('images/player/eyes2-open.png');
const playerEyesClosedTex = new THREE.TextureLoader().load('images/player/eyes2-close.png');
for (const t of [playerEyesOpenTex, playerEyesClosedTex]) {
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
}
// Each picture is cut in two halves, one for each eye. The halves meet at
// the face center, and the sizes keep the eye centers at the same x as before.
function makePlayerFaceGroup(tex, w, h, y, lift = 0.005, order = 4, gap = 0, hr = 0.18) {
  const grp = new THREE.Group();
  const x = w / 2 - gap;   // gap moves each half toward the face center
  const left = createFaceImage(tex, w, h, -x, y, lift, 0, 0.5, hr);
  const right = createFaceImage(tex, w, h, x, y, lift, 0.5, 1, hr);
  left.renderOrder = order;
  right.renderOrder = order;
  grp.add(left, right);
  return grp;
}
// Open and closed eyes are both 1336 x 474, so they line up in the same place.
// gap 0.004 pulls the two halves 0.004 closer to the face center.
const playerFaceDecal = makePlayerFaceGroup(playerEyesOpenTex, 0.12613, 0.08950, 0.03886, 0.005, 4, 0.004);
headGroup.add(playerFaceDecal);
const playerFaceDecalClosed = makePlayerFaceGroup(playerEyesClosedTex, 0.12613, 0.08950, 0.03886, 0.005, 4, 0.004);
playerFaceDecalClosed.visible = false;
headGroup.add(playerFaceDecalClosed);

// Separate brows stay hidden because the eye pictures already have brows.
const playerBrowL = createFlatBrow('male', '#2b180c', -1);
const playerBrowR = createFlatBrow('male', '#2b180c',  1);
playerBrowL.visible = false;
playerBrowR.visible = false;
headGroup.add(playerBrowL);
headGroup.add(playerBrowR);

const nose = addMesh(headGroup, new THREE.SphereGeometry(0.0155, 16, 12), skinMat, false);
nose.position.set(0, -0.014, 0.172);
nose.scale.set(0.95, 0.86, 1.00);

const noseUnder = addMesh(headGroup, new THREE.SphereGeometry(0.0105, 12, 8), noseShadeMat, false);
noseUnder.position.set(0, -0.023, 0.168);
noseUnder.scale.set(0.95, 0.42, 0.70);

// Mouth: flat pictures from images/player laid on the face like a sticker.
// Picture 1 is the neutral face. Pictures 2, 3 and 4 are open mouths that
// cycle while the player talks.
const playerMouthTex = [
  new THREE.TextureLoader().load('images/player/mouth-1-neutral.png'),
  new THREE.TextureLoader().load('images/player/mouth-2-open.png'),
  new THREE.TextureLoader().load('images/player/mouth-3-open-wide.png'),
  new THREE.TextureLoader().load('images/player/mouth-4-wide.png'),
  new THREE.TextureLoader().load('images/player/mouth-5-o.png')
];
for (const t of playerMouthTex) {
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
}
const PLAYER_MOUTH_W = 0.200;
const PLAYER_MOUTH_H = PLAYER_MOUTH_W * 620 / 1336;
const PLAYER_MOUTH_Y = -0.0580;
const playerMouthMeshes = [];
for (let i = 0; i < playerMouthTex.length; i++) {
  const m = createFaceImage(playerMouthTex[i], PLAYER_MOUTH_W, PLAYER_MOUTH_H, 0, PLAYER_MOUTH_Y, 0.0058);
  m.renderOrder = 5;
  m.visible = (i === 0);
  headGroup.add(m);
  playerMouthMeshes.push(m);
}
let playerTalkAnim = 0;
let playerTalkClock = 0;
let playerMouthShown = 0;
function startPlayerTalk() {
  playerTalkAnim = 1.0;
  playerTalkClock = 0;
}
window.startPlayerTalk = startPlayerTalk;
function updatePlayerMouth(dt) {
  if (playerTalkAnim > 0) playerTalkAnim = Math.max(0, playerTalkAnim - dt * 1.6);
  let idx = 0;
  if (playerTalkAnim > 0) {
    playerTalkClock += dt;
    const seq = [1, 2, 4, 3, 2];
    idx = seq[Math.floor(playerTalkClock / 0.085) % seq.length];
  }
  if (idx !== playerMouthShown) {
    playerMouthShown = idx;
    for (let i = 0; i < playerMouthMeshes.length; i++) {
      playerMouthMeshes[i].visible = (i === idx);
    }
  }
}
window.updatePlayerMouth = updatePlayerMouth;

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