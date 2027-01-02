// ============ ATTACK (PUNCH) ============
let attackActive = false;
let attackTime = 0;
let attackHitDone = false;
const ATTACK_DUR = 0.75;
const ATTACK_HIT_START = 0.40;
const ATTACK_HIT_END = 0.54;
const ATTACK_REACH = 0.42;

const attackBtn = document.getElementById('attackBtn');
if (attackBtn) {
  attackBtn.addEventListener('pointerdown', stopUIEvent);
  attackBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (hugActive) return;
    if (typeof backHugActive !== 'undefined' && backHugActive) return;
    if (typeof doggyActive !== 'undefined' && doggyActive) return;
    if (typeof handHoldActive !== 'undefined' && handHoldActive) return;
    if (window.Ragdoll && window.Ragdoll.playerActive && window.Ragdoll.playerActive()) return;
    if (attackActive) return;
    attackActive = true;
    attackTime = 0;
    attackHitDone = false;
    if (npcPanelOpen) {
      npcPanelOpen = false;
      npcPanel.classList.remove('open');
    }
  });
}

const _handPos = new THREE.Vector3();

// ============ COMBAT MODE BUTTON ============
// Fight mode: the player lifts both hands in a fighting guard.
let fightMode = false;
const fightBtn = document.getElementById('fightBtn');
const combatBtn = document.getElementById('combatBtn');
if (combatBtn) {
  combatBtn.addEventListener('pointerdown', stopUIEvent);
  combatBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    combatMode = !combatMode;
    if (combatMode) {
      // Start with the camera behind the player's current facing.
      camYaw = player.rotation.y + Math.PI;
      camPitch = COMBAT_PITCH_START;
    } else {
      fightMode = false;
    }
    combatBtn.classList.toggle('active', combatMode);
    combatBtn.textContent = combatMode ? 'Combat: ON' : 'Combat';
    // In combat mode the Fight switch takes the place of the Punch button.
    if (attackBtn) attackBtn.style.display = combatMode ? 'none' : '';
    if (fightBtn) {
      fightBtn.style.display = combatMode ? 'block' : 'none';
      fightBtn.classList.toggle('active', fightMode);
      fightBtn.textContent = fightMode ? 'Fight: ON' : 'Fight';
    }
    updateFightSliderShow();
    if (npcPanelOpen) {
      npcPanelOpen = false;
      npcPanel.classList.remove('open');
    }
  });
}

if (fightBtn) {
  fightBtn.addEventListener('pointerdown', stopUIEvent);
  fightBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!combatMode) return;
    fightMode = !fightMode;
    fightBtn.classList.toggle('active', fightMode);
    fightBtn.textContent = fightMode ? 'Fight: ON' : 'Fight';
    updateFightSliderShow();
  });
}

// ============ FIGHT SLIDER (punch control) ============
// In fight mode a slider shows above the Combat button.
// It is a physical knob, like the minigame slider:
//   - While you hold it, the knob follows your finger.
//   - When you let go, a spring pulls it to the middle and it wiggles.
// The knob drives both arms (see 13-animate.js):
//   - Knob to the right: the RIGHT arm loads back, the left arm reaches forward.
//   - Drag the knob to the left: the right arm swings through and punches.
//   - Drag it back to the right: the left arm punches.
let fightSlider = 0;        // knob position, -1 (left) .. 0 (middle) .. +1 (right)
let fightSliderTarget = 0;  // finger position while held
let fightSliderVel = 0;     // knob speed for the spring
let fightSliderHeld = false;
const fightSliderEl = document.getElementById('fightSlider');
const fightSliderKnob = document.getElementById('fightSliderKnob');

function fightSliderSet(v) {
  fightSlider = Math.max(-1, Math.min(1, v));
  if (!fightSliderKnob) return;
  const w = fightSliderEl ? fightSliderEl.clientWidth : 174;
  const travel = Math.max(10, w * 0.5 - 14);
  fightSliderKnob.style.transform = 'translateX(' + (fightSlider * travel).toFixed(1) + 'px)';
}

