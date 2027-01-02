// ============ HEALTH ============
const PLAYER_MAX_HP = 100;
const NPC_MAX_HP = 100;
let playerHealth = PLAYER_MAX_HP;
let npcHealth = NPC_MAX_HP;
// Health for each NPC: 1 = Chloe, 2 = Luna, 3 = Mia.
const npcHealthById = { 1: NPC_MAX_HP, 2: NPC_MAX_HP, 3: NPC_MAX_HP };

const playerHpFill = document.getElementById('playerHpFill');
const npcHpFill = document.getElementById('npcHpFill');
const npc2HpFill = document.getElementById('npc2HpFill');
const npc3HpFill = document.getElementById('npc3HpFill');

// Hit reaction state (read by 13-animate.js)
let npcHitTime = 0;
let npcHitDirX = 0;
let npcHitDirZ = 1;
const NPC_HIT_DUR = 0.45;

// Stagger-before-ragdoll state
let npcStaggerActive = false;
let npcStaggerTime = 0;
let npcStaggerId = 1;
let npcStaggerDirX = 0;
let npcStaggerDirZ = 1;
let npcStaggerPower = 1;
const NPC_STAGGER_DUR = 0.06;

function triggerNpcHitReaction(fx, fz, id) {
  // System NPCs have their own hit reaction.
  if (id && id !== 1) {
    if (window.NPCSystem && window.NPCSystem.hitReaction) window.NPCSystem.hitReaction(id, fx, fz);
    return;
  }
  // The hit animation only exists on Chloe.
  if (typeof activeNpc !== 'undefined' && activeNpc !== 1) return;
  const L = Math.hypot(fx, fz) || 1;
  const dx = fx / L, dz = fz / L;
  npcHitTime = NPC_HIT_DUR;
  npcHitDirX = dx;
  npcHitDirZ = dz;

  // physical push + balance wobble (reduced)
  npcPush.slideX += dx * 0.8;
  npcPush.slideZ += dz * 0.8;

  const cy = Math.cos(npc.rotation.y), sy = Math.sin(npc.rotation.y);
  const lx = dx * cy - dz * sy;
  const lz = dx * sy + dz * cy;
  npcPush.leanZ.v -= lx * 5;
  npcPush.leanX.v += lz * 5;
}

function updateHealthUI() {
  if (playerHpFill) playerHpFill.style.width = (playerHealth / PLAYER_MAX_HP * 100) + '%';
  if (npcHpFill) npcHpFill.style.width = (npcHealthById[1] / NPC_MAX_HP * 100) + '%';
  if (npc2HpFill) npc2HpFill.style.width = (npcHealthById[2] / NPC_MAX_HP * 100) + '%';
  if (npc3HpFill) npc3HpFill.style.width = (npcHealthById[3] / NPC_MAX_HP * 100) + '%';
  if (window.NPCSystem && window.NPCSystem.list) {
    for (const st of window.NPCSystem.list) {
      if (st.hpFill) {
        if (!npcHealthById[st.id]) npcHealthById[st.id] = NPC_MAX_HP;
        st.hpFill.style.width = (npcHealthById[st.id] / NPC_MAX_HP * 100) + '%';
      }
    }
  }
}

function startNpcStagger(fx, fz, power, targetId) {
  const L = Math.hypot(fx, fz) || 1;
  npcStaggerDirX = fx / L;
  npcStaggerDirZ = fz / L;
  npcStaggerPower = power;
  npcStaggerId = targetId || (typeof activeNpc !== 'undefined' ? activeNpc : 1) || 1;
  npcStaggerTime = 0;
  npcStaggerActive = true;

  // Immediate visible shove in the hit direction (weaker than before).
  // npcPush belongs to Chloe, so use it only when Chloe is the one hit.
  if (npcStaggerId === 1) {
    npcPush.slideX += npcStaggerDirX * 2.2 * power;
    npcPush.slideZ += npcStaggerDirZ * 2.2 * power;

    const cy = Math.cos(npc.rotation.y), sy = Math.sin(npc.rotation.y);
    const lx = npcStaggerDirX * cy - npcStaggerDirZ * sy;
    const lz = npcStaggerDirX * sy + npcStaggerDirZ * cy;
    npcPush.leanZ.v -= lx * 12 * power;
    npcPush.leanX.v += lz * 12 * power;
  } else if (window.NPCSystem && window.NPCSystem.pushOf) {
    const sp = window.NPCSystem.pushOf(npcStaggerId);
    const sr = window.NPCSystem.get && window.NPCSystem.get(npcStaggerId);
    if (sp && sr) {
      sp.slideX += npcStaggerDirX * 2.2 * power;
      sp.slideZ += npcStaggerDirZ * 2.2 * power;
      const cy = Math.cos(sr.root.rotation.y), sy = Math.sin(sr.root.rotation.y);
      const lx = npcStaggerDirX * cy - npcStaggerDirZ * sy;
      const lz = npcStaggerDirX * sy + npcStaggerDirZ * cy;
      sp.leanZ.v -= lx * 12 * power;
      sp.leanX.v += lz * 12 * power;
    }
  }
}

