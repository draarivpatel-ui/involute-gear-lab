'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const gear = require('../src/gear-core.js');

function rotatePoint(point, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [point[0] * c - point[1] * s, point[0] * s + point[1] * c];
}

function placePolygon(points, rotation, center) {
  return points.map(point => {
    const q = rotatePoint(point, rotation);
    return [q[0] + center[0], q[1] + center[1]];
  });
}

function orient(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function onSegment(a, b, p) {
  return Math.min(a[0], b[0]) - 1e-10 <= p[0] && p[0] <= Math.max(a[0], b[0]) + 1e-10 &&
    Math.min(a[1], b[1]) - 1e-10 <= p[1] && p[1] <= Math.max(a[1], b[1]) + 1e-10 &&
    Math.abs(orient(a, b, p)) < 1e-9;
}

function segmentsIntersect(a, b, c, d) {
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  if ((o1 > 0 && o2 < 0 || o1 < 0 && o2 > 0) && (o3 > 0 && o4 < 0 || o3 < 0 && o4 > 0)) return true;
  return onSegment(a, b, c) || onSegment(a, b, d) || onSegment(c, d, a) || onSegment(c, d, b);
}

function pointSegmentDistance(p, a, b) {
  const vx = b[0] - a[0];
  const vy = b[1] - a[1];
  const wx = p[0] - a[0];
  const wy = p[1] - a[1];
  const len2 = vx * vx + vy * vy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2));
  const x = a[0] + t * vx;
  const y = a[1] + t * vy;
  return Math.hypot(p[0] - x, p[1] - y);
}

function segmentDistance(a, b, c, d) {
  if (segmentsIntersect(a, b, c, d)) return 0;
  return Math.min(
    pointSegmentDistance(a, c, d),
    pointSegmentDistance(b, c, d),
    pointSegmentDistance(c, a, b),
    pointSegmentDistance(d, a, b)
  );
}

function polygonEdgeData(a, b) {
  let intersects = false;
  let minimum = Infinity;
  for (let i = 0; i < a.length; i++) {
    const a2 = a[(i + 1) % a.length];
    for (let j = 0; j < b.length; j++) {
      const b2 = b[(j + 1) % b.length];
      if (segmentsIntersect(a[i], a2, b[j], b2)) intersects = true;
      minimum = Math.min(minimum, segmentDistance(a[i], a2, b[j], b2));
    }
  }
  return { intersects, minimum };
}

function pointInPolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];
    if ((yi > point[1]) !== (yj > point[1]) && point[0] < (xj - xi) * (point[1] - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function solidPolygonsOverlap(a, b) {
  const edges = polygonEdgeData(a, b);
  return edges.intersects || pointInPolygon(a[0], b) || pointInPolygon(b[0], a);
}

test('assembled default gears have zero XY interference and positive backlash clearance', () => {
  const p = gear.params();
  assert.equal(p.profileShift, 0);
  const sun = gear.externalGearOutline({ teeth: p.sunTeeth });
  const planet0 = gear.externalGearOutline({ teeth: p.planetTeeth });
  const centerRadius = gear.planetCenterRadius(p);
  const phase = Math.PI / p.planetTeeth;
  const ringSamples = 720;
  const ringHole = Array.from({ length: ringSamples }, (_, i) => {
    const a = 2 * Math.PI * i / ringSamples;
    const r = gear.internalRingRadiusAtAngle(p, a);
    return [r * Math.cos(a), r * Math.sin(a)];
  });

  let minimumSunClearance = Infinity;
  let minimumRingClearance = Infinity;
  for (let i = 0; i < p.planets; i++) {
    const orbital = 2 * Math.PI * i / p.planets;
    const center = [centerRadius * Math.cos(orbital), centerRadius * Math.sin(orbital)];
    const planet = placePolygon(planet0, phase, center);

    assert.equal(solidPolygonsOverlap(sun, planet), false, 'sun/planet rigid overlap at planet ' + i);
    const sunEdges = polygonEdgeData(sun, planet);
    minimumSunClearance = Math.min(minimumSunClearance, sunEdges.minimum);

    const ringEdges = polygonEdgeData(planet, ringHole);
    const escapesHole = planet.some(point => !pointInPolygon(point, ringHole));
    const holeEntersPlanet = ringHole.some(point => pointInPolygon(point, planet));
    assert.equal(ringEdges.intersects || escapesHole || holeEntersPlanet, false, 'planet/ring rigid overlap at planet ' + i);
    minimumRingClearance = Math.min(minimumRingClearance, ringEdges.minimum);
  }

  assert.ok(minimumSunClearance > 0.25, 'sun/planet clearance ' + minimumSunClearance);
  assert.ok(minimumRingClearance > 0.25, 'planet/ring clearance ' + minimumRingClearance);
});
