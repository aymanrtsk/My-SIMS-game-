function stopUIEvent(e) {
  e.stopPropagation();
}

function closeWoho() {
  if (wohoMenu) wohoMenu.classList.remove('open');
}

function cancelHandHold() {
  if (!handHoldActive) return;
  handHoldActive = false;
  if (holdHandsBtn) holdHandsBtn.textContent = 'Hold Hands';
  if (releaseHandBtn) releaseHandBtn.classList.remove('show');
}

function cancelAnyMiniGame() {
  hugActive = false;
  hugBlend = 0;
  backHugActive = false;
  backHugBlend = 0;
  backHugTime = 0;
  syncDanceActive = false;
  syncDanceBlend = 0;
  syncDanceTime = 0;
  syncDanceClosing = false;
  if (typeof doggyActive !== 'undefined') {
    doggyActive = false;
    doggyBlend = 0;
    doggyTime = 0;
    doggyClosing = false;
  }
  clearTimeout(window._bhTimer);
  clearTimeout(window._syncTimer);
}

function startHug() {
  if (hugActive || backHugActive || syncDanceActive || doggyActive) return;
  cancelHandHold();
  cancelAnyMiniGame();
  closeWoho();
  npcPanelOpen = false;
  if (npcPanel) npcPanel.classList.remove('open');
  if (interactBtn) interactBtn.classList.remove('show');

  let dx = npc.position.x - player.position.x;
  let dz = npc.position.z - player.position.z;
  let dist = Math.hypot(dx, dz);
  if (dist < 0.05) { dx = 0; dz = 1; dist = 1; }
  const dirX = dx / dist;
  const dirZ = dz / dist;

  const midX = (player.position.x + npc.position.x) * 0.5;
  const midZ = (player.position.z + npc.position.z) * 0.5;

  const pairLimit = LIMIT - 0.15;
  hugTargetPX = THREE.MathUtils.clamp(midX - dirX * 0.150, -pairLimit, pairLimit);
  hugTargetPZ = THREE.MathUtils.clamp(midZ - dirZ * 0.150, -pairLimit, pairLimit);
  hugTargetNX = THREE.MathUtils.clamp(midX + dirX * 0.160, -pairLimit, pairLimit);
  hugTargetNZ = THREE.MathUtils.clamp(midZ + dirZ * 0.160, -pairLimit, pairLimit);

  hugTargetPYaw = Math.atan2(dirX, dirZ);
  hugTargetNYaw = Math.atan2(-dirX, -dirZ);

  hugStartPX = player.position.x;
  hugStartPZ = player.position.z;
  hugStartPYaw = player.rotation.y;
  hugStartNX = npc.position.x;
  hugStartNZ = npc.position.z;
  hugStartNYaw = npc.rotation.y;

  velX = 0; velZ = 0;
  npcVelX = 0; npcVelZ = 0;
  stick.x = 0; stick.y = 0;

  hugActive = true;
  hugTime = 0;
  hugBlend = 0;
  heartTimer = 0.75;

  if (npcDialogue) npcDialogue.textContent = "Aww, come here! *hug*";
  npcTalkAnim = 1.0;
}

function startBackHug() {
  if (backHugActive || hugActive || syncDanceActive || doggyActive) return;
  cancelHandHold();
  cancelAnyMiniGame();
  closeWoho();
  npcPanelOpen = false;
  if (npcPanel) npcPanel.classList.remove('open');
  if (interactBtn) interactBtn.classList.remove('show');
  if (interactBtn2) interactBtn2.classList.remove('show');

  const _bhNpc = activeNpcPick();
  let dx = _bhNpc.position.x - player.position.x;
  let dz = _bhNpc.position.z - player.position.z;
  let dist = Math.hypot(dx, dz);
  if (dist < 0.05) {
    dx = Math.sin(_bhNpc.rotation.y);
    dz = Math.cos(_bhNpc.rotation.y);
    dist = 1;
  }
  const dirX = dx / dist;
  const dirZ = dz / dist;
  const pairLimit = LIMIT - 0.15;

  bhTargetNX = THREE.MathUtils.clamp(_bhNpc.position.x, -pairLimit, pairLimit);
  bhTargetNZ = THREE.MathUtils.clamp(_bhNpc.position.z, -pairLimit, pairLimit);
  bhTargetNYaw = Math.atan2(dirX, dirZ);

  bhTargetPX = THREE.MathUtils.clamp(bhTargetNX - dirX * 0.205, -pairLimit, pairLimit);
  bhTargetPZ = THREE.MathUtils.clamp(bhTargetNZ - dirZ * 0.205, -pairLimit, pairLimit);
  bhTargetPYaw = bhTargetNYaw;

  bhStartPX = player.position.x;
  bhStartPZ = player.position.z;
  bhStartPYaw = player.rotation.y;
  bhStartNX = _bhNpc.position.x;
  bhStartNZ = _bhNpc.position.z;
  bhStartNYaw = _bhNpc.rotation.y;

  velX = 0; velZ = 0;
  activeNpcVelZero();
  stick.x = 0; stick.y = 0;

  backHugActive = true;
  backHugTime = 0;
  backHugBlend = 0;

  if (npcDialogue) npcDialogue.textContent = "Oh! A hug from behind? Hehe~";
  activeNpcTalk();

  clearTimeout(window._bhTimer);
  window._bhTimer = setTimeout(() => {
    backHugActive = false;
    backHugTime = 0;
    backHugBlend = 0;
  }, 4850);
}

