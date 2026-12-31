// ============ SHARED MATERIALS ============
const skinMat      = new THREE.MeshStandardMaterial({ color: 0xe6b690, roughness: 0.68 });
const noseShadeMat = new THREE.MeshStandardMaterial({ color: 0xd39b74, roughness: 0.75 });
const innerSkinMat = new THREE.MeshStandardMaterial({ color: 0xc98d66, roughness: 0.78 });
const blushMat     = new THREE.MeshBasicMaterial({ color: 0xe57e73, transparent: true, opacity: 0.26, depthWrite: false });

const shirtMat     = new THREE.MeshStandardMaterial({ color: 0x3f6fb5, roughness: 0.88 });
const jeansMat     = new THREE.MeshStandardMaterial({ color: 0x2e3a52, roughness: 0.92 });
const shoeMat      = new THREE.MeshStandardMaterial({ color: 0x1d2028, roughness: 0.55 });
const soleMat      = new THREE.MeshStandardMaterial({ color: 0xd9d5cb, roughness: 0.85 });

const lipMat       = new THREE.MeshStandardMaterial({ color: 0xcf7d73, roughness: 0.45 });
const mouthMat     = new THREE.MeshStandardMaterial({ color: 0x7c3b35, roughness: 0.55 });
const browMat      = new THREE.MeshStandardMaterial({ color: 0x3b2516, roughness: 0.75 });

const hairMat = new THREE.MeshStandardMaterial({
  color: 0x6b4429,
  roughness: 0.62,
  metalness: 0.0,
  vertexColors: true,
  side: THREE.DoubleSide
});

const scleraMat    = new THREE.MeshStandardMaterial({ color: 0xf7f5f0, roughness: 0.22 });
const irisMat      = new THREE.MeshStandardMaterial({ color: 0x6b4322, roughness: 0.25 });
const irisRingMat  = new THREE.MeshStandardMaterial({ color: 0x2b180c, roughness: 0.30 });
const pupilMat     = new THREE.MeshStandardMaterial({ color: 0x0d0907, roughness: 0.20 });
const glintMat     = new THREE.MeshBasicMaterial({ color: 0xffffff });

// ============ FEMALE BODY TYPES ============
// Three female body types: adult (Chloe), teen (Luna), child (Mia).
// scale sets the total height. headScale makes a child head bigger.
// limb thickens arms and legs. torso thickens the torso profile.
const FEMALE_BODY_TYPES = {
  adult: { scale: 0.92, headScale: 1.04, limb: 1.15, torso: 1.10 },
  teen:  { scale: 0.87, headScale: 1.06, limb: 1.26, torso: 1.18 },
  child: { scale: 0.54, headScale: 1.36, limb: 1.45, torso: 1.34 }
};

// ============ GEOMETRY HELPERS ============
function makeLimbGeo(rTop, rBottom, length, segs = 16) {
  const pts = [];
  const capSteps = 6;

  for (let i = 0; i <= capSteps; i++) {
    const a = (i / capSteps) * Math.PI / 2;
    const r = rBottom * Math.sin(a);
    const y = -length - rBottom * Math.cos(a);
    pts.push(new THREE.Vector2(Math.max(r, 0.0001), y));
  }
  const shaftSteps = 6;
  for (let i = 1; i <= shaftSteps; i++) {
    const t = i / shaftSteps;
    const r = rBottom + (rTop - rBottom) * t;
    const y = -length + length * t;
    pts.push(new THREE.Vector2(r, y));
  }
  for (let i = 1; i <= capSteps; i++) {
    const a = (i / capSteps) * Math.PI / 2;
    const r = rTop * Math.cos(a);
    const y = rTop * Math.sin(a);
    pts.push(new THREE.Vector2(Math.max(r, 0.0001), y));
  }
  return new THREE.LatheGeometry(pts, segs);
}

function makeProfileGeo(points, segs = 26) {
  const pts = points.map(p => new THREE.Vector2(Math.max(p[0], 0.0001), p[1]));
  return new THREE.LatheGeometry(pts, segs);
}

