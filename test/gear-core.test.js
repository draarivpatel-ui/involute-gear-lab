'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const gear = require('../src/gear-core.js');

const EPS = 1e-10;
const p = gear.params();

test('planetary assembly constraints are exact for the default kit', () => {
  const result = gear.validateAssembly(p);
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
  assert.equal(p.ringTeeth, p.sunTeeth + 2 * p.planetTeeth);
  assert.equal((p.sunTeeth + p.ringTeeth) % p.planets, 0);
});

test('assembly validator rejects wrong tooth sum and wrong planet divisibility', () => {
  assert.equal(gear.validateAssembly(gear.params({ ringTeeth: 35 })).valid, false);
  assert.equal(gear.validateAssembly(gear.params({ planets: 5 })).valid, false);
});

test('Willis equation holds across all three operating modes', () => {
  for (const mode of ['ring-fixed', 'carrier-fixed', 'sun-fixed']) {
    const solution = gear.solvePlanetary(mode, 120, p);
    assert.ok(Math.abs(solution.willis.residual) < EPS, mode + ' residual ' + solution.willis.residual);
    assert.equal(solution.willis.lhs, solution.willis.rhs);
  }
});

test('exact epicyclic ratios for Zs=12 Zp=12 Zr=36', () => {
  const ringFixed = gear.solvePlanetary('ring-fixed', 120, p);
  assert.equal(ringFixed.speedRatio, 1 / 4);
  assert.equal(ringFixed.idealTorqueRatio, 4);
  assert.equal(ringFixed.speeds.carrier, 30);
  assert.equal(ringFixed.speeds.planet, -60);

  const carrierFixed = gear.solvePlanetary('carrier-fixed', 120, p);
  assert.equal(carrierFixed.speedRatio, -1 / 3);
  assert.equal(carrierFixed.speeds.ring, -40);
  assert.equal(carrierFixed.speeds.carrier, 0);

  const sunFixed = gear.solvePlanetary('sun-fixed', 120, p);
  assert.equal(sunFixed.speedRatio, 3 / 4);
  assert.equal(sunFixed.speeds.carrier, 90);
  assert.equal(sunFixed.speeds.sun, 0);
});

test('involute base circle is exactly r_b = r_p cos(20 degrees)', () => {
  const rp = gear.pitchRadius(p.sunTeeth, p.module);
  const rb = gear.baseRadius(rp, p.pressureAngleDeg);
  assert.equal(rp, 24);
  assert.ok(Math.abs(rb - rp * Math.cos(20 * gear.DEG)) < EPS);
  assert.ok(Math.abs(rb - 22.552622898861802) < EPS);
});

test('involute construction satisfies the exact polar radius relation', () => {
  const rb = 10;
  for (const t of [0, 0.2, 0.7, 1.1]) {
    const pt = gear.involutePoint(rb, t);
    const radius = Math.hypot(pt[0], pt[1]);
    assert.ok(Math.abs(radius - rb * Math.sqrt(1 + t * t)) < 1e-9);
  }
  assert.equal(gear.involuteFunction(20 * gear.DEG), Math.tan(20 * gear.DEG) - 20 * gear.DEG);
});

test('external gear outline is deterministic and uses exact involute thickness', () => {
  const a = gear.externalGearOutline({ teeth: p.sunTeeth });
  const b = gear.externalGearOutline({ teeth: p.sunTeeth });
  assert.deepEqual(a, b);
  assert.equal(a.length, p.sunTeeth * (2 * p.flankSamples + p.tipSamples + p.rootSamples + 2));
  const maxRadius = Math.max(...a.map(q => Math.hypot(q[0], q[1])));
  assert.ok(Math.abs(maxRadius - 28) < 1e-8);
  const rp = gear.pitchRadius(p.sunTeeth, p.module);
  const half = gear.toothHalfAngleAtRadius(rp, p.sunTeeth, p.module, p.pressureAngleDeg, p.backlash, p.profileShift);
  const expected = Math.PI / (2 * p.sunTeeth) + 2 * p.profileShift * Math.tan(p.pressureAngleDeg * gear.DEG) / p.sunTeeth - p.backlash / (2 * rp);
  assert.ok(Math.abs(half - expected) < EPS);
});

test('contact ratio exceeds 1.2 and cutter undercut is informational for FDM', () => {
  const cr = gear.contactRatioExternal(p.sunTeeth, p.planetTeeth, p.module, p.pressureAngleDeg);
  assert.ok(cr > 1.2, 'contact ratio ' + cr);
  assert.ok(Math.abs(cr - 1.4203415535875847) < 1e-12);
  const cri = gear.contactRatioInternal(p.planetTeeth, p.ringTeeth, p.module, p.pressureAngleDeg);
  assert.ok(cri > 1.2, 'internal contact ratio ' + cri);
  assert.ok(Math.abs(cri - 2.21863647615687) < 1e-12);

  assert.equal(p.profileShift, 0);
  const unshifted = gear.undercutCheck(12, 20, 0);
  assert.equal(unshifted.passes, false);
  assert.equal(unshifted.minimumWholeTeeth, 18);

  const shifted = gear.undercutCheck(12, 20, 0.35);
  assert.equal(shifted.passes, true);
  assert.equal(shifted.minimumWholeTeeth, 12);
});

test('FDM clearance, structural walls, and 180 mm bed bounds pass', () => {
  const checks = gear.designChecks(p);
  assert.equal(checks.valid, true);
  assert.equal(checks.clearance.backlash, 0.4);
  assert.ok(Math.abs(checks.clearance.pinFitRadial - 0.4) < EPS);
  assert.ok(checks.clearance.backlash >= 0.35);
  assert.ok(checks.clearance.pinFitRadial >= 0.35);
  assert.ok(checks.walls.ringRadialWall >= 2.4);
  assert.ok(checks.walls.carrierRimWall >= 2.4);
  assert.ok(checks.bed.ringWidth <= 180);
  assert.ok(checks.bed.carrierWidth <= 180);
});

test('internal ring geometry keeps required radial wall and bed size', () => {
  const ring = gear.internalRingGeometry(p);
  assert.equal(ring.tip, 68);
  assert.equal(ring.root, 77);
  assert.equal(ring.outer, 86);
  assert.equal(2 * ring.outer, 172);
  const samples = Array.from({ length: 720 }, (_, i) => gear.internalRingRadiusAtAngle(p, 2 * Math.PI * i / 720));
  assert.ok(Math.min(...samples) >= ring.tip - 1e-9);
  assert.ok(Math.max(...samples) <= ring.root + 1e-9);

  const halfAtPitch = gear.internalToothHalfAngleAtRadius(ring.pitch, p.ringTeeth, p.module, p.pressureAngleDeg, p.backlash);
  assert.ok(Math.abs(halfAtPitch - (Math.PI / (2 * p.ringTeeth) - p.backlash / (2 * ring.pitch))) < EPS);
  const flankRadius = gear.internalRingRadiusAtAngle(p, 3 * gear.DEG);
  const inverted = gear.internalToothHalfAngleAtRadius(flankRadius, p.ringTeeth, p.module, p.pressureAngleDeg, p.backlash);
  assert.ok(Math.abs(inverted - 3 * gear.DEG) < 1e-9);
});
