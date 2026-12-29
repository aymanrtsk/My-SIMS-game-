// ============ SOFT CLOTH SKIRT SIMULATION ============
const SK3_LEG_R = NPC3_LIMB / 1.15;
const SKIRT_AZ3 = 84;
const SKIRT_V3 = 22;
const SKIRT_ROW3 = SKIRT_V3 + 1;
const SKIRT_K3 = 10;

const sk3PosAttr = npc3Skirt.geometry.attributes.position;

const sk3BaseRestLocal = [];
for (let i = 0; i < SKIRT_AZ3; i++) {
  sk3BaseRestLocal[i] = [];
  for (let j = 0; j < SKIRT_ROW3; j++) {
    const idx = i * SKIRT_ROW3 + j;
    sk3BaseRestLocal[i][j] = new THREE.Vector3(
      sk3PosAttr.getX(idx),
      sk3PosAttr.getY(idx),
      sk3PosAttr.getZ(idx)
    );
  }
}

const sk3RestLocal = [];
const sk3RingRestLocal = [];
const sk3RestWorld = [];
const sk3Pos = [];
const sk3Prev = [];
const sk3VertLen = [];
const sk3HorizLen = [];

let sk3Init = false;
let sk3WasRagdoll = false;
let sk3HasLastPelvis = false;

const _sk3V1 = new THREE.Vector3();
const _sk3V2 = new THREE.Vector3();
const _sk3V3 = new THREE.Vector3();
const _sk3V4 = new THREE.Vector3();
const _sk3Pelvis = new THREE.Vector3();
const _sk3LastPelvis = new THREE.Vector3();
const _sk3Delta = new THREE.Vector3();
const _sk3FollowDelta = new THREE.Vector3();
const _sk3LHip = new THREE.Vector3();
const _sk3LKnee = new THREE.Vector3();
const _sk3LAnkle = new THREE.Vector3();
const _sk3RHip = new THREE.Vector3();
const _sk3RKnee = new THREE.Vector3();
const _sk3RAnkle = new THREE.Vector3();
const _sk3WorldTmp = new THREE.Vector3();
const _sk3LocalTmp = new THREE.Vector3();
const _sk3InvHips = new THREE.Matrix4();
const _sk3SpinePos = new THREE.Vector3();
const _sk3HipsQ = new THREE.Quaternion();
const _sk3GravVec = new THREE.Vector3();
const _sk3HangM = new THREE.Matrix4();
// Pelvis radius by height: npc3PelvisPts are [radius, y], so swap the axes.
const sk3PelvisKeys = npc3PelvisPts.map(p => [p[1], p[0]]).sort((a, b) => a[0] - b[0]);

// Skirt rest shape:
// - the waist band follows the pelvis and sits tight on her hips and waist;
// - the cloth over the hips follows the pelvis, so it goes over her butt;
// - the lower cloth hangs down under gravity (a vertical frame at the hips).
function computeSkirtRest3() {
  _sk3HangM.copy(npc3Rig.matrixWorld);
  _sk3HangM.setPosition(_sk3Pelvis);
  for (let i = 0; i < SKIRT_AZ3; i++) {
    for (let k = 0; k < SKIRT_K3; k++) {
      const rl = sk3RingRestLocal[i][k];
      const wHang = 1 - smoothstep(-0.02, 0.10, rl.y);
      const wTight = smoothstep(0.06, 0.14, rl.y);
      const tight = 1 - 0.35 * wTight;
      _sk3WorldTmp.set(rl.x * tight, rl.y, rl.z * tight).applyMatrix4(npc3Hips.matrixWorld);
      sk3RestWorld[i][k].copy(_sk3WorldTmp);
      _sk3WorldTmp.copy(rl).applyMatrix4(_sk3HangM);
      sk3RestWorld[i][k].lerp(_sk3WorldTmp, wHang);
    }
  }
}

function initSkirtSim3() {
  npc3.updateMatrixWorld(true);

  sk3RestLocal.length = 0;
  sk3RingRestLocal.length = 0;
  sk3RestWorld.length = 0;
  sk3Pos.length = 0;
  sk3Prev.length = 0;
  sk3VertLen.length = 0;
  sk3HorizLen.length = 0;

  for (let i = 0; i < SKIRT_AZ3; i++) {
    sk3RestLocal[i] = [];
    for (let j = 0; j < SKIRT_ROW3; j++) {
      sk3RestLocal[i][j] = sk3BaseRestLocal[i][j].clone();
    }

    const ringLocal = [];
    const restWorldArr = [];
    const pArr = [];
    const prArr = [];

    for (let k = 0; k < SKIRT_K3; k++) {
      const v = k / (SKIRT_K3 - 1);
      const j = Math.round(v * SKIRT_V3);
      const rl = sk3RestLocal[i][j].clone();
      const rw = npc3Hips.localToWorld(rl.clone());

      ringLocal.push(rl);
      restWorldArr.push(rw.clone());
      pArr.push(rw.clone());
      prArr.push(rw.clone());
    }

    sk3RingRestLocal[i] = ringLocal;
    sk3RestWorld[i] = restWorldArr;
    sk3Pos[i] = pArr;
    sk3Prev[i] = prArr;
  }

  for (let i = 0; i < SKIRT_AZ3; i++) {
    const iNext = (i + 1) % SKIRT_AZ3;
    sk3VertLen[i] = [];
    sk3HorizLen[i] = [];

    for (let k = 0; k < SKIRT_K3 - 1; k++) {
      sk3VertLen[i][k] = sk3Pos[i][k].distanceTo(sk3Pos[i][k + 1]);
      sk3HorizLen[i][k] = sk3Pos[i][k].distanceTo(sk3Pos[iNext][k]);
    }
  }

  npc3Hips.getWorldPosition(_sk3Pelvis);
  _sk3LastPelvis.copy(_sk3Pelvis);
  computeSkirtRest3();
  for (let i = 0; i < SKIRT_AZ3; i++) {
    for (let k = 0; k < SKIRT_K3; k++) {
      sk3Pos[i][k].copy(sk3RestWorld[i][k]);
      sk3Prev[i][k].copy(sk3RestWorld[i][k]);
    }
  }
  sk3HasLastPelvis = true;
  sk3Init = true;
}

