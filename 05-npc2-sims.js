// ============ SOFT CLOTH SKIRT SIMULATION ============
const SKIRT_AZ2 = 84;
const SKIRT_V2 = 22;
const SKIRT_ROW2 = SKIRT_V2 + 1;
const SKIRT_K2 = 10;
// Leg collision radius grows with the limb thickness.
const SK2_LEG_R = NPC2_LIMB / 1.15;

const sk2PosAttr = npc2Skirt.geometry.attributes.position;

const sk2BaseRestLocal = [];
for (let i = 0; i < SKIRT_AZ2; i++) {
  sk2BaseRestLocal[i] = [];
  for (let j = 0; j < SKIRT_ROW2; j++) {
    const idx = i * SKIRT_ROW2 + j;
    sk2BaseRestLocal[i][j] = new THREE.Vector3(
      sk2PosAttr.getX(idx),
      sk2PosAttr.getY(idx),
      sk2PosAttr.getZ(idx)
    );
  }
}

const sk2RestLocal = [];
const sk2RingRestLocal = [];
const sk2RestWorld = [];
const sk2Pos = [];
const sk2Prev = [];
const sk2VertLen = [];
const sk2HorizLen = [];

let sk2Init = false;
let sk2WasRagdoll = false;
let sk2HasLastPelvis = false;

const _sk2V1 = new THREE.Vector3();
const _sk2V2 = new THREE.Vector3();
const _sk2V3 = new THREE.Vector3();
const _sk2V4 = new THREE.Vector3();
const _sk2Pelvis = new THREE.Vector3();
const _sk2LastPelvis = new THREE.Vector3();
const _sk2Delta = new THREE.Vector3();
const _sk2FollowDelta = new THREE.Vector3();
const _sk2LHip = new THREE.Vector3();
const _sk2LKnee = new THREE.Vector3();
const _sk2LAnkle = new THREE.Vector3();
const _sk2RHip = new THREE.Vector3();
const _sk2RKnee = new THREE.Vector3();
const _sk2RAnkle = new THREE.Vector3();
const _sk2WorldTmp = new THREE.Vector3();
const _sk2LocalTmp = new THREE.Vector3();
const _sk2InvHips = new THREE.Matrix4();
const _sk2SpinePos = new THREE.Vector3();
const _sk2HipsQ = new THREE.Quaternion();
const _sk2GravVec = new THREE.Vector3();
const _sk2HangM = new THREE.Matrix4();
// Pelvis radius by height: npc2PelvisPts are [radius, y], so swap the axes.
const sk2PelvisKeys = npc2PelvisPts.map(p => [p[1], p[0]]).sort((a, b) => a[0] - b[0]);

// Skirt rest shape:
// - the waist band follows the pelvis and sits tight on her hips and waist;
// - the cloth over the hips follows the pelvis, so it goes over her butt;
// - the lower cloth hangs down under gravity (a vertical frame at the hips).
function computeSkirtRest2() {
  _sk2HangM.copy(npc2Rig.matrixWorld);
  _sk2HangM.setPosition(_sk2Pelvis);
  for (let i = 0; i < SKIRT_AZ2; i++) {
    for (let k = 0; k < SKIRT_K2; k++) {
      const rl = sk2RingRestLocal[i][k];
      const wHang = 1 - smoothstep(-0.02, 0.10, rl.y);
      const wTight = smoothstep(0.06, 0.14, rl.y);
      const tight = 1 - 0.35 * wTight;
      _sk2WorldTmp.set(rl.x * tight, rl.y, rl.z * tight).applyMatrix4(npc2Hips.matrixWorld);
      sk2RestWorld[i][k].copy(_sk2WorldTmp);
      _sk2WorldTmp.copy(rl).applyMatrix4(_sk2HangM);
      sk2RestWorld[i][k].lerp(_sk2WorldTmp, wHang);
    }
  }
}

