// ============ PLAYER PHYSICS JACKET ============
const jacketMat = new THREE.MeshStandardMaterial({
  color: 0x323640,
  roughness: 0.88,
  metalness: 0.0,
  vertexColors: true,
  side: THREE.DoubleSide
});

const jacketSleeveMat = new THREE.MeshStandardMaterial({
  color: 0x30343e,
  roughness: 0.88,
  metalness: 0.0,
  side: THREE.DoubleSide
});

const JACKET_AZ = 56;
const JACKET_BODY_V = 16;
const JACKET_COLLAR_V = 8;
const JACKET_V = JACKET_BODY_V + JACKET_COLLAR_V;
const JACKET_ROW = JACKET_V + 1;
const JACKET_Z_SCALE = 0.76;

const JACKET_R_KEYS = [
  [-0.11, 0.206],
  [-0.04, 0.202],
  [ 0.06, 0.200],
  [ 0.15, 0.200],
  [ 0.24, 0.204],
  [ 0.32, 0.210],
  [ 0.38, 0.208],
  [ 0.42, 0.200],
  [ 0.455, 0.168]
];

function jacketRadiusAt(y) {
  return sampleKeys(JACKET_R_KEYS, y);
}

const COLLAR_R_KEYS = [
  [0.00, 0.168],
  [0.20, 0.132],
  [0.45, 0.094],
  [0.65, 0.074],
  [0.75, 0.078],
  [0.85, 0.094],
  [0.95, 0.104],
  [1.00, 0.106]
];
const COLLAR_Y_KEYS = [
  [0.00, 0.455],
  [0.20, 0.468],
  [0.45, 0.484],
  [0.65, 0.500],
  [0.75, 0.506],
  [0.85, 0.500],
  [0.95, 0.488],
  [1.00, 0.480]
];