function addMesh(parent, geo, mat, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  parent.add(m);
  return m;
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function sampleKeys(keys, x) {
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (x <= keys[i + 1][0]) {
      const t = (x - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
      const s = t * t * (3 - 2 * t);
      return keys[i][1] + (keys[i + 1][1] - keys[i][1]) * s;
    }
  }
  return keys[keys.length - 1][1];
}

// ============ SCULPTED HEAD GEOMETRY ============
function createSculptedHeadGeometry(jawTaper = 0.22, xScale = 0.96, yScale = 1.03, zScale = 0.97) {
  const R = 0.18;
  const geo = new THREE.SphereGeometry(R, 64, 48);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const nx = x / R;
    const ny = y / R;
    const nz = z / R;

    // Round cute proportions
    x *= xScale;
    y *= yScale;
    z *= zScale;

    // Soft jaw taper (gentle, keeps round cheeks)
    if (ny < 0.08) {
      const t = smoothstep(0.08, -0.90, ny);
      x *= 1 - jawTaper * 0.75 * t * t;

      if (nz > 0) {
        const chinFwd = smoothstep(0.35, 0.85, nz);
        z += 0.004 * t * t * chinFwd;
      } else {
        const backTaper = smoothstep(-0.20, -0.95, ny);
        z *= 1 - 0.06 * backTaper;
      }
    }

    // Soft puffy cheeks
    const cheekY = smoothstep(0.08, -0.12, ny) * smoothstep(-0.45, -0.18, ny);
    const cheekX = smoothstep(0.20, 0.48, Math.abs(nx)) * smoothstep(0.78, 0.50, Math.abs(nx));
    const cheekZ = smoothstep(0.18, 0.52, nz);
    const cheek = cheekY * cheekX * cheekZ;
    if (cheek > 0) {
      x += Math.sign(x) * 0.004 * cheek;
      z += 0.004 * cheek;
    }

    // Very subtle brow
    const browY = Math.exp(-Math.pow((ny - 0.28) / 0.14, 2));
    const browX = smoothstep(0.70, 0.18, Math.abs(nx));
    const browZ = smoothstep(0.35, 0.75, nz);
    z += 0.002 * browY * browX * browZ;

    // Shallow eye sockets
    for (const side of [-1, 1]) {
      const ex = (nx - side * 0.33) / 0.17;
      const ey = (ny - 0.06) / 0.13;
      const ed = ex * ex + ey * ey;
      if (ed < 2.0 && nz > 0.35) {
        const dip = Math.exp(-ed * 1.5) * smoothstep(0.35, 0.80, nz);
        z -= 0.0025 * dip;
      }
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

// ============ FLAT MOUTH PICTURE ============
// Draws a flat mouth on a canvas. style: 'male' or 'female'.
// open: true draws the mouth a little open.
function makeMouthTexture(style, open) {
  const male = (style === 'male');
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const g = cv.getContext('2d');
  const cx = 128;

  // Lip shape numbers for the closed mouth.
  // top: curve between the lips. b1/b2: bottom of the lower lip.
  // u1/u2/uc: top of the upper lip. line: depth of the closed mouth line.
  const lip = male
    ? { top: 73, b1: 95, b2: 105, u1: 42, u2: 39, uc: 52, line: 76, lw: 4.2 }
    : { top: 78, b1: 108, b2: 121, u1: 34, u2: 30, uc: 48, line: 85, lw: 5 };
  const col = male
    ? { lo0: '#cf8f88', lo1: '#c27c77', lo2: '#ad6c69', up0: '#b4706e', up1: '#c3857e',
        line: '#5c2d30', shine: 0.22, shadow: 0.12 }
    : { lo0: '#e39a97', lo1: '#dd8489', lo2: '#c96a74', up0: '#cf7179', up1: '#dd8a8c',
        line: '#6b323a', shine: 0.55, shadow: 0.18 };

  if (open) {
    // Wide open mouth in an O shape.
    const cy = 66;
    const orx = male ? 57 : 60;
    const ory = male ? 46 : 50;
    const irx = male ? 39 : 39;
    const iry = male ? 31 : 32;

    // Soft shadow under the lips.
    const shY = cy + ory + 2;
    const sh = g.createRadialGradient(cx, shY, 4, cx, shY, 60);
    sh.addColorStop(0, 'rgba(120, 70, 60, ' + col.shadow + ')');
    sh.addColorStop(1, 'rgba(120, 70, 60, 0)');
    g.save();
    g.translate(cx, shY);
    g.scale(1, 0.32);
    g.translate(-cx, -shY);
    g.fillStyle = sh;
    g.beginPath();
    g.arc(cx, shY, 60, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // Lip ring.
    const lg = g.createLinearGradient(0, cy - ory, 0, cy + ory);
    lg.addColorStop(0, col.up0);
    lg.addColorStop(0.35, col.up1);
    lg.addColorStop(0.55, col.lo0);
    lg.addColorStop(0.8, col.lo1);
    lg.addColorStop(1, col.lo2);
    g.fillStyle = lg;
    g.beginPath();
    g.ellipse(cx, cy, orx, ory, 0, 0, Math.PI * 2);
    g.fill();

    // Inside of the mouth.
    g.save();
    g.beginPath();
    g.ellipse(cx, cy, irx, iry, 0, 0, Math.PI * 2);
    g.clip();
    const ig = g.createLinearGradient(0, cy - iry, 0, cy + iry);
    ig.addColorStop(0, '#3a171d');
    ig.addColorStop(1, '#70333a');
    g.fillStyle = ig;
    g.fillRect(cx - irx - 2, cy - iry - 2, irx * 2 + 4, iry * 2 + 4);
    // Teeth at the top.
    g.fillStyle = '#f3ede6';
    g.fillRect(cx - 30, cy - iry - 2, 60, 16);
    g.fillStyle = 'rgba(0, 0, 0, 0.14)';
    g.fillRect(cx - 30, cy - iry + 12, 60, 3);
    // Tongue at the bottom.
    g.fillStyle = '#c45f68';
    g.beginPath();
    g.ellipse(cx, cy + iry + 2, 26, 15, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // Dark edge around the opening.
    g.beginPath();
    g.ellipse(cx, cy, irx, iry, 0, 0, Math.PI * 2);
    g.lineWidth = 2.4;
    g.strokeStyle = '#4a2026';
    g.stroke();

    // Soft shine on the lower lip.
    g.save();
    g.translate(cx - 6, cy + ory - 10);
    g.rotate(-0.05);
    g.scale(1, 0.32);
    const hg = g.createRadialGradient(0, 0, 2, 0, 0, 34);
    hg.addColorStop(0, 'rgba(255, 240, 238, ' + col.shine + ')');
    hg.addColorStop(1, 'rgba(255, 240, 238, 0)');
    g.fillStyle = hg;
    g.beginPath();
    g.arc(0, 0, 34, 0, Math.PI * 2);
    g.fill();
    g.restore();

    const otex = new THREE.CanvasTexture(cv);
    if ('colorSpace' in otex) otex.colorSpace = THREE.SRGBColorSpace;
    otex.anisotropy = 4;
    return otex;
  }

  // Soft shadow under the lower lip.
  const shY = lip.b2 - 21;
  const sh = g.createRadialGradient(cx, shY, 4, cx, shY, 70);
  sh.addColorStop(0, 'rgba(120, 70, 60, ' + col.shadow + ')');
  sh.addColorStop(1, 'rgba(120, 70, 60, 0)');
  g.save();
  g.translate(cx, shY);
  g.scale(1, 0.32);
  g.translate(-cx, -shY);
  g.fillStyle = sh;
  g.beginPath();
  g.arc(cx, shY, 70, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Lower lip.
  g.beginPath();
  g.moveTo(26, 60);
  g.quadraticCurveTo(cx, lip.top, 230, 60);
  g.bezierCurveTo(214, lip.b1, 170, lip.b2, cx, lip.b2);
  g.bezierCurveTo(86, lip.b2, 42, lip.b1, 26, 60);
  g.closePath();
  const lgr = g.createLinearGradient(0, lip.top - 12, 0, lip.b2);
  lgr.addColorStop(0, col.lo0);
  lgr.addColorStop(0.45, col.lo1);
  lgr.addColorStop(1, col.lo2);
  g.fillStyle = lgr;
  g.fill();

  // Upper lip with a soft cupid's bow.
  g.beginPath();
  g.moveTo(26, 60);
  g.bezierCurveTo(58, lip.u1, 102, lip.u2, cx, lip.uc);
  g.bezierCurveTo(154, lip.u2, 198, lip.u1, 230, 60);
  g.quadraticCurveTo(cx, lip.top, 26, 60);
  g.closePath();
  const ug = g.createLinearGradient(0, lip.u2 - 2, 0, lip.top);
  ug.addColorStop(0, col.up0);
  ug.addColorStop(1, col.up1);
  g.fillStyle = ug;
  g.fill();

  // Soft shine on the lower lip.
  const hiY = (lip.top + lip.b2) / 2 + 14;
  g.save();
  g.translate(116, hiY);
  g.rotate(-0.05);
  g.scale(1, 0.30);
  const hg = g.createRadialGradient(0, 0, 2, 0, 0, 46);
  hg.addColorStop(0, 'rgba(255, 240, 238, ' + col.shine + ')');
  hg.addColorStop(1, 'rgba(255, 240, 238, 0)');
  g.fillStyle = hg;
  g.beginPath();
  g.arc(0, 0, 46, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Closed mouth line, slightly turned up at the corners.
  g.beginPath();
  g.moveTo(24, 58);
  g.quadraticCurveTo(cx, lip.line, 232, 58);
  g.lineWidth = lip.lw;
  g.lineCap = 'round';
  g.strokeStyle = col.line;
  g.stroke();

  const tex = new THREE.CanvasTexture(cv);
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Flat mouth picture bent to follow the face. Returns a mesh.
function createFlatMouth(style, width, height, yCenter, open) {
  // Female lips are a little bigger. The open mouth is bigger still.
  if (style === 'female') {
    const k = open ? 1.36 : 1.12;
    width *= k; height *= k;
  }
  const tex = makeMouthTexture(style, open);
  const geo = new THREE.PlaneGeometry(width, height, 12, 8);
  const mp = geo.attributes.position;
  const hr = 0.18;
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i);
    const y = mp.getY(i) + yCenter;
    const nx = x / (hr * 0.96);
    const ny = y / (hr * 1.03);
    const k = Math.max(0, 1 - nx * nx - ny * ny);
    mp.setZ(i, hr * 0.97 * Math.sqrt(k) + 0.0022);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    roughness: 0.55,
    metalness: 0.0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = yCenter;
  mesh.renderOrder = 2;
  return mesh;
}

// ============ FLAT EYE AND EYEBROW PICTURES ============
// Small color helper: mixes two hex color strings. t = 0 gives a, t = 1 gives b.
function mixHexColor(a, b, t) {
  const na = parseInt(a.slice(1), 16), nb = parseInt(b.slice(1), 16);
  const ar = (na >> 16) & 255, ag = (na >> 8) & 255, ab = na & 255;
  const br = (nb >> 16) & 255, bg = (nb >> 8) & 255, bb = nb & 255;
  return 'rgb(' + Math.round(ar + (br - ar) * t) + ', ' +
                 Math.round(ag + (bg - ag) * t) + ', ' +
                 Math.round(ab + (bb - ab) * t) + ')';
}

// Darkens a hex color by t (0 to 1). Returns a hex color.
function darkenHex(hex, t) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * (1 - t));
  const g = Math.round(((n >> 8) & 255) * (1 - t));
  const b = Math.round((n & 255) * (1 - t));
  const h = (v) => ('0' + v.toString(16)).slice(-2);
  return '#' + h(r) + h(g) + h(b);
}

// Eye styles. Each style has its own shape, lids and iris, so they look fully different.
// iris: 'flat' means the iris is drawn inside the eye picture.
// iris: 'move' means the iris is a separate layer, so the pupil can move.
// brow: true means the picture already has a thin brow arc.
const EYE_STYLES = [
  { id: 'half',  label: 'Half-lid', w: 0.096, h: 0.088, iris: 'flat', brow: true }
];

function getEyeStyle(id) {
  for (let i = 0; i < EYE_STYLES.length; i++) {
    if (EYE_STYLES[i].id === id) return EYE_STYLES[i];
  }
  return EYE_STYLES[0];
}

// Draws a 4-point star shine on an iris picture.
function drawStarShine(g, x, y, rOut, rIn) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = (i % 2 === 0) ? rOut : rIn;
    const a = -Math.PI / 2 + i * Math.PI / 4;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
}

// Draws a flat eye picture on a canvas. styleId: 'half', 'anime', 'round', 'sharp', 'sleepy' or 'sparkle'.
// closed: true draws a shut eye. flip mirrors the picture for the other side.
// For styles with iris: 'move', the iris is a separate picture (makeIrisTexture).
function makeEyeTexture(styleId, irisColor, ringColor, closed, flip) {
  const def = getEyeStyle(styleId);
  const id = def.id;
  const col = irisColor || '#6b4322';
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 192;
  const g = cv.getContext('2d');
  if (flip) { g.translate(256, 0); g.scale(-1, 1); }
  const lashCol = '#120b08';
  const finish = () => {
    const tex = new THREE.CanvasTexture(cv);
    if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };
  // Thin arc above the Half-lid eye, like a brow line. It stays in the shut picture too.
  const lidCrease = () => {
    g.lineCap = 'round';
    g.strokeStyle = lashCol;
    g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(24, 62);
    g.bezierCurveTo(78, 28, 176, 20, 236, 52);
    g.stroke();
  };
  // Fills an eye-white shape with a soft cool shade under the upper lid.
  const fillWhite = (pathFn) => {
    pathFn();
    const wg = g.createLinearGradient(0, 30, 0, 176);
    wg.addColorStop(0, '#b9bfcd');
    wg.addColorStop(0.34, '#f2f1ef');
    wg.addColorStop(1, '#ffffff');
    g.fillStyle = wg;
    g.fill();
  };

  // ---------------- SHUT EYE PICTURES ----------------
  if (closed) {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = lashCol;
    if (id === 'half') {
      g.beginPath();
      g.moveTo(32, 92);
      g.quadraticCurveTo(128, 148, 224, 92);
      g.lineWidth = 9;
      g.stroke();
      lidCrease();
    } else if (id === 'sharp') {
      // Angled shut line with a small wing at the outer corner.
      g.beginPath();
      g.moveTo(26, 110);
      g.quadraticCurveTo(126, 134, 212, 90);
      g.lineTo(242, 70);
      g.lineWidth = 10;
      g.stroke();
    } else if (id === 'sleepy') {
      // Flat drooping shut line.
      g.beginPath();
      g.moveTo(24, 108);
      g.quadraticCurveTo(128, 148, 232, 104);
      g.lineWidth = 12;
      g.stroke();
      g.lineWidth = 6;
      g.beginPath(); g.moveTo(222, 110); g.lineTo(246, 96); g.stroke();
    } else if (id === 'round') {
      // Simple round shut curve with one short corner lash.
      g.beginPath();
      g.moveTo(28, 98);
      g.quadraticCurveTo(128, 154, 228, 98);
      g.lineWidth = 11;
      g.stroke();
      g.lineWidth = 6;
      g.beginPath(); g.moveTo(218, 108); g.lineTo(240, 92); g.stroke();
    } else {
      // Anime and Sparkle share the shut curve with lashes at the outer corner.
      g.beginPath();
      g.moveTo(32, 92);
      g.quadraticCurveTo(128, 148, 224, 92);
      g.lineWidth = 12;
      g.stroke();
      g.lineWidth = 6;
      g.beginPath(); g.moveTo(212, 104); g.lineTo(238, 82); g.stroke();
      g.beginPath(); g.moveTo(194, 116); g.lineTo(216, 100); g.stroke();
      g.lineWidth = 4.5;
      g.beginPath(); g.moveTo(62, 106); g.lineTo(44, 94); g.stroke();
    }
    return finish();
  }

  // ---------------- OPEN EYE PICTURES ----------------
  if (id === 'half') {
    // Half-lidded eye, like the reference image. One flat picture, no moving parts.
    const lidPath = () => {
      g.beginPath();
      g.moveTo(14, 128);
      g.bezierCurveTo(70, 62, 186, 50, 242, 118);
      g.bezierCurveTo(206, 152, 70, 158, 14, 128);
      g.closePath();
    };
    lidPath();
    const mwg = g.createLinearGradient(0, 70, 0, 150);
    mwg.addColorStop(0, '#c6c6c6');
    mwg.addColorStop(0.4, '#f0efed');
    mwg.addColorStop(1, '#fbfbfa');
    g.fillStyle = mwg;
    g.fill();
    // Round iris with a dark outline, drawn inside the eye.
    // The picture is wider on the face than on the canvas, so the circle is an ellipse here.
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(128, 113, 33.5, 27, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#161616';
    g.lineWidth = 4.5;
    g.stroke();
    // Thick upper lash line.
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = lashCol;
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(14, 128);
    g.bezierCurveTo(70, 62, 186, 50, 242, 118);
    g.stroke();
    // Small lower lid line.
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(72, 150);
    g.quadraticCurveTo(128, 160, 184, 148);
    g.stroke();
    lidCrease();
    return finish();
  }

  if (id === 'anime') {
    // Tall anime eye. The iris is a separate moving layer.
    const eyePath = () => {
      g.beginPath();
      g.moveTo(16, 108);
      g.bezierCurveTo(56, 26, 176, 8, 242, 98);
      g.bezierCurveTo(198, 184, 66, 190, 16, 108);
      g.closePath();
    };
    fillWhite(eyePath);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = lashCol;
    g.lineWidth = 13;
    g.beginPath();
    g.moveTo(16, 108);
    g.bezierCurveTo(56, 26, 176, 8, 242, 98);
    g.stroke();
    // Long lashes at the outer corner.
    g.lineWidth = 7;
    g.beginPath(); g.moveTo(230, 82); g.lineTo(254, 44); g.stroke();
    g.lineWidth = 5.5;
    g.beginPath(); g.moveTo(214, 94); g.lineTo(244, 70); g.stroke();
    g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(196, 100); g.lineTo(226, 92); g.stroke();
    // Thin lower lash line.
    g.strokeStyle = 'rgba(60, 38, 28, 0.55)';
    g.lineWidth = 3.6;
    g.beginPath();
    g.moveTo(58, 148);
    g.bezierCurveTo(96, 168, 164, 164, 202, 138);
    g.stroke();
    return finish();
  }

  if (id === 'round') {
    // Big round wide-open eye. The iris is a separate moving layer.
    const eyePath = () => {
      g.beginPath();
      g.moveTo(16, 108);
      g.bezierCurveTo(56, 18, 198, 16, 244, 106);
      g.bezierCurveTo(202, 184, 58, 184, 16, 108);
      g.closePath();
    };
    fillWhite(eyePath);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = lashCol;
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(16, 108);
    g.bezierCurveTo(56, 18, 198, 16, 244, 106);
    g.stroke();
    // One short corner lash.
    g.lineWidth = 6;
    g.beginPath(); g.moveTo(232, 86); g.lineTo(252, 62); g.stroke();
    // Thin lower lash line.
    g.strokeStyle = 'rgba(60, 38, 28, 0.5)';
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(56, 146);
    g.bezierCurveTo(96, 172, 166, 170, 206, 142);
    g.stroke();
    return finish();
  }

  if (id === 'sharp') {
    // Sharp cat-like eye with a slit pupil. One flat picture.
    const eyePath = () => {
      g.beginPath();
      g.moveTo(20, 128);
      g.bezierCurveTo(74, 44, 176, 24, 246, 74);
      g.bezierCurveTo(200, 138, 86, 156, 20, 128);
      g.closePath();
    };
    fillWhite(eyePath);
    // Iris with a vertical slit pupil.
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(126, 100, 26, 30, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#161616';
    g.lineWidth = 4.5;
    g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, 0.22)';
    g.beginPath();
    g.ellipse(126, 110, 16, 14, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#0c0807';
    g.beginPath();
    g.ellipse(126, 100, 6.5, 21, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(114, 84, 6.5, 5.5, -0.4, 0, Math.PI * 2);
    g.fill();
    // Slanted upper lash with an outer wing.
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = lashCol;
    g.lineWidth = 11;
    g.beginPath();
    g.moveTo(20, 128);
    g.bezierCurveTo(74, 44, 176, 24, 246, 74);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath(); g.moveTo(240, 78); g.lineTo(254, 56); g.stroke();
    // Thin lower lash line that sweeps up to the outer corner.
    g.strokeStyle = 'rgba(60, 38, 28, 0.5)';
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(52, 140);
    g.bezierCurveTo(96, 156, 168, 140, 204, 104);
    g.stroke();
    return finish();
  }

  if (id === 'sleepy') {
    // Droopy sleepy eye with a heavy lid and a small iris. One flat picture.
    const eyePath = () => {
      g.beginPath();
      g.moveTo(16, 116);
      g.bezierCurveTo(68, 86, 178, 84, 242, 108);
      g.bezierCurveTo(204, 168, 66, 170, 16, 116);
      g.closePath();
    };
    fillWhite(eyePath);
    // Small iris sits low in the opening.
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(130, 116, 30, 24, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#161616';
    g.lineWidth = 4.2;
    g.stroke();
    g.fillStyle = '#0c0807';
    g.beginPath();
    g.ellipse(130, 114, 12.5, 13, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(118, 104, 6, 4.5, -0.4, 0, Math.PI * 2);
    g.fill();
    // Heavy upper lid.
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = lashCol;
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(16, 116);
    g.bezierCurveTo(68, 86, 178, 84, 242, 108);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath(); g.moveTo(232, 102); g.lineTo(250, 84); g.stroke();
    // Short lower lid.
    g.strokeStyle = 'rgba(60, 38, 28, 0.5)';
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(72, 148);
    g.quadraticCurveTo(130, 164, 188, 146);
    g.stroke();
    return finish();
  }

  // Sparkle: big tall starry eye with long lashes. The iris is a separate moving layer.
  const eyePath = () => {
    g.beginPath();
    g.moveTo(14, 110);
    g.bezierCurveTo(52, 16, 186, 0, 248, 96);
    g.bezierCurveTo(206, 190, 58, 196, 14, 110);
    g.closePath();
  };
  fillWhite(eyePath);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = lashCol;
  g.lineWidth = 13;
  g.beginPath();
  g.moveTo(14, 110);
  g.bezierCurveTo(52, 16, 186, 0, 248, 96);
  g.stroke();
  // Big lashes at the outer corner.
  g.lineWidth = 8;
  g.beginPath(); g.moveTo(234, 80); g.lineTo(254, 36); g.stroke();
  g.lineWidth = 6;
  g.beginPath(); g.moveTo(216, 92); g.lineTo(248, 62); g.stroke();
  g.lineWidth = 5;
  g.beginPath(); g.moveTo(196, 98); g.lineTo(228, 88); g.stroke();
  // Thin lower lash line.
  g.strokeStyle = 'rgba(60, 38, 28, 0.55)';
  g.lineWidth = 3.6;
  g.beginPath();
  g.moveTo(56, 150);
  g.bezierCurveTo(96, 172, 168, 168, 206, 138);
  g.stroke();
  return finish();
}

// Draws the iris, pupil and shines on a canvas (transparent around the circle).
// shape: 'anime' (default), 'round' or 'star' (star-shaped shines).
function makeIrisTexture(irisColor, ringColor, shape) {
  const mode = shape || 'anime';
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const g = cv.getContext('2d');
  const cx = 64, cy = 64, R = 58;

  // Dark outer ring.
  g.fillStyle = ringColor;
  g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();

  // Iris body: dark at the top, bright at the bottom.
  const ig = g.createLinearGradient(0, cy - R, 0, cy + R);
  ig.addColorStop(0, mixHexColor(irisColor, '#000000', 0.52));
  ig.addColorStop(0.45, irisColor);
  ig.addColorStop(0.78, mixHexColor(irisColor, '#ffffff', 0.42));
  ig.addColorStop(1, mixHexColor(irisColor, '#ffffff', 0.66));
  g.fillStyle = ig;
  g.beginPath(); g.arc(cx, cy, R - 6, 0, Math.PI * 2); g.fill();

  if (mode === 'round') {
    // Round iris: light ring, big round pupil, round shines.
    g.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    g.lineWidth = 5;
    g.beginPath(); g.arc(cx, cy, R - 15, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#0c0807';
    g.beginPath(); g.ellipse(cx, cy, R * 0.52, R * 0.52, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(cx - 19, cy - 21, 15, 15, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx + 19, cy + 18, 7.5, 7.5, 0, 0, Math.PI * 2); g.fill();
  } else if (mode === 'star') {
    // Sparkle iris: bright ring, small pupil, two star shines.
    g.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    g.lineWidth = 5;
    g.beginPath(); g.arc(cx, cy, R - 15, 0.25, Math.PI - 0.25); g.stroke();
    g.fillStyle = '#0c0807';
    g.beginPath(); g.ellipse(cx, cy, R * 0.38, R * 0.46, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    drawStarShine(g, cx - 16, cy - 22, 25, 7);
    drawStarShine(g, cx + 20, cy + 19, 13, 4);
  } else {
    // Anime iris: bright ring at the bottom, tall pupil, oval shines.
    g.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    g.lineWidth = 5;
    g.beginPath(); g.arc(cx, cy, R - 16, 0.30, Math.PI - 0.30); g.stroke();
    g.fillStyle = '#0c0807';
    g.beginPath(); g.ellipse(cx, cy, R * 0.40, R * 0.50, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(cx - 21, cy - 23, 16, 12.5, -0.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx + 19, cy + 19, 7.5, 7.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.75)';
    g.beginPath(); g.ellipse(cx - 10, cy - 36, 6, 4.5, -0.3, 0, Math.PI * 2); g.fill();
  }

  const tex = new THREE.CanvasTexture(cv);
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Draws a flat eyebrow on a canvas. Thick at the inner end, thin at the tail.
function makeBrowTexture(style, color, flip) {
  const male = (style === 'male');
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 96;
  const g = cv.getContext('2d');
  if (flip) { g.translate(256, 0); g.scale(-1, 1); }
  g.fillStyle = color;
  g.beginPath();
  if (male) {
    g.moveTo(16, 56);
    g.bezierCurveTo(70, 26, 160, 24, 240, 44);
    g.bezierCurveTo(240, 48, 236, 50, 228, 52);
    g.bezierCurveTo(158, 50, 80, 54, 22, 72);
  } else {
    g.moveTo(16, 58);
    g.bezierCurveTo(76, 26, 164, 26, 242, 50);
    g.bezierCurveTo(240, 54, 234, 56, 226, 56);
    g.bezierCurveTo(160, 48, 82, 48, 22, 70);
  }
  g.closePath();
  g.fill();
  const tex = new THREE.CanvasTexture(cv);
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Flat face picture bent to follow the head. Returns a mesh.
// xCenter/yCenter: where the picture sits on the face. lift: small gap above the skin.
function createFaceImage(tex, width, height, xCenter, yCenter, lift, u0 = 0, u1 = 1, hr = 0.18, basic = false) {
  const geo = new THREE.PlaneGeometry(width, height, 20, 14);
  if (u0 !== 0 || u1 !== 1) {
    // Use only a part of the picture, from u0 to u1.
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, u0 + uv.getX(i) * (u1 - u0));
    }
  }
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + xCenter;
    const y = p.getY(i) + yCenter;
    const nx = x / (hr * 0.96);
    const ny = y / (hr * 1.03);
    const k = Math.max(0, 1 - nx * nx - ny * ny);
    p.setZ(i, hr * 0.97 * Math.sqrt(k) + lift);
  }
  geo.computeVertexNormals();
  const mat = basic
    ? new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      })
    : new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        roughness: 0.55,
        metalness: 0.0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(xCenter, yCenter, 0);
  mesh.renderOrder = 2;
  return mesh;
}

// Frees the geometry, material and picture of one face mesh.
function disposeFaceImage(mesh) {
  if (!mesh) return;
  if (mesh.geometry) mesh.geometry.dispose();
  if (mesh.material) {
    if (mesh.material.map) mesh.material.map.dispose();
    mesh.material.dispose();
  }
}

// Builds (or rebuilds) the pictures of one eye with a style.
// The eye object keeps the same eyeGroup, so the head does not change.
function buildFlatEye(eye, styleId, irisColor, ringColor) {
  const def = getEyeStyle(styleId);
  const grp = eye.eyeGroup;
  for (let i = grp.children.length - 1; i >= 0; i--) {
    const c = grp.children[i];
    grp.remove(c);
    if (c.isGroup) {
      for (let j = c.children.length - 1; j >= 0; j--) {
        disposeFaceImage(c.children[j]);
        c.remove(c.children[j]);
      }
    }
    disposeFaceImage(c);
  }
  const xCenter = eye.side * 0.060;
  const yc = eye.yCenter;
  const flip = (eye.side < 0);
  const openTex = makeEyeTexture(def.id, irisColor, ringColor, false, flip);
  const closedTex = makeEyeTexture(def.id, irisColor, ringColor, true, flip);
  const openMesh = createFaceImage(openTex, def.w, def.h, xCenter, yc, 0.0052);
  const closedMesh = createFaceImage(closedTex, def.w, def.h, xCenter, yc, 0.0052);
  closedMesh.visible = false;
  grp.add(openMesh);
  grp.add(closedMesh);
  eye.openMesh = openMesh;
  eye.closedMesh = closedMesh;
  eye.irisGroup = null;
  eye.irisMesh = null;
  eye.gazeX = 0;
  eye.gazeY = 0;
  if (def.iris === 'move') {
    // The iris sits on its own group. Turning the group moves the pupil over the eye white.
    const irisGroup = new THREE.Group();
    const irisW = def.irisW || 0.047;
    const irisMesh = createFaceImage(makeIrisTexture(irisColor, ringColor, def.irisShape), irisW, irisW, xCenter, yc - 0.0020, 0.0061);
    irisMesh.renderOrder = 3;
    irisGroup.add(irisMesh);
    grp.add(irisGroup);
    eye.irisGroup = irisGroup;
    eye.irisMesh = irisMesh;
    eye.gazeX = FLAT_EYE_GAZE_X;
    eye.gazeY = FLAT_EYE_GAZE_Y;
  }
  eye.styleId = def.id;
}

// Flat eye pictures. Returns { eyeGroup, openMesh, irisGroup, irisMesh, closedMesh, side, yCenter }.
// styleId: an id from EYE_STYLES.
function createFlatEye(styleId, irisColor, ringColor, side, yCenter) {
  const eye = {
    eyeGroup: new THREE.Group(),
    side: side < 0 ? -1 : 1,
    yCenter: (typeof yCenter === 'number') ? yCenter : 0.022,
    openMesh: null, irisGroup: null, irisMesh: null, closedMesh: null,
    gazeX: 0, gazeY: 0, styleId: null
  };
  buildFlatEye(eye, styleId, irisColor, ringColor);
  return eye;
}

// Changes the style and color of an eye that already exists.
function applyEyeStyle(eye, styleId, irisColor, ringColor) {
  if (!eye) return;
  buildFlatEye(eye, styleId, irisColor, ringColor);
}

// Shows the open or the shut eye picture.
function setFlatEyeClosed(eye, closed) {
  if (!eye) return;
  if (eye.openMesh) eye.openMesh.visible = !closed;
  if (eye.irisGroup) eye.irisGroup.visible = !closed;
  if (eye.closedMesh) eye.closedMesh.visible = closed;
}

// How far the iris turns around the head (radians). Positive gx looks to the
// character's left side, positive gy looks up. Range is about -1 to 1.
const FLAT_EYE_GAZE_X = 0.055;
const FLAT_EYE_GAZE_Y = 0.022;
function setFlatEyeGaze(eye, gx, gy) {
  if (!eye || !eye.irisGroup) return;
  eye.irisGroup.rotation.y = gx * eye.gazeX;
  eye.irisGroup.rotation.x = -gy * eye.gazeY;
}

// Flat eyebrow picture. Returns a mesh.
function createFlatBrow(style, color, side) {
  const xCenter = side * 0.060;
  const yCenter = 0.069;
  const w = 0.100;
  const h = w * (96 / 256);
  const tex = makeBrowTexture(style, color, side < 0);
  return createFaceImage(tex, w, h, xCenter, yCenter, 0.0045);
}