// How far Mia stands back in the Sync Dance. 13-animate.js uses the same value.
const SYNC_MIA_BACK = 0.17;

function startSyncDance() {
  if (syncDanceActive || hugActive || backHugActive || doggyActive) return;
  cancelHandHold();
  cancelAnyMiniGame();
  closeWoho();
  npcPanelOpen = false;
  if (npcPanel) npcPanel.classList.remove('open');
  if (interactBtn) interactBtn.classList.remove('show');
  if (interactBtn2) interactBtn2.classList.remove('show');

  const _syncNpc = activeNpcPick();
  const pFwdX = Math.sin(player.rotation.y);
  const pFwdZ = Math.cos(player.rotation.y);
  const pairLimit = LIMIT - 0.15;
  // Mia stands farther back: otherwise her small body is pressed into the player.
  const syncIsMia = (typeof activeNpc !== 'undefined' && activeNpc === 3);
  const standDist = syncIsMia ? (0.34 + SYNC_MIA_BACK) : 0.34;

  syncTargetNX = THREE.MathUtils.clamp(player.position.x + pFwdX * standDist, -pairLimit, pairLimit);
  syncTargetNZ = THREE.MathUtils.clamp(player.position.z + pFwdZ * standDist, -pairLimit, pairLimit);
  syncTargetNYaw = Math.atan2(-pFwdX, -pFwdZ);

  syncStartNX = _syncNpc.position.x;
  syncStartNZ = _syncNpc.position.z;
  syncStartNYaw = _syncNpc.rotation.y;

  velX = 0; velZ = 0;
  activeNpcVelZero();
  stick.x = 0; stick.y = 0;

  syncDanceActive = true;
  syncDanceTime = 0;
  syncDanceBlend = 0;
  syncDanceClosing = false;

  if (npcDialogue) npcDialogue.textContent = "Here we go~";
  activeNpcTalk();
}

function endSyncDance() {
  if (!syncDanceActive) return;
  syncDanceClosing = true;
  clearTimeout(window._syncTimer);
}
window.endSyncDance = endSyncDance;

function startDoggy() {
  if (doggyActive || hugActive || backHugActive || syncDanceActive) return;
  cancelHandHold();
  cancelAnyMiniGame();
  closeWoho();
  npcPanelOpen = false;
  if (npcPanel) npcPanel.classList.remove('open');
  if (interactBtn) interactBtn.classList.remove('show');
  if (interactBtn2) interactBtn2.classList.remove('show');

  const _dgNpc = activeNpcPick();
  let dx = _dgNpc.position.x - player.position.x;
  let dz = _dgNpc.position.z - player.position.z;
  let dist = Math.hypot(dx, dz);
  if (dist < 0.05) {
    dx = Math.sin(_dgNpc.rotation.y);
    dz = Math.cos(_dgNpc.rotation.y);
    dist = 1;
  }
  const dirX = dx / dist;
  const dirZ = dz / dist;
  const pairLimit = LIMIT - 0.15;
  const gap = 0.16; // his pelvis sits closer behind her hips

  doggyTargetNYaw = Math.atan2(dirX, dirZ);

  // Mia travels to the player: the player stays, she comes to him.
  doggyTargetPX = THREE.MathUtils.clamp(player.position.x, -pairLimit, pairLimit);
  doggyTargetPZ = THREE.MathUtils.clamp(player.position.z, -pairLimit, pairLimit);
  doggyTargetNX = THREE.MathUtils.clamp(player.position.x + dirX * gap, -pairLimit, pairLimit);
  doggyTargetNZ = THREE.MathUtils.clamp(player.position.z + dirZ * gap, -pairLimit, pairLimit);
  doggyTargetPYaw = doggyTargetNYaw;

  doggyStartPX = player.position.x;
  doggyStartPZ = player.position.z;
  doggyStartPYaw = player.rotation.y;
  doggyStartNX = _dgNpc.position.x;
  doggyStartNZ = _dgNpc.position.z;
  doggyStartNYaw = _dgNpc.rotation.y;

  velX = 0; velZ = 0;
  activeNpcVelZero();
  stick.x = 0; stick.y = 0;

  doggyActive = true;
  doggyTime = 0;
  doggyBlend = 0;
  doggyClosing = false;

  if (npcDialogue) npcDialogue.textContent = "Okay... I'm ready~";
  activeNpcTalk();
}

