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