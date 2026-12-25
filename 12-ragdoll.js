// ============ CANNON RAGDOLL (heavy hierarchy, fast fall) ============
(function () {
  const dropBtn = document.getElementById('dropBtn');
  if (dropBtn) dropBtn.textContent = 'Ragdoll ✓';

  let world = null;
  let playerRd = null;
  let npcRd = null;
  let playerKin = null;
  let npcIsLuna = false;
  let active = false;
  let timer = 0;

  const PLAYER_KIN_GROUP = 1 << 23;

  function initWorld() {
    if (typeof CANNON === 'undefined') return null;
    const w = new CANNON.World();

    // Strong downward gravity: fast, heavy fall
    w.gravity.set(0, -20.0, 0);

    w.broadphase = new CANNON.NaiveBroadphase();
    w.solver.iterations = 30;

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
    hips:   { mass: 20,   boxes: [[0.14, 0.11, 0.11, 0, 0.02, 0], [0.135, 0.08, 0.10, 0, 0.11, 0]] },
    spine:  { mass: 20,   boxes: [[0.15, 0.165, 0.11, 0, 0.325, 0]] },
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
    { a:'hips',  b:'spine',  pa:[0,0.19,0],      pb:[0,0.16,0], type:'cone',
      axisA:[0,1,0],  axisB:[0,1,0],  angle:1.50, twist:0.35, maxForce: 1e5 },
    { a:'spine', b:'head',   pa:[0,0.695,0],     pb:[0,0,0], type:'cone',
      axisA:[0,1,0],  axisB:[0,1,0],  angle:0.95, twist:0.60, maxForce: 8e3 },
    // Limbs: the cone is only a loose safety cap. The real limits are in `lim`:
    // [x bend fwd/back, y twist, z side] in the parent bone's frame.
    // Negative x bends forward (toes/knees/arms to the front), positive x bends back.
    // Left side is -x, right side is +x.
    { a:'hips',  b:'legL',   pa:[-0.085,0,0],    pb:[0,0,0], type:'cone',
      axisA:[0,-1,0], axisB:[0,-1,0], angle:2.25, twist:0.45, maxForce: 7e4,
      lim:[[-2.05, 0.35], [-0.35, 0.35], [-0.75, 0.18]] }, // leg: fwd 117, back 20, out 43, in 10
    { a:'hips',  b:'legR',   pa:[ 0.085,0,0],    pb:[0,0,0], type:'cone',
      axisA:[0,-1,0], axisB:[0,-1,0], angle:2.25, twist:0.45, maxForce: 7e4,
      lim:[[-2.05, 0.35], [-0.35, 0.35], [-0.18, 0.75]] },
    { a:'legL',  b:'kneeL',  pa:[0,-0.44,0],     pb:[0,0,0], type:'cone',
      axisA:[1,0,0], axisB:[1,0,0], angle:0.14, twist:2.60, maxForce: 3.5e4,
      lim:[[0.02, 2.40], [-0.15, 0.15], [-0.10, 0.10]] },  // knee: only folds back 137
    { a:'legR',  b:'kneeR',  pa:[0,-0.44,0],     pb:[0,0,0], type:'cone',
      axisA:[1,0,0], axisB:[1,0,0], angle:0.14, twist:2.60, maxForce: 3.5e4,
      lim:[[0.02, 2.40], [-0.15, 0.15], [-0.10, 0.10]] },
    { a:'spine', b:'armL',   pa:[-0.195,0.40,0], pb:[0,0,0], type:'cone',
      axisA:[0,-1,0], axisB:[0,-1,0], angle:2.90, twist:0.85, maxForce: 4e4,
      lim:[[-2.35, 0.95], [-0.85, 0.85], [-2.55, 0.25]] }, // arm: fwd 135, back 54, up/out 146
    { a:'spine', b:'armR',   pa:[ 0.195,0.40,0], pb:[0,0,0], type:'cone',
      axisA:[0,-1,0], axisB:[0,-1,0], angle:2.90, twist:0.85, maxForce: 4e4,
      lim:[[-2.35, 0.95], [-0.85, 0.85], [-0.25, 2.55]] },
    { a:'armL',  b:'elbowL', pa:[0,-0.30,0],     pb:[0,0,0], type:'cone',
      axisA:[1,0,0], axisB:[1,0,0], angle:0.14, twist:2.60, maxForce: 2.5e4,
      lim:[[-2.45, -0.02], [-0.15, 0.15], [-0.12, 0.12]] }, // elbow: only folds forward 140
    { a:'armR',  b:'elbowR', pa:[0,-0.30,0],     pb:[0,0,0], type:'cone',
      axisA:[1,0,0], axisB:[1,0,0], angle:0.14, twist:2.60, maxForce: 2.5e4,
      lim:[[-2.45, -0.02], [-0.15, 0.15], [-0.12, 0.12]] }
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

  function buildRd(root, sc, groups, defs, joints, ragdollIndex) {
    const bodies = {};
    const v = new THREE.Vector3();
    const q = new THREE.Quaternion();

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

      for (const b of def.boxes) {
        body.addShape(
          new CANNON.Box(new CANNON.Vec3(b[0] * sc, b[1] * sc, b[2] * sc)),
          new CANNON.Vec3(b[3] * sc, b[4] * sc, b[5] * sc)
        );
      }
      world.addBody(body);
      bodies[key] = body;
    }

    const clamps = [];
    for (const j of joints) {
      const ba = bodies[j.a];
      const bb = bodies[j.b];
      const pa = new CANNON.Vec3(j.pa[0] * sc, j.pa[1] * sc, j.pa[2] * sc);
      const pb = new CANNON.Vec3(j.pb[0] * sc, j.pb[1] * sc, j.pb[2] * sc);
      if (j.lim) clamps.push({ aBody: ba, bBody: bb, pa: pa.clone(), lim: j.lim });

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
      } else {
        const c = new CANNON.PointToPointConstraint(ba, pa, bb, pb);
        world.addConstraint(c);
      }
    }

    return { root, bodies, groups, order: BONE_ORDER, allBits, sc, clamps };
  }

  // Limb joint limits: stop a joint from bending the wrong way.
  const _lA = new THREE.Quaternion();
  const _lB = new THREE.Quaternion();
  const _lR = new THREE.Quaternion();
  const _lN = new THREE.Quaternion();
  const _lD = new THREE.Quaternion();
  const _lT = new THREE.Quaternion();
  const _lE = new THREE.Euler();
  const _lP = new CANNON.Vec3();
  const _lV = new CANNON.Vec3();
  const _lW = new CANNON.Vec3();
  const _lC = new CANNON.Quaternion();

  function clampLimb(c) {
    const A = c.aBody, B = c.bBody;
    _lA.set(A.quaternion.x, A.quaternion.y, A.quaternion.z, A.quaternion.w);
    _lB.set(B.quaternion.x, B.quaternion.y, B.quaternion.z, B.quaternion.w);
    _lR.copy(_lA).invert().multiply(_lB);
    _lE.setFromQuaternion(_lR, 'XYZ');
    const ox = _lE.x, oy = _lE.y, oz = _lE.z;
    const x = Math.max(c.lim[0][0], Math.min(c.lim[0][1], ox));
    const y = Math.max(c.lim[1][0], Math.min(c.lim[1][1], oy));
    const z = Math.max(c.lim[2][0], Math.min(c.lim[2][1], oz));
    if (x === ox && y === oy && z === oz) return;

    _lR.setFromEuler(_lE.set(x, y, z, 'XYZ'));
    _lN.copy(_lA).multiply(_lR); // new world rotation of B
    _lT.copy(_lB).invert();
    _lD.copy(_lN).multiply(_lT); // rotation change

    // Turn B around the joint pivot so the joint stays connected.
    A.quaternion.vmult(c.pa, _lP);
    _lP.set(A.position.x + _lP.x, A.position.y + _lP.y, A.position.z + _lP.z);
    _lV.set(B.position.x - _lP.x, B.position.y - _lP.y, B.position.z - _lP.z);
    _lC.set(_lD.x, _lD.y, _lD.z, _lD.w);
    _lC.vmult(_lV, _lW);
    B.position.set(_lP.x + _lW.x, _lP.y + _lW.y, _lP.z + _lW.z);
    B.quaternion.set(_lN.x, _lN.y, _lN.z, _lN.w);

    // Remove the angular speed that pushes past a limit.
    _lV.set(B.angularVelocity.x - A.angularVelocity.x,
            B.angularVelocity.y - A.angularVelocity.y,
            B.angularVelocity.z - A.angularVelocity.z);
    _lC.set(-A.quaternion.x, -A.quaternion.y, -A.quaternion.z, A.quaternion.w);
    _lC.vmult(_lV, _lW);
    let hit = false;
    if (ox > c.lim[0][1] && _lW.x > 0) { _lW.x = 0; hit = true; }
    if (ox < c.lim[0][0] && _lW.x < 0) { _lW.x = 0; hit = true; }
    if (oy > c.lim[1][1] && _lW.y > 0) { _lW.y = 0; hit = true; }
    if (oy < c.lim[1][0] && _lW.y < 0) { _lW.y = 0; hit = true; }
    if (oz > c.lim[2][1] && _lW.z > 0) { _lW.z = 0; hit = true; }
    if (oz < c.lim[2][0] && _lW.z < 0) { _lW.z = 0; hit = true; }
    if (hit) {
      _lC.set(A.quaternion.x, A.quaternion.y, A.quaternion.z, A.quaternion.w);
      _lC.vmult(_lW, _lW);
      B.angularVelocity.set(A.angularVelocity.x + _lW.x,
                            A.angularVelocity.y + _lW.y,
                            A.angularVelocity.z + _lW.z);
    }
  }

  function clampLimbs(rd) {
    if (!rd || !rd.clamps) return;
    for (const c of rd.clamps) clampLimb(c);
  }

  // Waist limits like a real spine: bend forward a lot, back only a little.
  const WAIST_FWD = 1.30;   // max forward bend (~75 deg)
  const WAIST_BACK = 0.22;  // max backward bend (~13 deg)
  const WAIST_SIDE = 0.40;  // max side bend (~23 deg)
  const _wa = new THREE.Quaternion();
  const _wb = new THREE.Quaternion();
  const _wr = new THREE.Quaternion();
  const _wn = new THREE.Quaternion();
  const _wd = new THREE.Quaternion();
  const _we = new THREE.Euler();
  const _wp = new CANNON.Vec3();
  const _wv = new CANNON.Vec3();
  const _wrot = new CANNON.Vec3();
  const _wdQuat = new CANNON.Quaternion();
  const _wc = new CANNON.Quaternion();

  function clampWaist(rd) {
    const h = rd.bodies.hips, s = rd.bodies.spine;
    _wa.set(h.quaternion.x, h.quaternion.y, h.quaternion.z, h.quaternion.w);
    _wb.set(s.quaternion.x, s.quaternion.y, s.quaternion.z, s.quaternion.w);
    _wr.copy(_wa).invert().multiply(_wb);
    _we.setFromQuaternion(_wr, 'XYZ');
    const x = THREE.MathUtils.clamp(_we.x, -WAIST_BACK, WAIST_FWD);
    const z = THREE.MathUtils.clamp(_we.z, -WAIST_SIDE, WAIST_SIDE);
    const hitX = x !== _we.x;
    const hitZ = z !== _we.z;
    if (!hitX && !hitZ) return;

    _wn.setFromEuler(_we.set(x, _we.y, z, 'XYZ'));
    _wr.copy(_wa).multiply(_wn); // new spine world rotation
    _wd.copy(_wr).multiply(_wb.clone().invert()); // delta world rotation

    // Rotate the spine around the waist pivot so the joint stays attached.
    h.quaternion.vmult(_wp.set(0, 0.19 * rd.sc, 0), _wv);
    _wp.set(h.position.x + _wv.x, h.position.y + _wv.y, h.position.z + _wv.z);
    _wv.set(s.position.x - _wp.x, s.position.y - _wp.y, s.position.z - _wp.z);
    _wdQuat.set(_wd.x, _wd.y, _wd.z, _wd.w);
    _wdQuat.vmult(_wv, _wrot);
    s.position.set(_wp.x + _wrot.x, _wp.y + _wrot.y, _wp.z + _wrot.z);
    s.quaternion.set(_wr.x, _wr.y, _wr.z, _wr.w);

    // Remove the angular speed that pushes past the limit.
    _wv.set(s.angularVelocity.x - h.angularVelocity.x,
            s.angularVelocity.y - h.angularVelocity.y,
            s.angularVelocity.z - h.angularVelocity.z);
    _wc.set(-h.quaternion.x, -h.quaternion.y, -h.quaternion.z, h.quaternion.w);
    _wc.vmult(_wv, _wv); // relative angular speed in hips local frame
    let changed = false;
    if (hitX) {
      if (_we.x >= WAIST_FWD && _wv.x > 0) { _wv.x = 0; changed = true; }
      if (_we.x <= -WAIST_BACK && _wv.x < 0) { _wv.x = 0; changed = true; }
    }
    if (hitZ) {
      if (_we.z >= WAIST_SIDE && _wv.z > 0) { _wv.z = 0; changed = true; }
      if (_we.z <= -WAIST_SIDE && _wv.z < 0) { _wv.z = 0; changed = true; }
    }
    if (changed) {
      _wc.set(h.quaternion.x, h.quaternion.y, h.quaternion.z, h.quaternion.w);
      _wc.vmult(_wv, _wv);
      s.angularVelocity.set(h.angularVelocity.x + _wv.x,
                            h.angularVelocity.y + _wv.y,
                            h.angularVelocity.z + _wv.z);
    }
  }

  function wakeAll(rd) {
    if (!rd) return;
    for (const k in rd.bodies) rd.bodies[k].wakeUp();
  }

  function clearRd() {
    if (!world) return;
    if (playerKin) {
      world.removeBody(playerKin);
      playerKin = null;
    }
    for (const rd of [playerRd, npcRd]) {
      if (!rd) continue;
      for (const k in rd.bodies) world.removeBody(rd.bodies[k]);
    }
    while (world.constraints.length) {
      world.removeConstraint(world.constraints[0]);
    }
    playerRd = null;
    npcRd = null;
  }

  function enableCrossCollision() {
    if (!playerRd || !npcRd) return;
    for (const k in playerRd.bodies) {
      playerRd.bodies[k].collisionFilterMask |= npcRd.allBits;
    }
    for (const k in npcRd.bodies) {
      npcRd.bodies[k].collisionFilterMask |= playerRd.allBits;
    }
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

  function attachPlayerKinToNpc() {
    if (!playerKin || !npcRd) return;
    playerKin.collisionFilterMask = npcRd.allBits;
    for (const k in npcRd.bodies) {
      npcRd.bodies[k].collisionFilterMask |= PLAYER_KIN_GROUP;
    }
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

  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _pq = new THREE.Quaternion();
  const _e = new THREE.Euler();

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

      if (key === 'kneeL' || key === 'kneeR') {
        _e.setFromQuaternion(group.quaternion, 'XYZ');
        _e.x = THREE.MathUtils.clamp(_e.x, 0.02, 2.95);
        group.quaternion.setFromEuler(_e);
      }

      group.updateMatrixWorld(true);
    }
  }

  function update(dt) {
    if (!world || (!playerRd && !npcRd)) return;

    if (playerKin) {
      playerKin.position.set(player.position.x, 0, player.position.z);
      const pvx = (typeof velX !== 'undefined') ? velX * 0.25 : 0;
      const pvz = (typeof velZ !== 'undefined') ? velZ * 0.25 : 0;
      playerKin.velocity.set(pvx, 0, pvz);
    }

    world.step(1 / 60, Math.min(dt, 0.033), 4);

    if (playerRd) {
      clampWaist(playerRd);
      clampLimbs(playerRd);
      const hp = playerRd.bodies.hips.position;
      if (!isFinite(hp.x) || !isFinite(hp.y) || !isFinite(hp.z)) { stop(); return; }
      player.position.x = hp.x;
      player.position.z = hp.z;
      syncBones(playerRd);
    }
    if (npcRd) {
      clampWaist(npcRd);
      clampLimbs(npcRd);
      const nh = npcRd.bodies.hips.position;
      if (!isFinite(nh.x) || !isFinite(nh.y) || !isFinite(nh.z)) { stop(); return; }
      if (npcIsLuna) {
        npc2.position.x = nh.x;
        npc2.position.z = nh.z;
      } else {
        npc.position.x = nh.x;
        npc.position.z = nh.z;
      }
      syncBones(npcRd);
    }

    timer -= dt;
    if (timer <= 0) stop();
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
    if (active) return;
    if (!world) {
      npcDialogue.textContent = 'Physics (CANNON) not loaded.';
      npcTalkAnim = 1.0;
      return;
    }

    cancelInteractions();

    clearRd();
    try {
      playerRd = buildRd(player, 1.0, playerGroups(), BONE_DEFS, SHARED_JOINTS, 0);
      npcIsLuna = (typeof activeNpc !== 'undefined' && activeNpc === 2);
      if (npcIsLuna) {
        npcRd = buildRd(npc2, 0.82, npcGroups2(), BONE_DEFS, SHARED_JOINTS, 1);
      } else {
        npcRd = buildRd(npc,   0.92, npcGroups(),   BONE_DEFS, SHARED_JOINTS, 1);
      }
    } catch (err) {
      console.error(err);
      clearRd();
      npcDialogue.textContent = 'Ragdoll error: ' + err.message;
      npcTalkAnim = 1.0;
      return;
    }

    enableCrossCollision();

    {
      const dx = npc.position.x - player.position.x;
      const dz = npc.position.z - player.position.z;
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
        for (const k in npcRd.bodies) {
          npcRd.bodies[k].position.x += nx * push;
          npcRd.bodies[k].position.z += nz * push;
        }
      }
    }

    playerRd.bodies.spine.applyImpulse(
      new CANNON.Vec3(velX * 0.15 + rnd(0.06), 0.12, velZ * 0.15 + rnd(0.06)),
      new CANNON.Vec3(0, 0, 0)
    );
    playerRd.bodies.hips.angularVelocity.set(rnd(0.20), rnd(0.12), rnd(0.20));

    npcRd.bodies.spine.applyImpulse(
      new CANNON.Vec3(rnd(0.06), 0.10, rnd(0.06)),
      new CANNON.Vec3(0, 0, 0)
    );
    npcRd.bodies.hips.angularVelocity.set(rnd(0.20), rnd(0.12), rnd(0.20));

    kickKnees(playerRd, 1.2);
    kickKnees(npcRd, 1.2);

    wakeAll(playerRd);
    wakeAll(npcRd);

    npcPanelOpen = false;
    npcPanel.classList.remove('open');
    if (interactBtn) interactBtn.classList.remove('show');
    if (interactBtn2) interactBtn2.classList.remove('show');

    if (npcIsLuna) { if (window.resetNpc2Skirt) window.resetNpc2Skirt(); }
    else { if (window.resetNpcSkirt) window.resetNpcSkirt(); }

    active = true;
    timer = 4.0;
  }

  function startNpc(fx, fz, power, carryX, carryZ) {
    if (!world) return;
    if (npcRd) return;
    if (!isFinite(fx) || !isFinite(fz)) { fx = 0; fz = 1; }
    const L = Math.hypot(fx, fz) || 1;
    fx /= L; fz /= L;

    const p = (power === undefined || !isFinite(power)) ? 1 : Math.max(0.4, Math.min(2.0, power));

    // Carry momentum from the stagger is heavily reduced.
    const cvScale = 0.15;
    const cvx = (carryX !== undefined && isFinite(carryX)) ? carryX * cvScale : 0;
    const cvz = (carryZ !== undefined && isFinite(carryZ)) ? carryZ * cvScale : 0;

    cancelInteractions();

    npcIsLuna = (typeof activeNpc !== 'undefined' && activeNpc === 2);
    try {
      if (npcIsLuna) {
        npcRd = buildRd(npc2, 0.82, npcGroups2(), BONE_DEFS, SHARED_JOINTS, 1);
      } else {
        npcRd = buildRd(npc, 0.92, npcGroups(), BONE_DEFS, SHARED_JOINTS, 1);
      }
    } catch (err) {
      console.error(err);
      clearRd();
      return;
    }

    enableCrossCollision();

    ensurePlayerKin();
    attachPlayerKinToNpc();

    // Lower overall push. Upper body (spine + head) takes most of it;
    // hips only moves slightly so the whole body doesn't get shoved.
    const kb = 0.85 * p;

    npcRd.bodies.hips.velocity.set(fx * kb * 0.35 + cvx, 0.18, fz * kb * 0.35 + cvz);
    npcRd.bodies.spine.velocity.set(fx * kb * 1.55 + cvx, 0.55, fz * kb * 1.55 + cvz);
    npcRd.bodies.head.velocity.set(fx * kb * 1.85 + cvx, 0.70, fz * kb * 1.85 + cvz);

    // Spine rotation gives an upper-body whip; hips rotates less.
    const spin = 2.4 * p;
    npcRd.bodies.spine.angularVelocity.set(-fz * spin, 0.30 * p, fx * spin);
    npcRd.bodies.hips.angularVelocity.set(-fz * spin * 0.30, 0.10 * p, fx * spin * 0.30);

    kickKnees(npcRd, 1.2 * p);
    wakeAll(npcRd);

    npcPanelOpen = false;
    npcPanel.classList.remove('open');
    if (interactBtn) interactBtn.classList.remove('show');
    if (interactBtn2) interactBtn2.classList.remove('show');

    if (npcIsLuna) { if (window.resetNpc2Skirt) window.resetNpc2Skirt(); }
    else { if (window.resetNpcSkirt) window.resetNpcSkirt(); }

    active = true;
    timer = 4.0;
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
      clearRd();
      return;
    }

    enableCrossCollision();

    playerRd.bodies.spine.applyImpulse(new CANNON.Vec3(fx * 1.9, 0.35, fz * 1.9), new CANNON.Vec3(0, 0, 0));
    playerRd.bodies.head.applyImpulse(new CANNON.Vec3(fx * 0.55, 0.14, fz * 0.55), new CANNON.Vec3(0, 0, 0));
    playerRd.bodies.spine.angularVelocity.set(-fz * 1.4, 0.15, fx * 1.4);

    kickKnees(playerRd, 1.2);
    wakeAll(playerRd);

    npcPanelOpen = false;
    npcPanel.classList.remove('open');
    interactBtn.classList.remove('show');

    active = true;
    timer = 4.0;
  }

  function stop() {
    active = false;
    const hadPlayer = !!playerRd;
    const hadNpc = !!npcRd;
    clearRd();

    if (hadPlayer) {
      if (isFinite(player.position.x)) player.position.x = THREE.MathUtils.clamp(player.position.x, -LIMIT, LIMIT);
      else player.position.x = 0;
      if (isFinite(player.position.z)) player.position.z = THREE.MathUtils.clamp(player.position.z, -LIMIT, LIMIT);
      else player.position.z = 0;

      hips.position.set(0, HIP_Y, 0);
      spine.position.set(0, 0.03, 0);
      headGroup.position.set(0, 0.695, 0);
      legL.hip.position.set(-0.085, 0, 0);
      legR.hip.position.set( 0.085, 0, 0);
      legL.knee.position.set(0, -0.44, 0);
      legR.knee.position.set(0, -0.44, 0);
      armL.shoulder.position.set(-0.195, 0.40, 0);
      armR.shoulder.position.set( 0.195, 0.40, 0);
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

    if (hadNpc) {
      if (npcIsLuna) {
        if (isFinite(npc2.position.x)) npc2.position.x = THREE.MathUtils.clamp(npc2.position.x, -LIMIT + 0.05, LIMIT - 0.05);
        else npc2.position.x = 0;
        if (isFinite(npc2.position.z)) npc2.position.z = THREE.MathUtils.clamp(npc2.position.z, -LIMIT + 0.05, LIMIT - 0.05);
        else npc2.position.z = 0;

        npc2Hips.position.set(0, NPC2_HIP_Y, 0);
        npc2Spine.position.set(0, 0.03, 0);
        npc2HeadGroup.position.set(0, 0.700, 0);
        npc2LegL.hip.position.set(-0.076, 0, 0);
        npc2LegR.hip.position.set( 0.076, 0, 0);
        npc2LegL.knee.position.set(0, -0.43, 0);
        npc2LegR.knee.position.set(0, -0.43, 0);
        npc2ArmL.shoulder.position.set(-0.148, 0.392, 0);
        npc2ArmR.shoulder.position.set( 0.148, 0.392, 0);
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
      } else {
        if (isFinite(npc.position.x)) npc.position.x = THREE.MathUtils.clamp(npc.position.x, -LIMIT + 0.05, LIMIT - 0.05);
        else npc.position.x = 0;
        if (isFinite(npc.position.z)) npc.position.z = THREE.MathUtils.clamp(npc.position.z, -LIMIT + 0.05, LIMIT - 0.05);
        else npc.position.z = 0;

        npcHips.position.set(0, NPC_HIP_Y, 0);
        npcSpine.position.set(0, 0.03, 0);
        npcHeadGroup.position.set(0, 0.700, 0);
        npcLegL.hip.position.set(-0.076, 0, 0);
        npcLegR.hip.position.set( 0.076, 0, 0);
        npcLegL.knee.position.set(0, -0.43, 0);
        npcLegR.knee.position.set(0, -0.43, 0);
        npcArmL.shoulder.position.set(-0.148, 0.392, 0);
        npcArmR.shoulder.position.set( 0.148, 0.392, 0);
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
      }
    }

    if (npcIsLuna) { if (window.resetNpc2Skirt) window.resetNpc2Skirt(); }
    else { if (window.resetNpcSkirt) window.resetNpcSkirt(); }

    npcIsLuna = false;

    if (window.Health && window.Health.onRagdollEnd) {
      window.Health.onRagdollEnd(hadPlayer, hadNpc);
    }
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

  window.Ragdoll = {
    get active() { return active; },
    playerActive: function () { return !!playerRd; },
    npcActive: function () { return !!npcRd; },
    npcIsLuna: function () { return npcIsLuna; },
    update: update,
    start: start,
    startNpc: startNpc,
    startPlayer: startPlayer,
    stop: stop
  };
})();