function createJacketGeo() {
  const positions = [];
  const colors = [];
  const indices = [];

  for (let i = 0; i < JACKET_AZ; i++) {
    const u = i / (JACKET_AZ - 1);

    for (let j = 0; j <= JACKET_V; j++) {
      let a, rX, rZ, y, shade;

      if (j <= JACKET_BODY_V) {
        const vb = j / JACKET_BODY_V;
        const yBase = -0.11 + 0.565 * vb;
        const rBase = jacketRadiusAt(yBase);

        const gap = 0.14 + 0.04 * (1 - vb);
        a = gap + u * (Math.PI * 2 - 2 * gap);
        const sinA = Math.sin(a);

        const sideFlat = 1 - 0.04 * (sinA * sinA) * smoothstep(0.30, 0.85, vb);

        const fold = 0.004 * Math.sin(a * 6.0 + yBase * 14.0) * (0.3 + 0.7 * (1 - vb));
        rX = rBase * sideFlat + fold;
        rZ = rBase * JACKET_Z_SCALE + fold;
        y = yBase;

        const hemT = 1 - smoothstep(0.0, 0.10, vb);
        rX += 0.006 * hemT;
        rZ += 0.006 * hemT;
        y += 0.005 * hemT;

        shade = 0.86 + 0.14 * Math.sin(a * 6.0 + yBase * 14.0);
        shade *= 0.88 + 0.12 * vb;
        shade *= 1 - 0.14 * Math.pow(Math.abs(u - 0.5) * 2, 4);
      } else {
        const jc = (j - JACKET_BODY_V) / JACKET_COLLAR_V;
        const gap = 0.14 + 0.10 * jc;
        a = gap + u * (Math.PI * 2 - 2 * gap);

        const r = sampleKeys(COLLAR_R_KEYS, jc);
        const yC = sampleKeys(COLLAR_Y_KEYS, jc);
        const zScale = JACKET_Z_SCALE + 0.02 * smoothstep(0.0, 0.5, jc);

        const crease = 0.002 * Math.sin(a * 9.0 + jc * 5.0);
        rX = r + crease;
        rZ = (r + crease) * zScale;
        y = yC;

        const foldLip = smoothstep(0.60, 0.80, jc);
        shade = 0.92 + 0.10 * foldLip;
      }

      const x = rX * Math.sin(a);
      const z = rZ * Math.cos(a);

      // Give the shoulders and the collar a little extra room. The chest mesh
      // squashes sideways after it turns, so without this gap the top of the
      // chest can poke out of the jacket when the player turns to look around.
      const jkW = smoothstep(0.40, 0.43, y) * (1 - smoothstep(0.492, 0.503, y));
      if (jkW > 0.001) {
        const jkR = Math.hypot(x, z);
        if (jkR > 1e-4) {
          const jkK = (jkR + 0.012 * jkW) / jkR;
          positions.push(x * jkK, y, z * jkK);
        } else {
          positions.push(x, y, z);
        }
      } else {
        positions.push(x, y, z);
      }

      const c = Math.min(1, shade * 0.94);
      colors.push(c, c * 0.98, c * 0.96);
    }
  }

  for (let i = 0; i < JACKET_AZ - 1; i++) {
    for (let j = 0; j < JACKET_V; j++) {
      const a0 = i * JACKET_ROW + j;
      const b0 = (i + 1) * JACKET_ROW + j;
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

const jacketMesh = addMesh(spine, createJacketGeo(), jacketMat);
jacketMesh.receiveShadow = true;
jacketMesh.frustumCulled = false;
// All jacket meshes, so the customization menu can hide them.
const jacketParts = [jacketMesh];

// ---- Pushed-up / bunched folded jacket sleeves with closed joint ends ----
function createUpperSleeveGeo() {
  const pts = [
    [0.0001, 0.078],
    [0.038, 0.074],
    [0.062, 0.060],
    [0.071, 0.040],
    [0.073, 0.010],
    [0.070, -0.06],
    [0.067, -0.16],
    [0.065, -0.25],
    [0.064, -0.305],
    [0.058, -0.322],
    [0.040, -0.330],
    [0.0001, -0.330]
  ].map(p => new THREE.Vector2(p[0], p[1]));

  const geo = new THREE.LatheGeometry(pts, 24);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const a = Math.atan2(x, z);
    let r = Math.hypot(x, z);

    const foldEnv = smoothstep(0.02, -0.10, y) * (1 - smoothstep(-0.26, -0.32, y));
    r *= 1 + 0.022 * Math.sin(a * 4.0 + y * 26.0) * foldEnv;
    r *= 1 + 0.014 * Math.sin(a * 7.0 - y * 18.0) * foldEnv;

    x = r * Math.sin(a);
    z = r * Math.cos(a);

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

function createFoldedForearmSleeveGeo() {
  const pts = [
    [0.0001,  0.055],
    [0.036,  0.050],
    [0.056,  0.042],
    [0.065,  0.028],
    [0.068,  0.015],
    [0.070,  0.000],
    [0.058, -0.012],
    [0.072, -0.026],
    [0.059, -0.040],
    [0.073, -0.056],
    [0.060, -0.072],
    [0.071, -0.088],
    [0.059, -0.104],
    [0.068, -0.120],
    [0.057, -0.136],
    [0.064, -0.152],
    [0.061, -0.164],
    [0.052, -0.170],
    [0.046, -0.160],
    [0.045, -0.130]
  ].map(p => new THREE.Vector2(p[0], p[1]));

  const geo = new THREE.LatheGeometry(pts, 24);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const a = Math.atan2(x, z);
    let r = Math.hypot(x, z);

    y += 0.0045 * Math.sin(a * 2.0 + 0.7) * smoothstep(0.04, -0.02, y);
    r *= 1 + 0.025 * Math.sin(a * 3.0 + y * 38.0);

    x = r * Math.sin(a);
    z = r * Math.cos(a);

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

const upperSleeveGeo = createUpperSleeveGeo();
const foldedForearmSleeveGeo = createFoldedForearmSleeveGeo();
const shoulderFillGeo = new THREE.SphereGeometry(0.068, 16, 12);
const elbowFillGeo = new THREE.SphereGeometry(0.064, 16, 12);

function addJacketSleeve(side) {
  const arm = side < 0 ? armL : armR;
  jacketParts.push(addMesh(arm.shoulder, upperSleeveGeo, jacketSleeveMat));
  const shFill = addMesh(arm.shoulder, shoulderFillGeo, jacketSleeveMat);
  shFill.position.set(0, -0.005, 0);
  jacketParts.push(shFill);
  jacketParts.push(addMesh(arm.elbow, foldedForearmSleeveGeo, jacketSleeveMat));
  jacketParts.push(addMesh(arm.elbow, elbowFillGeo, jacketSleeveMat));
}
addJacketSleeve(-1);
addJacketSleeve( 1);

const JK_AZ = JACKET_AZ;
const JK_V = JACKET_V;
const JK_ROW = JACKET_ROW;

const jkPosAttr = jacketMesh.geometry.attributes.position;
const jkBaseRestLocal = [];
for (let i = 0; i < JK_AZ; i++) {
  jkBaseRestLocal[i] = [];
  for (let j = 0; j < JK_ROW; j++) {
    const idx = i * JK_ROW + j;
    jkBaseRestLocal[i][j] = new THREE.Vector3(
      jkPosAttr.getX(idx),
      jkPosAttr.getY(idx),
      jkPosAttr.getZ(idx)
    );
  }
}

// Height in spine-local space where the shoulders start. Rows at or above
// this line stick to the body; all rows below it are free cloth.
const JACKET_SHOULDER_Y = 0.39;

const jkRestLocal = [];
const jkRingRestLocal = [];
const jkRestWorld = [];
const jkPos = [];
const jkPrev = [];
const jkPinned = [];
const jkVertLen = [];
const jkHorizLen = [];

let jkInit = false;
let jkWasRagdoll = false;
let jkHasLastRoot = false;

const _jkV1 = new THREE.Vector3();
const _jkV2 = new THREE.Vector3();
const _jkV3 = new THREE.Vector3();
const _jkV4 = new THREE.Vector3();
const _jkRootPos = new THREE.Vector3();
const _jkLastRoot = new THREE.Vector3();
const _jkDelta = new THREE.Vector3();
const _jkFollowDelta = new THREE.Vector3();
const _jkSpineWorldA = new THREE.Vector3();
const _jkSpineWorldB = new THREE.Vector3();
const _jkHipsA = new THREE.Vector3();
const _jkHipsB = new THREE.Vector3();
const _jkLLegA = new THREE.Vector3();
const _jkLLegB = new THREE.Vector3();
const _jkRLegA = new THREE.Vector3();
const _jkRLegB = new THREE.Vector3();
const _jkWorldTmp = new THREE.Vector3();
const _jkLocalTmp = new THREE.Vector3();
const _jkInvSpine = new THREE.Matrix4();
const _jkSpineQ = new THREE.Quaternion();
const _jkGravVec = new THREE.Vector3();
const _jkSpinePos = new THREE.Vector3();
const _jkFollowDir = new THREE.Vector3();
const _jkHipsQ = new THREE.Quaternion();
const _jkInvHips = new THREE.Matrix4();
const _jkCapA = new THREE.Vector3();
const _jkCapB = new THREE.Vector3();
const _jkCapP = new THREE.Vector3();
// Torso and pelvis capsules in the body's own local space.
// The torso is thin along local Z, so the capsule must rotate with the player.
const _jkTorsoLocalA = new THREE.Vector3(0, 0.10, 0);
const _jkTorsoLocalB = new THREE.Vector3(0, 0.43, 0);
const _jkPelvisLocalA = new THREE.Vector3(0, -0.09, 0);
const _jkPelvisLocalB = new THREE.Vector3(0, 0.08, 0);

// Same capsule push as collideJacketCapsule, but done in the local space of a
// moving body part (spine or hips). p is world space; invFrame/frame convert.
function collideJacketCapsuleInFrame(p, a, b, radius, zRatio, invFrame, frame) {
  const zr = zRatio || 1.0;

  // a and b are already in local space. Only p comes from world space.
  _jkCapA.copy(a);
  _jkCapB.copy(b);
  _jkCapP.copy(p).applyMatrix4(invFrame);

  _jkV1.subVectors(_jkCapB, _jkCapA);
  _jkV2.subVectors(_jkCapP, _jkCapA);
  const lenSq = _jkV1.lengthSq();
  let t = lenSq > 1e-8 ? _jkV2.dot(_jkV1) / lenSq : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;

  _jkV3.copy(_jkCapA).addScaledVector(_jkV1, t);
  _jkV4.subVectors(_jkCapP, _jkV3);

  const dzS = _jkV4.z / zr;
  const distSq = _jkV4.x * _jkV4.x + _jkV4.y * _jkV4.y + dzS * dzS;

  if (distSq < radius * radius) {
    const dist = Math.sqrt(distSq);
    if (dist > 1e-5) {
      _jkV4.multiplyScalar((radius - dist) / dist);
      _jkCapP.add(_jkV4);
    } else {
      _jkV4.set(1, 0, 0).multiplyScalar(radius);
      _jkCapP.copy(_jkV3).add(_jkV4);
    }
    p.copy(_jkCapP).applyMatrix4(frame);
  }
}

function collideJacketCapsule(p, a, b, radius, zRatio) {
  const zr = zRatio || 1.0;

  _jkV1.subVectors(b, a);
  _jkV2.subVectors(p, a);
  const lenSq = _jkV1.lengthSq();
  let t = lenSq > 1e-8 ? _jkV2.dot(_jkV1) / lenSq : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;

  _jkV3.copy(a).addScaledVector(_jkV1, t);
  _jkV4.subVectors(p, _jkV3);

  const dzS = _jkV4.z / zr;
  const distSq = _jkV4.x * _jkV4.x + _jkV4.y * _jkV4.y + dzS * dzS;

  if (distSq < radius * radius) {
    const dist = Math.sqrt(distSq);
    if (dist > 1e-5) {
      _jkV4.multiplyScalar((radius - dist) / dist);
      p.add(_jkV4);
    } else {
      _jkV4.subVectors(p, _jkSpinePos);
      _jkV4.y = 0;
      if (_jkV4.lengthSq() < 1e-6) _jkV4.set(1, 0, 0);
      _jkV4.normalize().multiplyScalar(radius);
      p.copy(_jkV3).add(_jkV4);
    }
  }
}

function initJacketSim() {
  player.updateMatrixWorld(true);

  jkRestLocal.length = 0;
  jkRingRestLocal.length = 0;
  jkRestWorld.length = 0;
  jkPos.length = 0;
  jkPrev.length = 0;
  jkPinned.length = 0;
  jkVertLen.length = 0;
  jkHorizLen.length = 0;

  for (let i = 0; i < JK_AZ; i++) {
    jkRestLocal[i] = [];
    jkRingRestLocal[i] = [];
    jkRestWorld[i] = [];
    jkPos[i] = [];
    jkPrev[i] = [];
    jkPinned[i] = [];

    for (let j = 0; j < JK_ROW; j++) {
      const rl = jkBaseRestLocal[i][j].clone();
      const rw = spine.localToWorld(rl.clone());

      jkRestLocal[i][j] = rl;
      jkRingRestLocal[i][j] = rl.clone();
      jkRestWorld[i][j] = rw.clone();
      jkPos[i][j] = rw.clone();
      jkPrev[i][j] = rw.clone();
      // Only the shoulders and the collar stay fixed. The rest of the jacket
      // is free cloth that hangs and moves with physics.
      jkPinned[i][j] = (j >= JACKET_BODY_V - 1) || (rl.y >= JACKET_SHOULDER_Y);
    }
  }

  for (let i = 0; i < JK_AZ; i++) {
    jkVertLen[i] = [];
    for (let j = 0; j < JK_V; j++) {
      jkVertLen[i][j] = jkPos[i][j].distanceTo(jkPos[i][j + 1]);
    }

    if (i < JK_AZ - 1) {
      jkHorizLen[i] = [];
      for (let j = 0; j < JK_ROW; j++) {
        jkHorizLen[i][j] = jkPos[i][j].distanceTo(jkPos[i + 1][j]);
      }
    }
  }

  spine.getWorldPosition(_jkRootPos);
  _jkLastRoot.copy(_jkRootPos);
  jkHasLastRoot = true;
  jkInit = true;
}

// Bend a jacket point in spine-local space the same way the torso mesh bends:
// the hem stays still and the upper part follows the chest turn.
const JACKET_BEND_FROM = 0.10;
const JACKET_BEND_TO = 0.28;
function bentJacketLocal(src, out) {
  const yaw = (typeof chest !== 'undefined') ? chest.rotation.y : 0;
  const pitch = (typeof chest !== 'undefined') ? chest.rotation.x : 0;
  if (typeof PLAYER_CHEST_Y === 'undefined' || (yaw === 0 && pitch === 0)) {
    return out.copy(src);
  }
  let t = (src.y - JACKET_BEND_FROM) / (JACKET_BEND_TO - JACKET_BEND_FROM);
  if (t <= 0) return out.copy(src);
  if (t > 1) t = 1;
  t = t * t * (3 - 2 * t);
  const a = yaw * t;
  const p = pitch * t;
  let x = src.x, y = src.y, z = src.z;
  if (a !== 0) {
    const cy = Math.cos(a), sy = Math.sin(a);
    const nx = x * cy + z * sy;
    const nz = -x * sy + z * cy;
    x = nx; z = nz;
  }
  if (p !== 0) {
    const cp = Math.cos(p), sp = Math.sin(p);
    const yy = y - PLAYER_CHEST_Y;
    y = yy * cp - z * sp + PLAYER_CHEST_Y;
    z = yy * sp + z * cp;
  }
  return out.set(x, y, z);
}

function resetJacketToRest() {
  player.updateMatrixWorld(true);
  for (let i = 0; i < JK_AZ; i++) {
    for (let j = 0; j < JK_ROW; j++) {
      bentJacketLocal(jkRingRestLocal[i][j], _jkWorldTmp).applyMatrix4(spine.matrixWorld);
      jkPos[i][j].copy(_jkWorldTmp);
      jkPrev[i][j].copy(_jkWorldTmp);
    }
  }
}

function updatePlayerJacket(dt) {
  if (!jkInit) initJacketSim();

  player.updateMatrixWorld(true);

  const isRagdoll = !!(window.Ragdoll && window.Ragdoll.playerActive && window.Ragdoll.playerActive());

  spine.getWorldPosition(_jkRootPos);

  let rootJump = false;
  _jkDelta.set(0, 0, 0);
  if (!jkHasLastRoot) {
    _jkLastRoot.copy(_jkRootPos);
    jkHasLastRoot = true;
  } else {
    rootJump = _jkRootPos.distanceTo(_jkLastRoot) > 0.35;
    if (!rootJump && !isRagdoll && jkInit) {
      _jkDelta.subVectors(_jkRootPos, _jkLastRoot);
    }
    _jkLastRoot.copy(_jkRootPos);
  }

  if ((jkWasRagdoll && !isRagdoll) || rootJump) {
    resetJacketToRest();
  }
  jkWasRagdoll = isRagdoll;

  // The pinned shoulder rows move fully with the torso. The free cloth below
  // them is carried only partly by the body move (like air drag): the hem the
  // least, the cloth near the shoulders the most. When you stop or turn, the
  // cloth keeps its own motion from physics, so it swings freely and settles.
  if (_jkDelta.lengthSq() > 0) {
    const invDt = 1 / Math.max(dt, 0.0001);
    const rootSpeed = Math.sqrt(_jkDelta.lengthSq()) * invDt;
    const speedNorm = THREE.MathUtils.clamp(rootSpeed / 4.0, 0, 1);
    const followLow = THREE.MathUtils.lerp(0.42, 0.94, smoothstep(0.10, 0.80, speedNorm));

    for (let i = 0; i < JK_AZ; i++) {
      for (let j = 0; j < JK_ROW; j++) {
        let fAmt;
        if (jkPinned[i][j]) {
          fAmt = 1.0;
        } else {
          const yR = jkRingRestLocal[i][j].y;
          const shoulderT = smoothstep(-0.02, JACKET_SHOULDER_Y - 0.02, yR);
          fAmt = THREE.MathUtils.lerp(followLow * 0.45, 1.0, shoulderT);
        }
        _jkFollowDelta.copy(_jkDelta).multiplyScalar(fAmt);
        jkPos[i][j].add(_jkFollowDelta);
        jkPrev[i][j].add(_jkFollowDelta);
      }
    }
  }

  const hipsVsSpineZ = -spine.position.z;
  const hasHipShift = Math.abs(hipsVsSpineZ) > 1e-5;
  if (hasHipShift) {
    hips.getWorldQuaternion(_jkHipsQ);
    _jkFollowDir.set(0, 0, hipsVsSpineZ).applyQuaternion(_jkHipsQ);
  }

  for (let i = 0; i < JK_AZ; i++) {
    for (let j = 0; j < JK_ROW; j++) {
      // The jacket rest shape turns with the torso, so the cloth follows the upper body.
      bentJacketLocal(jkRingRestLocal[i][j], _jkWorldTmp).applyMatrix4(spine.matrixWorld);
      if (hasHipShift) {
        const yL = jkRingRestLocal[i][j].y;
        const follow = (1 - smoothstep(-0.06, 0.40, yL)) * smoothstep(0.16, 0.30, yL);
        _jkWorldTmp.addScaledVector(_jkFollowDir, follow);
      }
      jkRestWorld[i][j].copy(_jkWorldTmp);
    }
  }

  // Short sub-steps keep the cloth speed the same on fast and slow devices.
  const subSteps = Math.max(1, Math.min(2, Math.ceil(dt / 0.026)));
  const stepDt = Math.min(dt / subSteps, 0.025);

  for (let sub = 0; sub < subSteps; sub++) {
  const dt2 = stepDt * stepDt;

  let gx = 0, gy = -2.8 * dt2, gz = 0;
  if (isRagdoll) {
    spine.getWorldQuaternion(_jkSpineQ);
    _jkGravVec.set(0, -1, 0).applyQuaternion(_jkSpineQ);
    _jkGravVec.multiplyScalar(0.75);
    _jkGravVec.y -= 0.25;
    _jkGravVec.normalize().multiplyScalar(4.2);
    gx = _jkGravVec.x * dt2;
    gy = _jkGravVec.y * dt2;
    gz = _jkGravVec.z * dt2;
  }

  for (let i = 0; i < JK_AZ; i++) {
    for (let j = 0; j < JK_ROW; j++) {
      const p = jkPos[i][j];
      const pr = jkPrev[i][j];

      if (jkPinned[i][j]) {
        pr.copy(p);
        p.copy(jkRestWorld[i][j]);
        continue;
      }

      const tk = j / JK_V;
      // Light air drag: the hem swings freely, the cloth near the shoulders
      // is a little heavier so it does not flap.
      const damp = Math.pow(isRagdoll ? 0.92 : (0.90 + 0.03 * tk), stepDt * 60);

      const vx = (p.x - pr.x) * damp;
      const vy = (p.y - pr.y) * damp;
      const vz = (p.z - pr.z) * damp;

      pr.copy(p);

      p.x += vx + gx;
      p.y += vy + gy;
      p.z += vz + gz;

      if (!isFinite(p.x) || !isFinite(p.y) || !isFinite(p.z)) {
        p.copy(jkRestWorld[i][j]);
        pr.copy(jkRestWorld[i][j]);
      }
    }
  }

  spine.getWorldPosition(_jkSpinePos);
  _jkInvSpine.copy(spine.matrixWorld).invert();
  _jkInvHips.copy(hips.matrixWorld).invert();
  // The torso mesh breathes and squashes, so its capsule radius must follow
  // torso.scale.x. Spine scale is handled by the local-space conversion.
  const torsoR = (isRagdoll ? 0.186 : 0.180) * torso.scale.x;
  const pelvisR = isRagdoll ? 0.168 : 0.160;

  legL.hip.getWorldPosition(_jkLLegA);
  legL.knee.getWorldPosition(_jkLLegB);
  legR.hip.getWorldPosition(_jkRLegA);
  legR.knee.getWorldPosition(_jkRLegB);
  const thighR = isRagdoll ? 0.100 : 0.096;

  const ITERS = isRagdoll ? 6 : 12;

  for (let iter = 0; iter < ITERS; iter++) {
    for (let i = 0; i < JK_AZ; i++) {
      for (let j = 0; j < JK_ROW; j++) {
        if (jkPinned[i][j]) continue;
        const tk = j / JK_V;
        // Almost no shape hold: the jacket keeps its shape from the cloth
        // length constraints, not from being pulled to a fixed rest shape.
        // It is free to hang and sway. Only a tiny pull keeps the free rows
        // tidy right under the pinned shoulders.
        const shapeK = isRagdoll
          ? (0.004 + 0.02 * tk * tk)
          : (0.0008 + 0.012 * tk * tk);
        jkPos[i][j].lerp(jkRestWorld[i][j], shapeK);
      }
    }

    for (let i = 0; i < JK_AZ; i++) {
      for (let j = 0; j < JK_V; j++) {
        const pinA = jkPinned[i][j];
        const pinB = jkPinned[i][j + 1];
        if (pinA && pinB) continue;

        const pA = jkPos[i][j];
        const pB = jkPos[i][j + 1];
        _jkV1.subVectors(pB, pA);
        const distV = _jkV1.length();
        // Rest length follows the bent rest shape, so constraints and shape never fight.
        const restV = jkRestWorld[i][j].distanceTo(jkRestWorld[i][j + 1]);

        if (distV > 1e-5) {
          const diffV = (distV - restV) / distV;
          if (pinB) {
            pA.addScaledVector(_jkV1, diffV * 2);
          } else if (pinA) {
            pB.addScaledVector(_jkV1, -diffV * 2);
          } else {
            pA.addScaledVector(_jkV1, diffV * 0.5);
            pB.addScaledVector(_jkV1, -diffV * 0.5);
          }
        }
      }
    }

    for (let i = 0; i < JK_AZ - 1; i++) {
      for (let j = 0; j < JK_ROW; j++) {
        const pinA = jkPinned[i][j];
        const pinB = jkPinned[i + 1][j];
        if (pinA && pinB) continue;

        const hA = jkPos[i][j];
        const hB = jkPos[i + 1][j];
        _jkV2.subVectors(hB, hA);
        const distH = _jkV2.length();
        const restH = jkRestWorld[i][j].distanceTo(jkRestWorld[i + 1][j]);

        if (distH > 1e-5) {
          if (distH > restH * 1.005) {
            const corr = (distH - restH * 1.005) / distH * 0.5;
            if (pinA) {
              hB.addScaledVector(_jkV2, -corr * 2);
            } else if (pinB) {
              hA.addScaledVector(_jkV2, corr * 2);
            } else {
              hA.addScaledVector(_jkV2, corr);
              hB.addScaledVector(_jkV2, -corr);
            }
          } else if (distH < restH * 0.35) {
            const corr = (distH - restH * 0.35) / distH * 0.35;
            if (pinA) {
              hB.addScaledVector(_jkV2, -corr * 2);
            } else if (pinB) {
              hA.addScaledVector(_jkV2, corr * 2);
            } else {
              hA.addScaledVector(_jkV2, corr);
              hB.addScaledVector(_jkV2, -corr);
            }
          }
        }
      }
    }

    for (let i = 0; i < JK_AZ; i++) {
      for (let j = 0; j < JK_ROW; j++) {
        if (jkPinned[i][j]) continue;
        const p = jkPos[i][j];

        collideJacketCapsuleInFrame(p, _jkTorsoLocalA, _jkTorsoLocalB, torsoR, JACKET_Z_SCALE, _jkInvSpine, spine.matrixWorld);
        collideJacketCapsuleInFrame(p, _jkPelvisLocalA, _jkPelvisLocalB, pelvisR, JACKET_Z_SCALE, _jkInvHips, hips.matrixWorld);

        collideJacketCapsule(p, _jkLLegA, _jkLLegB, thighR, 1.0);
        collideJacketCapsule(p, _jkRLegA, _jkRLegB, thighR, 1.0);

        if (p.y < 0.015) p.y = 0.015;
      }
    }
  }
  } // end of sub-step loop

  for (let i = 0; i < JK_AZ; i++) {
    for (let j = 0; j < JK_ROW; j++) {
      _jkLocalTmp.copy(jkPos[i][j]).applyMatrix4(_jkInvSpine);
      const idx = i * JK_ROW + j;
      jkPosAttr.setXYZ(idx, _jkLocalTmp.x, _jkLocalTmp.y, _jkLocalTmp.z);
    }
  }

  jkPosAttr.needsUpdate = true;
  jacketMesh.geometry.computeVertexNormals();
  jacketMesh.geometry.computeBoundingSphere();
}

window.updatePlayerJacket = updatePlayerJacket;
window.resetPlayerJacket = function () {
  jkInit = false;
  jkHasLastRoot = false;
};

// ============ SOFT CLOTH SKIRT SIMULATION ============
const SKIRT_AZ = 84;
const SKIRT_V = 22;
const SKIRT_ROW = SKIRT_V + 1;
const SKIRT_K = 10;

const skPosAttr = npcSkirt.geometry.attributes.position;

const skBaseRestLocal = [];
for (let i = 0; i < SKIRT_AZ; i++) {
  skBaseRestLocal[i] = [];
  for (let j = 0; j < SKIRT_ROW; j++) {
    const idx = i * SKIRT_ROW + j;
    skBaseRestLocal[i][j] = new THREE.Vector3(
      skPosAttr.getX(idx),
      skPosAttr.getY(idx),
      skPosAttr.getZ(idx)
    );
  }
}

const skRestLocal = [];
const skRingRestLocal = [];
const skRestWorld = [];
const skPos = [];
const skPrev = [];
const skVertLen = [];
const skHorizLen = [];

let skInit = false;
let skWasRagdoll = false;
let skHasLastPelvis = false;

const _skV1 = new THREE.Vector3();
const _skV2 = new THREE.Vector3();
const _skV3 = new THREE.Vector3();
const _skV4 = new THREE.Vector3();
const _skPelvis = new THREE.Vector3();
const _skLastPelvis = new THREE.Vector3();
const _skDelta = new THREE.Vector3();
const _skFollowDelta = new THREE.Vector3();
const _skLHip = new THREE.Vector3();
const _skLKnee = new THREE.Vector3();
const _skLAnkle = new THREE.Vector3();
const _skRHip = new THREE.Vector3();
const _skRKnee = new THREE.Vector3();
const _skRAnkle = new THREE.Vector3();
const _skWorldTmp = new THREE.Vector3();
const _skLocalTmp = new THREE.Vector3();
const _skInvHips = new THREE.Matrix4();
const _skSpinePos = new THREE.Vector3();
const _skHipsQ = new THREE.Quaternion();
const _skGravVec = new THREE.Vector3();
const _skHangM = new THREE.Matrix4();
// Pelvis radius by height: npcPelvisPts are [radius, y], so swap the axes.
const skPelvisKeys = npcPelvisPts.map(p => [p[1], p[0]]).sort((a, b) => a[0] - b[0]);

// Skirt rest shape:
// - the waist band follows the pelvis and sits tight on her hips and waist;
// - the cloth over the hips follows the pelvis, so it goes over her butt;
// - the lower cloth hangs down under gravity (a vertical frame at the hips).
function computeSkirtRest() {
  _skHangM.copy(npcRig.matrixWorld);
  _skHangM.setPosition(_skPelvis);
  for (let i = 0; i < SKIRT_AZ; i++) {
    for (let k = 0; k < SKIRT_K; k++) {
      const rl = skRingRestLocal[i][k];
      const wHang = 1 - smoothstep(-0.02, 0.10, rl.y);
      const wTight = smoothstep(0.06, 0.14, rl.y);
      const tight = 1 - 0.35 * wTight;
      _skWorldTmp.set(rl.x * tight, rl.y, rl.z * tight).applyMatrix4(npcHips.matrixWorld);
      skRestWorld[i][k].copy(_skWorldTmp);
      _skWorldTmp.copy(rl).applyMatrix4(_skHangM);
      skRestWorld[i][k].lerp(_skWorldTmp, wHang);
    }
  }
}

function initSkirtSim() {
  npc.updateMatrixWorld(true);

  skRestLocal.length = 0;
  skRingRestLocal.length = 0;
  skRestWorld.length = 0;
  skPos.length = 0;
  skPrev.length = 0;
  skVertLen.length = 0;
  skHorizLen.length = 0;

  for (let i = 0; i < SKIRT_AZ; i++) {
    skRestLocal[i] = [];
    for (let j = 0; j < SKIRT_ROW; j++) {
      skRestLocal[i][j] = skBaseRestLocal[i][j].clone();
    }

    const ringLocal = [];
    const restWorldArr = [];
    const pArr = [];
    const prArr = [];

    for (let k = 0; k < SKIRT_K; k++) {
      const v = k / (SKIRT_K - 1);
      const j = Math.round(v * SKIRT_V);
      const rl = skRestLocal[i][j].clone();
      const rw = npcHips.localToWorld(rl.clone());

      ringLocal.push(rl);
      restWorldArr.push(rw.clone());
      pArr.push(rw.clone());
      prArr.push(rw.clone());
    }

    skRingRestLocal[i] = ringLocal;
    skRestWorld[i] = restWorldArr;
    skPos[i] = pArr;
    skPrev[i] = prArr;
  }

  for (let i = 0; i < SKIRT_AZ; i++) {
    const iNext = (i + 1) % SKIRT_AZ;
    skVertLen[i] = [];
    skHorizLen[i] = [];

    for (let k = 0; k < SKIRT_K - 1; k++) {
      skVertLen[i][k] = skPos[i][k].distanceTo(skPos[i][k + 1]);
      skHorizLen[i][k] = skPos[i][k].distanceTo(skPos[iNext][k]);
    }
  }

  npcHips.getWorldPosition(_skPelvis);
  _skLastPelvis.copy(_skPelvis);
  computeSkirtRest();
  for (let i = 0; i < SKIRT_AZ; i++) {
    for (let k = 0; k < SKIRT_K; k++) {
      skPos[i][k].copy(skRestWorld[i][k]);
      skPrev[i][k].copy(skRestWorld[i][k]);
    }
  }
  skHasLastPelvis = true;
  skInit = true;
}

function resetSkirtToRest() {
  npc.updateMatrixWorld(true);
  computeSkirtRest();
  for (let i = 0; i < SKIRT_AZ; i++) {
    for (let k = 0; k < SKIRT_K; k++) {
      skPos[i][k].copy(skRestWorld[i][k]);
      skPrev[i][k].copy(skRestWorld[i][k]);
    }
  }
}

function collideSkirtCapsule(p, a, b, radius) {
  _skV1.subVectors(b, a);
  _skV2.subVectors(p, a);
  const lenSq = _skV1.lengthSq();
  let t = lenSq > 1e-8 ? _skV2.dot(_skV1) / lenSq : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;

  _skV3.copy(a).addScaledVector(_skV1, t);
  _skV4.subVectors(p, _skV3);
  const distSq = _skV4.lengthSq();

  if (distSq < radius * radius) {
    const dist = Math.sqrt(distSq);
    if (dist > 1e-5) {
      _skV4.multiplyScalar((radius - dist) / dist);
      p.add(_skV4);
    } else {
      _skV4.subVectors(p, _skPelvis);
      _skV4.y = 0;
      if (_skV4.lengthSq() < 1e-6) _skV4.set(1, 0, 0);
      _skV4.normalize().multiplyScalar(radius);
      p.copy(_skV3).add(_skV4);
    }
  }
}

// ============ SOFT JIGGLY BREAST PHYSICS ============
const boobStates = [
  { mesh: npcBoobL, base: npcBoobBaseL, baseRotX: -0.05, baseRotY:  0.14, baseRotZ: -0.05, off: new THREE.Vector3(), vel: new THREE.Vector3(), side: -1 },
  { mesh: npcBoobR, base: npcBoobBaseR, baseRotX: -0.05, baseRotY: -0.14, baseRotZ:  0.05, off: new THREE.Vector3(), vel: new THREE.Vector3(), side:  1 }
];

const _boobPosPrev = new THREE.Vector3();
const _boobPosNow = new THREE.Vector3();
const _boobVelPrev = new THREE.Vector3();
const _boobVelNow = new THREE.Vector3();
const _boobAcc = new THREE.Vector3();
const _boobAccSmooth = new THREE.Vector3();
const _boobAccLocal = new THREE.Vector3();
const _boobQ = new THREE.Quaternion();
const _boobInvQ = new THREE.Quaternion();
const _boobGravLocal = new THREE.Vector3();
const _boobForce = new THREE.Vector3();
let boobInit = false;

function updateNpcBoobs(dt) {
  if (!boobInit) {
    npcChest.getWorldPosition(_boobPosPrev);
    _boobVelPrev.set(0, 0, 0);
    _boobAccSmooth.set(0, 0, 0);
    boobInit = true;
    return;
  }

  const safeDt = Math.max(dt, 0.001);
  const stepDt = Math.min(dt, 0.033);

  npcChest.getWorldPosition(_boobPosNow);
  _boobVelNow.subVectors(_boobPosNow, _boobPosPrev).divideScalar(safeDt);
  _boobPosPrev.copy(_boobPosNow);

  if (_boobVelNow.length() > 14) _boobVelNow.setLength(14);

  _boobAcc.subVectors(_boobVelNow, _boobVelPrev).divideScalar(safeDt);
  _boobVelPrev.copy(_boobVelNow);

  if (_boobAcc.length() > 95) _boobAcc.setLength(95);

  const smooth = 1 - Math.exp(-stepDt * 22);
  _boobAccSmooth.lerp(_boobAcc, smooth);

  npcChest.getWorldQuaternion(_boobQ);
  _boobInvQ.copy(_boobQ).invert();

  _boobAccLocal.copy(_boobAccSmooth).applyQuaternion(_boobInvQ);
  _boobGravLocal.set(0, -1, 0).applyQuaternion(_boobInvQ);

  const isRagdoll = !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive() && !(window.Ragdoll.npcIsLuna && window.Ragdoll.npcIsLuna()) && !(window.Ragdoll.npcIsMia && window.Ragdoll.npcIsMia()));

  const springK = isRagdoll ? 44 : 52;
  const damping = isRagdoll ? 4.2 : 5.0;
  const accGain = 1.10;
  const sagAcc = isRagdoll ? 1.6 : 0.7;

  const steps = 3;
  const h = stepDt / steps;

  for (const b of boobStates) {
    _boobForce.copy(_boobAccLocal).multiplyScalar(-accGain)
      .addScaledVector(_boobGravLocal, sagAcc);

    for (let s = 0; s < steps; s++) {
      b.vel.x += (-springK * b.off.x - damping * b.vel.x + _boobForce.x) * h;
      b.vel.y += (-springK * b.off.y - damping * b.vel.y + _boobForce.y) * h;
      b.vel.z += (-springK * b.off.z - damping * b.vel.z + _boobForce.z) * h;
      b.off.addScaledVector(b.vel, h);
    }

    if (!isFinite(b.off.x) || !isFinite(b.off.y) || !isFinite(b.off.z) ||
        !isFinite(b.vel.x) || !isFinite(b.vel.y) || !isFinite(b.vel.z)) {
      b.off.set(0, 0, 0);
      b.vel.set(0, 0, 0);
    }

    const maxOff = 0.042;
    if (b.off.lengthSq() > maxOff * maxOff) {
      b.off.setLength(maxOff);
    }

    b.mesh.position.copy(b.base);
    b.mesh.position.x += b.off.x * 0.6;
    b.mesh.position.y += b.off.y * 0.8;
    b.mesh.position.z += b.off.z * 0.2;

    b.mesh.rotation.x = b.baseRotX + THREE.MathUtils.clamp(-b.off.y * 8, -0.25, 0.25);
    b.mesh.rotation.y = b.baseRotY + THREE.MathUtils.clamp(b.side * b.off.x * 5, -0.15, 0.15);
    b.mesh.rotation.z = b.baseRotZ + THREE.MathUtils.clamp(b.side * b.off.x * 6, -0.20, 0.20);
  }
}

// ============ SOFT JIGGLY BUTT PHYSICS ============
const buttStates = [
  { mesh: npcButtL, base: npcButtBaseL, baseRotX: 0, baseRotY: 0, baseRotZ: 0, off: new THREE.Vector3(), vel: new THREE.Vector3(), side: -1 },
  { mesh: npcButtR, base: npcButtBaseR, baseRotX: 0, baseRotY: 0, baseRotZ: 0, off: new THREE.Vector3(), vel: new THREE.Vector3(), side:  1 }
];

const _buttPosPrev = new THREE.Vector3();
const _buttPosNow = new THREE.Vector3();
const _buttVelPrev = new THREE.Vector3();
const _buttVelNow = new THREE.Vector3();
const _buttAcc = new THREE.Vector3();
const _buttAccSmooth = new THREE.Vector3();
const _buttAccLocal = new THREE.Vector3();
const _buttQ = new THREE.Quaternion();
const _buttInvQ = new THREE.Quaternion();
const _buttGravLocal = new THREE.Vector3();
const _buttForce = new THREE.Vector3();
let buttInit = false;

function updateNpcButt(dt) {
  if (!buttInit) {
    npcHips.getWorldPosition(_buttPosPrev);
    _buttVelPrev.set(0, 0, 0);
    _buttAccSmooth.set(0, 0, 0);
    buttInit = true;
    return;
  }

  const safeDt = Math.max(dt, 0.001);
  const stepDt = Math.min(dt, 0.033);

  npcHips.getWorldPosition(_buttPosNow);
  _buttVelNow.subVectors(_buttPosNow, _buttPosPrev).divideScalar(safeDt);
  _buttPosPrev.copy(_buttPosNow);

  if (_buttVelNow.length() > 14) _buttVelNow.setLength(14);

  _buttAcc.subVectors(_buttVelNow, _buttVelPrev).divideScalar(safeDt);
  _buttVelPrev.copy(_buttVelNow);

  if (_buttAcc.length() > 95) _buttAcc.setLength(95);

  const smooth = 1 - Math.exp(-stepDt * 22);
  _buttAccSmooth.lerp(_buttAcc, smooth);

  npcHips.getWorldQuaternion(_buttQ);
  _buttInvQ.copy(_buttQ).invert();

  _buttAccLocal.copy(_buttAccSmooth).applyQuaternion(_buttInvQ);
  _buttGravLocal.set(0, -1, 0).applyQuaternion(_buttInvQ);

  const isRagdoll = !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive() && !(window.Ragdoll.npcIsLuna && window.Ragdoll.npcIsLuna()) && !(window.Ragdoll.npcIsMia && window.Ragdoll.npcIsMia()));

  // A little heavier and slower than the chest: soft, bouncy cheeks.
  const springK = isRagdoll ? 38 : 44;
  const damping = isRagdoll ? 3.4 : 4.0;
  const accGain = 1.10;
  const sagAcc = isRagdoll ? 1.4 : 0.6;

  const steps = 3;
  const h = stepDt / steps;

  for (const b of buttStates) {
    _buttForce.copy(_buttAccLocal).multiplyScalar(-accGain)
      .addScaledVector(_buttGravLocal, sagAcc);

    for (let s = 0; s < steps; s++) {
      b.vel.x += (-springK * b.off.x - damping * b.vel.x + _buttForce.x) * h;
      b.vel.y += (-springK * b.off.y - damping * b.vel.y + _buttForce.y) * h;
      b.vel.z += (-springK * b.off.z - damping * b.vel.z + _buttForce.z) * h;
      b.off.addScaledVector(b.vel, h);
    }

    if (!isFinite(b.off.x) || !isFinite(b.off.y) || !isFinite(b.off.z) ||
        !isFinite(b.vel.x) || !isFinite(b.vel.y) || !isFinite(b.vel.z)) {
      b.off.set(0, 0, 0);
      b.vel.set(0, 0, 0);
    }

    const maxOff = 0.044;
    if (b.off.lengthSq() > maxOff * maxOff) {
      b.off.setLength(maxOff);
    }

    b.mesh.position.copy(b.base);
    b.mesh.position.x += b.off.x * 0.40;
    b.mesh.position.y += b.off.y * 0.75;
    b.mesh.position.z += b.off.z * 0.55;

    b.mesh.rotation.x = b.baseRotX + THREE.MathUtils.clamp(b.off.y * 6.0, -0.22, 0.22);
    b.mesh.rotation.y = b.baseRotY + THREE.MathUtils.clamp(b.side * b.off.x * 4.0, -0.12, 0.12);
    b.mesh.rotation.z = b.baseRotZ + THREE.MathUtils.clamp(b.side * b.off.x * 5.0, -0.16, 0.16);
  }
}

// ============ THICK & FLUFFY HAIR PHYSICS (STIFFER) ============
const HAIR_AZ = 96;
const HAIR_K = 20;
const HAIR_GEO_AZ = 144;
const HAIR_GEO_V = 52;
const HAIR_GEO_ROW = HAIR_GEO_V + 1;

const hairPosAttr = npcHairMesh.geometry.attributes.position;
const innerHairPosAttr = npcHairInnerMesh.geometry.attributes.position;

const hairRestLocal = [];
const hairRingRestLocal = [];
const hairRestWorld = [];
const hairPos = [];
const hairPrev = [];
const hairVertLen = [];
const hairHorizLen = [];
const hairPinned = [];
const hairRootW = [];

// Scalp lock: rows above PIN_Y move fully with the head tilt.
// Rows below LOOSE_Y hang in the yaw-only frame. In between, the rest frame
// blends smoothly so the top of the hair cannot fight the tilt and shake.
const HAIR_PIN_Y = 0.04;
const HAIR_LOOSE_Y = -0.09;

let hairInit = false;
let hairWasRagdoll = false;
let hairHasLastHead = false;

const _hairV1 = new THREE.Vector3();
const _hairV2 = new THREE.Vector3();
const _hairV3 = new THREE.Vector3();
const _hairV4 = new THREE.Vector3();
const _hairHeadPos = new THREE.Vector3();
const _hairLastHeadPos = new THREE.Vector3();
const _hairSpineA = new THREE.Vector3();
const _hairSpineB = new THREE.Vector3();
const _hairArmLS = new THREE.Vector3();
const _hairArmLE = new THREE.Vector3();
const _hairArmLW = new THREE.Vector3();
const _hairArmRS = new THREE.Vector3();
const _hairArmRE = new THREE.Vector3();
const _hairArmRW = new THREE.Vector3();
const _hairWorldTmp1 = new THREE.Vector3();
const _hairWorldTmp2 = new THREE.Vector3();
const _hairWorldTmp = new THREE.Vector3();
const _hairLocalTmp = new THREE.Vector3();
const _hairInvHead = new THREE.Matrix4();
const _hairQ = new THREE.Quaternion();
const _hairGravVec = new THREE.Vector3();
const _hairRestM = new THREE.Matrix4();
const _hairHeadRestM = new THREE.Matrix4();
const _hairYawQ = new THREE.Quaternion();
const _hairFwdTmp = new THREE.Vector3();
const _hairUpAxis = new THREE.Vector3(0, 1, 0);

// Hair rest frame: head position and facing (yaw) only, no head tilt.
// This keeps the hair hanging down her back when her head tilts up or forward.
function getHairRestMatrix(out, isRagdoll) {
  if (isRagdoll) {
    out.copy(npcHeadGroup.matrixWorld);
    return out;
  }
  npcHeadGroup.getWorldQuaternion(_hairQ);
  _hairFwdTmp.set(0, 0, 1).applyQuaternion(_hairQ);
  const yaw = Math.atan2(_hairFwdTmp.x, _hairFwdTmp.z);
  _hairYawQ.setFromAxisAngle(_hairUpAxis, yaw);
  out.makeRotationFromQuaternion(_hairYawQ);
  out.setPosition(_hairHeadPos);
  return out;
}

function initHairSim() {
  npc.updateMatrixWorld(true);

  hairRestLocal.length = 0;
  hairRingRestLocal.length = 0;
  hairRestWorld.length = 0;
  hairPos.length = 0;
  hairPrev.length = 0;
  hairVertLen.length = 0;
  hairHorizLen.length = 0;
  hairPinned.length = 0;
  hairRootW.length = 0;

  for (let si = 0; si < HAIR_AZ; si++) {
    const gi = Math.round((si / HAIR_AZ) * HAIR_GEO_AZ) % HAIR_GEO_AZ;

    hairRestLocal[si] = [];
    hairRingRestLocal[si] = [];
    hairRestWorld[si] = [];
    hairPos[si] = [];
    hairPrev[si] = [];
    hairPinned[si] = [];
    hairRootW[si] = [];

    for (let k = 0; k < HAIR_K; k++) {
      const v = k / (HAIR_K - 1);
      const gj = Math.round(v * HAIR_GEO_V);
      const idx = gi * HAIR_GEO_ROW + gj;

      const rl = new THREE.Vector3(
        hairPosAttr.getX(idx),
        hairPosAttr.getY(idx),
        hairPosAttr.getZ(idx)
      );
      const rw = npcHeadGroup.localToWorld(rl.clone());

      hairRestLocal[si][k] = rl;
      hairRingRestLocal[si][k] = rl.clone();
      hairRestWorld[si][k] = rw.clone();
      hairPos[si][k] = rw.clone();
      hairPrev[si][k] = rw.clone();
      hairPinned[si][k] = rl.y >= HAIR_PIN_Y;
      const w = (rl.y - HAIR_LOOSE_Y) / (HAIR_PIN_Y - HAIR_LOOSE_Y);
      hairRootW[si][k] = w < 0 ? 0 : (w > 1 ? 1 : w);
    }
  }

  for (let si = 0; si < HAIR_AZ; si++) {
    const siNext = (si + 1) % HAIR_AZ;
    hairVertLen[si] = [];
    hairHorizLen[si] = [];

    for (let k = 0; k < HAIR_K - 1; k++) {
      hairVertLen[si][k] = hairPos[si][k].distanceTo(hairPos[si][k + 1]);
      hairHorizLen[si][k] = hairPos[si][k].distanceTo(hairPos[siNext][k]);
    }
  }

  npcHeadGroup.getWorldPosition(_hairLastHeadPos);
  hairHasLastHead = true;
  hairInit = true;
}

// Rest positions: blend from the hanging (yaw-only) frame at the tips to the
// full head frame at the scalp. The blend is smooth over several rows.
function buildHairRestPositions() {
  _hairHeadRestM.copy(npcHeadGroup.matrixWorld);
  for (let si = 0; si < HAIR_AZ; si++) {
    for (let k = 0; k < HAIR_K; k++) {
      _hairWorldTmp1.copy(hairRingRestLocal[si][k]).applyMatrix4(_hairRestM);
      _hairWorldTmp2.copy(hairRingRestLocal[si][k]).applyMatrix4(_hairHeadRestM);
      hairRestWorld[si][k].copy(_hairWorldTmp1).lerp(_hairWorldTmp2, hairRootW[si][k]);
    }
  }
}

function resetHairToRest() {
  npc.updateMatrixWorld(true);
  npcHeadGroup.getWorldPosition(_hairHeadPos);
  const isRagdoll = !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive() && !(window.Ragdoll.npcIsLuna && window.Ragdoll.npcIsLuna()) && !(window.Ragdoll.npcIsMia && window.Ragdoll.npcIsMia()));
  getHairRestMatrix(_hairRestM, isRagdoll);
  buildHairRestPositions();
  for (let si = 0; si < HAIR_AZ; si++) {
    for (let k = 0; k < HAIR_K; k++) {
      hairPos[si][k].copy(hairRestWorld[si][k]);
      hairPrev[si][k].copy(hairRestWorld[si][k]);
    }
  }
}

function collideHairCapsule(p, a, b, radius) {
  _hairV1.subVectors(b, a);
  _hairV2.subVectors(p, a);
  const lenSq = _hairV1.lengthSq();
  let t = lenSq > 1e-8 ? _hairV2.dot(_hairV1) / lenSq : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;

  _hairV3.copy(a).addScaledVector(_hairV1, t);
  _hairV4.subVectors(p, _hairV3);
  const distSq = _hairV4.lengthSq();

  if (distSq < radius * radius) {
    const dist = Math.sqrt(distSq);
    if (dist > 1e-5) {
      _hairV4.multiplyScalar((radius - dist) / dist);
      p.add(_hairV4);
    } else {
      _hairV4.copy(p).sub(_hairHeadPos);
      _hairV4.y = 0;
      if (_hairV4.lengthSq() < 1e-6) _hairV4.set(1, 0, 0);
      _hairV4.normalize().multiplyScalar(radius);
      p.copy(_hairV3).add(_hairV4);
    }
  }
}

function updateNpcHair(dt) {
  if (!hairInit) initHairSim();

  npc.updateMatrixWorld(true);

  const isRagdoll = !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive() && !(window.Ragdoll.npcIsLuna && window.Ragdoll.npcIsLuna()) && !(window.Ragdoll.npcIsMia && window.Ragdoll.npcIsMia()));

  npcHeadGroup.getWorldPosition(_hairHeadPos);

  let headJump = false;
  if (!hairHasLastHead) {
    _hairLastHeadPos.copy(_hairHeadPos);
    hairHasLastHead = true;
  } else {
    headJump = _hairHeadPos.distanceTo(_hairLastHeadPos) > 0.35;
    _hairLastHeadPos.copy(_hairHeadPos);
  }

  if ((hairWasRagdoll && !isRagdoll) || headJump) {
    resetHairToRest();
  }
  hairWasRagdoll = isRagdoll;

  getHairRestMatrix(_hairRestM, isRagdoll);
  buildHairRestPositions();

  const stepDt = Math.min(dt, 0.033);
  const dt2 = stepDt * stepDt;

  let hgx = 0, hgy = -2.0 * dt2, hgz = 0;
  if (isRagdoll) {
    npcHeadGroup.getWorldQuaternion(_hairQ);
    _hairGravVec.set(0, -1, 0).applyQuaternion(_hairQ);
    _hairGravVec.multiplyScalar(0.75);
    _hairGravVec.y -= 0.25;
    _hairGravVec.normalize().multiplyScalar(4.2);
    hgx = _hairGravVec.x * dt2;
    hgy = _hairGravVec.y * dt2;
    hgz = _hairGravVec.z * dt2;
  }

  for (let si = 0; si < HAIR_AZ; si++) {
    for (let k = 0; k < HAIR_K; k++) {
      const p = hairPos[si][k];
      const pr = hairPrev[si][k];

      if (hairPinned[si][k]) {
        pr.copy(p);
        p.copy(hairRestWorld[si][k]);
        continue;
      }

      const tk = k / (HAIR_K - 1);
      const damp = isRagdoll ? 0.88 : (0.84 + 0.05 * tk);

      const vx = (p.x - pr.x) * damp;
      const vy = (p.y - pr.y) * damp;
      const vz = (p.z - pr.z) * damp;

      pr.copy(p);

      p.x += vx + hgx;
      p.y += vy + hgy;
      p.z += vz + hgz;

      if (!isFinite(p.x) || !isFinite(p.y) || !isFinite(p.z)) {
        p.copy(hairRestWorld[si][k]);
        pr.copy(hairRestWorld[si][k]);
      }
    }
  }

  const headR = 0.172;
  npcSpine.localToWorld(_hairSpineA.set(0, 0.08, 0));
  npcSpine.localToWorld(_hairSpineB.set(0, 0.40, 0));
  const torsoR = 0.145;
  npcArmL.shoulder.getWorldPosition(_hairArmLS);
  npcArmL.elbow.getWorldPosition(_hairArmLE);
  npcArmL.wrist.getWorldPosition(_hairArmLW);
  npcArmR.shoulder.getWorldPosition(_hairArmRS);
  npcArmR.elbow.getWorldPosition(_hairArmRE);
  npcArmR.wrist.getWorldPosition(_hairArmRW);
  const armUpperR = 0.060;
  const armLowerR = 0.048;

  const ITERS = 5;
  for (let iter = 0; iter < ITERS; iter++) {
    for (let si = 0; si < HAIR_AZ; si++) {
      for (let k = 0; k < HAIR_K; k++) {
        if (hairPinned[si][k]) continue;
        const tk = k / (HAIR_K - 1);
        const shapeK = isRagdoll
          ? (0.018 + 0.085 * tk * tk)
          : (0.012 + 0.075 * tk * tk);
        hairPos[si][k].lerp(hairRestWorld[si][k], shapeK);
      }
    }

    for (let si = 0; si < HAIR_AZ; si++) {
      for (let k = 0; k < HAIR_K - 1; k++) {
        const pinA = hairPinned[si][k];
        const pinB = hairPinned[si][k + 1];
        if (pinA && pinB) continue;

        const pA = hairPos[si][k];
        const pB = hairPos[si][k + 1];
        _hairV1.subVectors(pB, pA);
        const distV = _hairV1.length();
        const restV = hairVertLen[si][k];

        if (distV > 1e-5) {
          const diffV = (distV - restV) / distV;
          if (pinB) {
            // Move only the free point by the full error. Adding 2x overshoots
            // and makes the top hair rows shake.
            pA.addScaledVector(_hairV1, diffV);
          } else if (pinA) {
            pB.addScaledVector(_hairV1, -diffV);
          } else {
            pA.addScaledVector(_hairV1, diffV * 0.5);
            pB.addScaledVector(_hairV1, -diffV * 0.5);
          }
        }
      }
    }

    for (let si = 0; si < HAIR_AZ; si++) {
      const siNext = (si + 1) % HAIR_AZ;

      for (let k = 0; k < HAIR_K - 1; k++) {
        const pinA = hairPinned[si][k];
        const pinB = hairPinned[siNext][k];
        if (pinA && pinB) continue;

        const hA = hairPos[si][k];
        const hB = hairPos[siNext][k];
        _hairV2.subVectors(hB, hA);
        const distH = _hairV2.length();
        const restH = hairHorizLen[si][k];

        if (distH > 1e-5) {
          if (distH > restH * 1.05) {
            const corr = (distH - restH * 1.05) / distH * 0.5;
            if (pinA) {
              hB.addScaledVector(_hairV2, -corr * 2);
            } else if (pinB) {
              hA.addScaledVector(_hairV2, corr * 2);
            } else {
              hA.addScaledVector(_hairV2, corr);
              hB.addScaledVector(_hairV2, -corr);
            }
          } else if (distH < restH * 0.35) {
            const corr = (distH - restH * 0.35) / distH * 0.35;
            if (pinA) {
              hB.addScaledVector(_hairV2, -corr * 2);
            } else if (pinB) {
              hA.addScaledVector(_hairV2, corr * 2);
            } else {
              hA.addScaledVector(_hairV2, corr);
              hB.addScaledVector(_hairV2, -corr);
            }
          }
        }
      }
    }

    for (let si = 0; si < HAIR_AZ; si++) {
      for (let k = 0; k < HAIR_K; k++) {
        if (hairPinned[si][k]) continue;
        const p = hairPos[si][k];

        _hairV1.subVectors(p, _hairHeadPos);
        const dHead = _hairV1.length();
        if (dHead < headR && dHead > 1e-5) {
          p.addScaledVector(_hairV1, (headR - dHead) / dHead);
        } else if (dHead <= 1e-5) {
          p.z += headR;
        }

        collideHairCapsule(p, _hairSpineA, _hairSpineB, torsoR);
        collideHairCapsule(p, _hairArmLS, _hairArmLE, armUpperR);
        collideHairCapsule(p, _hairArmLE, _hairArmLW, armLowerR);
        collideHairCapsule(p, _hairArmRS, _hairArmRE, armUpperR);
        collideHairCapsule(p, _hairArmRE, _hairArmRW, armLowerR);

        if (p.y < 0.02) p.y = 0.02;
      }
    }
  }

  _hairInvHead.copy(npcHeadGroup.matrixWorld).invert();

  for (let i = 0; i < HAIR_GEO_AZ; i++) {
    const sf = (i / HAIR_GEO_AZ) * HAIR_AZ;
    const s0 = Math.floor(sf) % HAIR_AZ;
    const s1 = (s0 + 1) % HAIR_AZ;
    const af = sf - Math.floor(sf);

    for (let j = 0; j < HAIR_GEO_ROW; j++) {
      const v = j / HAIR_GEO_V;
      const kf = v * (HAIR_K - 1);
      let k0 = Math.floor(kf);
      if (k0 >= HAIR_K - 1) k0 = HAIR_K - 2;
      const k1 = k0 + 1;
      const kff = kf - k0;

      _hairWorldTmp1.copy(hairPos[s0][k0]).lerp(hairPos[s1][k0], af);
      _hairWorldTmp2.copy(hairPos[s0][k1]).lerp(hairPos[s1][k1], af);
      _hairWorldTmp.copy(_hairWorldTmp1).lerp(_hairWorldTmp2, kff);

      _hairLocalTmp.copy(_hairWorldTmp).applyMatrix4(_hairInvHead);

      const idx = i * HAIR_GEO_ROW + j;
      hairPosAttr.setXYZ(idx, _hairLocalTmp.x, _hairLocalTmp.y, _hairLocalTmp.z);

      const thick = 0.93;
      innerHairPosAttr.setXYZ(
        idx,
        _hairLocalTmp.x * thick,
        _hairLocalTmp.y,
        _hairLocalTmp.z * thick
      );
    }
  }

  hairPosAttr.needsUpdate = true;
  innerHairPosAttr.needsUpdate = true;
  npcHairMesh.geometry.computeVertexNormals();
  npcHairInnerMesh.geometry.computeVertexNormals();
}

function updateNpcSkirt(dt) {
  // Chloe's skirt mesh is hidden, so skip the cloth sim and only update
  // her chest, butt and hair. This saves a lot of work every frame.
  if (!npcSkirt.visible) {
    skHasLastPelvis = false;
    updateNpcBoobs(dt);
    updateNpcButt(dt);
    updateNpcHair(dt);
    return;
  }

  if (!skInit) initSkirtSim();

  npc.updateMatrixWorld(true);

  const isRagdoll = !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive() && !(window.Ragdoll.npcIsLuna && window.Ragdoll.npcIsLuna()) && !(window.Ragdoll.npcIsMia && window.Ragdoll.npcIsMia()));

  npcHips.getWorldPosition(_skPelvis);

  let pelvisJump = false;
  _skDelta.set(0, 0, 0);
  if (!skHasLastPelvis) {
    _skLastPelvis.copy(_skPelvis);
    skHasLastPelvis = true;
  } else {
    pelvisJump = _skPelvis.distanceTo(_skLastPelvis) > 0.35;
    if (!pelvisJump && !isRagdoll && skInit) {
      _skDelta.subVectors(_skPelvis, _skLastPelvis);
    }
    _skLastPelvis.copy(_skPelvis);
  }

  if ((skWasRagdoll && !isRagdoll) || pelvisJump) {
    resetSkirtToRest();
  }
  skWasRagdoll = isRagdoll;

  if (_skDelta.lengthSq() > 0) {
    const invDt = 1 / Math.max(dt, 0.0001);
    const pelvisSpeed = Math.sqrt(_skDelta.lengthSq()) * invDt;
    const speedNorm = THREE.MathUtils.clamp(pelvisSpeed / 4.0, 0, 1);
    const followAmt = THREE.MathUtils.lerp(0.62, 0.96, smoothstep(0.12, 0.85, speedNorm));

    for (let i = 0; i < SKIRT_AZ; i++) {
      for (let k = 0; k < SKIRT_K; k++) {
        const tk = k / (SKIRT_K - 1);
        const topStiff = smoothstep(0.42, 0.86, tk);
        const fAmt = THREE.MathUtils.lerp(followAmt, 1.0, topStiff);
        skPos[i][k].addScaledVector(_skDelta, fAmt);
        skPrev[i][k].addScaledVector(_skDelta, fAmt);
      }
    }
  }

  computeSkirtRest();

  const stepDt = Math.min(dt, 0.033);
  const dt2 = stepDt * stepDt;

  let gx = 0, gy = -2.2 * dt2, gz = 0;
  if (isRagdoll) {
    npcHips.getWorldQuaternion(_skHipsQ);
    _skGravVec.set(0, -1, 0).applyQuaternion(_skHipsQ);
    _skGravVec.multiplyScalar(0.75);
    _skGravVec.y -= 0.25;
    _skGravVec.normalize().multiplyScalar(4.2);
    gx = _skGravVec.x * dt2;
    gy = _skGravVec.y * dt2;
    gz = _skGravVec.z * dt2;
  }

  for (let i = 0; i < SKIRT_AZ; i++) {
    const waistW = skRestWorld[i][SKIRT_K - 1];
    skPrev[i][SKIRT_K - 1].copy(skPos[i][SKIRT_K - 1]);
    skPos[i][SKIRT_K - 1].copy(waistW);

    for (let k = 0; k < SKIRT_K - 1; k++) {
      const p = skPos[i][k];
      const pr = skPrev[i][k];

      const tk = k / (SKIRT_K - 1);
      const damp = isRagdoll ? 0.90 : (0.83 + 0.11 * tk);
      const vx = (p.x - pr.x) * damp;
      const vy = (p.y - pr.y) * damp;
      const vz = (p.z - pr.z) * damp;

      pr.copy(p);

      p.x += vx + gx;
      p.y += vy + gy;
      p.z += vz + gz;

      if (!isFinite(p.x) || !isFinite(p.y) || !isFinite(p.z)) {
        p.copy(waistW);
        pr.copy(waistW);
      }
    }
  }

  npcLegL.hip.getWorldPosition(_skLHip);
  npcLegL.knee.getWorldPosition(_skLKnee);
  npcLegL.ankle.getWorldPosition(_skLAnkle);
  npcLegR.hip.getWorldPosition(_skRHip);
  npcLegR.knee.getWorldPosition(_skRKnee);
  npcLegR.ankle.getWorldPosition(_skRAnkle);

  _skInvHips.copy(npcHips.matrixWorld).invert();

  const ITERS = isRagdoll ? 6 : 4;
  for (let iter = 0; iter < ITERS; iter++) {
    for (let i = 0; i < SKIRT_AZ; i++) {
      for (let k = 0; k < SKIRT_K - 1; k++) {
        const tk = k / (SKIRT_K - 1);
        const baseShapeK = isRagdoll
          ? (0.012 + 0.06 * tk * tk)
          : (0.0015 + 0.03 * tk * tk);

        const topStiff = smoothstep(0.42, 0.86, tk);
        const shapeK = THREE.MathUtils.lerp(baseShapeK, isRagdoll ? 0.35 : 0.55, topStiff * topStiff);

        skPos[i][k].lerp(skRestWorld[i][k], shapeK);
      }
    }

    for (let i = 0; i < SKIRT_AZ; i++) {
      const iNext = (i + 1) % SKIRT_AZ;

      for (let k = 0; k < SKIRT_K - 1; k++) {
        const pA = skPos[i][k];
        const pB = skPos[i][k + 1];
        _skV1.subVectors(pB, pA);
        const distV = _skV1.length();
        const restV = skVertLen[i][k];

        if (distV > 1e-5) {
          const diffV = (distV - restV) / distV;
          if (k + 1 === SKIRT_K - 1) {
            pA.addScaledVector(_skV1, diffV);
          } else {
            pA.addScaledVector(_skV1, diffV * 0.5);
            pB.addScaledVector(_skV1, -diffV * 0.5);
          }
        }

        const hA = skPos[i][k];
        const hB = skPos[iNext][k];
        _skV2.subVectors(hB, hA);
        const distH = _skV2.length();
        const restH = skHorizLen[i][k];

        if (distH > 1e-5) {
          if (distH > restH * 1.05) {
            const diffH = (distH - restH * 1.05) / distH * 0.55;
            hA.addScaledVector(_skV2, diffH);
            hB.addScaledVector(_skV2, -diffH);
          } else if (distH < restH * 0.35) {
            const diffH = (distH - restH * 0.35) / distH * 0.35;
            hA.addScaledVector(_skV2, diffH);
            hB.addScaledVector(_skV2, -diffH);
          }
        }
      }
    }

    for (let i = 0; i < SKIRT_AZ; i++) {
      for (let k = 0; k < SKIRT_K - 1; k++) {
        const p = skPos[i][k];

        // Keep the cloth outside her hips and butt (same shape as the pelvis).
        _skLocalTmp.copy(p).applyMatrix4(_skInvHips);
        const pelY = _skLocalTmp.y;
        if (pelY > -0.115 && pelY < 0.150) {
          const pelR = sampleKeys(skPelvisKeys, pelY) + (isRagdoll ? 0.045 : 0.020);
          let plx = _skLocalTmp.x;
          let plz = _skLocalTmp.z / 0.74;
          const prd = Math.hypot(plx, plz);
          if (prd < pelR) {
            if (prd < 1e-5) { plx = pelR; plz = 0; }
            else { const pk = pelR / prd; plx *= pk; plz *= pk; }
            _skLocalTmp.x = plx;
            _skLocalTmp.z = plz * 0.74;
            p.copy(_skLocalTmp).applyMatrix4(npcHips.matrixWorld);
          }
        }

        if (isRagdoll) {
          npcSpine.getWorldPosition(_skSpinePos);
          collideSkirtCapsule(p, _skPelvis, _skSpinePos, 0.16);
        }

        collideSkirtCapsule(p, _skLHip, _skLKnee, 0.088);
        collideSkirtCapsule(p, _skRHip, _skRKnee, 0.088);
        collideSkirtCapsule(p, _skLKnee, _skLAnkle, 0.072);
        collideSkirtCapsule(p, _skRKnee, _skRAnkle, 0.072);

        if (p.y < 0.015) p.y = 0.015;
      }
    }
  }

  _skInvHips.copy(npcHips.matrixWorld).invert();

  for (let i = 0; i < SKIRT_AZ; i++) {
    for (let j = 0; j < SKIRT_ROW; j++) {
      const v = j / SKIRT_V;
      const kf = v * (SKIRT_K - 1);
      let k0 = Math.floor(kf);
      if (k0 >= SKIRT_K - 1) k0 = SKIRT_K - 2;
      const k1 = k0 + 1;
      const f = kf - k0;

      _skWorldTmp.copy(skPos[i][k0]).lerp(skPos[i][k1], f);
      _skLocalTmp.copy(_skWorldTmp).applyMatrix4(_skInvHips);

      const idx = i * SKIRT_ROW + j;
      skPosAttr.setXYZ(idx, _skLocalTmp.x, _skLocalTmp.y, _skLocalTmp.z);
    }
  }

  skPosAttr.needsUpdate = true;
  npcSkirt.geometry.computeVertexNormals();
  npcSkirt.geometry.computeBoundingSphere();

  updateNpcBoobs(dt);
  updateNpcButt(dt);
  updateNpcHair(dt);
}

window.updateNpcSkirt = updateNpcSkirt;
window.resetNpcSkirt = function () {
  skInit = false;
  skHasLastPelvis = false;
  if (hairInit) {
    npc.updateMatrixWorld(true);
    resetHairToRest();
    npcHeadGroup.getWorldPosition(_hairLastHeadPos);
    hairHasLastHead = true;
  }
};