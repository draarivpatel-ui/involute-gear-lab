/* Deterministic binary-STL mesh generation and validation. Zero dependencies. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.InvoluteSTL = factory();
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  function vsub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  function normal(a, b, c) {
    const n = cross(vsub(b, a), vsub(c, a));
    const len = Math.hypot(n[0], n[1], n[2]);
    return len > 0 ? [n[0] / len, n[1] / len, n[2] / len] : [0, 0, 0];
  }

  function tri(a, b, c) {
    return { a, b, c, normal: normal(a, b, c) };
  }

  function extrudePolygon(points, thickness, zOffset) {
    const z0 = zOffset || 0;
    const z1 = z0 + thickness;
    const triangles = [];
    const bottom = points.map(p => [p[0], p[1], z0]);
    const top = points.map(p => [p[0], p[1], z1]);
    for (let i = 1; i < points.length - 1; i++) {
      triangles.push(tri(top[0], top[i], top[i + 1]));
      triangles.push(tri(bottom[0], bottom[i + 1], bottom[i]));
    }
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length;
      triangles.push(tri(bottom[i], bottom[j], top[j]));
      triangles.push(tri(bottom[i], top[j], top[i]));
    }
    return triangles;
  }

  function circlePoints(radius, segments) {
    const pts = [];
    for (let i = 0; i < segments; i++) {
      const a = 2 * Math.PI * i / segments;
      pts.push([radius * Math.cos(a), radius * Math.sin(a)]);
    }
    return pts;
  }

  function extrudePolygonWithCenterHole(points, holeRadius, thickness, zOffset) {
    const z0 = zOffset || 0;
    const z1 = z0 + thickness;
    const n = points.length;
    const angles = [];
    let previous = Math.atan2(points[0][1], points[0][0]);
    angles.push(previous);
    for (let i = 1; i < n; i++) {
      let a = Math.atan2(points[i][1], points[i][0]);
      while (a < previous) a += 2 * Math.PI;
      angles.push(a);
      previous = a;
    }
    const ib = [];
    const ob = [];
    const it = [];
    const ot = [];
    for (let i = 0; i < n; i++) {
      const a = angles[i];
      const co = Math.cos(a);
      const si = Math.sin(a);
      ib.push([holeRadius * co, holeRadius * si, z0]);
      ob.push([points[i][0], points[i][1], z0]);
      it.push([holeRadius * co, holeRadius * si, z1]);
      ot.push([points[i][0], points[i][1], z1]);
    }
    const triangles = [];
    function pushValid(a, b, c) {
      const ab = vsub(b, a);
      const ac = vsub(c, a);
      const area2 = Math.hypot(ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]);
      if (area2 > 1e-10) triangles.push(tri(a, b, c));
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      pushValid(it[i], ot[i], ot[j]);
      pushValid(it[i], ot[j], it[j]);
      pushValid(ib[i], ob[j], ob[i]);
      pushValid(ib[i], ib[j], ob[j]);
      pushValid(ob[i], ob[j], ot[j]);
      pushValid(ob[i], ot[j], ot[i]);
      pushValid(ib[i], it[i], it[j]);
      pushValid(ib[i], it[j], ib[j]);
    }
    return triangles;
  }

  function cylinder(radius, height, segments, center, zOffset) {
    const cx = center ? center[0] : 0;
    const cy = center ? center[1] : 0;
    const pts = circlePoints(radius, segments || 96).map(p => [p[0] + cx, p[1] + cy]);
    return extrudePolygon(pts, height, zOffset || 0);
  }

  function annularExtrusion(innerRadiusAtAngle, outerRadius, thickness, segments, zOffset) {
    const z0 = zOffset || 0;
    const z1 = z0 + thickness;
    const n = segments || 720;
    const triangles = [];
    const ib = [];
    const ob = [];
    const it = [];
    const ot = [];
    for (let i = 0; i < n; i++) {
      const a = 2 * Math.PI * i / n;
      const ri = innerRadiusAtAngle(a);
      const co = Math.cos(a);
      const si = Math.sin(a);
      ib.push([ri * co, ri * si, z0]);
      ob.push([outerRadius * co, outerRadius * si, z0]);
      it.push([ri * co, ri * si, z1]);
      ot.push([outerRadius * co, outerRadius * si, z1]);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      triangles.push(tri(it[i], ot[i], ot[j]));
      triangles.push(tri(it[i], ot[j], it[j]));
      triangles.push(tri(ib[i], ob[j], ob[i]));
      triangles.push(tri(ib[i], ib[j], ob[j]));
      triangles.push(tri(ob[i], ob[j], ot[j]));
      triangles.push(tri(ob[i], ot[j], ot[i]));
      triangles.push(tri(ib[i], it[i], it[j]));
      triangles.push(tri(ib[i], it[j], ib[j]));
    }
    return triangles;
  }

  function translateMesh(triangles, offset) {
    const dx = offset[0];
    const dy = offset[1];
    const dz = offset[2];
    return triangles.map(t => {
      const move = v => [v[0] + dx, v[1] + dy, v[2] + dz];
      const a = move(t.a);
      const b = move(t.b);
      const c = move(t.c);
      return tri(a, b, c);
    });
  }

  function mergeMeshes() {
    return Array.prototype.concat.apply([], Array.prototype.slice.call(arguments));
  }

  function writeAscii(view, offset, text) {
    for (let i = 0; i < text.length && i < 80; i++) view.setUint8(offset + i, text.charCodeAt(i));
  }

  function binarySTL(triangles, name) {
    const buffer = new ArrayBuffer(84 + triangles.length * 50);
    const view = new DataView(buffer);
    writeAscii(view, 0, 'InvoluteGearLab ' + (name || 'mesh'));
    view.setUint32(80, triangles.length, true);
    let o = 84;
    for (const t of triangles) {
      const vals = [t.normal, t.a, t.b, t.c];
      for (const v of vals) {
        view.setFloat32(o, v[0], true); o += 4;
        view.setFloat32(o, v[1], true); o += 4;
        view.setFloat32(o, v[2], true); o += 4;
      }
      view.setUint16(o, 0, true); o += 2;
    }
    return buffer;
  }

  function toArrayBuffer(data) {
    if (data instanceof ArrayBuffer) return data;
    if (ArrayBuffer.isView(data)) {
      return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
    }
    throw new TypeError('expected ArrayBuffer or typed array');
  }

  function parseBinarySTL(data) {
    const buffer = toArrayBuffer(data);
    if (buffer.byteLength < 84) throw new Error('binary STL too short');
    const view = new DataView(buffer);
    const count = view.getUint32(80, true);
    const expected = 84 + count * 50;
    if (buffer.byteLength !== expected) throw new Error('binary STL length mismatch: expected ' + expected + ', got ' + buffer.byteLength);
    const triangles = [];
    let o = 84;
    function readVec() {
      const v = [view.getFloat32(o, true), view.getFloat32(o + 4, true), view.getFloat32(o + 8, true)];
      o += 12;
      return v;
    }
    for (let i = 0; i < count; i++) {
      const n = readVec();
      const a = readVec();
      const b = readVec();
      const c = readVec();
      o += 2;
      triangles.push({ normal: n, a, b, c });
    }
    return triangles;
  }

  function vertexKey(v) {
    return v.map(x => x.toFixed(5)).join(',');
  }

  function analyzeSTL(data) {
    const triangles = parseBinarySTL(data);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    let signedVolume = 0;
    const edges = new Map();
    const directedEdges = new Map();
    let degenerate = 0;
    for (const t of triangles) {
      for (const v of [t.a, t.b, t.c]) {
        for (let k = 0; k < 3; k++) {
          min[k] = Math.min(min[k], v[k]);
          max[k] = Math.max(max[k], v[k]);
        }
      }
      signedVolume += dot(t.a, cross(t.b, t.c)) / 6;
      const area2 = Math.hypot.apply(Math, cross(vsub(t.b, t.a), vsub(t.c, t.a)));
      if (!(area2 > 1e-9)) degenerate++;
      const keys = [vertexKey(t.a), vertexKey(t.b), vertexKey(t.c)];
      for (let e = 0; e < 3; e++) {
        const x = keys[e];
        const y = keys[(e + 1) % 3];
        const key = x < y ? x + '|' + y : y + '|' + x;
        edges.set(key, (edges.get(key) || 0) + 1);
        const directedKey = x + '|' + y;
        directedEdges.set(directedKey, (directedEdges.get(directedKey) || 0) + 1);
      }
    }
    let openEdges = 0;
    let overusedEdges = 0;
    for (const count of edges.values()) {
      if (count !== 2) openEdges++;
      if (count > 2) overusedEdges++;
    }
    let orientationMismatches = 0;
    for (const [key, count] of directedEdges.entries()) {
      const parts = key.split('|');
      const reverse = parts[1] + '|' + parts[0];
      if (count !== 1 || !directedEdges.has(reverse)) orientationMismatches++;
    }
    return {
      triangleCount: triangles.length,
      bbox: { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] },
      signedVolume,
      positiveVolume: signedVolume > 0,
      watertight: openEdges === 0 && orientationMismatches === 0,
      openEdges,
      overusedEdges,
      orientationMismatches,
      degenerateTriangles: degenerate,
      edgeCount: edges.size
    };
  }

  return {
    extrudePolygon,
    extrudePolygonWithCenterHole,
    circlePoints,
    cylinder,
    annularExtrusion,
    translateMesh,
    mergeMeshes,
    binarySTL,
    parseBinarySTL,
    analyzeSTL
  };
});
