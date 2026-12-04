/* Canvas drawing helpers for InvoluteGearLab. */
(function (root) {
  'use strict';

  function tracePolygon(ctx, points, cx, cy, scale, rotation) {
    const co = Math.cos(rotation || 0);
    const si = Math.sin(rotation || 0);
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      const x = points[i][0];
      const y = points[i][1];
      const px = cx + scale * (x * co - y * si);
      const py = cy + scale * (x * si + y * co);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawGear(ctx, points, cx, cy, scale, rotation, fill, stroke) {
    tracePolygon(ctx, points, cx, cy, scale, rotation);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
  }

  function drawCircle(ctx, cx, cy, r, stroke, width) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 2 * Math.PI);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width || 1;
    ctx.stroke();
  }

  function drawRing(ctx, core, p, cx, cy, scale, rotation) {
    const n = 720;
    ctx.beginPath();
    ctx.arc(cx, cy, p.ringOuterRadius * scale, 0, 2 * Math.PI);
    ctx.moveTo(cx + p.ringOuterRadius * scale, cy);
    for (let i = 0; i <= n; i++) {
      const a = rotation + 2 * Math.PI * i / n;
      const r = core.internalRingRadiusAtAngle(p, 2 * Math.PI * i / n);
      const x = cx + scale * r * Math.cos(a);
      const y = cy + scale * r * Math.sin(a);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#284760';
    ctx.strokeStyle = '#83b9e8';
    ctx.lineWidth = 2;
    ctx.fill('evenodd');
    ctx.stroke();
  }

  function drawCarrier(ctx, core, p, cx, cy, scale, carrierAngle) {
    const d = core.planetCenterRadius(p) * scale;
    ctx.save();
    ctx.strokeStyle = '#78d69b';
    ctx.fillStyle = '#78d69b';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (let i = 0; i < p.planets; i++) {
      const a = carrierAngle + 2 * Math.PI * i / p.planets;
      const x = cx + d * Math.cos(a);
      const y = cy + d * Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, p.pinRadius * scale, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  }

  function memberPositions(core, p, cx, cy, scale, carrierAngle) {
    const d = core.planetCenterRadius(p) * scale;
    const out = [];
    for (let i = 0; i < p.planets; i++) {
      const a = carrierAngle + 2 * Math.PI * i / p.planets;
      out.push([cx + d * Math.cos(a), cy + d * Math.sin(a), a]);
    }
    return out;
  }

  root.InvoluteView = { tracePolygon, drawGear, drawCircle, drawRing, drawCarrier, memberPositions };
})(typeof self !== 'undefined' ? self : globalThis);
