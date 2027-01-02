// ============ CHARACTER CUSTOMIZATION (PLAYER + NPCS) ============
// Button in the corner: opens a menu and moves the camera to the target's front view.
// "Who" row picks You, Chloe, Luna or Mia. Each character keeps its own look.
// Parts: Head, Jacket, Top, Bottom, Shoes.
// Each part has a clothes list, color swatches and its own Remove button.
const customBtn = document.getElementById('customBtn');
const customPanel = document.getElementById('customPanel');
const closeCustomBtn = document.getElementById('closeCustomBtn');
const customWho = document.getElementById('customWho');
const customParts = document.getElementById('customParts');
const customItemRow = document.getElementById('customItemRow');
const customItems = document.getElementById('customItems');
const customColorRow = document.getElementById('customColorRow');
const customColors = document.getElementById('customColors');
const customItemLabel = document.getElementById('customItemLabel');
const customColorLabel = document.getElementById('customColorLabel');
const customEmpty = document.getElementById('customEmpty');
const customRemoveBtn = document.getElementById('customRemoveBtn');

// Eye color choices for the Head part.
const EYE_COLORS = ['#8f8f8f', '#3d7d68', '#3d78c8', '#6b4322', '#8b5e3c', '#7a4bd0', '#c0392b', '#d9a91a', '#e8e8e8'];

// Clothes list and colors for each part. Head has the eye styles.
const CUSTOM_PARTS = [
  { id: 'head', label: 'Head', items: EYE_STYLES.map((s) => s.label), colors: EYE_COLORS },
  {
    id: 'jacket', label: 'Jacket',
    items: ['Soft Jacket'],
    colors: ['#323640', '#7a3b4a', '#6a4a2e', '#2e5a3f', '#b8a98a', '#4c5b8a', '#b03a2a']
  },
  {
    id: 'top', label: 'Top',
    items: ['T-Shirt'],
    colors: ['#3f6fb5', '#c0392b', '#2e8b57', '#e8e8e8', '#22252c', '#d9a91a', '#d95f8f', '#7b4bc9']
  },
  {
    id: 'bottom', label: 'Bottom',
    items: ['Jeans'],
    colors: ['#2e3a52', '#1e1f24', '#6a6f7a', '#a08a5e', '#3f6fb5', '#5a3d2b']
  },
  {
    id: 'shoes', label: 'Shoes',
    items: ['Sneakers'],
    colors: ['#1d2028', '#e6e4de', '#b03a2a', '#2a5fa8', '#6b4a2e']
  }
];

const CUSTOM_TARGETS = [
  { id: 'player', label: 'You' },
  { id: 'chloe', label: 'Chloe' },
  { id: 'luna', label: 'Luna' },
  { id: 'mia', label: 'Mia' }
];

const PLAYER_CUSTOM = {
  active: false,
  target: 'player',
  part: 'top',
  eyes: 'half',
  items: { jacket: 0, top: 0, bottom: 0, shoes: 0 },
  colors: { head: '#8f8f8f', jacket: '#323640', top: '#3f6fb5', bottom: '#2e3a52', shoes: '#1d2028' },
  removed: { head: false, jacket: false, top: false, bottom: false, shoes: false }
};

function hexOf(mat) {
  return '#' + mat.color.getHexString();
}

// Each NPC keeps its own colors and removed flags, starting from its own look.
const NPC_CUSTOM = {
  chloe: {
    part: 'top',
    eyes: 'half',
    items: { jacket: 0, top: 0, bottom: 0, shoes: 0 },
    colors: { head: '#3d7d68', jacket: '#323640', top: hexOf(npcTopMat), bottom: hexOf(npcTightsMat), shoes: hexOf(npcShoeMat) },
    removed: { head: false, jacket: true, top: false, bottom: false, shoes: false }
  },
  luna: {
    part: 'top',
    eyes: 'half',
    items: { jacket: 0, top: 0, bottom: 0, shoes: 0 },
    colors: { head: '#3d7d68', jacket: '#323640', top: hexOf(npc2TopMat), bottom: hexOf(npc2TightsMat), shoes: hexOf(npc2ShoeMat) },
    removed: { head: false, jacket: true, top: false, bottom: false, shoes: false }
  },
  mia: {
    part: 'top',
    eyes: 'half',
    items: { jacket: 0, top: 0, bottom: 0, shoes: 0 },
    colors: { head: '#3d78c8', jacket: '#323640', top: hexOf(npc3TopMat), bottom: hexOf(npc3TightsMat), shoes: hexOf(npc3ShoeMat) },
    removed: { head: false, jacket: true, top: false, bottom: false, shoes: false }
  }
};

