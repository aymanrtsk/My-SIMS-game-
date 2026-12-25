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
    if (!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive())) {
      armL.wrist.getWorldPosition(_handPos);
      const dxz = Math.hypot(_handPos.x - npc.position.x, _handPos.z - npc.position.z);
      if (dxz < ATTACK_REACH && _handPos.y > 0.45 && _handPos.y < 1.70) {
        attackHitDone = true;

        // Push direction = from the fist toward the NPC's center, on the ground plane.
        // Falls back to player facing if the hand is somehow exactly on top of her.
        let fx = npc.position.x - _handPos.x;
        let fz = npc.position.z - _handPos.z;
        const fl = Math.hypot(fx, fz);
        if (fl > 0.001) {
          fx /= fl;
          fz /= fl;
        } else {
          fx = Math.sin(player.rotation.y);
          fz = Math.cos(player.rotation.y);
        }

        if (window.Health && window.Health.damageNpc) {
          window.Health.damageNpc(25, fx, fz);
        }
      }
    }
  }

  if (attackTime >= ATTACK_DUR) {
    attackActive = false;
    attackTime = 0;
  }
}