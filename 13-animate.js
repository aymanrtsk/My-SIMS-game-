// ============ MOVEMENT + ANIMATION ============
let speedRatio = 0;
let walkPhase = 0;
let idlePhase = 0;
let moveBlend = 0;
// Combat movement animation state.
let combatAnimBlend = 0;
let combatHipYaw = 0;
let combatWalkDir = 1;
let fightBlend = 0;   // 0 = normal arms, 1 = fighting guard
// Slider punch physics, one state for each arm.
// x: -0.6 = loaded back, 0 = guard, 1 = full punch. phase: 0 idle, 1 striking.
const cmbPunch = [
  { x: 0, v: 0, phase: 0, t: 0, power: 0 },   // [0] = left (lead) arm
  { x: 0, v: 0, phase: 0, t: 0, power: 0 }    // [1] = right (rear) arm
];
let cmbPunchKick = 0;        // 0..1 camera and body kick on a hard punch
let cmbPunchPrevExt = 0;
// Arm impact physics: a hit knocks an arm back (recoil spring), and the arm
// can stop on a head for a short time before it can extend again.
const cmbArmRecoil = [{ x: 0, v: 0 }, { x: 0, v: 0 }];
const cmbArmStop = [{ t: 0, x: 0 }, { t: 0, x: 0 }];
// Player hit reaction: a punch from an NPC makes the player's head snap and
// wobble on its own springs. [0] = pitch (x), [1] = roll (z), [2] = yaw (y).
const cmbHitHead = [{ x: 0, v: 0 }, { x: 0, v: 0 }, { x: 0, v: 0 }];
// The rest of the player's hit reaction: torso, hips and both arms have springs
// just like the NPC body, so a punch rocks the whole body.
const cmbHitTorso = [
  { x: 0, v: 0 }, { x: 0, v: 0 }, { x: 0, v: 0 },   // spine pitch, roll, yaw
  { x: 0, v: 0 }, { x: 0, v: 0 }, { x: 0, v: 0 }    // chest pitch, roll, yaw
];
const cmbHitHip = [{ x: 0, v: 0 }, { x: 0, v: 0 }, { x: 0, v: 0 }];  // pitch, roll, yaw
const cmbHitArmL = { sx: { x: 0, v: 0 }, sy: { x: 0, v: 0 }, sz: { x: 0, v: 0 }, ex: { x: 0, v: 0 } };
const cmbHitArmR = { sx: { x: 0, v: 0 }, sy: { x: 0, v: 0 }, sz: { x: 0, v: 0 }, ex: { x: 0, v: 0 } };
// Player hair reaction: a spring moves the short hair cap in world space when
// a punch lands. The hair lags behind the head snap, then swings and settles.
const cmbHairSwing = [{ x: 0, v: 0 }, { x: 0, v: 0 }, { x: 0, v: 0 }]; // world dx, dy, dz
// The neck must not bend with a punch hit reaction. It follows only the head
// look pose. These store the hit part of the head rotation, so the neck can
// leave it out and stay in its normal place.
const playerNeckOff = { x: 0, y: 0, z: 0 };
let cmbHairData = null;
const _cmbHairQ = new THREE.Quaternion();
const _cmbHairD = new THREE.Vector3();

function initPlayerHairReaction() {
  if (typeof hairMesh === 'undefined' || !hairMesh || !hairMesh.geometry) return;
  const attr = hairMesh.geometry.attributes && hairMesh.geometry.attributes.position;
  if (!attr) return;
  const rest = new Float32Array(attr.array.length);
  rest.set(attr.array);
  const weight = new Float32Array(attr.count);
  const apexY = 0.24;
  for (let i = 0; i < attr.count; i++) {
    const x = attr.getX(i), y = attr.getY(i), z = attr.getZ(i);
    const d = Math.sqrt(x * x + (y - apexY) * (y - apexY) + z * z);
    const t = Math.max(0, Math.min(1, (d - 0.045) / 0.24));
    weight[i] = t * t * (3 - 2 * t);   // 0 at the crown, 1 at the hair tips
  }
  cmbHairData = { attr: attr, rest: rest, weight: weight, off: false };
}

function updatePlayerHairReaction(dt) {
  if (!cmbHairData) initPlayerHairReaction();
  if (!cmbHairData) return;
  spring(cmbHairSwing[0], 0, 70, 5.5, dt);
  spring(cmbHairSwing[1], 0, 80, 6.0, dt);
  spring(cmbHairSwing[2], 0, 70, 5.5, dt);
  const dx = THREE.MathUtils.clamp(cmbHairSwing[0].x, -0.085, 0.085);
  const dy = THREE.MathUtils.clamp(cmbHairSwing[1].x, -0.06, 0.06);
  const dz = THREE.MathUtils.clamp(cmbHairSwing[2].x, -0.085, 0.085);
  const moving = (dx * dx + dy * dy + dz * dz) > 1e-8;
  if (!moving && !cmbHairData.off) return;
  // World displacement -> head local space, so the hair moves in world axes.
  _cmbHairD.set(dx, dy, dz);
  headGroup.getWorldQuaternion(_cmbHairQ);
  _cmbHairQ.invert();
  _cmbHairD.applyQuaternion(_cmbHairQ);
  const attr = cmbHairData.attr, rest = cmbHairData.rest, weight = cmbHairData.weight;
  const arr = attr.array;
  for (let i = 0; i < attr.count; i++) {
    const w = weight[i];
    const i3 = i * 3;
    arr[i3] = rest[i3] + _cmbHairD.x * w;
    arr[i3 + 1] = rest[i3 + 1] + _cmbHairD.y * w;
    arr[i3 + 2] = rest[i3 + 2] + _cmbHairD.z * w;
  }
  attr.needsUpdate = true;
  cmbHairData.off = moving;
}
let cmbHeadYaw = 0;          // combat head look, in chest space
let cmbHeadPitch = 0;
let cmbAimTilt = 0;          // upper body tilt toward a short or tall head
let lastCos = 1;
let playerBlinkTimer = 2.5;
let playerBlinkT = 0;

let npcSpeedRatio = 0;
let npcMoveBlend = 0;
let npcWalkPhase = 0;
let npcIdlePhase = 0.7;
let npc2IdlePhase = 0.3;
let npc3IdlePhase = 0.9;
let npcBlinkTimer = 1.8;
let npcBlinkT = 0;
let npc2BlinkTimer = 2.4;
let npc2BlinkT = 0;
let npc3BlinkTimer = 2.0;
let npc3BlinkT = 0;
let npcHeadYaw = 0;
let npcHeadPitch = 0;
let npcTurnRate = 0;

let playerHeadYaw = 0;
let playerHeadPitch = 0;
let playerBodyYaw = 0;
let playerBodyPitch = 0;
let npcBodyYaw = 0;
let npcBodyPitch = 0;
let npc2BodyYaw = 0;
let npc2BodyPitch = 0;
let npc3BodyYaw = 0;
let npc3BodyPitch = 0;

// ---- Talk mouth: an NPC's lips move while she speaks ----
const talkMouthState = {
  1: { t: 0, ph: 0, prev: 0 },
  2: { t: 0, ph: 0, prev: 0 },
  3: { t: 0, ph: 0, prev: 0 }
};
function updateTalkMouth(id, anim, closed, opened, dt) {
  if (!closed || !opened) return;
  const s = talkMouthState[id];
  // A new talk line starts when the talk animation value goes up.
  if (anim > s.prev + 0.001) s.t = 1.45;
  s.prev = anim;
  if (anim <= 0 && s.t <= 0) {
    if (opened.visible) {
      closed.visible = true;
      opened.visible = false;
      opened.scale.set(1, 1, 1);
    }
    return;
  }
  s.t = Math.max(0, s.t - dt);
  s.ph += dt;
  const wave = Math.abs(Math.sin(s.ph * 9.5) * (0.65 + 0.35 * Math.sin(s.ph * 3.1)));
  const fade = Math.min(1, s.t / 0.12);
  const amt = wave * fade;
  if (amt < 0.12) {
    closed.visible = true;
    opened.visible = false;
  } else {
    closed.visible = false;
    opened.visible = true;
    opened.scale.set(0.92, 0.28 + 0.62 * amt, 1);
  }
}

let playerTurnActive = false;
let playerTurnT = 0;
let playerTurnDur = 0.6;
let playerTurnStartYaw = 0;
let playerTurnDelta = 0;
let playerTurnSign = 1;

let npcTurnActive = false;
let npcTurnT = 0;
let npcTurnDur = 0.6;
let npcTurnStartYaw = 0;
let npcTurnDelta = 0;
let npcTurnSign = 1;

let npcFollowMode = 'follow';
let npcFollowTimer = 2.5;
let npcTargetDist = 1.35;
let npcTargetDistDesired = 1.35;
let npcWanderAngle = 0;
let npcWanderPhase = 0;

let npcLookAroundYaw = 0;
let npcLookAroundPitch = 0;

// ---- Second NPC (Luna) state ----
let npc2SpeedRatio = 0;
let npc2MoveBlend = 0;
let npc2WalkPhase = 0;
let npc2TalkAnim = 0;
let npc2TurnRate = 0;
let npc2TurnActive = false;
let npc2TurnT = 0;
let npc2TurnDur = 0.6;
let npc2TurnStartYaw = 0;
let npc2TurnDelta = 0;
let npc2TurnSign = 1;
let npc2FollowMode = 'follow';
let npc2FollowTimer = 2.5;
let npc2TargetDist = 2.0;
let npc2TargetDistDesired = 2.0;
let npc2WanderAngle = 0;
let npc2WanderPhase = 0;
let npc2VelX = 0, npc2VelZ = 0;
let npc2Following = false;
const npc2Push = { slideX: 0, slideZ: 0, leanX: { x: 0, v: 0 }, leanZ: { x: 0, v: 0 } };
const npc2Lean = { x: 0, v: 0 };
const npc2Bank = { x: 0, v: 0 };
const npc2HeadSZ = { x: 0, v: 0 };
let npc2HeadYaw = 0;
let npc2HeadPitch = 0;

// ---- Third NPC (Mia) state ----
let npc3SpeedRatio = 0;
let npc3MoveBlend = 0;
let npc3WalkPhase = 0;
let npc3TalkAnim = 0;
let npc3TurnRate = 0;
let npc3TurnActive = false;
let npc3TurnT = 0;
let npc3TurnDur = 0.6;
let npc3TurnStartYaw = 0;
let npc3TurnDelta = 0;
let npc3TurnSign = 1;
let npc3FollowMode = 'follow';
let npc3FollowTimer = 2.5;
let npc3TargetDist = 2.0;
let npc3TargetDistDesired = 2.0;
let npc3WanderAngle = 0;
let npc3WanderPhase = 0;
let npc3VelX = 0, npc3VelZ = 0;
let npc3Following = false;
const npc3Push = { slideX: 0, slideZ: 0, leanX: { x: 0, v: 0 }, leanZ: { x: 0, v: 0 } };
const npc3Lean = { x: 0, v: 0 };
const npc3Bank = { x: 0, v: 0 };
const npc3HeadSZ = { x: 0, v: 0 };
let npc3HeadYaw = 0;
let npc3HeadPitch = 0;
let npcLookAroundYawTarget = 0;
let npcLookAroundPitchTarget = 0;
let npcLookAroundTimer = 2.0;
let npc2LookAroundYaw = 0;
let npc2LookAroundPitch = 0;
let npc2LookAroundYawTarget = 0;
let npc2LookAroundPitchTarget = 0;
let npc2LookAroundTimer = 2.6;
let npc3LookAroundYaw = 0;
let npc3LookAroundPitch = 0;
let npc3LookAroundYawTarget = 0;
let npc3LookAroundPitchTarget = 0;
let npc3LookAroundTimer = 3.1;

// Walking slow-stop state
let moveBrake = 0;
let prevMoveSpeed = 0;

// Sync Dance mini-game motion state
let syncBodyShift = 0;
let syncBodyVel = 0;
const syncRebound = { x: 0, v: 0 };
let syncWasInRange = false;
let syncCooldown = 0;
let syncAutoPhase = 0;
const syncJelly = { x: 0, v: 0 };
let syncPrevBob = 0;
let syncPrevShift = 0;
const _syncFront = new THREE.Vector3();
const _syncTarget = new THREE.Vector3();
const _syncMouthTmp = new THREE.Vector3();
const _syncMouthAim = new THREE.Vector3();
const _syncMouthQ = new THREE.Quaternion();
// Mia's mouth height in the world, smoothed. His hips stay level with it.
let syncMiaMouthY = 0.815;
// Mia's hands on his thighs: spring positions, so they stick by physics.
const syncMiaHandL = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), init: false };
const syncMiaHandR = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), init: false };
const _syncHandGoalP = new THREE.Vector3();
const _syncHandGoalN = new THREE.Vector3();
const _syncHandForce = new THREE.Vector3();
const _syncHandOff = new THREE.Vector3();

const _lookTarget = new THREE.Vector3();
const _lookLocal = new THREE.Vector3();

// ---- Closest-character lookup for mutual head look ----
const _lookChars = [];
let _lookPickHead = null;
let _lookPickDist = Infinity;
function _lookPickClosest(fromRoot, fromX, fromZ) {
  if (_lookChars.length === 0) {
    if (typeof player !== 'undefined' && typeof headGroup !== 'undefined') _lookChars.push({ root: player, head: headGroup });
    if (typeof npc !== 'undefined' && typeof npcHeadGroup !== 'undefined') _lookChars.push({ root: npc, head: npcHeadGroup });
    if (typeof npc2 !== 'undefined' && typeof npc2HeadGroup !== 'undefined') _lookChars.push({ root: npc2, head: npc2HeadGroup });
    if (typeof npc3 !== 'undefined' && typeof npc3HeadGroup !== 'undefined') _lookChars.push({ root: npc3, head: npc3HeadGroup });
  }
  if (window.NPCSystem && window.NPCSystem.addLookChars) window.NPCSystem.addLookChars(_lookChars);
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < _lookChars.length; i++) {
    const c = _lookChars[i];
    if (c.root === fromRoot) continue;
    const d = Math.hypot(c.root.position.x - fromX, c.root.position.z - fromZ);
    if (d < bestD) { bestD = d; best = c; }
  }
  _lookPickHead = best ? best.head : null;
  _lookPickDist = bestD;
}

// ---- NPC look rotation: hold one character for a few seconds, then switch ----
const LOOK_RANGE = 5.2;
function _lookPickSwitch(fromRoot, fromX, fromZ, st, dt) {
  if (_lookChars.length === 0) _lookPickClosest(fromRoot, fromX, fromZ);
  if (window.NPCSystem && window.NPCSystem.addLookChars) window.NPCSystem.addLookChars(_lookChars);
  st.timer -= dt;
  // Find the current target and the other characters in range.
  let cur = null;
  let curD = Infinity;
  const others = [];
  for (let i = 0; i < _lookChars.length; i++) {
    const c = _lookChars[i];
    if (c.root === fromRoot) continue;
    const d = Math.hypot(c.root.position.x - fromX, c.root.position.z - fromZ);
    if (d >= LOOK_RANGE || d <= 0.15) continue;
    if (c.head === st.head) { cur = c; curD = d; }
    else others.push({ c: c, d: d });
  }
  // Switch when the timer runs out, or when the current target is gone.
  if ((st.timer <= 0 || !cur) && others.length > 0) {
    // Pick a different character in range.
    const pick = others[Math.floor(Math.random() * others.length)];
    st.head = pick.c.head;
    cur = pick.c;
    curD = pick.d;
    st.timer = 3.0 + Math.random() * 2.0;
  } else if (!cur) {
    st.head = null;
    curD = Infinity;
  } else if (st.timer <= 0) {
    // Only the same character is in range. Look at them again.
    st.timer = 3.0 + Math.random() * 2.0;
  }
  _lookPickHead = st.head;
  _lookPickDist = curD;
}
const _lookStNpc1 = { head: null, timer: 0 };
const _lookStNpc2 = { head: null, timer: 0 };
const _lookStNpc3 = { head: null, timer: 0 };

// ---- Eye pupil look (flat anime eyes) ----
// The pupils follow the head look error. With nothing to look at, the eyes
// make small idle moves now and then.
const _gazeNpc1 = { x: 0, y: 0, tx: 0, ty: 0, timer: 1.4 };
const _gazeNpc2 = { x: 0, y: 0, tx: 0, ty: 0, timer: 2.2 };
const _gazeNpc3 = { x: 0, y: 0, tx: 0, ty: 0, timer: 3.0 };
function updateEyeGaze(eyes, st, lookX, lookY, lookW, dt) {
  st.timer -= dt;
  if (st.timer <= 0) {
    st.timer = 1.1 + Math.random() * 2.2;
    if (Math.random() < 0.75) {
      st.tx = (Math.random() - 0.5) * 1.5;
      st.ty = (Math.random() - 0.5) * 1.1;
    } else {
      st.tx = 0;
      st.ty = 0;
    }
  }
  const w = THREE.MathUtils.clamp(lookW, 0, 1) * 0.85;
  const idleW = 1 - w;
  const wantX = THREE.MathUtils.clamp(lookX, -1, 1) * w + st.tx * idleW;
  const wantY = THREE.MathUtils.clamp(lookY, -1, 1) * w + st.ty * idleW;
  const k = 1 - Math.exp(-dt * 14);
  st.x += (wantX - st.x) * k;
  st.y += (wantY - st.y) * k;
  for (let i = 0; i < eyes.length; i++) setFlatEyeGaze(eyes[i], st.x, st.y);
}

// ---- NPCs watch the player's part when his pants are off and he is close ----
function _hipPartFocus(npcRoot) {
  if (typeof hipPartPivot === 'undefined' || !hipPartPivot.visible) return 0;
  if (typeof player === 'undefined') return 0;
  const d = Math.hypot(player.position.x - npcRoot.position.x, player.position.z - npcRoot.position.z);
  if (d >= 4.6) return 0;
  return smoothstep(4.6, 2.4, d);
}
function _hipPartLookTarget(out) {
  // Middle of the part, in world space.
  hipPartPivot.updateWorldMatrix(true, false);
  out.set(0, -0.085, 0.010);
  hipPartPivot.localToWorld(out);
  return out;
}

const squash = { x: 0, v: 0 };
const lean   = { x: 0, v: 0 };
const npcLean = { x: 0, v: 0 };
const bank   = { x: 0, v: 0 };
const headSX = { x: 0, v: 0 };
const headSZ = { x: 0, v: 0 };
const npcBank = { x: 0, v: 0 };
const npcHeadSZ = { x: 0, v: 0 };

function spring(st, target, k, c, dt) {
  const steps = Math.min(8, Math.max(1, Math.ceil(dt / 0.01)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    st.v += (-k * (st.x - target) - c * st.v) * h;
    st.x += st.v * h;
  }
  return st.x;
}

// An NPC punch lands on the player (called from 15-npc-system.js).
// fx, fz: hit direction (from the NPC fist toward the player). power: 0..1.4.
function playerTakeHit(fx, fz, power) {
  const p = Math.max(0.1, Math.min(1.4, power));
  const cy = Math.cos(player.rotation.y), sy = Math.sin(player.rotation.y);
  const lx = fx * cy - fz * sy;
  const lz = fx * sy + fz * cy;
  // Head snaps away from the punch, then wobbles. Same springs as the NPC head.
  cmbHitHead[0].v += lz * 5.6 * p;
  cmbHitHead[1].v += lx * 6.2 * p;
  cmbHitHead[2].v += lx * 2.4 * p + (Math.random() - 0.5) * 1.2 * p;
  // The body rocks, the knees dip, the camera kicks and the guard hands pull back.
  cmbLean.v += lz * 2.2 * p;
  cmbBank.v += lx * 2.6 * p;
  cmbBounce.v -= 0.5 * p;
  cmbSway.v += lx * 0.35 * p;
  cmbPunchKick = Math.max(cmbPunchKick, Math.min(1, 0.5 * p));
  cmbArmRecoil[0].v -= 1.8 * p;
  cmbArmRecoil[1].v -= 1.8 * p;
  // Torso: the same push and rock as the NPC upper body.
  const ht = cmbHitTorso;
  ht[0].v += lz * 2.0 * p;
  ht[1].v += lx * 2.2 * p;
  ht[2].v += lx * 0.8 * p + (Math.random() - 0.5) * 0.4 * p;
  ht[3].v += lz * 1.5 * p;
  ht[4].v += lx * 1.7 * p;
  ht[5].v += lx * 0.7 * p;
  // Both arms swing and the elbows bend from the same hit.
  for (const ha of [cmbHitArmL, cmbHitArmR]) {
    ha.sx.v += -lz * 2.2 * p + (Math.random() - 0.5) * 0.6 * p;
    ha.sy.v += lz * 0.8 * p;
    ha.sz.v += lx * 1.6 * p;
    ha.ex.v += -1.8 * p * (0.7 + Math.random() * 0.6);
  }
  // Hips rock, like the NPC lower body.
  cmbHitHip[0].v += lz * 2.0 * p;
  cmbHitHip[1].v += lx * 2.6 * p;
  cmbHitHip[2].v += lx * 1.4 * p + (Math.random() - 0.5) * 0.5 * p;
  // The push moves the whole body back, and the planted feet take steps to
  // keep the balance, just like the NPC balance steps.
  player.position.x += fx * 0.09 * p;
  player.position.z += fz * 0.09 * p;
  // Hair lags behind the head snap, then swings back and settles.
  cmbHairSwing[0].v += -fx * 1.0 * p;
  cmbHairSwing[1].v += 0.20 * p;
  cmbHairSwing[2].v += -fz * 1.0 * p;
}

// ---- Luna (npc2) walk: foot-locked leg IK ----
const LUNA_UPLEG = 0.40;
const LUNA_LOLEG = 0.36;
const LUNA_ANKLE_Y = 0.0715;   // ankle height when the sole is flat on the ground
const LUNA_HIPS_Y = 0.778;     // hip height while walking so the legs can reach
const LUNA_DUTY = 0.58;        // part of the step cycle a foot stays on the ground
const LUNA_STRIDE_MAX = 0.48;  // largest front-to-back foot travel on the ground
// Chloe (npc) uses the same walk with her own leg sizes and a smaller hip swing.
const NPC_UPLEG = 0.43;
const NPC_LOLEG = 0.39;
const NPC_ANKLE_Y = 0.0715;
const NPC_WALK_HIPS_Y = 0.866;
const NPC_STRIDE_MAX = 0.48;
const NPC_WALK_SCALE = FEMALE_BODY_TYPES.adult.scale;
const _lunaHipsQ = new THREE.Quaternion();
const _lunaFoot = new THREE.Vector3();

function lunaFootTarget(q, step, liftAmt, out, duty, ankleY) {
  if (duty === undefined) duty = LUNA_DUTY;
  if (ankleY === undefined) ankleY = LUNA_ANKLE_Y;
  const heelLen = 0.060, toeLen = 0.165;
  let t = q % (Math.PI * 2);
  if (t < 0) t += Math.PI * 2;
  const f = t / (Math.PI * 2);
  let z, y, pitch;
  if (f < duty) {
    const u = f / duty;
    z = step * (0.5 - u);
    const heel = (1 - smoothstep(0.0, 0.20, u)) * 0.16;
    const toe = smoothstep(0.66, 1.0, u) * 0.40;
    pitch = (toe - heel) * liftAmt;
    y = ankleY + toeLen * Math.max(0, pitch) + heelLen * Math.max(0, -pitch);
  } else {
    const u = (f - duty) / (1 - duty);
    const s = smoothstep(0, 1, u);
    z = step * (-0.5 + s);
    pitch = (0.40 * (1 - s) - 0.16 * s) * liftAmt;
    y = ankleY + liftAmt * 0.050 * Math.sin(Math.PI * u)
        + toeLen * Math.max(0, pitch) + heelLen * Math.max(0, -pitch);
  }
  out.set(0, y, z);
  return pitch;
}

function lunaLegIK(side, q, step, liftAmt, footX, hipsPos, hipsInvQ, hipsRotX, leg, upleg, loleg, duty, ankleY, offX, offZ, offY, hipX) {
  const pitch = lunaFootTarget(q, step, liftAmt, _lunaFoot, duty, ankleY);
  _lunaFoot.x = side * footX + (offX || 0);
  _lunaFoot.z += (offZ || 0);
  _lunaFoot.y += (offY || 0);
  _lunaFoot.sub(hipsPos).applyQuaternion(hipsInvQ);
  const dx = _lunaFoot.x - side * (hipX || 0.076);
  const dy = _lunaFoot.y;
  const dz = _lunaFoot.z;
  const lat = Math.atan2(dx, -dy);
  const down = Math.hypot(dx, dy);
  const a = upleg || LUNA_UPLEG, b = loleg || LUNA_LOLEG;
  let d = Math.hypot(down, dz);
  d = Math.min(a + b - 0.0015, Math.max(Math.abs(a - b) + 0.002, d));
  const phi = Math.atan2(dz, down);
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const alpha = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const cosK = (a * a + b * b - d * d) / (2 * a * b);
  const bend = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosK)));
  leg.hip.rotation.set(-(phi + alpha), 0, lat);
  leg.knee.rotation.x = bend;
  leg.ankle.rotation.x = pitch - leg.hip.rotation.x - bend - hipsRotX;
}

// ---- Player combat locomotion: world-planted feet + spring body ----
const CMB_UPLEG = 0.44;
const CMB_LOLEG = 0.40;
const CMB_ANKLE_Y = 0.079;   // ankle height with the sole flat on the floor
const CMB_HEEL = 0.075;      // ankle to the heel contact point
const CMB_BALL = 0.120;      // ankle to the ball of the foot (toe pivot)
const cmbFeet = [
  { side: -1, leg: null, init: false, swinging: false, t: 1, dur: 0.22, wx: 0, wy: CMB_ANKLE_Y, wz: 0, yaw: 0, pitch: 0, lift: 0.08, sx: 0, sz: 0, syaw: 0, tx: 0, tz: 0, tyaw: 0 },
  { side: 1, leg: null, init: false, swinging: false, t: 1, dur: 0.22, wx: 0, wy: CMB_ANKLE_Y, wz: 0, yaw: 0, pitch: 0, lift: 0.08, sx: 0, sz: 0, syaw: 0, tx: 0, tz: 0, tyaw: 0 }
];
const cmbLean = { x: 0, v: 0 };
const cmbBank = { x: 0, v: 0 };
const cmbBounce = { x: 0, v: 0 };
const cmbSway = { x: 0, v: 0 };
const cmbArmL = { x: 0, v: 0 };
const cmbArmR = { x: 0, v: 0 };
let combatPrevYawM = null;
let combatYawRate = 0;
let cmbPrevVx = 0, cmbPrevVz = 0;
const _cmbHome = { x: 0, z: 0, yaw: 0 };
const _cmbPlayerQ = new THREE.Quaternion();
const _cmbHipsQ = new THREE.Quaternion();
const _cmbHipsInvQ = new THREE.Quaternion();
const _cmbHipsPos = new THREE.Vector3();
const _cmbAnkle = new THREE.Vector3();
const _cmbHipQ = new THREE.Quaternion();
const _cmbKneeQ = new THREE.Quaternion();
const _cmbParentQ = new THREE.Quaternion();
const _cmbFootQ = new THREE.Quaternion();
const _cmbEuler = new THREE.Euler();
const _cmbYAxis = new THREE.Vector3(0, 1, 0);
const _cmbXAxis = new THREE.Vector3(1, 0, 0);

// Rest spot of one foot on the floor, for a given body position and facing.
function cmbHomePos(side, px, pz, yaw, out) {
  const lx = side * 0.108;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  out.x = px + lx * c;
  out.z = pz - lx * s;
  out.yaw = yaw + side * 0.13;
  return out;
}

// Two-leg IK: put the ankle on its world target and keep the sole flat
// (planted) or pitched (push-off, heel strike). Sets the hip, knee and the
// world-space foot orientation.
function cmbSolveLeg(f, hipsPos, hipsQ, hipsInvQ) {
  const leg = f.leg;
  _cmbAnkle.set(f.wx, f.wy, f.wz).sub(hipsPos).applyQuaternion(hipsInvQ);
  const side = f.side;
  const dx = _cmbAnkle.x - side * 0.085;
  const dy = _cmbAnkle.y;
  const dz = _cmbAnkle.z;
  const lat = Math.atan2(dx, -dy);
  const down = Math.hypot(dx, dy);
  const a = CMB_UPLEG, b = CMB_LOLEG;
  let d = Math.hypot(down, dz);
  d = Math.min(a + b - 0.002, Math.max(Math.abs(a - b) + 0.004, d));
  const phi = Math.atan2(dz, down);
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const alpha = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const cosK = (a * a + b * b - d * d) / (2 * a * b);
  const bend = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosK)));
  const thighX = -(phi + alpha);
  leg.hip.rotation.set(thighX, 0, lat);
  leg.knee.rotation.x = bend;
  _cmbEuler.set(thighX, 0, lat, 'XYZ');
  _cmbHipQ.setFromEuler(_cmbEuler);
  _cmbParentQ.copy(hipsQ).multiply(_cmbHipQ).multiply(_cmbKneeQ.setFromAxisAngle(_cmbXAxis, bend));
  _cmbFootQ.setFromAxisAngle(_cmbYAxis, f.yaw).multiply(_cmbKneeQ.setFromAxisAngle(_cmbXAxis, f.pitch));
  leg.ankle.quaternion.copy(_cmbParentQ.invert()).multiply(_cmbFootQ);
}

const clock = new THREE.Clock();
const HEAD_Y = 0.695;

const fpsEl = document.getElementById('fps');
let fpsFrames = 0;
let fpsStart = performance.now();

