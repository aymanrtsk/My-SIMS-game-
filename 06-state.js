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

// Doggy Style state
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