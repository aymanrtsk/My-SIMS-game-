// ============ HEALTH ============
const PLAYER_MAX_HP = 100;
const NPC_MAX_HP = 100;
let playerHealth = PLAYER_MAX_HP;
let npcHealth = NPC_MAX_HP;

const playerHpFill = document.getElementById('playerHpFill');
const npcHpFill = document.getElementById('npcHpFill');

// Hit reaction state (read by 13-animate.js)
let npcHitTime = 0;
let npcHitDirX = 0;
let npcHitDirZ = 1;
const NPC_HIT_DUR = 0.45;

// Stagger-before-ragdoll state
let npcStaggerActive = false;
let npcStaggerTime = 0;
let npcStaggerDirX = 0;
let npcStaggerDirZ = 1;
let npcStaggerPower = 1;
const NPC_STAGGER_DUR = 0.06;

function triggerNpcHitReaction(fx, fz) {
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
  if (npcHpFill) npcHpFill.style.width = (npcHealth / NPC_MAX_HP * 100) + '%';
}

function startNpcStagger(fx, fz, power) {
  const L = Math.hypot(fx, fz) || 1;
  npcStaggerDirX = fx / L;
  npcStaggerDirZ = fz / L;
  npcStaggerPower = power;
  npcStaggerTime = 0;
  npcStaggerActive = true;

  // Immediate visible shove in the hit direction (weaker than before)
  npcPush.slideX += npcStaggerDirX * 2.2 * power;
  npcPush.slideZ += npcStaggerDirZ * 2.2 * power;

  const cy = Math.cos(npc.rotation.y), sy = Math.sin(npc.rotation.y);
  const lx = npcStaggerDirX * cy - npcStaggerDirZ * sy;
  const lz = npcStaggerDirX * sy + npcStaggerDirZ * cy;
  npcPush.leanZ.v -= lx * 12 * power;
  npcPush.leanX.v += lz * 12 * power;
}

function damageNpc(amount, fx, fz) {
  if (npcHealth <= 0) return;
  if (window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive()) return;

  npcHealth -= amount;
  if (npcHealth < 0) npcHealth = 0;
  updateHealthUI();

  if (npcHealth <= 0) {
    const power = Math.max(0.7, Math.min(1.8, amount / 25));
    startNpcStagger(fx, fz, power);
  } else {
    triggerNpcHitReaction(fx, fz);
  }
}

function updateNpcStagger(dt) {
  if (!npcStaggerActive) return;
  npcStaggerTime += dt;
  if (npcStaggerTime >= NPC_STAGGER_DUR) {
    npcStaggerActive = false;

    const carryX = npcPush.slideX;
    const carryZ = npcPush.slideZ;
    npcPush.slideX = 0;
    npcPush.slideZ = 0;

    if (window.Ragdoll && window.Ragdoll.startNpc) {
      window.Ragdoll.startNpc(npcStaggerDirX, npcStaggerDirZ, npcStaggerPower, carryX, carryZ);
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

function onRagdollEnd(hadPlayer, hadNpc) {
  if (hadPlayer) playerHealth = PLAYER_MAX_HP;
  if (hadNpc) npcHealth = NPC_MAX_HP;
  npcHitTime = 0;
  npcStaggerActive = false;
  npcStaggerTime = 0;
  updateHealthUI();
}

window.Health = {
  damageNpc,
  damagePlayer,
  onRagdollEnd,
  updateNpcStagger
};

updateHealthUI();