const NPC_MATS = {
  chloe: { top: npcTopMat, tights: npcTightsMat, waist: npcWaistMat, shoe: npcShoeMat, sole: npcSoleMat },
  luna: { top: npc2TopMat, tights: npc2TightsMat, waist: npc2WaistMat, shoe: npc2ShoeMat, sole: npc2SoleMat },
  mia: { top: npc3TopMat, tights: npc3TightsMat, waist: npc3WaistMat, shoe: npc3ShoeMat, sole: npc3SoleMat }
};

// ---- System NPCs (15-npc-system.js): every one joins the Style menu ----
if (window.NPCSystem && window.NPCSystem.list) {
  for (const sysNpc of window.NPCSystem.list) {
    const sk = sysNpc.key;
    if (!CUSTOM_TARGETS.some((t) => t.id === sk)) CUSTOM_TARGETS.push({ id: sk, label: sysNpc.name });
    NPC_CUSTOM[sk] = {
      part: 'top',
      eyes: 'half',
      items: { jacket: 0, top: 0, bottom: 0, shoes: 0 },
      colors: {
        head: sysNpc.eyeColor || '#5a3a1e',
        jacket: '#323640',
        top: hexOf(sysNpc.mats.top),
        bottom: hexOf(sysNpc.mats.tights),
        shoes: hexOf(sysNpc.mats.shoe)
      },
      removed: { head: false, jacket: true, top: false, bottom: false, shoes: false }
    };
    NPC_MATS[sk] = sysNpc.mats;
  }
}

const SHIRT_ROUGH = 0.88;
const PANTS_ROUGH = 0.92;
const SHOE_ROUGH = 0.55;
const SOLE_ROUGH = 0.85;
const BODY_ROUGH = 0.68;
const SOLE_COLOR = '#d9d5cb';

function currentCustom() {
  const t = PLAYER_CUSTOM.target;
  return t === 'player' ? PLAYER_CUSTOM : NPC_CUSTOM[t];
}

function applyPlayerCustom() {
  const sk = skinMat.color;
  const rem = PLAYER_CUSTOM.removed;
  const col = PLAYER_CUSTOM.colors;

  // Top (shirt)
  if (rem.top) {
    shirtMat.color.copy(sk);
    shirtMat.roughness = BODY_ROUGH;
  } else {
    shirtMat.color.set(col.top);
    shirtMat.roughness = SHIRT_ROUGH;
  }

  // Bottom (pants)
  if (rem.bottom) {
    jeansMat.color.copy(sk);
    jeansMat.roughness = BODY_ROUGH;
    // Show the hip part only when the pants are off.
    if (typeof hipPartPivot !== 'undefined') hipPartPivot.visible = true;
    if (typeof hipPartBase !== 'undefined') hipPartBase.visible = true;
    if (typeof hipBalls !== 'undefined') hipBalls.visible = true;
  } else {
    if (typeof hipPartPivot !== 'undefined') hipPartPivot.visible = false;
    if (typeof hipPartBase !== 'undefined') hipPartBase.visible = false;
    if (typeof hipBalls !== 'undefined') hipBalls.visible = false;
    jeansMat.color.set(col.bottom);
    jeansMat.roughness = PANTS_ROUGH;
  }

  // Shoes
  if (rem.shoes) {
    shoeMat.color.copy(sk);
    soleMat.color.copy(sk);
    shoeMat.roughness = BODY_ROUGH;
    soleMat.roughness = BODY_ROUGH;
  } else {
    shoeMat.color.set(col.shoes);
    soleMat.color.set(SOLE_COLOR);
    shoeMat.roughness = SHOE_ROUGH;
    soleMat.roughness = SOLE_ROUGH;
  }

  // Jacket (old physics jacket): recolor, or hide it when removed
  jacketMat.color.set(col.jacket);
  jacketSleeveMat.color.set(col.jacket);
  if (typeof jacketParts !== 'undefined') {
    const show = !rem.jacket;
    for (const m of jacketParts) m.visible = show;
  }
}

