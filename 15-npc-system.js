// ============ NPC SYSTEM (one factory for every new NPC) ============
// NPCSystem.create(config) builds a full NPC with every system we have:
// body, simple clothes, hair, face, walk and leg IK, idle and walk animation,
// head look, eyes and blink, talk mouth, push and balance physics, health,
// hit reaction, ragdoll, bump balance, collision, combat aim target,
// interact button and the Style menu.
// Make a new NPC: call NPCSystem.create({...}) with a config. No new code.

(function () {
  const list = [];
  const byId = {};
  const ALL_IDS = [1, 2, 3];

  function anyHugNow() {
    return (typeof hugActive !== 'undefined' && hugActive) ||
      (typeof backHugActive !== 'undefined' && backHugActive) ||
      (typeof syncDanceActive !== 'undefined' && syncDanceActive) ||
      (typeof doggyActive !== 'undefined' && doggyActive);
  }
  function handHoldNow() {
    return (typeof handHoldActive !== 'undefined' && handHoldActive);
  }
  function ragOn(id) {
    return !!(window.Ragdoll && window.Ragdoll.npcActive && window.Ragdoll.npcActive(id));
  }

  // ---------- Balance (bump) physics ----------
  function makeFoot(nx) {
    return { nx: nx, ox: 0, oz: 0, lift: 0, swinging: false, sox: 0, soz: 0, stx: 0, stz: 0, t: 0, dur: 0.2, h: 0.05 };
  }
  function resetBalance(st) {
    const b = st.bal;
    b.leanX = 0; b.vX = 0; b.leanZ = 0; b.vZ = 0;
    b.dip = 0; b.vDip = 0; b.arm = 0; b.vArm = 0;
    b.stun = 0; b.cool = 0; b.calmT = 0; b.stepsLeft = 0;
    for (let k = 0; k < 2; k++) {
      const f = b.feet[k];
      f.ox = 0; f.oz = 0; f.lift = 0; f.swinging = false;
    }
  }

  function startBalStep(f, tx, tz, strength) {
    const stx = tx - f.nx;
    const stz = tz;
    const cx = f.nx + f.ox;
    const dist = Math.hypot(tx - cx, tz - f.oz);
    if (dist < 0.018) return false;
    f.sox = f.ox; f.soz = f.oz;
    f.stx = stx; f.stz = stz;
    f.t = 0;
    f.dur = Math.max(0.14, Math.min(0.32, 0.13 + dist * 0.42));
    f.h = Math.max(0.025, Math.min(0.10, (0.04 + dist * 0.10) * strength));
    f.swinging = true;
    return true;
  }

  function bumpNpc(st, fx, fz, speed, rotY) {
    if (ragOn(st.id)) return;
    const b = st.bal;
    if (b.cool > 0) return;
    if (!isFinite(speed) || speed < 0.65) return;
    const L = Math.hypot(fx, fz);
    if (L < 1e-4) return;
    fx /= L; fz /= L;

    // A full speed bump knocks the NPC out: ragdoll starts after a short stagger.
    if (speed >= 3.4 && window.Health && window.Health.damageNpc && typeof NPC_MAX_HP !== 'undefined') {
      window.Health.damageNpc(NPC_MAX_HP, fx, fz, st.id);
      b.cool = 0.60;
      b.calmT = 0;
      return;
    }

    const p = Math.max(0.35, Math.min(1.35, speed / 4.0));
    const cy = Math.cos(rotY || 0), sy = Math.sin(rotY || 0);
    const lx = fx * cy - fz * sy;
    const lz = fx * sy + fz * cy;

    b.vX += lz * 2.6 * p;
    b.vZ -= lx * 3.2 * p;
    b.vDip += 0.90 * p;
    b.vArm += 9.0 * p;
    b.stun = 0.45 + 0.35 * p;
    b.cool = 0.60;
    b.calmT = 0;
    b.stepsLeft = 4;

    st.push.slideX += fx * 0.6 * p;
    st.push.slideZ += fz * 0.6 * p;
  }

  function bspr(b, key, vkey, k, c, dt) {
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const a = -k * b[key] - c * b[vkey];
      b[vkey] += a * h;
      b[key] += b[vkey] * h;
    }
  }

  function updateBalance(st, dt) {
    const b = st.bal;
    if (b.cool > 0) b.cool -= dt;
    if (b.stun > 0) b.stun -= dt;

    bspr(b, 'leanX', 'vX', 40, 4.0, dt);
    bspr(b, 'leanZ', 'vZ', 40, 4.0, dt);
    bspr(b, 'dip', 'vDip', 70, 8.0, dt);
    bspr(b, 'arm', 'vArm', 55, 8.0, dt);

    const fL = b.feet[0];
    const fR = b.feet[1];
    const cpX = -b.leanZ * 0.62 - b.vZ * 0.14;
    const cpZ = b.leanX * 0.62 + b.vX * 0.14;

    const calm = Math.abs(b.leanX) < 0.055 && Math.abs(b.leanZ) < 0.055 &&
      Math.abs(b.vX) < 0.6 && Math.abs(b.vZ) < 0.6;
    b.calmT = calm ? b.calmT + dt : 0;

    if (!(fL.swinging || fR.swinging)) {
      const Lx = fL.nx + fL.ox, Lz = fL.oz;
      const Rx = fR.nx + fR.ox, Rz = fR.oz;
      const maxZ = Math.max(Lz, Rz), minZ = Math.min(Lz, Rz);
      const maxX = Math.max(Lx, Rx), minX = Math.min(Lx, Rx);
      if (b.calmT < 0.08 && b.stepsLeft > 0) {
        if (cpZ > maxZ + 0.10) {
          const f = (Lz <= Rz) ? fL : fR;
          const tz = Math.max(-0.40, Math.min(0.40, cpZ + 0.04));
          if (startBalStep(f, f.nx, tz, 1)) b.stepsLeft--;
        } else if (cpZ < minZ - 0.10) {
          const f = (Lz >= Rz) ? fL : fR;
          const tz = Math.max(-0.40, Math.min(0.40, cpZ - 0.04));
          if (startBalStep(f, f.nx, tz, 1)) b.stepsLeft--;
        } else if (cpX > maxX + 0.055) {
          const tz = Math.max(-0.20, Math.min(0.20, cpZ * 0.35));
          const tx = Math.max(fR.nx - 0.05, Math.min(fR.nx + 0.30, cpX + 0.05));
          if (startBalStep(fR, tx, tz, 1)) b.stepsLeft--;
        } else if (cpX < minX - 0.055) {
          const tz = Math.max(-0.20, Math.min(0.20, cpZ * 0.35));
          const tx = Math.max(fL.nx - 0.30, Math.min(fL.nx + 0.05, cpX - 0.05));
          if (startBalStep(fL, tx, tz, 1)) b.stepsLeft--;
        }
      } else if (b.calmT > 0.14) {
        b.stepsLeft = 0;
        const offL = Math.hypot(fL.ox, fL.oz);
        const offR = Math.hypot(fR.ox, fR.oz);
        if (offL > 0.02 || offR > 0.02) {
          const f = (offL >= offR) ? fL : fR;
          startBalStep(f, f.nx, 0, 0.45);
        }
      }
    }

    for (let k = 0; k < 2; k++) {
      const f = b.feet[k];
      if (!f.swinging) { f.lift = 0; continue; }
      f.t += dt / f.dur;
      if (f.t >= 1) {
        f.ox = f.stx; f.oz = f.stz; f.lift = 0; f.swinging = false;
      } else {
        const u = f.t * f.t * (3 - 2 * f.t);
        f.ox = f.sox + (f.stx - f.sox) * u;
        f.oz = f.soz + (f.stz - f.soz) * u;
        f.lift = Math.sin(Math.PI * f.t) * f.h;
      }
    }

    const maxOff = Math.max(Math.abs(fL.ox), Math.abs(fL.oz), Math.abs(fR.ox), Math.abs(fR.oz));
    b.extraDip = Math.min(0.10, maxOff * maxOff * 0.6);
    b.oLeanX = Math.max(-0.38, Math.min(0.38, b.leanX));
    b.oLeanZ = Math.max(-0.42, Math.min(0.42, b.leanZ));
    b.oDip = Math.max(0, Math.min(0.16, b.dip + b.extraDip));
    b.oArm = Math.max(0, Math.min(1, b.arm));
    b.fL = [fL.ox, fL.oz, fL.lift];
    b.fR = [fR.ox, fR.oz, fR.lift];
  }

  // ---------- Build one NPC ----------
  function createNpc(cfg) {
    const id = cfg.id;
    const B = cfg.body;
    const S = B.scale;
    const name = cfg.name || ('NPC ' + id);
    const key = cfg.key || ('npc' + id);

    // ----- Materials: simple clothes, skin, hair -----
    const topMat = new THREE.MeshStandardMaterial({ color: cfg.clothes.top, roughness: 0.86 });
    const bottomMat = new THREE.MeshStandardMaterial({ color: cfg.clothes.bottom, roughness: 0.90 });
    const waistMat = new THREE.MeshStandardMaterial({ color: cfg.clothes.bottom, roughness: 0.88 });
    const shoeMatN = new THREE.MeshStandardMaterial({ color: cfg.clothes.shoes, roughness: 0.55 });
    const soleMatN = new THREE.MeshStandardMaterial({ color: cfg.clothes.sole, roughness: 0.85 });
    const hairMatN = new THREE.MeshStandardMaterial({
      color: cfg.hair, roughness: 0.62, metalness: 0.0,
      vertexColors: true, side: THREE.DoubleSide
    });

    // ----- Root and rig -----
    const root = new THREE.Group();
    root.position.set(cfg.x || 0, 0, cfg.z || 0);
    root.rotation.y = cfg.yaw || 0;
    scene.add(root);
    const rig = new THREE.Group();
    rig.scale.setScalar(S);
    root.add(rig);

    // ----- Hips and pelvis -----
    const hips = new THREE.Group();
    hips.position.set(0, B.hipY, 0);
    rig.add(hips);

    const pelvisPts = [
      [0.0001, -0.115], [0.066, -0.108], [0.104, -0.062], [0.126, -0.012],
      [0.132, 0.045], [0.124, 0.095], [0.108, 0.135], [0.0001, 0.145]
    ];
    const pelvis = addMesh(hips, makeProfileGeo(pelvisPts, 24), bottomMat);
    pelvis.scale.z = 0.72;

    const waistBand = addMesh(
      hips,
      new THREE.CylinderGeometry(0.122, 0.126, 0.040, 26),
      waistMat
    );
    waistBand.position.set(0, 0.105, 0);
    waistBand.scale.z = 0.76;

    // ----- Legs -----
    function buildLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * B.hipX, 0, 0);
      hip.rotation.z = side * 0.02;
      hips.add(hip);

      addMesh(hip, makeLimbGeo(0.086 * B.limb, 0.062 * B.limb, B.upleg), bottomMat);

      const knee = new THREE.Group();
      knee.position.y = -B.upleg;
      hip.add(knee);

      addMesh(knee, makeLimbGeo(0.058 * B.limb, 0.046 * B.limb, B.loleg), bottomMat);

      const ankle = new THREE.Group();
      ankle.position.y = -B.loleg;
      knee.add(ankle);

      const shoe = addMesh(ankle, new THREE.SphereGeometry(0.068, 18, 14), shoeMatN);
      shoe.scale.set(0.92, 0.76, 1.80);
      shoe.position.set(0, -0.018, 0.050);

      const sole = addMesh(ankle, new THREE.SphereGeometry(0.068, 18, 10), soleMatN);
      sole.scale.set(0.95, 0.24, 1.86);
      sole.position.set(0, -0.058, 0.050);

      return { hip: hip, knee: knee, ankle: ankle };
    }
    const legL = buildLeg(-1);
    const legR = buildLeg(1);

    // ----- Spine, chest, torso -----
    const spine = new THREE.Group();
    spine.position.set(0, 0.03, 0);
    hips.add(spine);

    const chest = new THREE.Group();
    chest.position.set(0, B.chestY, 0);
    spine.add(chest);

    const T = B.torso;
    const torsoPts = [
      [0.0001, 0.00],
      [0.110 * T, 0.014],
      [0.118 * T, 0.055],
      [0.106 * T, 0.130],
      [0.116 * T, 0.195],
      [0.136 * T, 0.275],
      [0.142 * T, 0.340],
      [0.136 * T, 0.400],
      [0.108 * T, 0.442],
      [0.074 * T, 0.474],
      [0.0001, 0.488]
    ];
    const npcTorso = addMesh(spine, makeProfileGeo(torsoPts, 28), topMat);
    // (name kept local; the mesh is in TORSO_BENDS below)
    const torsoMesh = npcTorso;
    torsoMesh.scale.z = 0.72;

    // ----- Neck and head -----
    const neckGroup = new THREE.Group();
    neckGroup.position.set(0, 0.450 - B.chestY, 0);
    chest.add(neckGroup);
    const neck = addMesh(neckGroup, new THREE.CylinderGeometry(0.044, 0.052, 0.12, 16), skinMat);
    neck.position.y = 0.063;

    const headGroup = new THREE.Group();
    headGroup.position.set(0, B.headY - B.chestY, 0);
    headGroup.scale.setScalar(B.headScale);
    chest.add(headGroup);

    const head = addMesh(headGroup, createSculptedHeadGeometry(0.10, 0.96, 1.02, 0.97), skinMat);
    head.receiveShadow = false;

    const nose = addMesh(headGroup, new THREE.SphereGeometry(0.0146, 16, 12), skinMat, false);
    nose.position.set(0, -0.014, 0.173);
    nose.scale.set(0.93, 0.84, 0.98);
    const noseUnder = addMesh(headGroup, new THREE.SphereGeometry(0.0095, 12, 8), noseShadeMat, false);
    noseUnder.position.set(0, -0.022, 0.169);
    noseUnder.scale.set(0.92, 0.40, 0.68);

    // Eyes (flat pictures) and brows.
    const eyeRing = darkenHex(cfg.eyes, 0.72);
    const eyeL = createFlatEye('half', cfg.eyes, eyeRing, -1);
    const eyeR = createFlatEye('half', cfg.eyes, eyeRing, 1);
    headGroup.add(eyeL.eyeGroup);
    headGroup.add(eyeR.eyeGroup);
    const browL = createFlatBrow('male', cfg.hair, -1);
    const browR = createFlatBrow('male', cfg.hair, 1);
    browL.visible = false;
    browR.visible = false;
    headGroup.add(browL);
    headGroup.add(browR);

    // Mouth (flat picture, closed and open).
    const mouthGroup = new THREE.Group();
    headGroup.add(mouthGroup);
    const mouthMesh = createFlatMouth('male', 0.090, 0.045, -0.056, false);
    mouthMesh.visible = true;
    mouthGroup.add(mouthMesh);
    const mouthOpenMesh = createFlatMouth('male', 0.090, 0.045, -0.056, true);
    mouthOpenMesh.visible = false;
    mouthGroup.add(mouthOpenMesh);

    // Hair: simple short hair from the player hair shape.
    const hairMesh = addMesh(headGroup, createUnifiedHairGeo(), hairMatN);
    hairMesh.receiveShadow = false;

    // ----- Arms -----
    function buildArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * B.shoulderX, B.shoulderY - B.chestY, 0);
      shoulder.rotation.z = side * 0.06;
      chest.add(shoulder);

      // T-shirt sleeve.
      addMesh(shoulder, makeLimbGeo(0.062 * B.limb, 0.054 * B.limb, 0.15), topMat);
      addMesh(shoulder, makeLimbGeo(0.047 * B.limb, 0.040 * B.limb, B.armR), skinMat);

      const elbow = new THREE.Group();
      elbow.position.y = -B.armR;
      shoulder.add(elbow);

      addMesh(elbow, makeLimbGeo(0.040 * B.limb, 0.031 * B.limb, B.foreR), skinMat);

      const wrist = new THREE.Group();
      wrist.position.y = -B.foreR;
      elbow.add(wrist);

      const palm = addMesh(wrist, new THREE.SphereGeometry(0.050 * B.limb, 14, 12), skinMat);
      palm.scale.set(0.75, 1.10, 0.55);
      palm.position.y = -0.040;

      const thumb = addMesh(wrist, new THREE.SphereGeometry(0.020 * B.limb, 10, 8), skinMat);
      thumb.scale.set(0.76, 1.18, 0.86);
      thumb.position.set(side * -0.028, -0.020, 0.022);

      return { shoulder: shoulder, elbow: elbow, wrist: wrist };
    }
    const armL = buildArm(-1);
    const armR = buildArm(1);

    // ----- State -----
    const st = {
      id: id, key: key, name: name, cfg: cfg, root: root, rig: rig, body: B,
      hips: hips, spine: spine, chest: chest, torso: torsoMesh, neckGroup: neckGroup, headGroup: headGroup,
      armL: armL, armR: armR, legL: legL, legR: legR,
      mats: { top: topMat, tights: bottomMat, waist: waistMat, shoe: shoeMatN, sole: soleMatN },
      eyes: [eyeL, eyeR], brows: [browL, browR],
      mouthMesh: mouthMesh, mouthOpenMesh: mouthOpenMesh, mouthGroup: mouthGroup,
      eyeColor: cfg.eyes,
      ragdollScale: S,
      legScale: (B.upleg + B.loleg) / 0.88,
      // movement state
      velX: 0, velZ: 0, following: false, followMode: 'follow', followTimer: 2.5,
      targetDist: 1.5, targetDistDesired: 1.5, wanderAngle: 0, wanderPhase: 0,
      speedRatio: 0, moveBlend: 0, walkPhase: Math.random() * 6, idlePhase: Math.random() * 6,
      turnActive: false, turnT: 0, turnDur: 0.6, turnStartYaw: 0, turnDelta: 0, turnSign: 1, turnRate: 0,
      talkAnim: 0, talkClock: 0,
      // physics springs
      lean: { x: 0, v: 0 }, bank: { x: 0, v: 0 }, headSZ: { x: 0, v: 0 },
      push: { slideX: 0, slideZ: 0, leanX: { x: 0, v: 0 }, leanZ: { x: 0, v: 0 } },
      // look
      look: {
        yaw: 0, pitch: 0, bodyYaw: 0, bodyPitch: 0,
        aroundYaw: 0, aroundPitch: 0, aroundYawT: 0, aroundPitchT: 0, aroundTimer: 2.0 + Math.random() * 2,
        pick: { head: null, timer: 0 }
      },
      gaze: { x: 0, y: 0, tx: 0, ty: 0, timer: 1.4 + Math.random() * 2 },
      blink: { timer: 1.8 + Math.random() * 2.4, t: 0 },
      hit: { time: 0, dirX: 0, dirZ: 0 },
      // Head jiggle physics: a punch to the head starts these springs.
      headJig: {
        rx: { x: 0, v: 0 }, ry: { x: 0, v: 0 }, rz: { x: 0, v: 0 },
        px: { x: 0, v: 0 }, pz: { x: 0, v: 0 }
      },
      // Upper body jiggle physics: the spine and chest rock when the head is hit.
      torsoJig: {
        pitch: { x: 0, v: 0 }, roll: { x: 0, v: 0 }, yaw: { x: 0, v: 0 },
        cpitch: { x: 0, v: 0 }, croll: { x: 0, v: 0 }, cyaw: { x: 0, v: 0 }
      },
      // Arm jiggle physics: hits swing the arms and bend the elbows.
      armJig: {
        l: { sx: { x: 0, v: 0 }, sy: { x: 0, v: 0 }, sz: { x: 0, v: 0 }, ex: { x: 0, v: 0 } },
        r: { sx: { x: 0, v: 0 }, sy: { x: 0, v: 0 }, sz: { x: 0, v: 0 }, ex: { x: 0, v: 0 } }
      },
      // Lower body jiggle physics: the hips rock on their springs and the IK
      // legs bend with them, so the feet stay planted while the NPC balances.
      hipJig: {
        pitch: { x: 0, v: 0 }, roll: { x: 0, v: 0 }, yaw: { x: 0, v: 0 }
      },
      // Fight mode: after a punch, the NPC puts up a guard and punches
      // back with the same spring punch system as the player.
      fight: {
        active: false, guard: 0,
        phase: 'wait', phaseT: 1.2, side: 0, hitDone: true,
        slide: { x: 0, v: 0 }, slideT: 0,
        punch: [{ x: 0, v: 0 }, { x: 0, v: 0 }],
        stopX: null,
        prevFist: [new THREE.Vector3(), new THREE.Vector3()],
        hasPrevFist: [false, false]
      },
      bal: {
        leanX: 0, vX: 0, leanZ: 0, vZ: 0, dip: 0, vDip: 0, arm: 0, vArm: 0,
        stun: 0, cool: 0, calmT: 0, stepsLeft: 0,
        feet: [makeFoot(-0.062), makeFoot(0.062)],
        oLeanX: 0, oLeanZ: 0, oDip: 0, oArm: 0, extraDip: 0,
        fL: [0, 0, 0], fR: [0, 0, 0]
      }
    };

    st.groups = function () {
      return {
        hips: hips, spine: spine, head: headGroup,
        armL: armL.shoulder, armR: armR.shoulder,
        elbowL: armL.elbow, elbowR: armR.elbow,
        legL: legL.hip, legR: legR.hip,
        kneeL: legL.knee, kneeR: legR.knee
      };
    };

    st.resetPose = function () {
      const lim = LIMIT - 0.05;
      if (!isFinite(root.position.x)) root.position.x = 0;
      if (!isFinite(root.position.z)) root.position.z = 0;
      root.position.x = THREE.MathUtils.clamp(root.position.x, -lim, lim);
      root.position.z = THREE.MathUtils.clamp(root.position.z, -lim, lim);
      hips.position.set(0, B.hipY, 0);
      spine.position.set(0, 0.03, 0);
      headGroup.position.set(0, B.headY - B.chestY, 0);
      legL.hip.position.set(-B.hipX, 0, 0);
      legR.hip.position.set(B.hipX, 0, 0);
      legL.knee.position.set(0, -B.upleg, 0);
      legR.knee.position.set(0, -B.upleg, 0);
      armL.shoulder.position.set(-B.shoulderX, B.shoulderY - B.chestY, 0);
      armR.shoulder.position.set(B.shoulderX, B.shoulderY - B.chestY, 0);
      armL.elbow.position.set(0, -B.armR, 0);
      armR.elbow.position.set(0, -B.armR, 0);
      const all = [
        hips, spine, chest, headGroup,
        armL.shoulder, armR.shoulder, armL.elbow, armR.elbow,
        legL.hip, legR.hip, legL.knee, legR.knee
      ];
      for (const g of all) g.quaternion.identity();
      st.velX = 0; st.velZ = 0; st.talkAnim = 0; st.hit.time = 0;
      st.turnActive = false; st.turnT = 0;
      for (const jk in st.headJig) { st.headJig[jk].x = 0; st.headJig[jk].v = 0; }
      for (const tk in st.torsoJig) { st.torsoJig[tk].x = 0; st.torsoJig[tk].v = 0; }
      for (const ak in st.armJig) { for (const j in st.armJig[ak]) { st.armJig[ak][j].x = 0; st.armJig[ak][j].v = 0; } }
      for (const hk in st.hipJig) { st.hipJig[hk].x = 0; st.hipJig[hk].v = 0; }
      st.fight.active = false; st.fight.guard = 0; st.fight.phase = 'wait'; st.fight.slideT = 0;
      st.fight.slide.x = 0; st.fight.slide.v = 0;
      for (const fp of st.fight.punch) { fp.x = 0; fp.v = 0; }
      resetBalance(st);
    };

    // HP bar (if the page has one for this id).
    st.hpFill = document.getElementById('npcHpFill' + id);
    if (typeof npcHealthById !== 'undefined') npcHealthById[id] = (typeof NPC_MAX_HP !== 'undefined') ? NPC_MAX_HP : 100;

    // Interact button.
    st.btn = document.getElementById('interactBtn' + id);
    if (st.btn) {
      st.btn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      st.btn.addEventListener('click', function (e) {
        e.stopPropagation();
        activeNpc = id;
        npcPanelOpen = true;
        if (npcPanel) npcPanel.classList.add('open');
        if (npcNameEl) npcNameEl.textContent = name;
        if (followBtn) followBtn.textContent = st.following ? 'Stay here' : 'Follow me';
        const lines = cfg.lines || ["Hi!"];
        if (npcDialogue) npcDialogue.textContent = lines[Math.floor(Math.random() * lines.length)];
        st.talkAnim = 1.0;
        st.btn.classList.remove('show');
      });
    }

    // Torso bend: the chest turn bends the one-piece torso mesh.
    if (typeof TORSO_BENDS !== 'undefined') {
      const tb = { mesh: torsoMesh, chest: chest, pivotY: B.chestY, fromY: 0.09, toY: 0.275 };
      tb.pos = tb.mesh.geometry.attributes.position;
      tb.base = Float32Array.from(tb.pos.array);
      tb.mesh.frustumCulled = false;
      TORSO_BENDS.push(tb);
    }

    list.push(st);
    byId[id] = st;
    return st;
  }

  // ---------- Per frame update ----------
  function updateNpc(st, dt) {
    const B = st.body;
    const root = st.root;
    const id = st.id;
    const rag = ragOn(id);
    const hug = anyHugNow();
    const holding = handHoldNow();

    // Interact button visibility and the panel close at a distance.
    if (st.btn) {
      const dP = Math.hypot(player.position.x - root.position.x, player.position.z - root.position.z);
      const panelOpen = !!(typeof npcPanelOpen !== 'undefined' && npcPanelOpen);
      if (typeof activeNpc !== 'undefined' && activeNpc === id && panelOpen && dP > 3.3 && !hug && !holding) {
        npcPanelOpen = false;
        if (npcPanel) npcPanel.classList.remove('open');
      }
      const show = !rag && !hug && !holding && !panelOpen && dP < 2.35;
      st.btn.classList.toggle('show', show);
    }

    if (rag) {
      st.velX = 0; st.velZ = 0; st.turnActive = false; st.turnT = 0;
      resetBalance(st);
      return;
    }

    updateBalance(st, dt);

    const dxP = player.position.x - root.position.x;
    const dzP = player.position.z - root.position.z;
    const distP = Math.hypot(dxP, dzP);

    // Fight mode: a punch starts it. It ends when the player leaves fight
    // mode, walks far away, or starts a hug or a hand hold.
    const playerFighting = (typeof combatMode !== 'undefined' && combatMode && typeof fightMode !== 'undefined' && fightMode);
    const fs = st.fight;
    if (fs.active && (!playerFighting || distP > 6.5 || hug || holding || npcInteracting(id))) endNpcFight(st);
    const fightOn = fs.active;

    // ----- Following AI -----
    let tvx = 0, tvz = 0;
    if (!hug && !holding && st.following && !npcInteracting(id)) {
      st.followTimer -= dt;
      if (st.followTimer <= 0) {
        const r = Math.random();
        if (r < 0.30) {
          st.followMode = 'close';
          st.targetDistDesired = 0.95 + Math.random() * 0.18;
          st.followTimer = 3.0 + Math.random() * 2.5;
        } else if (r < 0.62) {
          st.followMode = 'follow';
          st.targetDistDesired = 1.35 + Math.random() * 0.35;
          st.followTimer = 3.5 + Math.random() * 3.0;
        } else if (r < 0.84) {
          st.followMode = 'hang';
          st.targetDistDesired = 1.95 + Math.random() * 0.55;
          st.followTimer = 4.0 + Math.random() * 2.5;
        } else {
          st.followMode = 'wander';
          st.wanderAngle = Math.random() * Math.PI * 2;
          st.wanderPhase = 0;
          st.targetDistDesired = 1.30;
          st.followTimer = 2.8 + Math.random() * 2.2;
        }
      }
      st.targetDist += (st.targetDistDesired - st.targetDist) * (1 - Math.exp(-dt * 1.6));
      if (st.followMode === 'wander') {
        st.wanderPhase += dt * 0.9;
        const ang = st.wanderAngle + Math.sin(st.wanderPhase * 0.6) * 0.35;
        const wanderDist = 1.30 + Math.sin(st.wanderPhase * 0.8) * 0.40;
        const tx = THREE.MathUtils.clamp(player.position.x + Math.cos(ang) * wanderDist, -LIMIT + 0.05, LIMIT - 0.05);
        const tz = THREE.MathUtils.clamp(player.position.z + Math.sin(ang) * wanderDist, -LIMIT + 0.05, LIMIT - 0.05);
        const wx = tx - root.position.x;
        const wz = tz - root.position.z;
        const wd = Math.hypot(wx, wz);
        if (wd > 0.18) {
          const sp = MAX_SPEED * 0.60 * Math.min(1, wd / 1.0);
          tvx = (wx / wd) * sp;
          tvz = (wz / wd) * sp;
        }
      } else if (distP > st.targetDist) {
        const dirX = dxP / distP;
        const dirZ = dzP / distP;
        const overshoot = distP - st.targetDist;
        const followSpeed = MAX_SPEED * 0.95 * Math.min(1, 0.28 + overshoot * 0.55);
        tvx = dirX * followSpeed;
        tvz = dirZ * followSpeed;
      }
    } else {
      st.followTimer = Math.min(st.followTimer, 0.7);
    }

    // ----- Fight mode: face the player and keep punch range -----
    if (fightOn && distP > 0.001) {
      const faceYaw = Math.atan2(dxP, dzP);
      let fd = faceYaw - root.rotation.y;
      fd = Math.atan2(Math.sin(fd), Math.cos(fd));
      root.rotation.y += fd * (1 - Math.exp(-dt * 8));
      if (distP > 0.62) {
        // Step in until the fists can reach the player.
        const fsp = MAX_SPEED * 0.72 * Math.min(1, 0.35 + (distP - 0.62) * 1.4);
        tvx = (dxP / distP) * fsp;
        tvz = (dzP / distP) * fsp;
      } else if (distP < 0.44) {
        // Too close: step back a little.
        const fsp = MAX_SPEED * 0.35;
        tvx = -(dxP / distP) * fsp;
        tvz = -(dzP / distP) * fsp;
      }
      st.followTimer = Math.min(st.followTimer, 0.7);
    }

    const velLerp = 1 - Math.exp(-dt * 9);
    if (st.bal.stun > 0) { tvx = 0; tvz = 0; }
    st.velX += (tvx - st.velX) * velLerp;
    st.velZ += (tvz - st.velZ) * velLerp;

    if (!hug && !holding) {
      root.position.x += st.velX * dt;
      root.position.z += st.velZ * dt;
      root.position.x += st.push.slideX * dt;
      root.position.z += st.push.slideZ * dt;
      const pushDamp = Math.exp(-dt * 6);
      st.push.slideX *= pushDamp;
      st.push.slideZ *= pushDamp;
      const lim = LIMIT - 0.05;
      root.position.x = THREE.MathUtils.clamp(root.position.x, -lim, lim);
      root.position.z = THREE.MathUtils.clamp(root.position.z, -lim, lim);
    }

    // ----- Staged pivot turn -----
    st.turnRate = 0;
    let turnEnv = 0, turnLead = 0, turnSpineLead = 0, turnCrouch = 0, stepEnv = 0;
    const spd = Math.hypot(st.velX, st.velZ);
    st.speedRatio = hug ? 0 : Math.min(spd / MAX_SPEED, 1);

    if (!hug && !holding && !fightOn && !st.turnActive && spd > 0.14) {
      const targetAngle = Math.atan2(st.velX, st.velZ);
      let diff = targetAngle - root.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      const absDiff = Math.abs(diff);
      if (absDiff > 1.10) {
        st.turnActive = true;
        st.turnT = 0;
        st.turnStartYaw = root.rotation.y;
        st.turnDelta = diff;
        st.turnSign = diff >= 0 ? 1 : -1;
        st.turnDur = 0.50 + 0.36 * Math.min(1, absDiff / Math.PI);
      } else {
        const step = diff * (1 - Math.exp(-dt * 10));
        root.rotation.y += step;
        st.turnRate = step / Math.max(dt, 0.0001);
      }
    }
    if (st.turnActive) {
      st.turnT += dt / st.turnDur;
      if (st.turnT >= 1) {
        root.rotation.y = st.turnStartYaw + st.turnDelta;
        st.turnActive = false;
        st.turnT = 0;
      } else {
        const t = st.turnT;
        root.rotation.y = st.turnStartYaw + st.turnDelta * smoothstep(0.16, 1.0, t);
        st.turnRate = st.turnDelta * 2.0;
      }
      const t = Math.min(1, st.turnT);
      turnEnv = Math.sin(Math.PI * t);
      turnLead = 0.80 * st.turnSign * Math.sin(Math.PI * Math.min(1, t / 0.72));
      const spineEnv = (t > 0.10) ? Math.sin(Math.PI * Math.min(1, (t - 0.10) / 0.90)) : 0;
      turnSpineLead = 0.45 * st.turnSign * spineEnv;
      turnCrouch = 0.040 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.10) / 0.8)));
      stepEnv = (t > 0.14) ? Math.sin(Math.PI * Math.min(1, (t - 0.14) / 0.72)) : 0;
    }
    st.moveBlend += (st.speedRatio - st.moveBlend) * (1 - Math.exp(-dt * 8));
    // cfg.anim === 'male' gives the NPC the player's (male) idle and walk
    // animation: a square pelvis, straighter legs, wider feet, and a long arm swing.
    const playerAnim = (st.cfg.anim === 'male');
    const amp = st.moveBlend;
    const idleW = 1 - amp;
    st.idlePhase += dt * 1.45;
    const stride = Math.pow(amp, 0.55);

    // Foot-locked walk timing: step rate follows the real ground speed.
    const speedLocal = Math.hypot(st.velX, st.velZ) / B.scale;
    const strideMax = st.cfg.strideMax || 0.48;
    const duty = 0.58;
    let cycleT = (strideMax / Math.max(speedLocal, 0.05)) / duty;
    cycleT = Math.min(1.25, Math.max(0.48, cycleT));
    const stanceT = cycleT * duty;
    const step = Math.min(strideMax, speedLocal * stanceT);
    st.walkPhase += dt * (Math.PI * 2 / cycleT) * stride;
    if (st.walkPhase > Math.PI * 400) st.walkPhase -= Math.PI * 400;

    const walk = st.walkPhase;
    const idle = st.idlePhase;
    const nsw = Math.sin(walk);
    const ncw = Math.cos(walk);
    const nswArm = Math.cos(walk - 0.14);
    const breath = 0.5 + 0.5 * Math.sin(idle);
    const sway = Math.sin(idle * 0.62);
    const sway2 = Math.sin(idle * 0.45 + 1.1);

    // Talk mouth.
    if (st.talkAnim > 0) st.talkAnim = Math.max(0, st.talkAnim - dt * 1.6);
    const talkBounce = Math.sin(st.talkAnim * Math.PI * 2) * 0.06;
    st.talkClock += dt;
    const mouthOpen = st.talkAnim > 0.02 && ((st.talkClock * 9) % 1 < 0.55);
    if (st.mouthOpenMesh) {
      st.mouthOpenMesh.visible = mouthOpen;
      if (st.mouthMesh) st.mouthMesh.visible = !mouthOpen;
    }

    // ----- Base pose -----
    const stancePhase = walk - Math.PI * 0.6;
    const swayL = Math.cos(stancePhase) * stride;
    if (playerAnim) {
      // Player animation: the pelvis stays almost square while walking, the
      // hips only rise a little with each step, and the idle has no hip sway.
      st.hips.position.x = 0.006 * stride * nsw;
      st.hips.position.y = B.walkHipsY + 0.030 * idleW + 0.022 * stride * Math.cos(2 * walk) - turnCrouch;
      st.hips.position.z = 0;
      st.hips.rotation.y = 0.010 * stride * nsw;
      st.hips.rotation.z = 0.006 * stride * ncw + 0.012 * idleW * Math.sin(idle * 0.6);
    } else {
      st.hips.position.x = -0.010 * swayL;
      st.hips.position.y = B.walkHipsY + 0.005 * stride * Math.cos(2 * stancePhase) + 0.005 * breath * idleW - turnCrouch;
      st.hips.position.z = 0;
      st.hips.rotation.y = 0.14 * stride * ncw + 0.015 * sway2 * idleW;
      st.hips.rotation.z = -0.045 * swayL + 0.018 * sway * idleW;
    }

    const dirX = Math.sin(root.rotation.y);
    const dirZ = Math.cos(root.rotation.y);
    const fwdRatio = Math.max(0, Math.min(1, (st.velX * dirX + st.velZ * dirZ) / MAX_SPEED));
    spring(st.lean, 0.17 * fwdRatio + 0.02 * st.speedRatio, 85, 8.5, dt);
    const ln = THREE.MathUtils.clamp(st.lean.x, -0.14, 0.28);

    spring(st.bank, THREE.MathUtils.clamp(st.turnRate * 0.04 * (1 + 0.5 * turnEnv), -0.14, 0.14), 70, 7.5, dt);
    const bk = THREE.MathUtils.clamp(st.bank.x, -0.2, 0.2);
    spring(st.headSZ, -bk * 0.55, 110, 9, dt);
    const hsz = THREE.MathUtils.clamp(st.headSZ.x, -0.2, 0.2);

    const interact = npcInteracting(id);
    if (interact && !hug && !holding) {
      const faceYaw = Math.atan2(player.position.x - root.position.x, player.position.z - root.position.z);
      const faceDiff = Math.atan2(Math.sin(faceYaw - root.rotation.y), Math.cos(faceYaw - root.rotation.y));
      root.rotation.y += faceDiff * (1 - Math.exp(-dt * 4.0));
    }

    if (playerAnim) {
      st.spine.rotation.x = ln + 0.018 * stride * Math.cos(2 * walk + 0.6) + 0.02 * idleW + talkBounce * 0.04 + turnCrouch * 1.4;
      st.spine.rotation.y = -0.10 * stride * nsw + turnSpineLead;
      st.spine.rotation.z = bk - 0.03 * stride * ncw + 0.02 * idleW * Math.sin(idle * 0.5);
    } else {
      st.spine.rotation.x = ln + 0.035 * stride + 0.010 * breath * idleW + talkBounce * 0.04 + 0.015 * idleW + turnCrouch * 1.4;
      st.spine.rotation.y = -0.20 * stride * ncw + 0.06 * stride * nsw + turnSpineLead;
      st.spine.rotation.z = bk + 0.030 * swayL - 0.014 * sway * idleW;
    }

    // Push lean springs and balance offsets.
    spring(st.push.leanX, 0, 90, 8, dt);
    spring(st.push.leanZ, 0, 90, 8, dt);
    const pLX = THREE.MathUtils.clamp(st.push.leanX.x, -0.25, 0.25);
    const pLZ = THREE.MathUtils.clamp(st.push.leanZ.x, -0.25, 0.25);
    st.spine.rotation.x += pLX + st.bal.oLeanX * 0.55;
    st.spine.rotation.z += pLZ + st.bal.oLeanZ * 0.70;

    const bs = 1 + 0.015 * breath * idleW;
    st.torso.scale.set(bs, 1 + 0.007 * breath * idleW, 0.72 * bs);

    // Lower body jiggle physics: the hips rock on soft springs. The legs use
    // IK from the hips, so the knees bend and the feet stay on the floor while
    // the NPC tries to keep balance.
    const hj = st.hipJig;
    spring(hj.pitch, 0, 80, 6.0, dt);
    spring(hj.roll, 0, 80, 6.0, dt);
    spring(hj.yaw, 0, 80, 6.5, dt);
    st.hips.rotation.x = THREE.MathUtils.clamp(hj.pitch.x, -0.22, 0.22) - pLX * 0.30 + st.bal.oLeanX * 0.55;
    st.hips.rotation.z = THREE.MathUtils.clamp(hj.roll.x, -0.26, 0.26) - pLZ * 0.25 + st.bal.oLeanZ * 0.45;
    st.hips.rotation.y += THREE.MathUtils.clamp(hj.yaw.x, -0.30, 0.30);
    st.hips.position.y -= st.bal.oDip;

    // ----- Feet IK: planted feet, balance steps, pivot step -----
    const hipsInvQ = _npcSysHipsQ.setFromEuler(st.hips.rotation).invert();
    const footX = playerAnim ? 0.082 - 0.012 * stride : 0.062 - 0.010 * stride;
    lunaLegIK(-1, walk, step, stride, footX, st.hips.position, hipsInvQ, st.hips.rotation.x,
      st.legL, B.upleg, B.loleg, duty, B.ankleY, st.bal.fL[0], st.bal.fL[1], st.bal.fL[2], B.hipX);
    lunaLegIK(1, walk + Math.PI, step, stride, footX, st.hips.position, hipsInvQ, st.hips.rotation.x,
      st.legR, B.upleg, B.loleg, duty, B.ankleY, st.bal.fR[0], st.bal.fR[1], st.bal.fR[2], B.hipX);

    if (stepEnv > 0.001) {
      const leadL = st.turnSign > 0;
      const leadHip = leadL ? st.legL : st.legR;
      const support = leadL ? st.legR : st.legL;
      const lift = stepEnv;
      leadHip.hip.rotation.x -= 0.55 * lift;
      leadHip.hip.rotation.z += (leadL ? 1 : -1) * 0.14 * lift;
      leadHip.knee.rotation.x += 0.95 * lift;
      leadHip.ankle.rotation.x -= 0.20 * lift;
      support.knee.rotation.x += 0.20 * lift;
      support.hip.rotation.z += (leadL ? -1 : 1) * 0.05 * lift;
    }

    // ----- Arms -----
    if (playerAnim) {
      // Player animation: a long arm swing, elbows close to the body.
      const armA = 0.50;
      const swArmP = Math.sin(walk - 0.22);
      const swElbP = Math.sin(walk - 0.10);
      const armWalkP = stride * (1 - 0.6 * stepEnv);
      st.armL.shoulder.rotation.x = armA * swArmP * armWalkP + 0.035 * idleW * Math.sin(idle * 0.8);
      st.armR.shoulder.rotation.x = -armA * swArmP * armWalkP + 0.035 * idleW * Math.sin(idle * 0.8 + 1.7);
      st.armL.shoulder.rotation.y = 0;
      st.armR.shoulder.rotation.y = 0;
      st.armL.shoulder.rotation.z = -(0.11 + 0.012 * idleW * Math.sin(idle * 0.9)) - 0.12 * stepEnv;
      st.armR.shoulder.rotation.z = (0.11 + 0.012 * idleW * Math.sin(idle * 0.9 + 1.2)) + 0.12 * stepEnv;
      st.armL.elbow.rotation.x = -(0.16 + 0.58 * armWalkP * Math.max(0, -swElbP) + 0.05 * idleW + 0.14 * stepEnv);
      st.armR.elbow.rotation.x = -(0.16 + 0.58 * armWalkP * Math.max(0, swElbP) + 0.05 * idleW + 0.14 * stepEnv);
      st.armL.elbow.rotation.y = 0;
      st.armR.elbow.rotation.y = 0;
      st.armL.elbow.rotation.z = 0;
      st.armR.elbow.rotation.z = 0;
      st.armL.wrist.rotation.x = 0.10 * armWalkP * Math.sin(walk - 0.45);
      st.armR.wrist.rotation.x = -0.10 * armWalkP * Math.sin(walk - 0.45);
      st.armL.wrist.rotation.z = 0;
      st.armR.wrist.rotation.z = 0;
    } else {
      const armWalk = 0.30 * (1 - 0.6 * stepEnv);
      const swElbow = Math.cos(walk - 0.10);
      st.armL.shoulder.rotation.x = armWalk * nswArm * stride + (0.03 + 0.022 * Math.sin(idle * 0.75)) * idleW;
      st.armR.shoulder.rotation.x = -armWalk * nswArm * stride + (-0.03 + 0.022 * Math.sin(idle * 0.75 + 1.6)) * idleW;
      st.armL.shoulder.rotation.y = 0;
      st.armR.shoulder.rotation.y = 0;
      st.armL.shoulder.rotation.z = -0.16 - 0.014 * sway * idleW - 0.12 * stepEnv;
      st.armR.shoulder.rotation.z = 0.16 - 0.014 * sway * idleW + 0.12 * stepEnv;
      st.armL.elbow.rotation.x = -(0.26 + 0.42 * armWalk * Math.max(0, -swElbow) * stride + 0.05 * idleW + 0.14 * stepEnv);
      st.armR.elbow.rotation.x = -(0.26 + 0.42 * armWalk * Math.max(0, swElbow) * stride + 0.05 * idleW + 0.14 * stepEnv);
      st.armL.elbow.rotation.y = 0;
      st.armR.elbow.rotation.y = 0;
      st.armL.elbow.rotation.z = 0;
      st.armR.elbow.rotation.z = 0;
      st.armL.wrist.rotation.x = 0.08 * armWalk * Math.sin(walk - 0.45) * stride + 0.04 * idleW * Math.sin(idle * 0.7);
      st.armR.wrist.rotation.x = -0.08 * armWalk * Math.sin(walk - 0.45) * stride + 0.04 * idleW * Math.sin(idle * 0.7 + 1.2);
      st.armL.wrist.rotation.z = 0;
      st.armR.wrist.rotation.z = 0;
    }
    // ----- Fight mode: guard up and hook punches (same system as the player) -----
    // The fight ends when the player leaves combat mode or turns Fight off,
    // so the NPC does not keep punching after the fight.
    if (fs.active && ((typeof combatMode !== 'undefined' && !combatMode) || (typeof fightMode !== 'undefined' && !fightMode))) {
      endNpcFight(st);
    }
    fs.guard += ((fs.active ? 1 : 0) - fs.guard) * (1 - Math.exp(-dt * 9));
    const fg = fs.guard;
    if (fg > 0.001) {
      // Virtual slider, like the player's fight slider: wind-up loads one arm
      // back, the strike swings it across in a hook. The same springs move it.
      if (fs.active) {
        fs.phaseT -= dt;
        if (fs.phase === 'wait') {
          if (fs.phaseT <= 0) {
            fs.side = Math.random() < 0.5 ? 0 : 1;   // 0 = left arm, 1 = right arm
            fs.phase = 'wind'; fs.phaseT = 0.20 + Math.random() * 0.10;
            fs.slideT = (fs.side === 1) ? 1 : -1;
            fs.hitDone = false;
            fs.stopX = null;
            fs.hasPrevFist[0] = false; fs.hasPrevFist[1] = false;
          }
        } else if (fs.phase === 'wind') {
          if (fs.phaseT <= 0) {
            // The strike holds the arm out long enough for the fist to land.
            fs.phase = 'strike'; fs.phaseT = 0.50;
            fs.slideT = (fs.side === 1) ? -1 : 1;
          }
        } else if (fs.phase === 'strike') {
          if (fs.phaseT <= 0) {
            fs.phase = 'wait'; fs.slideT = 0;
            fs.stopX = null;
            fs.hasPrevFist[0] = false; fs.hasPrevFist[1] = false;
            // Random pause between punches: a short pause, and sometimes a
            // longer rest, so he does not punch non-stop.
            const rest = Math.random();
            fs.phaseT = rest < 0.35
              ? 1.6 + Math.random() * 1.8
              : 0.55 + Math.random() * 0.9;
          }
        }
      } else {
        fs.slideT = 0;
      }
      // During the strike the knob is driven fast (like a hard swipe of the
      // player's slider), so the punch lands in about 0.25 s.
      const fStriking = fs.active && fs.phase === 'strike';
      spring(fs.slide, fs.slideT, fStriking ? 300 : 170, fStriking ? 16 : 3.2, dt);
      fs.slide.x = THREE.MathUtils.clamp(fs.slide.x, -1, 1);
      const fsn = fs.slide.x;
      const fright = THREE.MathUtils.clamp(fsn / 0.8, 0, 1);
      const fleft  = THREE.MathUtils.clamp(-fsn / 0.8, 0, 1);
      const prePunchX = [fs.punch[0].x, fs.punch[1].x];
      spring(fs.punch[0], fright - 0.32 * fleft, 320, 16, dt);
      spring(fs.punch[1], fleft - 0.32 * fright, 320, 16, dt);
      fs.punch[0].x = THREE.MathUtils.clamp(fs.punch[0].x, -0.38, 1.3);
      fs.punch[1].x = THREE.MathUtils.clamp(fs.punch[1].x, -0.38, 1.3);
      if (fs.punch[0].x <= -0.38 && fs.punch[0].v < 0) fs.punch[0].v = 0;
      if (fs.punch[1].x <= -0.38 && fs.punch[1].v < 0) fs.punch[1].v = 0;
      const fBob = Math.sin(st.idlePhase * 2.0) * 0.035 * fg;
      const fApply = (arm, side, sxx, bob) => {
        const ext = Math.max(0, sxx);
        const pull = Math.max(0, -sxx);
        // Same joint values as the player's guard and hook punch.
        const gX = side < 0 ? -0.88 : -0.78;
        const gY = side < 0 ? -0.14 :  0.14;
        const gZ = side < 0 ? -0.22 :  0.22;
        const gE = side < 0 ? -1.68 : -1.82;
        const pX = -0.85;
        const pY = side < 0 ?  1.35 : -1.35;
        const pZ = side < 0 ? -1.05 :  1.05;
        const pE = -1.10;
        const pk = pull / 0.45;
        const pSX = -0.10;
        const pSY = side * 0.15;
        const pSZ = side * 1.60;
        const pEX = -2.10;
        const sX = gX + pk * (pSX - gX) + ext * (pX - gX) + bob;
        const sY = gY + pk * (pSY - gY) + ext * (pY - gY);
        const sZ = gZ + pk * (pSZ - gZ) + ext * (pZ - gZ);
        const eX = gE + pk * (pEX - gE) + ext * (pE - gE);
        const wX = -0.28 + ext * (0.06 - (-0.28));
        arm.shoulder.rotation.x = THREE.MathUtils.lerp(arm.shoulder.rotation.x, sX, fg);
        arm.shoulder.rotation.y = THREE.MathUtils.lerp(arm.shoulder.rotation.y, sY, fg);
        arm.shoulder.rotation.z = THREE.MathUtils.lerp(arm.shoulder.rotation.z, sZ, fg);
        arm.elbow.rotation.x = THREE.MathUtils.lerp(arm.elbow.rotation.x, eX, fg);
        const eZ = (side < 0 ? 0.26 : -0.26) * (1 - 0.9 * ext);
        arm.elbow.rotation.z = THREE.MathUtils.lerp(arm.elbow.rotation.z, eZ, fg);
        arm.wrist.rotation.x = THREE.MathUtils.lerp(arm.wrist.rotation.x, wX, fg);
      };
      fApply(st.armL, -1, fs.punch[0].x, fBob);
      fApply(st.armR,  1, fs.punch[1].x, fBob);
      // The torso twists with the punch, like the player's.
      const fExtL = Math.max(0, fs.punch[0].x), fExtR = Math.max(0, fs.punch[1].x);
      const fPullL = Math.max(0, -fs.punch[0].x), fPullR = Math.max(0, -fs.punch[1].x);
      const fTwist = (fExtL - fExtR) * 0.72 + (fPullR - fPullL) * 0.42;
      st.spine.rotation.y += fTwist * 0.55 * fg;
      st.spine.rotation.x += (fExtL + fExtR) * 0.17 * fg;
      // Auto-aim: like the player's punch, the striking arm turns toward the
      // player's face as it extends, so the fist lands on the head and not
      // in the air. The aim point is on the face surface (the head radius is
      // about 0.176, plus the palm half-size), not in the middle of the head,
      // so the fist stops at the face and does not go through it.
      const aimOn = fs.active && fs.phase === 'strike' && typeof cmbAimPunchArm === 'function';
      if (aimOn) {
        headGroup.getWorldPosition(_pFoe);
        const ax = _pFoe.x - root.position.x, az = _pFoe.z - root.position.z;
        const al = Math.hypot(ax, az);
        if (al > 0.001) {
          _pFoe.x -= (ax / al) * 0.235;
          _pFoe.z -= (az / al) * 0.235;
        }
        _fitAim.copy(_pFoe);
        cmbAimPunchArm(st.armL, fs.punch[0].x, fg, _pFoe);
        cmbAimPunchArm(st.armR, fs.punch[1].x, fg, _pFoe);
      }
      // ---- Collision between the two bodies ----
      // Both characters have the same shapes: a head ball, a torso capsule
      // (hips to chest) and two arms. Each arm turns about its shoulder to
      // stay outside the other body. If the arm points straight into the
      // body and cannot turn away, the punch shortens until the hand rests
      // on the surface. This runs during the fight and when the two are
      // close in combat mode.
      if (!hug && !holding && !rag && distP < 1.15) {
        fillBodyShapes(st.headGroup, st.hips, st.chest, st.armL, st.armR, _colObsN);
        fillBodyShapes(headGroup, hips, chest, armL, armR, _colObsP);
        // Player arms first, against this NPC body.
        const fixPlayerArm = (arm, idx) => {
          const isPunch = (typeof cmbPunch !== 'undefined') && cmbPunch[idx].x > 0.05;
          let still = armOutside(arm, _colObsN, 8, 2, isPunch);
          if (still > 0.006 && isPunch) {
            cmbPunch[idx].x = Math.max(0.05, cmbPunch[idx].x - still * 4.0);
            if (cmbPunch[idx].v > 0) cmbPunch[idx].v = 0;
            armOutside(arm, _colObsN, 8, 2, isPunch);
          }
        };
        fixPlayerArm(armL, 0);
        fixPlayerArm(armR, 1);
        // The player arms moved: refresh the player shapes, then do the NPC arms.
        fillBodyShapes(headGroup, hips, chest, armL, armR, _colObsP);
        const fixNpcArm = (arm, side) => {
          const idx = side < 0 ? 0 : 1;
          const isStrikeArm = aimOn && fs.side === idx;
          const isPunch = fs.punch[idx].x > 0.05;
          let still = armOutside(arm, _colObsP, 8, 2, isPunch);
          if (still > 0.006 && isPunch) {
            fs.punch[idx].x = Math.max(0.05, fs.punch[idx].x - still * 4.0);
            if (fs.punch[idx].v > 0) fs.punch[idx].v = 0;
            fApply(arm, side, fs.punch[idx].x, fBob);
            if (isStrikeArm) cmbAimPunchArm(arm, fs.punch[idx].x, fg, _fitAim);
            armOutside(arm, _colObsP, 8, 2, isPunch);
          }
        };
        fixNpcArm(st.armL, -1);
        fixNpcArm(st.armR, 1);
      }
      // Hand contact test: the hand counts as a hit when it touches the face
      // (the head) or the chest. The test runs on every frame of the strike, and
      // it checks the path the hand moved since the last frame. So a fast punch
      // cannot pass through the face without a hit. The wind-up is not tested:
      // the hand is in guard near the face before the punch starts.
      if (fs.active && fs.phase === 'strike' && fs.punch[fs.side].x > 0.12) {
        const sidx = fs.side;
        const farm = sidx === 0 ? st.armL : st.armR;
        farm.wrist.updateWorldMatrix(true, false);
        _pFist.set(0, -0.045, 0).applyMatrix4(farm.wrist.matrixWorld);
        const prev = fs.prevFist[sidx];
        const hasPrev = fs.hasPrevFist[sidx];
        // Head (face) target.
        headGroup.updateWorldMatrix(true, false);
        _pFoe.setFromMatrixPosition(headGroup.matrixWorld);
        const hdist = handToPoint(prev, _pFist, hasPrev, _pFoe, _hitDirH);
        const hT = _hitT;
        // Chest target: for hits on the upper body.
        let cdist = Infinity, cT = 1;
        if (typeof chest !== 'undefined' && chest.getWorldPosition) {
          chest.getWorldPosition(_pFoe);
          cdist = handToPoint(prev, _pFist, hasPrev, _pFoe, _hitDirC);
          cT = _hitT;
        }
        prev.copy(_pFist);
        fs.hasPrevFist[sidx] = true;
        // Contact radii: the head surface plus the palm, and the chest plus the palm.
        const HIT_HEAD = 0.245, HIT_CHEST = 0.235;
        const onHead = hdist < HIT_HEAD;
        const onChest = cdist < HIT_CHEST;
        if (!fs.hitDone && (onHead || onChest)) {
          fs.hitDone = true;
          const dir = onHead ? _hitDirH : _hitDirC;
          let hfx = dir.x, hfz = dir.z;
          const hfl = Math.hypot(hfx, hfz);
          if (hfl > 0.001) { hfx /= hfl; hfz /= hfl; }
          else { hfx = Math.sin(root.rotation.y); hfz = Math.cos(root.rotation.y); }
          const fpow = THREE.MathUtils.clamp(Math.abs(fs.punch[sidx].v) * 0.035 + 0.45, 0.45, 1.2);
          if (typeof playerTakeHit === 'function') playerTakeHit(hfx, hfz, fpow);
          // The hand stops on the face: the punch does not go through the head.
          // The stop point is where on the hand path the contact happened, so
          // a fast frame cannot push the hand past the face.
          const xNow = fs.punch[sidx].x;
          const tHit = onHead ? hT : cT;
          fs.stopX = prePunchX[sidx] + (xNow - prePunchX[sidx]) * tHit;
        }
        // Hold the hand at the contact point until the strike ends.
        if (fs.stopX !== null && fs.punch[sidx].x > fs.stopX) {
          fs.punch[sidx].x = fs.stopX;
          if (fs.punch[sidx].v > 0) fs.punch[sidx].v = 0;
        }
      }
    }

    const ba = st.bal.oArm;
    if (ba > 0.001) {
      st.armL.shoulder.rotation.z -= ba * 0.95;
      st.armR.shoulder.rotation.z += ba * 0.95;
      st.armL.shoulder.rotation.x -= ba * 0.55;
      st.armR.shoulder.rotation.x -= ba * 0.55;
      st.armL.elbow.rotation.x -= ba * 0.65;
      st.armR.elbow.rotation.x -= ba * 0.65;
    }

    // Arm jiggle physics: the shoulders and elbows have springs, so a hit
    // swings the arms like loose limbs and they settle again.
    const ajL = st.armJig.l, ajR = st.armJig.r;
    for (const aj of [ajL, ajR]) {
      spring(aj.sx, 0, 95, 7.0, dt);
      spring(aj.sy, 0, 95, 7.5, dt);
      spring(aj.sz, 0, 95, 7.0, dt);
      spring(aj.ex, 0, 120, 8.0, dt);
    }
    st.armL.shoulder.rotation.x += THREE.MathUtils.clamp(ajL.sx.x, -0.50, 0.50);
    st.armL.shoulder.rotation.y += THREE.MathUtils.clamp(ajL.sy.x, -0.35, 0.35);
    st.armL.shoulder.rotation.z += THREE.MathUtils.clamp(ajL.sz.x, -0.35, 0.35);
    st.armL.elbow.rotation.x += THREE.MathUtils.clamp(ajL.ex.x, -0.90, 0.50);
    st.armR.shoulder.rotation.x += THREE.MathUtils.clamp(ajR.sx.x, -0.50, 0.50);
    st.armR.shoulder.rotation.y += THREE.MathUtils.clamp(ajR.sy.x, -0.35, 0.35);
    st.armR.shoulder.rotation.z += THREE.MathUtils.clamp(ajR.sz.x, -0.35, 0.35);
    st.armR.elbow.rotation.x += THREE.MathUtils.clamp(ajR.ex.x, -0.90, 0.50);

    // ----- Look around and head look -----
    const L = st.look;
    L.aroundTimer -= dt;
    if (L.aroundTimer <= 0) {
      L.aroundTimer = 1.4 + Math.random() * 2.6;
      if (Math.random() < 0.60) {
        L.aroundYawT = (Math.random() - 0.5) * 1.5;
        L.aroundPitchT = (Math.random() - 0.5) * 0.30;
      } else {
        L.aroundYawT = 0;
        L.aroundPitchT = 0;
      }
    }
    const laLerp = 1 - Math.exp(-dt * 2.4);
    L.aroundYaw += (L.aroundYawT - L.aroundYaw) * laLerp;
    L.aroundPitch += (L.aroundPitchT - L.aroundPitch) * laLerp;

    const idleNYaw = playerAnim
      ? 0.07 * stride * nsw + 0.075 * idleW * Math.sin(idle * 0.43)
      : 0.05 * Math.sin(idle * 0.36) * idleW;
    const idleNPitch = playerAnim
      ? 0.018 * idleW * Math.sin(idle * 0.7) - 0.02 * idleW
      : 0.012 * Math.sin(idle * 0.5) * idleW;
    let targetHeadYaw = idleNYaw;
    let targetHeadPitch = idleNPitch;
    let lookW = 0;
    let bodyTargetYaw = 0;
    let bodyTargetPitch = 0;

    _lookPickSwitch(root, root.position.x, root.position.z, L.pick, dt);
    let lookHead = _lookPickHead;
    let lookDist = _lookPickDist;
    if (interact) { lookHead = headGroup; lookDist = distP; }

    const partFocus = (typeof _hipPartFocus === 'function') ? _hipPartFocus(root) : 0;
    if (partFocus > 0 && !hug && !holding && !interact) {
      _hipPartLookTarget(_lookTarget);
      st.chest.updateWorldMatrix(true, false);
      st.chest.worldToLocal(_lookLocal.copy(_lookTarget));
      const ndx = _lookLocal.x - st.headGroup.position.x;
      const ndy = _lookLocal.y - st.headGroup.position.y;
      const ndz = _lookLocal.z - st.headGroup.position.z;
      const yawToFace = Math.atan2(ndx, ndz);
      const pitchToFace = -Math.atan2(ndy, Math.hypot(ndx, ndz));
      const cy2 = THREE.MathUtils.clamp(yawToFace, -0.88, 0.88);
      const cp2 = THREE.MathUtils.clamp(pitchToFace, -0.45, 1.0);
      targetHeadYaw = THREE.MathUtils.lerp(idleNYaw, cy2, partFocus);
      targetHeadPitch = THREE.MathUtils.lerp(idleNPitch, cp2, partFocus);
      bodyTargetYaw = cy2 * partFocus * 0.60;
      bodyTargetPitch = cp2 * partFocus * 0.32;
      lookW = Math.max(lookW, partFocus);
    } else if (!hug && !holding && lookHead && (lookDist < 5.2 || interact) && lookDist > 0.15) {
      lookW = interact ? 1 : smoothstep(5.2, 2.8, lookDist) * (1 - 0.35 * stride) * (1 - 0.9 * turnEnv);
      lookHead.localToWorld(_lookTarget.set(0, 0.018, 0.160));
      st.chest.updateWorldMatrix(true, false);
      st.chest.worldToLocal(_lookLocal.copy(_lookTarget));
      const ndx = _lookLocal.x - st.headGroup.position.x;
      const ndy = _lookLocal.y - st.headGroup.position.y;
      const ndz = _lookLocal.z - st.headGroup.position.z;
      const yawToFace = Math.atan2(ndx, ndz);
      const pitchToFace = -Math.atan2(ndy, Math.hypot(ndx, ndz));
      const cy2 = THREE.MathUtils.clamp(yawToFace, -0.88, 0.88);
      const cp2 = THREE.MathUtils.clamp(pitchToFace, -0.45, 0.45);
      targetHeadYaw = THREE.MathUtils.lerp(idleNYaw, cy2, lookW);
      targetHeadPitch = THREE.MathUtils.lerp(idleNPitch, cp2, lookW);
      bodyTargetYaw = cy2 * lookW * 0.60;
      bodyTargetPitch = cp2 * lookW * 0.24;
    }

    const lookAroundW = 1 - smoothstep(0.35, 0.85, lookW);
    targetHeadYaw += L.aroundYaw * lookAroundW;
    targetHeadPitch += L.aroundPitch * lookAroundW;

    const headLerp = 1 - Math.exp(-dt * 6.0);
    L.yaw += (targetHeadYaw - L.yaw) * headLerp;
    L.pitch += (targetHeadPitch - L.pitch) * headLerp;
    L.bodyYaw += (bodyTargetYaw - L.bodyYaw) * headLerp;
    L.bodyPitch += (bodyTargetPitch - L.bodyPitch) * headLerp;
    st.chest.rotation.y = L.bodyYaw;
    st.chest.rotation.x = L.bodyPitch;

    // Upper body jiggle physics: the spine and chest rock with soft springs,
    // so a hit to the head moves the whole upper body and it settles again.
    const tg = st.torsoJig;
    spring(tg.pitch, 0, 105, 7.0, dt);
    spring(tg.roll, 0, 105, 7.0, dt);
    spring(tg.yaw, 0, 105, 7.5, dt);
    spring(tg.cpitch, 0, 130, 8.0, dt);
    spring(tg.croll, 0, 130, 8.0, dt);
    spring(tg.cyaw, 0, 130, 8.5, dt);
    const tjP = THREE.MathUtils.clamp(tg.pitch.x, -0.26, 0.26);
    const tjR = THREE.MathUtils.clamp(tg.roll.x, -0.26, 0.26);
    const tjY = THREE.MathUtils.clamp(tg.yaw.x, -0.20, 0.20);
    st.spine.rotation.x += tjP;
    st.spine.rotation.z += tjR;
    st.spine.rotation.y += tjY;
    st.chest.rotation.x += THREE.MathUtils.clamp(tg.cpitch.x, -0.22, 0.22);
    st.chest.rotation.z = THREE.MathUtils.clamp(tg.croll.x, -0.22, 0.22);
    st.chest.rotation.y += THREE.MathUtils.clamp(tg.cyaw.x, -0.18, 0.18);

    // Head jiggle physics: a loose, soft neck spring. The head moves on its
    // own, apart from the body, so a punch makes it snap and wobble clearly.
    const jg = st.headJig;
    spring(jg.rx, 0, 80, 3.6, dt);
    spring(jg.ry, 0, 90, 4.2, dt);
    spring(jg.rz, 0, 80, 3.6, dt);
    spring(jg.px, 0, 140, 5.5, dt);
    spring(jg.pz, 0, 140, 5.5, dt);
    st.headGroup.position.x = THREE.MathUtils.clamp(jg.px.x, -0.085, 0.085);
    st.headGroup.position.z = THREE.MathUtils.clamp(jg.pz.x, -0.085, 0.085);
    st.headGroup.rotation.y = L.yaw - L.bodyYaw + (turnLead - turnSpineLead) + THREE.MathUtils.clamp(jg.ry.x, -0.60, 0.60) - (playerAnim ? 0.05 * stride * nsw : 0);
    st.headGroup.rotation.x = THREE.MathUtils.clamp(jg.rx.x, -0.75, 0.75) + L.pitch - L.bodyPitch + 0.008 * Math.sin(idle * 0.6) * idleW * (1 - lookW) +
      talkBounce * 0.12 - 0.015 * idleW * (1 - lookW) - ln * 0.45 + turnCrouch * 0.8;
    st.headGroup.rotation.z = THREE.MathUtils.clamp(jg.rz.x, -0.70, 0.70) + hsz + (playerAnim
      ? 0.020 * stride * nsw
      : -0.020 * stride * ncw - 0.015 * sway * idleW + 0.015 * Math.sin(idle * 0.4) * idleW);

    // Neck follows the head turn.
    st.neckGroup.rotation.y = st.headGroup.rotation.y * 0.35;
    st.neckGroup.rotation.x = st.headGroup.rotation.x * 0.30;
    st.neckGroup.rotation.z = st.headGroup.rotation.z * 0.15;

    // ----- Hit reaction overlay -----
    if (st.hit.time > 0) {
      st.hit.time -= dt;
      const k = Math.max(0, st.hit.time / 0.45);
      const s = Math.sin(k * Math.PI);
      const cyh = Math.cos(root.rotation.y), syh = Math.sin(root.rotation.y);
      const lx = st.hit.dirX * cyh - st.hit.dirZ * syh;
      const lz = st.hit.dirX * syh + st.hit.dirZ * cyh;
      st.spine.rotation.x += s * lz * 0.38;
      st.spine.rotation.z += s * lx * 0.28;
      st.headGroup.rotation.x += s * lz * 0.30;
      st.headGroup.rotation.z += s * lx * 0.22;
      st.armL.shoulder.rotation.x -= s * 0.32;
      st.armR.shoulder.rotation.x -= s * 0.32;
      st.armL.shoulder.rotation.z -= s * 0.22;
      st.armR.shoulder.rotation.z += s * 0.22;
      st.armL.elbow.rotation.x -= s * 0.50;
      st.armR.elbow.rotation.x -= s * 0.50;
      st.hips.position.y -= s * 0.02;
    }

    // ----- Eyes: blink, gaze and closed eyes -----
    const bl = st.blink;
    bl.timer -= dt;
    if (bl.timer <= 0) {
      bl.timer = 2.2 + Math.random() * 2.8;
      bl.t = 0.14;
    }
    let blink = 0;
    if (bl.t > 0) {
      bl.t -= dt;
      blink = Math.sin(Math.max(0, bl.t) / 0.14 * Math.PI);
    }
    const eyeSY = Math.max(0.10, 1 - blink * 0.90);
    const closed = eyeSY < 0.55;
    if (typeof updateEyeGaze === 'function') {
      updateEyeGaze(st.eyes, st.gaze,
        THREE.MathUtils.clamp((targetHeadYaw - L.yaw) * 3.0, -1, 1),
        -THREE.MathUtils.clamp((targetHeadPitch - L.pitch) * 3.0, -1, 1),
        lookW, dt);
    }
    for (const eye of st.eyes) setFlatEyeClosed(eye, closed);

    // ----- Hand and head collision: the hands cannot pass through the head -----
    if (!hug && !holding) {
      collideHandWithHead(st, armL, dt);
      collideHandWithHead(st, armR, dt);
    }

    // ----- Collisions -----
    if (!hug && !holding && !rag) {
      // Player vs this NPC.
      const cdx = player.position.x - root.position.x;
      const cdz = player.position.z - root.position.z;
      const cd = Math.hypot(cdx, cdz);
      const minD = 0.40;
      if (cd < minD && cd > 0.0001) {
        const nx = cdx / cd, nz = cdz / cd;
        const overlap = minD - cd;
        player.position.x += nx * overlap * 0.35;
        player.position.z += nz * overlap * 0.35;
        const px = -nx * overlap * 0.65;
        const pz = -nz * overlap * 0.65;
        root.position.x += px;
        root.position.z += pz;
        st.push.slideX += px * 14;
        st.push.slideZ += pz * 14;
        const closing = Math.max(0, -(velX * nx + velZ * nz));
        bumpNpc(st, -nx, -nz, closing, root.rotation.y);
      }
      // Upper bodies: the chests cannot pass through each other, so the
      // torsos do not go through each other when the two lean forward.
      chest.updateWorldMatrix(true, false);
      _colA.setFromMatrixPosition(chest.matrixWorld);
      st.chest.updateWorldMatrix(true, false);
      _colB.setFromMatrixPosition(st.chest.matrixWorld);
      let bdx = _colA.x - _colB.x;
      let bdz = _colA.z - _colB.z;
      let bd = Math.hypot(bdx, bdz);
      const minBody = 0.33;
      if (bd < minBody) {
        if (bd < 0.0001) { bdx = 1; bdz = 0; bd = 1; }
        const nx = bdx / bd, nz = bdz / bd;
        const ov = minBody - bd;
        player.position.x += nx * ov * 0.45;
        player.position.z += nz * ov * 0.45;
        root.position.x -= nx * ov * 0.55;
        root.position.z -= nz * ov * 0.55;
        st.push.slideX -= nx * ov * 0.55 * 14;
        st.push.slideZ -= nz * ov * 0.55 * 14;
      }

      // This NPC vs every other NPC (pairs with another system NPC run once).
      const others = [];
      if (typeof npc !== 'undefined') others.push({ id: 1, root: npc });
      if (typeof npc2 !== 'undefined') others.push({ id: 2, root: npc2 });
      if (typeof npc3 !== 'undefined') others.push({ id: 3, root: npc3 });
      for (let i = 0; i < list.length; i++) others.push({ id: list[i].id, root: list[i].root });
      const lim = LIMIT - 0.05;
      const minN = 0.48;
      for (let i = 0; i < others.length; i++) {
        const o = others[i];
        if (o.root === root) continue;
        if (o.id > 3 && o.id < id) continue; // pair handled by the lower id
        if (ragOn(o.id)) continue;
        let ddx = root.position.x - o.root.position.x;
        let ddz = root.position.z - o.root.position.z;
        let dd = Math.hypot(ddx, ddz);
        if (dd >= minN) continue;
        if (dd < 0.0001) { ddx = 1; ddz = 0; dd = 1; }
        const nx = ddx / dd, nz = ddz / dd;
        const push = (minN - dd) * 0.5;
        root.position.x += nx * push;
        root.position.z += nz * push;
        o.root.position.x -= nx * push;
        o.root.position.z -= nz * push;
        root.position.x = THREE.MathUtils.clamp(root.position.x, -lim, lim);
        root.position.z = THREE.MathUtils.clamp(root.position.z, -lim, lim);
        o.root.position.x = THREE.MathUtils.clamp(o.root.position.x, -lim, lim);
        o.root.position.z = THREE.MathUtils.clamp(o.root.position.z, -lim, lim);
      }
    }
  }

  const _npcSysHipsQ = new THREE.Quaternion();

  // ---------- Fight-mode punch to the head: head jiggle physics only ----------
  // No damage and no knockout. The fist gives the head a push, then the
  // springs make it wobble and settle on its own.
  const _pFist = new THREE.Vector3();
  const _pHead = new THREE.Vector3();
  const _pFoe = new THREE.Vector3();
  const _hitDirH = new THREE.Vector3();
  const _hitDirC = new THREE.Vector3();
  const _fitHead = new THREE.Vector3();
  const _fitChest = new THREE.Vector3();
  const _fitAim = new THREE.Vector3();
  let _hitT = 1;   // where on the hand path (0..1) the contact is

  // Closest point on the hand path (prev -> cur) to pt. Returns the distance,
  // writes the direction from the hand to pt into out, and puts the point of
  // the path (0 = last frame, 1 = this frame) into _hitT.
  function handToPoint(prev, cur, hasPrev, pt, out) {
    if (hasPrev) {
      const sx = cur.x - prev.x, sy = cur.y - prev.y, sz = cur.z - prev.z;
      const sl = sx * sx + sy * sy + sz * sz;
      let t = sl > 1e-8 ? ((pt.x - prev.x) * sx + (pt.y - prev.y) * sy + (pt.z - prev.z) * sz) / sl : 1;
      t = t < 0 ? 0 : (t > 1 ? 1 : t);
      _hitT = t;
      out.set(pt.x - (prev.x + sx * t), pt.y - (prev.y + sy * t), pt.z - (prev.z + sz * t));
    } else {
      _hitT = 1;
      out.copy(pt).sub(cur);
    }
    return out.length();
  }

  // Turn the arm about its shoulder so the palm stays outside a body part
  // (the player's head or chest) at point pt. minD is the contact distance
  // from pt.
  function keepHandOffPoint(arm, pt, minD) {
    arm.wrist.updateWorldMatrix(true, false);
    _pFist.set(0, -0.045, 0).applyMatrix4(arm.wrist.matrixWorld);
    _hhErrV.copy(_pFist).sub(pt);
    const d = _hhErrV.length();
    if (d >= minD || d < 0.0001) return;
    // The palm is too close: push it out to minD from the head center.
    _hhErrV.multiplyScalar((minD - d) / d);
    arm.shoulder.updateWorldMatrix(true, true);
    arm.shoulder.getWorldPosition(_hhShPos);
    _hhDirV.copy(_pFist).sub(_hhShPos);
    const rl = _hhDirV.length();
    if (rl < 0.001) return;
    _hhDirV.multiplyScalar(1 / rl);
    _hhErrV.addScaledVector(_hhDirV, -_hhErrV.dot(_hhDirV));
    const elen = _hhErrV.length();
    if (elen < 0.0005) return;
    const ang = Math.min(elen / rl, 0.5);
    _hhAxisV.crossVectors(_hhDirV, _hhErrV).normalize();
    _hhQ1.setFromAxisAngle(_hhAxisV, ang);
    arm.shoulder.getWorldQuaternion(_hhQ2);
    _hhQ1.multiply(_hhQ2);
    arm.shoulder.parent.getWorldQuaternion(_hhQ2);
    _hhQ2.invert().multiply(_hhQ1);
    arm.shoulder.quaternion.copy(_hhQ2);
  }
  // ---------- Two-body collision (player <-> system NPC) ----------
  // Shapes: a head ball, a torso capsule (hips to chest) and both arms
  // (upper arm, forearm, palm). Each arm turns about its shoulder to stay
  // outside the other body. If the arm points straight into the body and
  // cannot turn away, the punch shortens until the hand rests on the
  // surface.
  const _colA = new THREE.Vector3();
  const _colB = new THREE.Vector3();
  const _colQ = new THREE.Vector3();
  const _colP = new THREE.Vector3();
  const _colM = new THREE.Vector3();
  const _colSh = new THREE.Vector3();
  const _colDir = new THREE.Vector3();
  const _colMove = new THREE.Vector3();
  const _colAxis = new THREE.Vector3();
  const _colQ1 = new THREE.Quaternion();
  const _colQ2 = new THREE.Quaternion();
  const _colPts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const _colObsN = [];
  const _colObsP = [];
  for (let i = 0; i < 8; i++) { _colObsN.push({ a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0, isArm: false }); _colObsP.push({ a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0, isArm: false }); }
  const COL_PART_R = [0.060, 0.050, 0.060];

  function fillBodyShapes(head, hipsObj, chestObj, aL, aR, out) {
    head.updateWorldMatrix(true, false);
    _colP.setFromMatrixPosition(head.matrixWorld);
    out[0].a.copy(_colP); out[0].b.copy(_colP); out[0].r = 0.180; out[0].isArm = false;
    hipsObj.updateWorldMatrix(true, false);
    _colP.setFromMatrixPosition(hipsObj.matrixWorld);
    chestObj.updateWorldMatrix(true, false);
    _colQ.setFromMatrixPosition(chestObj.matrixWorld);
    out[1].a.copy(_colP); out[1].b.copy(_colQ); out[1].r = 0.160; out[1].isArm = false;
    const arms = [aL, aR];
    let k = 2;
    for (let ai = 0; ai < 2; ai++) {
      const arm = arms[ai];
      arm.shoulder.updateWorldMatrix(true, false);
      _colP.setFromMatrixPosition(arm.shoulder.matrixWorld);
      arm.elbow.updateWorldMatrix(true, false);
      _colQ.setFromMatrixPosition(arm.elbow.matrixWorld);
      out[k].a.copy(_colP); out[k].b.copy(_colQ); out[k].r = 0.065; out[k].isArm = true; k++;
      arm.wrist.updateWorldMatrix(true, false);
      _colM.set(0, -0.045, 0).applyMatrix4(arm.wrist.matrixWorld);
      out[k].a.copy(_colQ); out[k].b.copy(_colM); out[k].r = 0.050; out[k].isArm = true; k++;
      out[k].a.copy(_colM); out[k].b.copy(_colM); out[k].r = 0.060; out[k].isArm = true; k++;
    }
    return out;
  }

  function closestOnSegment(a, b, p, out) {
    const sx = b.x - a.x, sy = b.y - a.y, sz = b.z - a.z;
    const sl = sx * sx + sy * sy + sz * sz;
    let t = sl > 1e-9 ? ((p.x - a.x) * sx + (p.y - a.y) * sy + (p.z - a.z) * sz) / sl : 0;
    t = t < 0 ? 0 : (t > 1 ? 1 : t);
    out.set(a.x + sx * t, a.y + sy * t, a.z + sz * t);
    return out;
  }

  function armPartsWorld(arm) {
    arm.wrist.updateWorldMatrix(true, false);
    _colPts[0].set(0, -0.045, 0).applyMatrix4(arm.wrist.matrixWorld);
    arm.elbow.updateWorldMatrix(true, false);
    _colPts[2].setFromMatrixPosition(arm.elbow.matrixWorld);
    _colPts[1].copy(_colPts[0]).add(_colPts[2]).multiplyScalar(0.5);
  }

  // Turn the arm about its shoulder so the arm point `pt` moves out from the
  // obstacle point `obs` to at least minD.
  function turnArmPointOff(arm, pt, obs, minD) {
    _colDir.copy(pt).sub(obs);
    const d = _colDir.length();
    if (d >= minD) return false;
    if (d < 0.0001) _colDir.set(0, 1, 0); else _colDir.multiplyScalar(1 / d);
    _colMove.copy(obs).addScaledVector(_colDir, minD).sub(pt);
    arm.shoulder.updateWorldMatrix(true, true);
    arm.shoulder.getWorldPosition(_colSh);
    _colDir.copy(pt).sub(_colSh);
    const rl = _colDir.length();
    if (rl < 0.02) return false;
    _colDir.multiplyScalar(1 / rl);
    _colMove.addScaledVector(_colDir, -_colMove.dot(_colDir));
    const elen = _colMove.length();
    if (elen < 0.0005) return false;
    const ang = Math.min(elen / rl, 0.45);
    _colAxis.crossVectors(_colDir, _colMove).normalize();
    _colQ1.setFromAxisAngle(_colAxis, ang);
    arm.shoulder.getWorldQuaternion(_colQ2);
    _colQ1.multiply(_colQ2);
    arm.shoulder.parent.getWorldQuaternion(_colQ2);
    _colQ2.invert().multiply(_colQ1);
    arm.shoulder.quaternion.copy(_colQ2);
    return true;
  }

  function armOutside(arm, obs, nObs, passes, skipArms) {
    for (let pass = 0; pass < passes; pass++) {
      let moved = false;
      armPartsWorld(arm);
      for (let k = 0; k < 3; k++) {
        const pt = _colPts[k];
        const pr = COL_PART_R[k];
        for (let oi = 0; oi < nObs; oi++) {
          const ob = obs[oi];
          if (skipArms && ob.isArm) continue;
          closestOnSegment(ob.a, ob.b, pt, _colQ);
          const dd = pt.distanceTo(_colQ);
          if (dd < ob.r + pr) {
            if (turnArmPointOff(arm, pt, _colQ, ob.r + pr)) { moved = true; armPartsWorld(arm); }
          }
        }
      }
      if (!moved) break;
    }
    armPartsWorld(arm);
    let still = 0;
    for (let k = 0; k < 2; k++) {
      const pt = _colPts[k];
      const pr = COL_PART_R[k];
      for (let oi = 0; oi < nObs; oi++) {
        const ob = obs[oi];
        if (skipArms && ob.isArm) continue;
        closestOnSegment(ob.a, ob.b, pt, _colQ);
        const ov = ob.r + pr - pt.distanceTo(_colQ);
        if (ov > still) still = ov;
      }
    }
    return still;
  }

  const _punchLatch = [false, false];

  // Hand and head collision. The palm is a small ball and the head is a
  // larger ball. When they meet, the arm turns so the palm stops on the head
  // surface, and the head gets a push that starts the jiggle springs.
  const _hhHandPos = new THREE.Vector3();
  const _hhHeadPos = new THREE.Vector3();
  const _hhShPos = new THREE.Vector3();
  const _hhDirV = new THREE.Vector3();
  const _hhErrV = new THREE.Vector3();
  const _hhAxisV = new THREE.Vector3();
  const _hhQ1 = new THREE.Quaternion();
  const _hhQ2 = new THREE.Quaternion();

  const _hhPrev = [new THREE.Vector3(), new THREE.Vector3()];
  const _hhHasPrev = [false, false];
  const _hhLastT = [0, 0];

  function collideHandWithHead(st, arm, dt) {
    const idx = (arm === armL) ? 0 : 1;
    // Palm position in the world.
    arm.wrist.updateWorldMatrix(true, false);
    _hhHandPos.set(0, -0.048, 0).applyMatrix4(arm.wrist.matrixWorld);

    // Palm speed, for the impact response.
    let hvx = 0, hvy = 0, hvz = 0;
    const nowMs = performance.now();
    if (_hhHasPrev[idx] && dt > 0.0001 && (nowMs - _hhLastT[idx]) < 200) {
      const invDt = 1 / dt;
      hvx = (_hhHandPos.x - _hhPrev[idx].x) * invDt;
      hvy = (_hhHandPos.y - _hhPrev[idx].y) * invDt;
      hvz = (_hhHandPos.z - _hhPrev[idx].z) * invDt;
    }
    _hhPrev[idx].copy(_hhHandPos);
    _hhHasPrev[idx] = true;
    _hhLastT[idx] = nowMs;
    // Head center in the world (it moves with the jiggle springs).
    st.headGroup.updateWorldMatrix(true, false);
    _hhHeadPos.setFromMatrixPosition(st.headGroup.matrixWorld);
    const dx = _hhHandPos.x - _hhHeadPos.x;
    const dy = _hhHandPos.y - _hhHeadPos.y;
    const dz = _hhHandPos.z - _hhHeadPos.z;
    const dist = Math.hypot(dx, dy, dz);
    const headR = 0.185 * st.body.headScale * st.ragdollScale;
    const handR = 0.062;
    const minD = headR + handR;
    if (dist >= minD) return;

    // Contact normal: from the head center to the palm.
    let nx, ny, nz;
    if (dist > 0.0001) { nx = dx / dist; ny = dy / dist; nz = dz / dist; }
    else { nx = Math.sin(player.rotation.y); ny = 0; nz = Math.cos(player.rotation.y); }
    const pen = minD - dist;

    // 1. The hand stops on the head surface. Turn the arm about the shoulder
    //    so the palm moves out by the overlap distance.
    arm.shoulder.updateWorldMatrix(true, true);
    arm.shoulder.getWorldPosition(_hhShPos);
    _hhDirV.copy(_hhHandPos).sub(_hhShPos);
    const rl = _hhDirV.length();
    if (rl > 0.001) {
      _hhDirV.multiplyScalar(1 / rl);
      _hhErrV.set(nx * pen, ny * pen, nz * pen);
      // Keep only the part of the push that turns the arm around the shoulder.
      _hhErrV.addScaledVector(_hhDirV, -_hhErrV.dot(_hhDirV));
      const elen = _hhErrV.length();
      if (elen > 0.0005) {
        const ang = Math.min(elen / rl, 0.5);
        _hhAxisV.crossVectors(_hhDirV, _hhErrV).normalize();
        _hhQ1.setFromAxisAngle(_hhAxisV, ang);
        arm.shoulder.getWorldQuaternion(_hhQ2);
        _hhQ1.multiply(_hhQ2);
        arm.shoulder.parent.getWorldQuaternion(_hhQ2);
        _hhQ2.invert().multiply(_hhQ1);
        arm.shoulder.quaternion.copy(_hhQ2);
      }
    }

    // 2. The arm is physics based: a fast hit stops the arm and knocks it
    //    back with the recoil spring. The hand rests on the head for a moment
    //    and cannot push through.
    const appr = -(hvx * nx + hvy * ny + hvz * nz); // speed into the head
    const punch = (arm === armL || arm === armR) ? ((typeof cmbPunch !== 'undefined') ? cmbPunch[idx] : null) : null;
    const recoil = (arm === armL || arm === armR) ? ((typeof cmbArmRecoil !== 'undefined') ? cmbArmRecoil[idx] : null) : null;
    const stop = (arm === armL || arm === armR) ? ((typeof cmbArmStop !== 'undefined') ? cmbArmStop[idx] : null) : null;
    const power = Math.min(1.0, pen * 16);
    if (appr > 0.3) {
      const p = Math.min(1.3, appr * 0.22 + 0.2);
      if (recoil) recoil.v -= 3.0 * p;
      if (stop) {
        stop.t = Math.max(stop.t, 0.09 + 0.10 * p);
        stop.x = Math.max(stop.x, punch ? punch.x : 0);
      }
      _punchLatch[idx] = true;
      hitHeadJig(st, -nx, -nz, Math.min(1.3, 0.45 + 0.75 * p));
      startNpcFight(st);
    } else {
      // Slow press: the hand keeps pushing the head, and the head wobbles.
      hitHeadJig(st, -nx, -nz, power);
    }

    // 3. While the arm is stuck on the head, the slider cannot extend it more.
    //    The arm stops at the contact point until the impact timer runs out
    //    and the slider pulls back.
    if (stop) {
      if (stop.t > 0) {
        stop.t -= dt;
        if (punch) {
          if (punch.x > stop.x) {
            punch.x = stop.x;
            if (punch.v > 0) punch.v = 0;
          }
          if (punch.x < stop.x) stop.x = punch.x;
          if (stop.x < 0) stop.x = 0;
        }
      } else {
        stop.x = 0;
      }
    }
  }

  // ---------- Fight mode (NPC against the player) ----------
  // A punch to the head starts a fight: the NPC puts up the same guard as
  // the player and throws the same slider hook punches with springs.
  // No damage and no knockout.
  function startNpcFight(st) {
    const f = st.fight;
    if (f.active) return;
    f.active = true;
    f.phase = 'wait';
    // A short random wait before the first punch.
    f.phaseT = 0.70 + Math.random() * 1.10;
    f.side = 0; f.hitDone = true; f.slideT = 0;
    st.following = false;
  }

  function endNpcFight(st) {
    const f = st.fight;
    if (!f.active) return;
    f.active = false; f.phase = 'wait'; f.slideT = 0;
    f.stopX = null; f.hasPrevFist[0] = false; f.hasPrevFist[1] = false;
  }

  function hitHeadJig(st, fx, fz, power) {
    const p = Math.max(0.02, Math.min(1.5, power));
    const cy = Math.cos(st.root.rotation.y), sy = Math.sin(st.root.rotation.y);
    const lx = fx * cy - fz * sy;
    const lz = fx * sy + fz * cy;
    const j = st.headJig;
    // The head takes a stronger push than the body: it snaps to the side of
    // the punch, then wobbles on its own while the body recovers.
    j.rx.v += lz * 5.6 * p;
    j.rz.v += lx * 6.2 * p;
    j.ry.v += lx * 2.4 * p + (Math.random() - 0.5) * 1.2 * p;
    j.px.v += lx * 0.42 * p;
    j.pz.v += lz * 0.34 * p;
    // The upper body takes a smaller push and rocks with the same impact.
    const t = st.torsoJig;
    t.pitch.v += lz * 2.0 * p;
    t.roll.v += lx * 2.2 * p;
    t.yaw.v += lx * 0.8 * p + (Math.random() - 0.5) * 0.4 * p;
    t.cpitch.v += lz * 1.5 * p;
    t.croll.v += lx * 1.7 * p;
    t.cyaw.v += lx * 0.7 * p;
    // Both arms swing and the elbows bend from the same hit.
    for (const aj of [st.armJig.l, st.armJig.r]) {
      aj.sx.v += -lz * 2.2 * p + (Math.random() - 0.5) * 0.6 * p;
      aj.sy.v += lz * 0.8 * p;
      aj.sz.v += lx * 1.6 * p;
      aj.ex.v += -1.8 * p * (0.7 + Math.random() * 0.6);
    }
    // Lower body: the hips rock, and the balance system shifts weight and
    // takes a small step to stay on the feet.
    const hj = st.hipJig;
    hj.pitch.v += lz * 2.0 * p;
    hj.roll.v += lx * 2.6 * p;
    hj.yaw.v += lx * 1.4 * p + (Math.random() - 0.5) * 0.5 * p;
    const b = st.bal;
    b.vX += lz * 1.5 * p;
    b.vZ -= lx * 1.9 * p;
    b.vDip += 0.45 * p;
    b.vArm += 2.0 * p;
    b.stun = Math.max(b.stun, 0.10 + 0.14 * p);
    b.cool = Math.max(b.cool, 0.20);
    b.calmT = 0;
    b.stepsLeft = Math.max(b.stepsLeft, p > 0.55 ? 2 : 1);
  }

  // Called every frame from the fight block in 13-animate.js, once for each arm.
  // latchIdx: 0 = left arm, 1 = right arm. One hit for each punch.
  function punchImpactCheck(arm, latchIdx, punchState, ext, fb, dt) {
    if (ext < 0.2) { _punchLatch[latchIdx] = false; return; }
    if (_punchLatch[latchIdx] || ext < 0.5 || fb < 0.5) return;
    arm.wrist.updateWorldMatrix(true, false);
    _pFist.set(0, -0.045, 0).applyMatrix4(arm.wrist.matrixWorld);
    for (let i = 0; i < list.length; i++) {
      const st = list[i];
      if (ragOn(st.id)) continue;
      st.headGroup.updateWorldMatrix(true, false);
      _pHead.setFromMatrixPosition(st.headGroup.matrixWorld);
      const dx = _pHead.x - _pFist.x;
      const dy = _pHead.y - _pFist.y;
      const dz = _pHead.z - _pFist.z;
      const d = Math.hypot(dx, dy, dz);
      const reach = 0.24 * st.body.headScale * st.ragdollScale + 0.03;
      if (d > reach) continue;
      _punchLatch[latchIdx] = true;
      let fx = dx, fz = dz;
      const fl = Math.hypot(fx, fz);
      if (fl > 0.0001) { fx /= fl; fz /= fl; }
      else { fx = Math.sin(player.rotation.y); fz = Math.cos(player.rotation.y); }
      const power = THREE.MathUtils.clamp(Math.abs(punchState.v) * 0.05 + ext * 0.7, 0.45, 1.4);
      hitHeadJig(st, fx, fz, power);
      startNpcFight(st);
      break;
    }
  }

  // ---------- Public API ----------
  window.NPCSystem = {
    list: list,
    byId: byId,
    create: createNpc,
    get: function (id) { return byId[id] || null; },
    update: function (dt) {
      for (let i = 0; i < list.length; i++) updateNpc(list[i], dt);
    },
    roots: function () {
      const out = [];
      for (let i = 0; i < list.length; i++) out.push(list[i].root);
      return out;
    },
    // Add the system NPCs to the mutual look list of 13-animate.js.
    addLookChars: function (arr) {
      for (let i = 0; i < list.length; i++) {
        const st = list[i];
        let has = false;
        for (let k = 0; k < arr.length; k++) if (arr[k].root === st.root) { has = true; break; }
        if (!has) arr.push({ root: st.root, head: st.headGroup });
      }
    },
    // Head targets for the combat auto-aim in 13-animate.js.
    headTargets: function () {
      const out = [];
      for (let i = 0; i < list.length; i++) out.push({ id: list[i].id, root: list[i].root, head: list[i].headGroup });
      return out;
    },
    pick: function (id, part) {
      const st = byId[id];
      if (!st) return undefined;
      switch (part) {
        case undefined: return st.root;
        case 'Hips': return st.hips;
        case 'Spine': return st.spine;
        case 'HeadGroup': return st.headGroup;
        case 'ArmL': return st.armL;
        case 'ArmR': return st.armR;
        case 'LegL': return st.legL;
        case 'LegR': return st.legR;
      }
      return undefined;
    },
    pushOf: function (id) { return byId[id] ? byId[id].push : null; },
    hitReaction: function (id, fx, fz) {
      const st = byId[id];
      if (!st) return;
      const L = Math.hypot(fx, fz) || 1;
      const dx = fx / L, dz = fz / L;
      st.hit.time = 0.45;
      st.hit.dirX = dx;
      st.hit.dirZ = dz;
      st.push.slideX += dx * 0.8;
      st.push.slideZ += dz * 0.8;
      const cy = Math.cos(st.root.rotation.y), sy = Math.sin(st.root.rotation.y);
      const lx = dx * cy - dz * sy;
      const lz = dx * sy + dz * cy;
      st.push.leanZ.v -= lx * 5;
      st.push.leanX.v += lz * 5;
    },
    punchImpactCheck: punchImpactCheck,
    hitHeadJig: function (id, fx, fz, power) { if (byId[id]) hitHeadJig(byId[id], fx, fz, power); },
    talk: function (id) { if (byId[id]) byId[id].talkAnim = 1.0; },
    velZero: function (id) { if (byId[id]) { byId[id].velX = 0; byId[id].velZ = 0; } },
    buttons: function () {
      const out = [];
      for (let i = 0; i < list.length; i++) if (list[i].btn) out.push(list[i].btn);
      return out;
    }
  };

  // ============ NEW NPC: Leo (male) ============
  // Male body type: bigger frame and wider shoulders, built from the same
  // body system as the other NPCs. Simple T-shirt, pants and shoes.
  const MALE_BODY = {
    scale: 0.97,
    headScale: 1.0,
    limb: 1.50,
    torso: 1.40,
    hipY: 0.92,
    hipX: 0.088,
    upleg: 0.44,
    loleg: 0.40,
    walkHipsY: 0.92,
    ankleY: 0.08,
    chestY: 0.195,
    headY: 0.70,
    shoulderX: 0.172,
    shoulderY: 0.392,
    armR: 0.285,
    foreR: 0.255
  };

  createNpc({
    id: 4,
    key: 'leo',
    name: 'Leo',
    x: 1.4,
    z: 1.7,
    yaw: Math.PI * 0.86,
    body: MALE_BODY,
    strideMax: 0.50,
    anim: 'male',
    clothes: { top: 0x3f6fb5, bottom: 0x2e3a52, shoes: 0x1d2028, sole: 0xd9d5cb },
    hair: 0x2b1d14,
    eyes: '#5a3a1e',
    lines: [
      "Hey, I'm Leo. Nice to meet you!",
      "Cool room! Want to hang out?",
      "Tell me to follow you. I will come along.",
      "I like your style."
    ]
  });
})();
