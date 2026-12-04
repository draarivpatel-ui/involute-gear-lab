'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const gear = require('../src/gear-core.js');
const svg = require('../src/svg.js');

const p = gear.params();

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

test('SVG gear export is deterministic and contains no clock-dependent data', () => {
  const outline = gear.externalGearOutline({ teeth: p.sunTeeth });
  const a = svg.gearSVG(outline, { title: 'Sun gear Z12 exact involute template', holeRadius: p.sunBoreRadius });
  const b = svg.gearSVG(outline, { title: 'Sun gear Z12 exact involute template', holeRadius: p.sunBoreRadius });
  assert.equal(a, b);
  assert.match(a, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(a, /<path d="M/);
  assert.doesNotMatch(a, /20\d\d-\d\d-\d\d|Date|timestamp/i);
  assert.match(a, /width="66\.000mm"/);
  assert.match(a, /<circle cx="33\.000" cy="33\.000" r="5\.400"/);
});

test('SVG path coordinates are fixed-precision millimetres', () => {
  assert.equal(svg.fmt(-0), '0.000');
  assert.equal(svg.fmt(1.23456), '1.235');
  const path = svg.polygonPath([[0, 0], [10, 0], [10, 10]]);
  assert.equal(path, 'M0.000 0.000L10.000 0.000L10.000 10.000Z');
});

test('ring SVG export is deterministic and includes outer and tooth-envelope paths', () => {
  const fn = a => gear.internalRingRadiusAtAngle(p, a);
  const a = svg.ringSVG(p.ringOuterRadius, fn, 720, { title: 'Internal ring gear Z36 template' });
  const b = svg.ringSVG(p.ringOuterRadius, fn, 720, { title: 'Internal ring gear Z36 template' });
  assert.equal(a, b);
  assert.equal((a.match(/<path /g) || []).length, 2);
  assert.match(a, /width="182\.000mm"/);
  assert.equal(sha256(a), sha256(b));
});