function resetSkirtToRest3() {
  npc3.updateMatrixWorld(true);
  computeSkirtRest3();
  for (let i = 0; i < SKIRT_AZ3; i++) {
    for (let k = 0; k < SKIRT_K3; k++) {
      sk3Pos[i][k].copy(sk3RestWorld[i][k]);
      sk3Prev[i][k].copy(sk3RestWorld[i][k]);
    }
  }
}

function collideSkirtCapsule3(p, a, b, radius) {
  _sk3V1.subVectors(b, a);
  _sk3V2.subVectors(p, a);
  const lenSq = _sk3V1.lengthSq();
  let t = lenSq > 1e-8 ? _sk3V2.dot(_sk3V1) / lenSq : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;

  _sk3V3.copy(a).addScaledVector(_sk3V1, t);
  _sk3V4.subVectors(p, _sk3V3);
  const distSq = _sk3V4.lengthSq();

  if (distSq < radius * radius) {
    const dist = Math.sqrt(distSq);
    if (dist > 1e-5) {
      _sk3V4.multiplyScalar((radius - dist) / dist);
      p.add(_sk3V4);
    } else {
      _sk3V4.subVectors(p, _sk3Pelvis);
      _sk3V4.y = 0;
      if (_sk3V4.lengthSq() < 1e-6) _sk3V4.set(1, 0, 0);
      _sk3V4.normalize().multiplyScalar(radius);
      p.copy(_sk3V3).add(_sk3V4);
    }
  }
}

// ============ THICK & FLUFFY HAIR PHYSICS (STIFFER) ============
const HAIR_AZ3 = 120;
const HAIR_K3 = 24;
const HAIR_GEO_AZ3 = 120;
const HAIR_GEO_V3 = 40;
const HAIR_GEO_ROW3 = HAIR_GEO_V3 + 1;

const hair3PosAttr = npc3HairMesh.geometry.attributes.position;
const innerHair3PosAttr = npc3HairInnerMesh.geometry.attributes.position;
const playerHair3PosAttr = npc3PlayerHairMesh.geometry.attributes.position;

const hair3RestLocal = [];
const hair3RingRestLocal = [];
const hair3RestWorld = [];
const hair3Pos = [];
const hair3Prev = [];
const hair3VertLen = [];
const hair3HorizLen = [];
const hair3Pinned = [];
const hair3RootW = [];
const hair3DispWorld = [];
const playerHair3RestLocal = [];
const playerHair3MapSi = [];
const playerHair3MapK0 = [];
const playerHair3MapK1 = [];
const playerHair3MapFrac = [];
let playerHair3Init = false;

// Scalp lock: rows above PIN_Y3 are fixed to the head and move fully with the
// head tilt. Rows below LOOSE_Y3 are free and can swing. Mia has a short bob
// that sits on her big head, so the pin line is low: most of the bob turns
// with the head and only the lower hem is loose. A high pin line made the bob
// slide on her head when she tilted her head up to look at someone.
const HAIR_PIN_Y3 = -0.06;
const HAIR_LOOSE_Y3 = -0.19;

let hair3Init = false;
let hair3WasRagdoll = false;
let hair3HasLastHead = false;

