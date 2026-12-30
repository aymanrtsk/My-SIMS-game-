// ============ NPC BUMP BALANCE (HALF RAGDOLL) ============
// When the player walks into an NPC, she reacts with light physics:
// her body rocks away, her hips drop, her arms lift to balance, and her feet
// really step (back, forward or to the side) to catch her balance.
// A foot only steps when her sway pushes her weight past the other foot, so
// the step is driven by the bump and her body motion, not a fixed animation.
// Then her feet shuffle back under her and she returns to the standing pose.
(function () {
  const BASE_X = [0.058, 0.052, 0.058]; // half distance between the feet

  function makeFoot(nx) {
    return {
      nx: nx, ox: 0, oz: 0, lift: 0,
      swinging: false,
      sox: 0, soz: 0, stx: 0, stz: 0, t: 0, dur: 0.2, h: 0.06
    };
  }

  function makeState(index) {
    const bx = BASE_X[index] || 0.058;
    return {
      leanX: 0, vX: 0,    // forward / back rock, in NPC local space
      leanZ: 0, vZ: 0,    // side rock, in NPC local space
      dip: 0, vDip: 0,    // hip drop in metres (knees bend)
      arm: 0, vArm: 0,    // how far the arms lift out (0..1)
      stun: 0,            // seconds she stops walking to get her balance
      cool: 0,            // seconds before a new bump can start
      calmT: 0,           // seconds her body has been steady
      stepsLeft: 0,       // balance steps left for this bump
      feet: [makeFoot(-bx), makeFoot(bx)]
    };
  }

  const states = [makeState(0), makeState(1), makeState(2)];
  const zero = { leanX: 0, leanZ: 0, dip: 0, arm: 0, fLX: 0, fLZ: 0, fLL: 0, fRX: 0, fRZ: 0, fRL: 0 };
  function makeOut() {
    return { leanX: 0, leanZ: 0, dip: 0, arm: 0, fLX: 0, fLZ: 0, fLL: 0, fRX: 0, fRZ: 0, fRL: 0 };
  }
  const out = [makeOut(), makeOut(), makeOut()];

  function ragdollOn(index) {
    if (!(window.Ragdoll && window.Ragdoll.npcActive)) return false;
    // index 0 = Chloe (1), 1 = Luna (2), 2 = Mia (3). Each NPC is checked alone.
    return !!window.Ragdoll.npcActive(index + 1);
  }

  function spring(s, key, vkey, k, c, dt) {
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const a = -k * s[key] - c * s[vkey];
      s[vkey] += a * h;
      s[key] += s[vkey] * h;
    }
  }

  // Start a foot swing toward a local foot position (tx, tz). tx is the
  // absolute local x (feet sit near +-base), tz is the local forward offset.
  // strength 1 = balance step, lower = small shuffle step.
  function startStep(f, tx, tz, strength) {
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

  function resetFeet(st) {
    for (let k = 0; k < 2; k++) {
      const f = st.feet[k];
      f.ox = 0; f.oz = 0; f.lift = 0; f.swinging = false;
    }
  }

  // Push direction (fx, fz) is where the NPC is pushed to, on the ground plane.
  // speed is the player's closing speed in metres per second.
  function bump(index, fx, fz, speed, rotY) {
    if (index < 0 || index > 2) return;
    if (ragdollOn(index)) return;
    const st = states[index];
    if (st.cool > 0) return;
    if (!isFinite(speed) || speed < 0.65) return;
    const L = Math.hypot(fx, fz);
    if (L < 1e-4) return;
    fx /= L; fz /= L;

    // A full-speed bump knocks her out: ragdoll starts after the short stagger.
    // Only the bumped NPC goes down. Other NPCs are not touched.
    if (speed >= 3.4 && window.Health && window.Health.damageNpc && typeof NPC_MAX_HP !== 'undefined') {
      window.Health.damageNpc(NPC_MAX_HP, fx, fz, index + 1);
      st.cool = 0.60;
      st.calmT = 0;
      return;
    }

    const p = Math.max(0.35, Math.min(1.35, speed / 4.0));

    // Turn the push into the NPC's local forward and side directions.
    const cy = Math.cos(rotY || 0), sy = Math.sin(rotY || 0);
    const lx = fx * cy - fz * sy;
    const lz = fx * sy + fz * cy;

    // Rock impulses. Weak damping lets her wobble and correct her balance.
    st.vX += lz * 2.6 * p;
    st.vZ -= lx * 3.2 * p; // +rotation.z tips her toward -x, so a +x push needs a minus sign
    st.vDip += 0.90 * p;
    st.vArm += 9.0 * p;

    st.stun = 0.45 + 0.35 * p;
    st.cool = 0.60;
    st.calmT = 0;
    st.stepsLeft = 4;

    // A small shove so her feet do most of the moving, not a long slide.
    const pushObj = index === 0 ? (typeof npcPush !== 'undefined' ? npcPush : null)
      : index === 1 ? (typeof npc2Push !== 'undefined' ? npc2Push : null)
      : (typeof npc3Push !== 'undefined' ? npc3Push : null);
    if (pushObj) {
      pushObj.slideX += fx * 0.6 * p;
      pushObj.slideZ += fz * 0.6 * p;
    }
  }

  function update(dt) {
    for (let i = 0; i < 3; i++) {
      const st = states[i];
      const o = out[i];
      if (st.cool > 0) st.cool -= dt;
      if (st.stun > 0) st.stun -= dt;

      if (ragdollOn(i)) {
        st.leanX = 0; st.vX = 0; st.leanZ = 0; st.vZ = 0;
        st.dip = 0; st.vDip = 0; st.arm = 0; st.vArm = 0;
        st.stun = 0; st.cool = 0; st.calmT = 0; st.stepsLeft = 0;
        resetFeet(st);
        o.leanX = 0; o.leanZ = 0; o.dip = 0; o.arm = 0;
        o.fLX = 0; o.fLZ = 0; o.fLL = 0; o.fRX = 0; o.fRZ = 0; o.fRL = 0;
        continue;
      }

      spring(st, 'leanX', 'vX', 40, 4.0, dt);
      spring(st, 'leanZ', 'vZ', 40, 4.0, dt);
      spring(st, 'dip', 'vDip', 70, 8.0, dt);
      spring(st, 'arm', 'vArm', 55, 8.0, dt);

      const fL = st.feet[0];
      const fR = st.feet[1];

      // Capture point: where her body weight is heading, in her own space.
      // It comes from the rock angle and the rock speed.
      const cpX = -st.leanZ * 0.62 - st.vZ * 0.14;
      const cpZ =  st.leanX * 0.62 + st.vX * 0.14;

      const calm = Math.abs(st.leanX) < 0.055 && Math.abs(st.leanZ) < 0.055
        && Math.abs(st.vX) < 0.6 && Math.abs(st.vZ) < 0.6;
      st.calmT = calm ? st.calmT + dt : 0;

      const anySwing = fL.swinging || fR.swinging;

      if (!anySwing) {
        const Lx = fL.nx + fL.ox, Lz = fL.oz;
        const Rx = fR.nx + fR.ox, Rz = fR.oz;
        const maxZ = Math.max(Lz, Rz), minZ = Math.min(Lz, Rz);
        const maxX = Math.max(Lx, Rx), minX = Math.min(Lx, Rx);

        if (st.calmT < 0.08 && st.stepsLeft > 0) {
          // Her weight is past a foot: that foot steps out to catch her.
          if (cpZ > maxZ + 0.10) {
            // Falling forward: the rear foot steps forward.
            const f = (Lz <= Rz) ? fL : fR;
            const tz = Math.max(-0.40, Math.min(0.40, cpZ + 0.04));
            if (startStep(f, f.nx, tz, 1)) st.stepsLeft--;
          } else if (cpZ < minZ - 0.10) {
            // Falling back: the front foot steps back.
            const f = (Lz >= Rz) ? fL : fR;
            const tz = Math.max(-0.40, Math.min(0.40, cpZ - 0.04));
            if (startStep(f, f.nx, tz, 1)) st.stepsLeft--;
          } else if (cpX > maxX + 0.055) {
            // Falling to the +x side: the +x foot steps out to that side.
            const tz = Math.max(-0.20, Math.min(0.20, cpZ * 0.35));
            const tx = Math.max(fR.nx - 0.05, Math.min(fR.nx + 0.30, cpX + 0.05));
            if (startStep(fR, tx, tz, 1)) st.stepsLeft--;
          } else if (cpX < minX - 0.055) {
            // Falling to the -x side: the -x foot steps out to that side.
            const tz = Math.max(-0.20, Math.min(0.20, cpZ * 0.35));
            const tx = Math.max(fL.nx - 0.30, Math.min(fL.nx + 0.05, cpX - 0.05));
            if (startStep(fL, tx, tz, 1)) st.stepsLeft--;
          }
        } else if (st.calmT > 0.14) {
          // Balance is back: small shuffle steps bring the feet home.
          st.stepsLeft = 0;
          const offL = Math.hypot(fL.ox, fL.oz);
          const offR = Math.hypot(fR.ox, fR.oz);
          if (offL > 0.02 || offR > 0.02) {
            const f = (offL >= offR) ? fL : fR;
            startStep(f, f.nx, 0, 0.45);
          }
        }
      }

      // Move each swinging foot along its arc and plant it at the end.
      for (let k = 0; k < 2; k++) {
        const f = st.feet[k];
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
      // Lower her hips a little when a foot is far out, so the legs can reach.
      const extraDip = Math.min(0.10, maxOff * maxOff * 0.6);

      o.leanX = Math.max(-0.38, Math.min(0.38, st.leanX));
      o.leanZ = Math.max(-0.42, Math.min(0.42, st.leanZ));
      o.dip = Math.max(0, Math.min(0.16, st.dip + extraDip));
      o.arm = Math.max(0, Math.min(1, st.arm));
      o.fLX = fL.ox; o.fLZ = fL.oz; o.fLL = fL.lift;
      o.fRX = fR.ox; o.fRZ = fR.oz; o.fRL = fR.lift;
    }
  }

  function isStunned(index) {
    return index >= 0 && index <= 2 && states[index].stun > 0;
  }

  function offsets(index) {
    if (index < 0 || index > 2) return zero;
    return out[index];
  }

  window.BumpBalance = {
    bump: bump,
    update: update,
    isStunned: isStunned,
    offsets: offsets
  };
})();