function endDoggy() {
  if (!doggyActive) return;
  doggyClosing = true;
}
window.endDoggy = endDoggy;

window.startBackHug = startBackHug;
window.startSyncDance = startSyncDance;
window.startDoggy = startDoggy;

function toggleHandHold() {
  if (handHoldActive) {
    handHoldActive = false;
    if (holdHandsBtn) holdHandsBtn.textContent = 'Hold Hands';
    if (releaseHandBtn) releaseHandBtn.classList.remove('show');
    if (npcDialogue) npcDialogue.textContent = "Okay, letting go~";
    npcTalkAnim = 1.0;
    return;
  }
  if (hugActive || backHugActive || syncDanceActive || doggyActive) return;

  handHoldActive = true;
  if (typeof attackActive !== 'undefined') {
    attackActive = false;
    attackTime = 0;
  }
  closeWoho();
  npcPanelOpen = false;
  if (npcPanel) npcPanel.classList.remove('open');
  if (interactBtn) interactBtn.classList.remove('show');
  if (npcDialogue) npcDialogue.textContent = "Let's hold hands!";
  npcTalkAnim = 1.0;
  if (holdHandsBtn) holdHandsBtn.textContent = 'Let Go';
  if (releaseHandBtn) releaseHandBtn.classList.add('show');
}

if (interactBtn) {
  interactBtn.addEventListener('pointerdown', stopUIEvent);
  interactBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    activeNpc = 1;
    npcPanelOpen = true;
    if (npcPanel) npcPanel.classList.add('open');
    if (npcNameEl) npcNameEl.textContent = 'Chloe';
    if (followBtn) followBtn.textContent = npcFollowing ? 'Stay here' : 'Follow me';
    closeWoho();
    interactBtn.classList.remove('show');
  });
}

const interactBtn2 = document.getElementById('interactBtn2');
if (interactBtn2) {
  interactBtn2.addEventListener('pointerdown', stopUIEvent);
  interactBtn2.addEventListener('click', (e) => {
    e.stopPropagation();
    activeNpc = 2;
    npcPanelOpen = true;
    if (npcPanel) npcPanel.classList.add('open');
    if (npcNameEl) npcNameEl.textContent = 'Luna';
    if (followBtn) followBtn.textContent = npc2Following ? 'Stay here' : 'Follow me';
    const lunaLines = [
      "Hi! I'm Luna. Nice to meet you!",
      "I love your room, it's so cozy.",
      "Want to hang out?",
      "Your hair looks great today!"
    ];
    if (npcDialogue) {
      npcDialogue.textContent = lunaLines[Math.floor(Math.random() * lunaLines.length)];
    }
    if (typeof npc2TalkAnim !== 'undefined') npc2TalkAnim = 1.0;
    interactBtn2.classList.remove('show');
  });
}

const interactBtn3 = document.getElementById('interactBtn3');
if (interactBtn3) {
  interactBtn3.addEventListener('pointerdown', stopUIEvent);
  interactBtn3.addEventListener('click', (e) => {
    e.stopPropagation();
    activeNpc = 3;
    npcPanelOpen = true;
    if (npcPanel) npcPanel.classList.add('open');
    if (npcNameEl) npcNameEl.textContent = 'Mia';
    if (followBtn) followBtn.textContent = npc3Following ? 'Stay here' : 'Follow me';
    const miaLines = [
      "Um... hi. I'm Mia.",
      "Your room is really big.",
      "Do you want to play something?",
      "I like your shirt..."
    ];
    if (npcDialogue) {
      npcDialogue.textContent = miaLines[Math.floor(Math.random() * miaLines.length)];
    }
    if (typeof npc3TalkAnim !== 'undefined') npc3TalkAnim = 1.0;
    interactBtn3.classList.remove('show');
  });
}

// System NPCs (15-npc-system.js) make their own interact button in the NPC system.
// One button for each new NPC: interactBtn<id>.

if (releaseHandBtn) {
  releaseHandBtn.addEventListener('pointerdown', stopUIEvent);
  releaseHandBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleHandHold();
  });
}

if (closeNpcBtn) {
  closeNpcBtn.addEventListener('pointerdown', stopUIEvent);
  closeNpcBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    npcPanelOpen = false;
    if (npcPanel) npcPanel.classList.remove('open');
  });
}