function applyNpcCustom(id) {
  const m = NPC_MATS[id];
  const st = NPC_CUSTOM[id];
  if (!m || !st) return;
  const sk = skinMat.color;
  const rem = st.removed;
  const col = st.colors;

  // Top
  if (rem.top) {
    m.top.color.copy(sk);
    m.top.roughness = BODY_ROUGH;
  } else {
    m.top.color.set(col.top);
    m.top.roughness = SHIRT_ROUGH;
  }

  // Bottom (tights / legs and waist band)
  if (rem.bottom) {
    m.tights.color.copy(sk);
    m.waist.color.copy(sk);
    m.tights.roughness = BODY_ROUGH;
    m.waist.roughness = BODY_ROUGH;
  } else {
    m.tights.color.set(col.bottom);
    m.waist.color.set(col.bottom);
    m.tights.roughness = PANTS_ROUGH;
    m.waist.roughness = PANTS_ROUGH;
  }

  // Shoes
  if (rem.shoes) {
    m.shoe.color.copy(sk);
    m.sole.color.copy(sk);
    m.shoe.roughness = BODY_ROUGH;
    m.sole.roughness = BODY_ROUGH;
  } else {
    m.shoe.color.set(col.shoes);
    m.sole.color.set(SOLE_COLOR);
    m.shoe.roughness = SHOE_ROUGH;
    m.sole.roughness = SOLE_ROUGH;
  }
}

// Changes the eye style and eye color of one character.
function applyEyesFor(targetId) {
  if (targetId === 'player') {
    // The player face has no eyes. Keep the player brows hidden.
    if (playerBrowL) playerBrowL.visible = false;
    if (playerBrowR) playerBrowR.visible = false;
    return;
  }
  let st = null, eyes = null, brows = null;
  if (targetId === 'chloe') { st = NPC_CUSTOM.chloe; eyes = [npcEyeL, npcEyeR]; brows = [npcBrowL, npcBrowR]; }
  else if (targetId === 'luna') { st = NPC_CUSTOM.luna; eyes = [npc2EyeL, npc2EyeR]; brows = [npc2BrowL, npc2BrowR]; }
  else if (targetId === 'mia') { st = NPC_CUSTOM.mia; eyes = [npc3EyeL, npc3EyeR]; brows = [npc3BrowL, npc3BrowR]; }
  if (!st && window.NPCSystem && window.NPCSystem.list) {
    const sysNpc = window.NPCSystem.list.find((s) => s.key === targetId);
    if (sysNpc) { st = NPC_CUSTOM[targetId]; eyes = sysNpc.eyes; brows = sysNpc.brows; }
  }
  if (!st || !eyes) return;
  const color = st.colors.head || '#8f8f8f';
  const ring = darkenHex(color, 0.72);
  for (const eye of eyes) applyEyeStyle(eye, st.eyes, color, ring);
  if (brows) {
    // The Half-lid eye picture already has a thin brow arc.
    const showBrows = !(getEyeStyle(st.eyes).brow);
    for (const b of brows) if (b) b.visible = showBrows;
  }
}

function applyCurrentCustom() {
  if (PLAYER_CUSTOM.target === 'player') applyPlayerCustom();
  else applyNpcCustom(PLAYER_CUSTOM.target);
  applyEyesFor(PLAYER_CUSTOM.target);
}