// Called each frame from animate() in 13-animate.js.
function updateFightSliderPhysics(dt) {
  if (!fightSliderEl || fightSliderHeld) return;
  // Underdamped spring back to the middle: it overshoots and wiggles.
  const steps = Math.max(1, Math.min(4, Math.ceil(dt / 0.008)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    fightSliderVel += (-170 * fightSlider - 3.2 * fightSliderVel) * h;
    fightSlider += fightSliderVel * h;
  }
  if (Math.abs(fightSlider) < 0.004 && Math.abs(fightSliderVel) < 0.05) {
    fightSlider = 0;
    fightSliderVel = 0;
  }
  fightSliderSet(fightSlider);
}

function updateFightSliderShow() {
  if (!fightSliderEl) return;
  if (!(combatMode && fightMode)) {
    fightSliderHeld = false;
    fightSlider = 0;
    fightSliderTarget = 0;
    fightSliderVel = 0;
    fightSliderEl.classList.remove('dragging');
    fightSliderSet(0);
  }
  fightSliderEl.classList.toggle('show', combatMode && fightMode);
}

if (fightSliderEl && fightSliderKnob) {
  const sliderValueFromX = (clientX) => {
    const r = fightSliderEl.getBoundingClientRect();
    const half = Math.max(10, r.width * 0.5 - 14);
    return (clientX - (r.left + r.width * 0.5)) / half;
  };
  fightSliderEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!combatMode || !fightMode) return;
    fightSliderHeld = true;
    fightSliderVel = 0;
    fightSliderEl.classList.add('dragging');
    try { fightSliderEl.setPointerCapture(e.pointerId); } catch (err) {}
    fightSliderTarget = sliderValueFromX(e.clientX);
    fightSliderSet(fightSliderTarget);
  });
  fightSliderEl.addEventListener('pointermove', (e) => {
    if (!fightSliderHeld) return;
    e.preventDefault();
    e.stopPropagation();
    fightSliderTarget = sliderValueFromX(e.clientX);
    fightSliderSet(fightSliderTarget);
  });
  const endFightSlider = () => {
    if (!fightSliderHeld) return;
    fightSliderHeld = false;
    fightSliderTarget = 0;
    fightSliderEl.classList.remove('dragging');
    // The knob keeps its speed here. updateFightSliderPhysics() lets it
    // spring back to the middle and wiggle.
  };
  fightSliderEl.addEventListener('pointerup', endFightSlider);
  fightSliderEl.addEventListener('pointercancel', endFightSlider);
  fightSliderEl.addEventListener('lostpointercapture', endFightSlider);
}

function updateAttack(dt) {
  if (!attackActive) return;
  attackTime += dt;

  if (!attackHitDone && attackTime >= ATTACK_HIT_START && attackTime <= ATTACK_HIT_END) {
    armL.wrist.getWorldPosition(_handPos);
    // The punch can hit any NPC that is still standing: 1 = Chloe, 2 = Luna, 3 = Mia.
    const targets = [
      { id: 1, root: npc },
      { id: 2, root: npc2 },
      { id: 3, root: npc3 }
    ];
    // System NPCs (15-npc-system.js) can be hit too.
    if (window.NPCSystem && window.NPCSystem.list) {
      for (const st of window.NPCSystem.list) targets.push({ id: st.id, root: st.root });
    }
    let hitId = 0;
    let hitDist = Infinity;
    let hitRoot = null;
    for (let i = 0; i < targets.length; i++) {
      const root = targets[i].root;
      if (typeof root === 'undefined' || !root) continue;
      // An NPC that is already down cannot be hit again.
      if (window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive(targets[i].id)) continue;
      const dxz = Math.hypot(_handPos.x - root.position.x, _handPos.z - root.position.z);
      if (dxz < ATTACK_REACH && _handPos.y > 0.45 && _handPos.y < 1.70 && dxz < hitDist) {
        hitDist = dxz;
        hitId = targets[i].id;
        hitRoot = root;
      }
    }

    if (hitId > 0) {
      attackHitDone = true;

      // Push direction = from the fist toward the NPC's center, on the ground plane.
      // Falls back to player facing if the hand is somehow exactly on top of her.
      let fx = hitRoot.position.x - _handPos.x;
      let fz = hitRoot.position.z - _handPos.z;
      const fl = Math.hypot(fx, fz);
      if (fl > 0.001) {
        fx /= fl;
        fz /= fl;
      } else {
        fx = Math.sin(player.rotation.y);
        fz = Math.cos(player.rotation.y);
      }

      // Make the hit NPC the active one. One punch knocks her out.
      activeNpc = hitId;
      if (window.Health && window.Health.damageNpc) {
        window.Health.damageNpc(NPC_MAX_HP, fx, fz, hitId);
      }
    }
  }

  if (attackTime >= ATTACK_DUR) {
    attackActive = false;
    attackTime = 0;
  }
}