const _hair3V1 = new THREE.Vector3();
const _hair3V2 = new THREE.Vector3();
const _hair3V3 = new THREE.Vector3();
const _hair3V4 = new THREE.Vector3();
const _hair3HeadPos = new THREE.Vector3();
const _hair3LastHeadPos = new THREE.Vector3();
const _hair3SpineA = new THREE.Vector3();
const _hair3SpineB = new THREE.Vector3();
const _hair3WorldTmp1 = new THREE.Vector3();
const _hair3WorldTmp2 = new THREE.Vector3();
const _hair3WorldTmp = new THREE.Vector3();
const _hair3LocalTmp = new THREE.Vector3();
const _hair3InvHead = new THREE.Matrix4();
const _hair3Q = new THREE.Quaternion();
const _hair3GravVec = new THREE.Vector3();
const _hair3RestM = new THREE.Matrix4();
const _hair3HeadRestM = new THREE.Matrix4();
const _hair3YawQ = new THREE.Quaternion();
const _hair3FwdTmp = new THREE.Vector3();
const _hair3UpAxis = new THREE.Vector3(0, 1, 0);
const _hair3HeadScale = new THREE.Vector3();
const _hair3ArmLS = new THREE.Vector3();
const _hair3ArmLE = new THREE.Vector3();
const _hair3ArmLW = new THREE.Vector3();
const _hair3ArmRS = new THREE.Vector3();
const _hair3ArmRE = new THREE.Vector3();
const _hair3ArmRW = new THREE.Vector3();
const _hair3PelvisPos = new THREE.Vector3();

// Hair rest frame: the full head frame, tilt included.
// Mia has a short bob that sits on her head. A yaw-only frame (used for long
// hair) made the bob slide on her head and shake when she tilted her head up,
// so her hair rests on the tilted head and only wobbles a little by inertia.
function getHairRestMatrix3(out, isRagdoll) {
  out.copy(npc3HeadGroup.matrixWorld);
  return out;
}

function initHairSim3() {
  npc3.updateMatrixWorld(true);

  hair3RestLocal.length = 0;
  hair3RingRestLocal.length = 0;
  hair3RestWorld.length = 0;
  hair3Pos.length = 0;
  hair3Prev.length = 0;
  hair3VertLen.length = 0;
  hair3HorizLen.length = 0;
  hair3Pinned.length = 0;
  hair3RootW.length = 0;
  hair3DispWorld.length = 0;

  for (let si = 0; si < HAIR_AZ3; si++) {
    const gi = Math.round((si / HAIR_AZ3) * HAIR_GEO_AZ3) % HAIR_GEO_AZ3;

    hair3RestLocal[si] = [];
    hair3RingRestLocal[si] = [];
    hair3RestWorld[si] = [];
    hair3Pos[si] = [];
    hair3Prev[si] = [];
    hair3Pinned[si] = [];
    hair3RootW[si] = [];
    hair3DispWorld[si] = [];

    for (let k = 0; k < HAIR_K3; k++) {
      const v = k / (HAIR_K3 - 1);
      const gj = Math.round(v * HAIR_GEO_V3);
      const idx = gi * HAIR_GEO_ROW3 + gj;

      const rl = new THREE.Vector3(
        hair3PosAttr.getX(idx),
        hair3PosAttr.getY(idx),
        hair3PosAttr.getZ(idx)
      );
      const rw = npc3HeadGroup.localToWorld(rl.clone());

      hair3RestLocal[si][k] = rl;
      hair3RingRestLocal[si][k] = rl.clone();
      hair3RestWorld[si][k] = rw.clone();
      hair3Pos[si][k] = rw.clone();
      hair3Prev[si][k] = rw.clone();
      const aSi3 = -Math.PI + (si / HAIR_AZ3) * Math.PI * 2;
      const isFront3 = Math.cos(aSi3) > 0.35;
      hair3Pinned[si][k] = rl.y >= HAIR_PIN_Y3 || isFront3;
      const w = (rl.y - HAIR_LOOSE_Y3) / (HAIR_PIN_Y3 - HAIR_LOOSE_Y3);
      hair3RootW[si][k] = w < 0 ? 0 : (w > 1 ? 1 : w);
      hair3DispWorld[si][k] = new THREE.Vector3();
    }
  }

  for (let si = 0; si < HAIR_AZ3; si++) {
    const siNext = (si + 1) % HAIR_AZ3;
    hair3VertLen[si] = [];
    hair3HorizLen[si] = [];

    for (let k = 0; k < HAIR_K3 - 1; k++) {
      hair3VertLen[si][k] = hair3Pos[si][k].distanceTo(hair3Pos[si][k + 1]);
      hair3HorizLen[si][k] = hair3Pos[si][k].distanceTo(hair3Pos[siNext][k]);
    }
  }

  npc3HeadGroup.getWorldPosition(_hair3LastHeadPos);
  hair3HasLastHead = true;
  hair3Init = true;
  playerHair3Init = false;
  initPlayerHairMap3();
}

