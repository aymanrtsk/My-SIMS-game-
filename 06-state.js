// ============ INTERACTION UI & STATE ============
const interactBtn = document.getElementById('interactBtn');
const releaseHandBtn = document.getElementById('releaseHandBtn');
const npcPanel = document.getElementById('npcPanel');
const npcNameEl = document.getElementById('npcName');
const npcDialogue = document.getElementById('npcDialogue');
const talkBtn = document.getElementById('talkBtn');
const hugBtn = document.getElementById('hugBtn');
const backHugBtn = document.getElementById('backHugBtn');
const holdHandsBtn = document.getElementById('holdHandsBtn');
const followBtn = document.getElementById('followBtn');
const closeNpcBtn = document.getElementById('closeNpcBtn');
const wohoMenu = document.getElementById('wohoMenu');
const closeWohoBtn = document.getElementById('closeWohoBtn');
const backSyncStartBtn = document.getElementById('backSyncStartBtn');
const syncDanceStartBtn = document.getElementById('syncDanceStartBtn');
const doggyStartBtn = document.getElementById('doggyStartBtn');

let npcFollowing = false;
let npcPanelOpen = false;
let activeNpc = 1;
let npcTalkAnim = 0;

// Front Hug state
let hugActive = false;
let hugTime = 0;
let hugBlend = 0;
let heartTimer = 0;
let hugStartPX = 0, hugStartPZ = 0, hugStartPYaw = 0;
let hugStartNX = 0, hugStartNZ = 0, hugStartNYaw = 0;
let hugTargetPX = 0, hugTargetPZ = 0, hugTargetPYaw = 0;
let hugTargetNX = 0, hugTargetNZ = 0, hugTargetNYaw = 0;

// Back Hug state
let backHugActive = false;
let backHugTime = 0;
let backHugBlend = 0;
let bhStartPX = 0, bhStartPZ = 0, bhStartPYaw = 0;
let bhStartNX = 0, bhStartNZ = 0, bhStartNYaw = 0;
let bhTargetPX = 0, bhTargetPZ = 0, bhTargetPYaw = 0;
let bhTargetNX = 0, bhTargetNZ = 0, bhTargetNYaw = 0;

// Sync Dance state
let syncDanceActive = false;
let syncDanceTime = 0;
let syncDanceBlend = 0;
let syncDanceClosing = false;
let syncStartNX = 0, syncStartNZ = 0, syncStartNYaw = 0;
let syncTargetNX = 0, syncTargetNZ = 0, syncTargetNYaw = 0;

// Sync Force state
let doggyActive = false;
let doggyTime = 0;
let doggyBlend = 0;
let doggyClosing = false;
let doggyStartPX = 0, doggyStartPZ = 0, doggyStartPYaw = 0;
let doggyStartNX = 0, doggyStartNZ = 0, doggyStartNYaw = 0;
let doggyTargetPX = 0, doggyTargetPZ = 0, doggyTargetPYaw = 0;
let doggyTargetNX = 0, doggyTargetNZ = 0, doggyTargetNYaw = 0;

// Hand Hold state
let handHoldActive = false;
let handHoldBlend = 0;

const talkLines = [
  "Hi there! I really like your room.",
  "I love your blue shirt — it suits you!",
  "This place feels so cozy and calm.",
  "Want to explore around? Tell me to follow you!",
  "Your hair looks super fluffy today!",
  "I'm glad we're hanging out together."
];
let talkIdx = 0;

// ---- Active NPC helpers (1 = Chloe, 2 = Luna, 3 = Mia) ----
function activeNpcPick(part) {
  const id = (typeof activeNpc !== 'undefined') ? activeNpc : 1;
  if (window.NPCSystem && window.NPCSystem.get && window.NPCSystem.get(id)) return window.NPCSystem.pick(id, part);
  if (id === 3) {
    switch (part) {
      case undefined: return npc3;
      case 'Hips': return npc3Hips;
      case 'Spine': return npc3Spine;
      case 'HeadGroup': return npc3HeadGroup;
      case 'ArmL': return npc3ArmL;
      case 'ArmR': return npc3ArmR;
      case 'LegL': return npc3LegL;
      case 'LegR': return npc3LegR;
      case 'BlushMat': return npc3BlushMat;
    }
    return undefined;
  }
  if (id === 2) {
    switch (part) {
      case undefined: return npc2;
      case 'Hips': return npc2Hips;
      case 'Spine': return npc2Spine;
      case 'HeadGroup': return npc2HeadGroup;
      case 'ArmL': return npc2ArmL;
      case 'ArmR': return npc2ArmR;
      case 'LegL': return npc2LegL;
      case 'LegR': return npc2LegR;
      case 'BlushMat': return npc2BlushMat;
    }
    return undefined;
  }
  switch (part) {
    case undefined: return npc;
    case 'Hips': return npcHips;
    case 'Spine': return npcSpine;
    case 'HeadGroup': return npcHeadGroup;
    case 'ArmL': return npcArmL;
    case 'ArmR': return npcArmR;
    case 'LegL': return npcLegL;
    case 'LegR': return npcLegR;
    case 'BlushMat': return npcBlushMat;
  }
  return undefined;
}

function activeNpcVelZero() {
  const id = (typeof activeNpc !== 'undefined') ? activeNpc : 1;
  if (window.NPCSystem && window.NPCSystem.velZero && window.NPCSystem.get(id)) { window.NPCSystem.velZero(id); return; }
  if (id === 3) { npc3VelX = 0; npc3VelZ = 0; }
  else if (id === 2) { npc2VelX = 0; npc2VelZ = 0; }
  else { npcVelX = 0; npcVelZ = 0; }
}

function activeNpcTalk() {
  if (typeof startPlayerTalk === 'function') startPlayerTalk();
  const id = (typeof activeNpc !== 'undefined') ? activeNpc : 1;
  if (window.NPCSystem && window.NPCSystem.talk && window.NPCSystem.get(id)) { window.NPCSystem.talk(id); return; }
  if (id === 3) { if (typeof npc3TalkAnim !== 'undefined') npc3TalkAnim = 1.0; }
  else if (id === 2) { if (typeof npc2TalkAnim !== 'undefined') npc2TalkAnim = 1.0; }
  else npcTalkAnim = 1.0;
}

// True while the player is talking with this NPC (panel open).
function npcInteracting(id) {
  return (typeof npcPanelOpen !== 'undefined' && npcPanelOpen) &&
         (typeof activeNpc !== 'undefined' && activeNpc === id);
}