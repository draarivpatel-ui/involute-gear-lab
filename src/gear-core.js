/* InvoluteGearLab geometry and epicyclic kinematics core.
 * Zero dependency UMD module: usable from Node and directly in a browser.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.InvoluteGearCore = factory();
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const DEG = Math.PI / 180;

  const DEFAULT_PARAMS = Object.freeze({
    sunTeeth: 12,
    planetTeeth: 12,
    ringTeeth: 36,
    planets: 3,
    module: 4,
    pressureAngleDeg: 20,
    // Zero shift keeps the printed sun/planet/ring center distances mutually
    // consistent. Classical cutter undercut is reported below as information,
    // but it is not an FDM manufacturing constraint for these printed solids.
    profileShift: 0,
    backlash: 0.4,
    thickness: 8,
    carrierThickness: 6,
    pinRadius: 5,
    sunBoreRadius: 5.4,
    planetBoreRadius: 5.4,
    pinHeight: 18,
    carrierRadius: 58,
    ringOuterRadius: 86,
    bedLimitXY: 180,
    minWall: 2.4,
    minClearance: 0.35,
    flankSamples: 10,
    tipSamples: 4,
    rootSamples: 4
  });

  function params(overrides) {
    return Object.assign({}, DEFAULT_PARAMS, overrides || {});
  }

  function clamp(x, lo, hi) {
    return Math.min(hi, Math.max(lo, x));
  }

  function involuteFunction(angleRad) {
    return Math.tan(angleRad) - angleRad;
  }

  function pitchRadius(teeth, moduleSize) {
    return moduleSize * teeth / 2;
  }

  function baseRadius(pitchRadiusValue, pressureAngleDeg) {
    return pitchRadiusValue * Math.cos(pressureAngleDeg * DEG);
  }

  function polar(radius, angle) {
    return [radius * Math.cos(angle), radius * Math.sin(angle)];
  }

  function validateAssembly(p) {
    const errors = [];
    for (const key of ['sunTeeth', 'planetTeeth', 'ringTeeth', 'planets']) {
      if (!Number.isInteger(p[key]) || p[key] <= 0) errors.push(key + ' must be a positive integer');
    }
    if (p.ringTeeth !== p.sunTeeth + 2 * p.planetTeeth) {
      errors.push('Z_ring must equal Z_sun + 2*Z_planet');
    }
    if ((p.sunTeeth + p.ringTeeth) % p.planets !== 0) {
      errors.push('(Z_sun + Z_ring) must be divisible by N_planets');
    }
    if (!(p.module > 0)) errors.push('module must be positive');
    return { valid: errors.length === 0, errors };
  }

  function involutePoint(baseRadiusValue, rollAngle) {
    return [
      baseRadiusValue * (Math.cos(rollAngle) + rollAngle * Math.sin(rollAngle)),
      baseRadiusValue * (Math.sin(rollAngle) - rollAngle * Math.cos(rollAngle))
    ];
  }

  function involutePolarRadius(baseRadiusValue, rollAngle) {
    return baseRadiusValue * Math.sqrt(1 + rollAngle * rollAngle);
  }

  function toothHalfAngleAtRadius(radiusValue, teeth, moduleSize, pressureAngleDeg, backlash, profileShift) {
    const rp = pitchRadius(teeth, moduleSize);
    const rb = baseRadius(rp, pressureAngleDeg);
    const root = rp - moduleSize * (1.25 - (profileShift || 0));
    const start = Math.max(rb, root);
    const r = Math.max(radiusValue, start);
    const alpha = pressureAngleDeg * DEG;
    const alphaR = r > rb ? Math.acos(clamp(rb / r, -1, 1)) : 0;
    return Math.PI / (2 * teeth) + 2 * (profileShift || 0) * Math.tan(alpha) / teeth + involuteFunction(alpha) - involuteFunction(alphaR) - backlash / (2 * rp);
  }

  function gearRadii(teeth, moduleSize, pressureAngleDeg, profileShift) {
    const pitch = pitchRadius(teeth, moduleSize);
    return {
      pitch,
      base: baseRadius(pitch, pressureAngleDeg),
      root: pitch - moduleSize * (1.25 - (profileShift || 0)),
      tip: pitch + moduleSize
    };
  }

  function externalGearOutline(options) {
    const p = params(options);
    const teeth = p.teeth || p.sunTeeth;
    const z = teeth;
    const radii = gearRadii(z, p.module, p.pressureAngleDeg, p.profileShift);
    const start = Math.max(radii.base, radii.root);
    const pitchAngle = 2 * Math.PI / z;
    const flankN = p.flankSamples;
    const tipN = p.tipSamples;
    const rootN = p.rootSamples;
    const out = [];

    function halfAngle(r) {
      return toothHalfAngleAtRadius(r, z, p.module, p.pressureAngleDeg, p.backlash, p.profileShift);
    }

    const baseHalf = halfAngle(start);
    const rootHalf = Math.min(pitchAngle / 2 - 0.001, baseHalf + 0.004);
    const tipHalf = halfAngle(radii.tip);
    if (!(tipHalf > 0.002)) throw new Error('tip width is zero or negative; reduce addendum or backlash');
    if (!(rootHalf < pitchAngle / 2)) throw new Error('tooth roots overlap; invalid tooth count or backlash');

    for (let tooth = 0; tooth < z; tooth++) {
      const c = tooth * pitchAngle;
      out.push(polar(radii.root, c - rootHalf));
      for (let j = 0; j <= flankN; j++) {
        const r = start + (radii.tip - start) * j / flankN;
        out.push(polar(r, c - halfAngle(r)));
      }
      for (let j = 1; j <= tipN; j++) {
        const a = c - tipHalf + 2 * tipHalf * j / tipN;
        out.push(polar(radii.tip, a));
      }
      for (let j = flankN - 1; j >= 0; j--) {
        const r = start + (radii.tip - start) * j / flankN;
        out.push(polar(r, c + halfAngle(r)));
      }
      out.push(polar(radii.root, c + rootHalf));
      for (let j = 1; j < rootN; j++) {
        const a = c + rootHalf + (pitchAngle - 2 * rootHalf) * j / rootN;
        out.push(polar(radii.root, a));
      }
    }
    return out;
  }

  function internalRingGeometry(p) {
    const rp = pitchRadius(p.ringTeeth, p.module);
    return {
      pitch: rp,
      base: baseRadius(rp, p.pressureAngleDeg),
      tip: rp - p.module,
      root: rp + 1.25 * p.module,
      outer: p.ringOuterRadius
    };
  }

  function internalToothHalfAngleAtRadius(radiusValue, teeth, moduleSize, pressureAngleDeg, backlash) {
    const rp = pitchRadius(teeth, moduleSize);
    const rb = baseRadius(rp, pressureAngleDeg);
    const alpha = pressureAngleDeg * DEG;
    const alphaR = Math.acos(clamp(rb / radiusValue, -1, 1));
    // For an internal ring tooth the involute terms reverse sign: the tooth
    // widens as radius increases outward.  Backlash thins the tooth at pitch.
    return Math.PI / (2 * teeth) - involuteFunction(alpha) + involuteFunction(alphaR) - backlash / (2 * rp);
  }

  function solveInternalFlankRadius(halfAngle, teeth, moduleSize, pressureAngleDeg, backlash, lo, hi) {
    let a = lo;
    let b = hi;
    for (let i = 0; i < 48; i++) {
      const mid = (a + b) / 2;
      if (internalToothHalfAngleAtRadius(mid, teeth, moduleSize, pressureAngleDeg, backlash) < halfAngle) a = mid;
      else b = mid;
    }
    return (a + b) / 2;
  }

  // Exact single-valued polar envelope of the internal ring teeth.  Angular
  // segments inside the tip land and outside the flank are circular arcs; the
  // flank itself is the inverse of the internal-involute half-angle relation.
  function internalRingRadiusAtAngle(p, angle) {
    const g = internalRingGeometry(p);
    const pitchAngle = 2 * Math.PI / p.ringTeeth;
    const nearest = Math.round(angle / pitchAngle) * pitchAngle;
    const u = Math.abs(angle - nearest);
    const tipHalf = internalToothHalfAngleAtRadius(g.tip, p.ringTeeth, p.module, p.pressureAngleDeg, p.backlash);
    const rootHalf = internalToothHalfAngleAtRadius(g.root, p.ringTeeth, p.module, p.pressureAngleDeg, p.backlash);
    if (u <= tipHalf) return g.tip;
    if (u >= rootHalf) return g.root;
    return solveInternalFlankRadius(u, p.ringTeeth, p.module, p.pressureAngleDeg, p.backlash, g.tip, g.root);
  }

  function planetCenterRadius(p) {
    return pitchRadius(p.sunTeeth, p.module) + pitchRadius(p.planetTeeth, p.module);
  }

  function willisResidual(speeds, p) {
    const lhs = speeds.sun * p.sunTeeth + speeds.ring * p.ringTeeth;
    const rhs = speeds.carrier * (p.sunTeeth + p.ringTeeth);
    return { lhs, rhs, residual: lhs - rhs };
  }

  function solvePlanetary(mode, inputSpeed, overrides) {
    const p = params(overrides);
    let sun;
    let ring;
    let carrier;
    let inputMember;
    let outputMember;
    if (mode === 'ring-fixed') {
      sun = inputSpeed;
      ring = 0;
      carrier = sun * p.sunTeeth / (p.sunTeeth + p.ringTeeth);
      inputMember = 'sun';
      outputMember = 'carrier';
    } else if (mode === 'carrier-fixed') {
      carrier = 0;
      sun = inputSpeed;
      ring = -sun * p.sunTeeth / p.ringTeeth;
      inputMember = 'sun';
      outputMember = 'ring';
    } else if (mode === 'sun-fixed') {
      sun = 0;
      ring = inputSpeed;
      carrier = ring * p.ringTeeth / (p.sunTeeth + p.ringTeeth);
      inputMember = 'ring';
      outputMember = 'carrier';
    } else {
      throw new Error('unknown mode: ' + mode);
    }
    const planet = carrier - (p.sunTeeth / p.planetTeeth) * (sun - carrier);
    const input = { sun, ring, carrier }[inputMember];
    const output = { sun, ring, carrier }[outputMember];
    return {
      mode,
      speeds: { sun, ring, carrier, planet },
      inputMember,
      outputMember,
      speedRatio: output / input,
      idealTorqueRatio: input / output,
      willis: willisResidual({ sun, ring, carrier }, p)
    };
  }

  function contactRatioExternal(teethA, teethB, moduleSize, pressureAngleDeg) {
    const alpha = pressureAngleDeg * DEG;
    const rpA = pitchRadius(teethA, moduleSize);
    const rpB = pitchRadius(teethB, moduleSize);
    const rbA = baseRadius(rpA, pressureAngleDeg);
    const rbB = baseRadius(rpB, pressureAngleDeg);
    const raA = rpA + moduleSize;
    const raB = rpB + moduleSize;
    const center = rpA + rpB;
    const path = Math.sqrt(raA * raA - rbA * rbA) + Math.sqrt(raB * raB - rbB * rbB) - center * Math.sin(alpha);
    const basePitch = Math.PI * moduleSize * Math.cos(alpha);
    return path / basePitch;
  }

  function contactRatioInternal(pinionTeeth, ringTeeth, moduleSize, pressureAngleDeg) {
    const alpha = pressureAngleDeg * DEG;
    const rpPinion = pitchRadius(pinionTeeth, moduleSize);
    const rpRing = pitchRadius(ringTeeth, moduleSize);
    const rbPinion = baseRadius(rpPinion, pressureAngleDeg);
    const rbRing = baseRadius(rpRing, pressureAngleDeg);
    const raPinion = rpPinion + moduleSize;
    const raRing = rpRing - moduleSize;
    const center = rpRing - rpPinion;
    // Internal tangency reverses the ring contribution on the line of action.
    const path = Math.sqrt(raPinion * raPinion - rbPinion * rbPinion) -
      Math.sqrt(raRing * raRing - rbRing * rbRing) + center * Math.sin(alpha);
    const basePitch = Math.PI * moduleSize * Math.cos(alpha);
    return path / basePitch;
  }

  function undercutCheck(teeth, pressureAngleDeg, profileShift) {
    const alpha = pressureAngleDeg * DEG;
    const theoreticalMinimum = 2 * (1 - (profileShift || 0)) / (Math.sin(alpha) * Math.sin(alpha));
    return {
      teeth,
      profileShift: profileShift || 0,
      theoreticalMinimum,
      minimumWholeTeeth: Math.ceil(theoreticalMinimum),
      passes: teeth >= theoreticalMinimum
    };
  }

  function designChecks(overrides) {
    const p = params(overrides);
    const assembly = validateAssembly(p);
    const ring = internalRingGeometry(p);
    const sun = gearRadii(p.sunTeeth, p.module, p.pressureAngleDeg, p.profileShift);
    const planet = gearRadii(p.planetTeeth, p.module, p.pressureAngleDeg, p.profileShift);
    const ringRadialWall = ring.outer - ring.root;
    const carrierRimWall = p.carrierRadius - planetCenterRadius(p) - p.pinRadius;
    const checks = {
      assembly,
      baseCircle: {
        sunExpected: sun.pitch * Math.cos(p.pressureAngleDeg * DEG),
        sunActual: sun.base,
        error: sun.base - sun.pitch * Math.cos(p.pressureAngleDeg * DEG)
      },
      contactRatio: contactRatioExternal(p.sunTeeth, p.planetTeeth, p.module, p.pressureAngleDeg),
      contactRatioInternal: contactRatioInternal(p.planetTeeth, p.ringTeeth, p.module, p.pressureAngleDeg),
      undercutSun: undercutCheck(p.sunTeeth, p.pressureAngleDeg, p.profileShift),
      undercutPlanet: undercutCheck(p.planetTeeth, p.pressureAngleDeg, p.profileShift),
      clearance: {
        backlash: p.backlash,
        pinFitRadial: p.planetBoreRadius - p.pinRadius,
        minimum: p.minClearance,
        passes: p.backlash >= p.minClearance && p.planetBoreRadius - p.pinRadius >= p.minClearance
      },
      walls: {
        ringRadialWall,
        carrierRimWall,
        sunRootLigament: sun.root - p.sunBoreRadius,
        planetRootLigament: planet.root - p.planetBoreRadius,
        minimum: p.minWall,
        passes: ringRadialWall >= p.minWall && carrierRimWall >= p.minWall && p.carrierThickness >= p.minWall && sun.root - p.sunBoreRadius >= p.minWall && planet.root - p.planetBoreRadius >= p.minWall
      },
      bed: {
        ringWidth: 2 * ring.outer,
        ringDepth: 2 * ring.outer,
        sunWidth: 2 * sun.tip,
        planetWidth: 2 * planet.tip,
        carrierWidth: 2 * p.carrierRadius,
        limit: p.bedLimitXY,
        passes: 2 * ring.outer <= p.bedLimitXY && 2 * sun.tip <= p.bedLimitXY && 2 * planet.tip <= p.bedLimitXY && 2 * p.carrierRadius <= p.bedLimitXY
      }
    };
    checks.valid = assembly.valid && checks.contactRatio > 1.2 && checks.clearance.passes && checks.walls.passes && checks.bed.passes;
    return checks;
  }

  return {
    DEG,
    DEFAULT_PARAMS,
    params,
    involuteFunction,
    involutePoint,
    involutePolarRadius,
    pitchRadius,
    baseRadius,
    gearRadii,
    toothHalfAngleAtRadius,
    externalGearOutline,
    internalRingGeometry,
    internalToothHalfAngleAtRadius,
    internalRingRadiusAtAngle,
    planetCenterRadius,
    validateAssembly,
    willisResidual,
    solvePlanetary,
    contactRatioExternal,
    contactRatioInternal,
    undercutCheck,
    designChecks,
    polar
  };
});