if (closeWohoBtn) {
  closeWohoBtn.addEventListener('pointerdown', stopUIEvent);
  closeWohoBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeWoho();
  });
}

if (backSyncStartBtn) {
  backSyncStartBtn.addEventListener('pointerdown', stopUIEvent);
  backSyncStartBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeWoho();
    startBackHug();
  });
}

if (syncDanceStartBtn) {
  syncDanceStartBtn.addEventListener('pointerdown', stopUIEvent);
  syncDanceStartBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeWoho();
    startSyncDance();
  });
}

if (doggyStartBtn) {
  doggyStartBtn.addEventListener('pointerdown', stopUIEvent);
  doggyStartBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeWoho();
    startDoggy();
  });
}

if (talkBtn) {
  talkBtn.addEventListener('pointerdown', stopUIEvent);
  talkBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (typeof startPlayerTalk === 'function') startPlayerTalk();
    if (window.NPCSystem && window.NPCSystem.get && window.NPCSystem.get(activeNpc)) {
      const sysNpc = window.NPCSystem.get(activeNpc);
      const lines = sysNpc.cfg.lines || ['Hi!'];
      if (npcDialogue) npcDialogue.textContent = lines[Math.floor(Math.random() * lines.length)];
      sysNpc.talkAnim = 1.0;
    } else if (activeNpc === 3) {
      const miaLines = [
        "Um... hi. I'm Mia.",
        "Your room is really big.",
        "Do you want to play something?",
        "I like your shirt..."
      ];
      if (npcDialogue) npcDialogue.textContent = miaLines[Math.floor(Math.random() * miaLines.length)];
      if (typeof npc3TalkAnim !== 'undefined') npc3TalkAnim = 1.0;
    } else if (activeNpc === 2) {
      const lunaLines = [
        "Hi! I'm Luna. Nice to meet you!",
        "I love your room, it's so cozy.",
        "Want to hang out?",
        "Your hair looks great today!"
      ];
      if (npcDialogue) npcDialogue.textContent = lunaLines[Math.floor(Math.random() * lunaLines.length)];
      if (typeof npc2TalkAnim !== 'undefined') npc2TalkAnim = 1.0;
    } else {
      if (npcDialogue) npcDialogue.textContent = talkLines[talkIdx % talkLines.length];
      talkIdx++;
      npcTalkAnim = 1.0;
    }
  });
}

if (hugBtn) {
  hugBtn.addEventListener('pointerdown', stopUIEvent);
  hugBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (activeNpc !== 1) {
      const nm = activeNpc === 3 ? 'Mia' : (activeNpc === 2 ? 'Luna' : (activeNpc === 4 ? 'Leo' : 'Chloe'));
      if (npcDialogue) npcDialogue.textContent = nm + " smiles and waves. (Hug with " + nm + " coming soon.)";
      activeNpcTalk();
      return;
    }
    startHug();
  });
}

if (backHugBtn) {
  backHugBtn.addEventListener('pointerdown', stopUIEvent);
  backHugBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (window.NPCSystem && window.NPCSystem.get && window.NPCSystem.get(activeNpc) && activeNpc !== 1 && activeNpc !== 2 && activeNpc !== 3) {
      const sysNpc = window.NPCSystem.get(activeNpc);
      if (npcDialogue) npcDialogue.textContent = sysNpc.name + " smiles. (Sync with " + sysNpc.name + " coming soon.)";
      activeNpcTalk();
      return;
    }
    if (npcPanel) npcPanel.classList.remove('open');
    npcPanelOpen = false;
    if (wohoMenu) wohoMenu.classList.add('open');
  });
}

if (holdHandsBtn) {
  holdHandsBtn.addEventListener('pointerdown', stopUIEvent);
  holdHandsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (activeNpc !== 1) {
      const nm = activeNpc === 3 ? 'Mia' : (activeNpc === 2 ? 'Luna' : (activeNpc === 4 ? 'Leo' : 'Chloe'));
      if (npcDialogue) npcDialogue.textContent = nm + " reaches for your hand. (Hold hands with " + nm + " coming soon.)";
      activeNpcTalk();
      return;
    }
    toggleHandHold();
  });
}