function stopCustomEvent(e) {
  e.stopPropagation();
}

// ---- Build "Who" tabs ----
function buildWhoUI() {
  if (!customWho) return;
  customWho.innerHTML = '';
  CUSTOM_TARGETS.forEach((t) => {
    const b = document.createElement('button');
    b.className = 'custom-item';
    b.textContent = t.label;
    b.dataset.target = t.id;
    b.addEventListener('pointerdown', stopCustomEvent);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      PLAYER_CUSTOM.target = t.id;
      renderCustomUI();
    });
    customWho.appendChild(b);
  });
}

// ---- Build part tabs ----
function buildCustomUI() {
  if (customParts) {
    CUSTOM_PARTS.forEach((p) => {
      const b = document.createElement('button');
      b.className = 'custom-tab';
      b.textContent = p.label;
      b.dataset.part = p.id;
      b.addEventListener('pointerdown', stopCustomEvent);
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        currentCustom().part = p.id;
        renderCustomUI();
      });
      customParts.appendChild(b);
    });
  }
  buildWhoUI();
  renderCustomUI();
}

// ---- Draw the selected part ----
function renderCustomUI() {
  const st = currentCustom();
  const isPlayer = PLAYER_CUSTOM.target === 'player';
  // The player has no eyes, so the Head tab (eye styles) is hidden for the player.
  if (isPlayer && st.part === 'head') st.part = 'top';
  const def = CUSTOM_PARTS.find((p) => p.id === st.part) || CUSTOM_PARTS[0];
  const id = def.id;
  const hasItems = def.items.length > 0 && (isPlayer || id !== 'jacket');

  if (customWho) {
    customWho.querySelectorAll('.custom-item').forEach((b) => {
      b.classList.toggle('sel', b.dataset.target === PLAYER_CUSTOM.target);
    });
  }

  if (customParts) {
    customParts.querySelectorAll('.custom-tab').forEach((b) => {
      const hideTab = isPlayer ? (b.dataset.part === 'head') : (b.dataset.part === 'jacket');
      b.style.display = hideTab ? 'none' : '';
      b.classList.toggle('sel', b.dataset.part === id);
    });
  }

  if (customItemRow) customItemRow.style.display = hasItems ? '' : 'none';
  if (customColorRow) customColorRow.style.display = hasItems ? '' : 'none';
  if (customRemoveBtn) customRemoveBtn.style.display = (hasItems && id !== 'head') ? '' : 'none';
  if (customEmpty) customEmpty.style.display = hasItems ? 'none' : '';
  if (customItemLabel) customItemLabel.textContent = id === 'head' ? 'Eyes' : 'Clothes';
  if (customColorLabel) customColorLabel.textContent = 'Color';

  if (!hasItems) return;

  // Clothes list for this part, or eye styles for the Head part
  if (customItems) {
    customItems.innerHTML = '';
    def.items.forEach((name, i) => {
      const b = document.createElement('button');
      b.className = 'custom-item';
      b.textContent = name;
      if (id === 'head' ? st.eyes === EYE_STYLES[i].id : st.items[id] === i) b.classList.add('sel');
      b.addEventListener('pointerdown', stopCustomEvent);
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (id === 'head') {
          st.eyes = EYE_STYLES[i].id;
          applyCurrentCustom();
        } else {
          st.items[id] = i;
        }
        renderCustomUI();
      });
      customItems.appendChild(b);
    });
  }

  // Color swatches for this part
  if (customColors) {
    customColors.innerHTML = '';
    def.colors.forEach((color) => {
      const b = document.createElement('button');
      b.style.background = color;
      b.dataset.color = color;
      if (st.colors[id].toLowerCase() === color.toLowerCase()) {
        b.classList.add('sel');
      }
      b.addEventListener('pointerdown', stopCustomEvent);
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        st.colors[id] = color;
        applyCurrentCustom();
        renderCustomUI();
      });
      customColors.appendChild(b);
    });
  }

  // Remove / wear button for this part
  if (customRemoveBtn) {
    const isRemoved = !!st.removed[id];
    customRemoveBtn.textContent = (isRemoved ? 'Wear ' : 'Remove ') + def.label;
    customRemoveBtn.classList.toggle('on', isRemoved);
  }
}