function initSkirtSim2() {
  npc2.updateMatrixWorld(true);

  sk2RestLocal.length = 0;
  sk2RingRestLocal.length = 0;
  sk2RestWorld.length = 0;
  sk2Pos.length = 0;
  sk2Prev.length = 0;
  sk2VertLen.length = 0;
  sk2HorizLen.length = 0;

  for (let i = 0; i < SKIRT_AZ2; i++) {
    sk2RestLocal[i] = [];
    for (let j = 0; j < SKIRT_ROW2; j++) {
      sk2RestLocal[i][j] = sk2BaseRestLocal[i][j].clone();
    }

    const ringLocal = [];
    const restWorldArr = [];
    const pArr = [];
    const prArr = [];

    for (let k = 0; k < SKIRT_K2; k++) {
      const v = k / (SKIRT_K2 - 1);
      const j = Math.round(v * SKIRT_V2);
      const rl = sk2RestLocal[i][j].clone();
      const rw = npc2Hips.localToWorld(rl.clone());

      ringLocal.push(rl);
      restWorldArr.push(rw.clone());
      pArr.push(rw.clone());
      prArr.push(rw.clone());
    }

    sk2RingRestLocal[i] = ringLocal;
    sk2RestWorld[i] = restWorldArr;
    sk2Pos[i] = pArr;
    sk2Prev[i] = prArr;
  }

  for (let i = 0; i < SKIRT_AZ2; i++) {
    const iNext = (i + 1) % SKIRT_AZ2;
    sk2VertLen[i] = [];
    sk2HorizLen[i] = [];

    for (let k = 0; k < SKIRT_K2 - 1; k++) {
      sk2VertLen[i][k] = sk2Pos[i][k].distanceTo(sk2Pos[i][k + 1]);
      sk2HorizLen[i][k] = sk2Pos[i][k].distanceTo(sk2Pos[iNext][k]);
    }
  }

  npc2Hips.getWorldPosition(_sk2Pelvis);
  _sk2LastPelvis.copy(_sk2Pelvis);
  computeSkirtRest2();
  for (let i = 0; i < SKIRT_AZ2; i++) {
    for (let k = 0; k < SKIRT_K2; k++) {
      sk2Pos[i][k].copy(sk2RestWorld[i][k]);
      sk2Prev[i][k].copy(sk2RestWorld[i][k]);
    }
  }
  sk2HasLastPelvis = true;
  sk2Init = true;
}

function resetSkirtToRest2() {
  npc2.updateMatrixWorld(true);
  computeSkirtRest2();
  for (let i = 0; i < SKIRT_AZ2; i++) {
    for (let k = 0; k < SKIRT_K2; k++) {
      sk2Pos[i][k].copy(sk2RestWorld[i][k]);
      sk2Prev[i][k].copy(sk2RestWorld[i][k]);
    }
  }
}

function collideSkirtCapsule2(p, a, b, radius) {
  _sk2V1.subVectors(b, a);
  _sk2V2.subVectors(p, a);
  const lenSq = _sk2V1.lengthSq();
  let t = lenSq > 1e-8 ? _sk2V2.dot(_sk2V1) / lenSq : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;

  _sk2V3.copy(a).addScaledVector(_sk2V1, t);
  _sk2V4.subVectors(p, _sk2V3);
  const distSq = _sk2V4.lengthSq();

  if (distSq < radius * radius) {
    const dist = Math.sqrt(distSq);
    if (dist > 1e-5) {
      _sk2V4.multiplyScalar((radius - dist) / dist);
      p.add(_sk2V4);
    } else {
      _sk2V4.subVectors(p, _sk2Pelvis);
      _sk2V4.y = 0;
      if (_sk2V4.lengthSq() < 1e-6) _sk2V4.set(1, 0, 0);
      _sk2V4.normalize().multiplyScalar(radius);
      p.copy(_sk2V3).add(_sk2V4);
    }
  }
}

// ============ SOFT JIGGLY BREAST PHYSICS ============
const boob2States = [
  { mesh: npc2BoobL, base: npc2BoobBaseL, baseRotX: -0.05, baseRotY:  0.14, baseRotZ: -0.05, off: new THREE.Vector3(), vel: new THREE.Vector3(), side: -1 },
  { mesh: npc2BoobR, base: npc2BoobBaseR, baseRotX: -0.05, baseRotY: -0.14, baseRotZ:  0.05, off: new THREE.Vector3(), vel: new THREE.Vector3(), side:  1 }
];

const _boob2PosPrev = new THREE.Vector3();
const _boob2PosNow = new THREE.Vector3();
const _boob2VelPrev = new THREE.Vector3();
const _boob2VelNow = new THREE.Vector3();
const _boob2Acc = new THREE.Vector3();
const _boob2AccSmooth = new THREE.Vector3();
const _boob2AccLocal = new THREE.Vector3();
const _boob2Q = new THREE.Quaternion();
const _boob2InvQ = new THREE.Quaternion();
const _boob2GravLocal = new THREE.Vector3();
const _boob2Force = new THREE.Vector3();
let boob2Init = false;