function damageNpc(amount, fx, fz, targetId) {
  const id = targetId || (typeof activeNpc !== 'undefined' ? activeNpc : 1) || 1;
  if (!npcHealthById[id]) npcHealthById[id] = NPC_MAX_HP;
  if (npcHealthById[id] <= 0) return;
  // Only skip the hit if THIS NPC is already down. Other NPCs can be knocked out too.
  if (window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive(id)) return;

  npcHealthById[id] -= amount;
  if (npcHealthById[id] < 0) npcHealthById[id] = 0;
  npcHealth = npcHealthById[id];
  updateHealthUI();

  if (npcHealthById[id] <= 0) {
    const power = Math.max(0.7, Math.min(1.8, amount / 25));
    startNpcStagger(fx, fz, power, id);
  } else {
    triggerNpcHitReaction(fx, fz, id);
  }
}

function updateNpcStagger(dt) {
  if (!npcStaggerActive) return;
  npcStaggerTime += dt;
  if (npcStaggerTime >= NPC_STAGGER_DUR) {
    npcStaggerActive = false;

    let carryX = npcPush.slideX;
    let carryZ = npcPush.slideZ;
    if (npcStaggerId === 1) {
      npcPush.slideX = 0;
      npcPush.slideZ = 0;
    } else if (window.NPCSystem && window.NPCSystem.pushOf) {
      const sp = window.NPCSystem.pushOf(npcStaggerId);
      if (sp) {
        carryX = sp.slideX;
        carryZ = sp.slideZ;
        sp.slideX = 0;
        sp.slideZ = 0;
      }
    }

    if (window.Ragdoll && window.Ragdoll.startNpc) {
      window.Ragdoll.startNpc(npcStaggerDirX, npcStaggerDirZ, npcStaggerPower, carryX, carryZ, npcStaggerId);
    }
  }
}

function damagePlayer(amount) {
  if (playerHealth <= 0) return;
  if (window.Ragdoll && window.Ragdoll.playerActive && window.Ragdoll.playerActive()) return;

  playerHealth -= amount;
  if (playerHealth < 0) playerHealth = 0;
  updateHealthUI();

  if (playerHealth <= 0) {
    const fx = -Math.sin(player.rotation.y);
    const fz = -Math.cos(player.rotation.y);
    if (window.Ragdoll && window.Ragdoll.startPlayer) {
      window.Ragdoll.startPlayer(fx, fz);
    }
  }
}

function onRagdollEnd(hadPlayer, hadNpc, npcId) {
  if (hadPlayer) playerHealth = PLAYER_MAX_HP;
  if (hadNpc) {
    // Reset the health of the NPC that just got up (or all of them if no id is given).
    if (npcId) {
      npcHealthById[npcId] = NPC_MAX_HP;
    } else {
      npcHealthById[1] = NPC_MAX_HP;
      npcHealthById[2] = NPC_MAX_HP;
      npcHealthById[3] = NPC_MAX_HP;
    }
    npcHealth = npcHealthById[1];
  }
  // Do not cancel a hit that is waiting to start on another NPC.
  if (hadPlayer || !npcId || npcId === npcStaggerId) {
    npcHitTime = 0;
    npcStaggerActive = false;
    npcStaggerTime = 0;
  }
  updateHealthUI();
}

window.Health = {
  damageNpc,
  damagePlayer,
  onRagdollEnd,
  updateNpcStagger
};

updateHealthUI();