// Map every vertex of the player-style base hair to the hair sim grid so the
// whole hairstyle (not just the outer bob) follows the physics.
function initPlayerHairMap3() {
  if (playerHair3Init) return;
  playerHair3RestLocal.length = 0;
  playerHair3MapSi.length = 0;
  playerHair3MapK0.length = 0;
  playerHair3MapK1.length = 0;
  playerHair3MapFrac.length = 0;

  const count = playerHair3PosAttr.count;
  for (let vi = 0; vi < count; vi++) {
    const x = playerHair3PosAttr.getX(vi);
    const y = playerHair3PosAttr.getY(vi);
    const z = playerHair3PosAttr.getZ(vi);
    playerHair3RestLocal.push(new THREE.Vector3(x, y, z));

    let a = Math.atan2(x, z);
    let si = Math.round((a + Math.PI) / (Math.PI * 2) * HAIR_AZ3);
    if (si >= HAIR_AZ3) si -= HAIR_AZ3;
    if (si < 0) si += HAIR_AZ3;

    const yBot = hair3RestLocal[si][0].y;
    const yTop = hair3RestLocal[si][HAIR_K3 - 1].y;
    let kf;
    if (y <= yBot) {
      kf = 0;
    } else if (y >= yTop) {
      kf = HAIR_K3 - 1;
    } else {
      kf = 0;
      for (let k = 0; k < HAIR_K3 - 1; k++) {
        const y0 = hair3RestLocal[si][k].y;
        const y1 = hair3RestLocal[si][k + 1].y;
        if (y >= y0 && y <= y1) {
          kf = k + (y - y0) / Math.max(1e-6, y1 - y0);
          break;
        }
      }
    }
    let k0 = Math.floor(kf);
    if (k0 >= HAIR_K3 - 1) k0 = HAIR_K3 - 2;
    if (k0 < 0) k0 = 0;
    const k1 = k0 + 1;
    const frac = kf - k0;

    playerHair3MapSi.push(si);
    playerHair3MapK0.push(k0);
    playerHair3MapK1.push(k1);
    playerHair3MapFrac.push(frac);
  }
  playerHair3Init = true;
}

// Rest positions: blend from the hanging (yaw-only) frame at the tips to the
// full head frame at the scalp. The blend is smooth over several rows.
function buildHairRestPositions3() {
  _hair3HeadRestM.copy(npc3HeadGroup.matrixWorld);
  for (let si = 0; si < HAIR_AZ3; si++) {
    for (let k = 0; k < HAIR_K3; k++) {
      _hair3WorldTmp1.copy(hair3RingRestLocal[si][k]).applyMatrix4(_hair3RestM);
      _hair3WorldTmp2.copy(hair3RingRestLocal[si][k]).applyMatrix4(_hair3HeadRestM);
      hair3RestWorld[si][k].copy(_hair3WorldTmp1).lerp(_hair3WorldTmp2, hair3RootW[si][k]);
    }
  }
}

function resetHairToRest3() {
  npc3.updateMatrixWorld(true);
  npc3HeadGroup.getWorldPosition(_hair3HeadPos);
  const isRagdoll = !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive() && window.Ragdoll.npcIsMia && window.Ragdoll.npcIsMia());
  getHairRestMatrix3(_hair3RestM, isRagdoll);
  buildHairRestPositions3();
  for (let si = 0; si < HAIR_AZ3; si++) {
    for (let k = 0; k < HAIR_K3; k++) {
      hair3Pos[si][k].copy(hair3RestWorld[si][k]);
      hair3Prev[si][k].copy(hair3RestWorld[si][k]);
    }
  }
}

function collideHairCapsule3(p, a, b, radius) {
  _hair3V1.subVectors(b, a);
  _hair3V2.subVectors(p, a);
  const lenSq = _hair3V1.lengthSq();
  let t = lenSq > 1e-8 ? _hair3V2.dot(_hair3V1) / lenSq : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;

  _hair3V3.copy(a).addScaledVector(_hair3V1, t);
  _hair3V4.subVectors(p, _hair3V3);
  const distSq = _hair3V4.lengthSq();

  if (distSq < radius * radius) {
    const dist = Math.sqrt(distSq);
    if (dist > 1e-5) {
      _hair3V4.multiplyScalar((radius - dist) / dist);
      p.add(_hair3V4);
    } else {
      _hair3V4.copy(p).sub(_hair3HeadPos);
      _hair3V4.y = 0;
      if (_hair3V4.lengthSq() < 1e-6) _hair3V4.set(1, 0, 0);
      _hair3V4.normalize().multiplyScalar(radius);
      p.copy(_hair3V3).add(_hair3V4);
    }
  }
}