// Soft-body physics test switch. Tap the badge to turn it on or off.
// Add ?nophys=1 to the URL to start with physics off.
let physicsOn = !/[?&]nophys=1/.test(location.search);
const physBtnEl = document.getElementById('physBtn');
function updatePhysBtn() {
  if (!physBtnEl) return;
  physBtnEl.textContent = 'Physics: ' + (physicsOn ? 'ON' : 'OFF');
  physBtnEl.classList.toggle('off', !physicsOn);
}
if (physBtnEl) {
  updatePhysBtn();
  physBtnEl.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    physicsOn = !physicsOn;
    updatePhysBtn();
  });
}

// ============ PUNCH AUTO-AIM AT NPC HEAD ============
// In fight mode, when the player is near a standing NPC, the punching arm
// turns toward that NPC's head. So the fist lands on the face at any height.
const _aimHead = new THREE.Vector3();
const _aimSh = new THREE.Vector3();
const _aimFist = new THREE.Vector3();
const _aimAxis = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _aimErr = new THREE.Vector3();
const _aimQ = new THREE.Quaternion();
const _aimQ2 = new THREE.Quaternion();

let cmbAimDist = Infinity;
const _cmbLookGoal = new THREE.Vector3();
const _cmbLookDir = new THREE.Vector3();

function cmbFindHeadTarget(range, dotMin) {
  if (range === undefined) range = 3.0;
  if (dotMin === undefined) dotMin = 0.15;
  const list = [
    { id: 1, root: (typeof npc !== 'undefined') ? npc : null, head: (typeof npcHeadGroup !== 'undefined') ? npcHeadGroup : null },
    { id: 2, root: (typeof npc2 !== 'undefined') ? npc2 : null, head: (typeof npc2HeadGroup !== 'undefined') ? npc2HeadGroup : null },
    { id: 3, root: (typeof npc3 !== 'undefined') ? npc3 : null, head: (typeof npc3HeadGroup !== 'undefined') ? npc3HeadGroup : null }
  ];
  // System NPCs (15-npc-system.js) can be targeted too.
  if (window.NPCSystem && window.NPCSystem.headTargets) {
    const extra = window.NPCSystem.headTargets();
    for (let i = 0; i < extra.length; i++) list.push(extra[i]);
  }
  const fx = Math.sin(player.rotation.y);
  const fz = Math.cos(player.rotation.y);
  let bestD = range;
  let best = null;
  for (let i = 0; i < list.length; i++) {
    const root = list[i].root;
    const head = list[i].head;
    if (!root || !head) continue;
    // A knocked out NPC cannot be targeted.
    if (window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive(list[i].id)) continue;
    const dx = root.position.x - player.position.x;
    const dz = root.position.z - player.position.z;
    const d = Math.hypot(dx, dz);
    if (d >= bestD) continue;
    // The NPC must be in front of the player.
    if (d > 0.2 && (dx * fx + dz * fz) / d < dotMin) continue;
    bestD = d;
    best = list[i];
  }
  if (!best) { cmbAimDist = Infinity; return null; }
  cmbAimDist = bestD;
  best.head.updateWorldMatrix(true, false);
  _aimHead.setFromMatrixPosition(best.head.matrixWorld);
  // Aim a little in front of the face center, toward the player.
  const tx = player.position.x - _aimHead.x;
  const tz = player.position.z - _aimHead.z;
  const tl = Math.hypot(tx, tz);
  if (tl > 0.001) {
    _aimHead.x += (tx / tl) * 0.22;
    _aimHead.z += (tz / tl) * 0.22;
  }
  return _aimHead;
}

function cmbAimPunchArm(arm, x, fb, target) {
  const ext = Math.max(0, Math.min(1.15, x));
  // The aim turns on only as the arm extends into the punch.
  const aim = THREE.MathUtils.clamp((ext - 0.12) / 0.45, 0, 1) * fb;
  if (aim <= 0.001) return;
  arm.shoulder.updateWorldMatrix(true, true);
  arm.shoulder.getWorldPosition(_aimSh);
  _aimFist.set(0, -0.045, 0).applyMatrix4(arm.wrist.matrixWorld);
  _aimDir.copy(_aimFist).sub(_aimSh);
  const rl = _aimDir.length();
  if (rl < 0.001) return;
  _aimDir.multiplyScalar(1 / rl);
  _aimErr.copy(target).sub(_aimFist);
  // Keep only the part of the error that turns the arm around the shoulder.
  _aimErr.addScaledVector(_aimDir, -_aimErr.dot(_aimDir));
  const elen = _aimErr.length();
  if (elen < 0.008) return;
  const ang = Math.min(elen / rl, 0.9) * aim;
  _aimAxis.crossVectors(_aimDir, _aimErr).normalize();
  _aimQ.setFromAxisAngle(_aimAxis, ang);
  arm.shoulder.getWorldQuaternion(_aimQ2);
  _aimQ.multiply(_aimQ2);                            // new world rotation
  arm.shoulder.parent.getWorldQuaternion(_aimQ2);
  _aimQ2.invert().multiply(_aimQ);                   // back to local
  arm.shoulder.quaternion.copy(_aimQ2);
}