if (followBtn) {
  followBtn.addEventListener('pointerdown', stopUIEvent);
  followBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (window.NPCSystem && window.NPCSystem.get && window.NPCSystem.get(activeNpc) && activeNpc !== 1 && activeNpc !== 2 && activeNpc !== 3) {
      const sysNpc = window.NPCSystem.get(activeNpc);
      sysNpc.following = !sysNpc.following;
      followBtn.textContent = sysNpc.following ? 'Stay here' : 'Follow me';
      if (npcDialogue) {
        npcDialogue.textContent = sysNpc.following
          ? "Okay! I'll follow you around."
          : "Okay, I'll wait right here.";
      }
      sysNpc.talkAnim = 1.0;
    } else if (activeNpc === 3) {
      npc3Following = !npc3Following;
      followBtn.textContent = npc3Following ? 'Stay here' : 'Follow me';
      if (npcDialogue) {
        npcDialogue.textContent = npc3Following
          ? "Okay! I'll follow you around."
          : "Okay, I'll wait right here.";
      }
      if (typeof npc3TalkAnim !== 'undefined') npc3TalkAnim = 1.0;
    } else if (activeNpc === 2) {
      npc2Following = !npc2Following;
      followBtn.textContent = npc2Following ? 'Stay here' : 'Follow me';
      if (npcDialogue) {
        npcDialogue.textContent = npc2Following
          ? "Okay! I'll follow you around."
          : "Okay, I'll wait right here.";
      }
      if (typeof npc2TalkAnim !== 'undefined') npc2TalkAnim = 1.0;
    } else {
      npcFollowing = !npcFollowing;
      followBtn.textContent = npcFollowing ? 'Stay here' : 'Follow me';
      if (npcDialogue) {
        npcDialogue.textContent = npcFollowing
          ? "Okay! I'll follow you around."
          : "Okay, I'll wait right here.";
      }
      npcTalkAnim = 1.0;
    }
  });
}

// ============ CAMERA ORBIT + ZOOM STATE ============
let camYaw = 0;
let camPitch = Math.asin(0.8);
const PITCH_MIN = 0.30;
const PITCH_MAX = 1.35;
const FP_PITCH_MIN = -1.52;
const FP_PITCH_MAX = 1.25;
// First-person eye point, measured from the center of the player's head.
const FP_EYE_UP = 0.039;
const FP_EYE_FWD = 0.24;
const _fpHeadPos = new THREE.Vector3(0, 1.684, 0);

const MIN_ZOOM = 0.14;
const MIN_CAM_DIST = 0.8;
const MAX_ZOOM = 1.8;
let zoomFactor = 1;
let firstPersonMode = false;
let wasFirstPerson = false;
let baseDist = 8;
let camDist = 8;

// First-person zoom: hold the zoom input to zoom in smoothly.
// Let go and the view goes back to the neutral first-person shape.
const FP_FOV = 90;
const FP_ZOOM_FOV = 38;
let fpZoom = 0;        // 0 = neutral, 1 = fully zoomed in
let fpZoomHold = false; // true while the zoom input is held
let fpWheelHold = 0;   // short zoom hold after a wheel zoom-in
let fpZoomLast = performance.now();

function updateCamDistance() {
  const aspect = window.innerWidth / window.innerHeight;
  const tanHalfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const tanHalfH = tanHalfV * aspect;
  const needed = 3.2 / tanHalfH;
  baseDist = THREE.MathUtils.clamp(needed, 7.5, 13);
  camDist = Math.max(MIN_CAM_DIST, baseDist * zoomFactor);
}
updateCamDistance();

// Height the camera looks at. Two fingers on the right move it up and down.
// It stops at the feet and at the head of the character.
const CAM_FOCUS_MIN = 0.10;  // feet
const CAM_FOCUS_MAX = 1.78;  // head
let camFocusY = 1.02;

const camLook = new THREE.Vector3(0, camFocusY, 0);
const camLookTarget = new THREE.Vector3();

// ============ COMBAT MODE CAMERA ============
// Combat mode: third-person camera behind the player's back, moved a little
// to the right so the player sits left of center in the view.
let combatMode = false;
const COMBAT_SIDE = 0.34;      // how far the camera moves to the right
const COMBAT_BACK = 2.10;      // how far the camera stands behind the player
const COMBAT_LOOK_AHEAD = 1.60; // look point ahead of the player
const COMBAT_LOOK_HEIGHT = 1.20;
const COMBAT_PITCH_MIN = 0.05;
const COMBAT_PITCH_MAX = 1.15;
const COMBAT_PITCH_START = 0.22;
const COMBAT_FOV = 68; // wider view in combat mode
let combatFovOn = false;
const _combatPos = new THREE.Vector3();
const _combatLook = new THREE.Vector3();
const _combatPosCur = new THREE.Vector3();
const _combatLookCur = new THREE.Vector3();
let combatCamInit = false;
let combatCamLast = performance.now();
// Smooth player turn in combat mode.
let combatYaw = 0;            // current player yaw in combat mode
let combatYawLast = performance.now();
let combatTurnRate = 0;       // radians per second, for the turn animation
const COMBAT_TURN_MAX = 4.6;  // fastest turn speed, radians per second

