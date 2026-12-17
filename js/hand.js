/* TD-04 Bolo: the six-finger hand in "Powered by AI".
   On the live site a rigged 3D hand sits curled at the bottom of the screen.
   Move the pointer over it and slowly down, and the fingers straighten one
   after another: the lower the pointer, the more fingers open. Move away from
   the middle of the screen and they curl back. Each finger chases its target
   on a little spring, so it overshoots before it settles. On phones the tilt
   of the device (or a finger dragged over the hand) does the same job.

   This file draws a flat SVG stand-in for that hand. Each finger is three
   segments bending in the plane that points at the viewer, so a curl is
   drawn as the segments foreshortening and then folding down over the palm.
   If images/hand.png exists the photo is shown instead and this stays off. */
(function () {
  'use strict';
  var wrap = document.querySelector('.hand-wrap');
  if (!wrap) return;
  var NS = 'http://www.w3.org/2000/svg';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var D2R = Math.PI / 180;

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  var svg = el('svg', { viewBox: '0 0 300 400', class: 'hand-svg', 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMax meet' });
  var defs = el('defs', {}, svg);
  var g1 = el('linearGradient', { id: 'handSkin', x1: '0', y1: '0', x2: '1', y2: '1' }, defs);
  el('stop', { offset: '0', 'stop-color': '#e8b48a' }, g1);
  el('stop', { offset: '1', 'stop-color': '#c4855a' }, g1);
  var rg = el('radialGradient', { id: 'handGlow', cx: '.5', cy: '.62', r: '.6' }, defs);
  el('stop', { offset: '0', 'stop-color': '#ff6a4d', 'stop-opacity': '.35' }, rg);
  el('stop', { offset: '1', 'stop-color': '#ff6a4d', 'stop-opacity': '0' }, rg);
  el('ellipse', { cx: 150, cy: 250, rx: 170, ry: 190, fill: 'url(#handGlow)', class: 'hand-glow' }, svg);

  var root = el('g', { class: 'hand-root' }, svg);
  var EDGE = '#8a5232', SKIN = 'url(#handSkin)', SHADE = '#b2724a', NAIL = '#f3d9c4';

  // Palm and wrist
  el('path', { d: 'M80 214 Q74 300 100 346 L106 400 L198 400 L204 346 Q230 300 222 212 Q150 190 80 214 Z', fill: SKIN, stroke: EDGE, 'stroke-width': 3, 'stroke-linejoin': 'round' }, root);
  el('path', { d: 'M104 262 Q150 282 204 252 M112 300 Q146 292 170 318 M140 236 Q150 280 128 336', fill: 'none', stroke: SHADE, 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: '.8' }, root);

  // Six digits: a thumb on the side and five fingers on top
  var digits = [
    { x: 92, y: 300, phi: -58, w: 30, len: [44, 34, 0], max: [22, 34, 0], thumb: true, order: 5 },
    { x: 92, y: 226, phi: -11, w: 25, len: [44, 31, 23], max: [78, 98, 68], order: 0 },
    { x: 118, y: 216, phi: -5, w: 26, len: [52, 36, 26], max: [80, 100, 70], order: 1 },
    { x: 145, y: 211, phi: -1, w: 26, len: [56, 39, 28], max: [82, 100, 70], order: 2 },
    { x: 172, y: 213, phi: 3, w: 26, len: [53, 37, 26], max: [80, 100, 70], order: 3 },
    { x: 199, y: 220, phi: 8, w: 24, len: [46, 32, 23], max: [78, 98, 68], order: 4 }
  ];

  digits.forEach(function (d) {
    d.g = el('g', { class: 'digit' }, root);
    d.segs = [];
    for (var s = 0; s < 3; s++) {
      if (!d.len[s]) continue;
      var w = d.w - s * 2.5;
      d.segs.push({
        edge: el('line', { stroke: EDGE, 'stroke-width': w + 4, 'stroke-linecap': 'round' }, d.g),
        fill: el('line', { stroke: SKIN, 'stroke-width': w, 'stroke-linecap': 'round' }, d.g)
      });
    }
    d.crease = el('line', { stroke: SHADE, 'stroke-width': 2, 'stroke-linecap': 'round', opacity: 0 }, d.g);
    d.nail = el('ellipse', { fill: NAIL, stroke: EDGE, 'stroke-width': 1.5, opacity: 0 }, d.g);
    d.curl = 1; d.vel = 0; d.target = 1;
  });
  // Draw the thumb last so it folds across the palm in front of the fingers
  root.appendChild(digits[0].g);

  function draw() {
    digits.forEach(function (d) {
      var c = d.curl, px = d.x, py = d.y, theta = 0;
      var phi = d.phi * D2R;
      if (d.thumb) phi = (d.phi + c * 100) * D2R; // the thumb swings across the palm
      var dx = Math.sin(phi), dy = -Math.cos(phi), lastTheta = 0, lastLen = 0;
      var k = 0;
      for (var s = 0; s < 3; s++) {
        if (!d.len[s]) continue;
        theta += c * d.max[s] * D2R;
        var proj = d.len[s] * Math.cos(theta);
        var nx = px + dx * proj, ny = py + dy * proj;
        var seg = d.segs[k++];
        [seg.edge, seg.fill].forEach(function (l) {
          l.setAttribute('x1', px.toFixed(1)); l.setAttribute('y1', py.toFixed(1));
          l.setAttribute('x2', nx.toFixed(1)); l.setAttribute('y2', ny.toFixed(1));
        });
        // A folded segment shows its back: slightly darker
        seg.fill.setAttribute('stroke', !d.thumb && Math.cos(theta) < -0.2 ? SHADE : SKIN);
        if (s === 0) {
          d.crease.setAttribute('x1', (px - 7).toFixed(1)); d.crease.setAttribute('y1', (py + dy * proj * 0.55).toFixed(1));
          d.crease.setAttribute('x2', (px + 7).toFixed(1)); d.crease.setAttribute('y2', (py + dy * proj * 0.55).toFixed(1));
          d.crease.setAttribute('opacity', (0.6 * (1 - c)).toFixed(2));
        }
        px = nx; py = ny; lastTheta = theta; lastLen = d.len[s];
      }
      // Nails show once the fingertip has turned past side-on
      var back = Math.max(0, -Math.cos(lastTheta));
      d.nail.setAttribute('cx', px.toFixed(1)); d.nail.setAttribute('cy', (py + dy * 3).toFixed(1));
      d.nail.setAttribute('rx', (d.w * 0.3).toFixed(1)); d.nail.setAttribute('ry', (lastLen * 0.28 * back + 1).toFixed(1));
      d.nail.setAttribute('opacity', d.thumb ? 0 : Math.min(1, back * 1.6).toFixed(2));
    });
  }

  var hand = wrap.querySelector('.hand');
  if (hand) hand.insertAdjacentElement('afterend', svg); else wrap.appendChild(svg);
  draw();

  // ---------- Targets ----------
  var depth = -1;            // 0 at the top of the hand, 1 at the bottom, -1 = nobody near
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function fromY(clientY) {
    var r = wrap.getBoundingClientRect();
    return (clientY - r.top) / Math.max(1, r.height);
  }
  function setTargets() {
    digits.forEach(function (d) {
      var open = depth < 0 ? 0 : Math.max(0, Math.min(1, (depth - 0.12 - d.order * 0.1) / 0.14));
      d.target = 1 - open;
    });
  }

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse' && !finePointer) return;
    var r = wrap.getBoundingClientRect();
    var mid = Math.abs(e.clientX - window.innerWidth / 2) < window.innerWidth * 0.22;
    var t = fromY(e.clientY);
    var near = mid && r.bottom > 0 && r.top < window.innerHeight && t > -0.15;
    depth = near ? Math.max(0, t) : -1;
    setTargets();
  }, { passive: true });
  document.addEventListener('pointerleave', function () { depth = -1; setTargets(); });
  window.addEventListener('blur', function () { depth = -1; setTargets(); });

  // Phones: drag over the hand, or tilt the phone towards you
  wrap.addEventListener('touchmove', function (e) {
    var t = e.touches[0]; if (!t) return;
    depth = Math.max(0, fromY(t.clientY)); setTargets();
  }, { passive: true });
  wrap.addEventListener('touchend', function () { depth = -1; setTargets(); });
  var tiltAsked = false;
  wrap.addEventListener('touchstart', function () {
    if (tiltAsked) return; tiltAsked = true;
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().catch(function () {});
    }
  }, { passive: true });
  if (!finePointer) window.addEventListener('deviceorientation', function (e) {
    if (e.beta == null) return;
    var r = wrap.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return;
    // Upright phone (beta about 70) keeps the hand curled; tipping it back opens it
    depth = Math.max(-1, Math.min(1, (70 - e.beta) / 45));
    if (depth < 0.05) depth = -1;
    setTargets();
  });

  // ---------- Springs ----------
  var t0 = performance.now();
  function step(now) {
    var idle = (now - t0) / 1000;
    digits.forEach(function (d, i) {
      var target = d.target;
      if (depth < 0) target = 1 - 0.06 * (0.5 + 0.5 * Math.sin(idle * 1.3 + i * 0.9)); // breathing while curled
      if (reduce) { d.curl = target; d.vel = 0; return; }
      d.vel += (target - d.curl) * 0.11;
      d.vel *= 0.8;
      d.curl += d.vel;
      if (d.curl < -0.12) { d.curl = -0.12; d.vel = 0; }
      if (d.curl > 1.08) { d.curl = 1.08; d.vel = 0; }
    });
    draw();
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);

  // For the test script
  window.__boloHand = {
    set: function (curls) { curls.forEach(function (c, i) { digits[i].curl = c; digits[i].vel = 0; }); draw(); },
    depth: function (v) { depth = v; setTargets(); return digits.map(function (d) { return d.target; }); },
    svg: svg
  };
})();
