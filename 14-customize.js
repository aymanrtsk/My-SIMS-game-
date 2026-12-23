// ============ PLAYER CHARACTER CUSTOMIZATION ============
// Button in the corner: opens a menu and moves the camera to the player's front view.
// Parts: Head, Jacket, Top, Bottom, Shoes.
// Each part has a clothes list, color swatches and its own Remove button.
const customBtn = document.getElementById('customBtn');
const customPanel = document.getElementById('customPanel');
const closeCustomBtn = document.getElementById('closeCustomBtn');
const customParts = document.getElementById('customParts');
const customItemRow = document.getElementById('customItemRow');
const customItems = document.getElementById('customItems');
const customColorRow = document.getElementById('customColorRow');
const customColors = document.getElementById('customColors');
const customEmpty = document.getElementById('customEmpty');
const customRemoveBtn = document.getElementById('customRemoveBtn');

// Clothes list and colors for each part. Head has no items yet.
const CUSTOM_PARTS = [
  { id: 'head', label: 'Head', items: [], colors: [] },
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

const PLAYER_CUSTOM = {
  active: false,
  part: 'top',
  items: { jacket: 0, top: 0, bottom: 0, shoes: 0 },
  colors: { jacket: '#323640', top: '#3f6fb5', bottom: '#2e3a52', shoes: '#1d2028' },
  removed: { head: false, jacket: false, top: false, bottom: false, shoes: false }
};

const SHIRT_ROUGH = 0.88;
const PANTS_ROUGH = 0.92;
const SHOE_ROUGH = 0.55;
const SOLE_ROUGH = 0.85;
const BODY_ROUGH = 0.68;
const SOLE_COLOR = '#d9d5cb';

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
  } else {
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

function stopCustomEvent(e) {
  e.stopPropagation();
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
        PLAYER_CUSTOM.part = p.id;
        renderCustomUI();
      });
      customParts.appendChild(b);
    });
  }
  renderCustomUI();
}

// ---- Draw the selected part ----
function renderCustomUI() {
  const def = CUSTOM_PARTS.find((p) => p.id === PLAYER_CUSTOM.part) || CUSTOM_PARTS[0];
  const id = def.id;
  const hasItems = def.items.length > 0;

  if (customParts) {
    customParts.querySelectorAll('.custom-tab').forEach((b) => {
      b.classList.toggle('sel', b.dataset.part === id);
    });
  }

  if (customItemRow) customItemRow.style.display = hasItems ? '' : 'none';
  if (customColorRow) customColorRow.style.display = hasItems ? '' : 'none';
  if (customRemoveBtn) customRemoveBtn.style.display = hasItems ? '' : 'none';
  if (customEmpty) customEmpty.style.display = hasItems ? 'none' : '';

  if (!hasItems) return;

  // Clothes list for this part
  if (customItems) {
    customItems.innerHTML = '';
    def.items.forEach((name, i) => {
      const b = document.createElement('button');
      b.className = 'custom-item';
      b.textContent = name;
      if (PLAYER_CUSTOM.items[id] === i) b.classList.add('sel');
      b.addEventListener('pointerdown', stopCustomEvent);
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        PLAYER_CUSTOM.items[id] = i;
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
      if (PLAYER_CUSTOM.colors[id].toLowerCase() === color.toLowerCase()) {
        b.classList.add('sel');
      }
      b.addEventListener('pointerdown', stopCustomEvent);
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        PLAYER_CUSTOM.colors[id] = color;
        applyPlayerCustom();
        renderCustomUI();
      });
      customColors.appendChild(b);
    });
  }

  // Remove / wear button for this part
  if (customRemoveBtn) {
    const isRemoved = !!PLAYER_CUSTOM.removed[id];
    customRemoveBtn.textContent = (isRemoved ? 'Wear ' : 'Remove ') + def.label;
    customRemoveBtn.classList.toggle('on', isRemoved);
  }
}

if (customRemoveBtn) {
  customRemoveBtn.addEventListener('pointerdown', stopCustomEvent);
  customRemoveBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const id = PLAYER_CUSTOM.part;
    if (id === 'head') return;
    PLAYER_CUSTOM.removed[id] = !PLAYER_CUSTOM.removed[id];
    applyPlayerCustom();
    renderCustomUI();
  });
}

// ---- Front view camera ----
// Wrap the game camera: when the menu is open, blend to a front view of the player.
const _customOrigPlaceCamera = placeCamera;
const _customPos = new THREE.Vector3();
const _customLook = new THREE.Vector3();
let customCamBlend = 0;
let customCamLast = performance.now();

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
  const yaw = player.rotation.y;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);

  const tanHalfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const dist = THREE.MathUtils.clamp(1.15 / tanHalfV, 2.1, 3.8);

  const px = player.position.x;
  const pz = player.position.z;

  // Camera stands in front of the player and looks back at him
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
window.PlayerCustomize = PLAYER_CUSTOM;
