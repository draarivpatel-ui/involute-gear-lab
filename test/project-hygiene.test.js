'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

test('package has zero runtime and development dependencies', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.deepEqual(pkg.dependencies, {});
  assert.deepEqual(pkg.devDependencies, {});
});

test('offline web studio references no CDN or network URL', () => {
  for (const file of ['index.html', 'app.js', 'geometry-view.js', 'styles.css']) {
    const text = fs.readFileSync(path.join(root, 'web', file), 'utf8').replaceAll('http://www.w3.org/2000/svg', '');
    assert.doesNotMatch(text, /https?:\/\//i, file + ' contains a network URL');
    assert.doesNotMatch(text, /cdn\./i, file + ' mentions a CDN');
  }
});

test('OpenSCAD involute equations use degree-corrected half-angle constants', () => {
  const scad = fs.readFileSync(path.join(root, 'openscad', 'involute_gear_lib.scad'), 'utf8');
  assert.match(scad, /90\/z \+ 2\*profile_shift/);
  assert.match(scad, /90\/z - invdeg\(pressure_angle\)/);
  assert.match(scad, /backlash\*90\/\(PI\*rp\)/);
  assert.doesNotMatch(scad, /180\/z [+-] (2\*profile_shift|invdeg)/);
});

test('Instructables draft has no hardcoded machine paths or fabricated print claims', () => {
  const guide = fs.readFileSync(path.join(root, 'INSTRUCTABLES_GUIDE.md'), 'utf8');
  assert.doesNotMatch(guide, /[A-Z]:\\\\/);
  assert.doesNotMatch(guide, /\\\\Users\\\\/i);
  assert.doesNotMatch(guide, /I printed|we printed|printed perfectly|ran smoothly|tested on my printer/i);
  assert.match(guide, /Honesty note/);
  assert.match(guide, /CAD\/CAM instructions only/);
});

test('web carrier export includes the center clearance bore', () => {
  const app = fs.readFileSync(path.join(root, 'web', 'app.js'), 'utf8');
  assert.ok(app.includes('stl.extrudePolygonWithCenterHole(stl.circlePoints(p.carrierRadius, 160), p.sunBoreRadius, p.carrierThickness, 0)'));
  assert.ok(app.includes('p.sunBoreRadius.toFixed(3)'));
});