function placeCombatCamera() {
  const now = performance.now();
  const dt = Math.min((now - combatCamLast) / 1000, 0.05);
  combatCamLast = now;

  // camYaw is the look direction. The player always faces that direction.
  const fwdX = -Math.sin(camYaw);
  const fwdZ = -Math.cos(camYaw);
  const rgtX = -fwdZ;
  const rgtZ = fwdX;
  const cp = Math.cos(camPitch);
  const sp = Math.sin(camPitch);
  const lookY = player.position.y + COMBAT_LOOK_HEIGHT;
  _combatPos.set(
    player.position.x - fwdX * cp * COMBAT_BACK + rgtX * COMBAT_SIDE,
    lookY + sp * COMBAT_BACK,
    player.position.z - fwdZ * cp * COMBAT_BACK + rgtZ * COMBAT_SIDE
  );
  _combatLook.set(
    player.position.x + fwdX * COMBAT_LOOK_AHEAD + rgtX * COMBAT_SIDE,
    lookY,
    player.position.z + fwdZ * COMBAT_LOOK_AHEAD + rgtZ * COMBAT_SIDE
  );
  // Punch kick: the camera pushes a little forward and down, then returns.
  const kick = (typeof cmbPunchKick !== 'undefined') ? cmbPunchKick : 0;
  _combatPos.x += fwdX * 0.20 * kick;
  _combatPos.z += fwdZ * 0.20 * kick;
  _combatPos.y -= 0.035 * kick;
  if (!combatCamInit) {
    _combatPosCur.copy(_combatPos);
    _combatLookCur.copy(_combatLook);
    combatCamInit = true;
  } else {
    const k = 1 - Math.exp(-dt * 10);
    _combatPosCur.lerp(_combatPos, k);
    _combatLookCur.lerp(_combatLook, k);
  }
  camera.position.copy(_combatPosCur);
  camera.lookAt(_combatLookCur);
}

