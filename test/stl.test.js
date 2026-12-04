'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const gear = require('../src/gear-core.js');
const stl = require('../src/stl.js');

const p = gear.params();

function carrierMesh() {
  const parts = [stl.extrudePolygonWithCenterHole(stl.circlePoints(p.carrierRadius, 160), p.sunBoreRadius, p.carrierThickness, 0)];
  const d = gear.planetCenterRadius(p);
  for (let i = 0; i < p.planets; i++) {
    const a = 2 * Math.PI * i / p.planets;
    parts.push(stl.cylinder(p.pinRadius, p.pinHeight, 96, [d * Math.cos(a), d * Math.sin(a)], 0));
  }
  return stl.mergeMeshes.apply(null, parts);
}

function meshes() {
  return {
    sun_gear: stl.extrudePolygonWithCenterHole(gear.externalGearOutline({ teeth: p.sunTeeth }), p.sunBoreRadius, p.thickness),
    planet_gear: stl.extrudePolygonWithCenterHole(gear.externalGearOutline({ teeth: p.planetTeeth }), p.planetBoreRadius, p.thickness),
    internal_ring_gear: stl.annularExtrusion(a => gear.internalRingRadiusAtAngle(p, a), p.ringOuterRadius, p.thickness, 720),
    planet_carrier_3pin: carrierMesh()
  };
}

test('all generated binary STLs are watertight, positive-volume, and bed-fitting', () => {
  for (const [name, mesh] of Object.entries(meshes())) {
    const buffer = stl.binarySTL(mesh, name);
    const report = stl.analyzeSTL(buffer);
    assert.equal(report.watertight, true, name + ' openEdges=' + report.openEdges);
    assert.equal(report.positiveVolume, true, name + ' volume=' + report.signedVolume);
    assert.equal(report.degenerateTriangles, 0, name);
    assert.ok(report.bbox.size[0] <= p.bedLimitXY + 1e-5, name + ' x size');
    assert.ok(report.bbox.size[1] <= p.bedLimitXY + 1e-5, name + ' y size');
    assert.ok(report.signedVolume > 1000, name + ' has useful positive volume');
  }
});

test('binary STL encoding is deterministic and round-trips exactly', () => {
  const mesh = meshes().sun_gear;
  const a = stl.binarySTL(mesh, 'sun_gear');
  const b = stl.binarySTL(mesh, 'sun_gear');
  assert.deepEqual(Buffer.from(a), Buffer.from(b));
  const triangles = stl.parseBinarySTL(a);
  assert.equal(triangles.length, mesh.length);
  assert.equal(new DataView(a).getUint32(80, true), mesh.length);
  assert.equal(a.byteLength, 84 + mesh.length * 50);
});

test('committed STL artifacts exist and pass the same mesh validity checks', () => {
  const root = path.resolve(__dirname, '..');
  for (const name of ['sun_gear', 'planet_gear', 'internal_ring_gear', 'planet_carrier_3pin']) {
    const file = path.join(root, 'stl', name + '.stl');
    assert.equal(fs.existsSync(file), true, file);
    const report = stl.analyzeSTL(fs.readFileSync(file));
    assert.equal(report.watertight, true, name);
    assert.equal(report.positiveVolume, true, name);
    assert.ok(report.bbox.size[0] <= p.bedLimitXY + 1e-5, name);
    assert.ok(report.bbox.size[1] <= p.bedLimitXY + 1e-5, name);
  }
});

test('carrier contains exactly three pin centers at the exact planet center distance', () => {
  const d = gear.planetCenterRadius(p);
  assert.equal(d, 48);
  const mesh = carrierMesh();
  const report = stl.analyzeSTL(stl.binarySTL(mesh, 'carrier'));
  assert.equal(report.bbox.size[2], p.pinHeight);
  assert.equal(report.triangleCount, 2420);
});