if (customRemoveBtn) {
  customRemoveBtn.addEventListener('pointerdown', stopCustomEvent);
  customRemoveBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const st = currentCustom();
    const id = st.part;
    if (id === 'head') return;
    if (PLAYER_CUSTOM.target !== 'player' && id === 'jacket') return;
    st.removed[id] = !st.removed[id];
    applyCurrentCustom();
    renderCustomUI();
  });
}

// ---- Front view camera ----
// Wrap the game camera: when the menu is open, blend to a front view of the target.
const _customOrigPlaceCamera = placeCamera;
const _customPos = new THREE.Vector3();
const _customLook = new THREE.Vector3();
let customCamBlend = 0;
let customCamLast = performance.now();

function customTargetObj() {
  switch (PLAYER_CUSTOM.target) {
    case 'chloe': return npc;
    case 'luna': return npc2;
    case 'mia': return npc3;
    default: {
      if (window.NPCSystem && window.NPCSystem.list) {
        const sysNpc = window.NPCSystem.list.find((s) => s.key === PLAYER_CUSTOM.target);
        if (sysNpc) return sysNpc.root;
      }
      return player;
    }
  }
}

placeCamera = function () {
  _customOrigPlaceCamera();

  const now = performance.now();
  const dt = Math.min((now - customCamLast) / 1000, 0.05);
  customCamLast = now;

  const target = PLAYER_CUSTOM.active ? 1 : 0;
  const speed = 6;
  customCamBlend += (target - customCamBlend) * (1 - Math.exp(-dt * speed));
  if (Math.abs(customCamBlend - target) < 0.002) customCamBlend = target;
  if (customCamBlend <= 0.001) return;

  const t = smoothstep(0, 1, customCamBlend);
  const obj = customTargetObj();
  const yaw = obj.rotation.y;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);

  const tanHalfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const dist = THREE.MathUtils.clamp(1.15 / tanHalfV, 2.1, 3.8);

  const px = obj.position.x;
  const pz = obj.position.z;

  // Camera stands in front of the target and looks back at the body
  _customPos.set(px + fx * dist, 1.05, pz + fz * dist);
  _customLook.set(px, 0.92, pz);

  camera.position.lerp(_customPos, t);
  camera.lookAt(_customLook);
};

function openPlayerCustom() {
  PLAYER_CUSTOM.active = true;
  if (customPanel) customPanel.classList.add('open');
  if (customBtn) customBtn.classList.add('active');
}

function closePlayerCustom() {
  PLAYER_CUSTOM.active = false;
  if (customPanel) customPanel.classList.remove('open');
  if (customBtn) customBtn.classList.remove('active');
}

if (customBtn) {
  customBtn.addEventListener('pointerdown', stopCustomEvent);
  customBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (PLAYER_CUSTOM.active) closePlayerCustom();
    else openPlayerCustom();
  });
}

if (closeCustomBtn) {
  closeCustomBtn.addEventListener('pointerdown', stopCustomEvent);
  closeCustomBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closePlayerCustom();
  });
}

if (customPanel) {
  customPanel.addEventListener('pointerdown', stopCustomEvent);
  customPanel.addEventListener('click', stopCustomEvent);
}

buildCustomUI();
applyPlayerCustom();
applyNpcCustom('chloe');
applyNpcCustom('luna');
applyNpcCustom('mia');
applyEyesFor('player');
applyEyesFor('chloe');
applyEyesFor('luna');
applyEyesFor('mia');
if (window.NPCSystem && window.NPCSystem.list) {
  for (const sysNpc of window.NPCSystem.list) {
    applyNpcCustom(sysNpc.key);
    applyEyesFor(sysNpc.key);
  }
}
window.PlayerCustomize = PLAYER_CUSTOM;
window.NpcCustomize = NPC_CUSTOM;
