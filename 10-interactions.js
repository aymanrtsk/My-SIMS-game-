// ============ SHARED MOVEMENT CONSTANTS ============
const MAX_SPEED = 4.0;
const RADIUS = 0.35;
const LIMIT = INNER - RADIUS;

let velX = 0, velZ = 0;
let npcVelX = 0, npcVelZ = 0;

const npcPush = {
  slideX: 0, slideZ: 0,
  leanX: { x: 0, v: 0 },
  leanZ: { x: 0, v: 0 }
};

// ============ ARM IK SOLVER ============
const _ikTargetLocal = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikPole = new THREE.Vector3();
const _ikPerp = new THREE.Vector3();
const _ikElbow = new THREE.Vector3();
const _ikUpper = new THREE.Vector3();
const _ikFore = new THREE.Vector3();
const _ikForeLocal = new THREE.Vector3();
const _ikParentQ = new THREE.Quaternion();
const _ikParentInvQ = new THREE.Quaternion();
const _ikTempQ = new THREE.Quaternion();
const _ikQ1 = new THREE.Quaternion();
const _ikQ2 = new THREE.Quaternion();
const _ikDown = new THREE.Vector3(0, -1, 0);

const PLAYER_HAND_L1 = Math.abs(armR.elbow.position.y);
const PLAYER_HAND_L2 = Math.abs(armR.wrist.position.y);
const NPC_HAND_L1 = Math.abs(npcArmL.elbow.position.y);
const NPC_HAND_L2 = Math.abs(npcArmL.wrist.position.y);

function solveArmIK(shoulderGroup, elbowGroup, targetWorld, blend, poleDirWorld, L1, L2) {
  if (blend <= 0.001) return;

  const parent = shoulderGroup.parent;
  parent.updateWorldMatrix(true, false);

  _ikTargetLocal.copy(targetWorld);
  parent.worldToLocal(_ikTargetLocal);

  const S = shoulderGroup.position;
  _ikDir.subVectors(_ikTargetLocal, S);
  let d = _ikDir.length();
  if (d < 1e-4) return;
  _ikDir.divideScalar(d);

  const maxReach = (L1 + L2) * 0.995;
  const minReach = Math.abs(L1 - L2) + 0.01;
  if (d > maxReach) {
    d = maxReach;
    _ikTargetLocal.copy(S).addScaledVector(_ikDir, d);
  } else if (d < minReach) {
    d = minReach;
    _ikTargetLocal.copy(S).addScaledVector(_ikDir, d);
  }

  parent.getWorldQuaternion(_ikParentQ);
  _ikParentInvQ.copy(_ikParentQ).invert();
  _ikPole.copy(poleDirWorld).applyQuaternion(_ikParentInvQ);

  _ikPerp.copy(_ikPole).addScaledVector(_ikDir, -_ikPole.dot(_ikDir));
  if (_ikPerp.lengthSq() < 1e-6) {
    _ikPerp.set(1, 0, 0).cross(_ikDir);
    if (_ikPerp.lengthSq() < 1e-6) _ikPerp.set(0, 0, 1).cross(_ikDir);
  }
  _ikPerp.normalize();

  const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  _ikElbow.copy(S).addScaledVector(_ikDir, x).addScaledVector(_ikPerp, h);

  _ikUpper.subVectors(_ikElbow, S).normalize();
  _ikFore.subVectors(_ikTargetLocal, _ikElbow).normalize();

  _ikQ1.setFromUnitVectors(_ikDown, _ikUpper);
  _ikTempQ.copy(_ikQ1).invert();
  _ikForeLocal.copy(_ikFore).applyQuaternion(_ikTempQ);
  _ikQ2.setFromUnitVectors(_ikDown, _ikForeLocal);

  shoulderGroup.quaternion.slerp(_ikQ1, blend);
  elbowGroup.quaternion.slerp(_ikQ2, blend);
}

// ============ HAND-HOLD PHYSICS STATE ============
const handGripPos = new THREE.Vector3();
const handGripVel = new THREE.Vector3();
let handGripInit = false;
let wasHandHolding = false;

const _hhPSh = new THREE.Vector3();
const _hhNSh = new THREE.Vector3();
const _hhAnchor = new THREE.Vector3();
const _hhSep = new THREE.Vector3();
const _hhTargetP = new THREE.Vector3();
const _hhTargetN = new THREE.Vector3();
const _hhForce = new THREE.Vector3();
const _hhCharQ = new THREE.Quaternion();
const _hhNpcQ = new THREE.Quaternion();
const _hhPoleP = new THREE.Vector3();
const _hhPoleN = new THREE.Vector3();
const _hhFwd = new THREE.Vector3();
const _hhBack = new THREE.Vector3();
const _hhTmpA = new THREE.Vector3();
const _hhTmpB = new THREE.Vector3();

