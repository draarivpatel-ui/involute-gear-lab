/* Offline interactive planetary studio controller. */
(function () {
  'use strict';

  const core = window.InvoluteGearCore;
  const stl = window.InvoluteSTL;
  const svglib = window.InvoluteSVG;
  const view = window.InvoluteView;
  const p = core.params();

  const canvas = document.getElementById('studio');
  const ctx = canvas.getContext('2d');
  const modeEl = document.getElementById('mode');
  const rpmEl = document.getElementById('rpm');
  const rpmReadout = document.getElementById('rpmReadout');
  const pauseEl = document.getElementById('pause');
  const resetEl = document.getElementById('reset');
  const partEl = document.getElementById('part');
  const assemblyBadge = document.getElementById('assemblyBadge');

  const sunOutline = core.externalGearOutline({ teeth: p.sunTeeth });
  const planetOutline = core.externalGearOutline({ teeth: p.planetTeeth });
  const checks = core.designChecks(p);
  assemblyBadge.textContent = checks.assembly.valid ? 'assembly constraints exact ✓' : 'assembly invalid';
  document.getElementById('contactRatio').textContent = checks.contactRatio.toFixed(4);

  let running = true;
  let last = performance.now();
  let angles = { sun: 0, ring: 0, carrier: 0, planet: 0 };

  function currentSolution() {
    return core.solvePlanetary(modeEl.value, Number(rpmEl.value), p);
  }

  function ratioText(x) {
    const sign = x < 0 ? '−' : '';
    const abs = Math.abs(x);
    const nearest = Math.round(abs * 1000) / 1000;
    return sign + nearest.toFixed(3);
  }

  function updateReadout(solution) {
    rpmReadout.textContent = rpmEl.value + ' rpm';
    document.getElementById('speedRatio').textContent = ratioText(solution.speedRatio) + ' (' + solution.inputMember + '→' + solution.outputMember + ')';
    document.getElementById('torqueRatio').textContent = ratioText(solution.idealTorqueRatio) + ' ideal';
    document.getElementById('willisResidual').textContent = Math.abs(solution.willis.residual) < 1e-9 ? '0 exactly (floating-point residual <1e-9)' : solution.willis.residual.toExponential(3);
  }

  function draw() {
    const solution = currentSolution();
    updateReadout(solution);
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = Math.min(w, h) / 196;
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.fillStyle = '#0b1017';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(120,214,255,.12)';
    ctx.lineWidth = 1;
    for (let r = 20; r < 95; r += 20) view.drawCircle(ctx, cx, cy, r * scale, 'rgba(120,214,255,.10)', 1);

    view.drawRing(ctx, core, p, cx, cy, scale, angles.ring);
    view.drawCarrier(ctx, core, p, cx, cy, scale, angles.carrier);
    view.drawGear(ctx, sunOutline, cx, cy, scale, angles.sun, '#d9a928', '#ffe08a');

    const positions = view.memberPositions(core, p, cx, cy, scale, angles.carrier);
    for (const pos of positions) {
      view.drawGear(ctx, planetOutline, pos[0], pos[1], scale, angles.planet + Math.PI / p.planetTeeth, '#b879d8', '#e5bcff');
    }

    ctx.fillStyle = '#edf4ff';
    ctx.font = '16px system-ui,sans-serif';
    ctx.fillText('sun ω=' + solution.speeds.sun.toFixed(2) + ' rpm', 16, 28);
    ctx.fillText('ring ω=' + solution.speeds.ring.toFixed(2) + ' rpm', 16, 50);
    ctx.fillText('carrier ω=' + solution.speeds.carrier.toFixed(2) + ' rpm', 16, 72);
    ctx.fillText('planet spin ω=' + solution.speeds.planet.toFixed(2) + ' rpm', 16, 94);
    ctx.restore();
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (running) {
      const s = currentSolution().speeds;
      const k = 2 * Math.PI / 60;
      angles.sun += s.sun * k * dt;
      angles.ring += s.ring * k * dt;
      angles.carrier += s.carrier * k * dt;
      angles.planet += s.planet * k * dt;
    }
    draw();
    requestAnimationFrame(tick);
  }

  function downloadBlob(name, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function carrierMesh() {
    const parts = [stl.extrudePolygonWithCenterHole(stl.circlePoints(p.carrierRadius, 160), p.sunBoreRadius, p.carrierThickness, 0)];
    const d = core.planetCenterRadius(p);
    for (let i = 0; i < p.planets; i++) {
      const a = 2 * Math.PI * i / p.planets;
      parts.push(stl.cylinder(p.pinRadius, p.pinHeight, 96, [d * Math.cos(a), d * Math.sin(a)], 0));
    }
    return stl.mergeMeshes.apply(null, parts);
  }

  function meshForPart(part) {
    if (part === 'sun') return stl.extrudePolygonWithCenterHole(sunOutline, p.sunBoreRadius, p.thickness);
    if (part === 'planet') return stl.extrudePolygonWithCenterHole(planetOutline, p.planetBoreRadius, p.thickness);
    if (part === 'ring') return stl.annularExtrusion(a => core.internalRingRadiusAtAngle(p, a), p.ringOuterRadius, p.thickness, 720);
    return carrierMesh();
  }

  function exportSTL() {
    const part = partEl.value;
    const mesh = meshForPart(part);
    const buffer = stl.binarySTL(mesh, part);
    downloadBlob(part + '_gearlab.stl', new Blob([buffer], { type: 'model/stl' }));
  }

  function carrierSVG() {
    const d = core.planetCenterRadius(p);
    const size = 2 * p.carrierRadius + 10;
    const c = p.carrierRadius + 5;
    let pins = '';
    for (let i = 0; i < p.planets; i++) {
      const a = 2 * Math.PI * i / p.planets;
      pins += '  <circle cx="' + (c + d * Math.cos(a)).toFixed(3) + '" cy="' + (c + d * Math.sin(a)).toFixed(3) + '" r="' + p.pinRadius.toFixed(3) + '" fill="none" stroke="#b00020" stroke-width="0.2"/>\n';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="' + size.toFixed(3) + 'mm" height="' + size.toFixed(3) + 'mm" viewBox="0 0 ' + size.toFixed(3) + ' ' + size.toFixed(3) + '">\n' +
      '  <title>Three pin planet carrier template</title>\n' +
      '  <circle cx="' + c.toFixed(3) + '" cy="' + c.toFixed(3) + '" r="' + p.carrierRadius.toFixed(3) + '" fill="none" stroke="#111111" stroke-width="0.2"/>\n' +
      '  <circle cx="' + c.toFixed(3) + '" cy="' + c.toFixed(3) + '" r="' + p.sunBoreRadius.toFixed(3) + '" fill="none" stroke="#b00020" stroke-width="0.2"/>\n' + pins + '</svg>\n';
  }

  function exportSVG() {
    const part = partEl.value;
    let text;
    if (part === 'sun') text = svglib.gearSVG(sunOutline, { title: 'Sun gear Z12 exact involute template', holeRadius: p.sunBoreRadius });
    else if (part === 'planet') text = svglib.gearSVG(planetOutline, { title: 'Planet gear Z12 exact involute template', holeRadius: p.planetBoreRadius });
    else if (part === 'ring') text = svglib.ringSVG(p.ringOuterRadius, a => core.internalRingRadiusAtAngle(p, a), 720, { title: 'Internal ring gear Z36 template' });
    else text = carrierSVG();
    downloadBlob(part + '_template.svg', new Blob([text], { type: 'image/svg+xml' }));
  }

  pauseEl.addEventListener('click', () => {
    running = !running;
    pauseEl.textContent = running ? 'Pause' : 'Resume';
  });
  resetEl.addEventListener('click', () => { angles = { sun: 0, ring: 0, carrier: 0, planet: 0 }; });
  document.getElementById('exportStl').addEventListener('click', exportSTL);
  document.getElementById('exportSvg').addEventListener('click', exportSVG);
  modeEl.addEventListener('change', draw);
  rpmEl.addEventListener('input', draw);

  requestAnimationFrame(tick);
})();