function updateNpc2Boobs(dt) {
  if (!boob2Init) {
    npc2Chest.getWorldPosition(_boob2PosPrev);
    _boob2VelPrev.set(0, 0, 0);
    _boob2AccSmooth.set(0, 0, 0);
    boob2Init = true;
    return;
  }

  const safeDt = Math.max(dt, 0.001);
  const stepDt = Math.min(dt, 0.033);

  npc2Chest.getWorldPosition(_boob2PosNow);
  _boob2VelNow.subVectors(_boob2PosNow, _boob2PosPrev).divideScalar(safeDt);
  _boob2PosPrev.copy(_boob2PosNow);

  if (_boob2VelNow.length() > 14) _boob2VelNow.setLength(14);

  _boob2Acc.subVectors(_boob2VelNow, _boob2VelPrev).divideScalar(safeDt);
  _boob2VelPrev.copy(_boob2VelNow);

  if (_boob2Acc.length() > 95) _boob2Acc.setLength(95);

  const smooth = 1 - Math.exp(-stepDt * 22);
  _boob2AccSmooth.lerp(_boob2Acc, smooth);

  npc2Chest.getWorldQuaternion(_boob2Q);
  _boob2InvQ.copy(_boob2Q).invert();

  _boob2AccLocal.copy(_boob2AccSmooth).applyQuaternion(_boob2InvQ);
  _boob2GravLocal.set(0, -1, 0).applyQuaternion(_boob2InvQ);

  const isRagdoll = !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive() && window.Ragdoll.npcIsLuna && window.Ragdoll.npcIsLuna());

  const springK = isRagdoll ? 44 : 52;
  const damping = isRagdoll ? 4.2 : 5.0;
  const accGain = 1.10;
  const sagAcc = isRagdoll ? 1.6 : 0.7;

  const steps = 3;
  const h = stepDt / steps;

  for (const b of boob2States) {
    _boob2Force.copy(_boob2AccLocal).multiplyScalar(-accGain)
      .addScaledVector(_boob2GravLocal, sagAcc);

    for (let s = 0; s < steps; s++) {
      b.vel.x += (-springK * b.off.x - damping * b.vel.x + _boob2Force.x) * h;
      b.vel.y += (-springK * b.off.y - damping * b.vel.y + _boob2Force.y) * h;
      b.vel.z += (-springK * b.off.z - damping * b.vel.z + _boob2Force.z) * h;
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

// ============ THICK & FLUFFY HAIR PHYSICS (STIFFER) ============
const HAIR_AZ2 = 120;
const HAIR_K2 = 24;
const HAIR_GEO_AZ2 = 144;
const HAIR_GEO_V2 = 52;
const HAIR_GEO_ROW2 = HAIR_GEO_V2 + 1;

const hair2PosAttr = npc2HairMesh.geometry.attributes.position;
const innerHair2PosAttr = npc2HairInnerMesh.geometry.attributes.position;

const hair2RestLocal = [];
const hair2RingRestLocal = [];
const hair2RestWorld = [];
const hair2Pos = [];
const hair2Prev = [];
const hair2VertLen = [];
const hair2HorizLen = [];
const hair2Pinned = [];
const hair2RootW = [];

// Scalp lock: rows above PIN_Y move fully with the head tilt.
// Rows below LOOSE_Y hang in the yaw-only frame. In between, the rest frame
// blends smoothly so the top of the hair cannot fight the tilt and shake.
const HAIR_PIN_Y2 = 0.04;
const HAIR_LOOSE_Y2 = -0.09;

let hair2Init = false;
let hair2WasRagdoll = false;
let hair2HasLastHead = false;

const _hair2V1 = new THREE.Vector3();
const _hair2V2 = new THREE.Vector3();
const _hair2V3 = new THREE.Vector3();
const _hair2V4 = new THREE.Vector3();
const _hair2HeadPos = new THREE.Vector3();
const _hair2LastHeadPos = new THREE.Vector3();
const _hair2SpineA = new THREE.Vector3();
const _hair2SpineB = new THREE.Vector3();
const _hair2ArmLS = new THREE.Vector3();
const _hair2ArmLE = new THREE.Vector3();
const _hair2ArmLW = new THREE.Vector3();
const _hair2ArmRS = new THREE.Vector3();
const _hair2ArmRE = new THREE.Vector3();
const _hair2ArmRW = new THREE.Vector3();
const _hair2WorldTmp1 = new THREE.Vector3();
const _hair2WorldTmp2 = new THREE.Vector3();
const _hair2WorldTmp = new THREE.Vector3();
const _hair2LocalTmp = new THREE.Vector3();
const _hair2InvHead = new THREE.Matrix4();
const _hair2Q = new THREE.Quaternion();
const _hair2GravVec = new THREE.Vector3();
const _hair2RestM = new THREE.Matrix4();
const _hair2HeadRestM = new THREE.Matrix4();
const _hair2YawQ = new THREE.Quaternion();
const _hair2FwdTmp = new THREE.Vector3();
const _hair2UpAxis = new THREE.Vector3(0, 1, 0);

// Hair rest frame: head position and facing (yaw) only, no head tilt.
// This keeps the hair hanging down her back when her head tilts up or forward.
function getHairRestMatrix2(out, isRagdoll) {
  if (isRagdoll) {
    out.copy(npc2HeadGroup.matrixWorld);
    return out;
  }
  npc2HeadGroup.getWorldQuaternion(_hair2Q);
  _hair2FwdTmp.set(0, 0, 1).applyQuaternion(_hair2Q);
  const yaw = Math.atan2(_hair2FwdTmp.x, _hair2FwdTmp.z);
  _hair2YawQ.setFromAxisAngle(_hair2UpAxis, yaw);
  out.makeRotationFromQuaternion(_hair2YawQ);
  out.setPosition(_hair2HeadPos);
  return out;
}

function initHairSim2() {
  npc2.updateMatrixWorld(true);

  hair2RestLocal.length = 0;
  hair2RingRestLocal.length = 0;
  hair2RestWorld.length = 0;
  hair2Pos.length = 0;
  hair2Prev.length = 0;
  hair2VertLen.length = 0;
  hair2HorizLen.length = 0;
  hair2Pinned.length = 0;
  hair2RootW.length = 0;

  for (let si = 0; si < HAIR_AZ2; si++) {
    const gi = Math.round((si / HAIR_AZ2) * HAIR_GEO_AZ2) % HAIR_GEO_AZ2;

    hair2RestLocal[si] = [];
    hair2RingRestLocal[si] = [];
    hair2RestWorld[si] = [];
    hair2Pos[si] = [];
    hair2Prev[si] = [];
    hair2Pinned[si] = [];
    hair2RootW[si] = [];

    for (let k = 0; k < HAIR_K2; k++) {
      const v = k / (HAIR_K2 - 1);
      const gj = Math.round(v * HAIR_GEO_V2);
      const idx = gi * HAIR_GEO_ROW2 + gj;

      const rl = new THREE.Vector3(
        hair2PosAttr.getX(idx),
        hair2PosAttr.getY(idx),
        hair2PosAttr.getZ(idx)
      );
      const rw = npc2HeadGroup.localToWorld(rl.clone());

      hair2RestLocal[si][k] = rl;
      hair2RingRestLocal[si][k] = rl.clone();
      hair2RestWorld[si][k] = rw.clone();
      hair2Pos[si][k] = rw.clone();
      hair2Prev[si][k] = rw.clone();
      hair2Pinned[si][k] = rl.y >= HAIR_PIN_Y2;
      const w = (rl.y - HAIR_LOOSE_Y2) / (HAIR_PIN_Y2 - HAIR_LOOSE_Y2);
      hair2RootW[si][k] = w < 0 ? 0 : (w > 1 ? 1 : w);
    }
  }

  for (let si = 0; si < HAIR_AZ2; si++) {
    const siNext = (si + 1) % HAIR_AZ2;
    hair2VertLen[si] = [];
    hair2HorizLen[si] = [];

    for (let k = 0; k < HAIR_K2 - 1; k++) {
      hair2VertLen[si][k] = hair2Pos[si][k].distanceTo(hair2Pos[si][k + 1]);
      hair2HorizLen[si][k] = hair2Pos[si][k].distanceTo(hair2Pos[siNext][k]);
    }
  }

  npc2HeadGroup.getWorldPosition(_hair2LastHeadPos);
  hair2HasLastHead = true;
  hair2Init = true;
}

// Rest positions: blend from the hanging (yaw-only) frame at the tips to the
// full head frame at the scalp. The blend is smooth over several rows.
function buildHairRestPositions2() {
  _hair2HeadRestM.copy(npc2HeadGroup.matrixWorld);
  for (let si = 0; si < HAIR_AZ2; si++) {
    for (let k = 0; k < HAIR_K2; k++) {
      _hair2WorldTmp1.copy(hair2RingRestLocal[si][k]).applyMatrix4(_hair2RestM);
      _hair2WorldTmp2.copy(hair2RingRestLocal[si][k]).applyMatrix4(_hair2HeadRestM);
      hair2RestWorld[si][k].copy(_hair2WorldTmp1).lerp(_hair2WorldTmp2, hair2RootW[si][k]);
    }
  }
}

function resetHairToRest2() {
  npc2.updateMatrixWorld(true);
  npc2HeadGroup.getWorldPosition(_hair2HeadPos);
  const isRagdoll = !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive() && window.Ragdoll.npcIsLuna && window.Ragdoll.npcIsLuna());
  getHairRestMatrix2(_hair2RestM, isRagdoll);
  buildHairRestPositions2();
  for (let si = 0; si < HAIR_AZ2; si++) {
    for (let k = 0; k < HAIR_K2; k++) {
      hair2Pos[si][k].copy(hair2RestWorld[si][k]);
      hair2Prev[si][k].copy(hair2RestWorld[si][k]);
    }
  }
}

function collideHairCapsule2(p, a, b, radius) {
  _hair2V1.subVectors(b, a);
  _hair2V2.subVectors(p, a);
  const lenSq = _hair2V1.lengthSq();
  let t = lenSq > 1e-8 ? _hair2V2.dot(_hair2V1) / lenSq : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;

  _hair2V3.copy(a).addScaledVector(_hair2V1, t);
  _hair2V4.subVectors(p, _hair2V3);
  const distSq = _hair2V4.lengthSq();

  if (distSq < radius * radius) {
    const dist = Math.sqrt(distSq);
    if (dist > 1e-5) {
      _hair2V4.multiplyScalar((radius - dist) / dist);
      p.add(_hair2V4);
    } else {
      _hair2V4.copy(p).sub(_hair2HeadPos);
      _hair2V4.y = 0;
      if (_hair2V4.lengthSq() < 1e-6) _hair2V4.set(1, 0, 0);
      _hair2V4.normalize().multiplyScalar(radius);
      p.copy(_hair2V3).add(_hair2V4);
    }
  }
}

function updateNpc2Hair(dt) {
  if (!hair2Init) initHairSim2();

  npc2.updateMatrixWorld(true);

  const isRagdoll = !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive() && window.Ragdoll.npcIsLuna && window.Ragdoll.npcIsLuna());

  npc2HeadGroup.getWorldPosition(_hair2HeadPos);

  let headJump = false;
  if (!hair2HasLastHead) {
    _hair2LastHeadPos.copy(_hair2HeadPos);
    hair2HasLastHead = true;
  } else {
    headJump = _hair2HeadPos.distanceTo(_hair2LastHeadPos) > 0.35;
    _hair2LastHeadPos.copy(_hair2HeadPos);
  }

  if ((hair2WasRagdoll && !isRagdoll) || headJump) {
    resetHairToRest2();
  }
  hair2WasRagdoll = isRagdoll;

  getHairRestMatrix2(_hair2RestM, isRagdoll);
  buildHairRestPositions2();

  const stepDt = Math.min(dt, 0.033);
  const dt2 = stepDt * stepDt;

  let hgx = 0, hgy = -2.0 * dt2, hgz = 0;
  if (isRagdoll) {
    npc2HeadGroup.getWorldQuaternion(_hair2Q);
    _hair2GravVec.set(0, -1, 0).applyQuaternion(_hair2Q);
    _hair2GravVec.multiplyScalar(0.75);
    _hair2GravVec.y -= 0.25;
    _hair2GravVec.normalize().multiplyScalar(4.2);
    hgx = _hair2GravVec.x * dt2;
    hgy = _hair2GravVec.y * dt2;
    hgz = _hair2GravVec.z * dt2;
  }

  for (let si = 0; si < HAIR_AZ2; si++) {
    for (let k = 0; k < HAIR_K2; k++) {
      const p = hair2Pos[si][k];
      const pr = hair2Prev[si][k];

      if (hair2Pinned[si][k]) {
        pr.copy(p);
        p.copy(hair2RestWorld[si][k]);
        continue;
      }

      const tk = k / (HAIR_K2 - 1);
      const damp = isRagdoll ? 0.88 : (0.84 + 0.05 * tk);

      const vx = (p.x - pr.x) * damp;
      const vy = (p.y - pr.y) * damp;
      const vz = (p.z - pr.z) * damp;

      pr.copy(p);

      p.x += vx + hgx;
      p.y += vy + hgy;
      p.z += vz + hgz;

      if (!isFinite(p.x) || !isFinite(p.y) || !isFinite(p.z)) {
        p.copy(hair2RestWorld[si][k]);
        pr.copy(hair2RestWorld[si][k]);
      }
    }
  }

  const headR = 0.172;
  npc2Spine.localToWorld(_hair2SpineA.set(0, 0.08, 0));
  npc2Spine.localToWorld(_hair2SpineB.set(0, 0.40, 0));
  const torsoR = 0.145;
  npc2ArmL.shoulder.getWorldPosition(_hair2ArmLS);
  npc2ArmL.elbow.getWorldPosition(_hair2ArmLE);
  npc2ArmL.wrist.getWorldPosition(_hair2ArmLW);
  npc2ArmR.shoulder.getWorldPosition(_hair2ArmRS);
  npc2ArmR.elbow.getWorldPosition(_hair2ArmRE);
  npc2ArmR.wrist.getWorldPosition(_hair2ArmRW);
  const armUpperR = 0.062;
  const armLowerR = 0.050;

  const ITERS = 5;
  for (let iter = 0; iter < ITERS; iter++) {
    for (let si = 0; si < HAIR_AZ2; si++) {
      for (let k = 0; k < HAIR_K2; k++) {
        if (hair2Pinned[si][k]) continue;
        const tk = k / (HAIR_K2 - 1);
        const shapeK = isRagdoll
          ? (0.018 + 0.085 * tk * tk)
          : (0.012 + 0.075 * tk * tk);
        hair2Pos[si][k].lerp(hair2RestWorld[si][k], shapeK);
      }
    }

    for (let si = 0; si < HAIR_AZ2; si++) {
      for (let k = 0; k < HAIR_K2 - 1; k++) {
        const pinA = hair2Pinned[si][k];
        const pinB = hair2Pinned[si][k + 1];
        if (pinA && pinB) continue;

        const pA = hair2Pos[si][k];
        const pB = hair2Pos[si][k + 1];
        _hair2V1.subVectors(pB, pA);
        const distV = _hair2V1.length();
        const restV = hair2VertLen[si][k];

        if (distV > 1e-5) {
          const diffV = (distV - restV) / distV;
          if (pinB) {
            // Move only the free point by the full error. Adding 2x overshoots
            // and makes the top hair rows shake.
            pA.addScaledVector(_hair2V1, diffV);
          } else if (pinA) {
            pB.addScaledVector(_hair2V1, -diffV);
          } else {
            pA.addScaledVector(_hair2V1, diffV * 0.5);
            pB.addScaledVector(_hair2V1, -diffV * 0.5);
          }
        }
      }
    }

    for (let si = 0; si < HAIR_AZ2; si++) {
      const siNext = (si + 1) % HAIR_AZ2;

      for (let k = 0; k < HAIR_K2 - 1; k++) {
        const pinA = hair2Pinned[si][k];
        const pinB = hair2Pinned[siNext][k];
        if (pinA && pinB) continue;

        const hA = hair2Pos[si][k];
        const hB = hair2Pos[siNext][k];
        _hair2V2.subVectors(hB, hA);
        const distH = _hair2V2.length();
        const restH = hair2HorizLen[si][k];

        if (distH > 1e-5) {
          if (distH > restH * 1.05) {
            const corr = (distH - restH * 1.05) / distH * 0.5;
            if (pinA) {
              hB.addScaledVector(_hair2V2, -corr * 2);
            } else if (pinB) {
              hA.addScaledVector(_hair2V2, corr * 2);
            } else {
              hA.addScaledVector(_hair2V2, corr);
              hB.addScaledVector(_hair2V2, -corr);
            }
          } else if (distH < restH * 0.35) {
            const corr = (distH - restH * 0.35) / distH * 0.35;
            if (pinA) {
              hB.addScaledVector(_hair2V2, -corr * 2);
            } else if (pinB) {
              hA.addScaledVector(_hair2V2, corr * 2);
            } else {
              hA.addScaledVector(_hair2V2, corr);
              hB.addScaledVector(_hair2V2, -corr);
            }
          }
        }
      }
    }

    for (let si = 0; si < HAIR_AZ2; si++) {
      for (let k = 0; k < HAIR_K2; k++) {
        if (hair2Pinned[si][k]) continue;
        const p = hair2Pos[si][k];

        _hair2V1.subVectors(p, _hair2HeadPos);
        const dHead = _hair2V1.length();
        if (dHead < headR && dHead > 1e-5) {
          p.addScaledVector(_hair2V1, (headR - dHead) / dHead);
        } else if (dHead <= 1e-5) {
          p.z += headR;
        }

        collideHairCapsule2(p, _hair2SpineA, _hair2SpineB, torsoR);
        collideHairCapsule2(p, _hair2ArmLS, _hair2ArmLE, armUpperR);
        collideHairCapsule2(p, _hair2ArmLE, _hair2ArmLW, armLowerR);
        collideHairCapsule2(p, _hair2ArmRS, _hair2ArmRE, armUpperR);
        collideHairCapsule2(p, _hair2ArmRE, _hair2ArmRW, armLowerR);

        if (p.y < 0.02) p.y = 0.02;
      }
    }
  }

  _hair2InvHead.copy(npc2HeadGroup.matrixWorld).invert();

  for (let i = 0; i < HAIR_GEO_AZ2; i++) {
    const sf = (i / HAIR_GEO_AZ2) * HAIR_AZ2;
    const s0 = Math.floor(sf) % HAIR_AZ2;
    const s1 = (s0 + 1) % HAIR_AZ2;
    const af = sf - Math.floor(sf);

    for (let j = 0; j < HAIR_GEO_ROW2; j++) {
      const v = j / HAIR_GEO_V2;
      const kf = v * (HAIR_K2 - 1);
      let k0 = Math.floor(kf);
      if (k0 >= HAIR_K2 - 1) k0 = HAIR_K2 - 2;
      const k1 = k0 + 1;
      const kff = kf - k0;

      _hair2WorldTmp1.copy(hair2Pos[s0][k0]).lerp(hair2Pos[s1][k0], af);
      _hair2WorldTmp2.copy(hair2Pos[s0][k1]).lerp(hair2Pos[s1][k1], af);
      _hair2WorldTmp.copy(_hair2WorldTmp1).lerp(_hair2WorldTmp2, kff);

      _hair2LocalTmp.copy(_hair2WorldTmp).applyMatrix4(_hair2InvHead);

      const idx = i * HAIR_GEO_ROW2 + j;
      hair2PosAttr.setXYZ(idx, _hair2LocalTmp.x, _hair2LocalTmp.y, _hair2LocalTmp.z);

      const thick = 0.93;
      innerHair2PosAttr.setXYZ(
        idx,
        _hair2LocalTmp.x * thick,
        _hair2LocalTmp.y,
        _hair2LocalTmp.z * thick
      );
    }
  }

  hair2PosAttr.needsUpdate = true;
  innerHair2PosAttr.needsUpdate = true;
  npc2HairMesh.geometry.computeVertexNormals();
  npc2HairInnerMesh.geometry.computeVertexNormals();
}