function updateNpc3Hair(dt) {
  if (!hair3Init) initHairSim3();

  npc3.updateMatrixWorld(true);

  const isRagdoll = !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive() && window.Ragdoll.npcIsMia && window.Ragdoll.npcIsMia());

  npc3HeadGroup.getWorldPosition(_hair3HeadPos);

  let headJump = false;
  if (!hair3HasLastHead) {
    _hair3LastHeadPos.copy(_hair3HeadPos);
    hair3HasLastHead = true;
  } else {
    headJump = _hair3HeadPos.distanceTo(_hair3LastHeadPos) > 0.35;
    _hair3LastHeadPos.copy(_hair3HeadPos);
  }

  if ((hair3WasRagdoll && !isRagdoll) || headJump) {
    resetHairToRest3();
  }
  hair3WasRagdoll = isRagdoll;

  getHairRestMatrix3(_hair3RestM, isRagdoll);
  buildHairRestPositions3();

  const stepDt = Math.min(dt, 0.033);
  const dt2 = stepDt * stepDt;
  // Normalize per-step damping and shape pull to 60 fps steps so the hair
  // acts the same at low frame rates. Without this the hair sags more and
  // shakes when the frame rate drops (for example while looking up).
  const fpsScale = Math.min(3, Math.max(0.25, stepDt * 60));

  let hgx = 0, hgy = -3.6 * dt2, hgz = 0;
  if (isRagdoll) {
    npc3HeadGroup.getWorldQuaternion(_hair3Q);
    _hair3GravVec.set(0, -1, 0).applyQuaternion(_hair3Q);
    _hair3GravVec.multiplyScalar(0.75);
    _hair3GravVec.y -= 0.25;
    _hair3GravVec.normalize().multiplyScalar(4.2);
    hgx = _hair3GravVec.x * dt2;
    hgy = _hair3GravVec.y * dt2;
    hgz = _hair3GravVec.z * dt2;
  }

  for (let si = 0; si < HAIR_AZ3; si++) {
    for (let k = 0; k < HAIR_K3; k++) {
      const p = hair3Pos[si][k];
      const pr = hair3Prev[si][k];

      if (hair3Pinned[si][k]) {
        pr.copy(p);
        p.copy(hair3RestWorld[si][k]);
        continue;
      }

      const tk = k / (HAIR_K3 - 1);
      const damp = Math.pow(isRagdoll ? 0.91 : (0.90 + 0.045 * tk), fpsScale);

      const vx = (p.x - pr.x) * damp;
      const vy = (p.y - pr.y) * damp;
      const vz = (p.z - pr.z) * damp;

      pr.copy(p);

      p.x += vx + hgx;
      p.y += vy + hgy;
      p.z += vz + hgz;

      if (!isFinite(p.x) || !isFinite(p.y) || !isFinite(p.z)) {
        p.copy(hair3RestWorld[si][k]);
        pr.copy(hair3RestWorld[si][k]);
      }
    }
  }

  // Mia is small (rig scale ~0.54), so these world radii must be small too.
  // They come from her skull and torso size, not the adult sizes.
  const headR = 0.132;
  npc3Spine.localToWorld(_hair3SpineA.set(0, 0.08, 0));
  npc3Spine.localToWorld(_hair3SpineB.set(0, 0.40, 0));
  const torsoR = 0.086;
  npc3Hips.getWorldPosition(_hair3PelvisPos);
  npc3ArmL.shoulder.getWorldPosition(_hair3ArmLS);
  npc3ArmL.elbow.getWorldPosition(_hair3ArmLE);
  npc3ArmL.wrist.getWorldPosition(_hair3ArmLW);
  npc3ArmR.shoulder.getWorldPosition(_hair3ArmRS);
  npc3ArmR.elbow.getWorldPosition(_hair3ArmRE);
  npc3ArmR.wrist.getWorldPosition(_hair3ArmRW);
  const armUpperR = 0.052;
  const armLowerR = 0.040;
  const pelvisR = 0.105;

  const ITERS = 5;
  for (let iter = 0; iter < ITERS; iter++) {
    for (let si = 0; si < HAIR_AZ3; si++) {
      for (let k = 0; k < HAIR_K3; k++) {
        if (hair3Pinned[si][k]) continue;
        const tk = k / (HAIR_K3 - 1);
        const shapeBase = isRagdoll
          ? (0.012 + 0.050 * tk * tk)
          : (0.010 + 0.060 * tk * tk);
        const shapeK = 1 - Math.pow(1 - shapeBase, fpsScale);
        hair3Pos[si][k].lerp(hair3RestWorld[si][k], shapeK);
      }
    }

    for (let si = 0; si < HAIR_AZ3; si++) {
      for (let k = 0; k < HAIR_K3 - 1; k++) {
        const pinA = hair3Pinned[si][k];
        const pinB = hair3Pinned[si][k + 1];
        if (pinA && pinB) continue;

        const pA = hair3Pos[si][k];
        const pB = hair3Pos[si][k + 1];
        _hair3V1.subVectors(pB, pA);
        const distV = _hair3V1.length();
        const restV = hair3VertLen[si][k];

        if (distV > 1e-5) {
          const diffV = (distV - restV) / distV;
          if (pinB) {
            // Move only the free point by the full error. Adding 2x overshoots
            // and makes the top hair rows shake.
            pA.addScaledVector(_hair3V1, diffV);
          } else if (pinA) {
            pB.addScaledVector(_hair3V1, -diffV);
          } else {
            pA.addScaledVector(_hair3V1, diffV * 0.5);
            pB.addScaledVector(_hair3V1, -diffV * 0.5);
          }
        }
      }
    }

    for (let si = 0; si < HAIR_AZ3; si++) {
      const siNext = (si + 1) % HAIR_AZ3;

      for (let k = 0; k < HAIR_K3 - 1; k++) {
        const pinA = hair3Pinned[si][k];
        const pinB = hair3Pinned[siNext][k];
        if (pinA && pinB) continue;

        const hA = hair3Pos[si][k];
        const hB = hair3Pos[siNext][k];
        _hair3V2.subVectors(hB, hA);
        const distH = _hair3V2.length();
        const restH = hair3HorizLen[si][k];

        if (distH > 1e-5) {
          if (distH > restH * 1.05) {
            const corr = (distH - restH * 1.05) / distH * 0.5;
            if (pinA) {
              hB.addScaledVector(_hair3V2, -corr * 2);
            } else if (pinB) {
              hA.addScaledVector(_hair3V2, corr * 2);
            } else {
              hA.addScaledVector(_hair3V2, corr);
              hB.addScaledVector(_hair3V2, -corr);
            }
          } else if (distH < restH * 0.35) {
            const corr = (distH - restH * 0.35) / distH * 0.35;
            if (pinA) {
              hB.addScaledVector(_hair3V2, -corr * 2);
            } else if (pinB) {
              hA.addScaledVector(_hair3V2, corr * 2);
            } else {
              hA.addScaledVector(_hair3V2, corr);
              hB.addScaledVector(_hair3V2, -corr);
            }
          }
        }
      }
    }

    for (let si = 0; si < HAIR_AZ3; si++) {
      for (let k = 0; k < HAIR_K3; k++) {
        const p = hair3Pos[si][k];
        const pinned = hair3Pinned[si][k];

        if (!pinned) {
          _hair3V1.subVectors(p, _hair3HeadPos);
          const dHead = _hair3V1.length();
          if (dHead < headR && dHead > 1e-5) {
            p.addScaledVector(_hair3V1, (headR - dHead) / dHead);
          } else if (dHead <= 1e-5) {
            p.z += headR;
          }

          collideHairCapsule3(p, _hair3SpineA, _hair3SpineB, torsoR);
          collideHairCapsule3(p, _hair3PelvisPos, _hair3SpineA, pelvisR);
        }

        // Arms push every hair point, also the pinned front and top rows.
        // The pinned bob rows must make room for the arms or the arms pass
        // through them.
        collideHairCapsule3(p, _hair3ArmLS, _hair3ArmLE, armUpperR);
        collideHairCapsule3(p, _hair3ArmLE, _hair3ArmLW, armLowerR);
        collideHairCapsule3(p, _hair3ArmRS, _hair3ArmRE, armUpperR);
        collideHairCapsule3(p, _hair3ArmRE, _hair3ArmRW, armLowerR);

        if (!pinned && p.y < 0.02) p.y = 0.02;
      }
    }
  }

  _hair3InvHead.copy(npc3HeadGroup.matrixWorld).invert();

  for (let i = 0; i < HAIR_GEO_AZ3; i++) {
    const sf = (i / HAIR_GEO_AZ3) * HAIR_AZ3;
    const s0 = Math.floor(sf) % HAIR_AZ3;
    const s1 = (s0 + 1) % HAIR_AZ3;
    const af = sf - Math.floor(sf);

    for (let j = 0; j < HAIR_GEO_ROW3; j++) {
      const v = j / HAIR_GEO_V3;
      const kf = v * (HAIR_K3 - 1);
      let k0 = Math.floor(kf);
      if (k0 >= HAIR_K3 - 1) k0 = HAIR_K3 - 2;
      const k1 = k0 + 1;
      const kff = kf - k0;

      _hair3WorldTmp1.copy(hair3Pos[s0][k0]).lerp(hair3Pos[s1][k0], af);
      _hair3WorldTmp2.copy(hair3Pos[s0][k1]).lerp(hair3Pos[s1][k1], af);
      _hair3WorldTmp.copy(_hair3WorldTmp1).lerp(_hair3WorldTmp2, kff);

      _hair3LocalTmp.copy(_hair3WorldTmp).applyMatrix4(_hair3InvHead);

      const idx = i * HAIR_GEO_ROW3 + j;
      hair3PosAttr.setXYZ(idx, _hair3LocalTmp.x, _hair3LocalTmp.y, _hair3LocalTmp.z);

      const thick = 0.93;
      innerHair3PosAttr.setXYZ(
        idx,
        _hair3LocalTmp.x * thick,
        _hair3LocalTmp.y,
        _hair3LocalTmp.z * thick
      );
    }
  }

  hair3PosAttr.needsUpdate = true;
  innerHair3PosAttr.needsUpdate = true;
  npc3HairMesh.geometry.computeVertexNormals();
  npc3HairInnerMesh.geometry.computeVertexNormals();

  // Drive the player-style base hair with the same physics displacement field.
  if (!playerHair3Init) initPlayerHairMap3();
  for (let si = 0; si < HAIR_AZ3; si++) {
    for (let k = 0; k < HAIR_K3; k++) {
      hair3DispWorld[si][k].subVectors(hair3Pos[si][k], hair3RestWorld[si][k]);
    }
  }
  const headM = npc3HeadGroup.matrixWorld;
  for (let vi = 0; vi < playerHair3RestLocal.length; vi++) {
    const si = playerHair3MapSi[vi];
    const k0 = playerHair3MapK0[vi];
    const k1 = playerHair3MapK1[vi];
    const frac = playerHair3MapFrac[vi];

    _hair3V1.copy(hair3DispWorld[si][k0]).lerp(hair3DispWorld[si][k1], frac);
    _hair3WorldTmp.copy(playerHair3RestLocal[vi]).applyMatrix4(headM);
    _hair3WorldTmp.add(_hair3V1);
    _hair3LocalTmp.copy(_hair3WorldTmp).applyMatrix4(_hair3InvHead);
    playerHair3PosAttr.setXYZ(vi, _hair3LocalTmp.x, _hair3LocalTmp.y, _hair3LocalTmp.z);
  }
  playerHair3PosAttr.needsUpdate = true;
  npc3PlayerHairMesh.geometry.computeVertexNormals();
}


