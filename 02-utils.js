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
  child: { scale: 0.54, headScale: 1.36, limb: 1.28, torso: 1.20 }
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
function createSculptedHeadGeometry(jawTaper = 0.22) {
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
    x *= 0.96;
    y *= 1.03;
    z *= 0.97;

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