function updateNpc2Skirt(dt) {
  if (!sk2Init) initSkirtSim2();

  npc2.updateMatrixWorld(true);

  const isRagdoll = !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive() && window.Ragdoll.npcIsLuna && window.Ragdoll.npcIsLuna());

  npc2Hips.getWorldPosition(_sk2Pelvis);

  let pelvisJump = false;
  _sk2Delta.set(0, 0, 0);
  if (!sk2HasLastPelvis) {
    _sk2LastPelvis.copy(_sk2Pelvis);
    sk2HasLastPelvis = true;
  } else {
    pelvisJump = _sk2Pelvis.distanceTo(_sk2LastPelvis) > 0.35;
    if (!pelvisJump && !isRagdoll && sk2Init) {
      _sk2Delta.subVectors(_sk2Pelvis, _sk2LastPelvis);
    }
    _sk2LastPelvis.copy(_sk2Pelvis);
  }

  if ((sk2WasRagdoll && !isRagdoll) || pelvisJump) {
    resetSkirtToRest2();
  }
  sk2WasRagdoll = isRagdoll;

  if (_sk2Delta.lengthSq() > 0) {
    const invDt = 1 / Math.max(dt, 0.0001);
    const pelvisSpeed = Math.sqrt(_sk2Delta.lengthSq()) * invDt;
    const speedNorm = THREE.MathUtils.clamp(pelvisSpeed / 4.0, 0, 1);
    const followAmt = THREE.MathUtils.lerp(0.62, 0.96, smoothstep(0.12, 0.85, speedNorm));

    for (let i = 0; i < SKIRT_AZ2; i++) {
      for (let k = 0; k < SKIRT_K2; k++) {
        const tk = k / (SKIRT_K2 - 1);
        const topStiff = smoothstep(0.42, 0.86, tk);
        const fAmt = THREE.MathUtils.lerp(followAmt, 1.0, topStiff);
        sk2Pos[i][k].addScaledVector(_sk2Delta, fAmt);
        sk2Prev[i][k].addScaledVector(_sk2Delta, fAmt);
      }
    }
  }

  computeSkirtRest2();

  const stepDt = Math.min(dt, 0.033);
  const dt2 = stepDt * stepDt;

  let gx = 0, gy = -2.2 * dt2, gz = 0;
  if (isRagdoll) {
    npc2Hips.getWorldQuaternion(_sk2HipsQ);
    _sk2GravVec.set(0, -1, 0).applyQuaternion(_sk2HipsQ);
    _sk2GravVec.multiplyScalar(0.75);
    _sk2GravVec.y -= 0.25;
    _sk2GravVec.normalize().multiplyScalar(4.2);
    gx = _sk2GravVec.x * dt2;
    gy = _sk2GravVec.y * dt2;
    gz = _sk2GravVec.z * dt2;
  }

  for (let i = 0; i < SKIRT_AZ2; i++) {
    const waistW = sk2RestWorld[i][SKIRT_K2 - 1];
    sk2Prev[i][SKIRT_K2 - 1].copy(sk2Pos[i][SKIRT_K2 - 1]);
    sk2Pos[i][SKIRT_K2 - 1].copy(waistW);

    for (let k = 0; k < SKIRT_K2 - 1; k++) {
      const p = sk2Pos[i][k];
      const pr = sk2Prev[i][k];

      const tk = k / (SKIRT_K2 - 1);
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

  npc2LegL.hip.getWorldPosition(_sk2LHip);
  npc2LegL.knee.getWorldPosition(_sk2LKnee);
  npc2LegL.ankle.getWorldPosition(_sk2LAnkle);
  npc2LegR.hip.getWorldPosition(_sk2RHip);
  npc2LegR.knee.getWorldPosition(_sk2RKnee);
  npc2LegR.ankle.getWorldPosition(_sk2RAnkle);

  _sk2InvHips.copy(npc2Hips.matrixWorld).invert();

  const ITERS = isRagdoll ? 6 : 4;
  for (let iter = 0; iter < ITERS; iter++) {
    for (let i = 0; i < SKIRT_AZ2; i++) {
      for (let k = 0; k < SKIRT_K2 - 1; k++) {
        const tk = k / (SKIRT_K2 - 1);
        const baseShapeK = isRagdoll
          ? (0.012 + 0.06 * tk * tk)
          : (0.0015 + 0.03 * tk * tk);

        const topStiff = smoothstep(0.42, 0.86, tk);
        const shapeK = THREE.MathUtils.lerp(baseShapeK, isRagdoll ? 0.35 : 0.55, topStiff * topStiff);

        sk2Pos[i][k].lerp(sk2RestWorld[i][k], shapeK);
      }
    }

    for (let i = 0; i < SKIRT_AZ2; i++) {
      const iNext = (i + 1) % SKIRT_AZ2;

      for (let k = 0; k < SKIRT_K2 - 1; k++) {
        const pA = sk2Pos[i][k];
        const pB = sk2Pos[i][k + 1];
        _sk2V1.subVectors(pB, pA);
        const distV = _sk2V1.length();
        const restV = sk2VertLen[i][k];

        if (distV > 1e-5) {
          const diffV = (distV - restV) / distV;
          if (k + 1 === SKIRT_K2 - 1) {
            pA.addScaledVector(_sk2V1, diffV);
          } else {
            pA.addScaledVector(_sk2V1, diffV * 0.5);
            pB.addScaledVector(_sk2V1, -diffV * 0.5);
          }
        }

        const hA = sk2Pos[i][k];
        const hB = sk2Pos[iNext][k];
        _sk2V2.subVectors(hB, hA);
        const distH = _sk2V2.length();
        const restH = sk2HorizLen[i][k];

        if (distH > 1e-5) {
          if (distH > restH * 1.05) {
            const diffH = (distH - restH * 1.05) / distH * 0.55;
            hA.addScaledVector(_sk2V2, diffH);
            hB.addScaledVector(_sk2V2, -diffH);
          } else if (distH < restH * 0.35) {
            const diffH = (distH - restH * 0.35) / distH * 0.35;
            hA.addScaledVector(_sk2V2, diffH);
            hB.addScaledVector(_sk2V2, -diffH);
          }
        }
      }
    }

    for (let i = 0; i < SKIRT_AZ2; i++) {
      for (let k = 0; k < SKIRT_K2 - 1; k++) {
        const p = sk2Pos[i][k];

        // Keep the cloth outside her hips and butt (same shape as the pelvis).
        _sk2LocalTmp.copy(p).applyMatrix4(_sk2InvHips);
        const pelY = _sk2LocalTmp.y;
        if (pelY > -0.115 && pelY < 0.150) {
          const pelR = sampleKeys(sk2PelvisKeys, pelY) + (isRagdoll ? 0.045 : 0.020);
          let plx = _sk2LocalTmp.x;
          let plz = _sk2LocalTmp.z / 0.74;
          const prd = Math.hypot(plx, plz);
          if (prd < pelR) {
            if (prd < 1e-5) { plx = pelR; plz = 0; }
            else { const pk = pelR / prd; plx *= pk; plz *= pk; }
            _sk2LocalTmp.x = plx;
            _sk2LocalTmp.z = plz * 0.74;
            p.copy(_sk2LocalTmp).applyMatrix4(npc2Hips.matrixWorld);
          }
        }

        if (isRagdoll) {
          npc2Spine.getWorldPosition(_sk2SpinePos);
          collideSkirtCapsule2(p, _sk2Pelvis, _sk2SpinePos, 0.16);
        }

        collideSkirtCapsule2(p, _sk2LHip, _sk2LKnee, 0.088 * SK2_LEG_R);
        collideSkirtCapsule2(p, _sk2RHip, _sk2RKnee, 0.088 * SK2_LEG_R);
        collideSkirtCapsule2(p, _sk2LKnee, _sk2LAnkle, 0.072 * SK2_LEG_R);
        collideSkirtCapsule2(p, _sk2RKnee, _sk2RAnkle, 0.072 * SK2_LEG_R);

        if (p.y < 0.015) p.y = 0.015;
      }
    }
  }

  _sk2InvHips.copy(npc2Hips.matrixWorld).invert();

  for (let i = 0; i < SKIRT_AZ2; i++) {
    for (let j = 0; j < SKIRT_ROW2; j++) {
      const v = j / SKIRT_V2;
      const kf = v * (SKIRT_K2 - 1);
      let k0 = Math.floor(kf);
      if (k0 >= SKIRT_K2 - 1) k0 = SKIRT_K2 - 2;
      const k1 = k0 + 1;
      const f = kf - k0;

      _sk2WorldTmp.copy(sk2Pos[i][k0]).lerp(sk2Pos[i][k1], f);
      _sk2LocalTmp.copy(_sk2WorldTmp).applyMatrix4(_sk2InvHips);

      const idx = i * SKIRT_ROW2 + j;
      sk2PosAttr.setXYZ(idx, _sk2LocalTmp.x, _sk2LocalTmp.y, _sk2LocalTmp.z);
    }
  }

  sk2PosAttr.needsUpdate = true;
  npc2Skirt.geometry.computeVertexNormals();
  npc2Skirt.geometry.computeBoundingSphere();

  updateNpc2Boobs(dt);
  updateNpc2Hair(dt);
}

window.updateNpc2Skirt = updateNpc2Skirt;
window.resetNpc2Skirt = function () {
  sk2Init = false;
  sk2HasLastPelvis = false;
  if (hair2Init) {
    npc2.updateMatrixWorld(true);
    resetHairToRest2();
    npc2HeadGroup.getWorldPosition(_hair2LastHeadPos);
    hair2HasLastHead = true;
  }
};