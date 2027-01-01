// ============ MINI-GAME (Back Sync / Sync Dance Motion Slider) ============
(function () {
  const panel        = document.getElementById('miniGamePanel');
  const wrap         = document.getElementById('mgSliderWrap');
  const knob         = document.getElementById('mgSliderKnob');
  const fill         = document.getElementById('mgSliderTrackFill');
  const closeBtn     = document.getElementById('closeMiniGameBtn');
  const autoBeatBtn  = document.getElementById('mgAutoBeatBtn');
  const beatModeBtn  = document.getElementById('mgBeatModeBtn');
  const deepModeBtn  = document.getElementById('mgDeepModeBtn');

  const TRAVEL = 40; // % travel from center — leaves ~10% margin at ends

  let active = false;
  let mode = null;
  let sliderValue = 0;
  let dragging = false;
  let snapActive = false;
  let snapVel = 0;
  let lastT = 0;

  // Auto beat toggle (Sync Dance) / Auto Move toggle (Back Sync)
  let autoBeatActive = false;
  // Auto beat mode: false = normal, true = fast and hard
  let autoBeatFast = false;
  // Deep mode: head stays on his hips and moves fast but not far
  let autoBeatDeep = false;

  // ---- Back-sync pose state ----
  let bhLeanShift = 0;
  let bhLeanVel = 0;
  let bhNpcShift = 0;
  let bhNpcVel = 0;
  let bhAutoPhase = 0;
  let bhPrevShift = 0;
  let bhPrevNpcShift = 0;
  const npcRebound = { x: 0, v: 0 };
  const bhPlayerJelly = { x: 0, v: 0 };
  const bhNpcJelly = { x: 0, v: 0 };
  const bhHandA = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), init: false };
  const bhHandB = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), init: false };
  const _bhTmpT = new THREE.Vector3();
  const _bhTmpS = new THREE.Vector3();
  const _bhTmpQ = new THREE.Quaternion();
  const _bhHipP = new THREE.Vector3();
  const _bhHipN = new THREE.Vector3();
  const _bhFwd = new THREE.Vector3();

  // ---- Sync Force pose state ----
  const dgHandA = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), init: false };
  const dgHandB = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), init: false };
  const _dgTmp = new THREE.Vector3();

  // ---- Sync Force motion state (slider, auto beat, contact physics) ----
  let dgLeanShift = 0;
  let dgLeanVel = 0;
  let dgAutoPhase = 0;
  let dgNpcShift = 0;
  let dgNpcVel = 0;
  let dgPrevNpcShift = 0;
  let dgPrevPitch = 0;
  const dgNpcPitch = { x: 0, v: 0 };
  const dgNpcTorso = { x: 0, v: 0 };
  const dgNpcHead = { x: 0, v: 0 };
  const dgNpcJelly = { x: 0, v: 0 };
  const _dgHipP = new THREE.Vector3();
  const _dgHipN = new THREE.Vector3();
  const _dgFwd = new THREE.Vector3();
  const _dgPalmL = new THREE.Vector3();
  const _dgPalmR = new THREE.Vector3();
  const _dgPoleL = new THREE.Vector3();
  const _dgPoleR = new THREE.Vector3();

  function refreshAutoBeatBtn() {
    const isBack = (mode === 'backhug');
    if (autoBeatBtn) {
      autoBeatBtn.textContent = autoBeatActive
        ? (isBack ? 'Stop Auto' : 'Stop Auto Beat')
        : (isBack ? 'Auto Move' : 'Auto Beat');
      autoBeatBtn.classList.toggle('active', autoBeatActive);
    }
    if (beatModeBtn) {
      beatModeBtn.textContent = autoBeatFast ? 'Mode: Fast' : 'Mode: Normal';
      beatModeBtn.classList.toggle('fast', autoBeatFast);
      beatModeBtn.disabled = isBack;
    }
    if (deepModeBtn) {
      deepModeBtn.textContent = autoBeatDeep ? 'Deep: On' : 'Deep';
      deepModeBtn.classList.toggle('deep', autoBeatDeep);
      deepModeBtn.disabled = isBack;
    }
  }

  function applyKnob() {
    // Vertical: value 1 = top (forward), -1 = bottom (back)
    const topPct = 50 - sliderValue * TRAVEL;
    knob.style.top = topPct + '%';
    knob.style.left = '50%';

    const w = Math.abs(sliderValue) * TRAVEL;
    fill.style.height = w + '%';
    fill.style.left = '50%';
    fill.style.top = (sliderValue >= 0 ? (50 - w) : 50) + '%';
  }

  function setFromY(clientY) {
    const r = wrap.getBoundingClientRect();
    if (r.height <= 0) return;
    // 0 at bottom, 1 at top
    const p = (r.bottom - clientY) / r.height;
    sliderValue = Math.max(-1, Math.min(1, (p - 0.5) * 2));
    applyKnob();
  }

  function onDown(e) {
    e.stopPropagation();
    dragging = true;
    snapActive = false;
    snapVel = 0;
    try { wrap.setPointerCapture(e.pointerId); } catch (_) {}
    setFromY(e.clientY);
  }
  function onMove(e) {
    if (!dragging) return;
    e.stopPropagation();
    setFromY(e.clientY);
  }
  function onUp(e) {
    if (!dragging) return;
    dragging = false;
    try { wrap.releasePointerCapture(e.pointerId); } catch (_) {}
    snapActive = true;
  }

  wrap.addEventListener('pointerdown', onDown);
  wrap.addEventListener('pointermove', onMove);
  wrap.addEventListener('pointerup', onUp);
  wrap.addEventListener('pointercancel', onUp);

  function open(m) {
    active = true;
    mode = m || null;
    dragging = false;
    snapActive = false;
    snapVel = 0;
    sliderValue = 0;
    autoBeatActive = false;
    autoBeatFast = false;
    autoBeatDeep = false;
    refreshAutoBeatBtn();
    applyKnob();
    if (panel) panel.classList.add('open');
  }

  function close() {
    active = false;
    mode = null;
    dragging = false;
    snapActive = false;
    snapVel = 0;
    sliderValue = 0;
    autoBeatActive = false;
    autoBeatFast = false;
    autoBeatDeep = false;
    refreshAutoBeatBtn();
    applyKnob();
    if (panel) panel.classList.remove('open');
  }

  if (closeBtn) {
    closeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (mode === 'syncdance' && typeof window.endSyncDance === 'function') {
        window.endSyncDance();
      }
      if (mode === 'doggy' && typeof window.endDoggy === 'function') {
        window.endDoggy();
      }
      close();
    });
  }

  if (autoBeatBtn) {
    autoBeatBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    autoBeatBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (mode !== 'syncdance' && mode !== 'backhug' && mode !== 'doggy') return;
      autoBeatActive = !autoBeatActive;
      refreshAutoBeatBtn();
    });
  }

  if (beatModeBtn) {
    beatModeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    beatModeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (mode !== 'syncdance' && mode !== 'doggy') return;
      autoBeatFast = !autoBeatFast;
      refreshAutoBeatBtn();
    });
  }

  if (deepModeBtn) {
    deepModeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    deepModeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (mode !== 'syncdance' && mode !== 'doggy') return;
      autoBeatDeep = !autoBeatDeep;
      refreshAutoBeatBtn();
    });
  }

  if (typeof window.startBackHug === 'function') {
    const orig = window.startBackHug;
    window.startBackHug = function () {
      orig.apply(this, arguments);
      if (typeof backHugActive !== 'undefined' && backHugActive) open('backhug');
    };
  }

  if (typeof window.startSyncDance === 'function') {
    const orig = window.startSyncDance;
    window.startSyncDance = function () {
      orig.apply(this, arguments);
      if (typeof syncDanceActive !== 'undefined' && syncDanceActive) open('syncdance');
    };
  }

  if (typeof window.startDoggy === 'function') {
    const orig = window.startDoggy;
    window.startDoggy = function () {
      orig.apply(this, arguments);
      if (typeof doggyActive !== 'undefined' && doggyActive) open('doggy');
    };
  }

  function tick(t) {
    if (!t) t = performance.now();
    if (!lastT) lastT = t;
    const dt = Math.min((t - lastT) / 1000, 0.033);
    lastT = t;

    if (active) {
      if (mode === 'backhug' && typeof backHugActive !== 'undefined' && !backHugActive) close();
      else if (mode === 'syncdance' && typeof syncDanceActive !== 'undefined' && !syncDanceActive) close();
      else if (mode === 'doggy' && typeof doggyActive !== 'undefined' && !doggyActive) close();
    }

    if (snapActive && !dragging) {
      snapVel += (-sliderValue * 180 - snapVel * 1.0) * dt;
      sliderValue += snapVel * dt;
      if (Math.abs(sliderValue) < 0.01 && Math.abs(snapVel) < 0.05) {
        sliderValue = 0;
        snapVel = 0;
        snapActive = false;
      }
      applyKnob();
    }

    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  applyKnob();
  refreshAutoBeatBtn();

  // ---- Back-sync pose application ----
  function stepGripHand(h, target, dt, k, damp, leash) {
    if (k === undefined) k = 260;
    if (damp === undefined) damp = 24;
    if (leash === undefined) leash = 0.07;
    if (!h.init) {
      h.pos.copy(target);
      h.vel.set(0, 0, 0);
      h.init = true;
      return;
    }
    const steps = 3;
    const sh = dt / steps;
    for (let i = 0; i < steps; i++) {
      _bhTmpS.subVectors(target, h.pos).multiplyScalar(k);
      h.vel.addScaledVector(_bhTmpS, sh);
      h.vel.multiplyScalar(Math.max(0, 1 - damp * sh));
      h.pos.addScaledVector(h.vel, sh);
    }
    if (h.vel.lengthSq() > 100) h.vel.setLength(10);
    _bhTmpS.subVectors(h.pos, target);
    if (_bhTmpS.lengthSq() > leash * leash) {
      _bhTmpS.setLength(leash);
      h.pos.copy(target).add(_bhTmpS);
    }
  }

  function applyPose(dt) {
    const _npc = activeNpcPick();
    const _npcHips = activeNpcPick('Hips');
    const _npcSpine = activeNpcPick('Spine');
    const _npcHeadGroup = activeNpcPick('HeadGroup');
    const _npcArmL = activeNpcPick('ArmL');
    const _npcArmR = activeNpcPick('ArmR');
    const _npcLegL = activeNpcPick('LegL');
    const _npcLegR = activeNpcPick('LegR');
    const _npcBlushMat = activeNpcPick('BlushMat');
    const _NPC_HIP_Y = (typeof activeNpc !== 'undefined' && activeNpc === 3) ? NPC3_HIP_Y : ((typeof activeNpc !== 'undefined' && activeNpc === 2) ? NPC2_HIP_Y : NPC_HIP_Y);
    const bhP = (typeof backHugBlend !== 'undefined') ? backHugBlend : 0;

    if (bhP > 0.001) {
      const bhSway = Math.sin(backHugTime * 2.4) * 0.015 * bhP;
      const mgVal = active ? sliderValue : 0;
      const targetShift = mgVal * 0.20 * bhP;

      // ---- NPC auto back-and-forth (Auto Move button) ----
      const autoOn = (mode === 'backhug' && autoBeatActive);
      let autoTarget = 0;
      if (autoOn) {
        bhAutoPhase += dt * 5.4;
        autoTarget = -0.025 + Math.sin(bhAutoPhase) * 0.080;
      } else {
        bhAutoPhase = 0;
      }
      autoTarget *= bhP;

      // ---- Hip springs: his hips follow the slider, her hips follow auto ----
      const BH_HIP_K = 240;
      const BH_HIP_C = 26;
      const BH_NPC_K = 110;
      const BH_NPC_C = 11;
      const hipSteps = Math.min(8, Math.max(1, Math.ceil(dt / 0.01)));
      const hh = dt / hipSteps;
      for (let i = 0; i < hipSteps; i++) {
        bhLeanVel += (-BH_HIP_K * (bhLeanShift - targetShift) - BH_HIP_C * bhLeanVel) * hh;
        bhLeanShift += bhLeanVel * hh;
        bhNpcVel += (-BH_NPC_K * (bhNpcShift - autoTarget) - BH_NPC_C * bhNpcVel) * hh;
        bhNpcShift += bhNpcVel * hh;
      }
      bhLeanShift = THREE.MathUtils.clamp(bhLeanShift, -0.28, 0.30);
      bhNpcShift = THREE.MathUtils.clamp(bhNpcShift, -0.30, 0.34);

      // ---- Soft whole-body jiggle for both, driven by the motion ----
      const shiftDelta = bhLeanShift - bhPrevShift;
      const npcDelta = bhNpcShift - bhPrevNpcShift;
      bhPrevShift = bhLeanShift;
      bhPrevNpcShift = bhNpcShift;

      bhPlayerJelly.v += (shiftDelta * 2.2) * 60;
      spring(bhPlayerJelly, 0, 70, 4.5, dt);
      bhPlayerJelly.x = THREE.MathUtils.clamp(bhPlayerJelly.x, -0.40, 0.40);
      bhNpcJelly.v += (npcDelta * 2.2 + shiftDelta * 0.9) * 60;
      spring(bhNpcJelly, 0, 70, 4.5, dt);
      bhNpcJelly.x = THREE.MathUtils.clamp(bhNpcJelly.x, -0.40, 0.40);
      const pj = bhPlayerJelly.x * bhP;
      const nj = bhNpcJelly.x * bhP;

      // ---- Player pose ----
      const PLAYER_LEG_LEN = 0.84;
      const legAngle = Math.asin(THREE.MathUtils.clamp(bhLeanShift / PLAYER_LEG_LEN, -0.45, 0.45));
      const liftComp = PLAYER_LEG_LEN * (1 - Math.cos(legAngle));

      hips.position.z = bhLeanShift;
      // Lower torso stays on the hips. Bend at the waist so there is no gap.
      spine.position.z = 0;
      const BH_SPINE_LEN = 0.44;
      const bhBend = -Math.asin(THREE.MathUtils.clamp(bhLeanShift / BH_SPINE_LEN, -0.62, 0.62));

      hips.position.y = THREE.MathUtils.lerp(hips.position.y, HIP_Y - 0.01 - liftComp + pj * 0.006, bhP);
      hips.rotation.y = THREE.MathUtils.lerp(hips.rotation.y, 0, bhP);
      hips.rotation.z = THREE.MathUtils.lerp(hips.rotation.z, bhSway * 0.3 + pj * 0.02, bhP);

      spine.rotation.x = THREE.MathUtils.lerp(spine.rotation.x, 0.10 + bhBend + pj * 0.035, bhP);
      spine.rotation.y = THREE.MathUtils.lerp(spine.rotation.y, 0, bhP);
      spine.rotation.z = THREE.MathUtils.lerp(spine.rotation.z, bhSway + pj * 0.03, bhP);
      spine.scale.set(1, 1, 1);

      headGroup.position.x = 0;
      headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, 0.16 - bhBend * 0.25 + pj * 0.03, bhP);
      headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, 0, bhP);
      headGroup.rotation.z = THREE.MathUtils.lerp(headGroup.rotation.z, -bhSway * 0.5 + pj * 0.03, bhP);

      legL.hip.rotation.x = THREE.MathUtils.lerp(legL.hip.rotation.x, -0.02 + legAngle, bhP);
      legR.hip.rotation.x = THREE.MathUtils.lerp(legR.hip.rotation.x, -0.02 + legAngle, bhP);
      legL.knee.rotation.x = THREE.MathUtils.lerp(legL.knee.rotation.x, 0.04, bhP);
      legR.knee.rotation.x = THREE.MathUtils.lerp(legR.knee.rotation.x, 0.04, bhP);
      legL.ankle.rotation.x = THREE.MathUtils.lerp(legL.ankle.rotation.x, -0.02 - legAngle, bhP);
      legR.ankle.rotation.x = THREE.MathUtils.lerp(legR.ankle.rotation.x, -0.02 - legAngle, bhP);

      // ---- NPC pose ----
      const bhSwayN = Math.sin(backHugTime * 2.4 + 0.6) * 0.02 * bhP;
      const bendBreath = Math.sin(backHugTime * 3.1) * 0.025 * bhP;

      const NPC_LEG_LEN = (typeof activeNpc !== 'undefined' && activeNpc === 3) ? (NPC3_UPLEG + NPC3_LOLEG) * NPC3_SCALE
        : ((typeof activeNpc !== 'undefined' && activeNpc === 2) ? (NPC2_UPLEG + NPC2_LOLEG) * NPC2_SCALE : 0.82);
      const npcLegAngle = Math.asin(THREE.MathUtils.clamp(bhNpcShift / NPC_LEG_LEN, -0.45, 0.45));
      const npcLift = NPC_LEG_LEN * (1 - Math.cos(npcLegAngle));

      const pushIn = smoothstep(0.012, 0.06, bhLeanShift) * bhP;
      const tremble = Math.sin(backHugTime * 13.0) * 0.006 * pushIn;

      _npcHips.position.y = THREE.MathUtils.lerp(_npcHips.position.y, _NPC_HIP_Y - 0.008 - npcLift + nj * 0.008, bhP);
      _npcHips.position.z = bhNpcShift;
      _npcHips.rotation.x = THREE.MathUtils.lerp(_npcHips.rotation.x, 0, bhP);
      _npcHips.rotation.y = THREE.MathUtils.lerp(_npcHips.rotation.y, 0, bhP);
      _npcHips.rotation.z = THREE.MathUtils.lerp(_npcHips.rotation.z, bhSwayN * 0.25 + nj * 0.03, bhP);

      _npcSpine.rotation.x = THREE.MathUtils.lerp(_npcSpine.rotation.x, 0.34 + bendBreath + nj * 0.06, bhP);
      _npcSpine.rotation.y = THREE.MathUtils.lerp(_npcSpine.rotation.y, 0, bhP);
      _npcSpine.rotation.z = THREE.MathUtils.lerp(_npcSpine.rotation.z, bhSwayN + tremble + nj * 0.05, bhP);

      _npcHeadGroup.position.x = 0;
      _npcHeadGroup.rotation.x = THREE.MathUtils.lerp(_npcHeadGroup.rotation.x, -0.12 + nj * 0.05, bhP);
      _npcHeadGroup.rotation.y = THREE.MathUtils.lerp(_npcHeadGroup.rotation.y, -0.55, bhP);
      _npcHeadGroup.rotation.z = THREE.MathUtils.lerp(_npcHeadGroup.rotation.z, -0.08 - nj * 0.04, bhP);

      _npcLegL.hip.rotation.x = THREE.MathUtils.lerp(_npcLegL.hip.rotation.x, npcLegAngle, bhP);
      _npcLegR.hip.rotation.x = THREE.MathUtils.lerp(_npcLegR.hip.rotation.x, npcLegAngle, bhP);
      _npcLegL.hip.rotation.z = THREE.MathUtils.lerp(_npcLegL.hip.rotation.z, -0.02, bhP);
      _npcLegR.hip.rotation.z = THREE.MathUtils.lerp(_npcLegR.hip.rotation.z,  0.02, bhP);
      _npcLegL.knee.rotation.x = THREE.MathUtils.lerp(_npcLegL.knee.rotation.x, 0.02, bhP);
      _npcLegR.knee.rotation.x = THREE.MathUtils.lerp(_npcLegR.knee.rotation.x, 0.02, bhP);
      _npcLegL.ankle.rotation.x = THREE.MathUtils.lerp(_npcLegL.ankle.rotation.x, -npcLegAngle, bhP);
      _npcLegR.ankle.rotation.x = THREE.MathUtils.lerp(_npcLegR.ankle.rotation.x, -npcLegAngle, bhP);

      _npcArmL.shoulder.rotation.x = THREE.MathUtils.lerp(_npcArmL.shoulder.rotation.x, -0.18 + nj * 0.05, bhP);
      _npcArmR.shoulder.rotation.x = THREE.MathUtils.lerp(_npcArmR.shoulder.rotation.x, -0.18 + nj * 0.05, bhP);
      _npcArmL.shoulder.rotation.z = THREE.MathUtils.lerp(_npcArmL.shoulder.rotation.z, -0.08 - nj * 0.04, bhP);
      _npcArmR.shoulder.rotation.z = THREE.MathUtils.lerp(_npcArmR.shoulder.rotation.z,  0.08 + nj * 0.04, bhP);
      _npcArmL.elbow.rotation.x = THREE.MathUtils.lerp(_npcArmL.elbow.rotation.x, -0.25 + nj * 0.04, bhP);
      _npcArmR.elbow.rotation.x = THREE.MathUtils.lerp(_npcArmR.elbow.rotation.x, -0.25 + nj * 0.04, bhP);
      _npcArmL.elbow.rotation.z = 0;
      _npcArmR.elbow.rotation.z = 0;

      player.updateMatrixWorld(true);
      _npc.updateMatrixWorld(true);

      // ---- Two-way contact: his hips and her hips push each other ----
      hips.getWorldPosition(_bhHipP);
      _npcHips.getWorldPosition(_bhHipN);
      player.getWorldQuaternion(_bhTmpQ);
      _bhFwd.set(0, 0, 1).applyQuaternion(_bhTmpQ);
      const hipGap = (_bhHipN.x - _bhHipP.x) * _bhFwd.x + (_bhHipN.z - _bhHipP.z) * _bhFwd.z;
      const BH_HIP_SUM = 0.20;
      const pen = Math.max(0, BH_HIP_SUM - hipGap);

      if (pen > 0 && bhP > 0.5) {
        // She pushes him back, he pushes her forward.
        bhLeanVel -= pen * 220 * dt;
        bhNpcVel += pen * 150 * dt;
      }

      // ---- Reactions: she bends forward, he rocks back ----
      const bumpTarget = Math.min(0.45, (pen * 2.4 + Math.max(0, -bhNpcVel) * 0.35)) * bhP;
      spring(npcRebound, bumpTarget, 140, 14, dt);
      const nb = npcRebound.x;

      _npcSpine.rotation.x += nb * 1.15;
      _npcSpine.rotation.z += nb * 0.10;
      _npcHeadGroup.rotation.x -= nb * 0.55;
      _npcHeadGroup.rotation.y += nb * 0.20;

      const pReact = Math.min(0.35, pen * 1.6 + Math.max(0, -bhNpcVel) * 0.30) * bhP;
      spine.rotation.x -= pReact * 0.28;
      headGroup.rotation.x += pReact * 0.22;
      hips.rotation.z += pReact * 0.06;

      // ---- His hands stay on her hips with soft physics tracking ----
      _npc.updateMatrixWorld(true);
      const hipGrabX = 0.185;
      const hipGrabY = 0.030;
      const hipGrabZ = 0.015;

      _npcHips.localToWorld(_bhTmpT.set(-hipGrabX, hipGrabY, hipGrabZ));
      stepGripHand(bhHandA, _bhTmpT, dt);
      _npcHips.localToWorld(_bhTmpT.set(hipGrabX, hipGrabY, hipGrabZ));
      stepGripHand(bhHandB, _bhTmpT, dt);

      player.getWorldQuaternion(_hhCharQ);
      _hhPoleP.set(-0.85, -0.15, -0.45).applyQuaternion(_hhCharQ).normalize();
      _hhPoleN.set( 0.85, -0.15, -0.45).applyQuaternion(_hhCharQ).normalize();
      solveArmIK(armL.shoulder, armL.elbow, bhHandA.pos, bhP, _hhPoleP, PLAYER_HAND_L1, PLAYER_HAND_L2);
      solveArmIK(armR.shoulder, armR.elbow, bhHandB.pos, bhP, _hhPoleN, PLAYER_HAND_L1, PLAYER_HAND_L2);

      armL.wrist.rotation.x = THREE.MathUtils.lerp(armL.wrist.rotation.x, 0.12, bhP);
      armR.wrist.rotation.x = THREE.MathUtils.lerp(armR.wrist.rotation.x, 0.12, bhP);
      armL.wrist.rotation.z = THREE.MathUtils.lerp(armL.wrist.rotation.z,  0.20, bhP);
      armR.wrist.rotation.z = THREE.MathUtils.lerp(armR.wrist.rotation.z, -0.20, bhP);

      blushMat.opacity = Math.max(blushMat.opacity, THREE.MathUtils.lerp(0.26, 0.45, bhP));

      // ---- Extra soft chest jiggle from the push and closing speed ----
      if (pushIn > 0 && typeof boobStates !== 'undefined') {
        const approach = Math.max(0, bhLeanVel) + Math.max(0, -bhNpcVel);
        const fwdAcc = approach * 10 + pen * 12 + pushIn * 5;
        for (const b of boobStates) {
          b.vel.z -= fwdAcc * dt * 0.45 * bhP;
          b.vel.y += approach * 3.0 * dt * bhP;
        }
        // The same push makes her butt cheeks jiggle.
        if (typeof buttStates !== 'undefined') {
          for (const b of buttStates) {
            b.vel.z -= fwdAcc * dt * 0.50 * bhP;
            b.vel.y += approach * 2.4 * dt * bhP;
          }
        }
      }

      const bumpBlush = Math.min(0.78, 0.30 + nb * 5.0 + Math.max(0, bhLeanVel) * 0.06);
      _npcBlushMat.opacity = Math.max(_npcBlushMat.opacity, THREE.MathUtils.lerp(0.30, bumpBlush, bhP));
    } else {
      _npcHips.position.z = 0;
      hips.position.z = 0;
      spine.position.z = 0;
      npcRebound.x = 0;
      npcRebound.v = 0;
      bhLeanShift = 0;
      bhLeanVel = 0;
      bhNpcShift = 0;
      bhNpcVel = 0;
      bhPrevShift = 0;
      bhPrevNpcShift = 0;
      bhAutoPhase = 0;
      bhPlayerJelly.x = 0;
      bhPlayerJelly.v = 0;
      bhNpcJelly.x = 0;
      bhNpcJelly.v = 0;
      bhHandA.init = false;
      bhHandB.init = false;
    }

    // ---- Sync Force pose (player kneeling on both knees behind her, NPC on all fours) ----
    const dgP = (typeof doggyBlend !== 'undefined') ? doggyBlend : 0;
    if (dgP > 0.001) {
      const dgBreath = Math.sin(doggyTime * 2.2) * 0.012;

      // ---------- Motion: slider + auto beat (same controls as Sync Dance) ----------
      const dgMGVal = (active && mode === 'doggy') ? sliderValue : 0;
      let dgTarget = dgMGVal * 0.16 * dgP;

      if (active && mode === 'doggy' && autoBeatActive) {
        let dgSpeed, dgAmp, dgBase;
        if (autoBeatDeep) {
          dgSpeed = 11.0; dgAmp = 0.030; dgBase = 0.065;
        } else if (autoBeatFast) {
          dgSpeed = 9.5; dgAmp = 0.090; dgBase = 0.020;
        } else {
          dgSpeed = 6.5; dgAmp = 0.085; dgBase = 0.010;
        }
        dgAutoPhase += dt * dgSpeed;
        dgTarget = (dgBase + Math.sin(dgAutoPhase) * dgAmp) * dgP;
      } else {
        dgAutoPhase = 0;
      }

      // His hips are a spring: the slider or the auto beat pulls them forward.
      const DG_HIP_K = 240;
      const DG_HIP_C = 26;
      const dgHipSteps = Math.min(8, Math.max(1, Math.ceil(dt / 0.01)));
      const dgHipDt = dt / dgHipSteps;
      for (let di = 0; di < dgHipSteps; di++) {
        dgLeanVel += (-DG_HIP_K * (dgLeanShift - dgTarget) - DG_HIP_C * dgLeanVel) * dgHipDt;
        dgLeanShift += dgLeanVel * dgHipDt;
      }
      dgLeanShift = THREE.MathUtils.clamp(dgLeanShift, -0.22, 0.16);

      // His knees stay planted: hips go forward, thighs tilt, shins stay flat.
      const DG_P_HIP_REST = 0.477;
      const DG_P_LEG_BASE = 0.10;
      const DG_P_FOLD = 0.44 * Math.cos(0.40);
      const dgThighAngle = Math.asin(THREE.MathUtils.clamp(
        Math.sin(DG_P_LEG_BASE) + dgLeanShift / DG_P_FOLD, -0.9, 0.9)) - DG_P_LEG_BASE;
      const dgHipDrop = DG_P_FOLD * (Math.cos(DG_P_LEG_BASE) - Math.cos(DG_P_LEG_BASE + dgThighAngle));

      // ---------- Player pose: only his hips move; chest, head and arms stay still ----------
      hips.position.x = 0;
      hips.position.y = THREE.MathUtils.lerp(hips.position.y, DG_P_HIP_REST - dgHipDrop, dgP);
      hips.position.z = THREE.MathUtils.lerp(hips.position.z, dgLeanShift, dgP);
      hips.rotation.x = THREE.MathUtils.lerp(hips.rotation.x, -0.05, dgP);
      hips.rotation.y = THREE.MathUtils.lerp(hips.rotation.y, 0, dgP);
      hips.rotation.z = THREE.MathUtils.lerp(hips.rotation.z, 0, dgP);

      // The lower torso stays attached to the hips. The waist bends a little
      // the other way, so the upper body moves, but less than the hips.
      spine.position.z = 0;
      spine.position.y = 0.03 + dgHipDrop * dgP;
      const dgTorsoLean = -0.18 - dgLeanShift * 0.60;
      spine.rotation.x = THREE.MathUtils.lerp(spine.rotation.x, dgTorsoLean, dgP);
      spine.rotation.y = THREE.MathUtils.lerp(spine.rotation.y, 0, dgP);
      spine.rotation.z = THREE.MathUtils.lerp(spine.rotation.z, 0, dgP);
      spine.scale.set(1, 1, 1);

      headGroup.position.x = 0;
      headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, -0.10, dgP);
      headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, 0, dgP);
      headGroup.rotation.z = THREE.MathUtils.lerp(headGroup.rotation.z, 0, dgP);

      legL.hip.rotation.x = THREE.MathUtils.lerp(legL.hip.rotation.x, dgThighAngle, dgP);
      legR.hip.rotation.x = THREE.MathUtils.lerp(legR.hip.rotation.x, dgThighAngle, dgP);
      legL.hip.rotation.z = THREE.MathUtils.lerp(legL.hip.rotation.z, -0.40, dgP);
      legR.hip.rotation.z = THREE.MathUtils.lerp(legR.hip.rotation.z,  0.40, dgP);
      legL.knee.rotation.x = THREE.MathUtils.lerp(legL.knee.rotation.x, 1.50 - dgThighAngle, dgP);
      legR.knee.rotation.x = THREE.MathUtils.lerp(legR.knee.rotation.x, 1.50 - dgThighAngle, dgP);
      legL.ankle.rotation.x = THREE.MathUtils.lerp(legL.ankle.rotation.x, 1.45, dgP);
      legR.ankle.rotation.x = THREE.MathUtils.lerp(legR.ankle.rotation.x, 1.45, dgP);

      // ---------- NPC pose ----------
      // Chloe and Luna are on all fours: hands and knees on the floor.
      // Mia (child, activeNpc 3) stands on her feet and bends over at the waist.
      const DG_NPC_TILT = 1.35;
      const DG_NPC_SPINE_X = 0.35;   // spine bend: arch her back a little
      const DG_NPC_KNEE_Y = 0.0539;  // knee joint height: knees stay on the floor
      const DG_NPC_KNEE_Z = -0.0770; // knee joint z: knees stay in place
      const DG_NPC_SHIN = 1.55;      // shin angle: flat on the floor
      const DG_MIA_HIP_X = 0.06;     // small pelvis tip: her hips go back a little
      // Gentle bend: hips tip + waist together are about 20 degrees.
      // She stands and leans forward a little, and does not bend more.
      const DG_MIA_BEND = 0.55;
      const DG_MIA_HEAD_X = -0.30;   // head lifts, so she looks ahead
      const dgIsMia = (typeof activeNpc !== 'undefined' && activeNpc === 3);
      const dgNpcZ = THREE.MathUtils.clamp(dgNpcShift, -0.02, 0.10);
      const dgKneeDz = THREE.MathUtils.clamp(DG_NPC_KNEE_Z - dgNpcZ, -0.20, 0.20);
      const dgLegDrop = Math.sqrt(Math.max(0.0001, 0.43 * 0.43 - dgKneeDz * dgKneeDz));
      const dgThighWorld = Math.atan2(-dgKneeDz, dgLegDrop);
      // Standing legs: tilt the straight legs back, so her feet stay on the floor.
      const dgMiaLegA = Math.asin(THREE.MathUtils.clamp(dgNpcZ / NPC3_HIP_Y, -0.25, 0.25));
      const dgNpcHipRot = dgIsMia ? (DG_MIA_HIP_X + dgNpcPitch.x) : (DG_NPC_TILT + dgNpcPitch.x);
      const dgNpcHipY = dgIsMia ? (NPC3_HIP_Y * Math.cos(dgMiaLegA)) : (DG_NPC_KNEE_Y + dgLegDrop);
      const dgNpcLegX = dgIsMia ? (dgMiaLegA - dgNpcHipRot) : (dgThighWorld - dgNpcHipRot);
      const dgNpcKneeX = dgIsMia ? 0.04 : (DG_NPC_SHIN - dgThighWorld);
      const dgNpcAnkleX = dgIsMia ? (-0.04 - dgMiaLegA) : 1.55;
      // Mia stays at her gentle bend. The waist takes the rest of the angle,
      // so a push rocks her hips but does not bend her torso more.
      const dgNpcSpineX = dgIsMia ? Math.max(0.02, DG_MIA_BEND - dgNpcHipRot) : (DG_NPC_SPINE_X + dgNpcTorso.x + dgBreath);
      const dgNpcHeadX = dgIsMia ? (DG_MIA_HEAD_X + dgNpcHead.x + dgBreath) : (-0.45 + dgNpcHead.x + dgBreath);
      const dgNpcLegZ = dgIsMia ? 0.02 : 0.05;

      _npcHips.position.y = THREE.MathUtils.lerp(_npcHips.position.y, dgNpcHipY, dgP);
      _npcHips.position.z = THREE.MathUtils.lerp(_npcHips.position.z, dgNpcZ, dgP);
      _npcHips.rotation.x = THREE.MathUtils.lerp(_npcHips.rotation.x, dgNpcHipRot, dgP);
      _npcHips.rotation.y = THREE.MathUtils.lerp(_npcHips.rotation.y, 0, dgP);
      _npcHips.rotation.z = THREE.MathUtils.lerp(_npcHips.rotation.z, 0, dgP);

      _npcSpine.rotation.x = THREE.MathUtils.lerp(_npcSpine.rotation.x, dgNpcSpineX, dgP);
      _npcSpine.rotation.y = THREE.MathUtils.lerp(_npcSpine.rotation.y, 0, dgP);
      _npcSpine.rotation.z = THREE.MathUtils.lerp(_npcSpine.rotation.z, 0, dgP);

      _npcHeadGroup.position.x = 0;
      _npcHeadGroup.rotation.x = THREE.MathUtils.lerp(_npcHeadGroup.rotation.x, dgNpcHeadX, dgP);
      _npcHeadGroup.rotation.y = THREE.MathUtils.lerp(_npcHeadGroup.rotation.y, 0, dgP);
      _npcHeadGroup.rotation.z = THREE.MathUtils.lerp(_npcHeadGroup.rotation.z, 0, dgP);

      _npcLegL.hip.rotation.x = THREE.MathUtils.lerp(_npcLegL.hip.rotation.x, dgNpcLegX, dgP);
      _npcLegR.hip.rotation.x = THREE.MathUtils.lerp(_npcLegR.hip.rotation.x, dgNpcLegX, dgP);
      _npcLegL.hip.rotation.z = THREE.MathUtils.lerp(_npcLegL.hip.rotation.z, -dgNpcLegZ, dgP);
      _npcLegR.hip.rotation.z = THREE.MathUtils.lerp(_npcLegR.hip.rotation.z,  dgNpcLegZ, dgP);
      _npcLegL.knee.rotation.x = THREE.MathUtils.lerp(_npcLegL.knee.rotation.x, dgNpcKneeX, dgP);
      _npcLegR.knee.rotation.x = THREE.MathUtils.lerp(_npcLegR.knee.rotation.x, dgNpcKneeX, dgP);
      _npcLegL.ankle.rotation.x = THREE.MathUtils.lerp(_npcLegL.ankle.rotation.x, dgNpcAnkleX, dgP);
      _npcLegR.ankle.rotation.x = THREE.MathUtils.lerp(_npcLegR.ankle.rotation.x, dgNpcAnkleX, dgP);

      // Chloe and Luna put their hands on the floor. Mia keeps her normal
      // standing arms, so she just stands and bends a little.
      if (!dgIsMia) {
      _npcArmL.shoulder.rotation.x = THREE.MathUtils.lerp(_npcArmL.shoulder.rotation.x, -1.35, dgP);
      _npcArmR.shoulder.rotation.x = THREE.MathUtils.lerp(_npcArmR.shoulder.rotation.x, -1.35, dgP);
      _npcArmL.shoulder.rotation.y = 0;
      _npcArmR.shoulder.rotation.y = 0;
      _npcArmL.shoulder.rotation.z = THREE.MathUtils.lerp(_npcArmL.shoulder.rotation.z, -0.10, dgP);
      _npcArmR.shoulder.rotation.z = THREE.MathUtils.lerp(_npcArmR.shoulder.rotation.z,  0.10, dgP);
      _npcArmL.elbow.rotation.x = THREE.MathUtils.lerp(_npcArmL.elbow.rotation.x, -1.12, dgP);
      _npcArmR.elbow.rotation.x = THREE.MathUtils.lerp(_npcArmR.elbow.rotation.x, -1.12, dgP);
      _npcArmL.elbow.rotation.y = 0;
      _npcArmR.elbow.rotation.y = 0;
      _npcArmL.elbow.rotation.z = THREE.MathUtils.lerp(_npcArmL.elbow.rotation.z, 0, dgP);
      _npcArmR.elbow.rotation.z = THREE.MathUtils.lerp(_npcArmR.elbow.rotation.z, 0, dgP);
      _npcArmL.wrist.rotation.x = THREE.MathUtils.lerp(_npcArmL.wrist.rotation.x, 0, dgP);
      _npcArmR.wrist.rotation.x = THREE.MathUtils.lerp(_npcArmR.wrist.rotation.x, 0, dgP);
      _npcArmL.wrist.rotation.z = THREE.MathUtils.lerp(_npcArmL.wrist.rotation.z, 0, dgP);
      _npcArmR.wrist.rotation.z = THREE.MathUtils.lerp(_npcArmR.wrist.rotation.z, 0, dgP);
      }

      // ---------- Contact: his hips push her hips, and her body reacts by physics ----------
      player.updateMatrixWorld(true);
      _npc.updateMatrixWorld(true);
      hips.getWorldPosition(_dgHipP);
      _npcHips.getWorldPosition(_dgHipN);
      player.getWorldQuaternion(_hhCharQ);
      _dgFwd.set(0, 0, 1).applyQuaternion(_hhCharQ);
      const dgHipGap = (_dgHipN.x - _dgHipP.x) * _dgFwd.x + (_dgHipN.z - _dgHipP.z) * _dgFwd.z;
      const DG_HIP_SUM = 0.20;
      const dgPen = Math.max(0, DG_HIP_SUM - dgHipGap);
      const dgTouch = dgPen > 0;
      // Closing speed only counts while the two hips touch.
      const dgApproach = dgTouch ? Math.max(0, dgLeanVel - dgNpcVel) : 0;

      if (dgP > 0.5) {
        // ---- Elastic hip collision (same mechanic as the Sync Dance head bob) ----
        // She moves only while his hips touch hers. The penetration sets a target;
        // a soft spring with little damping gives the bounce back.
        const DG_NPC_K = 90;
        const DG_NPC_C = 9;
        const dgNpcTarget = dgTouch
          ? Math.min(0.10, dgPen * 3.2 + dgApproach * 0.35)
          : 0;
        const dgSteps = Math.min(8, Math.max(1, Math.ceil(dt / 0.01)));
        const dgStepDt = dt / dgSteps;
        for (let di = 0; di < dgSteps; di++) {
          dgNpcVel += (-DG_NPC_K * (dgNpcShift - dgNpcTarget) - DG_NPC_C * dgNpcVel) * dgStepDt;
          dgNpcShift += dgNpcVel * dgStepDt;
        }
        dgNpcShift = THREE.MathUtils.clamp(dgNpcShift, -0.02, 0.10);

        // The touch pushes his hips back too.
        if (dgTouch) dgLeanVel -= dgPen * 220 * dt;

        // Physical reaction only on contact: pelvis tips, chest dips, head lags.
        const dgReact = dgTouch ? Math.min(0.20, dgPen * 2.4 + dgApproach * 0.22) * dgP : 0;
        spring(dgNpcPitch, dgReact * 1.1, 120, 12, dt);
        spring(dgNpcTorso, dgReact * 0.7, 90, 9, dt);
        spring(dgNpcHead, -dgReact * 0.6, 80, 8, dt);

        // Soft body jiggle on her from the push.
        const dgNpcShiftDelta = dgNpcShift - dgPrevNpcShift;
        dgPrevNpcShift = dgNpcShift;
        dgNpcJelly.v += ((dgNpcShiftDelta * 2.2) + (dgNpcPitch.x - dgPrevPitch) * 0.6) * 60;
        dgPrevPitch = dgNpcPitch.x;
        spring(dgNpcJelly, 0, 70, 4.5, dt);
        dgNpcJelly.x = THREE.MathUtils.clamp(dgNpcJelly.x, -0.40, 0.40);
        const dgNj = dgNpcJelly.x * dgP;
        _npcSpine.rotation.z += dgNj * 0.04;
        _npcHeadGroup.rotation.y += dgNj * 0.06;

        // Extra chest jiggle from the push.
        if (dgTouch && typeof boobStates !== 'undefined') {
          const dgFwdAcc = dgApproach * 10 + dgPen * 12;
          for (const b of boobStates) {
            b.vel.z -= dgFwdAcc * dt * 0.45 * dgP;
            b.vel.y += dgApproach * 3.0 * dt * dgP;
          }
          // The same push makes her butt cheeks jiggle.
          if (typeof buttStates !== 'undefined') {
            for (const b of buttStates) {
              b.vel.z -= dgFwdAcc * dt * 0.55 * dgP;
              b.vel.y += dgApproach * 2.4 * dt * dgP;
            }
          }
        }
      }

      // Her hands stay planted on the floor (IK to fixed spots)
      _npc.updateMatrixWorld(true);
      _npc.getWorldQuaternion(_hhCharQ);
      _dgPoleL.set(-1.0, 0.25, -0.55).applyQuaternion(_hhCharQ).normalize();
      _dgPoleR.set( 1.0, 0.25, -0.55).applyQuaternion(_hhCharQ).normalize();
      _npc.localToWorld(_dgPalmL.set(-0.100, 0.060, 0.478));
      _npc.localToWorld(_dgPalmR.set( 0.100, 0.060, 0.478));
      if (!dgIsMia) {
        solveArmIK(_npcArmL.shoulder, _npcArmL.elbow, _dgPalmL, dgP, _dgPoleL, NPC_HAND_L1, NPC_HAND_L2);
        solveArmIK(_npcArmR.shoulder, _npcArmR.elbow, _dgPalmR, dgP, _dgPoleR, NPC_HAND_L1, NPC_HAND_L2);
      }

      // ---------- His hands grip her hips (IK) ----------
      _npc.updateMatrixWorld(true);
      _npcHips.localToWorld(_dgTmp.set(-0.165, 0.020, 0.010));
      stepGripHand(dgHandA, _dgTmp, dt, 700, 32, 0.03);
      _npcHips.localToWorld(_dgTmp.set( 0.165, 0.020, 0.010));
      stepGripHand(dgHandB, _dgTmp, dt, 700, 32, 0.03);

      player.getWorldQuaternion(_hhCharQ);
      _hhPoleP.set(-0.80, -0.35, -0.35).applyQuaternion(_hhCharQ).normalize();
      _hhPoleN.set( 0.80, -0.35, -0.35).applyQuaternion(_hhCharQ).normalize();
      solveArmIK(armL.shoulder, armL.elbow, dgHandA.pos, dgP, _hhPoleP, PLAYER_HAND_L1, PLAYER_HAND_L2);
      solveArmIK(armR.shoulder, armR.elbow, dgHandB.pos, dgP, _hhPoleN, PLAYER_HAND_L1, PLAYER_HAND_L2);

      armL.wrist.rotation.x = THREE.MathUtils.lerp(armL.wrist.rotation.x, 0.15, dgP);
      armR.wrist.rotation.x = THREE.MathUtils.lerp(armR.wrist.rotation.x, 0.15, dgP);
      armL.wrist.rotation.z = THREE.MathUtils.lerp(armL.wrist.rotation.z,  0.18, dgP);
      armR.wrist.rotation.z = THREE.MathUtils.lerp(armR.wrist.rotation.z, -0.18, dgP);

      blushMat.opacity = Math.max(blushMat.opacity, THREE.MathUtils.lerp(0.26, 0.42, dgP));
      const dgBumpBlush = Math.min(0.78, 0.48 + dgNpcPitch.x * 1.2 + dgApproach * 0.10);
      _npcBlushMat.opacity = Math.max(_npcBlushMat.opacity, THREE.MathUtils.lerp(0.30, dgBumpBlush, dgP));
    } else {
      dgHandA.init = false;
      dgHandB.init = false;
      dgLeanShift = 0;
      dgLeanVel = 0;
      dgAutoPhase = 0;
      dgNpcShift = 0;
      dgNpcVel = 0;
      dgPrevNpcShift = 0;
      dgPrevPitch = 0;
      dgNpcPitch.x = 0;
      dgNpcPitch.v = 0;
      dgNpcTorso.x = 0;
      dgNpcTorso.v = 0;
      dgNpcHead.x = 0;
      dgNpcHead.v = 0;
      dgNpcJelly.x = 0;
      dgNpcJelly.v = 0;
    }
  }

  window.MiniGame = {
    get active() { return active; },
    get value() { return sliderValue; },
    get autoBeat() { return autoBeatActive; },
    get autoBeatFast() { return autoBeatFast; },
    get autoBeatDeep() { return autoBeatDeep; },
    open,
    close,
    applyPose
  };
})();
