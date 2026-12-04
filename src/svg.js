/* Deterministic SVG export for gear templates. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.InvoluteSVG = factory();
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  function fmt(x) {
    const s = Number(x).toFixed(3);
    return s === '-0.000' ? '0.000' : s;
  }

  function polygonPath(points) {
    return points.map((p, i) => (i === 0 ? 'M' : 'L') + fmt(p[0]) + ' ' + fmt(p[1])).join('') + 'Z';
  }

  function escapeXml(s) {
    return String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  }

  function gearSVG(points, options) {
    const o = options || {};
    const pad = o.padding == null ? 5 : o.padding;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of points) {
      minX = Math.min(minX, p[0]);
      minY = Math.min(minY, p[1]);
      maxX = Math.max(maxX, p[0]);
      maxY = Math.max(maxY, p[1]);
    }
    const w = maxX - minX + 2 * pad;
    const h = maxY - minY + 2 * pad;
    const shifted = points.map(p => [p[0] - minX + pad, p[1] - minY + pad]);
    const title = escapeXml(o.title || 'Involute gear template');
    const hole = o.holeRadius > 0
      ? '  <circle cx="' + fmt(pad + (maxX - minX) / 2) + '" cy="' + fmt(pad + (maxY - minY) / 2) + '" r="' + fmt(o.holeRadius) + '" fill="none" stroke="#b00020" stroke-width="0.200"/>\n'
      : '';
    return '<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="' + fmt(w) + 'mm" height="' + fmt(h) + 'mm" viewBox="0 0 ' + fmt(w) + ' ' + fmt(h) + '">\n' +
      '  <title>' + title + '</title>\n' +
      '  <desc>Deterministic parametric involute gear template; units are millimetres.</desc>\n' +
      '  <path d="' + polygonPath(shifted) + '" fill="none" stroke="#111111" stroke-width="0.200"/>\n' +
      hole +
      '</svg>\n';
  }

  function ringSVG(outerRadius, innerRadiusAtAngle, segments, options) {
    const o = options || {};
    const n = segments || 720;
    const inner = [];
    for (let i = 0; i < n; i++) {
      const a = 2 * Math.PI * i / n;
      const r = innerRadiusAtAngle(a);
      inner.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    const outer = [];
    for (let i = 0; i < n; i++) {
      const a = 2 * Math.PI * i / n;
      outer.push([outerRadius * Math.cos(a), outerRadius * Math.sin(a)]);
    }
    const pad = o.padding == null ? 5 : o.padding;
    const size = 2 * outerRadius + 2 * pad;
    const shift = p => [p[0] + outerRadius + pad, p[1] + outerRadius + pad];
    const title = escapeXml(o.title || 'Internal ring gear template');
    return '<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="' + fmt(size) + 'mm" height="' + fmt(size) + 'mm" viewBox="0 0 ' + fmt(size) + ' ' + fmt(size) + '">\n' +
      '  <title>' + title + '</title>\n' +
      '  <desc>Internal ring gear template; units are millimetres. Inner path is the tooth envelope.</desc>\n' +
      '  <path d="' + polygonPath(outer.map(shift)) + '" fill="none" stroke="#111111" stroke-width="0.200"/>\n' +
      '  <path d="' + polygonPath(inner.map(shift)) + '" fill="none" stroke="#b00020" stroke-width="0.200"/>\n' +
      '</svg>\n';
  }

  return { gearSVG, ringSVG, polygonPath, fmt };
});
