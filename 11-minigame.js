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

  // Auto beat toggle (Sync Dance only)
  let autoBeatActive = false;
  // Auto beat mode: false = normal, true = fast and hard
  let autoBeatFast = false;
  // Deep mode: head stays on his hips and moves fast but not far
  let autoBeatDeep = false;

  // ---- Back-sync pose state ----
  let bhLeanShift = 0;
  let bhLeanVel = 0;
  const npcRebound = { x: 0, v: 0 };

  function refreshAutoBeatBtn() {
    if (autoBeatBtn) {
      autoBeatBtn.textContent = autoBeatActive ? 'Stop Auto Beat' : 'Auto Beat';
      autoBeatBtn.classList.toggle('active', autoBeatActive);
    }
    if (beatModeBtn) {
      beatModeBtn.textContent = autoBeatFast ? 'Mode: Fast' : 'Mode: Normal';
      beatModeBtn.classList.toggle('fast', autoBeatFast);
    }
    if (deepModeBtn) {
      deepModeBtn.textContent = autoBeatDeep ? 'Deep: On' : 'Deep';
      deepModeBtn.classList.toggle('deep', autoBeatDeep);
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
      close();
    });
  }

  if (autoBeatBtn) {
    autoBeatBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    autoBeatBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (mode !== 'syncdance') return;
      autoBeatActive = !autoBeatActive;
      refreshAutoBeatBtn();
    });
  }

  if (beatModeBtn) {
    beatModeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    beatModeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (mode !== 'syncdance') return;
      autoBeatFast = !autoBeatFast;
      refreshAutoBeatBtn();
    });
  }

  if (deepModeBtn) {
    deepModeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    deepModeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (mode !== 'syncdance') return;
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

  function tick(t) {
    if (!t) t = performance.now();
    if (!lastT) lastT = t;
    const dt = Math.min((t - lastT) / 1000, 0.033);
    lastT = t;

    if (active) {
      if (mode === 'backhug' && typeof backHugActive !== 'undefined' && !backHugActive) close();
      else if (mode === 'syncdance' && typeof syncDanceActive !== 'undefined' && !syncDanceActive) close();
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
  function applyPose(dt) {
    const bhP = (typeof backHugBlend !== 'undefined') ? backHugBlend : 0;

    if (bhP > 0.001) {
      const bhSway = Math.sin(backHugTime * 2.4) * 0.015 * bhP;
      const mgVal = active ? sliderValue : 0;
      const targetShift = mgVal * 0.24 * bhP;
      const prevShift = bhLeanShift;
      bhLeanShift += (targetShift - bhLeanShift) * (1 - Math.exp(-dt * 22));
      bhLeanVel = (bhLeanShift - prevShift) / Math.max(dt, 0.0001);

      const PLAYER_LEG_LEN = 0.84;
      const legAngle = Math.asin(THREE.MathUtils.clamp(bhLeanShift / PLAYER_LEG_LEN, -0.45, 0.45));
      const liftComp = PLAYER_LEG_LEN * (1 - Math.cos(legAngle));

      hips.position.z = bhLeanShift;
      const UPPER_FOLLOW = 0.20;
      spine.position.z = -bhLeanShift * (1 - UPPER_FOLLOW);

      hips.position.y = THREE.MathUtils.lerp(hips.position.y, HIP_Y - 0.01 - liftComp, bhP);
      hips.rotation.y = THREE.MathUtils.lerp(hips.rotation.y, 0, bhP);
      hips.rotation.z = THREE.MathUtils.lerp(hips.rotation.z, bhSway * 0.3, bhP);

      spine.rotation.x = THREE.MathUtils.lerp(spine.rotation.x, 0.10, bhP);
      spine.rotation.y = THREE.MathUtils.lerp(spine.rotation.y, 0, bhP);
      spine.rotation.z = THREE.MathUtils.lerp(spine.rotation.z, bhSway, bhP);
      spine.scale.set(1, 1, 1);

      headGroup.position.x = 0;
      headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, 0.16, bhP);
      headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, 0, bhP);
      headGroup.rotation.z = THREE.MathUtils.lerp(headGroup.rotation.z, -bhSway * 0.5, bhP);

      legL.hip.rotation.x = THREE.MathUtils.lerp(legL.hip.rotation.x, -0.02 + legAngle, bhP);
      legR.hip.rotation.x = THREE.MathUtils.lerp(legR.hip.rotation.x, -0.02 + legAngle, bhP);
      legL.knee.rotation.x = THREE.MathUtils.lerp(legL.knee.rotation.x, 0.04, bhP);
      legR.knee.rotation.x = THREE.MathUtils.lerp(legR.knee.rotation.x, 0.04, bhP);
      legL.ankle.rotation.x = THREE.MathUtils.lerp(legL.ankle.rotation.x, -0.02 - legAngle, bhP);
      legR.ankle.rotation.x = THREE.MathUtils.lerp(legR.ankle.rotation.x, -0.02 - legAngle, bhP);

      player.updateMatrixWorld(true);
      npc.updateMatrixWorld(true);

      const hipGrabX = 0.185;
      const hipGrabY = 0.030;
      const hipGrabZ = 0.015;
      npcHips.localToWorld(_hhTargetP.set(-hipGrabX, hipGrabY, hipGrabZ));
      npcHips.localToWorld(_hhTargetN.set( hipGrabX, hipGrabY, hipGrabZ));
      player.getWorldQuaternion(_hhCharQ);
      _hhPoleP.set(-0.85, -0.15, -0.45).applyQuaternion(_hhCharQ).normalize();
      _hhPoleN.set( 0.85, -0.15, -0.45).applyQuaternion(_hhCharQ).normalize();
      solveArmIK(armL.shoulder, armL.elbow, _hhTargetP, bhP, _hhPoleP, PLAYER_HAND_L1, PLAYER_HAND_L2);
      solveArmIK(armR.shoulder, armR.elbow, _hhTargetN, bhP, _hhPoleN, PLAYER_HAND_L1, PLAYER_HAND_L2);

      armL.wrist.rotation.x = THREE.MathUtils.lerp(armL.wrist.rotation.x, 0.12, bhP);
      armR.wrist.rotation.x = THREE.MathUtils.lerp(armR.wrist.rotation.x, 0.12, bhP);
      armL.wrist.rotation.z = THREE.MathUtils.lerp(armL.wrist.rotation.z,  0.20, bhP);
      armR.wrist.rotation.z = THREE.MathUtils.lerp(armR.wrist.rotation.z, -0.20, bhP);

      blushMat.opacity = Math.max(blushMat.opacity, THREE.MathUtils.lerp(0.26, 0.45, bhP));

      const bhSwayN = Math.sin(backHugTime * 2.4 + 0.6) * 0.02 * bhP;
      const bendBreath = Math.sin(backHugTime * 3.1) * 0.025 * bhP;

      const bumpTarget = Math.max(0, bhLeanShift - 0.012) * 0.42 * bhP;
      spring(npcRebound, bumpTarget, 140, 14, dt);
      const nb = npcRebound.x;

      const NPC_LEG_LEN = 0.82;
      const nbLegAngle = Math.asin(THREE.MathUtils.clamp(nb / NPC_LEG_LEN, -0.45, 0.45));
      const nbLift = NPC_LEG_LEN * (1 - Math.cos(nbLegAngle));

      const pushIn = smoothstep(0.012, 0.06, bhLeanShift);
      const tremble = Math.sin(backHugTime * 13.0) * 0.006 * pushIn * bhP;

      npcHips.position.y = THREE.MathUtils.lerp(npcHips.position.y, NPC_HIP_Y - 0.008 - nbLift, bhP);
      npcHips.position.z = nb;
      npcHips.rotation.x = THREE.MathUtils.lerp(npcHips.rotation.x, 0, bhP);
      npcHips.rotation.y = THREE.MathUtils.lerp(npcHips.rotation.y, 0, bhP);
      npcHips.rotation.z = THREE.MathUtils.lerp(npcHips.rotation.z, bhSwayN * 0.25, bhP);

      npcSpine.rotation.x = THREE.MathUtils.lerp(npcSpine.rotation.x, 0.34 + bendBreath + nb * 2.2, bhP);
      npcSpine.rotation.y = THREE.MathUtils.lerp(npcSpine.rotation.y, 0, bhP);
      npcSpine.rotation.z = THREE.MathUtils.lerp(npcSpine.rotation.z, bhSwayN + tremble, bhP);

      npcHeadGroup.position.x = 0;
      npcHeadGroup.rotation.x = THREE.MathUtils.lerp(npcHeadGroup.rotation.x, -0.12 - nb * 1.4, bhP);
      npcHeadGroup.rotation.y = THREE.MathUtils.lerp(npcHeadGroup.rotation.y, -0.55, bhP);
      npcHeadGroup.rotation.z = THREE.MathUtils.lerp(npcHeadGroup.rotation.z, -0.08, bhP);

      npcLegL.hip.rotation.x = THREE.MathUtils.lerp(npcLegL.hip.rotation.x, nbLegAngle, bhP);
      npcLegR.hip.rotation.x = THREE.MathUtils.lerp(npcLegR.hip.rotation.x, nbLegAngle, bhP);
      npcLegL.hip.rotation.z = THREE.MathUtils.lerp(npcLegL.hip.rotation.z, -0.02, bhP);
      npcLegR.hip.rotation.z = THREE.MathUtils.lerp(npcLegR.hip.rotation.z,  0.02, bhP);
      npcLegL.knee.rotation.x = THREE.MathUtils.lerp(npcLegL.knee.rotation.x, 0.02, bhP);
      npcLegR.knee.rotation.x = THREE.MathUtils.lerp(npcLegR.knee.rotation.x, 0.02, bhP);
      npcLegL.ankle.rotation.x = THREE.MathUtils.lerp(npcLegL.ankle.rotation.x, -nbLegAngle, bhP);
      npcLegR.ankle.rotation.x = THREE.MathUtils.lerp(npcLegR.ankle.rotation.x, -nbLegAngle, bhP);

      npcArmL.shoulder.rotation.x = THREE.MathUtils.lerp(npcArmL.shoulder.rotation.x, -0.18 - nb * 1.2, bhP);
      npcArmR.shoulder.rotation.x = THREE.MathUtils.lerp(npcArmR.shoulder.rotation.x, -0.18 - nb * 1.2, bhP);
      npcArmL.shoulder.rotation.z = THREE.MathUtils.lerp(npcArmL.shoulder.rotation.z, -0.08, bhP);
      npcArmR.shoulder.rotation.z = THREE.MathUtils.lerp(npcArmR.shoulder.rotation.z,  0.08, bhP);
      npcArmL.elbow.rotation.x = THREE.MathUtils.lerp(npcArmL.elbow.rotation.x, -0.25, bhP);
      npcArmR.elbow.rotation.x = THREE.MathUtils.lerp(npcArmR.elbow.rotation.x, -0.25, bhP);
      npcArmL.elbow.rotation.z = 0;
      npcArmR.elbow.rotation.z = 0;

      if (pushIn > 0 && typeof boobStates !== 'undefined') {
        const fwdAcc = Math.max(0, bhLeanVel) * 18 + pushIn * 6;
        for (const b of boobStates) {
          b.vel.z -= fwdAcc * dt * 0.45 * pushIn * bhP;
          b.vel.y += Math.abs(bhLeanVel) * 4.0 * dt * pushIn * bhP;
        }
      }

      const bumpBlush = Math.min(0.78, 0.30 + nb * 5.0 + Math.max(0, bhLeanVel) * 0.06);
      npcBlushMat.opacity = Math.max(npcBlushMat.opacity, THREE.MathUtils.lerp(0.30, bumpBlush, bhP));
    } else {
      npcHips.position.z = 0;
      npcRebound.x = 0;
      npcRebound.v = 0;
      bhLeanVel = 0;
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