function animate() {
  requestAnimationFrame(animate);
  fpsFrames++;
  const fpsNow = performance.now();
  if (fpsNow - fpsStart >= 500) {
    fpsEl.textContent = Math.round(fpsFrames * 1000 / (fpsNow - fpsStart)) + ' FPS';
    fpsFrames = 0;
    fpsStart = fpsNow;
  }
  const dt = Math.min(clock.getDelta(), 0.05);
  // The fight slider is a physical knob: it springs back and wiggles.
  if (typeof updateFightSliderPhysics === 'function') updateFightSliderPhysics(dt);

  // ===================== RAGDOLL MODE =====================
  if (window.Ragdoll && window.Ragdoll.active) {
    window.Ragdoll.update(dt);
    if (window.Ragdoll.playerActive && window.Ragdoll.playerActive()) {
      if (physicsOn) {
        if (window.updateNpcSkirt) window.updateNpcSkirt(dt);
        if (window.updateNpc2Skirt) window.updateNpc2Skirt(dt);
        if (window.updateNpc3Hair) window.updateNpc3Hair(dt);
        if (window.updateNpc3Skirt) window.updateNpc3Skirt(dt);
        if (window.updatePlayerJacket) window.updatePlayerJacket(dt);
      }
      camLookTarget.set(player.position.x, camFocusY, player.position.z);
      camLook.lerp(camLookTarget, 1 - Math.exp(-dt * 7));
      placeCamera();
      renderer.render(scene, camera);
      return;
    }
  }

  // Each NPC has its own ragdoll state. npcInRagdoll means Chloe only.
  const npcInRagdoll = !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive(1));
  const npc2InRagdoll = !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive(2));
  const npc3InRagdoll = !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive(3));
  if (window.BumpBalance) window.BumpBalance.update(dt);
  const anyHug = (typeof hugActive !== 'undefined' && hugActive)
              || (typeof backHugActive !== 'undefined' && backHugActive)
              || (typeof syncDanceActive !== 'undefined' && syncDanceActive)
              || (typeof doggyActive !== 'undefined' && doggyActive);
  const handHolding = (typeof handHoldActive !== 'undefined' && handHoldActive) && !npcInRagdoll;
  const fpLike = firstPersonMode || (typeof combatMode !== 'undefined' && combatMode);
  if (fpLike) playerTurnActive = false;

  if (typeof releaseHandBtn !== 'undefined' && releaseHandBtn) {
    releaseHandBtn.classList.toggle('show', handHolding);
  }

  // ===================== PLAYER MOVEMENT =====================
  const custOpen = !!(window.PlayerCustomize && window.PlayerCustomize.active);
  let tvx = 0, tvz = 0;
  let inputPower = 0;
  if (!anyHug && !custOpen) {
    const mag = Math.hypot(stick.x, stick.y);
    const power = Math.min(mag, 1);
    if (mag > 0.08) {
      const nxRaw = stick.x / mag;
      const nyRaw = stick.y / mag;
      // In first person, push stick up to walk forward. In combat mode the
      // stick follows the finger: up = forward, down = back, right = right.
      const nx = firstPersonMode ? -nxRaw : nxRaw;
      const ny = firstPersonMode ? -nyRaw : nyRaw;
      const cy = Math.cos(camYaw);
      const sy = Math.sin(camYaw);
      // Soft start: small stick tilt = slow walk, full stick = fast run.
      // In combat mode the player walks slower than in normal mode.
      const speedCurve = Math.pow(power, 1.6);
      const moveMax = (typeof combatMode !== 'undefined' && combatMode) ? MAX_SPEED * 0.5 : MAX_SPEED;
      inputPower = power;
      tvx = (cy * nx + sy * ny) * moveMax * speedCurve;
      tvz = (-sy * nx + cy * ny) * moveMax * speedCurve;
    }
  }
  // While turning, do not build up movement speed.
  if (playerTurnActive) { tvx = 0; tvz = 0; inputPower = 0; }
  // Big turn (e.g. walking backward from standing): start pivot turn and lock movement.
  if (!anyHug && !custOpen && !playerTurnActive && !fpLike) {
    const tX = (tvx !== 0 || tvz !== 0) ? tvx : velX;
    const tZ = (tvx !== 0 || tvz !== 0) ? tvz : velZ;
    const tMag = Math.hypot(tX, tZ);
    if (tMag > 0.08) {
      const targetAngle = Math.atan2(tX, tZ);
      let diff = targetAngle - player.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      const absDiff = Math.abs(diff);
      if (absDiff > 1.10) {
        playerTurnActive = true;
        playerTurnT = 0;
        playerTurnStartYaw = player.rotation.y;
        playerTurnDelta = diff;
        playerTurnSign = diff >= 0 ? 1 : -1;
        playerTurnDur = 0.46 + 0.34 * Math.min(1, absDiff / Math.PI);
        tvx = 0; tvz = 0; inputPower = 0;
      }
    }
  }
  const hasInput = inputPower > 0.001;
  {
    // Ramp speed up slowly and brake gently when the stick is released.
    const dvx = tvx - velX;
    const dvz = tvz - velZ;
    const dvLen = Math.hypot(dvx, dvz);
    if (dvLen > 1e-6) {
      const accelRate = hasInput ? (1.8 + 5.2 * inputPower) : 4.6;
      const maxDelta = accelRate * dt;
      if (dvLen <= maxDelta) {
        velX = tvx;
        velZ = tvz;
      } else {
        const k = maxDelta / dvLen;
        velX += dvx * k;
        velZ += dvz * k;
      }
    }
  }

  if (!anyHug && !custOpen && !playerTurnActive) {
    player.position.x += velX * dt;
    player.position.z += velZ * dt;
    player.position.x = THREE.MathUtils.clamp(player.position.x, -LIMIT, LIMIT);
    player.position.z = THREE.MathUtils.clamp(player.position.z, -LIMIT, LIMIT);
  }

  // Player-NPC collision
  if (!anyHug && !handHolding && !npcInRagdoll) {
    const cdx = player.position.x - npc.position.x;
    const cdz = player.position.z - npc.position.z;
    const cd = Math.hypot(cdx, cdz);
    const minD = 0.38;
    if (cd < minD && cd > 0.0001) {
      const nx = cdx / cd, nz = cdz / cd;
      const overlap = minD - cd;

      player.position.x += nx * overlap * 0.35;
      player.position.z += nz * overlap * 0.35;

      const px = -nx * overlap * 0.65;
      const pz = -nz * overlap * 0.65;
      npc.position.x += px;
      npc.position.z += pz;

      npcPush.slideX += px * 14;
      npcPush.slideZ += pz * 14;

      const cy = Math.cos(npc.rotation.y), sy = Math.sin(npc.rotation.y);
      const lx = px * cy - pz * sy;
      const lz = px * sy + pz * cy;
      npcPush.leanZ.v -= lx * 30;
      npcPush.leanX.v += lz * 30;

      // Bump reaction: a fast bump starts the half-ragdoll balance.
      const bbClose = Math.max(0, -(velX * nx + velZ * nz));
      if (window.BumpBalance) window.BumpBalance.bump(0, -nx, -nz, bbClose, npc.rotation.y);
    }
  }

  // Player-NPC2 (Luna) collision
  if (typeof npc2 !== 'undefined' && !anyHug && !npc2InRagdoll) {
    const cdx2 = player.position.x - npc2.position.x;
    const cdz2 = player.position.z - npc2.position.z;
    const cd2 = Math.hypot(cdx2, cdz2);
    const minD2 = 0.38;
    if (cd2 < minD2 && cd2 > 0.0001) {
      const nx = cdx2 / cd2, nz = cdz2 / cd2;
      const overlap = minD2 - cd2;

      player.position.x += nx * overlap * 0.35;
      player.position.z += nz * overlap * 0.35;

      const px = -nx * overlap * 0.65;
      const pz = -nz * overlap * 0.65;
      npc2.position.x += px;
      npc2.position.z += pz;

      npc2Push.slideX += px * 14;
      npc2Push.slideZ += pz * 14;

      const bbClose2 = Math.max(0, -(velX * nx + velZ * nz));
      if (window.BumpBalance) window.BumpBalance.bump(1, -nx, -nz, bbClose2, npc2.rotation.y);
    }
  }

  // Player-NPC3 (Mia) collision
  if (typeof npc3 !== 'undefined' && !anyHug && !npc3InRagdoll) {
    const cdx3 = player.position.x - npc3.position.x;
    const cdz3 = player.position.z - npc3.position.z;
    const cd3 = Math.hypot(cdx3, cdz3);
    const minD3 = 0.38;
    if (cd3 < minD3 && cd3 > 0.0001) {
      const nx = cdx3 / cd3, nz = cdz3 / cd3;
      const overlap = minD3 - cd3;

      player.position.x += nx * overlap * 0.35;
      player.position.z += nz * overlap * 0.35;

      const px = -nx * overlap * 0.65;
      const pz = -nz * overlap * 0.65;
      npc3.position.x += px;
      npc3.position.z += pz;

      npc3Push.slideX += px * 14;
      npc3Push.slideZ += pz * 14;

      const bbClose3 = Math.max(0, -(velX * nx + velZ * nz));
      if (window.BumpBalance) window.BumpBalance.bump(2, -nx, -nz, bbClose3, npc3.rotation.y);
    }
  }

  const speed = Math.hypot(velX, velZ);
  speedRatio = (anyHug || playerTurnActive) ? 0 : Math.min(speed / MAX_SPEED, 1);

  // ===================== COMBAT MOVEMENT DIRECTION =====================
  // The player faces the camera. Movement can go forward, back or sideways.
  const combatOn = (typeof combatMode !== 'undefined' && combatMode);
  combatAnimBlend += ((combatOn ? 1 : 0) - combatAnimBlend) * (1 - Math.exp(-dt * 6));
  let cmbFwd = 0;
  let cmbRight = 0;
  if (combatAnimBlend > 0.001) {
    const pfX = Math.sin(player.rotation.y);
    const pfZ = Math.cos(player.rotation.y);
    // Right side of the player, in world space.
    const prX = -pfZ;
    const prZ = pfX;
    cmbFwd = (velX * pfX + velZ * pfZ) / MAX_SPEED;
    cmbRight = (velX * prX + velZ * prZ) / MAX_SPEED;
  }
  const cmbSpeed = Math.hypot(cmbFwd, cmbRight);
  // Walking backward: mostly backward and not mostly sideways.
  const cmbIsBack = (cmbSpeed > 0.05 && cmbFwd < 0 && Math.abs(cmbFwd) >= Math.abs(cmbRight));
  combatWalkDir += (((cmbIsBack && combatOn) ? -1 : 1) - combatWalkDir) * (1 - Math.exp(-dt * 10));
  // Lower body turns toward the movement direction. A human pelvis turns
  // about 50 degrees each way. The upper body stays facing the camera.
  const cmbHipTarget = (cmbSpeed > 0.03)
    ? THREE.MathUtils.clamp(Math.atan2(cmbRight, Math.abs(cmbFwd)), -0.85, 0.85) * Math.min(1, cmbSpeed * 1.6)
    : 0;
  combatHipYaw += (cmbHipTarget * combatAnimBlend - combatHipYaw) * (1 - Math.exp(-dt * 8));

  // ---- Slow stop: brake pose blend + small settle bounce ----
  const braking = (!hasInput && !anyHug && speed > 0.12)
    ? Math.min(1, speed / (MAX_SPEED * 0.65))
    : 0;
  moveBrake += (braking - moveBrake) * (1 - Math.exp(-dt * 7));
  if (!anyHug && prevMoveSpeed > 0.35 && speed <= 0.35 && !hasInput) {
    squash.v += 0.26 * Math.min(1, 0.35 + prevMoveSpeed / MAX_SPEED);
    headSX.v += 0.14;
  }
  prevMoveSpeed = speed;
  const brk = THREE.MathUtils.clamp(moveBrake, 0, 1);

  // ===================== PLAYER STAGED PIVOT TURN =====================
  let turnRate = 0;
  let pTurnEnv = 0;
  let pTurnLead = 0;
  let pTurnSpineLead = 0;
  let pTurnCrouch = 0;
  let pStepEnv = 0;

  if (!anyHug && !playerTurnActive && !fpLike) {
    const turnX = (tvx !== 0 || tvz !== 0) ? tvx : velX;
    const turnZ = (tvx !== 0 || tvz !== 0) ? tvz : velZ;
    const turnMag = Math.hypot(turnX, turnZ);
    if (turnMag > 0.08) {
    const targetAngle = Math.atan2(turnX, turnZ);
    let diff = targetAngle - player.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    const absDiff = Math.abs(diff);

    if (absDiff > 1.10) {
      playerTurnActive = true;
      playerTurnT = 0;
      playerTurnStartYaw = player.rotation.y;
      playerTurnDelta = diff;
      playerTurnSign = diff >= 0 ? 1 : -1;
      playerTurnDur = 0.46 + 0.34 * Math.min(1, absDiff / Math.PI);
    } else {
      const step = diff * (1 - Math.exp(-dt * 12));
      player.rotation.y += step;
      turnRate = step / Math.max(dt, 0.0001);
    }
    }
  }

  if (playerTurnActive) {
    playerTurnT += dt / playerTurnDur;
    if (playerTurnT >= 1) {
      player.rotation.y = playerTurnStartYaw + playerTurnDelta;
      playerTurnActive = false;
      playerTurnT = 0;
    } else {
      const t = playerTurnT;
      const rootCurve = smoothstep(0.16, 1.0, t);
      player.rotation.y = playerTurnStartYaw + playerTurnDelta * rootCurve;
      turnRate = playerTurnDelta * 2.2;
    }

    const t = Math.min(1, playerTurnT);
    pTurnEnv = Math.sin(Math.PI * t);

    const headEnv = Math.sin(Math.PI * Math.min(1, t / 0.72));
    pTurnLead = 0.80 * playerTurnSign * headEnv;

    const spineStart = 0.10;
    const spineEnv = (t > spineStart)
      ? Math.sin(Math.PI * Math.min(1, (t - spineStart) / (1 - spineStart)))
      : 0;
    pTurnSpineLead = 0.45 * playerTurnSign * spineEnv;

    pTurnCrouch = 0.040 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.10) / 0.8)));

    pStepEnv = (t > 0.14)
      ? Math.sin(Math.PI * Math.min(1, (t - 0.14) / 0.72))
      : 0;
  }

  moveBlend += (speedRatio - moveBlend) * (1 - Math.exp(-dt * 7));
  const amp = moveBlend;
  const idleW = 1 - amp;

  const pStride = Math.pow(amp, 0.55);
  walkPhase += dt * (1.0 + 8.5 * Math.pow(speedRatio, 0.8));
  idlePhase += dt * 1.6;

  const cPhase = Math.cos(walkPhase);
  if (!anyHug && pStride > 0.20 && lastCos !== 0 && Math.sign(cPhase) !== Math.sign(lastCos)) {
    squash.v += 0.62 * pStride;
    headSX.v += 0.30 * pStride;
  }
  lastCos = cPhase;

  spring(squash, 0, 300, 22, dt);
  const sq = THREE.MathUtils.clamp(squash.x, -0.055, 0.06);

  const fwdDirX = Math.sin(player.rotation.y);
  const fwdDirZ = Math.cos(player.rotation.y);
  const fwdRatio = Math.max(0, Math.min(1, (velX * fwdDirX + velZ * fwdDirZ) / MAX_SPEED));
  spring(lean, 0.17 * fwdRatio + 0.02 * speedRatio, 85, 8.5, dt);
  const ln = THREE.MathUtils.clamp(lean.x, -0.14, 0.28);

  spring(bank, THREE.MathUtils.clamp(turnRate * 0.04 * (1 + 0.5 * pTurnEnv), -0.14, 0.14), 70, 7.5, dt);
  const bk = THREE.MathUtils.clamp(bank.x, -0.2, 0.2);

  spring(headSX, -ln * 0.45 - 0.015 * pStride, 130, 10, dt);
  spring(headSZ, -bk * 0.55, 110, 9, dt);
  const hsx = THREE.MathUtils.clamp(headSX.x, -0.2, 0.2);
  const hsz = THREE.MathUtils.clamp(headSZ.x, -0.2, 0.2);

  const sw = Math.sin(walkPhase);
  const cw = Math.cos(walkPhase);
  const swArm = Math.sin(walkPhase - 0.22);
  // Walking backward reverses the leg and arm swing.
  const swC = sw * combatWalkDir;
  const swArmC = swArm * combatWalkDir;

  // ---- Player base pose ----
  const playerIdleBend = 0.20 * idleW;
  const stepBob = Math.cos(2 * walkPhase);
  const stepBobLag = Math.cos(2 * walkPhase + 0.5);
  hips.position.x = 0.006 * pStride * sw;
  hips.position.y = HIP_Y - 0.004 * idleW + 0.022 * pStride * stepBob - pTurnCrouch - 0.030 * brk;
  hips.position.z = 0;
  hips.rotation.x = -0.035 * brk;
  // Keep the pelvis almost square while walking so each leg swings straight forward and back.
  hips.rotation.y = 0.010 * pStride * sw;
  hips.rotation.z = 0.006 * pStride * cw + 0.012 * idleW * Math.sin(idlePhase * 0.6);

  spine.rotation.x = ln - 0.10 * brk + 0.018 * pStride * Math.cos(2 * walkPhase + 0.6) + 0.02 * idleW + pTurnCrouch * 1.4;
  spine.rotation.y = -0.10 * pStride * sw + pTurnSpineLead;
  spine.rotation.z = bk - 0.03 * pStride * cw - 0.03 * brk * sw + 0.02 * idleW * Math.sin(idlePhase * 0.5);
  spine.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
  spine.position.z = 0;

  // ---- Player head look at the closest character ----
  _lookPickClosest(player, player.position.x, player.position.z);
  const pdist = _lookPickDist;
  const pLookHead = _lookPickHead;

  const idlePYaw = 0.07 * pStride * sw + 0.075 * idleW * Math.sin(idlePhase * 0.43);
  const idlePPitch = hsx + 0.018 * idleW * Math.sin(idlePhase * 0.7) - 0.02 * idleW;

  let pTargetYaw = idlePYaw;
  let pTargetPitch = idlePPitch;
  let pBodyTargetYaw = 0;
  let pBodyTargetPitch = 0;

  if (!anyHug && !handHolding && !npcInRagdoll && !fpLike && pLookHead && pdist < 5.2 && pdist > 0.15) {
    const pLookW = smoothstep(5.2, 2.8, pdist) * (1 - 0.35 * pStride) * (1 - 0.9 * pTurnEnv);

    pLookHead.localToWorld(_lookTarget.set(0, 0.018, 0.160));
    chest.updateWorldMatrix(true, false);
    chest.worldToLocal(_lookLocal.copy(_lookTarget));

    const dx = _lookLocal.x - headGroup.position.x;
    const dy = _lookLocal.y - headGroup.position.y;
    const dz = _lookLocal.z - headGroup.position.z;

    const yawToFace = Math.atan2(dx, dz);
    const pitchToFace = -Math.atan2(dy, Math.hypot(dx, dz));

    const clampedYaw = THREE.MathUtils.clamp(yawToFace, -0.88, 0.88);
    const clampedPitch = THREE.MathUtils.clamp(pitchToFace, -0.45, 0.45);
    pTargetYaw = THREE.MathUtils.lerp(idlePYaw, clampedYaw, pLookW);
    pTargetPitch = THREE.MathUtils.lerp(idlePPitch, clampedPitch, pLookW);
    // Upper body tilts a little with the head look.
    pBodyTargetYaw = clampedYaw * pLookW * 0.60;
    pBodyTargetPitch = clampedPitch * pLookW * 0.24;
  }

  const pHeadLerp = 1 - Math.exp(-dt * 6.0);
  playerHeadYaw += (pTargetYaw - playerHeadYaw) * pHeadLerp;
  playerHeadPitch += (pTargetPitch - playerHeadPitch) * pHeadLerp;
  playerBodyYaw += (pBodyTargetYaw - playerBodyYaw) * pHeadLerp;
  playerBodyPitch += (pBodyTargetPitch - playerBodyPitch) * pHeadLerp;
  // The turn goes to the upper torso only. The lower torso stays with the hips.
  chest.rotation.y = playerBodyYaw;
  chest.rotation.x = playerBodyPitch;
  // Reset the roll too. Combat hits add roll to the chest, and without this
  // reset the roll adds up and the shoulders stay tilted after the fight.
  chest.rotation.z = 0;

  headGroup.position.x = 0;
  headGroup.position.y = (HEAD_Y - PLAYER_CHEST_Y) + 0.011 * pStride * stepBobLag;
  headGroup.scale.set(1 / (1 + sq * 0.5), 1 / (1 - sq), 1 / (1 + sq * 0.5));
  headGroup.rotation.x = playerHeadPitch - playerBodyPitch + pTurnCrouch * 0.8 + 0.022 * pStride * stepBobLag + 0.09 * brk;
  headGroup.rotation.y = playerHeadYaw - playerBodyYaw + (pTurnLead - pTurnSpineLead) - 0.05 * pStride * sw;
  headGroup.rotation.z = hsz + 0.020 * pStride * sw;

  const breath = 0.5 + 0.5 * Math.sin(idlePhase);
  const bs = 1 + 0.014 * breath * idleW;
  torso.scale.set(bs, 1 + 0.007 * breath * idleW, 0.70 * bs);

  // Narrow the leg splay while walking: straight legs, no sideways drift.
  const legSplay = 0.03 * (1 - pStride);
  legL.hip.rotation.z = -legSplay - 0.03 * brk;
  legR.hip.rotation.z =  legSplay + 0.03 * brk;

  const A = 0.52;
  const legWalkP = pStride * (1 - 0.75 * pStepEnv);
  legL.hip.rotation.x = -A * swC * legWalkP - playerIdleBend * 0.45;
  legR.hip.rotation.x =  A * swC * legWalkP - playerIdleBend * 0.45;
  const kneeB = 0.98;
  legL.knee.rotation.x = Math.pow(Math.max(0, cw), 1.35) * kneeB * legWalkP + playerIdleBend + 0.16 * brk;
  legR.knee.rotation.x = Math.pow(Math.max(0, -cw), 1.35) * kneeB * legWalkP + playerIdleBend + 0.16 * brk;
  legL.ankle.rotation.x = -0.18 * swC * legWalkP - playerIdleBend * 0.55 - 0.06 * brk;
  legR.ankle.rotation.x =  0.18 * swC * legWalkP - playerIdleBend * 0.55 - 0.06 * brk;
  // The combat foot IK sets these axes, so reset them to the idle pose.
  legL.hip.rotation.y = 0;
  legR.hip.rotation.y = 0;
  legL.ankle.rotation.y = 0;
  legL.ankle.rotation.z = 0;
  legR.ankle.rotation.y = 0;
  legR.ankle.rotation.z = 0;

  if (pStepEnv > 0.001) {
    const leadL = playerTurnSign > 0;
    const leadHip = leadL ? legL : legR;
    const support = leadL ? legR : legL;
    const lift = pStepEnv;

    leadHip.hip.rotation.x -= 0.55 * lift;
    leadHip.hip.rotation.z += (leadL ? 1 : -1) * 0.14 * lift;
    leadHip.knee.rotation.x += 0.95 * lift;
    leadHip.ankle.rotation.x -= 0.20 * lift;

    support.knee.rotation.x += 0.20 * lift;
    support.hip.rotation.z += (leadL ? -1 : 1) * 0.05 * lift;
  }

  const armA = 0.50;
  const swElbow = Math.sin(walkPhase - 0.10);
  const armWalkP = pStride * (1 - 0.6 * pStepEnv);

  armL.shoulder.rotation.x =  armA * swArmC * armWalkP + 0.035 * idleW * Math.sin(idlePhase * 0.8) - 0.05 * brk;
  armR.shoulder.rotation.x = -armA * swArmC * armWalkP + 0.035 * idleW * Math.sin(idlePhase * 0.8 + 1.7) - 0.05 * brk;
  armL.shoulder.rotation.y = 0;
  armR.shoulder.rotation.y = 0;
  armL.shoulder.rotation.z = -(0.11 + 0.012 * idleW * Math.sin(idlePhase * 0.9)) - 0.12 * pStepEnv - 0.16 * brk;
  armR.shoulder.rotation.z =  (0.11 + 0.012 * idleW * Math.sin(idlePhase * 0.9 + 1.2)) + 0.12 * pStepEnv + 0.16 * brk;

  const swElbowC = swElbow * combatWalkDir;
  armL.elbow.rotation.x = -(0.16 + 0.58 * armWalkP * Math.max(0, -swElbowC) + 0.05 * idleW + 0.14 * pStepEnv + 0.18 * brk);
  armR.elbow.rotation.x = -(0.16 + 0.58 * armWalkP * Math.max(0,  swElbowC) + 0.05 * idleW + 0.14 * pStepEnv + 0.18 * brk);
  armL.elbow.rotation.y = 0;
  armR.elbow.rotation.y = 0;
  armL.elbow.rotation.z = 0;
  armR.elbow.rotation.z = 0;

  armL.wrist.rotation.x =  0.10 * armWalkP * Math.sin(walkPhase - 0.45) * combatWalkDir + 0.04 * brk;
  armR.wrist.rotation.x = -0.10 * armWalkP * Math.sin(walkPhase - 0.45) * combatWalkDir + 0.04 * brk;
  armL.wrist.rotation.z = 0;
  armR.wrist.rotation.z = 0;

  // ---- Combat movement overlay: planted feet + body physics ----
  if (combatAnimBlend > 0.001) {
    const cb = combatAnimBlend;
    const sideAbs = (cmbSpeed > 0.001) ? Math.min(1, Math.abs(cmbRight) / cmbSpeed) : 0;

    // ===== 1. Body physics =====
    const yaw = player.rotation.y;
    if (combatPrevYawM === null) combatPrevYawM = yaw;
    let dYawM = yaw - combatPrevYawM;
    dYawM = Math.atan2(Math.sin(dYawM), Math.cos(dYawM));
    combatPrevYawM = yaw;
    const yawRate = (dt > 0.0001) ? dYawM / dt : 0;
    combatYawRate += (yawRate - combatYawRate) * (1 - Math.exp(-dt * 12));

    const pfX = Math.sin(yaw), pfZ = Math.cos(yaw);
    const prX = -pfZ, prZ = pfX;
    let aWx = (dt > 0.0001) ? (velX - cmbPrevVx) / dt : 0;
    let aWz = (dt > 0.0001) ? (velZ - cmbPrevVz) / dt : 0;
    cmbPrevVx = velX; cmbPrevVz = velZ;
    aWx = THREE.MathUtils.clamp(aWx, -14, 14);
    aWz = THREE.MathUtils.clamp(aWz, -14, 14);
    const aF = aWx * pfX + aWz * pfZ;
    const aR = aWx * prX + aWz * prZ;
    const vFwd = velX * pfX + velZ * pfZ;
    const vRight = velX * prX + velZ * prZ;

    // Speed and accel tip the body; the turn banks it. Springs give weight.
    spring(cmbLean, THREE.MathUtils.clamp(vFwd * 0.050 + aF * 0.016, -0.20, 0.30), 70, 11, dt);
    const bodyLean = THREE.MathUtils.clamp(cmbLean.x, -0.22, 0.32) * cb;
    spring(cmbBank, THREE.MathUtils.clamp(vRight * 0.038 + aR * 0.014 - combatYawRate * 0.050, -0.22, 0.22), 60, 9, dt);
    const bodyBank = THREE.MathUtils.clamp(cmbBank.x, -0.24, 0.24) * cb;
    spring(cmbBounce, 0, 210, 17, dt);
    const bodyDip = THREE.MathUtils.clamp(cmbBounce.x, -0.06, 0.03) * cb;

    // ===== 2. World-planted feet =====
    const feet = cmbFeet;
    if (!feet[0].init) {
      for (let i = 0; i < 2; i++) {
        const f = feet[i];
        f.leg = (i === 0) ? legL : legR;
        cmbHomePos(f.side, player.position.x, player.position.z, yaw, _cmbHome);
        f.wx = _cmbHome.x; f.wz = _cmbHome.z; f.yaw = _cmbHome.yaw;
        f.wy = CMB_ANKLE_Y; f.pitch = 0;
        f.swinging = false; f.t = 1; f.dur = 0.22;
        f.tx = f.wx; f.tz = f.wz; f.tyaw = f.yaw;
        f.init = true;
      }
      combatPrevYawM = yaw;
      cmbBounce.x = 0; cmbBounce.v = 0;
    }
    const moveSpeed = Math.hypot(velX, velZ);
    const stepLen = Math.min(0.86, 0.36 + 0.17 * moveSpeed);
    const canStep = !anyHug && !handHolding;

    // Advance swinging feet and land them with a small body dip.
    for (let i = 0; i < 2; i++) {
      const f = feet[i];
      if (!f.swinging) continue;
      f.t += dt / f.dur;
      if (f.t >= 1) {
        f.t = 1; f.swinging = false;
        f.wx = f.tx; f.wz = f.tz; f.yaw = f.tyaw;
        const imp = 0.35 + 1.05 * Math.min(1, moveSpeed / 2.6) + 0.5 * Math.min(1, Math.abs(combatYawRate) / 3);
        cmbBounce.v -= 0.55 * imp;
      }
    }

    // Weight moves over the planted foot; a swinging foot carries little.
    let wSum = 0, wSide = 0;
    for (let i = 0; i < 2; i++) {
      const f = feet[i];
      const w = f.swinging ? 0.15 : 1;
      wSum += w; wSide += f.side * w;
    }
    spring(cmbSway, 0.030 * (wSide / wSum), 80, 12, dt);
    const bodySway = THREE.MathUtils.clamp(cmbSway.x, -0.045, 0.045) * cb;

    // Start a new step when a planted foot is pulled too far behind the body
    // or when the body has turned too far away from the foot.
    // When the player stops, each foot steps back to its rest spot quickly,
    // so the character returns to the idle stance.
    const settling = moveSpeed < 0.12 && Math.abs(combatYawRate) < 0.8;
    if (canStep) {
      let wantIdx = -1, wantScore = 0;
      const otherSwinging = feet[0].swinging || feet[1].swinging;
      for (let i = 0; i < 2; i++) {
        const f = feet[i];
        if (f.swinging) continue;
        cmbHomePos(f.side, player.position.x, player.position.z, yaw, _cmbHome);
        const bx = _cmbHome.x - f.wx, bz = _cmbHome.z - f.wz;
        const along = moveSpeed > 0.05 ? (bx * velX + bz * velZ) / moveSpeed : 0;
        let yawErr = _cmbHome.yaw - f.yaw;
        yawErr = Math.atan2(Math.sin(yawErr), Math.cos(yawErr));
        const err = Math.hypot(bx, bz);
        const wantPos = settling
          ? err > 0.055
          : (along > stepLen * 0.5 || err > stepLen * 0.85);
        const wantYaw = settling ? Math.abs(yawErr) > 0.09 : Math.abs(yawErr) > 0.34;
        if (!(wantPos || wantYaw)) continue;
        // Lift only one foot at a time unless a foot is badly stretched.
        if (otherSwinging && err < stepLen * 1.15) continue;
        const score = settling
          ? (err * 2.5 + Math.abs(yawErr))
          : (Math.max(0, along) + Math.abs(yawErr) * 0.4);
        if (score > wantScore) { wantScore = score; wantIdx = i; }
      }
      if (wantIdx >= 0) {
        const f = feet[wantIdx];
        const dur = settling
          ? 0.15
          : THREE.MathUtils.clamp(0.5 * stepLen / Math.max(moveSpeed, 1.0), 0.13, 0.28);
        // Predict where the body and the facing will be when the foot lands.
        const pxF = player.position.x + velX * dur;
        const pzF = player.position.z + velZ * dur;
        const yawF = yaw + combatYawRate * dur * 0.9;
        cmbHomePos(f.side, pxF, pzF, yawF, _cmbHome);
        let tx = _cmbHome.x, tz = _cmbHome.z;
        if (moveSpeed > 0.12) {
          const lead = 0.5 * stepLen;
          tx += (velX / moveSpeed) * lead;
          tz += (velZ / moveSpeed) * lead;
        }
        f.swinging = true; f.t = 0; f.dur = dur;
        f.sx = f.wx; f.sz = f.wz; f.syaw = f.yaw;
        f.tx = tx; f.tz = tz; f.tyaw = _cmbHome.yaw;
        f.lift = settling
          ? 0.035
          : 0.050 + 0.050 * Math.min(1, moveSpeed / 2.6) + 0.020 * Math.min(1, Math.abs(combatYawRate) / 3);
      }
    }

    // Foot positions for this frame.
    for (let i = 0; i < 2; i++) {
      const f = feet[i];
      if (f.swinging) {
        const s = Math.min(1, f.t);
        const es = s * s * (3 - 2 * s);
        f.wx = f.sx + (f.tx - f.sx) * es;
        f.wz = f.sz + (f.tz - f.sz) * es;
        let dy = f.tyaw - f.syaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        f.yaw = f.syaw + dy * es;
        // Toe pushes off, the foot swings through, the heel lands first.
        const push = Math.pow(1 - s, 1.7) * (0.30 + 0.25 * Math.min(1, moveSpeed / 2.5));
        const strike = Math.sin(Math.PI * THREE.MathUtils.clamp((s - 0.30) / 0.62, 0, 1)) * 0.20;
        f.pitch = push - strike;
      } else {
        // Planted: the foot stays fixed in the world. It only rolls up onto
        // the toe when the body has moved past it, ready for the next step.
        cmbHomePos(f.side, player.position.x, player.position.z, yaw, _cmbHome);
        const bx = _cmbHome.x - f.wx, bz = _cmbHome.z - f.wz;
        const along = moveSpeed > 0.05 ? (bx * velX + bz * velZ) / moveSpeed : 0;
        const roll = smoothstep(stepLen * 0.22, stepLen * 0.52, along) * (settling ? 0 : 1);
        f.pitch = roll * 0.42;
      }
      f.wy = CMB_ANKLE_Y + CMB_BALL * Math.max(0, f.pitch) + CMB_HEEL * Math.max(0, -f.pitch);
      if (f.swinging) f.wy += f.lift * Math.sin(Math.PI * Math.min(1, f.t));
    }

    // ===== 3. Body pose from physics =====
    // Athletic stance: hips sit lower so the knees stay soft.
    hips.position.x += bodySway;
    hips.position.y += -0.040 * cb + bodyDip;
    hips.rotation.x += bodyLean;
    hips.rotation.z += bodyBank;
    // The spine shares the lean; the head stays almost level.
    spine.rotation.x += bodyLean * 0.35;
    spine.rotation.z += bodyBank * 0.50;

    // Lower body turns toward the move direction; the upper body stays
    // square to the camera and the head stays on the camera direction.
    const hy = combatHipYaw * cb;
    const torsoShare = 0.32 * sideAbs;
    hips.rotation.y -= hy;
    spine.rotation.y += hy * (0.94 - torsoShare);
    chest.rotation.y = playerBodyYaw + hy * 0.06;
    headGroup.rotation.y += hy * torsoShare;

    // The head and chest lead into a turn, the body follows.
    const turnLead = THREE.MathUtils.clamp(combatYawRate * 0.045, -0.22, 0.22) * cb;
    spine.rotation.y += turnLead * 0.25;
    chest.rotation.y += turnLead * 0.55;
    headGroup.rotation.y += turnLead * 0.60;
    headGroup.rotation.x -= bodyLean * 0.60;
    headGroup.rotation.z -= bodyBank * 0.85;

    // ===== 4. Foot IK =====
    _cmbPlayerQ.setFromEuler(player.rotation);
    _cmbHipsQ.setFromEuler(hips.rotation).premultiply(_cmbPlayerQ);
    _cmbHipsPos.set(hips.position.x, hips.position.y, hips.position.z)
      .applyQuaternion(_cmbPlayerQ).add(player.position);
    _cmbHipsInvQ.copy(_cmbHipsQ).invert();
    for (let i = 0; i < 2; i++) cmbSolveLeg(feet[i], _cmbHipsPos, _cmbHipsQ, _cmbHipsInvQ);

    // ===== 5. Arms swing from the steps =====
    // One arm goes back and the other arm goes forward, opposite to the
    // legs. The step direction (forward, back or sideways) sets the swing.
    const stepAx = moveSpeed > 0.06 ? velX / moveSpeed : pfX;
    const stepAz = moveSpeed > 0.06 ? velZ / moveSpeed : pfZ;
    const aL0 = (feet[0].wx - player.position.x) * stepAx + (feet[0].wz - player.position.z) * stepAz;
    const aR0 = (feet[1].wx - player.position.x) * stepAx + (feet[1].wz - player.position.z) * stepAz;
    // Only the difference matters: the fixed stance offset cancels out.
    // The arm on the side of the forward leg swings back, the other forward.
    let armSwing = (aL0 - aR0) * 1.30;
    // During a turn the arms trail behind the turn a little.
    armSwing += combatYawRate * 0.035;
    armSwing = THREE.MathUtils.clamp(armSwing, -0.58, 0.58);
    spring(cmbArmL, 0.16 + armSwing, 85, 11, dt);
    spring(cmbArmR, 0.16 - armSwing, 85, 11, dt);
    armL.shoulder.rotation.x = THREE.MathUtils.lerp(cmbArmL.x, armL.shoulder.rotation.x, 1 - cb);
    armR.shoulder.rotation.x = THREE.MathUtils.lerp(cmbArmR.x, armR.shoulder.rotation.x, 1 - cb);
    armL.shoulder.rotation.z = THREE.MathUtils.lerp(-(0.16 + 0.10 * sideAbs), armL.shoulder.rotation.z, 1 - cb);
    armR.shoulder.rotation.z = THREE.MathUtils.lerp( (0.16 + 0.10 * sideAbs), armR.shoulder.rotation.z, 1 - cb);
    // The elbow bends more when that arm comes forward.
    armL.elbow.rotation.x = THREE.MathUtils.lerp(-(0.42 + 0.50 * Math.max(0, -armSwing * 1.6)), armL.elbow.rotation.x, 1 - cb);
    armR.elbow.rotation.x = THREE.MathUtils.lerp(-(0.42 + 0.50 * Math.max(0,  armSwing * 1.6)), armR.elbow.rotation.x, 1 - cb);
    armL.elbow.rotation.y = 0;
    armR.elbow.rotation.y = 0;

    // ===== 6. Fight stance: both hands up in a guard =====
    // Open guard: both elbows are out, and the fists are wide apart and a
    // little forward of the body. Both hands bob a little with the breath.
    const fightTarget = (typeof fightMode !== 'undefined' && fightMode && combatOn) ? 1 : 0;
    fightBlend += (fightTarget - fightBlend) * (1 - Math.exp(-dt * 9));
    if (fightBlend > 0.001) {
      const fb = fightBlend;
      const bob = Math.sin(idlePhase * 2.0) * 0.035 * fb;
      armL.shoulder.rotation.x = THREE.MathUtils.lerp(armL.shoulder.rotation.x, -0.88 + bob, fb);
      armR.shoulder.rotation.x = THREE.MathUtils.lerp(armR.shoulder.rotation.x, -0.78 - bob, fb);
      armL.shoulder.rotation.y = THREE.MathUtils.lerp(armL.shoulder.rotation.y, -0.14, fb);
      armR.shoulder.rotation.y = THREE.MathUtils.lerp(armR.shoulder.rotation.y,  0.14, fb);
      armL.shoulder.rotation.z = THREE.MathUtils.lerp(armL.shoulder.rotation.z, -0.22, fb);
      armR.shoulder.rotation.z = THREE.MathUtils.lerp(armR.shoulder.rotation.z,  0.22, fb);
      armL.elbow.rotation.x = THREE.MathUtils.lerp(armL.elbow.rotation.x, -1.68 - bob, fb);
      armR.elbow.rotation.x = THREE.MathUtils.lerp(armR.elbow.rotation.x, -1.82 + bob, fb);
      armL.wrist.rotation.x = THREE.MathUtils.lerp(armL.wrist.rotation.x, -0.28, fb);
      armR.wrist.rotation.x = THREE.MathUtils.lerp(armR.wrist.rotation.x, -0.28, fb);
      // Shoulders hunch a little and the head tucks down.
      spine.rotation.x += 0.055 * fb;
      headGroup.rotation.x -= 0.045 * fb;

      // ---- Slider punch physics (Half Sword style) ----
      // The slider is a physical knob. Slide right: the RIGHT arm loads back
      // and the left arm reaches forward. Drag it across to the left: the
      // right arm swings through and punches. Drag back to the right: the
      // left arm punches. The arms follow the knob through springs, so a fast
      // slide gives a fast punch, and the shoulder turns with the arm.
      const slideNow = (typeof fightSlider !== 'undefined') ? fightSlider : 0;
      const sn = Math.max(-1, Math.min(1, slideNow));
      const rightAmt = THREE.MathUtils.clamp(sn / 0.8, 0, 1);    // knob to the right
      const leftAmt  = THREE.MathUtils.clamp(-sn / 0.8, 0, 1);   // knob to the left
      // x > 0 = arm reaching out (punch), x < 0 = arm loaded back.
      const tgtL = rightAmt - 0.32 * leftAmt;
      const tgtR = leftAmt - 0.32 * rightAmt;
      spring(cmbPunch[0], tgtL, 320, 16, dt);
      spring(cmbPunch[1], tgtR, 320, 16, dt);
      // Hard limit on how far back the arm can go. The spring still jiggles
      // a little past the charge target (-0.32), but it cannot wind far back.
      cmbPunch[0].x = THREE.MathUtils.clamp(cmbPunch[0].x, -0.38, 1.3);
      cmbPunch[1].x = THREE.MathUtils.clamp(cmbPunch[1].x, -0.38, 1.3);
      if (cmbPunch[0].x <= -0.38 && cmbPunch[0].v < 0) cmbPunch[0].v = 0;
      if (cmbPunch[1].x <= -0.38 && cmbPunch[1].v < 0) cmbPunch[1].v = 0;
      // Map the physics value to the arm joints.
      const cmbApplyPunchArm = (arm, side, st, bob, recoil) => {
        const xx = st.x + (recoil || 0);
        const ext = Math.max(0, xx);
        const pull = Math.max(0, -xx);
        // Open guard: elbows flare out (gZ) and the fists sit wide and
        // forward. The arm bends less, so the hands are not tight to the chin.
        const gX = side < 0 ? -0.88 : -0.78;
        const gY = side < 0 ? -0.14 :  0.14;
        const gZ = side < 0 ? -0.22 :  0.22;
        const gE = side < 0 ? -1.68 : -1.82;
        // Full punch: a HOOK. The elbow lifts out to the side and comes
        // forward, the elbow stays bent, and the forearm sweeps across the
        // front to the body center line at chest height.
        // The punch lands higher (face level), so the shoulder lifts more.
        const pX = -0.85;
        const pY = side < 0 ?  1.35 : -1.35;
        const pZ = side < 0 ? -1.05 :  1.05;
        const pE = side < 0 ? -1.10 : -1.10;
        // Loaded arm (pull): the hook wind-up pose. The elbow goes up to
        // shoulder height and out to the side, a little behind the fist.
        // The arm makes an L shape (about 90 degrees at the elbow), and the
        // forearm is near level, so the fist is at shoulder height.
        const pk = pull / 0.45;
        const pSX = -0.10;
        const pSY = side * 0.15;
        const pSZ = side * 1.60;
        const pEX = -2.10;
        const sX = gX + pk * (pSX - gX) + ext * (pX - gX) + bob;
        const sY = gY + pk * (pSY - gY) + ext * (pY - gY);
        const sZ = gZ + pk * (pSZ - gZ) + ext * (pZ - gZ);
        const eX = gE + pk * (pEX - gE) + ext * (pE - gE);
        const wX = -0.28 + ext * (0.06 - (-0.28));
        arm.shoulder.rotation.x = THREE.MathUtils.lerp(arm.shoulder.rotation.x, sX, fb);
        arm.shoulder.rotation.y = THREE.MathUtils.lerp(arm.shoulder.rotation.y, sY, fb);
        arm.shoulder.rotation.z = THREE.MathUtils.lerp(arm.shoulder.rotation.z, sZ, fb);
        arm.elbow.rotation.x = THREE.MathUtils.lerp(arm.elbow.rotation.x, eX, fb);
        // Tilt the forearm and fist inward, toward the other hand. This turns
        // only the elbow joint, so the elbow stays at the same place. During
        // a punch the tilt fades out, so the arm reaches straight forward.
        const eZ = (side < 0 ? 0.26 : -0.26) * (1 - 0.9 * ext);
        arm.elbow.rotation.z = THREE.MathUtils.lerp(arm.elbow.rotation.z, eZ, fb);
        arm.wrist.rotation.x = THREE.MathUtils.lerp(arm.wrist.rotation.x, wX, fb);
      };
      // Hit reaction springs: a hit knocks the arm back, then it settles.
      spring(cmbArmRecoil[0], 0, 150, 10, dt);
      spring(cmbArmRecoil[1], 0, 150, 10, dt);
      cmbApplyPunchArm(armL, -1, cmbPunch[0], bob, cmbArmRecoil[0].x);
      cmbApplyPunchArm(armR,  1, cmbPunch[1], bob, cmbArmRecoil[1].x);

      // Torso follows the arms: a left punch twists the chest to the right,
      // loading an arm twists it the other way. The head stays on the camera.
      const extL = Math.max(0, cmbPunch[0].x), extR = Math.max(0, cmbPunch[1].x);
      const pullL = Math.max(0, -cmbPunch[0].x), pullR = Math.max(0, -cmbPunch[1].x);
      const twist = (extL - extR) * 0.72 + (pullR - pullL) * 0.42;
      spine.rotation.y += twist * 0.55 * fb;
      chest.rotation.y += twist * 0.45 * fb;
      headGroup.rotation.y -= twist * 0.85 * fb;
      spine.rotation.x += (extL + extR) * 0.17 * fb;
      // Whole body drives into the punch: the hips turn, shift toward the
      // punching side, push forward and dip. The feet stay planted, so the
      // legs bend to follow the hips.
      hips.rotation.y += twist * 0.50 * fb;
      hips.position.x += (extR - extL) * 0.055 * fb;
      hips.position.z += (extL + extR) * 0.065 * fb;
      hips.position.y -= (extL + extR) * 0.030 * fb;
      hips.rotation.x += (extL + extR) * 0.05 * fb;
      chest.rotation.x += (extL + extR) * 0.06 * fb;
      // Hit reaction on the pelvis: an NPC punch rocks the hips. The planted
      // feet stay fixed, so the legs bend to follow the hips.
      spring(cmbHitHip[0], 0, 80, 6.0, dt);
      spring(cmbHitHip[1], 0, 80, 6.5, dt);
      spring(cmbHitHip[2], 0, 80, 6.0, dt);
      const hhp = THREE.MathUtils.clamp(cmbHitHip[0].x, -0.22, 0.22) * fb;
      const hhr = THREE.MathUtils.clamp(cmbHitHip[1].x, -0.24, 0.24) * fb;
      const hhy2 = THREE.MathUtils.clamp(cmbHitHip[2].x, -0.25, 0.25) * fb;
      hips.rotation.x += hhp;
      hips.rotation.z += hhr;
      hips.rotation.y += hhy2;
      hips.position.y -= Math.abs(hhp) * 0.05;
      _cmbPlayerQ.setFromEuler(player.rotation);
      _cmbHipsQ.setFromEuler(hips.rotation).premultiply(_cmbPlayerQ);
      _cmbHipsPos.set(hips.position.x, hips.position.y, hips.position.z)
        .applyQuaternion(_cmbPlayerQ).add(player.position);
      _cmbHipsInvQ.copy(_cmbHipsQ).invert();
      for (let i = 0; i < 2; i++) cmbSolveLeg(cmbFeet[i], _cmbHipsPos, _cmbHipsQ, _cmbHipsInvQ);
      // Auto-aim: the punching arm turns to the nearest NPC head. This runs
      // after the body pose, so the arm aims from the real shoulder position.
      const aimTarget = cmbFindHeadTarget();
      // The upper body tilts toward the head: forward and down for a short
      // NPC, back for a tall one. It acts only while a punch extends.
      let aimW = 0;
      if (aimTarget) {
        aimW = Math.max(
          THREE.MathUtils.clamp((extL - 0.12) / 0.45, 0, 1),
          THREE.MathUtils.clamp((extR - 0.12) / 0.45, 0, 1)
        ) * fb;
      }
      let tiltT = 0;
      if (aimTarget && aimW > 0.001) {
        armL.shoulder.updateWorldMatrix(true, false);
        armL.shoulder.getWorldPosition(_aimSh);
        const hd = Math.hypot(aimTarget.x - _aimSh.x, aimTarget.z - _aimSh.z);
        const elev = Math.atan2(aimTarget.y - _aimSh.y, Math.max(hd, 0.2));
        tiltT = THREE.MathUtils.clamp(-elev * 0.95, -0.48, 0.55) * aimW;
      }
      cmbAimTilt += (tiltT - cmbAimTilt) * (1 - Math.exp(-dt * 13));
      if (Math.abs(cmbAimTilt) > 0.0005) {
        spine.rotation.x += cmbAimTilt * 0.55;
        chest.rotation.x += cmbAimTilt * 0.45;
      }
      if (aimTarget) {
        cmbAimPunchArm(armL, cmbPunch[0].x, fb, aimTarget);
        cmbAimPunchArm(armR, cmbPunch[1].x, fb, aimTarget);
      }
      // Fight-mode punches on a system NPC head (15-npc-system.js): the head
      // wobbles with physics. There is no damage and no knockout.
      if (window.NPCSystem && window.NPCSystem.punchImpactCheck) {
        window.NPCSystem.punchImpactCheck(armL, 0, cmbPunch[0], extL, fb, dt);
        window.NPCSystem.punchImpactCheck(armR, 1, cmbPunch[1], extR, fb, dt);
      }
      // A hard punch kicks the camera: the faster the arm shoots out, the
      // stronger the kick. It fades fast.
      const maxExt = Math.max(extL, extR);
      const extSpeed = (maxExt - cmbPunchPrevExt) / Math.max(dt, 0.001);
      cmbPunchPrevExt = maxExt;
      cmbPunchKick *= Math.exp(-dt * 11);
      if (extSpeed > 0.6) {
        cmbPunchKick = Math.max(cmbPunchKick, Math.min(1, extSpeed * 0.11));
      }
    }

    // ===== Combat head look =====
    // The head follows the camera view. Look down: the head looks down too.
    // When a standing NPC is close and in front, the head tracks its face.
    if (combatOn) {
      camera.getWorldDirection(_cmbLookDir);
      headGroup.updateWorldMatrix(true, false);
      _cmbLookGoal.setFromMatrixPosition(headGroup.matrixWorld).addScaledVector(_cmbLookDir, 3.0);
      const lookNpc = cmbFindHeadTarget(3.0, 0.15);
      if (lookNpc) {
        const lw = smoothstep(3.0, 1.9, cmbAimDist);
        _cmbLookGoal.lerp(lookNpc, lw);
      }
      chest.updateWorldMatrix(true, false);
      _lookLocal.copy(_cmbLookGoal);
      chest.worldToLocal(_lookLocal);
      const ldx = _lookLocal.x - headGroup.position.x;
      const ldy = _lookLocal.y - headGroup.position.y;
      const ldz = _lookLocal.z - headGroup.position.z;
      const lookYawT = THREE.MathUtils.clamp(Math.atan2(ldx, ldz), -1.05, 1.05);
      const lookPitchT = THREE.MathUtils.clamp(-Math.atan2(ldy, Math.hypot(ldx, ldz)), -0.68, 0.68);
      const lk = 1 - Math.exp(-dt * 10);
      cmbHeadYaw += (lookYawT - cmbHeadYaw) * lk;
      cmbHeadPitch += (lookPitchT - cmbHeadPitch) * lk;
      headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, cmbHeadYaw, cb);
      headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, cmbHeadPitch, cb);
    }

    // ===== Player hit reaction: an NPC punch makes the head, torso, arms and hips react =====
    // Head: soft neck springs (same as the NPC head).
    spring(cmbHitHead[0], 0, 80, 3.6, dt);
    spring(cmbHitHead[1], 0, 80, 3.6, dt);
    spring(cmbHitHead[2], 0, 90, 4.2, dt);
    const hhx = THREE.MathUtils.clamp(cmbHitHead[0].x, -0.65, 0.65) * cb;
    const hhz = THREE.MathUtils.clamp(cmbHitHead[1].x, -0.65, 0.65) * cb;
    const hhy = THREE.MathUtils.clamp(cmbHitHead[2].x, -0.5, 0.5) * cb;
    headGroup.rotation.x += hhx;
    headGroup.rotation.y += hhy;
    headGroup.rotation.z += hhz;
    playerNeckOff.x = hhx;
    playerNeckOff.y = hhy;
    playerNeckOff.z = hhz;
    // Upper body: spine and chest rock on their springs (same as the NPC torso).
    const ht = cmbHitTorso;
    spring(ht[0], 0, 105, 7.5, dt);
    spring(ht[1], 0, 105, 7.5, dt);
    spring(ht[2], 0, 105, 8.0, dt);
    spring(ht[3], 0, 130, 8.0, dt);
    spring(ht[4], 0, 130, 8.5, dt);
    spring(ht[5], 0, 130, 8.0, dt);
    const hsp = THREE.MathUtils.clamp(ht[0].x, -0.26, 0.26) * cb;
    const hsr = THREE.MathUtils.clamp(ht[1].x, -0.26, 0.26) * cb;
    const hsy = THREE.MathUtils.clamp(ht[2].x, -0.22, 0.22) * cb;
    const hcp = THREE.MathUtils.clamp(ht[3].x, -0.22, 0.22) * cb;
    const hcr = THREE.MathUtils.clamp(ht[4].x, -0.22, 0.22) * cb;
    const hcy = THREE.MathUtils.clamp(ht[5].x, -0.18, 0.18) * cb;
    spine.rotation.x += hsp + hhx * 0.20;
    spine.rotation.z += hsr + hhz * 0.20;
    spine.rotation.y += hsy;
    chest.rotation.x += hcp;
    chest.rotation.z += hcr;
    chest.rotation.y += hcy;
    // Both arms swing on their springs and the elbows bend from the punch.
    for (const ha of [cmbHitArmL, cmbHitArmR]) {
      spring(ha.sx, 0, 95, 7.0, dt);
      spring(ha.sy, 0, 95, 7.5, dt);
      spring(ha.sz, 0, 95, 7.0, dt);
      spring(ha.ex, 0, 120, 8.0, dt);
    }
    armL.shoulder.rotation.x += THREE.MathUtils.clamp(cmbHitArmL.sx.x, -0.50, 0.50) * cb;
    armL.shoulder.rotation.y += THREE.MathUtils.clamp(cmbHitArmL.sy.x, -0.35, 0.35) * cb;
    armL.shoulder.rotation.z += THREE.MathUtils.clamp(cmbHitArmL.sz.x, -0.35, 0.35) * cb;
    armL.elbow.rotation.x += THREE.MathUtils.clamp(cmbHitArmL.ex.x, -0.55, 0.55) * cb;
    armR.shoulder.rotation.x += THREE.MathUtils.clamp(cmbHitArmR.sx.x, -0.50, 0.50) * cb;
    armR.shoulder.rotation.y += THREE.MathUtils.clamp(cmbHitArmR.sy.x, -0.35, 0.35) * cb;
    armR.shoulder.rotation.z += THREE.MathUtils.clamp(cmbHitArmR.sz.x, -0.35, 0.35) * cb;
    armR.elbow.rotation.x += THREE.MathUtils.clamp(cmbHitArmR.ex.x, -0.55, 0.55) * cb;
  } else {
    fightBlend += (0 - fightBlend) * (1 - Math.exp(-dt * 9));
    cmbHitHead[0].x = 0; cmbHitHead[0].v = 0;
    cmbHitHead[1].x = 0; cmbHitHead[1].v = 0;
    cmbHitHead[2].x = 0; cmbHitHead[2].v = 0;
    for (const hs of cmbHitTorso) { hs.x = 0; hs.v = 0; }
    for (const hs of cmbHitHip) { hs.x = 0; hs.v = 0; }
    for (const ha of [cmbHitArmL, cmbHitArmR]) {
      for (const hk in ha) { ha[hk].x = 0; ha[hk].v = 0; }
    }
    playerNeckOff.x = 0; playerNeckOff.y = 0; playerNeckOff.z = 0;
    cmbAimTilt = 0;
    cmbPunchKick *= Math.exp(-dt * 11);
    cmbPunchPrevExt = 0;
    // Out of combat: forget the planted feet so the next entry starts fresh.
    cmbFeet[0].init = false;
    cmbFeet[1].init = false;
  }

  // ---- Punch overlay ----
  if (typeof attackActive !== 'undefined' && attackActive && !anyHug && !handHolding) {
    const t = attackTime;
    const W_END = 0.32;
    const S_END = 0.46;
    const H_END = 0.54;
    const R_END = (typeof ATTACK_DUR !== 'undefined') ? ATTACK_DUR : 0.75;

    let w = 0, s = 0, r = 0;
    if (t < W_END) {
      w = t / W_END;
    } else if (t < S_END) {
      w = 1;
      s = (t - W_END) / (S_END - W_END);
    } else if (t < H_END) {
      w = 1; s = 1;
    } else {
      w = 1; s = 1;
      r = Math.min(1, (t - H_END) / (R_END - H_END));
    }

    const wS = w * w * (3 - 2 * w);
    const sS = s * s * (3 - 2 * s);
    const rS = r * r * (3 - 2 * r);

    const infl = (t < W_END) ? wS : (1 - rS);
    const swing = sS;

    const wShX = 0.35,  wShZ = -0.65, wElX = -1.50, wWrX = -0.30;
    const iShX = -1.30, iShZ = 0.20,  iElX = -1.15, iWrX = -0.10;

    const rShX = THREE.MathUtils.lerp(wShX, iShX, swing);
    const rShZ = THREE.MathUtils.lerp(wShZ, iShZ, swing);
    const rElX = THREE.MathUtils.lerp(wElX, iElX, swing);
    const rWrX = THREE.MathUtils.lerp(wWrX, iWrX, swing);

    armL.shoulder.rotation.x = THREE.MathUtils.lerp(armL.shoulder.rotation.x, rShX, infl);
    armL.shoulder.rotation.y = 0;
    armL.shoulder.rotation.z = THREE.MathUtils.lerp(armL.shoulder.rotation.z, rShZ, infl);
    armL.elbow.rotation.x = THREE.MathUtils.lerp(armL.elbow.rotation.x, rElX, infl);
    armL.elbow.rotation.y = 0;
    armL.elbow.rotation.z = 0;
    armL.wrist.rotation.x = THREE.MathUtils.lerp(armL.wrist.rotation.x, rWrX, infl);
    armL.wrist.rotation.z = 0;

    const lShX = THREE.MathUtils.lerp(-0.55, 0.35, swing);
    const lShZ = THREE.MathUtils.lerp(0.10, 0.28, swing);
    const lElX = THREE.MathUtils.lerp(-1.20, -0.60, swing);

    armR.shoulder.rotation.x = THREE.MathUtils.lerp(armR.shoulder.rotation.x, lShX, infl);
    armR.shoulder.rotation.z = THREE.MathUtils.lerp(armR.shoulder.rotation.z, lShZ, infl);
    armR.elbow.rotation.x = THREE.MathUtils.lerp(armR.elbow.rotation.x, lElX, infl);
    armR.elbow.rotation.z = 0;

    const wTwist = -0.50;
    const iTwist = 0.55;
    const twist = THREE.MathUtils.lerp(wTwist, iTwist, swing);

    spine.rotation.y = THREE.MathUtils.lerp(spine.rotation.y, twist, infl);
    spine.rotation.x = THREE.MathUtils.lerp(spine.rotation.x, 0.15 * swing, infl);
    spine.rotation.z = THREE.MathUtils.lerp(spine.rotation.z, -0.05 * swing, infl);
    hips.rotation.y = THREE.MathUtils.lerp(hips.rotation.y, twist * 0.40, infl);

    headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, -twist * 0.35, infl);

    hips.position.z = THREE.MathUtils.lerp(0, 0.09 * swing, infl);
    hips.position.y += -0.03 * wS * (1 - swing);
  } else {
    hips.position.z = 0;
  }
  if (typeof updateAttack === 'function') updateAttack(dt);

  // ===================== FRONT HUG SEQUENCE UPDATE =====================
  if (typeof hugActive !== 'undefined' && hugActive) {
    hugTime += dt;

    const alignT = smoothstep(0.0, 0.65, hugTime);
    player.position.x = THREE.MathUtils.lerp(hugStartPX, hugTargetPX, alignT);
    player.position.z = THREE.MathUtils.lerp(hugStartPZ, hugTargetPZ, alignT);
    player.rotation.y = lerpAngle(hugStartPYaw, hugTargetPYaw, alignT);

    npc.position.x = THREE.MathUtils.lerp(hugStartNX, hugTargetNX, alignT);
    npc.position.z = THREE.MathUtils.lerp(hugStartNZ, hugTargetNZ, alignT);
    npc.rotation.y = lerpAngle(hugStartNYaw, hugTargetNYaw, alignT);

    const wrapIn  = smoothstep(0.45, 1.20, hugTime);
    const wrapOut = 1 - smoothstep(3.85, 4.65, hugTime);
    hugBlend = Math.min(wrapIn, wrapOut);

    if (hugTime > 0.85 && hugTime < 3.85) {
      heartTimer -= dt;
      if (heartTimer <= 0) {
        heartTimer = 0.38;
        const free = hearts.find(h => h.life <= 0);
        if (free) {
          const mx = (player.position.x + npc.position.x) * 0.5;
          const mz = (player.position.z + npc.position.z) * 0.5;
          free.mesh.position.set(
            mx + (Math.random() - 0.5) * 0.42,
            1.48 + Math.random() * 0.18,
            mz + (Math.random() - 0.5) * 0.42
          );
          free.vx = (Math.random() - 0.5) * 0.20;
          free.vy = 0.40 + Math.random() * 0.18;
          free.vz = (Math.random() - 0.5) * 0.20;
          free.maxLife = 1.15 + Math.random() * 0.35;
          free.life = free.maxLife;
          free.baseScale = 0.65 + Math.random() * 0.40;
          free.mesh.visible = true;
        }
      }
    }

    if (hugTime >= 4.85) {
      hugActive = false;
      hugBlend = 0;
    }
  }

  // ===================== BACK HUG SEQUENCE UPDATE =====================
  if (typeof backHugActive !== 'undefined' && backHugActive) {
    const mgActive = !!(window.MiniGame && window.MiniGame.active);

    if (mgActive && window._bhTimer) {
      clearTimeout(window._bhTimer);
      window._bhTimer = null;
    }

    backHugTime += dt;
    if (mgActive && backHugTime > 3.5) backHugTime = 3.5;

    const bhAlignT = smoothstep(0.0, 0.72, backHugTime);
    const bDirX = Math.sin(bhTargetNYaw);
    const bDirZ = Math.cos(bhTargetNYaw);
    const closeLimit = LIMIT - 0.15;
    const closePX = THREE.MathUtils.clamp(bhTargetNX - bDirX * 0.205, -closeLimit, closeLimit);
    const closePZ = THREE.MathUtils.clamp(bhTargetNZ - bDirZ * 0.205, -closeLimit, closeLimit);

    player.position.x = THREE.MathUtils.lerp(bhStartPX, closePX, bhAlignT);
    player.position.z = THREE.MathUtils.lerp(bhStartPZ, closePZ, bhAlignT);
    player.rotation.y = lerpAngle(bhStartPYaw, bhTargetPYaw, bhAlignT);

    const _bhNpc = activeNpcPick();
    _bhNpc.position.x = THREE.MathUtils.lerp(bhStartNX, bhTargetNX, bhAlignT);
    _bhNpc.position.z = THREE.MathUtils.lerp(bhStartNZ, bhTargetNZ, bhAlignT);
    _bhNpc.rotation.y = lerpAngle(bhStartNYaw, bhTargetNYaw, bhAlignT);

    const bhIn  = smoothstep(0.45, 1.15, backHugTime);
    const bhOut = 1 - smoothstep(3.85, 4.65, backHugTime);
    backHugBlend = Math.min(bhIn, bhOut);

    if (backHugTime >= 4.85) {
      backHugActive = false;
      backHugBlend = 0;
      backHugTime = 0;
    }
  }

  // ===================== SYNC DANCE SEQUENCE UPDATE =====================
  if (typeof syncDanceActive !== 'undefined' && syncDanceActive) {
    syncDanceTime += dt;

    const _syncNpc = activeNpcPick();
    const syncAlignT = smoothstep(0.0, 0.55, syncDanceTime);
    _syncNpc.position.x = THREE.MathUtils.lerp(syncStartNX, syncTargetNX, syncAlignT);
    _syncNpc.position.z = THREE.MathUtils.lerp(syncStartNZ, syncTargetNZ, syncAlignT);
    _syncNpc.rotation.y = lerpAngle(syncStartNYaw, syncTargetNYaw, syncAlignT);

    const sbIn = smoothstep(0.35, 1.1, syncDanceTime);
    const closing = (typeof syncDanceClosing !== 'undefined' && syncDanceClosing);
    const sbOut = closing ? Math.max(0, syncDanceBlend - dt * 2.6) : 1;
    syncDanceBlend = Math.min(sbIn, sbOut);

    if (closing && syncDanceBlend <= 0.001) {
      syncDanceActive = false;
      syncDanceBlend = 0;
      syncDanceTime = 0;
      syncDanceClosing = false;
    }
  }

  // ===================== Sync Force SEQUENCE UPDATE =====================
  if (typeof doggyActive !== 'undefined' && doggyActive) {
    doggyTime += dt;

    const dgAlignT = smoothstep(0.0, 0.65, doggyTime);
    player.position.x = THREE.MathUtils.lerp(doggyStartPX, doggyTargetPX, dgAlignT);
    player.position.z = THREE.MathUtils.lerp(doggyStartPZ, doggyTargetPZ, dgAlignT);
    player.rotation.y = lerpAngle(doggyStartPYaw, doggyTargetPYaw, dgAlignT);

    const _dgNpc = activeNpcPick();
    _dgNpc.position.x = THREE.MathUtils.lerp(doggyStartNX, doggyTargetNX, dgAlignT);
    _dgNpc.position.z = THREE.MathUtils.lerp(doggyStartNZ, doggyTargetNZ, dgAlignT);
    _dgNpc.rotation.y = lerpAngle(doggyStartNYaw, doggyTargetNYaw, dgAlignT);

    const dgIn = smoothstep(0.35, 1.15, doggyTime);
    const dgClosing = (typeof doggyClosing !== 'undefined' && doggyClosing);
    const dgOut = dgClosing ? Math.max(0, doggyBlend - dt * 2.6) : 1;
    doggyBlend = Math.min(dgIn, dgOut);

    if (dgClosing && doggyBlend <= 0.001) {
      doggyActive = false;
      doggyBlend = 0;
      doggyTime = 0;
      doggyClosing = false;
    }
  }

  // Reset sync dance motion when pose is off
  if (typeof syncDanceBlend !== 'undefined' && syncDanceBlend <= 0.001) {
    syncBodyShift = 0;
    syncBodyVel = 0;
    syncMiaMouthY = 0.815;
    if (typeof npc3Spine !== 'undefined') npc3Spine.position.y = 0.03;
    syncMiaHandL.init = false;
    syncMiaHandR.init = false;
    syncRebound.x = 0;
    syncRebound.v = 0;
    syncWasInRange = false;
    syncCooldown = 0;
    syncAutoPhase = 0;
    syncJelly.x = 0;
    syncJelly.v = 0;
    syncPrevBob = 0;
    syncPrevShift = 0;
    // Show the mouths again and close them.
    const _closeDanceMouth = (group, closed, opened) => {
      if (group) group.visible = true;
      if (closed) {
        closed.visible = true;
        closed.scale.set(1, 1, 1);
      }
      if (opened) {
        opened.visible = false;
        opened.scale.set(1, 1, 1);
      }
    };
    _closeDanceMouth(
      typeof npc2MouthGroup !== 'undefined' ? npc2MouthGroup : null,
      typeof npc2Mouth !== 'undefined' ? npc2Mouth : null,
      typeof npc2MouthOpen !== 'undefined' ? npc2MouthOpen : null
    );
    if (typeof chloeMouthMeshes !== 'undefined') {
      for (let i = 0; i < chloeMouthMeshes.length; i++) chloeMouthMeshes[i].visible = (i === 0);
      if (typeof chloeMouthShown !== 'undefined') chloeMouthShown = 0;
    }
    if (typeof lunaMouthMeshes !== 'undefined') {
      for (let i = 0; i < lunaMouthMeshes.length; i++) lunaMouthMeshes[i].visible = (i === 0);
      if (typeof lunaMouthShown !== 'undefined') lunaMouthShown = 0;
    }
    if (typeof miaMouthMeshes !== 'undefined') {
      for (let i = 0; i < miaMouthMeshes.length; i++) miaMouthMeshes[i].visible = (i === 0);
      if (typeof miaMouthShown !== 'undefined') miaMouthShown = 0;
    }
  }

  for (const h of hearts) {
    if (h.life <= 0) {
      h.mesh.visible = false;
      continue;
    }
    h.life -= dt;
    if (h.life <= 0) {
      h.mesh.visible = false;
      continue;
    }
    const t = 1 - h.life / h.maxLife;
    h.mesh.position.x += h.vx * dt;
    h.mesh.position.y += h.vy * dt;
    h.mesh.position.z += h.vz * dt;
    h.mesh.rotation.y += dt * 1.5;
    h.mesh.rotation.z = Math.sin(t * 6.0) * 0.18;
    const s = h.baseScale * Math.sin(Math.min(1, t * 1.05) * Math.PI) * 0.9 + 0.08;
    h.mesh.scale.setScalar(Math.max(0.001, s));
  }

  // ---- Apply Player Front Hug Pose Blend ----
  const hbP = hugBlend;
  if (hbP > 0.001) {
    const hugSway = Math.sin(hugTime * 2.6) * 0.02 * hbP;
    const sqz = (0.5 + 0.5 * Math.sin(hugTime * 3.4)) * hbP;

    hips.position.y = THREE.MathUtils.lerp(hips.position.y, HIP_Y + 0.006 * Math.sin(hugTime * 2.6), hbP);
    hips.rotation.y = THREE.MathUtils.lerp(hips.rotation.y, 0, hbP);
    hips.rotation.z = THREE.MathUtils.lerp(hips.rotation.z, hugSway * 0.3, hbP);

    spine.rotation.x = THREE.MathUtils.lerp(spine.rotation.x, 0.03, hbP);
    spine.rotation.y = THREE.MathUtils.lerp(spine.rotation.y, 0, hbP);
    spine.rotation.z = THREE.MathUtils.lerp(spine.rotation.z, hugSway, hbP);
    spine.scale.set(1, 1, 1);

    headGroup.position.x = THREE.MathUtils.lerp(0, 0.075, hbP);
    headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, 0.04, hbP);
    headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, 0.62, hbP);
    headGroup.rotation.z = THREE.MathUtils.lerp(headGroup.rotation.z, -0.16, hbP);

    legL.hip.rotation.x = THREE.MathUtils.lerp(legL.hip.rotation.x, -0.03, hbP);
    legR.hip.rotation.x = THREE.MathUtils.lerp(legR.hip.rotation.x,  0.03, hbP);
    legL.knee.rotation.x = THREE.MathUtils.lerp(legL.knee.rotation.x, 0.05, hbP);
    legR.knee.rotation.x = THREE.MathUtils.lerp(legR.knee.rotation.x, 0.05, hbP);
    legL.ankle.rotation.x = THREE.MathUtils.lerp(legL.ankle.rotation.x, 0, hbP);
    legR.ankle.rotation.x = THREE.MathUtils.lerp(legR.ankle.rotation.x, 0, hbP);

    const pShX = -0.98 - 0.02 * sqz;
    const pShZOut = 0.30;
    const pElZWrap = 1.05 + 0.04 * sqz;

    armL.shoulder.rotation.x = THREE.MathUtils.lerp(armL.shoulder.rotation.x, pShX, hbP);
    armR.shoulder.rotation.x = THREE.MathUtils.lerp(armR.shoulder.rotation.x, pShX, hbP);
    armL.shoulder.rotation.y = 0;
    armR.shoulder.rotation.y = 0;
    armL.shoulder.rotation.z = THREE.MathUtils.lerp(armL.shoulder.rotation.z, -pShZOut, hbP);
    armR.shoulder.rotation.z = THREE.MathUtils.lerp(armR.shoulder.rotation.z,  pShZOut, hbP);

    armL.elbow.rotation.x = 0;
    armR.elbow.rotation.x = 0;
    armL.elbow.rotation.y = 0;
    armR.elbow.rotation.y = 0;
    armL.elbow.rotation.z = THREE.MathUtils.lerp(0,  pElZWrap, hbP);
    armR.elbow.rotation.z = THREE.MathUtils.lerp(0, -pElZWrap, hbP);

    armL.wrist.rotation.x = THREE.MathUtils.lerp(armL.wrist.rotation.x, -0.10, hbP);
    armR.wrist.rotation.x = THREE.MathUtils.lerp(armR.wrist.rotation.x, -0.10, hbP);
    armL.wrist.rotation.z = 0;
    armR.wrist.rotation.z = 0;

    blushMat.opacity = THREE.MathUtils.lerp(0.26, 0.48, hbP);
  } else if (backHugBlend <= 0.001 && handHoldBlend <= 0.001) {
    blushMat.opacity = 0.26;
  }

  // ---- Player head look-down during Sync Dance ----
  if (typeof syncDanceBlend !== 'undefined' && syncDanceBlend > 0.001) {
    headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, 0.45, syncDanceBlend);
  }

  // ---- Player blink: swap the face picture between open and closed ----
  playerBlinkTimer -= dt;
  if (playerBlinkTimer <= 0) {
    playerBlinkTimer = 2.4 + Math.random() * 3.0;
    playerBlinkT = 0.14;
  }
  let playerBlinkClosed = false;
  if (playerBlinkT > 0) {
    playerBlinkT -= dt;
    playerBlinkClosed = true;
  }
  if (playerFaceDecal.visible === playerBlinkClosed) {
    playerFaceDecal.visible = !playerBlinkClosed;
    playerFaceDecalClosed.visible = playerBlinkClosed;
  }
  // ---- Player mouth: neutral picture, or the open mouth cycle while talking ----
  if (typeof updatePlayerMouth === 'function') updatePlayerMouth(dt);
  // ===================== FEMALE NPC MOVEMENT + IDLE =====================
  // A punched NPC waits here a very short time, then starts her ragdoll.
  // This runs even when another NPC is already down.
  if (window.Health && window.Health.updateNpcStagger) window.Health.updateNpcStagger(dt);
  if (npcInRagdoll) {
    interactBtn.classList.remove('show');
    if (npcPanelOpen) {
      npcPanelOpen = false;
      npcPanel.classList.remove('open');
    }
  } else {
    const dxP = player.position.x - npc.position.x;
    const dzP = player.position.z - npc.position.z;
    const distP = Math.hypot(dxP, dzP);

    if (!npcPanelOpen && !anyHug && !handHolding) {
      if (distP < 2.35) {
        interactBtn.classList.add('show');
      } else {
        interactBtn.classList.remove('show');
      }
    } else {
      interactBtn.classList.remove('show');
    }
    if (activeNpc === 1 && npcPanelOpen && distP > 3.3 && !anyHug && !handHolding) {
      npcPanelOpen = false;
      npcPanel.classList.remove('open');
    }

    // ---- Hand-hold: lock NPC beside player, trailing slightly while walking ----
    if (handHolding) {
      const cY = Math.cos(player.rotation.y);
      const sY = Math.sin(player.rotation.y);

      const trail = 0.22 * moveBlend;
      let trX = 0, trZ = 0;
      if (speed > 0.05) {
        trX = -(velX / speed) * trail;
        trZ = -(velZ / speed) * trail;
      }

      const targetNX = player.position.x + cY * 0.45 + trX;
      const targetNZ = player.position.z - sY * 0.45 + trZ;
      const npcLim = LIMIT - 0.05;
      const clampedNX = THREE.MathUtils.clamp(targetNX, -npcLim, npcLim);
      const clampedNZ = THREE.MathUtils.clamp(targetNZ, -npcLim, npcLim);

      const posLerp = 1 - Math.exp(-dt * 12);
      npc.position.x += (clampedNX - npc.position.x) * posLerp;
      npc.position.z += (clampedNZ - npc.position.z) * posLerp;

      let npcDiff = player.rotation.y - npc.rotation.y;
      npcDiff = Math.atan2(Math.sin(npcDiff), Math.cos(npcDiff));
      npc.rotation.y += npcDiff * (1 - Math.exp(-dt * 10));

      npcVelX = 0; npcVelZ = 0;
    }

    // ---- Natural following AI ----
    let npcTVX = 0, npcTVZ = 0;
    if (!anyHug && !handHolding && npcFollowing && !npcInteracting(1)) {
      npcFollowTimer -= dt;
      if (npcFollowTimer <= 0) {
        const r = Math.random();
        if (r < 0.30) {
          npcFollowMode = 'close';
          npcTargetDistDesired = 0.95 + Math.random() * 0.18;
          npcFollowTimer = 3.0 + Math.random() * 2.5;
        } else if (r < 0.62) {
          npcFollowMode = 'follow';
          npcTargetDistDesired = 1.35 + Math.random() * 0.35;
          npcFollowTimer = 3.5 + Math.random() * 3.0;
        } else if (r < 0.84) {
          npcFollowMode = 'hang';
          npcTargetDistDesired = 1.95 + Math.random() * 0.55;
          npcFollowTimer = 4.0 + Math.random() * 2.5;
        } else {
          npcFollowMode = 'wander';
          npcWanderAngle = Math.random() * Math.PI * 2;
          npcWanderPhase = 0;
          npcTargetDistDesired = 1.30;
          npcFollowTimer = 2.8 + Math.random() * 2.2;
        }
      }

      npcTargetDist += (npcTargetDistDesired - npcTargetDist) * (1 - Math.exp(-dt * 1.6));

      if (npcFollowMode === 'wander') {
        npcWanderPhase += dt * 0.9;
        const ang = npcWanderAngle + Math.sin(npcWanderPhase * 0.6) * 0.35;
        const wanderDist = 1.30 + Math.sin(npcWanderPhase * 0.8) * 0.40;
        const tx = THREE.MathUtils.clamp(player.position.x + Math.cos(ang) * wanderDist, -LIMIT + 0.05, LIMIT - 0.05);
        const tz = THREE.MathUtils.clamp(player.position.z + Math.sin(ang) * wanderDist, -LIMIT + 0.05, LIMIT - 0.05);
        const wx = tx - npc.position.x;
        const wz = tz - npc.position.z;
        const wd = Math.hypot(wx, wz);
        if (wd > 0.18) {
          const sp = MAX_SPEED * 0.60 * Math.min(1, wd / 1.0);
          npcTVX = (wx / wd) * sp;
          npcTVZ = (wz / wd) * sp;
        }
      } else if (distP > npcTargetDist) {
        const dirX = dxP / distP;
        const dirZ = dzP / distP;
        const overshoot = distP - npcTargetDist;
        const followSpeed = MAX_SPEED * 0.95 * Math.min(1, 0.28 + overshoot * 0.55);
        npcTVX = dirX * followSpeed;
        npcTVZ = dirZ * followSpeed;
      }
    } else {
      npcFollowTimer = Math.min(npcFollowTimer, 0.7);
    }

    const npcVelLerp = 1 - Math.exp(-dt * 9);
    if (window.BumpBalance && window.BumpBalance.isStunned(0)) { npcTVX = 0; npcTVZ = 0; }
    npcVelX += (npcTVX - npcVelX) * npcVelLerp;
    npcVelZ += (npcTVZ - npcVelZ) * npcVelLerp;

    if (!anyHug && !handHolding) {
      npc.position.x += npcVelX * dt;
      npc.position.z += npcVelZ * dt;

      npc.position.x += npcPush.slideX * dt;
      npc.position.z += npcPush.slideZ * dt;
      const pushDamp = Math.exp(-dt * 6);
      npcPush.slideX *= pushDamp;
      npcPush.slideZ *= pushDamp;

      const npcLimit = LIMIT - 0.05;
      npc.position.x = THREE.MathUtils.clamp(npc.position.x, -npcLimit, npcLimit);
      npc.position.z = THREE.MathUtils.clamp(npc.position.z, -npcLimit, npcLimit);
    }

    // ===================== NPC STAGED PIVOT TURN =====================
    npcTurnRate = 0;
    let nTurnEnv = 0;
    let nTurnLead = 0;
    let nTurnSpineLead = 0;
    let nTurnCrouch = 0;
    let nStepEnv = 0;

    if (handHolding) {
      npcSpeedRatio = speedRatio;
      npcMoveBlend = moveBlend;
      if (npcTurnActive) { npcTurnActive = false; npcTurnT = 0; }
    } else {
      const npcSpeed = Math.hypot(npcVelX, npcVelZ);
      npcSpeedRatio = anyHug ? 0 : Math.min(npcSpeed / MAX_SPEED, 1);

      if (!anyHug && !npcTurnActive && npcSpeed > 0.14) {
        const targetAngle = Math.atan2(npcVelX, npcVelZ);
        let diff = targetAngle - npc.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        const absDiff = Math.abs(diff);

        if (absDiff > 1.10) {
          npcTurnActive = true;
          npcTurnT = 0;
          npcTurnStartYaw = npc.rotation.y;
          npcTurnDelta = diff;
          npcTurnSign = diff >= 0 ? 1 : -1;
          npcTurnDur = 0.50 + 0.36 * Math.min(1, absDiff / Math.PI);
        } else {
          const step = diff * (1 - Math.exp(-dt * 10));
          npc.rotation.y += step;
          npcTurnRate = step / Math.max(dt, 0.0001);
        }
      }

      if (npcTurnActive) {
        npcTurnT += dt / npcTurnDur;
        if (npcTurnT >= 1) {
          npc.rotation.y = npcTurnStartYaw + npcTurnDelta;
          npcTurnActive = false;
          npcTurnT = 0;
        } else {
          const t = npcTurnT;
          const rootCurve = smoothstep(0.16, 1.0, t);
          npc.rotation.y = npcTurnStartYaw + npcTurnDelta * rootCurve;
          npcTurnRate = npcTurnDelta * 2.0;
        }

        const t = Math.min(1, npcTurnT);
        nTurnEnv = Math.sin(Math.PI * t);

        const headEnv = Math.sin(Math.PI * Math.min(1, t / 0.72));
        nTurnLead = 0.80 * npcTurnSign * headEnv;

        const spineStart = 0.10;
        const spineEnv = (t > spineStart)
          ? Math.sin(Math.PI * Math.min(1, (t - spineStart) / (1 - spineStart)))
          : 0;
        nTurnSpineLead = 0.45 * npcTurnSign * spineEnv;

        nTurnCrouch = 0.040 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.10) / 0.8)));

        nStepEnv = (t > 0.14)
          ? Math.sin(Math.PI * Math.min(1, (t - 0.14) / 0.72))
          : 0;
      }

      npcMoveBlend += (npcSpeedRatio - npcMoveBlend) * (1 - Math.exp(-dt * 8));
    }

    const nAmp = npcMoveBlend;
    const nIdleW = 1 - nAmp;

    if (handHolding) {
      npcWalkPhase = walkPhase + 0.4;
      npcIdlePhase = idlePhase + 0.5;
    } else {
      npcIdlePhase += dt * 1.45;
    }

    const nStride = Math.pow(nAmp, 0.55);

    // ---- Chloe stride timing: step rate follows her real ground speed ----
    const npcDirX = Math.sin(npc.rotation.y);
    const npcDirZ = Math.cos(npc.rotation.y);
    const effVelX = handHolding ? velX : npcVelX;
    const effVelZ = handHolding ? velZ : npcVelZ;
    const npcSpeedLocal = Math.hypot(effVelX, effVelZ) / NPC_WALK_SCALE;
    let npcCycleT = (NPC_STRIDE_MAX / Math.max(npcSpeedLocal, 0.05)) / LUNA_DUTY;
    npcCycleT = Math.min(1.25, Math.max(0.48, npcCycleT));
    const npcStanceT = npcCycleT * LUNA_DUTY;
    const npcStep = Math.min(NPC_STRIDE_MAX, npcSpeedLocal * npcStanceT);
    npcWalkPhase += dt * (Math.PI * 2 / npcCycleT) * nStride;
    if (npcWalkPhase > Math.PI * 400) npcWalkPhase -= Math.PI * 400;

    const nsw = Math.sin(npcWalkPhase);
    const ncw = Math.cos(npcWalkPhase);
    const nswArm = Math.cos(npcWalkPhase - 0.14);

    const nBreath = 0.5 + 0.5 * Math.sin(npcIdlePhase);
    const nSway   = Math.sin(npcIdlePhase * 0.62);
    const nSway2  = Math.sin(npcIdlePhase * 0.45 + 1.1);

    if (npcTalkAnim > 0) npcTalkAnim = Math.max(0, npcTalkAnim - dt * 1.6);
    const talkBounce = Math.sin(npcTalkAnim * Math.PI * 2) * 0.06;
    if (typeof updateChloeMouth === 'function') updateChloeMouth(dt);

    // ---- NPC base pose: foot-locked walk, longer steps, a smaller hip swing ----
    const npcStancePhase = npcWalkPhase - Math.PI * 0.6;
    const npcSwayL = Math.cos(npcStancePhase) * nStride;
    npcHips.position.x = -0.010 * npcSwayL;
    npcHips.position.y = NPC_WALK_HIPS_Y + 0.005 * nStride * Math.cos(2 * npcStancePhase) + 0.005 * nBreath * nIdleW - nTurnCrouch;
    npcHips.position.z = 0;
    npcHips.rotation.y = 0.14 * nStride * ncw + 0.015 * nSway2 * nIdleW;
    npcHips.rotation.z = -0.045 * npcSwayL + 0.018 * nSway * nIdleW;

    const npcFwdRatio = Math.max(0, Math.min(1, (effVelX * npcDirX + effVelZ * npcDirZ) / MAX_SPEED));
    spring(npcLean, 0.17 * npcFwdRatio + 0.02 * npcSpeedRatio, 85, 8.5, dt);
    const nln = THREE.MathUtils.clamp(npcLean.x, -0.14, 0.28);

    spring(npcBank, THREE.MathUtils.clamp(npcTurnRate * 0.04 * (1 + 0.5 * nTurnEnv), -0.14, 0.14), 70, 7.5, dt);
    const nbk = THREE.MathUtils.clamp(npcBank.x, -0.2, 0.2);
    spring(npcHeadSZ, -nbk * 0.55, 110, 9, dt);
    const nhsz = THREE.MathUtils.clamp(npcHeadSZ.x, -0.2, 0.2);

    npcSpine.rotation.x = nln + 0.035 * nStride + 0.010 * nBreath * nIdleW + talkBounce * 0.04 + 0.015 * nIdleW + nTurnCrouch * 1.4;
    npcSpine.rotation.y = -0.20 * nStride * ncw + 0.06 * nStride * nsw + nTurnSpineLead;
    npcSpine.rotation.z = nbk + 0.030 * npcSwayL - 0.014 * nSway * nIdleW;

    const bb0 = (window.BumpBalance) ? window.BumpBalance.offsets(0) : null;
    spring(npcPush.leanX, 0, 90, 8, dt);
    spring(npcPush.leanZ, 0, 90, 8, dt);
    npcSpine.rotation.x += THREE.MathUtils.clamp(npcPush.leanX.x, -0.25, 0.25);
    npcSpine.rotation.z += THREE.MathUtils.clamp(npcPush.leanZ.x, -0.25, 0.25);
    if (bb0) {
      npcSpine.rotation.x += bb0.leanX * 0.55;
      npcSpine.rotation.z += bb0.leanZ * 0.70;
    }

    const nbs = 1 + 0.015 * nBreath * nIdleW;
    npcTorso.scale.set(nbs, 1 + 0.007 * nBreath * nIdleW, 0.76 * nbs);

    const balX = THREE.MathUtils.clamp(npcPush.leanX.x, -0.25, 0.25);
    const balZ = THREE.MathUtils.clamp(npcPush.leanZ.x, -0.25, 0.25);

    npcHips.rotation.x = -balX * 0.30;
    npcHips.rotation.z += -balZ * 0.25;
    if (bb0) {
      npcHips.position.y -= bb0.dip;
      npcHips.rotation.x += bb0.leanX * 0.55;
      npcHips.rotation.z += bb0.leanZ * 0.45;
    }

    // ---- Chloe legs: two-bone IK keeps each planted foot flat on the ground ----
    _lunaHipsQ.setFromEuler(npcHips.rotation).invert();
    const npcFootX = 0.058 - 0.010 * nStride;
    lunaLegIK(-1, npcWalkPhase, npcStep, nStride, npcFootX, npcHips.position, _lunaHipsQ, npcHips.rotation.x, npcLegL, NPC_UPLEG, NPC_LOLEG, LUNA_DUTY, NPC_ANKLE_Y, bb0 ? bb0.fLX : 0, bb0 ? bb0.fLZ : 0, bb0 ? bb0.fLL : 0);
    lunaLegIK( 1, npcWalkPhase + Math.PI, npcStep, nStride, npcFootX, npcHips.position, _lunaHipsQ, npcHips.rotation.x, npcLegR, NPC_UPLEG, NPC_LOLEG, LUNA_DUTY, NPC_ANKLE_Y, bb0 ? bb0.fRX : 0, bb0 ? bb0.fRZ : 0, bb0 ? bb0.fRL : 0);

    if (nStepEnv > 0.001) {
      const leadL = npcTurnSign > 0;
      const leadHip = leadL ? npcLegL : npcLegR;
      const support = leadL ? npcLegR : npcLegL;
      const lift = nStepEnv;

      leadHip.hip.rotation.x -= 0.55 * lift;
      leadHip.hip.rotation.z += (leadL ? 1 : -1) * 0.14 * lift;
      leadHip.knee.rotation.x += 0.95 * lift;
      leadHip.ankle.rotation.x -= 0.20 * lift;

      support.knee.rotation.x += 0.20 * lift;
      support.hip.rotation.z += (leadL ? -1 : 1) * 0.05 * lift;
    }

    const npcArmWalk = 0.22 * (1 - 0.6 * nStepEnv);
    const nswElbow = Math.cos(npcWalkPhase - 0.10);
    npcArmL.shoulder.rotation.x =  npcArmWalk * nswArm * nStride + (0.03 + 0.022 * Math.sin(npcIdlePhase * 0.75)) * nIdleW;
    npcArmR.shoulder.rotation.x = -npcArmWalk * nswArm * nStride + (-0.03 + 0.022 * Math.sin(npcIdlePhase * 0.75 + 1.6)) * nIdleW;
    npcArmL.shoulder.rotation.y = 0;
    npcArmR.shoulder.rotation.y = 0;
    npcArmL.shoulder.rotation.z = -0.13 - 0.014 * nSway * nIdleW - 0.12 * nStepEnv;
    npcArmR.shoulder.rotation.z =  0.13 - 0.014 * nSway * nIdleW + 0.12 * nStepEnv;

    npcArmL.elbow.rotation.x = -(0.28 + 0.40 * npcArmWalk * Math.max(0, -nswElbow) * nStride + 0.05 * nIdleW + 0.14 * nStepEnv);
    npcArmR.elbow.rotation.x = -(0.28 + 0.40 * npcArmWalk * Math.max(0,  nswElbow) * nStride + 0.05 * nIdleW + 0.14 * nStepEnv);
    npcArmL.elbow.rotation.y = 0;
    npcArmR.elbow.rotation.y = 0;
    npcArmL.elbow.rotation.z = 0;
    npcArmR.elbow.rotation.z = 0;

    npcArmL.wrist.rotation.x =  0.08 * npcArmWalk * Math.sin(npcWalkPhase - 0.45) * nStride + 0.04 * nIdleW * Math.sin(npcIdlePhase * 0.7);
    npcArmR.wrist.rotation.x = -0.08 * npcArmWalk * Math.sin(npcWalkPhase - 0.45) * nStride + 0.04 * nIdleW * Math.sin(npcIdlePhase * 0.7 + 1.2);
    npcArmL.wrist.rotation.z = 0;
    npcArmR.wrist.rotation.z = 0;
    if (bb0) {
      const ba = bb0.arm;
      npcArmL.shoulder.rotation.z -= ba * 0.95;
      npcArmR.shoulder.rotation.z += ba * 0.95;
      npcArmL.shoulder.rotation.x -= ba * 0.55;
      npcArmR.shoulder.rotation.x -= ba * 0.55;
      npcArmL.elbow.rotation.x -= ba * 0.65;
      npcArmR.elbow.rotation.x -= ba * 0.65;
    }

    // ---- Natural look-around when not focused on player ----
    npcLookAroundTimer -= dt;
    if (npcLookAroundTimer <= 0) {
      npcLookAroundTimer = 1.4 + Math.random() * 2.6;
      if (Math.random() < 0.60) {
        npcLookAroundYawTarget = (Math.random() - 0.5) * 1.5;
        npcLookAroundPitchTarget = (Math.random() - 0.5) * 0.30;
      } else {
        npcLookAroundYawTarget = 0;
        npcLookAroundPitchTarget = 0;
      }
    }
    const laLerp = 1 - Math.exp(-dt * 2.4);
    npcLookAroundYaw += (npcLookAroundYawTarget - npcLookAroundYaw) * laLerp;
    npcLookAroundPitch += (npcLookAroundPitchTarget - npcLookAroundPitch) * laLerp;

    // ---- NPC head look at Player face ----
    const n1Interact = npcInteracting(1);
    if (n1Interact && !anyHug && !handHolding) {
      // Talking with the player: turn her body to face the player.
      const faceYaw = Math.atan2(player.position.x - npc.position.x, player.position.z - npc.position.z);
      const faceDiff = Math.atan2(Math.sin(faceYaw - npc.rotation.y), Math.cos(faceYaw - npc.rotation.y));
      npc.rotation.y += faceDiff * (1 - Math.exp(-dt * 4.0));
    }
    const idleNYaw = 0.05 * Math.sin(npcIdlePhase * 0.36) * nIdleW;
    const idleNPitch = 0.012 * Math.sin(npcIdlePhase * 0.5) * nIdleW;

    let targetHeadYaw = idleNYaw;
    let targetHeadPitch = idleNPitch;
    let nLookW = 0;

    let nBodyTargetYaw = 0;
    let nBodyTargetPitch = 0;
    _lookPickSwitch(npc, npc.position.x, npc.position.z, _lookStNpc1, dt);
    let nLookHead = _lookPickHead;
    let nLookDist = _lookPickDist;
    if (n1Interact) { nLookHead = headGroup; nLookDist = distP; }
    const nLookIsPlayer = nLookHead === headGroup;

    const n1PartFocus = _hipPartFocus(npc);
    if (n1PartFocus > 0 && !anyHug && !handHolding && !n1Interact) {
      // His pants are off: she watches the part and keeps her eyes on it.
      _hipPartLookTarget(_lookTarget);
      npcChest.updateWorldMatrix(true, false);
      npcChest.worldToLocal(_lookLocal.copy(_lookTarget));
      const ndx = _lookLocal.x - npcHeadGroup.position.x;
      const ndy = _lookLocal.y - npcHeadGroup.position.y;
      const ndz = _lookLocal.z - npcHeadGroup.position.z;
      const yawToFace = Math.atan2(ndx, ndz);
      const pitchToFace = -Math.atan2(ndy, Math.hypot(ndx, ndz));
      const clampedYaw = THREE.MathUtils.clamp(yawToFace, -0.88, 0.88);
      const clampedPitch = THREE.MathUtils.clamp(pitchToFace, -0.45, 1.0);
      targetHeadYaw = THREE.MathUtils.lerp(idleNYaw, clampedYaw, n1PartFocus);
      targetHeadPitch = THREE.MathUtils.lerp(idleNPitch, clampedPitch, n1PartFocus);
      nBodyTargetYaw = clampedYaw * n1PartFocus * 0.60;
      nBodyTargetPitch = clampedPitch * n1PartFocus * 0.32;
      nLookW = Math.max(nLookW, n1PartFocus);
    } else if (!anyHug && !handHolding && nLookHead && (nLookDist < 5.2 || n1Interact) && nLookDist > 0.15) {
      nLookW = n1Interact ? 1 : (smoothstep(5.2, 2.8, nLookDist) * (1 - 0.35 * nStride) * (1 - 0.9 * nTurnEnv));
      if (!n1Interact && nLookIsPlayer) {
        if (npcFollowMode === 'hang') nLookW *= 0.45;
        else if (npcFollowMode === 'wander') nLookW *= 0.35;
      }

      nLookHead.localToWorld(_lookTarget.set(0, 0.016, 0.160));
      npcChest.updateWorldMatrix(true, false);
      npcChest.worldToLocal(_lookLocal.copy(_lookTarget));

      const ndx = _lookLocal.x - npcHeadGroup.position.x;
      const ndy = _lookLocal.y - npcHeadGroup.position.y;
      const ndz = _lookLocal.z - npcHeadGroup.position.z;

      const yawToFace = Math.atan2(ndx, ndz);
      const pitchToFace = -Math.atan2(ndy, Math.hypot(ndx, ndz));

      const clampedYaw = THREE.MathUtils.clamp(yawToFace, -0.88, 0.88);
      const clampedPitch = THREE.MathUtils.clamp(pitchToFace, -0.45, 0.45);

      targetHeadYaw = THREE.MathUtils.lerp(idleNYaw, clampedYaw, nLookW);
      targetHeadPitch = THREE.MathUtils.lerp(idleNPitch, clampedPitch, nLookW);
      nBodyTargetYaw = clampedYaw * nLookW * 0.60;
      nBodyTargetPitch = clampedPitch * nLookW * 0.24;
    }

    const lookAroundW = 1 - smoothstep(0.35, 0.85, nLookW);
    targetHeadYaw += npcLookAroundYaw * lookAroundW;
    targetHeadPitch += npcLookAroundPitch * lookAroundW;

    const npcHeadLerp = 1 - Math.exp(-dt * 6.0);
    npcHeadYaw += (targetHeadYaw - npcHeadYaw) * npcHeadLerp;
    npcHeadPitch += (targetHeadPitch - npcHeadPitch) * npcHeadLerp;
    npcBodyYaw += (nBodyTargetYaw - npcBodyYaw) * npcHeadLerp;
    npcBodyPitch += (nBodyTargetPitch - npcBodyPitch) * npcHeadLerp;
    npcChest.rotation.y = npcBodyYaw;
    npcChest.rotation.x = npcBodyPitch;

    npcHeadGroup.position.x = 0;
    npcHeadGroup.rotation.y = npcHeadYaw - npcBodyYaw + (nTurnLead - nTurnSpineLead);
    npcHeadGroup.rotation.x = npcHeadPitch - npcBodyPitch + 0.008 * Math.sin(npcIdlePhase * 0.6) * nIdleW * (1 - nLookW) + talkBounce * 0.12 - 0.015 * nIdleW * (1 - nLookW) - nln * 0.45 + nTurnCrouch * 0.8;
    npcHeadGroup.rotation.z = nhsz - 0.020 * nStride * ncw - 0.015 * nSway * nIdleW + 0.015 * Math.sin(npcIdlePhase * 0.4) * nIdleW;

    // ---- NPC Hit Reaction Overlay ----
    if (typeof npcHitTime !== 'undefined' && npcHitTime > 0) {
      npcHitTime -= dt;
      const k = Math.max(0, npcHitTime / NPC_HIT_DUR);
      const s = Math.sin(k * Math.PI);

      const cy = Math.cos(npc.rotation.y), sy = Math.sin(npc.rotation.y);
      const lx = npcHitDirX * cy - npcHitDirZ * sy;
      const lz = npcHitDirX * sy + npcHitDirZ * cy;

      npcSpine.rotation.x += s * lz * 0.38;
      npcSpine.rotation.z += s * lx * 0.28;

      npcHeadGroup.rotation.x += s * lz * 0.30;
      npcHeadGroup.rotation.z += s * lx * 0.22;

      npcArmL.shoulder.rotation.x -= s * 0.32;
      npcArmR.shoulder.rotation.x -= s * 0.32;
      npcArmL.shoulder.rotation.z -= s * 0.22;
      npcArmR.shoulder.rotation.z += s * 0.22;
      npcArmL.elbow.rotation.x -= s * 0.50;
      npcArmR.elbow.rotation.x -= s * 0.50;

      npcLegL.knee.rotation.x += s * 0.22;
      npcLegR.knee.rotation.x += s * 0.22;

      npcHips.position.y -= s * 0.02;
    }

  if (typeof npc2 !== 'undefined' && typeof npc2Hips !== 'undefined' && !npc2InRagdoll) {


    const dxP = player.position.x - npc2.position.x;
    const dzP = player.position.z - npc2.position.z;
    const distP = Math.hypot(dxP, dzP);

    // ---- Hand-hold: lock NPC beside player, trailing slightly while walking ----
    if (false) {
      const cY = Math.cos(player.rotation.y);
      const sY = Math.sin(player.rotation.y);

      const trail = 0.22 * moveBlend;
      let trX = 0, trZ = 0;
      if (speed > 0.05) {
        trX = -(velX / speed) * trail;
        trZ = -(velZ / speed) * trail;
      }

      const targetNX = player.position.x + cY * 0.45 + trX;
      const targetNZ = player.position.z - sY * 0.45 + trZ;
      const npcLim = LIMIT - 0.05;
      const clampedNX = THREE.MathUtils.clamp(targetNX, -npcLim, npcLim);
      const clampedNZ = THREE.MathUtils.clamp(targetNZ, -npcLim, npcLim);

      const posLerp = 1 - Math.exp(-dt * 12);
      npc2.position.x += (clampedNX - npc2.position.x) * posLerp;
      npc2.position.z += (clampedNZ - npc2.position.z) * posLerp;

      let npcDiff = player.rotation.y - npc2.rotation.y;
      npcDiff = Math.atan2(Math.sin(npcDiff), Math.cos(npcDiff));
      npc2.rotation.y += npcDiff * (1 - Math.exp(-dt * 10));

      npc2VelX = 0; npc2VelZ = 0;
    }

    // ---- Natural following AI ----
    let npcTVX = 0, npcTVZ = 0;
    if (!false && !false && npc2Following && !npcInteracting(2)) {
      npc2FollowTimer -= dt;
      if (npc2FollowTimer <= 0) {
        const r = Math.random();
        if (r < 0.30) {
          npc2FollowMode = 'close';
          npc2TargetDistDesired = 0.95 + Math.random() * 0.18;
          npc2FollowTimer = 3.0 + Math.random() * 2.5;
        } else if (r < 0.62) {
          npc2FollowMode = 'follow';
          npc2TargetDistDesired = 1.35 + Math.random() * 0.35;
          npc2FollowTimer = 3.5 + Math.random() * 3.0;
        } else if (r < 0.84) {
          npc2FollowMode = 'hang';
          npc2TargetDistDesired = 1.95 + Math.random() * 0.55;
          npc2FollowTimer = 4.0 + Math.random() * 2.5;
        } else {
          npc2FollowMode = 'wander';
          npc2WanderAngle = Math.random() * Math.PI * 2;
          npc2WanderPhase = 0;
          npc2TargetDistDesired = 1.30;
          npc2FollowTimer = 2.8 + Math.random() * 2.2;
        }
      }

      npc2TargetDist += (npc2TargetDistDesired - npc2TargetDist) * (1 - Math.exp(-dt * 1.6));

      if (npc2FollowMode === 'wander') {
        npc2WanderPhase += dt * 0.9;
        const ang = npc2WanderAngle + Math.sin(npc2WanderPhase * 0.6) * 0.35;
        const wanderDist = 1.30 + Math.sin(npc2WanderPhase * 0.8) * 0.40;
        const tx = THREE.MathUtils.clamp(player.position.x + Math.cos(ang) * wanderDist, -LIMIT + 0.05, LIMIT - 0.05);
        const tz = THREE.MathUtils.clamp(player.position.z + Math.sin(ang) * wanderDist, -LIMIT + 0.05, LIMIT - 0.05);
        const wx = tx - npc2.position.x;
        const wz = tz - npc2.position.z;
        const wd = Math.hypot(wx, wz);
        if (wd > 0.18) {
          const sp = MAX_SPEED * 0.60 * Math.min(1, wd / 1.0);
          npcTVX = (wx / wd) * sp;
          npcTVZ = (wz / wd) * sp;
        }
      } else if (distP > npc2TargetDist) {
        const dirX = dxP / distP;
        const dirZ = dzP / distP;
        const overshoot = distP - npc2TargetDist;
        const followSpeed = MAX_SPEED * 0.95 * Math.min(1, 0.28 + overshoot * 0.55);
        npcTVX = dirX * followSpeed;
        npcTVZ = dirZ * followSpeed;
      }
    } else {
      npc2FollowTimer = Math.min(npc2FollowTimer, 0.7);
    }

    const npcVelLerp = 1 - Math.exp(-dt * 9);
    if (window.BumpBalance && window.BumpBalance.isStunned(1)) { npcTVX = 0; npcTVZ = 0; }
    npc2VelX += (npcTVX - npc2VelX) * npcVelLerp;
    npc2VelZ += (npcTVZ - npc2VelZ) * npcVelLerp;

    if (!false && !false) {
      npc2.position.x += npc2VelX * dt;
      npc2.position.z += npc2VelZ * dt;

      npc2.position.x += npc2Push.slideX * dt;
      npc2.position.z += npc2Push.slideZ * dt;
      const pushDamp = Math.exp(-dt * 6);
      npc2Push.slideX *= pushDamp;
      npc2Push.slideZ *= pushDamp;

      const npcLimit = LIMIT - 0.05;
      npc2.position.x = THREE.MathUtils.clamp(npc2.position.x, -npcLimit, npcLimit);
      npc2.position.z = THREE.MathUtils.clamp(npc2.position.z, -npcLimit, npcLimit);
    }

    // ===================== NPC STAGED PIVOT TURN =====================
    npc2TurnRate = 0;
    let nTurnEnv = 0;
    let nTurnLead = 0;
    let nTurnSpineLead = 0;
    let nTurnCrouch = 0;
    let nStepEnv = 0;

    if (false) {
      npc2SpeedRatio = speedRatio;
      npc2MoveBlend = moveBlend;
      if (npc2TurnActive) { npc2TurnActive = false; npc2TurnT = 0; }
    } else {
      const npcSpeed = Math.hypot(npc2VelX, npc2VelZ);
      npc2SpeedRatio = false ? 0 : Math.min(npcSpeed / MAX_SPEED, 1);

      if (!false && !npc2TurnActive && npcSpeed > 0.14) {
        const targetAngle = Math.atan2(npc2VelX, npc2VelZ);
        let diff = targetAngle - npc2.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        const absDiff = Math.abs(diff);

        if (absDiff > 1.10) {
          npc2TurnActive = true;
          npc2TurnT = 0;
          npc2TurnStartYaw = npc2.rotation.y;
          npc2TurnDelta = diff;
          npc2TurnSign = diff >= 0 ? 1 : -1;
          npc2TurnDur = 0.50 + 0.36 * Math.min(1, absDiff / Math.PI);
        } else {
          const step = diff * (1 - Math.exp(-dt * 10));
          npc2.rotation.y += step;
          npc2TurnRate = step / Math.max(dt, 0.0001);
        }
      }

      if (npc2TurnActive) {
        npc2TurnT += dt / npc2TurnDur;
        if (npc2TurnT >= 1) {
          npc2.rotation.y = npc2TurnStartYaw + npc2TurnDelta;
          npc2TurnActive = false;
          npc2TurnT = 0;
        } else {
          const t = npc2TurnT;
          const rootCurve = smoothstep(0.16, 1.0, t);
          npc2.rotation.y = npc2TurnStartYaw + npc2TurnDelta * rootCurve;
          npc2TurnRate = npc2TurnDelta * 2.0;
        }

        const t = Math.min(1, npc2TurnT);
        nTurnEnv = Math.sin(Math.PI * t);

        const headEnv = Math.sin(Math.PI * Math.min(1, t / 0.72));
        nTurnLead = 0.80 * npc2TurnSign * headEnv;

        const spineStart = 0.10;
        const spineEnv = (t > spineStart)
          ? Math.sin(Math.PI * Math.min(1, (t - spineStart) / (1 - spineStart)))
          : 0;
        nTurnSpineLead = 0.45 * npc2TurnSign * spineEnv;

        nTurnCrouch = 0.040 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.10) / 0.8)));

        nStepEnv = (t > 0.14)
          ? Math.sin(Math.PI * Math.min(1, (t - 0.14) / 0.72))
          : 0;
      }

      npc2MoveBlend += (npc2SpeedRatio - npc2MoveBlend) * (1 - Math.exp(-dt * 8));
    }

    const nAmp = npc2MoveBlend;
    const nIdleW = 1 - nAmp;

    if (false) {
      npc2WalkPhase = walkPhase + 0.4;
      npc2IdlePhase = idlePhase + 0.5;
    } else {
      npc2IdlePhase += dt * 1.45;
    }

    const nStride = Math.pow(nAmp, 0.55);

    // ---- Luna stride timing: step rate follows her real ground speed ----
    // During stance the foot moves back exactly as fast as the body moves forward.
    const lunaSpeedLocal = Math.hypot(npc2VelX, npc2VelZ) / NPC2_SCALE;
    let lunaCycleT = (LUNA_STRIDE_MAX / Math.max(lunaSpeedLocal, 0.05)) / LUNA_DUTY;
    lunaCycleT = Math.min(1.15, Math.max(0.42, lunaCycleT));
    const lunaStanceT = lunaCycleT * LUNA_DUTY;
    const lunaStep = Math.min(LUNA_STRIDE_MAX, lunaSpeedLocal * lunaStanceT);
    npc2WalkPhase += dt * (Math.PI * 2 / lunaCycleT) * nStride;
    if (npc2WalkPhase > Math.PI * 400) npc2WalkPhase -= Math.PI * 400;

    const nsw = Math.sin(npc2WalkPhase);
    const ncw = Math.cos(npc2WalkPhase);
    const nswArm = Math.cos(npc2WalkPhase - 0.14);

    const nBreath = 0.5 + 0.5 * Math.sin(npc2IdlePhase);
    const nSway   = Math.sin(npc2IdlePhase * 0.62);
    const nSway2  = Math.sin(npc2IdlePhase * 0.45 + 1.1);

    if (npc2TalkAnim > 0) npc2TalkAnim = Math.max(0, npc2TalkAnim - dt * 1.6);
    const talkBounce = Math.sin(npc2TalkAnim * Math.PI * 2) * 0.06;
    if (typeof updateLunaMouth === 'function') updateLunaMouth(dt);

    // ---- NPC base pose: Luna model walk with strong hip swing ----
    const npcIdleBend = 0.18 * nIdleW;
    const lunaStancePhase = npc2WalkPhase - Math.PI * 0.6;
    const lunaSwayL = Math.cos(lunaStancePhase) * nStride;  // +1 at mid left stance
    npc2Hips.position.x = -0.022 * lunaSwayL;
    npc2Hips.position.y = LUNA_HIPS_Y + 0.039 * (1 - nStride) + 0.006 * nStride * Math.cos(2 * lunaStancePhase) + 0.004 * nBreath * nIdleW - nTurnCrouch;
    npc2Hips.position.z = 0;
    npc2Hips.rotation.y = 0.30 * nStride * ncw + 0.030 * nSway2 * nIdleW;
    npc2Hips.rotation.z = -0.10 * lunaSwayL + 0.030 * nSway * nIdleW + 0.020 * nIdleW * Math.sin(npc2IdlePhase * 0.35);

    const npcDirX = Math.sin(npc2.rotation.y);
    const npcDirZ = Math.cos(npc2.rotation.y);
    const effVelX = false ? velX : npc2VelX;
    const effVelZ = false ? velZ : npc2VelZ;
    const npcFwdRatio = Math.max(0, Math.min(1, (effVelX * npcDirX + effVelZ * npcDirZ) / MAX_SPEED));
    spring(npc2Lean, 0.17 * npcFwdRatio + 0.02 * npc2SpeedRatio, 85, 8.5, dt);
    const nln = THREE.MathUtils.clamp(npc2Lean.x, -0.14, 0.28);

    spring(npc2Bank, THREE.MathUtils.clamp(npc2TurnRate * 0.04 * (1 + 0.5 * nTurnEnv), -0.14, 0.14), 70, 7.5, dt);
    const nbk = THREE.MathUtils.clamp(npc2Bank.x, -0.2, 0.2);
    spring(npc2HeadSZ, -nbk * 0.55, 110, 9, dt);
    const nhsz = THREE.MathUtils.clamp(npc2HeadSZ.x, -0.2, 0.2);

    npc2Spine.rotation.x = nln + 0.035 * nStride + 0.010 * nBreath * nIdleW + talkBounce * 0.04 + 0.015 * nIdleW + nTurnCrouch * 1.4;
    npc2Spine.rotation.y = -0.44 * nStride * ncw + 0.10 * nStride * nsw + nTurnSpineLead;
    npc2Spine.rotation.z = nbk + 0.070 * lunaSwayL - 0.020 * nSway * nIdleW;

    const bb2 = (window.BumpBalance) ? window.BumpBalance.offsets(1) : null;
    spring(npc2Push.leanX, 0, 90, 8, dt);
    spring(npc2Push.leanZ, 0, 90, 8, dt);
    npc2Spine.rotation.x += THREE.MathUtils.clamp(npc2Push.leanX.x, -0.25, 0.25);
    npc2Spine.rotation.z += THREE.MathUtils.clamp(npc2Push.leanZ.x, -0.25, 0.25);
    if (bb2) {
      npc2Spine.rotation.x += bb2.leanX * 0.55;
      npc2Spine.rotation.z += bb2.leanZ * 0.70;
    }

    const nbs = 1 + 0.015 * nBreath * nIdleW;
    npcTorso.scale.set(nbs, 1 + 0.007 * nBreath * nIdleW, 0.76 * nbs);

    const balX = THREE.MathUtils.clamp(npc2Push.leanX.x, -0.25, 0.25);
    const balZ = THREE.MathUtils.clamp(npc2Push.leanZ.x, -0.25, 0.25);
    const pushMag = Math.hypot(npc2Push.slideX, npc2Push.slideZ);
    const wobble = Math.sin(npc2IdlePhase * 7.0) * Math.min(1, pushMag * 2.0);

    npc2Hips.rotation.x = -balX * 0.30;
    npc2Hips.rotation.z += -balZ * 0.25;
    if (bb2) {
      npc2Hips.position.y -= bb2.dip;
      npc2Hips.rotation.x += bb2.leanX * 0.55;
      npc2Hips.rotation.z += bb2.leanZ * 0.45;
    }

    // ---- Luna legs: two-bone IK keeps each planted foot flat on the ground ----
    _lunaHipsQ.setFromEuler(npc2Hips.rotation).invert();
    const lunaFootX = 0.052 - 0.024 * nStride;
    const lunaHipRX = npc2Hips.rotation.x;
    lunaLegIK(-1, npc2WalkPhase, lunaStep, nStride, lunaFootX, npc2Hips.position, _lunaHipsQ, lunaHipRX, npc2LegL, undefined, undefined, undefined, undefined, bb2 ? bb2.fLX : 0, bb2 ? bb2.fLZ : 0, bb2 ? bb2.fLL : 0);
    lunaLegIK( 1, npc2WalkPhase + Math.PI, lunaStep, nStride, lunaFootX, npc2Hips.position, _lunaHipsQ, lunaHipRX, npc2LegR, undefined, undefined, undefined, undefined, bb2 ? bb2.fRX : 0, bb2 ? bb2.fRZ : 0, bb2 ? bb2.fRL : 0);
    const npcWalkP = nStride * (1 - 0.75 * nStepEnv);

    if (nStepEnv > 0.001) {
      const leadL = npc2TurnSign > 0;
      const leadHip = leadL ? npc2LegL : npc2LegR;
      const support = leadL ? npc2LegR : npc2LegL;
      const lift = nStepEnv;

      leadHip.hip.rotation.x -= 0.55 * lift;
      leadHip.hip.rotation.z += (leadL ? 1 : -1) * 0.14 * lift;
      leadHip.knee.rotation.x += 0.95 * lift;
      leadHip.ankle.rotation.x -= 0.20 * lift;

      support.knee.rotation.x += 0.20 * lift;
      support.hip.rotation.z += (leadL ? -1 : 1) * 0.05 * lift;
    }

    const npcArmWalk = 0.22 * (1 - 0.6 * nStepEnv);
    const nswElbow = Math.cos(npc2WalkPhase - 0.10);
    npc2ArmL.shoulder.rotation.x =  npcArmWalk * nswArm * nStride + (0.03 + 0.022 * Math.sin(npc2IdlePhase * 0.75)) * nIdleW;
    npc2ArmR.shoulder.rotation.x = -npcArmWalk * nswArm * nStride + (-0.03 + 0.022 * Math.sin(npc2IdlePhase * 0.75 + 1.6)) * nIdleW;
    npc2ArmL.shoulder.rotation.y = 0;
    npc2ArmR.shoulder.rotation.y = 0;
    npc2ArmL.shoulder.rotation.z = -0.13 - 0.014 * nSway * nIdleW - 0.12 * nStepEnv;
    npc2ArmR.shoulder.rotation.z =  0.13 - 0.014 * nSway * nIdleW + 0.12 * nStepEnv;

    npc2ArmL.elbow.rotation.x = -(0.28 + 0.40 * npcArmWalk * Math.max(0, -nswElbow) * nStride + 0.05 * nIdleW + 0.14 * nStepEnv);
    npc2ArmR.elbow.rotation.x = -(0.28 + 0.40 * npcArmWalk * Math.max(0,  nswElbow) * nStride + 0.05 * nIdleW + 0.14 * nStepEnv);
    npc2ArmL.elbow.rotation.y = 0;
    npc2ArmR.elbow.rotation.y = 0;
    npc2ArmL.elbow.rotation.z = 0;
    npc2ArmR.elbow.rotation.z = 0;

    npc2ArmL.wrist.rotation.x =  0.08 * npcArmWalk * Math.sin(npc2WalkPhase - 0.45) * nStride + 0.04 * nIdleW * Math.sin(npc2IdlePhase * 0.7);
    npc2ArmR.wrist.rotation.x = -0.08 * npcArmWalk * Math.sin(npc2WalkPhase - 0.45) * nStride + 0.04 * nIdleW * Math.sin(npc2IdlePhase * 0.7 + 1.2);
    npc2ArmL.wrist.rotation.z = 0;
    npc2ArmR.wrist.rotation.z = 0;
    if (bb2) {
      const ba = bb2.arm;
      npc2ArmL.shoulder.rotation.z -= ba * 0.95;
      npc2ArmR.shoulder.rotation.z += ba * 0.95;
      npc2ArmL.shoulder.rotation.x -= ba * 0.55;
      npc2ArmR.shoulder.rotation.x -= ba * 0.55;
      npc2ArmL.elbow.rotation.x -= ba * 0.65;
      npc2ArmR.elbow.rotation.x -= ba * 0.65;
    }

    // ---- Natural look-around when not focused on player (Luna's own timer) ----
    npc2LookAroundTimer -= dt;
    if (npc2LookAroundTimer <= 0) {
      npc2LookAroundTimer = 1.4 + Math.random() * 2.6;
      if (Math.random() < 0.60) {
        npc2LookAroundYawTarget = (Math.random() - 0.5) * 1.5;
        npc2LookAroundPitchTarget = (Math.random() - 0.5) * 0.30;
      } else {
        npc2LookAroundYawTarget = 0;
        npc2LookAroundPitchTarget = 0;
      }
    }
    const laLerp = 1 - Math.exp(-dt * 2.4);
    npc2LookAroundYaw += (npc2LookAroundYawTarget - npc2LookAroundYaw) * laLerp;
    npc2LookAroundPitch += (npc2LookAroundPitchTarget - npc2LookAroundPitch) * laLerp;

    // ---- NPC head look at Player face ----
    const n2Interact = npcInteracting(2);
    if (n2Interact && !anyHug && !handHolding) {
      // Talking with the player: turn her body to face the player.
      const faceYaw = Math.atan2(player.position.x - npc2.position.x, player.position.z - npc2.position.z);
      const faceDiff = Math.atan2(Math.sin(faceYaw - npc2.rotation.y), Math.cos(faceYaw - npc2.rotation.y));
      npc2.rotation.y += faceDiff * (1 - Math.exp(-dt * 4.0));
    }
    const idleNYaw = 0.05 * Math.sin(npc2IdlePhase * 0.36) * nIdleW;
    const idleNPitch = 0.012 * Math.sin(npc2IdlePhase * 0.5) * nIdleW;

    let targetHeadYaw = idleNYaw;
    let targetHeadPitch = idleNPitch;
    let nLookW = 0;

    let nBodyTargetYaw = 0;
    let nBodyTargetPitch = 0;
    _lookPickSwitch(npc2, npc2.position.x, npc2.position.z, _lookStNpc2, dt);
    let n2LookDist = _lookPickDist;
    let n2LookHead = _lookPickHead;
    if (n2Interact) { n2LookHead = headGroup; n2LookDist = distP; }

    const n2PartFocus = _hipPartFocus(npc2);
    if (n2PartFocus > 0 && !anyHug && !handHolding && !n2Interact) {
      // His pants are off: she watches the part and keeps her eyes on it.
      _hipPartLookTarget(_lookTarget);
      npc2Chest.updateWorldMatrix(true, false);
      npc2Chest.worldToLocal(_lookLocal.copy(_lookTarget));
      const ndx = _lookLocal.x - npc2HeadGroup.position.x;
      const ndy = _lookLocal.y - npc2HeadGroup.position.y;
      const ndz = _lookLocal.z - npc2HeadGroup.position.z;
      const yawToFace = Math.atan2(ndx, ndz);
      const pitchToFace = -Math.atan2(ndy, Math.hypot(ndx, ndz));
      const clampedYaw = THREE.MathUtils.clamp(yawToFace, -0.88, 0.88);
      const clampedPitch = THREE.MathUtils.clamp(pitchToFace, -0.45, 1.0);
      targetHeadYaw = THREE.MathUtils.lerp(idleNYaw, clampedYaw, n2PartFocus);
      targetHeadPitch = THREE.MathUtils.lerp(idleNPitch, clampedPitch, n2PartFocus);
      nBodyTargetYaw = clampedYaw * n2PartFocus * 0.60;
      nBodyTargetPitch = clampedPitch * n2PartFocus * 0.32;
      nLookW = Math.max(nLookW, n2PartFocus);
    } else if (!anyHug && !handHolding && n2LookHead && (n2LookDist < 5.2 || n2Interact) && n2LookDist > 0.15) {
      nLookW = n2Interact ? 1 : smoothstep(5.2, 2.8, n2LookDist) * (1 - 0.35 * nStride) * (1 - 0.9 * nTurnEnv);

      n2LookHead.localToWorld(_lookTarget.set(0, 0.018, 0.160));
      npc2Chest.updateWorldMatrix(true, false);
      npc2Chest.worldToLocal(_lookLocal.copy(_lookTarget));

      const ndx = _lookLocal.x - npc2HeadGroup.position.x;
      const ndy = _lookLocal.y - npc2HeadGroup.position.y;
      const ndz = _lookLocal.z - npc2HeadGroup.position.z;

      const yawToFace = Math.atan2(ndx, ndz);
      const pitchToFace = -Math.atan2(ndy, Math.hypot(ndx, ndz));

      const clampedYaw = THREE.MathUtils.clamp(yawToFace, -0.88, 0.88);
      const clampedPitch = THREE.MathUtils.clamp(pitchToFace, -0.45, 0.45);

      targetHeadYaw = THREE.MathUtils.lerp(idleNYaw, clampedYaw, nLookW);
      targetHeadPitch = THREE.MathUtils.lerp(idleNPitch, clampedPitch, nLookW);
      nBodyTargetYaw = clampedYaw * nLookW * 0.60;
      nBodyTargetPitch = clampedPitch * nLookW * 0.24;
    }

    const lookAroundW = 1 - smoothstep(0.35, 0.85, nLookW);
    targetHeadYaw += npc2LookAroundYaw * lookAroundW;
    targetHeadPitch += npc2LookAroundPitch * lookAroundW;

    const npcHeadLerp = 1 - Math.exp(-dt * 6.0);
    npc2HeadYaw += (targetHeadYaw - npc2HeadYaw) * npcHeadLerp;
    npc2HeadPitch += (targetHeadPitch - npc2HeadPitch) * npcHeadLerp;
    npc2BodyYaw += (nBodyTargetYaw - npc2BodyYaw) * npcHeadLerp;
    npc2BodyPitch += (nBodyTargetPitch - npc2BodyPitch) * npcHeadLerp;
    npc2Chest.rotation.y = npc2BodyYaw;
    npc2Chest.rotation.x = npc2BodyPitch;

    npc2HeadGroup.position.x = 0;
    npc2HeadGroup.rotation.y = npc2HeadYaw - npc2BodyYaw + (nTurnLead - nTurnSpineLead);
    npc2HeadGroup.rotation.x = npc2HeadPitch - npc2BodyPitch + 0.008 * Math.sin(npc2IdlePhase * 0.6) * nIdleW * (1 - nLookW) + talkBounce * 0.12 - 0.015 * nIdleW * (1 - nLookW) - nln * 0.45 + nTurnCrouch * 0.8;
    npc2HeadGroup.rotation.z = nhsz - 0.032 * nStride * ncw - 0.022 * nSway * nIdleW + 0.015 * Math.sin(npc2IdlePhase * 0.4) * nIdleW;

    // ---- Luna eyes: her own blink and her own mini-game eye close ----
    npc2BlinkTimer -= dt;
    if (npc2BlinkTimer <= 0) {
      npc2BlinkTimer = 2.2 + Math.random() * 2.8;
      npc2BlinkT = 0.14;
    }
    let npc2Blink = 0;
    if (npc2BlinkT > 0) {
      npc2BlinkT -= dt;
      const k2 = Math.max(0, npc2BlinkT) / 0.14;
      npc2Blink = Math.sin(k2 * Math.PI);
    }
    const npc2Minigame = (typeof activeNpc !== 'undefined' && activeNpc === 2)
      ? Math.max((typeof syncDanceBlend !== 'undefined' ? syncDanceBlend : 0), (typeof doggyBlend !== 'undefined' ? doggyBlend : 0))
      : 0;
    const npc2EyeSY = Math.max(0.10, 1 - npc2Blink * 0.90);
    const npc2FinalEyeSY = Math.max(0.10, npc2EyeSY * (1 - npc2Minigame) + 0.11 * npc2Minigame);
    updateEyeGaze([npc2EyeL, npc2EyeR], _gazeNpc2,
      THREE.MathUtils.clamp((targetHeadYaw - npc2HeadYaw) * 3.0, -1, 1),
      -THREE.MathUtils.clamp((targetHeadPitch - npc2HeadPitch) * 3.0, -1, 1),
      nLookW, dt);
    const lunaClosed = npc2FinalEyeSY < 0.55;
    if (typeof lunaFaceDecal !== 'undefined') lunaFaceDecal.visible = !lunaClosed;
    if (typeof lunaFaceDecalClosed !== 'undefined') lunaFaceDecalClosed.visible = lunaClosed;
  }
  if (typeof npc3 !== 'undefined' && typeof npc3Hips !== 'undefined' && !npc3InRagdoll) {


    const dxP = player.position.x - npc3.position.x;
    const dzP = player.position.z - npc3.position.z;
    const distP = Math.hypot(dxP, dzP);

    // ---- Hand-hold: lock NPC beside player, trailing slightly while walking ----
    if (false) {
      const cY = Math.cos(player.rotation.y);
      const sY = Math.sin(player.rotation.y);

      const trail = 0.22 * moveBlend;
      let trX = 0, trZ = 0;
      if (speed > 0.05) {
        trX = -(velX / speed) * trail;
        trZ = -(velZ / speed) * trail;
      }

      const targetNX = player.position.x + cY * 0.45 + trX;
      const targetNZ = player.position.z - sY * 0.45 + trZ;
      const npcLim = LIMIT - 0.05;
      const clampedNX = THREE.MathUtils.clamp(targetNX, -npcLim, npcLim);
      const clampedNZ = THREE.MathUtils.clamp(targetNZ, -npcLim, npcLim);

      const posLerp = 1 - Math.exp(-dt * 12);
      npc3.position.x += (clampedNX - npc3.position.x) * posLerp;
      npc3.position.z += (clampedNZ - npc3.position.z) * posLerp;

      let npcDiff = player.rotation.y - npc3.rotation.y;
      npcDiff = Math.atan2(Math.sin(npcDiff), Math.cos(npcDiff));
      npc3.rotation.y += npcDiff * (1 - Math.exp(-dt * 10));

      npc3VelX = 0; npc3VelZ = 0;
    }

    // ---- Natural following AI ----
    let npcTVX = 0, npcTVZ = 0;
    if (!false && !false && npc3Following && !npcInteracting(3)) {
      npc3FollowTimer -= dt;
      if (npc3FollowTimer <= 0) {
        const r = Math.random();
        if (r < 0.30) {
          npc3FollowMode = 'close';
          npc3TargetDistDesired = 0.95 + Math.random() * 0.18;
          npc3FollowTimer = 3.0 + Math.random() * 2.5;
        } else if (r < 0.62) {
          npc3FollowMode = 'follow';
          npc3TargetDistDesired = 1.35 + Math.random() * 0.35;
          npc3FollowTimer = 3.5 + Math.random() * 3.0;
        } else if (r < 0.84) {
          npc3FollowMode = 'hang';
          npc3TargetDistDesired = 1.95 + Math.random() * 0.55;
          npc3FollowTimer = 4.0 + Math.random() * 2.5;
        } else {
          npc3FollowMode = 'wander';
          npc3WanderAngle = Math.random() * Math.PI * 2;
          npc3WanderPhase = 0;
          npc3TargetDistDesired = 1.30;
          npc3FollowTimer = 2.8 + Math.random() * 2.2;
        }
      }

      npc3TargetDist += (npc3TargetDistDesired - npc3TargetDist) * (1 - Math.exp(-dt * 1.6));

      if (npc3FollowMode === 'wander') {
        npc3WanderPhase += dt * 0.9;
        const ang = npc3WanderAngle + Math.sin(npc3WanderPhase * 0.6) * 0.35;
        const wanderDist = 1.30 + Math.sin(npc3WanderPhase * 0.8) * 0.40;
        const tx = THREE.MathUtils.clamp(player.position.x + Math.cos(ang) * wanderDist, -LIMIT + 0.05, LIMIT - 0.05);
        const tz = THREE.MathUtils.clamp(player.position.z + Math.sin(ang) * wanderDist, -LIMIT + 0.05, LIMIT - 0.05);
        const wx = tx - npc3.position.x;
        const wz = tz - npc3.position.z;
        const wd = Math.hypot(wx, wz);
        if (wd > 0.18) {
          const sp = MAX_SPEED * 0.60 * Math.min(1, wd / 1.0);
          npcTVX = (wx / wd) * sp;
          npcTVZ = (wz / wd) * sp;
        }
      } else if (distP > npc3TargetDist) {
        const dirX = dxP / distP;
        const dirZ = dzP / distP;
        const overshoot = distP - npc3TargetDist;
        const followSpeed = MAX_SPEED * 0.95 * Math.min(1, 0.28 + overshoot * 0.55);
        npcTVX = dirX * followSpeed;
        npcTVZ = dirZ * followSpeed;
      }
    } else {
      npc3FollowTimer = Math.min(npc3FollowTimer, 0.7);
    }

    const npcVelLerp = 1 - Math.exp(-dt * 9);
    if (window.BumpBalance && window.BumpBalance.isStunned(2)) { npcTVX = 0; npcTVZ = 0; }
    npc3VelX += (npcTVX - npc3VelX) * npcVelLerp;
    npc3VelZ += (npcTVZ - npc3VelZ) * npcVelLerp;

    if (!false && !false) {
      npc3.position.x += npc3VelX * dt;
      npc3.position.z += npc3VelZ * dt;

      npc3.position.x += npc3Push.slideX * dt;
      npc3.position.z += npc3Push.slideZ * dt;
      const pushDamp = Math.exp(-dt * 6);
      npc3Push.slideX *= pushDamp;
      npc3Push.slideZ *= pushDamp;

      const npcLimit = LIMIT - 0.05;
      npc3.position.x = THREE.MathUtils.clamp(npc3.position.x, -npcLimit, npcLimit);
      npc3.position.z = THREE.MathUtils.clamp(npc3.position.z, -npcLimit, npcLimit);
    }

    // ===================== NPC STAGED PIVOT TURN =====================
    npc3TurnRate = 0;
    let nTurnEnv = 0;
    let nTurnLead = 0;
    let nTurnSpineLead = 0;
    let nTurnCrouch = 0;
    let nStepEnv = 0;

    if (false) {
      npc3SpeedRatio = speedRatio;
      npc3MoveBlend = moveBlend;
      if (npc3TurnActive) { npc3TurnActive = false; npc3TurnT = 0; }
    } else {
      const npcSpeed = Math.hypot(npc3VelX, npc3VelZ);
      npc3SpeedRatio = false ? 0 : Math.min(npcSpeed / MAX_SPEED, 1);

      if (!false && !npc3TurnActive && npcSpeed > 0.14) {
        const targetAngle = Math.atan2(npc3VelX, npc3VelZ);
        let diff = targetAngle - npc3.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        const absDiff = Math.abs(diff);

        if (absDiff > 1.10) {
          npc3TurnActive = true;
          npc3TurnT = 0;
          npc3TurnStartYaw = npc3.rotation.y;
          npc3TurnDelta = diff;
          npc3TurnSign = diff >= 0 ? 1 : -1;
          npc3TurnDur = 0.50 + 0.36 * Math.min(1, absDiff / Math.PI);
        } else {
          const step = diff * (1 - Math.exp(-dt * 10));
          npc3.rotation.y += step;
          npc3TurnRate = step / Math.max(dt, 0.0001);
        }
      }

      if (npc3TurnActive) {
        npc3TurnT += dt / npc3TurnDur;
        if (npc3TurnT >= 1) {
          npc3.rotation.y = npc3TurnStartYaw + npc3TurnDelta;
          npc3TurnActive = false;
          npc3TurnT = 0;
        } else {
          const t = npc3TurnT;
          const rootCurve = smoothstep(0.16, 1.0, t);
          npc3.rotation.y = npc3TurnStartYaw + npc3TurnDelta * rootCurve;
          npc3TurnRate = npc3TurnDelta * 2.0;
        }

        const t = Math.min(1, npc3TurnT);
        nTurnEnv = Math.sin(Math.PI * t);

        const headEnv = Math.sin(Math.PI * Math.min(1, t / 0.72));
        nTurnLead = 0.80 * npc3TurnSign * headEnv;

        const spineStart = 0.10;
        const spineEnv = (t > spineStart)
          ? Math.sin(Math.PI * Math.min(1, (t - spineStart) / (1 - spineStart)))
          : 0;
        nTurnSpineLead = 0.45 * npc3TurnSign * spineEnv;

        nTurnCrouch = 0.040 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.10) / 0.8)));

        nStepEnv = (t > 0.14)
          ? Math.sin(Math.PI * Math.min(1, (t - 0.14) / 0.72))
          : 0;
      }

      npc3MoveBlend += (npc3SpeedRatio - npc3MoveBlend) * (1 - Math.exp(-dt * 8));
    }

    const nAmp = npc3MoveBlend;
    const nIdleW = 1 - nAmp;

    if (false) {
      npc3WalkPhase = walkPhase + 0.4;
      npc3IdlePhase = idlePhase + 0.5;
    } else {
      npc3WalkPhase += dt * (1.0 + 8.3 * Math.pow(npc3SpeedRatio, 0.8));
      npc3IdlePhase += dt * 1.45;
    }

    const nStride = Math.pow(nAmp, 0.55);

    const nsw = Math.sin(npc3WalkPhase);
    const ncw = Math.cos(npc3WalkPhase);
    const nswArm = Math.sin(npc3WalkPhase - 0.20);

    const nBreath = 0.5 + 0.5 * Math.sin(npc3IdlePhase);
    const nSway   = Math.sin(npc3IdlePhase * 0.62);
    const nSway3  = Math.sin(npc3IdlePhase * 0.45 + 1.1);

    if (npc3TalkAnim > 0) npc3TalkAnim = Math.max(0, npc3TalkAnim - dt * 1.6);
    const talkBounce = Math.sin(npc3TalkAnim * Math.PI * 2) * 0.06;
    if (typeof updateMiaMouth === 'function') updateMiaMouth(dt);

    // ---- NPC base pose ----
    const npcIdleBend = 0.18 * nIdleW;
    npc3Hips.position.y = NPC3_HIP_Y - 0.0033 * nIdleW + 0.016 * nStride * Math.cos(2 * npc3WalkPhase) + 0.005 * nBreath * nIdleW - nTurnCrouch;
    npc3Hips.position.z = 0;
    npc3Hips.rotation.y = 0.12 * nStride * nsw + 0.015 * nSway3 * nIdleW;
    npc3Hips.rotation.z = 0.050 * nStride * ncw + 0.018 * nSway * nIdleW;

    const npcDirX = Math.sin(npc3.rotation.y);
    const npcDirZ = Math.cos(npc3.rotation.y);
    const effVelX = false ? velX : npc3VelX;
    const effVelZ = false ? velZ : npc3VelZ;
    const npcFwdRatio = Math.max(0, Math.min(1, (effVelX * npcDirX + effVelZ * npcDirZ) / MAX_SPEED));
    spring(npc3Lean, 0.17 * npcFwdRatio + 0.02 * npc3SpeedRatio, 85, 8.5, dt);
    const nln = THREE.MathUtils.clamp(npc3Lean.x, -0.14, 0.28);

    spring(npc3Bank, THREE.MathUtils.clamp(npc3TurnRate * 0.04 * (1 + 0.5 * nTurnEnv), -0.14, 0.14), 70, 7.5, dt);
    const nbk = THREE.MathUtils.clamp(npc3Bank.x, -0.2, 0.2);
    spring(npc3HeadSZ, -nbk * 0.55, 110, 9, dt);
    const nhsz = THREE.MathUtils.clamp(npc3HeadSZ.x, -0.2, 0.2);

    npc3Spine.rotation.x = nln + 0.035 * nStride + 0.010 * nBreath * nIdleW + talkBounce * 0.04 + 0.015 * nIdleW + nTurnCrouch * 1.4;
    npc3Spine.rotation.y = -0.15 * nStride * nsw + nTurnSpineLead;
    npc3Spine.rotation.z = nbk - 0.030 * nStride * ncw - 0.014 * nSway * nIdleW;

    const bb3 = (window.BumpBalance) ? window.BumpBalance.offsets(2) : null;
    spring(npc3Push.leanX, 0, 90, 8, dt);
    spring(npc3Push.leanZ, 0, 90, 8, dt);
    npc3Spine.rotation.x += THREE.MathUtils.clamp(npc3Push.leanX.x, -0.25, 0.25);
    npc3Spine.rotation.z += THREE.MathUtils.clamp(npc3Push.leanZ.x, -0.25, 0.25);
    if (bb3) {
      npc3Spine.rotation.x += bb3.leanX * 0.55;
      npc3Spine.rotation.z += bb3.leanZ * 0.70;
    }

    const nbs = 1 + 0.015 * nBreath * nIdleW;
    npc3Torso.scale.set(nbs, 1 + 0.007 * nBreath * nIdleW, 0.76 * nbs);

    const balX = THREE.MathUtils.clamp(npc3Push.leanX.x, -0.25, 0.25);
    const balZ = THREE.MathUtils.clamp(npc3Push.leanZ.x, -0.25, 0.25);
    const pushMag = Math.hypot(npc3Push.slideX, npc3Push.slideZ);
    const wobble = Math.sin(npc3IdlePhase * 7.0) * Math.min(1, pushMag * 2.0);

    npc3Hips.rotation.x = -balX * 0.30;
    npc3Hips.rotation.z += -balZ * 0.25;
    if (bb3) {
      npc3Hips.position.y -= bb3.dip * 0.5;
      npc3Hips.rotation.x += bb3.leanX * 0.55;
      npc3Hips.rotation.z += bb3.leanZ * 0.45;
    }

    const npcWalkP = nStride * (1 - 0.75 * nStepEnv);
    const npcLegAmp = 0.46;
    npc3LegL.hip.rotation.x = -npcLegAmp * nsw * npcWalkP - balX * 0.55 + wobble * 0.20 - npcIdleBend * 0.45;
    npc3LegR.hip.rotation.x =  npcLegAmp * nsw * npcWalkP - balX * 0.55 - wobble * 0.20 - npcIdleBend * 0.45;
    npc3LegL.hip.rotation.z = -0.035 + balZ * 0.50 + wobble * 0.12;
    npc3LegR.hip.rotation.z =  0.035 + balZ * 0.50 - wobble * 0.12;

    const braceKnee = Math.abs(balX) * 0.85 + Math.abs(balZ) * 0.55;
    npc3LegL.knee.rotation.x = Math.pow(Math.max(0, ncw), 1.35) * 0.80 * npcWalkP + (npcIdleBend + 0.008 * nBreath * nIdleW) + braceKnee;
    npc3LegR.knee.rotation.x = Math.pow(Math.max(0, -ncw), 1.35) * 0.80 * npcWalkP + (npcIdleBend + 0.008 * nBreath * nIdleW) + braceKnee;

    npc3LegL.ankle.rotation.x = -0.14 * nsw * npcWalkP + balX * 0.45 - npcIdleBend * 0.55;
    npc3LegR.ankle.rotation.x =  0.14 * nsw * npcWalkP + balX * 0.45 - npcIdleBend * 0.55;
    if (bb3) {
      const dk = Math.min(0.85, bb3.dip * 14);
      npc3LegL.knee.rotation.x += dk;
      npc3LegR.knee.rotation.x += dk;
      npc3LegL.hip.rotation.x -= dk * 0.45;
      npc3LegR.hip.rotation.x -= dk * 0.45;
      npc3LegL.ankle.rotation.x += dk * 0.25;
      npc3LegR.ankle.rotation.x += dk * 0.25;

      // Stepping and lifting legs for balance (Mia uses joint angles).
      npc3LegL.hip.rotation.x -= bb3.fLZ * 1.20;
      npc3LegR.hip.rotation.x -= bb3.fRZ * 1.20;
      npc3LegL.hip.rotation.z += bb3.fLX * 1.40;
      npc3LegR.hip.rotation.z += bb3.fRX * 1.40;
      npc3LegL.hip.rotation.x -= bb3.fLZ * 6.5 * bb3.fLL;
      npc3LegR.hip.rotation.x -= bb3.fRZ * 6.5 * bb3.fRL;
      npc3LegL.knee.rotation.x += bb3.fLL * 7.0;
      npc3LegR.knee.rotation.x += bb3.fRL * 7.0;
      npc3LegL.ankle.rotation.x -= bb3.fLL * 4.0;
      npc3LegR.ankle.rotation.x -= bb3.fRL * 4.0;
    }

    if (nStepEnv > 0.001) {
      const leadL = npc3TurnSign > 0;
      const leadHip = leadL ? npc3LegL : npc3LegR;
      const support = leadL ? npc3LegR : npc3LegL;
      const lift = nStepEnv;

      leadHip.hip.rotation.x -= 0.55 * lift;
      leadHip.hip.rotation.z += (leadL ? 1 : -1) * 0.14 * lift;
      leadHip.knee.rotation.x += 0.95 * lift;
      leadHip.ankle.rotation.x -= 0.20 * lift;

      support.knee.rotation.x += 0.20 * lift;
      support.hip.rotation.z += (leadL ? -1 : 1) * 0.05 * lift;
    }

    const npcArmWalk = 0.34 * (1 - 0.6 * nStepEnv);
    const nswElbow = Math.sin(npc3WalkPhase - 0.10);
    npc3ArmL.shoulder.rotation.x =  npcArmWalk * nswArm * nStride + (0.03 + 0.022 * Math.sin(npc3IdlePhase * 0.75)) * nIdleW;
    npc3ArmR.shoulder.rotation.x = -npcArmWalk * nswArm * nStride + (-0.03 + 0.022 * Math.sin(npc3IdlePhase * 0.75 + 1.6)) * nIdleW;
    npc3ArmL.shoulder.rotation.y = 0;
    npc3ArmR.shoulder.rotation.y = 0;
    npc3ArmL.shoulder.rotation.z = -0.20 - 0.010 * nSway * nIdleW - 0.12 * nStepEnv;
    npc3ArmR.shoulder.rotation.z =  0.20 - 0.010 * nSway * nIdleW + 0.12 * nStepEnv;

    npc3ArmL.elbow.rotation.x = -(0.22 + 0.40 * npcArmWalk * Math.max(0, -nswElbow) * nStride + 0.05 * nIdleW + 0.14 * nStepEnv);
    npc3ArmR.elbow.rotation.x = -(0.22 + 0.40 * npcArmWalk * Math.max(0,  nswElbow) * nStride + 0.05 * nIdleW + 0.14 * nStepEnv);
    npc3ArmL.elbow.rotation.y = 0;
    npc3ArmR.elbow.rotation.y = 0;
    // Angle the lower arms out so the hands clear her wider hips and legs.
    npc3ArmL.elbow.rotation.z = -0.18;
    npc3ArmR.elbow.rotation.z =  0.18;

    npc3ArmL.wrist.rotation.x =  0.08 * npcArmWalk * Math.sin(npc3WalkPhase - 0.45) * nStride + 0.04 * nIdleW * Math.sin(npc3IdlePhase * 0.7);
    npc3ArmR.wrist.rotation.x = -0.08 * npcArmWalk * Math.sin(npc3WalkPhase - 0.45) * nStride + 0.04 * nIdleW * Math.sin(npc3IdlePhase * 0.7 + 1.2);
    npc3ArmL.wrist.rotation.z = 0;
    npc3ArmR.wrist.rotation.z = 0;
    if (bb3) {
      const ba = bb3.arm;
      npc3ArmL.shoulder.rotation.z -= ba * 0.95;
      npc3ArmR.shoulder.rotation.z += ba * 0.95;
      npc3ArmL.shoulder.rotation.x -= ba * 0.55;
      npc3ArmR.shoulder.rotation.x -= ba * 0.55;
      npc3ArmL.elbow.rotation.x -= ba * 0.65;
      npc3ArmR.elbow.rotation.x -= ba * 0.65;
    }

    // ---- Natural look-around when not focused on player (Mia's own timer) ----
    npc3LookAroundTimer -= dt;
    if (npc3LookAroundTimer <= 0) {
      npc3LookAroundTimer = 1.4 + Math.random() * 2.6;
      if (Math.random() < 0.60) {
        npc3LookAroundYawTarget = (Math.random() - 0.5) * 1.5;
        npc3LookAroundPitchTarget = (Math.random() - 0.5) * 0.30;
      } else {
        npc3LookAroundYawTarget = 0;
        npc3LookAroundPitchTarget = 0;
      }
    }
    const laLerp = 1 - Math.exp(-dt * 2.4);
    npc3LookAroundYaw += (npc3LookAroundYawTarget - npc3LookAroundYaw) * laLerp;
    npc3LookAroundPitch += (npc3LookAroundPitchTarget - npc3LookAroundPitch) * laLerp;

    // ---- NPC head look at Player face ----
    const n3Interact = npcInteracting(3);
    if (n3Interact && !anyHug && !handHolding) {
      // Talking with the player: turn her body to face the player.
      const faceYaw = Math.atan2(player.position.x - npc3.position.x, player.position.z - npc3.position.z);
      const faceDiff = Math.atan2(Math.sin(faceYaw - npc3.rotation.y), Math.cos(faceYaw - npc3.rotation.y));
      npc3.rotation.y += faceDiff * (1 - Math.exp(-dt * 4.0));
    }
    const idleNYaw = 0.05 * Math.sin(npc3IdlePhase * 0.36) * nIdleW;
    const idleNPitch = 0.012 * Math.sin(npc3IdlePhase * 0.5) * nIdleW;

    let targetHeadYaw = idleNYaw;
    let targetHeadPitch = idleNPitch;
    let nLookW = 0;

    let nBodyTargetYaw = 0;
    let nBodyTargetPitch = 0;
    _lookPickSwitch(npc3, npc3.position.x, npc3.position.z, _lookStNpc3, dt);
    let n3LookDist = _lookPickDist;
    let n3LookHead = _lookPickHead;
    if (n3Interact) { n3LookHead = headGroup; n3LookDist = distP; }

    const n3PartFocus = _hipPartFocus(npc3);
    if (n3PartFocus > 0 && !anyHug && !handHolding && !n3Interact) {
      // His pants are off: she watches the part and keeps her eyes on it.
      _hipPartLookTarget(_lookTarget);
      npc3Chest.updateWorldMatrix(true, false);
      npc3Chest.worldToLocal(_lookLocal.copy(_lookTarget));
      const ndx = _lookLocal.x - npc3HeadGroup.position.x;
      const ndy = _lookLocal.y - npc3HeadGroup.position.y;
      const ndz = _lookLocal.z - npc3HeadGroup.position.z;
      const yawToFace = Math.atan2(ndx, ndz);
      const pitchToFace = -Math.atan2(ndy, Math.hypot(ndx, ndz));
      const clampedYaw = THREE.MathUtils.clamp(yawToFace, -0.88, 0.88);
      const clampedPitch = THREE.MathUtils.clamp(pitchToFace, -0.45, 1.0);
      targetHeadYaw = THREE.MathUtils.lerp(idleNYaw, clampedYaw, n3PartFocus);
      targetHeadPitch = THREE.MathUtils.lerp(idleNPitch, clampedPitch, n3PartFocus);
      nBodyTargetYaw = clampedYaw * n3PartFocus * 0.60;
      nBodyTargetPitch = clampedPitch * n3PartFocus * 0.32;
      nLookW = Math.max(nLookW, n3PartFocus);
    } else if (!anyHug && !handHolding && n3LookHead && (n3LookDist < 5.2 || n3Interact) && n3LookDist > 0.15) {
      nLookW = n3Interact ? 1 : smoothstep(5.2, 2.8, n3LookDist) * (1 - 0.35 * nStride) * (1 - 0.9 * nTurnEnv);

      n3LookHead.localToWorld(_lookTarget.set(0, 0.018, 0.160));
      npc3Chest.updateWorldMatrix(true, false);
      npc3Chest.worldToLocal(_lookLocal.copy(_lookTarget));

      const ndx = _lookLocal.x - npc3HeadGroup.position.x;
      const ndy = _lookLocal.y - npc3HeadGroup.position.y;
      const ndz = _lookLocal.z - npc3HeadGroup.position.z;

      const yawToFace = Math.atan2(ndx, ndz);
      const pitchToFace = -Math.atan2(ndy, Math.hypot(ndx, ndz));

      const clampedYaw = THREE.MathUtils.clamp(yawToFace, -0.88, 0.88);
      const clampedPitch = THREE.MathUtils.clamp(pitchToFace, -0.45, 0.45);

      targetHeadYaw = THREE.MathUtils.lerp(idleNYaw, clampedYaw, nLookW);
      targetHeadPitch = THREE.MathUtils.lerp(idleNPitch, clampedPitch, nLookW);
      nBodyTargetYaw = clampedYaw * nLookW * 0.60;
      nBodyTargetPitch = clampedPitch * nLookW * 0.24;
    }

    const lookAroundW = 1 - smoothstep(0.35, 0.85, nLookW);
    targetHeadYaw += npc3LookAroundYaw * lookAroundW;
    targetHeadPitch += npc3LookAroundPitch * lookAroundW;

    const npcHeadLerp = 1 - Math.exp(-dt * 6.0);
    npc3HeadYaw += (targetHeadYaw - npc3HeadYaw) * npcHeadLerp;
    npc3HeadPitch += (targetHeadPitch - npc3HeadPitch) * npcHeadLerp;
    npc3BodyYaw += (nBodyTargetYaw - npc3BodyYaw) * npcHeadLerp;
    npc3BodyPitch += (nBodyTargetPitch - npc3BodyPitch) * npcHeadLerp;
    npc3Chest.rotation.y = npc3BodyYaw;
    npc3Chest.rotation.x = npc3BodyPitch;

    npc3HeadGroup.position.x = 0;
    npc3HeadGroup.rotation.y = npc3HeadYaw - npc3BodyYaw + (nTurnLead - nTurnSpineLead);
    npc3HeadGroup.rotation.x = npc3HeadPitch - npc3BodyPitch + 0.008 * Math.sin(npc3IdlePhase * 0.6) * nIdleW * (1 - nLookW) + talkBounce * 0.12 - 0.015 * nIdleW * (1 - nLookW) - nln * 0.45 + nTurnCrouch * 0.8;
    npc3HeadGroup.rotation.z = nhsz - 0.020 * nStride * ncw - 0.015 * nSway * nIdleW + 0.015 * Math.sin(npc3IdlePhase * 0.4) * nIdleW;

    // ---- Mia eyes: her own blink and her own mini-game eye close ----
    npc3BlinkTimer -= dt;
    if (npc3BlinkTimer <= 0) {
      npc3BlinkTimer = 2.2 + Math.random() * 2.8;
      npc3BlinkT = 0.14;
    }
    let npc3Blink = 0;
    if (npc3BlinkT > 0) {
      npc3BlinkT -= dt;
      const k3 = Math.max(0, npc3BlinkT) / 0.14;
      npc3Blink = Math.sin(k3 * Math.PI);
    }
    const npc3Minigame = (typeof activeNpc !== 'undefined' && activeNpc === 3)
      ? Math.max((typeof syncDanceBlend !== 'undefined' ? syncDanceBlend : 0), (typeof doggyBlend !== 'undefined' ? doggyBlend : 0))
      : 0;
    const npc3EyeSY = Math.max(0.10, 1 - npc3Blink * 0.90);
    const npc3FinalEyeSY = Math.max(0.10, npc3EyeSY * (1 - npc3Minigame) + 0.11 * npc3Minigame);
    updateEyeGaze([npc3EyeL, npc3EyeR], _gazeNpc3,
      THREE.MathUtils.clamp((targetHeadYaw - npc3HeadYaw) * 3.0, -1, 1),
      -THREE.MathUtils.clamp((targetHeadPitch - npc3HeadPitch) * 3.0, -1, 1),
      nLookW, dt);
    for (const eye of [npc3EyeL, npc3EyeR]) {
      setFlatEyeClosed(eye, npc3FinalEyeSY < 0.55);
    }
    const miaClosed = npc3FinalEyeSY < 0.55;
    if (typeof miaFaceDecal !== 'undefined') miaFaceDecal.visible = !miaClosed;
    if (typeof miaFaceDecalClosed !== 'undefined') miaFaceDecalClosed.visible = miaClosed;
  }

  // ===================== NPC-NPC COLLISION =====================
  // NPCs cannot walk through each other. Positions are final for this frame here.
  if (typeof npc2 !== 'undefined' && typeof npc3 !== 'undefined' && !anyHug) {
    const npcBodies = [
      { obj: npc,  locked: handHolding || npcInRagdoll },
      { obj: npc2, locked: npc2InRagdoll },
      { obj: npc3, locked: npc3InRagdoll }
    ];
    const npcNpcMin = 0.42;
    const npcBodyLim = LIMIT - 0.05;
    for (let a = 0; a < 3; a++) {
      for (let b = a + 1; b < 3; b++) {
        const ba = npcBodies[a], bb = npcBodies[b];
        if (ba.locked || bb.locked) continue;
        const ddx = ba.obj.position.x - bb.obj.position.x;
        const ddz = ba.obj.position.z - bb.obj.position.z;
        const dd = Math.hypot(ddx, ddz);
        if (dd >= npcNpcMin || dd <= 0.0001) continue;
        const nx = ddx / dd, nz = ddz / dd;
        const overlap = npcNpcMin - dd;
        // Both share the push. The one that is moving takes more of it, so a
        // follower cannot shove a standing NPC across the room.
        const va = Math.hypot(a === 0 ? npcVelX : a === 1 ? npc2VelX : npc3VelX,
                              a === 0 ? npcVelZ : a === 1 ? npc2VelZ : npc3VelZ);
        const vb = Math.hypot(b === 0 ? npcVelX : b === 1 ? npc2VelX : npc3VelX,
                              b === 0 ? npcVelZ : b === 1 ? npc2VelZ : npc3VelZ);
        let wa = 0.5, wb = 0.5;
        if (va > vb + 0.15) { wa = 0.7; wb = 0.3; }
        else if (vb > va + 0.15) { wa = 0.3; wb = 0.7; }
        ba.obj.position.x += nx * overlap * wa;
        ba.obj.position.z += nz * overlap * wa;
        bb.obj.position.x -= nx * overlap * wb;
        bb.obj.position.z -= nz * overlap * wb;
        ba.obj.position.x = THREE.MathUtils.clamp(ba.obj.position.x, -npcBodyLim, npcBodyLim);
        ba.obj.position.z = THREE.MathUtils.clamp(ba.obj.position.z, -npcBodyLim, npcBodyLim);
        bb.obj.position.x = THREE.MathUtils.clamp(bb.obj.position.x, -npcBodyLim, npcBodyLim);
        bb.obj.position.z = THREE.MathUtils.clamp(bb.obj.position.z, -npcBodyLim, npcBodyLim);
      }
    }
  }

    // ---- Apply NPC Front Hug Pose Blend ----
    const hbN = hugBlend;
    if (hbN > 0.001) {
      const hugSway = -Math.sin(hugTime * 2.6) * 0.02 * hbN;
      const sqz = (0.5 + 0.5 * Math.sin(hugTime * 3.4)) * hbN;

      npcHips.position.y = THREE.MathUtils.lerp(npcHips.position.y, NPC_HIP_Y + 0.006 * Math.sin(hugTime * 2.6 + 0.5), hbN);
      npcHips.rotation.y = THREE.MathUtils.lerp(npcHips.rotation.y, 0, hbN);
      npcHips.rotation.z = THREE.MathUtils.lerp(npcHips.rotation.z, hugSway * 0.3, hbN);

      npcSpine.rotation.x = THREE.MathUtils.lerp(npcSpine.rotation.x, 0.03, hbN);
      npcSpine.rotation.y = THREE.MathUtils.lerp(npcSpine.rotation.y, 0, hbN);
      npcSpine.rotation.z = THREE.MathUtils.lerp(npcSpine.rotation.z, hugSway, hbN);

      npcHeadGroup.position.x = THREE.MathUtils.lerp(0, 0.075, hbN);
      npcHeadGroup.rotation.x = THREE.MathUtils.lerp(npcHeadGroup.rotation.x, 0.02, hbN);
      npcHeadGroup.rotation.y = THREE.MathUtils.lerp(npcHeadGroup.rotation.y, 0.62, hbN);
      npcHeadGroup.rotation.z = THREE.MathUtils.lerp(npcHeadGroup.rotation.z, -0.16, hbN);

      npcLegL.hip.rotation.x = THREE.MathUtils.lerp(npcLegL.hip.rotation.x, -0.02, hbN);
      npcLegR.hip.rotation.x = THREE.MathUtils.lerp(npcLegR.hip.rotation.x,  0.02, hbN);
      npcLegL.knee.rotation.x = THREE.MathUtils.lerp(npcLegL.knee.rotation.x, 0.05, hbN);
      npcLegR.knee.rotation.x = THREE.MathUtils.lerp(npcLegR.knee.rotation.x, 0.05, hbN);
      npcLegL.ankle.rotation.x = THREE.MathUtils.lerp(npcLegL.ankle.rotation.x, 0, hbN);
      npcLegR.ankle.rotation.x = THREE.MathUtils.lerp(npcLegR.ankle.rotation.x, 0, hbN);

      const nShX = -1.05 - 0.02 * sqz;
      const nShZOut = 0.44;
      const nElZWrap = 1.02 + 0.04 * sqz;

      npcArmL.shoulder.rotation.x = THREE.MathUtils.lerp(npcArmL.shoulder.rotation.x, nShX, hbN);
      npcArmR.shoulder.rotation.x = THREE.MathUtils.lerp(npcArmR.shoulder.rotation.x, nShX, hbN);
      npcArmL.shoulder.rotation.y = 0;
      npcArmR.shoulder.rotation.y = 0;
      npcArmL.shoulder.rotation.z = THREE.MathUtils.lerp(npcArmL.shoulder.rotation.z, -nShZOut, hbN);
      npcArmR.shoulder.rotation.z = THREE.MathUtils.lerp(npcArmR.shoulder.rotation.z,  nShZOut, hbN);

      npcArmL.elbow.rotation.x = 0;
      npcArmR.elbow.rotation.x = 0;
      npcArmL.elbow.rotation.y = 0;
      npcArmR.elbow.rotation.y = 0;
      npcArmL.elbow.rotation.z = THREE.MathUtils.lerp(0,  nElZWrap, hbN);
      npcArmR.elbow.rotation.z = THREE.MathUtils.lerp(0, -nElZWrap, hbN);

      npcArmL.wrist.rotation.x = THREE.MathUtils.lerp(npcArmL.wrist.rotation.x, -0.10, hbN);
      npcArmR.wrist.rotation.x = THREE.MathUtils.lerp(npcArmR.wrist.rotation.x, -0.10, hbN);
      npcArmL.wrist.rotation.z = 0;
      npcArmR.wrist.rotation.z = 0;

      npcBlushMat.opacity = THREE.MathUtils.lerp(0.30, 0.52, hbN);
    } else if (backHugBlend <= 0.001 && handHoldBlend <= 0.001) {
      npcBlushMat.opacity = 0.30;
    }

    // ---- Back Hug pose is now applied by the mini-game module ----
    if (window.MiniGame && window.MiniGame.applyPose) {
      window.MiniGame.applyPose(dt);
    }

    // ---- Apply Sync Dance Pose Blend ----
    if (typeof syncDanceBlend !== 'undefined' && syncDanceBlend > 0.001) {
      const _sdNpc = activeNpcPick();
      const _sdNpcHips = activeNpcPick('Hips');
      const _sdNpcSpine = activeNpcPick('Spine');
      const _sdNpcHeadGroup = activeNpcPick('HeadGroup');
      const _sdNpcArmL = activeNpcPick('ArmL');
      const _sdNpcArmR = activeNpcPick('ArmR');
      const _sdNpcLegL = activeNpcPick('LegL');
      const _sdNpcLegR = activeNpcPick('LegR');
      const _sdNpcBlushMat = activeNpcPick('BlushMat');
      const sdIsMia = (typeof activeNpc !== 'undefined' && activeNpc === 3);
      const syncP = syncDanceBlend;
      const syncSway = Math.sin(syncDanceTime * 1.8) * 0.006 * syncP;
      const syncBreath = Math.sin(syncDanceTime * 2.2) * 0.01 * syncP;

      // ---- Player body motion driven by mini-game slider ----
      // His hips are a spring body: the slider pulls them, and her head can push them back.
      const syncMGActive = !!(window.MiniGame && window.MiniGame.active);
      const syncMGVal = syncMGActive ? window.MiniGame.value : 0;
      const syncTargetShift = syncMGVal * 0.22 * syncP;
      const SYNC_HIP_K = 240;
      const SYNC_HIP_C = 26;
      const syncHipSteps = Math.min(8, Math.max(1, Math.ceil(dt / 0.01)));
      const syncHipDt = dt / syncHipSteps;
      for (let si = 0; si < syncHipSteps; si++) {
        syncBodyVel += (-SYNC_HIP_K * (syncBodyShift - syncTargetShift) - SYNC_HIP_C * syncBodyVel) * syncHipDt;
        syncBodyShift += syncBodyVel * syncHipDt;
      }
      syncBodyShift = THREE.MathUtils.clamp(syncBodyShift, -0.32, 0.34);

      // Mia: he leans forward a little. His hips and upper body move toward
      // her, and his feet stay planted on the ground, a little behind him.
      const syncLean = sdIsMia ? 0.055 : 0;
      const syncHipShift = syncBodyShift + syncLean;

      // Mia is small: her mouth is lower than his hips. He bends his knees so
      // his hips stay at her mouth height, also when he pushes. Then the part
      // stays level with her mouth and goes straight in and out of it.
      const SYNC_LEG_LEN = 0.84;
      const syncLegAngle = Math.asin(THREE.MathUtils.clamp(syncHipShift / SYNC_LEG_LEN, -0.45, 0.45));
      let syncCrouch = 0;
      if (sdIsMia) {
        // The part anchor sits HIP_PART_PIVOT_Y below his hips center.
        const syncWantY = syncMiaMouthY - HIP_PART_PIVOT_Y;
        // Total drop of the hips from his standing height.
        const syncDrop = Math.max(0.005, Math.min(0.55, HIP_Y - 0.004 - syncWantY));
        // Find the knee bend that gives this drop.
        let lo = 0.02;
        let hi = 0.75;
        for (let it = 0; it < 12; it++) {
          const mid = (lo + hi) * 0.5;
          const d = SYNC_LEG_LEN - (0.44 * Math.cos(syncLegAngle - mid) + 0.40 * Math.cos(syncLegAngle + mid));
          if (d < syncDrop) lo = mid; else hi = mid;
        }
        syncCrouch = (lo + hi) * 0.5;
      }
      const syncLiftComp = SYNC_LEG_LEN -
        (0.44 * Math.cos(syncLegAngle - syncCrouch) + 0.40 * Math.cos(syncLegAngle + syncCrouch));

      hips.position.z = syncHipShift;
      // Lower torso stays on the hips. Bend at the waist so the upper body stays in place.
      spine.position.z = 0;
      const SYNC_SPINE_LEN = 0.44;
      const syncBend = -Math.asin(THREE.MathUtils.clamp(syncBodyShift / SYNC_SPINE_LEN, -0.62, 0.62))
        + Math.asin(THREE.MathUtils.clamp(syncLean / SYNC_SPINE_LEN, -0.62, 0.62));
      spine.rotation.x = THREE.MathUtils.lerp(spine.rotation.x, syncBend, syncP);
      hips.position.y = THREE.MathUtils.lerp(hips.position.y, HIP_Y - 0.004 - syncLiftComp, syncP);

      legL.hip.rotation.x = THREE.MathUtils.lerp(legL.hip.rotation.x, -0.02 + syncLegAngle - syncCrouch, syncP);
      legR.hip.rotation.x = THREE.MathUtils.lerp(legR.hip.rotation.x, -0.02 + syncLegAngle - syncCrouch, syncP);
      legL.knee.rotation.x = THREE.MathUtils.lerp(legL.knee.rotation.x, 0.04 + 2 * syncCrouch, syncP);
      legR.knee.rotation.x = THREE.MathUtils.lerp(legR.knee.rotation.x, 0.04 + 2 * syncCrouch, syncP);
      legL.ankle.rotation.x = THREE.MathUtils.lerp(legL.ankle.rotation.x, -0.02 - syncLegAngle - syncCrouch, syncP);
      legR.ankle.rotation.x = THREE.MathUtils.lerp(legR.ankle.rotation.x, -0.02 - syncLegAngle - syncCrouch, syncP);

      // ---- Auto beat bob (mini-game button) ----
      const syncAutoOn = !!(window.MiniGame && window.MiniGame.autoBeat);
      const syncAutoMode = !!(window.MiniGame && window.MiniGame.autoBeatFast);
      const syncDeepMode = !!(window.MiniGame && window.MiniGame.autoBeatDeep);
      let spineBob = 0;
      if (syncAutoOn) {
        // Modes: normal, fast and hard, and deep
        if (syncDeepMode) {
          // Deep: face stays on his hips, fast small move back and forth
          syncAutoPhase += dt * 12.0;
          const syncBobRaw = Math.sin(syncAutoPhase);
          spineBob = syncBobRaw * 0.06 + 0.34;
        } else {
          syncAutoPhase += dt * (syncAutoMode ? 9.5 : 7.0);
          const syncBobRaw = Math.sin(syncAutoPhase);
          // Fast mode: bigger reach forward (toward his hips), small pull back
          spineBob = syncAutoMode
            ? syncBobRaw * 0.28 + 0.12
            : syncBobRaw * 0.20;
        }
      }

      // Mia: her body follows the bob in Auto Beat, and in manual movement
      // her body follows his slider movement the same way.
      let miaBob = 0;
      if (sdIsMia) {
        miaBob = syncAutoOn
          ? spineBob
          : THREE.MathUtils.clamp(-0.90 * syncBodyShift, -0.34, 0.34);
      }

      // ---- Soft whole-body jiggle on her for every movement ----
      const syncJigBoost = syncDeepMode ? 2.0 : 1.0;
      const sdBobDrive = sdIsMia ? miaBob : spineBob;
      syncJelly.v += ((sdBobDrive - syncPrevBob) + (syncBodyShift - syncPrevShift) * 2.2) * 60 * syncJigBoost;
      spring(syncJelly, 0, 70, 4.5, dt);
      syncJelly.x = THREE.MathUtils.clamp(syncJelly.x, -0.40, 0.40);
      syncPrevBob = sdBobDrive;
      syncPrevShift = syncBodyShift;
      const sj = syncJelly.x * syncP;

      // Mia: her hips and legs move with the head bob, and her feet stay on
      // the ground in the same place. Part of the bob comes from her waist
      // lean, part from her hips.
      const miaSpineBob = miaBob * 0.60;
      let miaHipShiftZ = 0;
      let miaHipDrop = 0;
      if (sdIsMia) {
        miaHipShiftZ = 0.26 * miaBob;  // small move toward him and back
        miaHipDrop = THREE.MathUtils.clamp(0.10 * miaBob + 0.030, 0, 0.09);
      }

      // Mia (child, activeNpc 3) stands upright. The others sit back on their heels.
      const kneeHipY = 0.26;
      const sdHipY = sdIsMia ? (NPC3_HIP_Y - miaHipDrop) : (kneeHipY + sj * 0.018);
      const sdHipZ = sdIsMia ? miaHipShiftZ : (-0.15 + sj * 0.04);
      const sdHipRX = sdIsMia ? 0.02 : (-0.06 + sj * 0.09);
      _sdNpcHips.position.y = THREE.MathUtils.lerp(_sdNpcHips.position.y, sdHipY, syncP);
      _sdNpcHips.position.z = THREE.MathUtils.lerp(_sdNpcHips.position.z, sdHipZ, syncP);
      _sdNpcHips.rotation.x = THREE.MathUtils.lerp(_sdNpcHips.rotation.x, sdHipRX, syncP);
      _sdNpcHips.rotation.y = THREE.MathUtils.lerp(_sdNpcHips.rotation.y, 0, syncP);
      _sdNpcHips.rotation.z = THREE.MathUtils.lerp(_sdNpcHips.rotation.z, syncSway * 0.3, syncP);

      let sdHipLegX = sdIsMia ? -0.02 : (-1.05 + sj * 0.07);
      const sdHipLegZ = sdIsMia ? 0.02 : 0.06;
      let sdKneeX = sdIsMia ? 0.04 : (2.62 - sj * 0.14);
      let sdAnkleX = sdIsMia ? -0.02 : (1.55 + sj * 0.06);
      if (sdIsMia) {
        // Her ankles stay in the same place on the ground while her hips
        // move down a little and forward and back.
        const MIA_L1 = 0.39;
        const MIA_L2 = 0.35;
        const MIA_REST_ANKLE_Y = -0.73985;
        const miaHipRX = 0.02;
        const tgtY = MIA_REST_ANKLE_Y + miaHipDrop * Math.cos(miaHipRX) - miaHipShiftZ * Math.sin(miaHipRX);
        const tgtZ = -miaHipDrop * Math.sin(miaHipRX) - miaHipShiftZ * Math.cos(miaHipRX);
        const dLen = Math.min(MIA_L1 + MIA_L2 - 0.0002, Math.max(0.1, Math.hypot(tgtY, tgtZ)));
        const cosB = THREE.MathUtils.clamp(
          (dLen * dLen - MIA_L1 * MIA_L1 - MIA_L2 * MIA_L2) / (2 * MIA_L1 * MIA_L2), -1, 1);
        const kneeBend = Math.acos(cosB);
        const reachA = Math.atan2(-tgtZ, -tgtY);
        const kneeOff = Math.atan2(MIA_L2 * Math.sin(kneeBend), MIA_L1 + MIA_L2 * Math.cos(kneeBend));
        const th1 = reachA - kneeOff;
        const th2 = th1 + kneeBend;
        sdHipLegX = th1;
        sdKneeX = kneeBend;
        sdAnkleX = -th2;
      }
      _sdNpcLegL.hip.rotation.x = THREE.MathUtils.lerp(_sdNpcLegL.hip.rotation.x, sdHipLegX, syncP);
      _sdNpcLegR.hip.rotation.x = THREE.MathUtils.lerp(_sdNpcLegR.hip.rotation.x, sdHipLegX, syncP);
      _sdNpcLegL.hip.rotation.z = THREE.MathUtils.lerp(_sdNpcLegL.hip.rotation.z, -sdHipLegZ, syncP);
      _sdNpcLegR.hip.rotation.z = THREE.MathUtils.lerp(_sdNpcLegR.hip.rotation.z, sdHipLegZ, syncP);

      _sdNpcLegL.knee.rotation.x = THREE.MathUtils.lerp(_sdNpcLegL.knee.rotation.x, sdKneeX, syncP);
      _sdNpcLegR.knee.rotation.x = THREE.MathUtils.lerp(_sdNpcLegR.knee.rotation.x, sdKneeX, syncP);

      _sdNpcLegL.ankle.rotation.x = THREE.MathUtils.lerp(_sdNpcLegL.ankle.rotation.x, sdAnkleX, syncP);
      _sdNpcLegR.ankle.rotation.x = THREE.MathUtils.lerp(_sdNpcLegR.ankle.rotation.x, sdAnkleX, syncP);

      // Torso slightly forward to keep hands on player's hips
      _sdNpcSpine.rotation.x = THREE.MathUtils.lerp(_sdNpcSpine.rotation.x, 0.45 + syncBreath + sj * 0.05, syncP);
      _sdNpcSpine.rotation.y = THREE.MathUtils.lerp(_sdNpcSpine.rotation.y, 0, syncP);
      _sdNpcSpine.rotation.z = THREE.MathUtils.lerp(_sdNpcSpine.rotation.z, syncSway + sj * 0.03, syncP);

      // Head looks up toward player
      _sdNpcHeadGroup.position.x = 0;
      // Mia and Luna lift their heads a little in this dance.
      const sdIsLuna = (typeof activeNpc !== 'undefined' && activeNpc === 2);
      const sdHeadRX = sdIsMia ? -0.80 : (sdIsLuna ? -0.80 : -0.62);
      _sdNpcHeadGroup.rotation.x = THREE.MathUtils.lerp(_sdNpcHeadGroup.rotation.x, sdHeadRX + syncBreath * 2.0, syncP);
      // Mia keeps her head straight ahead, so the part goes straight in and out of her mouth.
      _sdNpcHeadGroup.rotation.y = THREE.MathUtils.lerp(_sdNpcHeadGroup.rotation.y, sdIsMia ? 0 : 0.05 * Math.sin(syncDanceTime * 1.2), syncP);
      _sdNpcHeadGroup.rotation.z = THREE.MathUtils.lerp(_sdNpcHeadGroup.rotation.z, sdIsMia ? 0 : (0.06 + sj * 0.04), syncP);

      // Apply the auto beat bob to her spine and head.
      // Mia also bobs in manual movement, from his slider movement.
      if (syncAutoOn || sdIsMia) {
        const sdBob = sdIsMia ? miaSpineBob : spineBob;
        _sdNpcSpine.rotation.x += sdBob * syncP;
        _sdNpcHeadGroup.rotation.x -= sdBob * 0.92 * syncP;
      }

      // ---- Two-way physics: her head and his hips push each other ----
      player.updateMatrixWorld(true);
      _sdNpc.updateMatrixWorld(true);

      const pFwdX2 = Math.sin(player.rotation.y);
      const pFwdZ2 = Math.cos(player.rotation.y);

      // Her head center (includes her head bob) and his hip center (includes the slider)
      _sdNpcHeadGroup.getWorldPosition(_syncFront);
      hips.getWorldPosition(_syncTarget);

      // Distance along his forward axis between his hip center and her head center
      const hipToHead = (_syncFront.x - _syncTarget.x) * pFwdX2 + (_syncFront.z - _syncTarget.z) * pFwdZ2;

      const SYNC_HIP_HALF = 0.10;   // his hips half thickness
      const SYNC_HEAD_RAD = 0.13;   // her head radius
      const pen = Math.max(0, SYNC_HIP_HALF + SYNC_HEAD_RAD - hipToHead);
      const syncInRange = (pen > 0);
      syncWasInRange = syncInRange;

      const syncTargetRebound = syncInRange ? Math.min(0.45, pen * 3.8) : 0;

      const SYNC_REBOUND_K = 90;
      const SYNC_REBOUND_C = 9;
      syncRebound.v += (-SYNC_REBOUND_K * (syncRebound.x - syncTargetRebound) - SYNC_REBOUND_C * syncRebound.v) * dt;
      syncRebound.x += syncRebound.v * dt;
      if (syncRebound.x > 0.48) { syncRebound.x = 0.48; if (syncRebound.v > 0) syncRebound.v = 0; }
      if (syncRebound.x < -0.25) { syncRebound.x = -0.25; if (syncRebound.v < 0) syncRebound.v = 0; }

      // Her head pushes his hips back (opposite force on his hips spring)
      // Her head pushes his hips back in all modes (normal, fast and deep)
      // With Mia's Auto Beat on, her head bobs and his hips stay still.
      if (syncInRange && !(sdIsMia && syncAutoOn)) {
        syncBodyVel -= pen * 220 * dt;
      }

      const syncReboundAmt = syncRebound.x * syncP;
      // Sync Dance system: on a push she leans back at the waist and tips her
      // head down to keep her mouth on the part. Her knees and feet stay
      // planted on the ground. So the part stays in her mouth.
      // Mia is shorter, so her waist leans back more to move her mouth the same.
      _sdNpcSpine.rotation.x -= syncReboundAmt * (sdIsMia ? 0.91 : 0.67);
      // Mia does not tilt sideways when pushed, so the part stays in her mouth.
      const sdSideTilt = sdIsMia ? 0 : 1;
      _sdNpcSpine.rotation.z += syncReboundAmt * 0.12 * sdSideTilt;
      _sdNpcHeadGroup.rotation.x += syncReboundAmt * 1.33;
      _sdNpcHeadGroup.rotation.y += syncReboundAmt * 0.25 * sdSideTilt;
      _sdNpcHeadGroup.rotation.z += syncReboundAmt * 0.20 * sdSideTilt;

      // Mia: a small head tilt holds her mouth at the same height while her
      // head bobs and her body reacts. Then the part stays level and in her
      // mouth. With Auto Beat on, his hips do not move.
      if (sdIsMia) {
        _sdNpc.updateMatrixWorld(true);
        _sdNpcHeadGroup.getWorldPosition(_syncFront);
        _sdNpcHeadGroup.getWorldQuaternion(_syncMouthQ);
        _syncMouthAim.copy(HIP_MIA_MOUTH).applyQuaternion(_syncMouthQ);
        _syncMouthTmp.copy(_syncFront).add(_syncMouthAim);
        if (!syncAutoOn) {
          // Manual: the held height follows her natural mouth height.
          syncMiaMouthY += (_syncMouthTmp.y - syncMiaMouthY) * (1 - Math.exp(-Math.min(dt, 0.033) * 4));
        }
        const miaMouthErr = syncMiaMouthY - _syncMouthTmp.y;
        // How much her mouth height changes per small head tilt (about her x axis).
        _syncMouthAim.set(1, 0, 0).applyQuaternion(_syncMouthQ);
        const rX = _syncMouthTmp.x - _syncFront.x;
        const rZ = _syncMouthTmp.z - _syncFront.z;
        const dYdTilt = _syncMouthAim.z * rX - _syncMouthAim.x * rZ;
        if (Math.abs(dYdTilt) > 1e-4) {
          _sdNpcHeadGroup.rotation.x += THREE.MathUtils.clamp(miaMouthErr / dYdTilt, -0.6, 0.6);
        }
      }

      // Hands on player's hips (NPC)
      player.updateMatrixWorld(true);
      _sdNpc.updateMatrixWorld(true);

      // Mia is much shorter: his hips are at her head height, so her arms
      // would cross her own hair. She holds his legs lower, under her bob.
      if (sdIsMia) {
        // Her hands hold his thighs: the points are on the thighs, so they
        // follow the thighs when his knees bend. Her left hand is on his right.
        legR.hip.localToWorld(_syncHandGoalP.set(0, -0.30, 0.07));
        legL.hip.localToWorld(_syncHandGoalN.set(0, -0.30, 0.07));
      } else {
        hips.localToWorld(_syncHandGoalP.set( 0.16, -0.03, 0.02));
        hips.localToWorld(_syncHandGoalN.set(-0.16, -0.03, 0.02));
      }

      if (sdIsMia) {
        // Her hands follow his thighs with a spring, so they stick to them.
        const handStepDt = Math.min(dt, 0.033);
        const handSub = 3;
        const hhDt = handStepDt / handSub;
        const handK = 200;
        const handC = 18;
        const handLeash = 0.06;
        for (const handPair of [[syncMiaHandL, _syncHandGoalP], [syncMiaHandR, _syncHandGoalN]]) {
          const hand = handPair[0];
          const goal = handPair[1];
          if (!hand.init) {
            hand.pos.copy(goal);
            hand.vel.set(0, 0, 0);
            hand.init = true;
          }
          for (let hi2 = 0; hi2 < handSub; hi2++) {
            _syncHandForce.subVectors(goal, hand.pos).multiplyScalar(handK);
            hand.vel.addScaledVector(_syncHandForce, hhDt);
            hand.vel.multiplyScalar(Math.max(0, 1 - handC * hhDt));
            hand.pos.addScaledVector(hand.vel, hhDt);
            _syncHandOff.subVectors(hand.pos, goal);
            if (_syncHandOff.lengthSq() > handLeash * handLeash) {
              _syncHandOff.setLength(handLeash);
              hand.pos.copy(goal).add(_syncHandOff);
            }
          }
          if (hand.vel.lengthSq() > 25) hand.vel.setLength(5);
        }
        _hhTargetP.copy(syncMiaHandL.pos);
        _hhTargetN.copy(syncMiaHandR.pos);
      } else {
        syncMiaHandL.init = false;
        syncMiaHandR.init = false;
        _hhTargetP.copy(_syncHandGoalP);
        _hhTargetN.copy(_syncHandGoalN);
      }

      _sdNpc.getWorldQuaternion(_hhNpcQ);
      _hhPoleP.set(-1, -0.55, -0.35).applyQuaternion(_hhNpcQ).normalize();
      _hhPoleN.set( 1, -0.55, -0.35).applyQuaternion(_hhNpcQ).normalize();

      solveArmIK(_sdNpcArmL.shoulder, _sdNpcArmL.elbow, _hhTargetP, syncP, _hhPoleP, NPC_HAND_L1, NPC_HAND_L2);
      solveArmIK(_sdNpcArmR.shoulder, _sdNpcArmR.elbow, _hhTargetN, syncP, _hhPoleN, NPC_HAND_L1, NPC_HAND_L2);

      _sdNpcArmL.wrist.rotation.x = THREE.MathUtils.lerp(_sdNpcArmL.wrist.rotation.x, 0.10, syncP);
      _sdNpcArmR.wrist.rotation.x = THREE.MathUtils.lerp(_sdNpcArmR.wrist.rotation.x, 0.10, syncP);

      // ---- Player hands on NPC head (stays locked while she bobs/rebounds) ----
      _sdNpc.updateMatrixWorld(true);
      player.getWorldQuaternion(_hhCharQ);

      // NPC faces the player (180°), so her +x is the player's left.
      _sdNpcHeadGroup.localToWorld(_hhTargetP.set( 0.095, 0.170, 0.015));
      _sdNpcHeadGroup.localToWorld(_hhTargetN.set(-0.095, 0.170, 0.015));

      _hhPoleP.set(-1, -0.65, -0.15).applyQuaternion(_hhCharQ).normalize();
      _hhPoleN.set( 1, -0.65, -0.15).applyQuaternion(_hhCharQ).normalize();

      solveArmIK(armL.shoulder, armL.elbow, _hhTargetP, syncP, _hhPoleP, PLAYER_HAND_L1, PLAYER_HAND_L2);
      solveArmIK(armR.shoulder, armR.elbow, _hhTargetN, syncP, _hhPoleN, PLAYER_HAND_L1, PLAYER_HAND_L2);

      armL.wrist.rotation.x = THREE.MathUtils.lerp(armL.wrist.rotation.x, 0.30, syncP);
      armR.wrist.rotation.x = THREE.MathUtils.lerp(armR.wrist.rotation.x, 0.30, syncP);
      armL.wrist.rotation.z = THREE.MathUtils.lerp(armL.wrist.rotation.z,  0.16, syncP);
      armR.wrist.rotation.z = THREE.MathUtils.lerp(armR.wrist.rotation.z, -0.16, syncP);

      _sdNpcBlushMat.opacity = Math.max(_sdNpcBlushMat.opacity, THREE.MathUtils.lerp(0.30, 0.45, syncP));

      // Chloe, Luna or Mia opens her mouth during the dance.
      if (typeof activeNpc !== 'undefined') {
        const sdMouthOpen = syncP * (0.88 + 0.12 * Math.sin(syncDanceTime * 6.0 + 0.5));
        let sdClosed = null;
        let sdOpen = null;
        if (activeNpc === 1) {
          // Chloe uses the O shape mouth (picture 5) during the Sync Dance.
          if (typeof chloeMouthMeshes !== 'undefined' && chloeMouthMeshes.length > 0) sdClosed = chloeMouthMeshes[0];
          if (typeof chloeMouthMeshes !== 'undefined' && chloeMouthMeshes.length > 4) sdOpen = chloeMouthMeshes[4];
        } else if (activeNpc === 2) {
          // Luna uses the O shape mouth (picture 5) during the Sync Dance.
          if (typeof lunaMouthMeshes !== 'undefined' && lunaMouthMeshes.length > 0) sdClosed = lunaMouthMeshes[0];
          if (typeof lunaMouthMeshes !== 'undefined' && lunaMouthMeshes.length > 4) sdOpen = lunaMouthMeshes[4];
        } else if (activeNpc === 3) {
          // Mia uses the O shape mouth (picture 5) during the Sync Dance.
          if (typeof miaMouthMeshes !== 'undefined' && miaMouthMeshes.length > 0) sdClosed = miaMouthMeshes[0];
          if (typeof miaMouthMeshes !== 'undefined' && miaMouthMeshes.length > 4) sdOpen = miaMouthMeshes[4];
        }
        if (sdClosed && sdOpen) {
          sdClosed.visible = false;
          sdOpen.visible = true;
          sdOpen.scale.set(1.05, 0.85 + 0.55 * sdMouthOpen, 1);
        }
      }
    }

    npcBlinkTimer -= dt;
    if (npcBlinkTimer <= 0) {
      npcBlinkTimer = 2.2 + Math.random() * 2.8;
      npcBlinkT = 0.14;
    }
    let npcBlink = 0;
    if (npcBlinkT > 0) {
      npcBlinkT -= dt;
      const k = Math.max(0, npcBlinkT) / 0.14;
      npcBlink = Math.sin(k * Math.PI);
    }
    const npcEyeSY = Math.max(0.10, 1 - npcBlink * 0.90);
    // Only Chloe's own poses close Chloe's eyes. A mini-game with Luna or Mia does not.
    const npc1Minigame = (typeof activeNpc !== 'undefined' && activeNpc === 1)
      ? Math.max((typeof syncDanceBlend !== 'undefined' ? syncDanceBlend : 0), (typeof doggyBlend !== 'undefined' ? doggyBlend : 0))
      : 0;
    const npcHugBlock = Math.max(hugBlend, backHugBlend, npc1Minigame);
    const npcFinalEyeSY = Math.max(0.10, npcEyeSY * (1 - npcHugBlock) + 0.11 * npcHugBlock);
    updateEyeGaze([npcEyeL, npcEyeR], _gazeNpc1,
      THREE.MathUtils.clamp((targetHeadYaw - npcHeadYaw) * 3.0, -1, 1),
      -THREE.MathUtils.clamp((targetHeadPitch - npcHeadPitch) * 3.0, -1, 1),
      nLookW, dt);
    for (const eye of [npcEyeL, npcEyeR]) {
      setFlatEyeClosed(eye, npcFinalEyeSY < 0.55);
    }
    const chloeClosed = npcFinalEyeSY < 0.55;
    if (typeof chloeFaceDecal !== 'undefined') chloeFaceDecal.visible = !chloeClosed;
    if (typeof chloeFaceDecalClosed !== 'undefined') chloeFaceDecalClosed.visible = chloeClosed;
  }

  // ===================== HAND HOLD PHYSICS + IK =====================
  const hhTarget = (typeof handHoldActive !== 'undefined' && handHoldActive && !npcInRagdoll && !anyHug) ? 1 : 0;
  if (typeof handHoldBlend !== 'undefined') {
    handHoldBlend += (hhTarget - handHoldBlend) * (1 - Math.exp(-dt * 6));
    if (handHoldBlend < 0.001) handHoldBlend = 0;

    const activeNow = (hhTarget > 0.5);

    if (activeNow && !wasHandHolding) {
      player.updateMatrixWorld(true);
      npc.updateMatrixWorld(true);
      armR.wrist.getWorldPosition(_hhTmpA);
      npcArmL.wrist.getWorldPosition(_hhTmpB);
      handGripPos.copy(_hhTmpA).add(_hhTmpB).multiplyScalar(0.5);
      handGripVel.set(0, 0, 0);
      handGripInit = true;
    }
    wasHandHolding = activeNow;

    if ((activeNow || handHoldBlend > 0.001) && !npcInRagdoll && !anyHug) {
      player.updateMatrixWorld(true);
      npc.updateMatrixWorld(true);

      armR.shoulder.getWorldPosition(_hhPSh);
      npcArmL.shoulder.getWorldPosition(_hhNSh);

      if (!handGripInit) {
        handGripPos.copy(_hhPSh).add(_hhNSh).multiplyScalar(0.5);
        handGripPos.y -= 0.44;
        handGripVel.set(0, 0, 0);
        handGripInit = true;
      }

      player.getWorldQuaternion(_hhCharQ);
      npc.getWorldQuaternion(_hhNpcQ);

      _hhAnchor.copy(_hhPSh).multiplyScalar(0.60).addScaledVector(_hhNSh, 0.40);
      _hhAnchor.y -= 0.44;
      _hhFwd.set(0, 0, 1).applyQuaternion(_hhCharQ);
      _hhAnchor.addScaledVector(_hhFwd, 0.012);

      const stepDt = Math.min(dt, 0.033);
      const sub = 3;
      const h = stepDt / sub;
      const kSpring = 180;
      const cDamp = 14;
      for (let i = 0; i < sub; i++) {
        _hhForce.subVectors(_hhAnchor, handGripPos).multiplyScalar(kSpring);
        handGripVel.addScaledVector(_hhForce, h);
        handGripVel.multiplyScalar(Math.max(0, 1 - cDamp * h));
        handGripPos.addScaledVector(handGripVel, h);

        _hhTmpA.subVectors(handGripPos, _hhAnchor);
        const maxLeash = 0.10;
        if (_hhTmpA.lengthSq() > maxLeash * maxLeash) {
          _hhTmpA.setLength(maxLeash);
          handGripPos.copy(_hhAnchor).add(_hhTmpA);
        }
      }
      if (handGripVel.lengthSq() > 64) handGripVel.setLength(8);

      _hhSep.subVectors(_hhNSh, _hhPSh);
      _hhSep.y = 0;
      if (_hhSep.lengthSq() < 1e-6) {
        _hhSep.set(1, 0, 0).applyQuaternion(_hhCharQ);
      } else {
        _hhSep.normalize();
      }

      _hhTargetP.copy(handGripPos).addScaledVector(_hhSep, 0.025);
      _hhTargetN.copy(handGripPos).addScaledVector(_hhSep, -0.025);

      _hhPoleP.set(1, 0, 0).applyQuaternion(_hhCharQ);
      _hhBack.set(0, 0, -1).applyQuaternion(_hhCharQ);
      _hhPoleP.multiplyScalar(0.20).add(_hhBack).normalize();

      _hhPoleN.set(-1, 0, 0).applyQuaternion(_hhNpcQ);
      _hhBack.set(0, 0, -1).applyQuaternion(_hhNpcQ);
      _hhPoleN.multiplyScalar(0.20).add(_hhBack).normalize();

      solveArmIK(armR.shoulder, armR.elbow, _hhTargetP, handHoldBlend, _hhPoleP, PLAYER_HAND_L1, PLAYER_HAND_L2);
      solveArmIK(npcArmL.shoulder, npcArmL.elbow, _hhTargetN, handHoldBlend, _hhPoleN, NPC_HAND_L1, NPC_HAND_L2);

      armR.wrist.rotation.x = THREE.MathUtils.lerp(armR.wrist.rotation.x, 0.06, handHoldBlend);
      armR.wrist.rotation.z = THREE.MathUtils.lerp(armR.wrist.rotation.z, -0.15, handHoldBlend);
      npcArmL.wrist.rotation.x = THREE.MathUtils.lerp(npcArmL.wrist.rotation.x, 0.06, handHoldBlend);
      npcArmL.wrist.rotation.z = THREE.MathUtils.lerp(npcArmL.wrist.rotation.z, 0.15, handHoldBlend);

      blushMat.opacity = Math.max(blushMat.opacity, THREE.MathUtils.lerp(0.26, 0.42, handHoldBlend));
      npcBlushMat.opacity = Math.max(npcBlushMat.opacity, THREE.MathUtils.lerp(0.30, 0.45, handHoldBlend));
    } else {
      handGripInit = false;
    }
  }

  // System NPCs (15-npc-system.js) move, animate and collide each frame.
  if (window.NPCSystem && window.NPCSystem.update) window.NPCSystem.update(dt);

  // ===================== NPC INTERACT BUTTONS (Chloe, Luna, Mia, ...) =====================
  const interactBtn2 = document.getElementById('interactBtn2');
  const interactBtn3 = document.getElementById('interactBtn3');
  {
    const anyHugAll = (typeof hugActive !== 'undefined' && hugActive) || (typeof backHugActive !== 'undefined' && backHugActive) || (typeof syncDanceActive !== 'undefined' && syncDanceActive) || (typeof doggyActive !== 'undefined' && doggyActive);
    const handHoldingAll = (typeof handHoldActive !== 'undefined' && handHoldActive);
    const panelOpenNow = (typeof npcPanelOpen !== 'undefined' && npcPanelOpen);
    const ragdollOf = (id) => !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive(id));

    const showNpcBtn = (btn, npcObj, id, d) => {
      if (!btn) return;
      if (!npcObj) { btn.classList.remove('show'); return; }
      if (activeNpc === id && panelOpenNow && d > 3.3 && !anyHugAll && !handHoldingAll) {
        npcPanelOpen = false;
        if (npcPanel) npcPanel.classList.remove('open');
      }
      if (!anyHugAll && !handHoldingAll && !ragdollOf(id) && !panelOpenNow && d < 2.35) {
        btn.classList.add('show');
      } else {
        btn.classList.remove('show');
      }
    };

    const has2 = (typeof npc2 !== 'undefined');
    const has3 = (typeof npc3 !== 'undefined');
    const d2 = has2 ? Math.hypot(player.position.x - npc2.position.x, player.position.z - npc2.position.z) : 99;
    const d3 = has3 ? Math.hypot(player.position.x - npc3.position.x, player.position.z - npc3.position.z) : 99;
    showNpcBtn(interactBtn2, has2 ? npc2 : null, 2, d2);
    showNpcBtn(interactBtn3, has3 ? npc3 : null, 3, d3);

    // Stack the buttons when more than one NPC is near.
    const sysBtns = (window.NPCSystem && window.NPCSystem.buttons) ? window.NPCSystem.buttons() : [];
    const allBtns = [interactBtn, interactBtn2, interactBtn3].concat(sysBtns);
    const shown = [];
    for (const b of allBtns) {
      if (b && b.classList.contains('show')) shown.push(b);
    }
    for (const b of allBtns) {
      if (!b) continue;
      b.classList.remove('split-left', 'split-right');
      const at = shown.indexOf(b);
      if (shown.length > 1 && at >= 0) {
        b.classList.add('stacked');
        b.style.bottom = (110 + at * 62) + 'px';
      } else {
        b.classList.remove('stacked');
        b.style.bottom = '';
      }
    }
  }


  // ===================== SOFT SKIRT + JACKET UPDATE =====================
  // Soft-body cloth runs every frame so the motion stays smooth.
  if (physicsOn) {
    if (window.updateNpcSkirt) window.updateNpcSkirt(dt);
    if (window.updateNpc2Skirt) window.updateNpc2Skirt(dt);
    if (window.updateNpc3Hair) window.updateNpc3Hair(dt);
    if (window.updateNpc3Skirt) window.updateNpc3Skirt(dt);
    if (window.updatePlayerJacket) window.updatePlayerJacket(dt);
    if (window.updatePlayerHipPart) window.updatePlayerHipPart(dt);
  }

  // ===================== NECK FOLLOW =====================
  // The neck takes part of the head turn, so it bends along with the head.
  const NECK_YAW_SHARE = 0.20;
  const NECK_PITCH_SHARE = 0.18;
  const NECK_ROLL_SHARE = 0.10;
  if (typeof neckGroup !== 'undefined' && typeof headGroup !== 'undefined') {
    // Leave out the punch hit reaction: the head snaps back, but the neck
    // keeps its normal look bend and does not move with the punch.
    // Clamp the neck to a small angle, so a big head turn (look at Leo in a
    // fight, or at a close face) never bends the neck far from its rest place.
    const nkY = (headGroup.rotation.y - playerNeckOff.y) * NECK_YAW_SHARE;
    const nkX = (headGroup.rotation.x - playerNeckOff.x) * NECK_PITCH_SHARE;
    const nkZ = (headGroup.rotation.z - playerNeckOff.z) * NECK_ROLL_SHARE;
    neckGroup.rotation.y = THREE.MathUtils.clamp(nkY, -0.06, 0.06);
    neckGroup.rotation.x = THREE.MathUtils.clamp(nkX, -0.05, 0.05);
    neckGroup.rotation.z = THREE.MathUtils.clamp(nkZ, -0.04, 0.04);
  }
  if (typeof npcNeckGroup !== 'undefined' && typeof npcHeadGroup !== 'undefined') {
    npcNeckGroup.rotation.y = npcHeadGroup.rotation.y * NECK_YAW_SHARE;
    npcNeckGroup.rotation.x = npcHeadGroup.rotation.x * NECK_PITCH_SHARE;
    npcNeckGroup.rotation.z = npcHeadGroup.rotation.z * NECK_ROLL_SHARE;
  }
  if (typeof npc2NeckGroup !== 'undefined' && typeof npc2HeadGroup !== 'undefined') {
    npc2NeckGroup.rotation.y = npc2HeadGroup.rotation.y * NECK_YAW_SHARE;
    npc2NeckGroup.rotation.x = npc2HeadGroup.rotation.x * NECK_PITCH_SHARE;
    npc2NeckGroup.rotation.z = npc2HeadGroup.rotation.z * NECK_ROLL_SHARE;
  }
  if (typeof npc3NeckGroup !== 'undefined' && typeof npc3HeadGroup !== 'undefined') {
    npc3NeckGroup.rotation.y = npc3HeadGroup.rotation.y * NECK_YAW_SHARE;
    npc3NeckGroup.rotation.x = npc3HeadGroup.rotation.x * NECK_PITCH_SHARE;
    npc3NeckGroup.rotation.z = npc3HeadGroup.rotation.z * NECK_ROLL_SHARE;
  }

  // ===================== TORSO BEND =====================
  updateTorsoBends();

  // ===================== CAMERA FOLLOW =====================
  camLookTarget.set(
    player.position.x + velX * 0.06,
    camFocusY,
    player.position.z + velZ * 0.06
  );
  camLook.lerp(camLookTarget, 1 - Math.exp(-dt * 7));
  placeCamera();

  // Player hair reaction (punch hits): runs after all head motion is set.
  if (physicsOn) updatePlayerHairReaction(dt);

  renderer.render(scene, camera);
}
// ===================== ONE-PIECE TORSO BEND =====================
// Each torso is one mesh. Above the waist it bends smoothly to follow the chest turn.
const TORSO_BENDS = [
  { mesh: torso, chest, pivotY: PLAYER_CHEST_Y, fromY: 0.10, toY: 0.28 },
  { mesh: npcTorso, chest: npcChest, pivotY: NPC_CHEST_Y, fromY: 0.09, toY: 0.275 },
  { mesh: npc2Torso, chest: npc2Chest, pivotY: NPC2_CHEST_Y, fromY: 0.09, toY: 0.275 },
  { mesh: npc3Torso, chest: npc3Chest, pivotY: NPC3_CHEST_Y, fromY: 0.09, toY: 0.275 }
];
for (const tb of TORSO_BENDS) {
  tb.pos = tb.mesh.geometry.attributes.position;
  tb.base = Float32Array.from(tb.pos.array);
  tb.mesh.frustumCulled = false;
}
function updateTorsoBends() {
  for (const tb of TORSO_BENDS) {
    const yaw = tb.chest.rotation.y;
    const pitch = tb.chest.rotation.x;
    const arr = tb.pos.array;
    const base = tb.base;
    for (let i = 0; i < base.length; i += 3) {
      const x0 = base[i];
      const y0 = base[i + 1];
      const z0 = base[i + 2];
      let t = (y0 - tb.fromY) / (tb.toY - tb.fromY);
      if (t <= 0) { arr[i] = x0; arr[i + 1] = y0; arr[i + 2] = z0; continue; }
      if (t > 1) t = 1;
      t = t * t * (3 - 2 * t);
      const a = yaw * t;
      const p = pitch * t;
      let x = x0;
      let y = y0;
      let z = z0;
      if (a !== 0) {
        const cy = Math.cos(a), sy = Math.sin(a);
        const nx = x0 * cy + z0 * sy;
        const nz = -x0 * sy + z0 * cy;
        x = nx;
        z = nz;
      }
      if (p !== 0) {
        const cp = Math.cos(p), sp = Math.sin(p);
        const yy = y - tb.pivotY;
        y = yy * cp - z * sp + tb.pivotY;
        z = yy * sp + z * cp;
      }
      arr[i] = x; arr[i + 1] = y; arr[i + 2] = z;
    }
    tb.pos.needsUpdate = true;
    tb.mesh.geometry.computeVertexNormals();
  }
}

animate();