function placeCamera() {
  if (combatMode) {
    if (wasFirstPerson) {
      wasFirstPerson = false;
      fpZoom = 0;
      fpZoomHold = false;
      fpWheelHold = 0;
      camera.fov = 55;
      camera.updateProjectionMatrix();
    }
    const kickFov = (typeof cmbPunchKick !== 'undefined') ? cmbPunchKick : 0;
    const fovT = COMBAT_FOV + 4.5 * kickFov;
    if (!combatFovOn || Math.abs(camera.fov - fovT) > 0.01) {
      combatFovOn = true;
      camera.fov = fovT;
      camera.updateProjectionMatrix();
    }
    firstPersonMode = false;
    if (typeof headGroup !== 'undefined') headGroup.visible = true;
    if (typeof neckGroup !== 'undefined') neckGroup.visible = true;
    // The player turns smoothly to face the camera's look direction.
    const yawNow = performance.now();
    const yawDt = Math.min((yawNow - combatYawLast) / 1000, 0.05);
    combatYawLast = yawNow;
    if (!combatCamInit) {
      combatYaw = player.rotation.y;
      combatTurnRate = 0;
    } else if (yawDt > 0.0001) {
      const targetYaw = camYaw + Math.PI;
      let diff = targetYaw - combatYaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      const k = 1 - Math.exp(-yawDt * 6);
      let step = diff * k;
      const maxStep = COMBAT_TURN_MAX * yawDt;
      if (step > maxStep) step = maxStep;
      else if (step < -maxStep) step = -maxStep;
      combatYaw += step;
      combatTurnRate += (step / yawDt - combatTurnRate) * (1 - Math.exp(-yawDt * 14));
    }
    player.rotation.y = combatYaw;
    camLook.set(player.position.x, camFocusY, player.position.z);
    placeCombatCamera();
    return;
  }
  combatCamInit = false;
  if (combatFovOn) {
    combatFovOn = false;
    camera.fov = 55;
    camera.updateProjectionMatrix();
  }
  const firstPerson = (zoomFactor <= MIN_ZOOM + 0.001);
  if (firstPerson && !wasFirstPerson) {
    // In third person, camYaw points from the player to the camera, so the
    // view looks the other way. Flip it to keep the same view direction.
    camYaw += Math.PI;
    camPitch = 0;
    fpZoom = 0;
    fpZoomHold = false;
    fpWheelHold = 0;
    fpZoomLast = performance.now();
    camera.fov = FP_FOV;
    camera.updateProjectionMatrix();
  }
  if (!firstPerson && wasFirstPerson) {
    // Back to third person: camYaw points from the player to the camera again.
    camYaw += Math.PI;
    // First-person pitch can be far outside the orbit range. Clamp it so the
    // camera does not go under the floor or over the head.
    camPitch = THREE.MathUtils.clamp(camPitch, PITCH_MIN, PITCH_MAX);
    fpZoom = 0;
    fpZoomHold = false;
    fpWheelHold = 0;
    camera.fov = 55;
    camera.updateProjectionMatrix();
  }
  wasFirstPerson = firstPerson;
  firstPersonMode = firstPerson;
  if (typeof headGroup !== 'undefined') headGroup.visible = !firstPerson;
  // Hide the neck too, so looking down does not show it.
  if (typeof neckGroup !== 'undefined') neckGroup.visible = !firstPerson;
  // When fully zoomed in, switch to first-person view of the player.
  if (firstPerson) {
    // Smooth zoom: ramp the zoom in while the input is held, and ramp it
    // back to neutral when the input is let go.
    const zNow = performance.now();
    const zdt = Math.min((zNow - fpZoomLast) / 1000, 0.05);
    fpZoomLast = zNow;
    if (fpWheelHold > 0) fpWheelHold = Math.max(0, fpWheelHold - zdt);
    const zTarget = (fpZoomHold || fpWheelHold > 0) ? 1 : 0;
    const zRate = zTarget > fpZoom ? 6.5 : 5;
    fpZoom += (zTarget - fpZoom) * (1 - Math.exp(-zdt * zRate));
    if (Math.abs(fpZoom - zTarget) < 0.002) fpZoom = zTarget;
    const zFov = FP_FOV - (FP_FOV - FP_ZOOM_FOV) * fpZoom;
    if (Math.abs(camera.fov - zFov) > 0.001) {
      camera.fov = zFov;
      camera.updateProjectionMatrix();
    }
    const cp = Math.cos(camPitch);
    const sp = Math.sin(camPitch);
    const fwdX = Math.sin(camYaw);
    const fwdZ = Math.cos(camYaw);
    // Put the camera at the player's eyes, so the view moves with the body.
    _fpHeadPos.set(player.position.x, player.position.y + 1.684, player.position.z);
    if (typeof headGroup !== 'undefined') {
      headGroup.updateWorldMatrix(true, false);
      headGroup.getWorldPosition(_fpHeadPos);
    }
    camera.position.set(
      player.position.x + fwdX * FP_EYE_FWD,
      _fpHeadPos.y + FP_EYE_UP,
      player.position.z + fwdZ * FP_EYE_FWD
    );
    camera.lookAt(
      camera.position.x + fwdX * cp * 5,
      camera.position.y + sp * 5,
      camera.position.z + fwdZ * cp * 5
    );
    // Face the way the camera looks while in first person.
    player.rotation.y = camYaw;
    // Keep the orbit target on the player, so leaving first person is smooth.
    camLook.set(player.position.x, camFocusY, player.position.z);
    return;
  }
  const cp = Math.cos(camPitch);
  const sp = Math.sin(camPitch);
  camera.position.set(
    camLook.x + Math.sin(camYaw) * cp * camDist,
    camLook.y + sp * camDist,
    camLook.z + Math.cos(camYaw) * cp * camDist
  );
  camera.lookAt(camLook);
}
placeCamera();

// ============ TOUCH INPUT ============
const stick = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
const STICK_R = 62;
const LOOK_SENS_YAW = 0.0055;
const LOOK_SENS_PITCH = 0.0045;
const el = renderer.domElement;
const hint = document.getElementById('hint');

const rightPointers = new Map();
let lookId = null;
let lookLastX = 0;
let lookLastY = 0;
let pinchPrev = 0;

const LOOK_SENS_FOCUS = 0.0026;
let pinchMidY = 0;

