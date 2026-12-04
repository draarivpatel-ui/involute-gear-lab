#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const gear = require('../src/gear-core.js');
const stl = require('../src/stl.js');
const svg = require('../src/svg.js');

const root = path.resolve(__dirname, '..');
const stlDir = path.join(root, 'stl');
const svgDir = path.join(root, 'svg');
fs.mkdirSync(stlDir, { recursive: true });
fs.mkdirSync(svgDir, { recursive: true });

const p = gear.params();
const assembly = gear.validateAssembly(p);
if (!assembly.valid) {
  console.error(assembly.errors.join('\n'));
  process.exit(1);
}

function writeBinary(file, arrayBuffer) {
  fs.writeFileSync(file, Buffer.from(arrayBuffer));
}

function writeMesh(name, triangles) {
  const buffer = stl.binarySTL(triangles, name);
  const report = stl.analyzeSTL(buffer);
  if (!report.watertight || !report.positiveVolume || report.degenerateTriangles !== 0) {
    throw new Error(name + ' failed mesh validation: ' + JSON.stringify(report));
  }
  writeBinary(path.join(stlDir, name + '.stl'), buffer);
  return report;
}

const sunOutline = gear.externalGearOutline({ teeth: p.sunTeeth });
const planetOutline = gear.externalGearOutline({ teeth: p.planetTeeth });

const sunMesh = stl.extrudePolygonWithCenterHole(sunOutline, p.sunBoreRadius, p.thickness);
const planetMesh = stl.extrudePolygonWithCenterHole(planetOutline, p.planetBoreRadius, p.thickness);
const ringMesh = stl.annularExtrusion(
  angle => gear.internalRingRadiusAtAngle(p, angle),
  p.ringOuterRadius,
  p.thickness,
  720
);

const centerRadius = gear.planetCenterRadius(p);
const carrierParts = [stl.extrudePolygonWithCenterHole(stl.circlePoints(p.carrierRadius, 160), p.sunBoreRadius, p.carrierThickness, 0)];
for (let i = 0; i < p.planets; i++) {
  const a = 2 * Math.PI * i / p.planets;
  carrierParts.push(stl.cylinder(p.pinRadius, p.pinHeight, 96, [centerRadius * Math.cos(a), centerRadius * Math.sin(a)], 0));
}
const carrierMesh = stl.mergeMeshes.apply(null, carrierParts);

const reports = {
  sun_gear: writeMesh('sun_gear', sunMesh),
  planet_gear: writeMesh('planet_gear', planetMesh),
  internal_ring_gear: writeMesh('internal_ring_gear', ringMesh),
  planet_carrier_3pin: writeMesh('planet_carrier_3pin', carrierMesh)
};

fs.writeFileSync(path.join(svgDir, 'sun_gear.svg'), svg.gearSVG(sunOutline, { title: 'Sun gear Z12 exact involute template', holeRadius: p.sunBoreRadius }));
fs.writeFileSync(path.join(svgDir, 'planet_gear.svg'), svg.gearSVG(planetOutline, { title: 'Planet gear Z12 exact involute template', holeRadius: p.planetBoreRadius }));
fs.writeFileSync(
  path.join(svgDir, 'internal_ring_gear.svg'),
  svg.ringSVG(p.ringOuterRadius, angle => gear.internalRingRadiusAtAngle(p, angle), 720, { title: 'Internal ring gear Z36 template' })
);

const manifest = {
  generator: 'InvoluteGearLab bin/generate.js',
  deterministic: true,
  parameters: p,
  assembly,
  designChecks: gear.designChecks(p),
  files: {
    stl: Object.keys(reports).map(name => 'stl/' + name + '.stl'),
    svg: ['svg/sun_gear.svg', 'svg/planet_gear.svg', 'svg/internal_ring_gear.svg']
  },
  meshReports: Object.fromEntries(Object.entries(reports).map(([name, r]) => [name, {
    triangleCount: r.triangleCount,
    watertight: r.watertight,
    positiveVolume: r.positiveVolume,
    signedVolume: Number(r.signedVolume.toFixed(6)),
    bboxSize: r.bbox.size.map(x => Number(x.toFixed(6)))
  }]))
};
fs.writeFileSync(path.join(root, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

for (const [name, report] of Object.entries(reports)) {
  console.log(name + ': ' + report.triangleCount + ' triangles, watertight=' + report.watertight + ', volume=' + report.signedVolume.toFixed(3) + ' mm^3');
}
console.log('wrote binary STL files to stl/ and SVG templates to svg/');
