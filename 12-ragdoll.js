// ============ CANNON RAGDOLL (heavy hierarchy, fast fall) ============
(function () {
  const dropBtn = document.getElementById('dropBtn');
  if (dropBtn) dropBtn.textContent = 'Ragdoll ✓';
  const getUpBtn = document.getElementById('getUpBtn');

  let world = null;
  let playerRd = null;
  let playerKin = null;
  // One entry for each NPC that is in ragdoll now. Each NPC is separate.
  const npcRds = []; // { rd, id, isLuna, isMia, timer }
  let active = false;

  function refreshActive() {
    active = !!playerRd || npcRds.length > 0;
    // The Get Up button shows while any ragdoll is active.
    if (getUpBtn) getUpBtn.classList.toggle('show', active);
  }
  function getNpcEntry(id) {
    for (let i = 0; i < npcRds.length; i++) if (npcRds[i].id === id) return npcRds[i];
    return null;
  }
  function npcActiveById(id) {
    if (typeof id === 'undefined') return npcRds.length > 0;
    return !!getNpcEntry(id);
  }
  function npcRootById(id) {
    if (window.NPCSystem && window.NPCSystem.get && window.NPCSystem.get(id)) {
      return window.NPCSystem.get(id).root;
    }
    if (id === 3) return npc3;
    if (id === 2) return npc2;
    return npc;
  }

  const PLAYER_KIN_GROUP = 1 << 23;

  function initWorld() {
    if (typeof CANNON === 'undefined') return null;
    const w = new CANNON.World();

    // Strong downward gravity: fast, heavy fall
    w.gravity.set(0, -20.0, 0);

    w.broadphase = new CANNON.NaiveBroadphase();
    // 12 solver passes are enough for the joint limits and keep the phone fast.
    // 30 passes made the frame rate drop while the ragdoll was active.
    w.solver.iterations = 12;

    // Heavy, grounded contacts: high friction, near-zero bounce, soft contact
    w.defaultContactMaterial.friction = 0.48;
    w.defaultContactMaterial.restitution = 0.015;
    w.defaultContactMaterial.contactEquationStiffness = 5e6;
    w.defaultContactMaterial.contactEquationRelaxation = 4;

    const ground = new CANNON.Body({ mass: 0 });
    ground.addShape(new CANNON.Plane());
    ground.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
    ground.collisionFilterGroup = 1;
    ground.collisionFilterMask = -1;
    w.addBody(ground);

    function wall(x, z, rotY) {
      const b = new CANNON.Body({ mass: 0 });
      b.addShape(new CANNON.Plane());
      b.position.set(x, 0, z);
      b.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), rotY);
      b.collisionFilterGroup = 1;
      b.collisionFilterMask = -1;
      w.addBody(b);
    }
    wall(0, -INNER, 0);
    wall(0,  INNER, Math.PI);
    wall(-INNER, 0,  Math.PI / 2);
    wall( INNER, 0, -Math.PI / 2);

    return w;
  }

  const BONE_ORDER = ['hips','spine','head','armL','armR','elbowL','elbowR','legL','legR','kneeL','kneeR'];

  const NO_COLLIDE = {
    hips:   ['spine','legL','legR'],
    spine:  ['hips','head'],
    head:   ['spine'],
    armL:   ['elbowL'],
    armR:   ['elbowR'],
    elbowL: ['armL'],
    elbowR: ['armR'],
    legL:   ['hips','kneeL'],
    legR:   ['hips','kneeR'],
    kneeL:  ['legL'],
    kneeR:  ['legR']
  };

  // Strong weight hierarchy (based on human body-segment mass fractions):
  //   spine (upper torso) ~34%  |  hips (pelvis+lower torso) ~23%  |  head ~8.5%
  //   thighs ~8.5% each         |  shanks (knees) ~4.3% each
  //   upper arms ~2.8% each     |  forearms (elbows) ~1.4% each
  // Heavy torso drives the fall; light limbs trail and droop naturally.
  const BONE_DEFS = {
    hips:   { mass: 16,   boxes: [[0.14, 0.11, 0.11, 0, 0.02, 0]] },
    spine:  { mass: 24,   boxes: [[0.15, 0.22, 0.11, 0, 0.25, 0]] },
    head:   { mass: 6,    boxes: [[0.15, 0.16, 0.15, 0, 0.02, 0]] },
    legL:   { mass: 6,    boxes: [[0.07, 0.22, 0.07, 0, -0.22, 0]] },
    legR:   { mass: 6,    boxes: [[0.07, 0.22, 0.07, 0, -0.22, 0]] },
    kneeL:  { mass: 3.0,  boxes: [[0.06, 0.20, 0.06, 0, -0.20, 0]] },
    kneeR:  { mass: 3.0,  boxes: [[0.06, 0.20, 0.06, 0, -0.20, 0]] },
    armL:   { mass: 2.0,  boxes: [[0.044, 0.15, 0.044, 0, -0.15, 0]] },
    armR:   { mass: 2.0,  boxes: [[0.044, 0.15, 0.044, 0, -0.15, 0]] },
    elbowL: { mass: 1.0,  boxes: [[0.04, 0.135, 0.04, 0, -0.135, 0]] },
    elbowR: { mass: 1.0,  boxes: [[0.04, 0.135, 0.04, 0, -0.135, 0]] }
  };

  // Anatomical limits + soft maxForce (limbs softest, torso structured)
  const SHARED_JOINTS = [
    { a:'hips',  b:'spine',  pa:[0,0.03,0],      pb:[0,0,0], type:'cone',
      axisA:[0,1,0],  axisB:[0,1,0],  angle:0.90, twist:0.50, maxForce: 9e4 },
    { a:'spine', b:'head',   pa:[0,0.695,0],     pb:[0,0,0], type:'cone',
      axisA:[0,1,0],  axisB:[0,1,0],  angle:0.95, twist:0.60, maxForce: 8e3 },
    { a:'hips',  b:'legL',   pa:[-0.085,0,0],    pb:[0,0,0], type:'cone',
      axisA:[0,-1,0], axisB:[0,-1,0], angle:1.40, twist:0.50, maxForce: 7e4 },
    { a:'hips',  b:'legR',   pa:[ 0.085,0,0],    pb:[0,0,0], type:'cone',
      axisA:[0,-1,0], axisB:[0,-1,0], angle:1.40, twist:0.50, maxForce: 7e4 },
    { a:'legL',  b:'kneeL',  pa:[0,-0.44,0],     pb:[0,0,0], type:'cone',
      axisA:[1,0,0], axisB:[1,0,0], angle:0.14, twist:1.75, maxForce: 3.5e4 },
    { a:'legR',  b:'kneeR',  pa:[0,-0.44,0],     pb:[0,0,0], type:'cone',
      axisA:[1,0,0], axisB:[1,0,0], angle:0.14, twist:1.75, maxForce: 3.5e4 },
    { a:'spine', b:'armL',   pa:[-0.195,0.40,0], pb:[0,0,0], type:'cone',
      axisA:[0,-1,0], axisB:[0,-1,0], angle:1.50, twist:0.95, maxForce: 4e4 },
    { a:'spine', b:'armR',   pa:[ 0.195,0.40,0], pb:[0,0,0], type:'cone',
      axisA:[0,-1,0], axisB:[0,-1,0], angle:1.50, twist:0.95, maxForce: 4e4 },
    { a:'armL',  b:'elbowL', pa:[0,-0.30,0],     pb:[0,0,0], type:'cone',
      axisA:[1,0,0], axisB:[1,0,0], angle:0.14, twist:2.35, maxForce: 2.5e4 },
    { a:'armR',  b:'elbowR', pa:[0,-0.30,0],     pb:[0,0,0], type:'cone',
      axisA:[1,0,0], axisB:[1,0,0], angle:0.14, twist:2.35, maxForce: 2.5e4 }
  ];

  function playerGroups() {
    return {
      hips: hips, spine: spine, head: headGroup,
      armL: armL.shoulder, armR: armR.shoulder,
      elbowL: armL.elbow, elbowR: armR.elbow,
      legL: legL.hip, legR: legR.hip,
      kneeL: legL.knee, kneeR: legR.knee
    };
  }

  function npcGroups() {
    return {
      hips: npcHips, spine: npcSpine, head: npcHeadGroup,
      armL: npcArmL.shoulder, armR: npcArmR.shoulder,
      elbowL: npcArmL.elbow, elbowR: npcArmR.elbow,
      legL: npcLegL.hip, legR: npcLegR.hip,
      kneeL: npcLegL.knee, kneeR: npcLegR.knee
    };
  }

  function npcGroups2() {
    return {
      hips: npc2Hips, spine: npc2Spine, head: npc2HeadGroup,
      armL: npc2ArmL.shoulder, armR: npc2ArmR.shoulder,
      elbowL: npc2ArmL.elbow, elbowR: npc2ArmR.elbow,
      legL: npc2LegL.hip, legR: npc2LegR.hip,
      kneeL: npc2LegL.knee, kneeR: npc2LegR.knee
    };
  }

  function npcGroups3() {
    return {
      hips: npc3Hips, spine: npc3Spine, head: npc3HeadGroup,
      armL: npc3ArmL.shoulder, armR: npc3ArmR.shoulder,
      elbowL: npc3ArmL.elbow, elbowR: npc3ArmR.elbow,
      legL: npc3LegL.hip, legR: npc3LegR.hip,
      kneeL: npc3LegL.knee, kneeR: npc3LegR.knee
    };
  }

  function buildRd(root, sc, groups, defs, joints, ragdollIndex, legSc) {
    const bodies = {};
    const v = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const legKeys = { legL: 1, legR: 1, kneeL: 1, kneeR: 1 };
    const legF = legSc || 1;

    const bitBase = 1 + ragdollIndex * BONE_ORDER.length;
    const bitOf = {};
    let allBits = 0;
    BONE_ORDER.forEach((k, i) => {
      bitOf[k] = 1 << (bitBase + i);
      allBits |= bitOf[k];
    });

    for (const key in defs) {
      const def = defs[key];
      const g = groups[key];
      g.getWorldPosition(v);
      g.getWorldQuaternion(q);

      const body = new CANNON.Body({ mass: def.mass });
      body.position.set(v.x, v.y, v.z);
      body.quaternion.set(q.x, q.y, q.z, q.w);

      body.linearDamping = 0.008;
      body.angularDamping = 0.04;

      body.allowSleep = true;
      body.sleepSpeedLimit = 0.1;
      body.sleepTimeLimit = 1.0;

      body.collisionFilterGroup = bitOf[key];
      let mask = 1;
      const noList = NO_COLLIDE[key] || [];
      for (const other of BONE_ORDER) {
        if (other === key) continue;
        if (noList.includes(other)) continue;
        mask |= bitOf[other];
      }
      body.collisionFilterMask = mask;

      const by = legKeys[key] ? legF : 1;
      for (const b of def.boxes) {
        body.addShape(
          new CANNON.Box(new CANNON.Vec3(b[0] * sc, b[1] * sc * by, b[2] * sc)),
          new CANNON.Vec3(b[3] * sc, b[4] * sc * by, b[5] * sc)
        );
      }
      world.addBody(body);
      bodies[key] = body;
    }

    const constraints = [];
    for (const j of joints) {
      const ba = bodies[j.a];
      const bb = bodies[j.b];
      const jay = legKeys[j.a] ? legF : 1;
      const jby = legKeys[j.b] ? legF : 1;
      const pa = new CANNON.Vec3(j.pa[0] * sc, j.pa[1] * sc * jay, j.pa[2] * sc);
      const pb = new CANNON.Vec3(j.pb[0] * sc, j.pb[1] * sc * jby, j.pb[2] * sc);

      if (j.type === 'cone' && CANNON.ConeTwistConstraint) {
        const c = new CANNON.ConeTwistConstraint(ba, bb, {
          pivotA: pa, pivotB: pb,
          axisA: new CANNON.Vec3(j.axisA[0], j.axisA[1], j.axisA[2]),
          axisB: new CANNON.Vec3(j.axisB[0], j.axisB[1], j.axisB[2]),
          angle: j.angle,
          twistAngle: j.twist,
          maxForce: j.maxForce || 4e4
        });
        world.addConstraint(c);
        constraints.push(c);
      } else {
        const c = new CANNON.PointToPointConstraint(ba, pa, bb, pb);
        world.addConstraint(c);
        constraints.push(c);
      }
    }

    return { root, bodies, groups, order: BONE_ORDER, allBits, constraints: constraints };
  }

  function wakeAll(rd) {
    if (!rd) return;
    for (const k in rd.bodies) rd.bodies[k].wakeUp();
  }

  function removeRd(rd) {
    if (!world || !rd) return;
    if (rd.constraints) {
      for (const c of rd.constraints) world.removeConstraint(c);
    }
    for (const k in rd.bodies) world.removeBody(rd.bodies[k]);
  }

  function clearRd() {
    if (!world) return;
    if (playerKin) {
      world.removeBody(playerKin);
      playerKin = null;
    }
    removeRd(playerRd);
    playerRd = null;
    closePlayerEyes(false);
    for (let i = 0; i < npcRds.length; i++) {
      removeRd(npcRds[i].rd);
      closeNpcEyes(npcRds[i].id, false);
    }
    npcRds.length = 0;
    while (world.constraints.length) {
      world.removeConstraint(world.constraints[0]);
    }
    refreshActive();
  }

  function linkRds(a, b) {
    if (!a || !b) return;
    for (const k in a.bodies) a.bodies[k].collisionFilterMask |= b.allBits;
    for (const k in b.bodies) b.bodies[k].collisionFilterMask |= a.allBits;
  }

  function enableCrossCollision() {
    if (!playerRd) return;
    for (let i = 0; i < npcRds.length; i++) linkRds(playerRd, npcRds[i].rd);
  }

  function ensurePlayerKin() {
    if (playerKin || !world) return;
    playerKin = new CANNON.Body({ mass: 0 });
    playerKin.type = CANNON.Body.KINEMATIC;
    playerKin.collisionFilterGroup = PLAYER_KIN_GROUP;
    playerKin.collisionFilterMask = 0;
    playerKin.addShape(new CANNON.Sphere(0.28), new CANNON.Vec3(0, 0.40, 0));
    playerKin.addShape(new CANNON.Sphere(0.28), new CANNON.Vec3(0, 0.95, 0));
    playerKin.addShape(new CANNON.Sphere(0.28), new CANNON.Vec3(0, 1.45, 0));
    playerKin.position.set(player.position.x, 0, player.position.z);
    world.addBody(playerKin);
  }

  // The walking player pushes every NPC that is in ragdoll.
  function attachPlayerKinToAll() {
    if (!playerKin) return;
    let mask = 0;
    for (let i = 0; i < npcRds.length; i++) {
      const rd = npcRds[i].rd;
      mask |= rd.allBits;
      for (const k in rd.bodies) {
        rd.bodies[k].collisionFilterMask |= PLAYER_KIN_GROUP;
      }
    }
    playerKin.collisionFilterMask = mask;
  }

  // Build one ragdoll for one NPC and add it to the world.
  function buildNpcRd(id) {
    let rd;
    try {
      const sysNpc = (window.NPCSystem && window.NPCSystem.get) ? window.NPCSystem.get(id) : null;
      if (sysNpc) {
        rd = buildRd(sysNpc.root, sysNpc.ragdollScale, sysNpc.groups(), BONE_DEFS, SHARED_JOINTS, 1, sysNpc.legScale);
      } else if (id === 3) {
        rd = buildRd(npc3, NPC3_SCALE, npcGroups3(), BONE_DEFS, SHARED_JOINTS, 1, (NPC3_UPLEG + NPC3_LOLEG) / 0.88);
      } else if (id === 2) {
        rd = buildRd(npc2, NPC2_SCALE, npcGroups2(), BONE_DEFS, SHARED_JOINTS, 1, (NPC2_UPLEG + NPC2_LOLEG) / NPC2_SCALE);
      } else {
        rd = buildRd(npc, 0.92, npcGroups(), BONE_DEFS, SHARED_JOINTS, 1);
      }
    } catch (err) {
      console.error(err);
      return null;
    }
    const e = { rd: rd, id: id, isLuna: id === 2, isMia: id === 3, timer: 4.0 };
    npcRds.push(e);
    closeNpcEyes(id, true);
    if (id === 1) {
      if (typeof chloeFaceDecal !== 'undefined') chloeFaceDecal.visible = false;
      if (typeof chloeFaceDecalClosed !== 'undefined') chloeFaceDecalClosed.visible = true;
    }
    if (id === 2) {
      if (typeof lunaFaceDecal !== 'undefined') lunaFaceDecal.visible = false;
      if (typeof lunaFaceDecalClosed !== 'undefined') lunaFaceDecalClosed.visible = true;
    }
    if (id === 3) {
      if (typeof miaFaceDecal !== 'undefined') miaFaceDecal.visible = false;
      if (typeof miaFaceDecalClosed !== 'undefined') miaFaceDecalClosed.visible = true;
    }
    if (playerRd) linkRds(playerRd, rd);
    return e;
  }

  function kickKnees(rd, strength) {
    if (!rd) return;
    const axisL = new CANNON.Vec3();
    const axisR = new CANNON.Vec3();

    rd.bodies.legL.quaternion.vmult(new CANNON.Vec3(1, 0, 0), axisL);
    rd.bodies.legR.quaternion.vmult(new CANNON.Vec3(1, 0, 0), axisR);

    rd.bodies.kneeL.angularVelocity.vadd(axisL.scale(strength), rd.bodies.kneeL.angularVelocity);
    rd.bodies.kneeR.angularVelocity.vadd(axisR.scale(strength), rd.bodies.kneeR.angularVelocity);
  }

  // Limb bend limits. The joint alone lets the knee fold backward and lets the
  // elbow bend backward too. Both made the limbs look broken. These soft limits
  // stop that. Bend is about the side axis (X) of the upper limb.
  //   knee : 0 (straight) to KNEE_BEND_MAX (bent forward, heel toward the back)
  //   elbow: ELBOW_BEND_MIN (bent forward) to 0 (straight)
  const KNEE_BEND_MIN = 0.0;
  const KNEE_BEND_MAX = 1.6;
  const ELBOW_BEND_MIN = -2.2;
  const ELBOW_BEND_MAX = 0.0;
  const _bendInv = new CANNON.Quaternion();
  const _bendRel = new CANNON.Quaternion();
  const _bendQ = new CANNON.Quaternion();
  const _bendX = new CANNON.Vec3(1, 0, 0);
  const _bendAxis = new CANNON.Vec3();

  // Bend angle about the side axis, wrapped to (-PI, PI].
  function bendAboutX(q) {
    let a = 2 * Math.atan2(q.x, q.w);
    if (a > Math.PI) a -= Math.PI * 2;
    else if (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function limitOneBend(upper, lower, lo, hi, dt) {
    if (!upper || !lower) return;
    upper.quaternion.inverse(_bendInv);
    _bendInv.mult(lower.quaternion, _bendRel);
    const bend = bendAboutX(_bendRel);
    let err = 0;
    if (bend < lo) err = lo - bend;
    else if (bend > hi) err = hi - bend;
    if (err === 0) return;

    upper.quaternion.vmult(_bendX, _bendAxis);

    // 1. Stop the limb from turning further out of range.
    const rx = lower.angularVelocity.x - upper.angularVelocity.x;
    const ry = lower.angularVelocity.y - upper.angularVelocity.y;
    const rz = lower.angularVelocity.z - upper.angularVelocity.z;
    const relSpin = rx * _bendAxis.x + ry * _bendAxis.y + rz * _bendAxis.z;
    const want = Math.max(-60, Math.min(60, err * 120));
    let dv = want - relSpin;
    const maxD = 3000 * dt;
    if (dv > maxD) dv = maxD;
    else if (dv < -maxD) dv = -maxD;
    lower.angularVelocity.x += _bendAxis.x * dv;
    lower.angularVelocity.y += _bendAxis.y * dv;
    lower.angularVelocity.z += _bendAxis.z * dv;

    // 2. Turn the limb back into range right away. The lower limb pivots at its
    // own origin (the knee or the elbow), so the joint stays together.
    _bendQ.setFromAxisAngle(_bendAxis, err);
    _bendQ.mult(lower.quaternion, lower.quaternion);
    lower.wakeUp();
  }

  function limitLimbs(rd, dt) {
    if (!rd) return;
    const b = rd.bodies;
    limitOneBend(b.legL, b.kneeL, KNEE_BEND_MIN, KNEE_BEND_MAX, dt);
    limitOneBend(b.legR, b.kneeR, KNEE_BEND_MIN, KNEE_BEND_MAX, dt);
    limitOneBend(b.armL, b.elbowL, ELBOW_BEND_MIN, ELBOW_BEND_MAX, dt);
    limitOneBend(b.armR, b.elbowR, ELBOW_BEND_MIN, ELBOW_BEND_MAX, dt);
  }

  // ---- Knocked-out eyes: shut the eyes while the body is in ragdoll ----
  // Swaps the eye picture to the shut picture.
  // When the ragdoll ends, animate() sets the eyes open again.
  function setEyes(list, closed) {
    for (let i = 0; i < list.length; i++) {
      setFlatEyeClosed(list[i], closed);
    }
  }
  function playerEyes() {
    return [typeof eyeL !== 'undefined' ? eyeL : null, typeof eyeR !== 'undefined' ? eyeR : null];
  }
  function npcEyes(id) {
    if (window.NPCSystem && window.NPCSystem.get && window.NPCSystem.get(id)) {
      return window.NPCSystem.get(id).eyes;
    }
    if (id === 3) return [typeof npc3EyeL !== 'undefined' ? npc3EyeL : null, typeof npc3EyeR !== 'undefined' ? npc3EyeR : null];
    if (id === 2) return [typeof npc2EyeL !== 'undefined' ? npc2EyeL : null, typeof npc2EyeR !== 'undefined' ? npc2EyeR : null];
    return [typeof npcEyeL !== 'undefined' ? npcEyeL : null, typeof npcEyeR !== 'undefined' ? npcEyeR : null];
  }
  function closePlayerEyes(closed) { setEyes(playerEyes(), closed); }
  function closeNpcEyes(id, closed) { setEyes(npcEyes(id), closed); }

  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _pq = new THREE.Quaternion();
  const _q2 = new THREE.Quaternion();
  const _kneeAxis3 = new THREE.Vector3(1, 0, 0);

  function syncBones(rd) {
    rd.root.updateMatrixWorld(true);
    for (const key of rd.order) {
      const body = rd.bodies[key];
      const group = rd.groups[key];
      const parent = group.parent;
      parent.updateWorldMatrix(true, false);

      _p.set(body.position.x, body.position.y, body.position.z);
      parent.worldToLocal(_p);
      group.position.copy(_p);

      parent.getWorldQuaternion(_pq);
      _q.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
      group.quaternion.copy(_pq.invert().multiply(_q));

      if (key === 'kneeL' || key === 'kneeR' || key === 'elbowL' || key === 'elbowR') {
        // Smooth visual guard for the limb bend (same range as the physics limit).
        const isKnee = (key === 'kneeL' || key === 'kneeR');
        const lo = isKnee ? KNEE_BEND_MIN : ELBOW_BEND_MIN - 0.05;
        const hi = isKnee ? KNEE_BEND_MAX + 0.05 : ELBOW_BEND_MAX;
        const gq = group.quaternion;
        let bend = 2 * Math.atan2(gq.x, gq.w);
        if (bend > Math.PI) bend -= Math.PI * 2;
        else if (bend < -Math.PI) bend += Math.PI * 2;
        const clamped = THREE.MathUtils.clamp(bend, lo, hi);
        if (clamped !== bend) {
          _q2.setFromAxisAngle(_kneeAxis3, clamped - bend);
          gq.premultiply(_q2);
        }
      }

      group.updateMatrixWorld(true);
    }
  }

  function update(dt) {
    if (!world || (!playerRd && npcRds.length === 0)) return;

    if (playerKin) {
      playerKin.position.set(player.position.x, 0, player.position.z);
      const pvx = (typeof velX !== 'undefined') ? velX * 0.25 : 0;
      const pvz = (typeof velZ !== 'undefined') ? velZ * 0.25 : 0;
      playerKin.velocity.set(pvx, 0, pvz);
    }

    if (playerRd) limitLimbs(playerRd, dt);
    for (let i = 0; i < npcRds.length; i++) limitLimbs(npcRds[i].rd, dt);

    world.step(1 / 60, Math.min(dt, 0.033), 2);

    // Keep knees and elbows in range after the step, before the pose is drawn.
    if (playerRd) limitLimbs(playerRd, dt);
    for (let i = 0; i < npcRds.length; i++) limitLimbs(npcRds[i].rd, dt);

    if (playerRd) {
      const hp = playerRd.bodies.hips.position;
      if (!isFinite(hp.x) || !isFinite(hp.y) || !isFinite(hp.z)) { stop(); return; }
      player.position.x = hp.x;
      player.position.z = hp.z;
      syncBones(playerRd);
    }

    // Each NPC stays down until the Get Up button is pressed.
    for (let i = npcRds.length - 1; i >= 0; i--) {
      const e = npcRds[i];
      const nh = e.rd.bodies.hips.position;
      if (!isFinite(nh.x) || !isFinite(nh.y) || !isFinite(nh.z)) {
        endNpcRagdoll(e);
        continue;
      }
      const root = npcRootById(e.id);
      root.position.x = nh.x;
      root.position.z = nh.z;
      syncBones(e.rd);
    }

    // No auto get-up. The Get Up button ends the ragdoll.
    refreshActive();
  }

  function rnd(a) { return (Math.random() * 2 - 1) * a; }

  function cancelInteractions() {
    hugActive = false;
    hugBlend = 0;
    if (typeof backHugActive !== 'undefined') {
      backHugActive = false;
      backHugBlend = 0;
      backHugTime = 0;
    }
    if (typeof doggyActive !== 'undefined') {
      doggyActive = false;
      doggyBlend = 0;
      doggyTime = 0;
      doggyClosing = false;
    }
    if (typeof handHoldActive !== 'undefined') {
      handHoldActive = false;
      if (typeof holdHandsBtn !== 'undefined' && holdHandsBtn) {
        holdHandsBtn.textContent = 'Hold Hands';
      }
    }
  }

  function start() {
    if (playerRd || npcRds.length > 0) return;
    if (!world) {
      npcDialogue.textContent = 'Physics (CANNON) not loaded.';
      npcTalkAnim = 1.0;
      return;
    }
    const id = (typeof activeNpc !== 'undefined') ? activeNpc : 1;

    cancelInteractions();

    try {
      playerRd = buildRd(player, 1.0, playerGroups(), BONE_DEFS, SHARED_JOINTS, 0);
    } catch (err) {
      console.error(err);
      playerRd = null;
      npcDialogue.textContent = 'Ragdoll error: ' + err.message;
      npcTalkAnim = 1.0;
      refreshActive();
      return;
    }

    // Keep the player and the NPC from starting inside each other.
    {
      const _rn = npcRootById(id);
      const dx = _rn.position.x - player.position.x;
      const dz = _rn.position.z - player.position.z;
      const d = Math.hypot(dx, dz);
      const minSep = 0.62;
      if (d < minSep) {
        const nx = d > 0.001 ? dx / d : 1;
        const nz = d > 0.001 ? dz / d : 0;
        const push = (minSep - d) * 0.5 + 0.02;
        for (const k in playerRd.bodies) {
          playerRd.bodies[k].position.x -= nx * push;
          playerRd.bodies[k].position.z -= nz * push;
        }
      }
    }

    playerRd.bodies.spine.applyImpulse(
      new CANNON.Vec3(velX * 0.15 + rnd(0.06), 0.12, velZ * 0.15 + rnd(0.06)),
      new CANNON.Vec3(0, 0, 0)
    );
    playerRd.bodies.hips.angularVelocity.set(rnd(0.20), rnd(0.12), rnd(0.20));

    kickKnees(playerRd, 1.2);
    wakeAll(playerRd);
    closePlayerEyes(true);
    playerTimer = 4.0;
    enableCrossCollision();

    // Ragdoll the active NPC too.
    if (!npcActiveById(id)) {
      startNpc(rnd(0.4) + 0.2, 1, 1, 0, 0, id);
    }
    refreshActive();
  }

  // Knock one NPC into ragdoll. Other NPCs are not touched.
  function startNpc(fx, fz, power, carryX, carryZ, npcId) {
    if (!world) return;
    if (!isFinite(fx) || !isFinite(fz)) { fx = 0; fz = 1; }
    const L = Math.hypot(fx, fz) || 1;
    fx /= L; fz /= L;
    const id = npcId || ((typeof activeNpc !== 'undefined') ? activeNpc : 1) || 1;
    if (npcActiveById(id)) return;

    const p = (power === undefined || !isFinite(power)) ? 1 : Math.max(0.4, Math.min(2.0, power));

    // Carry momentum from the stagger is heavily reduced.
    const cvScale = 0.15;
    const cvx = (carryX !== undefined && isFinite(carryX)) ? carryX * cvScale : 0;
    const cvz = (carryZ !== undefined && isFinite(carryZ)) ? carryZ * cvScale : 0;

    cancelInteractions();

    const e = buildNpcRd(id);
    if (!e) return;
    const rd = e.rd;

    ensurePlayerKin();
    attachPlayerKinToAll();

    // Lower overall push. Upper body (spine + head) takes most of it;
    // hips only moves slightly so the whole body doesn't get shoved.
    const kb = 0.85 * p;

    rd.bodies.hips.velocity.set(fx * kb * 0.35 + cvx, 0.18, fz * kb * 0.35 + cvz);
    rd.bodies.spine.velocity.set(fx * kb * 1.55 + cvx, 0.55, fz * kb * 1.55 + cvz);
    rd.bodies.head.velocity.set(fx * kb * 1.85 + cvx, 0.70, fz * kb * 1.85 + cvz);

    // Spine rotation gives an upper-body whip; hips rotates less.
    const spin = 2.4 * p;
    rd.bodies.spine.angularVelocity.set(-fz * spin, 0.30 * p, fx * spin);
    rd.bodies.hips.angularVelocity.set(-fz * spin * 0.30, 0.10 * p, fx * spin * 0.30);

    kickKnees(rd, 1.2 * p);
    wakeAll(rd);

    npcPanelOpen = false;
    npcPanel.classList.remove('open');
    if (interactBtn) interactBtn.classList.remove('show');
    if (interactBtn2) interactBtn2.classList.remove('show');
    const _btn3b = document.getElementById('interactBtn3');
    if (_btn3b) _btn3b.classList.remove('show');
    if (window.NPCSystem && window.NPCSystem.buttons) {
      for (const _sb of window.NPCSystem.buttons()) _sb.classList.remove('show');
    }

    if (id === 3) { if (window.resetNpc3Skirt) window.resetNpc3Skirt(); }
    else if (id === 2) { if (window.resetNpc2Skirt) window.resetNpc2Skirt(); }
    else if (id === 1) { if (window.resetNpcSkirt) window.resetNpcSkirt(); }

    refreshActive();
  }

  function startPlayer(fx, fz) {
    if (!world) return;
    if (playerRd) return;
    if (!isFinite(fx) || !isFinite(fz)) { fx = 0; fz = 1; }
    const L = Math.hypot(fx, fz) || 1;
    fx /= L; fz /= L;

    cancelInteractions();

    try {
      playerRd = buildRd(player, 1.0, playerGroups(), BONE_DEFS, SHARED_JOINTS, 0);
    } catch (err) {
      console.error(err);
      playerRd = null;
      refreshActive();
      return;
    }

    enableCrossCollision();

    playerRd.bodies.spine.applyImpulse(new CANNON.Vec3(fx * 1.9, 0.35, fz * 1.9), new CANNON.Vec3(0, 0, 0));
    playerRd.bodies.head.applyImpulse(new CANNON.Vec3(fx * 0.55, 0.14, fz * 0.55), new CANNON.Vec3(0, 0, 0));
    playerRd.bodies.spine.angularVelocity.set(-fz * 1.4, 0.15, fx * 1.4);

    kickKnees(playerRd, 1.2);
    wakeAll(playerRd);
    closePlayerEyes(true);

    npcPanelOpen = false;
    npcPanel.classList.remove('open');
    interactBtn.classList.remove('show');

    refreshActive();
  }

  function resetPlayerPose() {
    if (isFinite(player.position.x)) player.position.x = THREE.MathUtils.clamp(player.position.x, -LIMIT, LIMIT);
    else player.position.x = 0;
    if (isFinite(player.position.z)) player.position.z = THREE.MathUtils.clamp(player.position.z, -LIMIT, LIMIT);
    else player.position.z = 0;

    hips.position.set(0, HIP_Y, 0);
    spine.position.set(0, 0.03, 0);
    headGroup.position.set(0, 0.695 - PLAYER_CHEST_Y, 0);
    legL.hip.position.set(-0.085, 0, 0);
    legR.hip.position.set( 0.085, 0, 0);
    legL.knee.position.set(0, -0.44, 0);
    legR.knee.position.set(0, -0.44, 0);
    armL.shoulder.position.set(-0.195, 0.40 - PLAYER_CHEST_Y, 0);
    armR.shoulder.position.set( 0.195, 0.40 - PLAYER_CHEST_Y, 0);
    armL.elbow.position.set(0, -0.30, 0);
    armR.elbow.position.set(0, -0.30, 0);

    const playerAll = [
      hips, spine, headGroup,
      armL.shoulder, armR.shoulder, armL.elbow, armR.elbow,
      legL.hip, legR.hip, legL.knee, legR.knee
    ];
    for (const g of playerAll) g.quaternion.identity();

    velX = 0; velZ = 0;
  }

  function resetNpcPose(id) {
    if (window.NPCSystem && window.NPCSystem.get && window.NPCSystem.get(id)) {
      window.NPCSystem.get(id).resetPose();
      return;
    }
    if (id === 3) {
      if (isFinite(npc3.position.x)) npc3.position.x = THREE.MathUtils.clamp(npc3.position.x, -LIMIT + 0.05, LIMIT - 0.05);
      else npc3.position.x = 0;
      if (isFinite(npc3.position.z)) npc3.position.z = THREE.MathUtils.clamp(npc3.position.z, -LIMIT + 0.05, LIMIT - 0.05);
      else npc3.position.z = 0;

      npc3Hips.position.set(0, NPC3_HIP_Y, 0);
      npc3Spine.position.set(0, 0.03, 0);
      npc3HeadGroup.position.set(0, 0.730 - NPC3_CHEST_Y, 0);
      npc3LegL.hip.position.set(-0.076, 0, 0);
      npc3LegR.hip.position.set( 0.076, 0, 0);
      npc3LegL.knee.position.set(0, -NPC3_UPLEG, 0);
      npc3LegR.knee.position.set(0, -NPC3_UPLEG, 0);
      npc3ArmL.shoulder.position.set(-0.096, 0.392 - NPC3_CHEST_Y, 0);
      npc3ArmR.shoulder.position.set( 0.096, 0.392 - NPC3_CHEST_Y, 0);
      npc3ArmL.elbow.position.set(0, -0.285, 0);
      npc3ArmR.elbow.position.set(0, -0.285, 0);

      const npc3All = [
        npc3Hips, npc3Spine, npc3HeadGroup,
        npc3ArmL.shoulder, npc3ArmR.shoulder, npc3ArmL.elbow, npc3ArmR.elbow,
        npc3LegL.hip, npc3LegR.hip, npc3LegL.knee, npc3LegR.knee
      ];
      for (const g of npc3All) g.quaternion.identity();

      npc3VelX = 0; npc3VelZ = 0;
      npc3TalkAnim = 0;
      if (window.resetNpc3Skirt) window.resetNpc3Skirt();
    } else if (id === 2) {
      if (isFinite(npc2.position.x)) npc2.position.x = THREE.MathUtils.clamp(npc2.position.x, -LIMIT + 0.05, LIMIT - 0.05);
      else npc2.position.x = 0;
      if (isFinite(npc2.position.z)) npc2.position.z = THREE.MathUtils.clamp(npc2.position.z, -LIMIT + 0.05, LIMIT - 0.05);
      else npc2.position.z = 0;

      npc2Hips.position.set(0, NPC2_HIP_Y, 0);
      npc2Spine.position.set(0, 0.03, 0);
      npc2HeadGroup.position.set(0, 0.700 - NPC2_CHEST_Y, 0);
      npc2LegL.hip.position.set(-0.076, 0, 0);
      npc2LegR.hip.position.set( 0.076, 0, 0);
      npc2LegL.knee.position.set(0, -NPC2_UPLEG, 0);
      npc2LegR.knee.position.set(0, -NPC2_UPLEG, 0);
      npc2ArmL.shoulder.position.set(-0.148, 0.392 - NPC2_CHEST_Y, 0);
      npc2ArmR.shoulder.position.set( 0.148, 0.392 - NPC2_CHEST_Y, 0);
      npc2ArmL.elbow.position.set(0, -0.285, 0);
      npc2ArmR.elbow.position.set(0, -0.285, 0);

      const npc2All = [
        npc2Hips, npc2Spine, npc2HeadGroup,
        npc2ArmL.shoulder, npc2ArmR.shoulder, npc2ArmL.elbow, npc2ArmR.elbow,
        npc2LegL.hip, npc2LegR.hip, npc2LegL.knee, npc2LegR.knee
      ];
      for (const g of npc2All) g.quaternion.identity();

      npc2VelX = 0; npc2VelZ = 0;
      npc2TalkAnim = 0;
      if (window.resetNpc2Skirt) window.resetNpc2Skirt();
    } else {
      if (isFinite(npc.position.x)) npc.position.x = THREE.MathUtils.clamp(npc.position.x, -LIMIT + 0.05, LIMIT - 0.05);
      else npc.position.x = 0;
      if (isFinite(npc.position.z)) npc.position.z = THREE.MathUtils.clamp(npc.position.z, -LIMIT + 0.05, LIMIT - 0.05);
      else npc.position.z = 0;

      npcHips.position.set(0, NPC_HIP_Y, 0);
      npcSpine.position.set(0, 0.03, 0);
      npcHeadGroup.position.set(0, 0.700 - NPC_CHEST_Y, 0);
      npcLegL.hip.position.set(-0.094, 0, 0);
      npcLegR.hip.position.set( 0.094, 0, 0);
      npcLegL.knee.position.set(0, -0.43, 0);
      npcLegR.knee.position.set(0, -0.43, 0);
      npcArmL.shoulder.position.set(-0.148, 0.392 - NPC_CHEST_Y, 0);
      npcArmR.shoulder.position.set( 0.148, 0.392 - NPC_CHEST_Y, 0);
      npcArmL.elbow.position.set(0, -0.285, 0);
      npcArmR.elbow.position.set(0, -0.285, 0);

      const npcAll = [
        npcHips, npcSpine, npcHeadGroup,
        npcArmL.shoulder, npcArmR.shoulder, npcArmL.elbow, npcArmR.elbow,
        npcLegL.hip, npcLegR.hip, npcLegL.knee, npcLegR.knee
      ];
      for (const g of npcAll) g.quaternion.identity();

      npcVelX = 0; npcVelZ = 0;
      npcTalkAnim = 0;
      if (window.resetNpcSkirt) window.resetNpcSkirt();
    }
  }

  // One NPC gets up. The other NPCs keep their own ragdoll state.
  function endNpcRagdoll(e) {
    const idx = npcRds.indexOf(e);
    if (idx < 0) return;
    npcRds.splice(idx, 1);
    removeRd(e.rd);
    closeNpcEyes(e.id, false);
    if (e.id === 1) {
      if (typeof chloeFaceDecal !== 'undefined') chloeFaceDecal.visible = true;
      if (typeof chloeFaceDecalClosed !== 'undefined') chloeFaceDecalClosed.visible = false;
    }
    if (e.id === 2) {
      if (typeof lunaFaceDecal !== 'undefined') lunaFaceDecal.visible = true;
      if (typeof lunaFaceDecalClosed !== 'undefined') lunaFaceDecalClosed.visible = false;
    }
    if (e.id === 3) {
      if (typeof miaFaceDecal !== 'undefined') miaFaceDecal.visible = true;
      if (typeof miaFaceDecalClosed !== 'undefined') miaFaceDecalClosed.visible = false;
    }
    resetNpcPose(e.id);
    if (npcRds.length === 0) {
      if (playerKin) {
        if (world) world.removeBody(playerKin);
        playerKin = null;
      }
    } else {
      attachPlayerKinToAll();
    }
    if (window.Health && window.Health.onRagdollEnd) {
      window.Health.onRagdollEnd(false, true, e.id);
    }
    refreshActive();
  }

  function endPlayerRagdoll() {
    if (!playerRd) return;
    removeRd(playerRd);
    playerRd = null;
    closePlayerEyes(false);
    resetPlayerPose();
    if (window.Health && window.Health.onRagdollEnd) {
      window.Health.onRagdollEnd(true, false);
    }
    refreshActive();
  }

  function stop() {
    if (!world) { active = false; return; }
    const hadPlayer = !!playerRd;
    if (hadPlayer) {
      removeRd(playerRd);
      playerRd = null;
      closePlayerEyes(false);
      resetPlayerPose();
    }
    const hadNpcs = npcRds.slice();
    for (let i = 0; i < hadNpcs.length; i++) {
      const e = hadNpcs[i];
      removeRd(e.rd);
      closeNpcEyes(e.id, false);
      if (e.id === 1) {
        if (typeof chloeFaceDecal !== 'undefined') chloeFaceDecal.visible = true;
        if (typeof chloeFaceDecalClosed !== 'undefined') chloeFaceDecalClosed.visible = false;
      }
      if (e.id === 2) {
        if (typeof lunaFaceDecal !== 'undefined') lunaFaceDecal.visible = true;
        if (typeof lunaFaceDecalClosed !== 'undefined') lunaFaceDecalClosed.visible = false;
      }
      if (e.id === 3) {
        if (typeof miaFaceDecal !== 'undefined') miaFaceDecal.visible = true;
        if (typeof miaFaceDecalClosed !== 'undefined') miaFaceDecalClosed.visible = false;
      }
    }
    npcRds.length = 0;
    for (let i = 0; i < hadNpcs.length; i++) {
      resetNpcPose(hadNpcs[i].id);
      if (window.Health && window.Health.onRagdollEnd) {
        window.Health.onRagdollEnd(false, true, hadNpcs[i].id);
      }
    }
    if (hadPlayer && window.Health && window.Health.onRagdollEnd) {
      window.Health.onRagdollEnd(true, false);
    }
    if (playerKin) {
      world.removeBody(playerKin);
      playerKin = null;
    }
    while (world.constraints.length) {
      world.removeConstraint(world.constraints[0]);
    }
    refreshActive();
  }

  world = initWorld();

  if (dropBtn) {
    dropBtn.addEventListener('pointerdown', stopUIEvent);
    dropBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (active) stop();
      else start();
    });
  }

  // Get Up button: reset everyone from ragdoll back to standing.
  if (getUpBtn) {
    getUpBtn.addEventListener('pointerdown', stopUIEvent);
    getUpBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      stop();
    });
  }

  window.Ragdoll = {
    get active() { return active; },
    playerActive: function () { return !!playerRd; },
    // No id: is any NPC in ragdoll? With id: is that NPC in ragdoll?
    npcActive: function (id) { return npcActiveById(id); },
    npcIsLuna: function () { return npcRds.some(function (e) { return e.isLuna; }); },
    npcIsMia: function () { return npcRds.some(function (e) { return e.isMia; }); },
    update: update,
    start: start,
    startNpc: startNpc,
    startPlayer: startPlayer,
    stop: stop
  };
})();