function rightPairDistance() {
  const it = rightPointers.values();
  const a = it.next().value;
  const b = it.next().value;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function rightPairMidY() {
  const it = rightPointers.values();
  const a = it.next().value;
  const b = it.next().value;
  return (a.y + b.y) * 0.5;
}

el.addEventListener('pointerdown', (e) => {
  // Right mouse button in first person: hold to zoom in.
  if (e.pointerType === 'mouse' && e.button === 2) {
    if (firstPersonMode) {
      fpZoomHold = true;
      el.setPointerCapture(e.pointerId);
      e.preventDefault();
    }
    return;
  }

  const isLeft = e.clientX < window.innerWidth * 0.5;

  if (isLeft) {
    if (stick.active) return;
    stick.active = true;
    stick.id = e.pointerId;
    stick.ox = e.clientX;
    stick.oy = e.clientY;
    stick.x = 0;
    stick.y = 0;
  } else {
    if (rightPointers.size >= 2) return;
    rightPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (rightPointers.size === 1) {
      lookId = e.pointerId;
      lookLastX = e.clientX;
      lookLastY = e.clientY;
    } else if (rightPointers.size === 2) {
      lookId = null;
      pinchPrev = rightPairDistance();
      pinchMidY = rightPairMidY();
      // Two fingers on the right in first person: hold to zoom in.
      if (firstPersonMode) fpZoomHold = true;
    }
  }

  el.setPointerCapture(e.pointerId);
  if (hint) hint.style.opacity = '0';
});

// A lost mouse capture also ends the zoom hold.
el.addEventListener('lostpointercapture', (e) => {
  if (e.pointerType === 'mouse') fpZoomHold = false;
});

el.addEventListener('pointermove', (e) => {
  if (stick.active && e.pointerId === stick.id) {
    let dx = e.clientX - stick.ox;
    let dy = e.clientY - stick.oy;
    const d = Math.hypot(dx, dy);
    if (d > STICK_R) { dx = dx / d * STICK_R; dy = dy / d * STICK_R; }
    stick.x = dx / STICK_R;
    stick.y = dy / STICK_R;
    return;
  }

  const rp = rightPointers.get(e.pointerId);
  if (!rp) return;
  rp.x = e.clientX;
  rp.y = e.clientY;

  if (rightPointers.size === 1) {
    if (lookId === e.pointerId) {
      const dx = e.clientX - lookLastX;
      const dy = e.clientY - lookLastY;
      lookLastX = e.clientX;
      lookLastY = e.clientY;
      camYaw -= dx * LOOK_SENS_YAW;
      const pitchDelta = firstPersonMode ? -dy * LOOK_SENS_PITCH : dy * LOOK_SENS_PITCH;
      const pMin = combatMode ? COMBAT_PITCH_MIN : (firstPersonMode ? FP_PITCH_MIN : PITCH_MIN);
      const pMax = combatMode ? COMBAT_PITCH_MAX : (firstPersonMode ? FP_PITCH_MAX : PITCH_MAX);
      camPitch = THREE.MathUtils.clamp(camPitch + pitchDelta, pMin, pMax);
    }
  } else if (rightPointers.size === 2) {
    const d = rightPairDistance();
    if (pinchPrev > 0 && d > 1) {
      zoomFactor = THREE.MathUtils.clamp(
        zoomFactor * (pinchPrev / d),
        MIN_ZOOM,
        MAX_ZOOM
      );
      camDist = Math.max(MIN_CAM_DIST, baseDist * zoomFactor);
    }
    pinchPrev = d;

    // Move the focus up and down. Fingers up = focus up.
    const midY = rightPairMidY();
    camFocusY = THREE.MathUtils.clamp(
      camFocusY + (pinchMidY - midY) * LOOK_SENS_FOCUS,
      CAM_FOCUS_MIN,
      CAM_FOCUS_MAX
    );
    pinchMidY = midY;
  }
});

function releasePointer(e) {
  // Right mouse button let go: stop the first-person zoom.
  if (e.pointerType === 'mouse' && e.button === 2) {
    fpZoomHold = false;
    return;
  }
  if (stick.active && e.pointerId === stick.id) {
    stick.active = false;
    stick.id = null;
    stick.x = 0;
    stick.y = 0;
  }

  if (rightPointers.has(e.pointerId)) {
    rightPointers.delete(e.pointerId);
    pinchPrev = 0;
    pinchMidY = 0;
    // One finger left: the first-person zoom goes back to neutral.
    fpZoomHold = false;

    if (rightPointers.size === 1) {
      const entry = rightPointers.entries().next().value;
      const id = entry[0];
      const p = entry[1];
      lookId = id;
      lookLastX = p.x;
      lookLastY = p.y;
    } else if (rightPointers.size === 0) {
      lookId = null;
    }
  }
}
el.addEventListener('pointerup', releasePointer);
el.addEventListener('pointercancel', releasePointer);

el.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

el.addEventListener('wheel', (e) => {
  e.preventDefault();
  // In first person, a wheel zoom-in holds the zoom briefly, then it goes
  // back to neutral. A wheel zoom-out leaves first person.
  if (firstPersonMode && e.deltaY < 0) {
    fpWheelHold = 0.5;
    return;
  }
  // The wheel always zooms, in every mode. This lets the user leave first
  // person with the wheel. In first person, drag to look up and down.
  zoomFactor = THREE.MathUtils.clamp(
    zoomFactor * (1 + e.deltaY * 0.0012),
    MIN_ZOOM,
    MAX_ZOOM
  );
  camDist = Math.max(MIN_CAM_DIST, baseDist * zoomFactor);
}, { passive: false });

// ============ RESIZE + HINT TIMEOUT ============
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateCamDistance();
});

setTimeout(() => { if (hint) hint.style.opacity = '0'; }, 6000);