function updateNpc3Skirt(dt) {
  if (!sk3Init) initSkirtSim3();

  npc3.updateMatrixWorld(true);

  const isRagdoll = !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive() && window.Ragdoll.npcIsMia && window.Ragdoll.npcIsMia());

  npc3Hips.getWorldPosition(_sk3Pelvis);

  let pelvisJump = false;
  _sk3Delta.set(0, 0, 0);
  if (!sk3HasLastPelvis) {
    _sk3LastPelvis.copy(_sk3Pelvis);
    sk3HasLastPelvis = true;
  } else {
    pelvisJump = _sk3Pelvis.distanceTo(_sk3LastPelvis) > 0.35;
    if (!pelvisJump && !isRagdoll && sk3Init) {
      _sk3Delta.subVectors(_sk3Pelvis, _sk3LastPelvis);
    }
    _sk3LastPelvis.copy(_sk3Pelvis);
  }

  if ((sk3WasRagdoll && !isRagdoll) || pelvisJump) {
    resetSkirtToRest3();
  }
  sk3WasRagdoll = isRagdoll;

  if (_sk3Delta.lengthSq() > 0) {
    const invDt = 1 / Math.max(dt, 0.0001);
    const pelvisSpeed = Math.sqrt(_sk3Delta.lengthSq()) * invDt;
    const speedNorm = THREE.MathUtils.clamp(pelvisSpeed / 4.0, 0, 1);
    const followAmt = THREE.MathUtils.lerp(0.62, 0.96, smoothstep(0.12, 0.85, speedNorm));

    for (let i = 0; i < SKIRT_AZ3; i++) {
      for (let k = 0; k < SKIRT_K3; k++) {
        const tk = k / (SKIRT_K3 - 1);
        const topStiff = smoothstep(0.42, 0.86, tk);
        const fAmt = THREE.MathUtils.lerp(followAmt, 1.0, topStiff);
        sk3Pos[i][k].addScaledVector(_sk3Delta, fAmt);
        sk3Prev[i][k].addScaledVector(_sk3Delta, fAmt);
      }
    }
  }

  computeSkirtRest3();

  const stepDt = Math.min(dt, 0.033);
  const dt2 = stepDt * stepDt;

  let gx = 0, gy = -2.2 * dt2, gz = 0;
  if (isRagdoll) {
    npc3Hips.getWorldQuaternion(_sk3HipsQ);
    _sk3GravVec.set(0, -1, 0).applyQuaternion(_sk3HipsQ);
    _sk3GravVec.multiplyScalar(0.75);
    _sk3GravVec.y -= 0.25;
    _sk3GravVec.normalize().multiplyScalar(4.2);
    gx = _sk3GravVec.x * dt2;
    gy = _sk3GravVec.y * dt2;
    gz = _sk3GravVec.z * dt2;
  }

  for (let i = 0; i < SKIRT_AZ3; i++) {
    const waistW = sk3RestWorld[i][SKIRT_K3 - 1];
    sk3Prev[i][SKIRT_K3 - 1].copy(sk3Pos[i][SKIRT_K3 - 1]);
    sk3Pos[i][SKIRT_K3 - 1].copy(waistW);

    for (let k = 0; k < SKIRT_K3 - 1; k++) {
      const p = sk3Pos[i][k];
      const pr = sk3Prev[i][k];

      const tk = k / (SKIRT_K3 - 1);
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

  npc3LegL.hip.getWorldPosition(_sk3LHip);
  npc3LegL.knee.getWorldPosition(_sk3LKnee);
  npc3LegL.ankle.getWorldPosition(_sk3LAnkle);
  npc3LegR.hip.getWorldPosition(_sk3RHip);
  npc3LegR.knee.getWorldPosition(_sk3RKnee);
  npc3LegR.ankle.getWorldPosition(_sk3RAnkle);

  _sk3InvHips.copy(npc3Hips.matrixWorld).invert();

  const ITERS = isRagdoll ? 6 : 4;
  for (let iter = 0; iter < ITERS; iter++) {
    for (let i = 0; i < SKIRT_AZ3; i++) {
      for (let k = 0; k < SKIRT_K3 - 1; k++) {
        const tk = k / (SKIRT_K3 - 1);
        const baseShapeK = isRagdoll
          ? (0.012 + 0.06 * tk * tk)
          : (0.0015 + 0.03 * tk * tk);

        const topStiff = smoothstep(0.42, 0.86, tk);
        const shapeK = THREE.MathUtils.lerp(baseShapeK, isRagdoll ? 0.35 : 0.55, topStiff * topStiff);

        sk3Pos[i][k].lerp(sk3RestWorld[i][k], shapeK);
      }
    }

    for (let i = 0; i < SKIRT_AZ3; i++) {
      const iNext = (i + 1) % SKIRT_AZ3;

      for (let k = 0; k < SKIRT_K3 - 1; k++) {
        const pA = sk3Pos[i][k];
        const pB = sk3Pos[i][k + 1];
        _sk3V1.subVectors(pB, pA);
        const distV = _sk3V1.length();
        const restV = sk3VertLen[i][k];

        if (distV > 1e-5) {
          const diffV = (distV - restV) / distV;
          if (k + 1 === SKIRT_K3 - 1) {
            pA.addScaledVector(_sk3V1, diffV);
          } else {
            pA.addScaledVector(_sk3V1, diffV * 0.5);
            pB.addScaledVector(_sk3V1, -diffV * 0.5);
          }
        }

        const hA = sk3Pos[i][k];
        const hB = sk3Pos[iNext][k];
        _sk3V2.subVectors(hB, hA);
        const distH = _sk3V2.length();
        const restH = sk3HorizLen[i][k];

        if (distH > 1e-5) {
          if (distH > restH * 1.05) {
            const diffH = (distH - restH * 1.05) / distH * 0.55;
            hA.addScaledVector(_sk3V2, diffH);
            hB.addScaledVector(_sk3V2, -diffH);
          } else if (distH < restH * 0.35) {
            const diffH = (distH - restH * 0.35) / distH * 0.35;
            hA.addScaledVector(_sk3V2, diffH);
            hB.addScaledVector(_sk3V2, -diffH);
          }
        }
      }
    }

    for (let i = 0; i < SKIRT_AZ3; i++) {
      for (let k = 0; k < SKIRT_K3 - 1; k++) {
        const p = sk3Pos[i][k];

        // Keep the cloth outside her hips and butt (same shape as the pelvis).
        _sk3LocalTmp.copy(p).applyMatrix4(_sk3InvHips);
        const pelY = _sk3LocalTmp.y;
        if (pelY > -0.115 && pelY < 0.150) {
          const pelR = sampleKeys(sk3PelvisKeys, pelY) + (isRagdoll ? 0.045 : 0.020);
          let plx = _sk3LocalTmp.x;
          let plz = _sk3LocalTmp.z / 0.74;
          const prd = Math.hypot(plx, plz);
          if (prd < pelR) {
            if (prd < 1e-5) { plx = pelR; plz = 0; }
            else { const pk = pelR / prd; plx *= pk; plz *= pk; }
            _sk3LocalTmp.x = plx;
            _sk3LocalTmp.z = plz * 0.74;
            p.copy(_sk3LocalTmp).applyMatrix4(npc3Hips.matrixWorld);
          }
        }

        if (isRagdoll) {
          npc3Spine.getWorldPosition(_sk3SpinePos);
          collideSkirtCapsule3(p, _sk3Pelvis, _sk3SpinePos, 0.16);
        }

        collideSkirtCapsule3(p, _sk3LHip, _sk3LKnee, 0.088 * SK3_LEG_R);
        collideSkirtCapsule3(p, _sk3RHip, _sk3RKnee, 0.088 * SK3_LEG_R);
        collideSkirtCapsule3(p, _sk3LKnee, _sk3LAnkle, 0.072 * SK3_LEG_R);
        collideSkirtCapsule3(p, _sk3RKnee, _sk3RAnkle, 0.072 * SK3_LEG_R);

        if (p.y < 0.015) p.y = 0.015;
      }
    }
  }

  _sk3InvHips.copy(npc3Hips.matrixWorld).invert();

  for (let i = 0; i < SKIRT_AZ3; i++) {
    for (let j = 0; j < SKIRT_ROW3; j++) {
      const v = j / SKIRT_V3;
      const kf = v * (SKIRT_K3 - 1);
      let k0 = Math.floor(kf);
      if (k0 >= SKIRT_K3 - 1) k0 = SKIRT_K3 - 2;
      const k1 = k0 + 1;
      const f = kf - k0;

      _sk3WorldTmp.copy(sk3Pos[i][k0]).lerp(sk3Pos[i][k1], f);
      _sk3LocalTmp.copy(_sk3WorldTmp).applyMatrix4(_sk3InvHips);

      const idx = i * SKIRT_ROW3 + j;
      sk3PosAttr.setXYZ(idx, _sk3LocalTmp.x, _sk3LocalTmp.y, _sk3LocalTmp.z);
    }
  }

  sk3PosAttr.needsUpdate = true;
  npc3Skirt.geometry.computeVertexNormals();
  npc3Skirt.geometry.computeBoundingSphere();

  // Short bob hair: full physics is handled in updateNpc3Hair.
}

window.updateNpc3Hair = updateNpc3Hair;
window.updateNpc3Skirt = updateNpc3Skirt;
window.resetNpc3Skirt = function () {
  sk3Init = false;
  sk3HasLastPelvis = false;
};