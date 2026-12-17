/* TD-04 Bolo (teardown remix): motion and interaction.
   three.js r159 for the cork coaster, GSAP 3.13 + ScrollTrigger + SplitText, Lenis smooth scroll. All free.
   The original runs a custom WebGL engine (Houdini camera paths, Gaussian splats, a rigged hand).
   Here one procedural coaster follows scroll keyframes set by .pose markers in the HTML.
   Anything hidden before it animates is hidden here in JS, so the page still reads if scripts fail. */
(function () {
  'use strict';

  var root = document.documentElement;
  var body = document.body;
  root.classList.add('js');
  var hasGsap = typeof window.gsap !== 'undefined';
  var hasST = hasGsap && typeof window.ScrollTrigger !== 'undefined';
  var hasSplit = hasGsap && typeof window.SplitText !== 'undefined';
  var mm = function (q) { return !!(window.matchMedia && window.matchMedia(q).matches); };
  var reduce = mm('(prefers-reduced-motion: reduce)');
  var finePointer = mm('(hover: hover)');
  var isDesk = function () { return window.innerWidth > 760; };
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var smooth = function (t) { return t * t * (3 - 2 * t); };

  if (hasST) gsap.registerPlugin.apply(gsap, [ScrollTrigger].concat(hasSplit ? [SplitText] : []));

  /* ---------- Image and video slots: drop files into images/ and they show ---------- */
  $$('.ph[data-img]').forEach(function (el) {
    var src = 'images/' + el.getAttribute('data-img') + '.' + (el.getAttribute('data-ext') || 'jpg');
    var img = new Image();
    img.onload = function () { el.style.backgroundImage = 'url("' + src + '")'; el.classList.add('has-img'); };
    img.src = src;
  });
  $$('[data-video]').forEach(function (el) {
    var v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = !reduce; v.preload = 'metadata';
    v.addEventListener('loadeddata', function () { el.appendChild(v); el.classList.add('has-img'); });
    v.src = 'images/' + el.getAttribute('data-video') + '.mp4';
  });

  /* ---------- Smooth scroll ---------- */
  var lenis = null;
  if (typeof window.Lenis !== 'undefined' && !reduce) {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    if (hasGsap) {
      if (hasST) lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    } else {
      (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(0);
    }
  }
  function scrollToEl(target) {
    if (!target) return;
    if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.4 });
    else target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }
  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (id.length < 2) return;
      var t = document.getElementById(id.slice(1));
      if (!t) return;
      e.preventDefault();
      closeMenu();
      scrollToEl(t);
    });
  });

  /* ---------- Header, nav, scrollbar tab ---------- */
  var tab = $('.tab'), thumb = $('.tab-thumb');
  var navLinks = $$('.nav a[data-sec]');
  var secs = navLinks.map(function (a) { return document.getElementById(a.getAttribute('data-sec')); });
  function onScrollState() {
    var y = window.scrollY || window.pageYOffset || 0;
    body.classList.toggle('is-scrolled', y > 60);
    var max = Math.max(1, root.scrollHeight - window.innerHeight);
    if (thumb && tab) {
      var room = Math.max(0, tab.clientHeight - thumb.clientHeight);
      thumb.style.transform = 'translateY(' + (clamp(y / max, 0, 1) * room).toFixed(1) + 'px)';
    }
    var cur = 0;
    secs.forEach(function (s, i) { if (s && s.getBoundingClientRect().top < window.innerHeight * 0.4) cur = i; });
    navLinks.forEach(function (a, i) { a.classList.toggle('on', i === cur); });
  }
  window.addEventListener('scroll', onScrollState, { passive: true });
  onScrollState();
  if (tab) tab.addEventListener('click', function () { scrollToEl(document.getElementById('model')); });

  // Letters roll on hover: each link gets two stacked copies of its label
  $$('.roll').forEach(function (a) {
    var t = a.textContent;
    a.setAttribute('aria-label', t);
    a.innerHTML = '<span class="rl" aria-hidden="true"><span>' + t + '</span><span>' + t + '</span></span>';
  });
  // The page dims behind the nav while it's hovered
  var dim = document.createElement('div');
  dim.className = 'dim-layer';
  body.appendChild(dim);
  var nav = $('.nav');
  if (nav && finePointer) {
    nav.addEventListener('mouseenter', function () { body.classList.add('nav-hover'); });
    nav.addEventListener('mouseleave', function () { body.classList.remove('nav-hover'); });
  }

  var menuBtn = $('.menu-btn'), mnav = $('.mnav');
  function closeMenu() {
    if (!body.classList.contains('menu-open')) return;
    body.classList.remove('menu-open');
    if (menuBtn) { menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.textContent = 'Menu'; }
    if (mnav) mnav.setAttribute('aria-hidden', 'true');
    if (lenis) lenis.start();
  }
  if (menuBtn) menuBtn.addEventListener('click', function () {
    if (body.classList.contains('menu-open')) { closeMenu(); return; }
    body.classList.add('menu-open');
    menuBtn.setAttribute('aria-expanded', 'true'); menuBtn.textContent = 'Close';
    if (mnav) mnav.setAttribute('aria-hidden', 'false');
    if (lenis) lenis.stop();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeMenu(); closeModal(); } });

  /* ---------- Pointer ---------- */
  var mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, nx: 0, ny: 0, active: false };
  window.addEventListener('pointermove', function (e) {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true;
    mouse.nx = e.clientX / window.innerWidth * 2 - 1; mouse.ny = e.clientY / window.innerHeight * 2 - 1;
  }, { passive: true });

  // Label cursor over a few interactive pieces
  var cur = null, curX = 0, curY = 0;
  if (finePointer) {
    cur = document.createElement('div');
    cur.className = 'cur'; cur.setAttribute('aria-hidden', 'true');
    body.appendChild(cur);
    var labels = { vid: 'Play', scope: 'Drag', 'hand-wrap': 'Hi' };
    $$('[data-cursor]').forEach(function (el) {
      var cls = Object.keys(labels).filter(function (k) { return el.classList.contains(k); })[0];
      el.addEventListener('mouseenter', function () { cur.textContent = labels[cls] || ''; cur.classList.add('on'); });
      el.addEventListener('mouseleave', function () { cur.classList.remove('on'); });
    });
  }

  /* ---------- three.js: the sheesham coaster ---------- */
  var gl = initGL();

  function corkTexture(size, bump) {
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var x = c.getContext('2d');
    if (!x || !x.fillRect) return null;
    x.fillStyle = bump ? '#808080' : '#8b4a2b';
    x.fillRect(0, 0, size, size);
    // Cork is lots of small granules: random dark and light flecks
    for (var i = 0; i < size * 30; i++) {
      var r = Math.random() * size * 0.006 + 0.5;
      var l = Math.random();
      x.fillStyle = bump
        ? 'rgba(' + (l > 0.5 ? '255,255,255' : '0,0,0') + ',' + (0.15 + Math.random() * 0.3) + ')'
        : (l > 0.62 ? 'rgba(196,120,78,' : l > 0.3 ? 'rgba(92,44,22,' : 'rgba(50,22,10,') + (0.25 + Math.random() * 0.45) + ')';
      x.beginPath();
      x.ellipse(Math.random() * size, Math.random() * size, r, r * (0.6 + Math.random() * 0.8), Math.random() * Math.PI, 0, Math.PI * 2);
      x.fill();
    }
    if (!bump) {
      // Faint debossed ring and wordmark, like a branded coaster
      x.strokeStyle = 'rgba(40,16,6,.4)'; x.lineWidth = size * 0.006;
      x.beginPath(); x.arc(size / 2, size / 2, size * 0.36, 0, Math.PI * 2); x.stroke();
      x.fillStyle = 'rgba(40,16,6,.36)';
      x.font = '600 ' + Math.round(size * 0.07) + 'px "Sora", sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('BOLO', size / 2, size / 2);
    }
    return c;
  }

  function coasterGeometry() {
    // Profile from the centre of the top face, out over a raised rim, down the side and back under
    var P = THREE.Vector2, pts = [
      new P(0.001, 0.05), new P(0.84, 0.05), new P(0.87, 0.062), new P(0.9, 0.07), new P(0.97, 0.07),
      new P(0.995, 0.06), new P(1, 0.03), new P(1, -0.04), new P(0.99, -0.06), new P(0.97, -0.065), new P(0.001, -0.065)
    ];
    var g = new THREE.LatheGeometry(pts, 96);
    // Planar UVs from above so the cork grain reads on the face
    var pos = g.attributes.position, uv = g.attributes.uv;
    for (var i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) * 0.5 + 0.5, pos.getZ(i) * 0.5 + 0.5);
    uv.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }

  function initGL() {
    var canvas = $('#gl');
    if (!canvas || typeof window.THREE === 'undefined') { if (canvas) canvas.remove(); return null; }
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { canvas.remove(); return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    camera.position.set(0, 0, 6);
    var halfH = Math.tan(15 * Math.PI / 180) * 6;

    scene.add(new THREE.HemisphereLight(0xfff1de, 0x14302a, 1.4));
    var key = new THREE.DirectionalLight(0xffe2bf, 2.6); key.position.set(3, 4, 5); scene.add(key);
    var rim = new THREE.DirectionalLight(0xff6a4d, 1.2); rim.position.set(-4, -2, -3); scene.add(rim);

    var mapC = corkTexture(1024, false), bumpC = corkTexture(512, true);
    var mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0, transparent: true });
    if (mapC) { mat.map = new THREE.CanvasTexture(mapC); if ('SRGBColorSpace' in THREE) mat.map.colorSpace = THREE.SRGBColorSpace; }
    if (bumpC) { mat.bumpMap = new THREE.CanvasTexture(bumpC); mat.bumpScale = 0.015; }
    var geo = coasterGeometry();

    // Up to three coasters; the picker stacks them
    var group = new THREE.Group(); scene.add(group);
    var spin = new THREE.Group(); group.add(spin);
    var stack = [0, 1, 2].map(function (i) {
      var m = new THREE.Mesh(geo, mat);
      m.position.y = i * 0.14; m.visible = i === 0; m.userData.k = i === 0 ? 1 : 0;
      spin.add(m); return m;
    });

    function resize() {
      var w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', resize);
    resize();

    // Pose keyframes, read from markers in the page
    var poses = [];
    var keys = ['x', 'y', 's', 'rx', 'ry', 'rz', 'o'];
    function readPoses() {
      var sy = window.scrollY || 0;
      poses = $$('.pose').map(function (el) {
        var p = {};
        try { p = JSON.parse(el.getAttribute('data-pose')); } catch (e) {}
        p.at = el.getBoundingClientRect().top + sy;
        p.spin = p.spin ? 1 : 0; p.stack = p.stack ? 1 : 0;
        return p;
      }).sort(function (a, b) { return a.at - b.at; });
    }
    readPoses();
    window.addEventListener('load', readPoses);
    if (hasST) ScrollTrigger.addEventListener('refresh', readPoses);

    function target() {
      var y = window.scrollY || 0;
      if (!poses.length) return null;
      if (y <= poses[0].at) return poses[0];
      var last = poses[poses.length - 1];
      if (y >= last.at) return last;
      for (var i = 0; i < poses.length - 1; i++) {
        var a = poses[i], b = poses[i + 1];
        if (y >= a.at && y < b.at) {
          var t = smooth((y - a.at) / Math.max(1, b.at - a.at)), o = {};
          keys.forEach(function (k) { o[k] = lerp(a[k] || 0, b[k] || 0, t); });
          o.spin = t < 0.5 ? a.spin : b.spin; o.stack = a.stack || b.stack;
          return o;
        }
      }
      return last;
    }

    var now = { x: 0, y: 0, s: 0.4, rx: 90, ry: 0, rz: 0, o: 1 };
    var spinAngle = 0, stackN = 1, last = 0;
    var D = Math.PI / 180;
    function frame(t) {
      var dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
      var tg = target();
      if (!tg) return;
      var k = reduce ? 1 : 1 - Math.pow(0.0015, dt);
      keys.forEach(function (key) { now[key] = lerp(now[key], tg[key] || 0, k); });
      var halfW = halfH * camera.aspect;
      group.position.set(now.x * halfW, now.y * halfH, 0);
      group.scale.setScalar(Math.max(0.0001, now.s * halfH));
      // A little tilt toward the pointer, like the original
      var tilt = reduce ? 0 : 6;
      group.rotation.set((now.rx + mouse.ny * tilt) * D, (now.ry + mouse.nx * tilt) * D, now.rz * D, 'XYZ');
      if (tg.spin && !reduce) spinAngle += dt * 0.6;
      spin.rotation.y = spinAngle;
      var n = tg.stack ? stackN : 1;
      stack.forEach(function (m, i) {
        m.userData.k = lerp(m.userData.k, i < n ? 1 : 0, reduce ? 1 : 1 - Math.pow(0.002, dt));
        m.visible = m.userData.k > 0.02;
        m.position.y = i * 0.14 * m.userData.k + (1 - m.userData.k) * 0.6 * i;
        m.scale.setScalar(Math.max(0.0001, m.userData.k));
      });
      // Centre a stack on its middle so it grows up and down
      spin.position.y = -0.07 * (stack.filter(function (m) { return m.visible; }).length - 1);
      mat.opacity = clamp(now.o, 0, 1);
      group.visible = now.o > 0.01;
      if (group.visible) renderer.render(scene, camera);
      else renderer.clear();
    }
    if (hasGsap) gsap.ticker.add(function () { frame(performance.now()); });
    else (function loop(t) { frame(t); requestAnimationFrame(loop); })(0);

    return { setStack: function (n) { stackN = n; }, readPoses: readPoses };
  }

  /* ---------- Loader: once per session, at most 3 s, Skip, none under reduced motion ---------- */
  var ld = $('.ld');
  var seen = false;
  try { seen = sessionStorage.getItem('oz-intro') === '1'; sessionStorage.setItem('oz-intro', '1'); } catch (e) {}
  var started = false, ringsFrom = null;
  function startPage() {
    if (started) return; started = true;
    if (ld && ld.parentNode) ld.parentNode.removeChild(ld);
    ld = null;
    if (lenis) lenis.start();
    heroIn();
  }
  if (!ld || seen || reduce) startPage();
  else {
    if (lenis) lenis.stop();
    var fills = $$('.ld-fill', ld), pct = $('.ld-pct', ld), t0 = performance.now(), DUR = 2200, done = false;
    var finish = function () {
      if (done) return; done = true;
      // Remember where the two loader rings are, so they can stretch into the Os of BOLO
      ringsFrom = fills.map(function (f) { var r = f.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
      if (ld) { ld.style.opacity = '0'; setTimeout(startPage, 500); } else startPage();
    };
    (function tick(t) {
      if (done) return;
      var p = clamp(((t || performance.now()) - t0) / DUR, 0, 1);
      var e = 1 - Math.pow(1 - p, 3);
      fills.forEach(function (f, i) { f.style.strokeDasharray = clamp(e * 1.15 - i * 0.15, 0, 1).toFixed(3) + ' 1'; });
      if (pct) pct.textContent = Math.round(e * 100);
      if (p >= 1) finish(); else requestAnimationFrame(tick);
    })();
    $('.ld-skip', ld).addEventListener('click', finish);
    setTimeout(finish, 2900); // failsafe: never longer than 3 s
  }

  /* ---------- Hero ---------- */
  var hero = $('.hero');
  var props = $$('.prop').map(function (el) {
    return { el: el, x: +el.dataset.x, y: +el.dataset.y, r: +el.dataset.r, ox: 0, oy: 0, vx: 0, vy: 0, or: 0, vr: 0 };
  });
  function placeProps() {
    var w = hero.clientWidth || window.innerWidth, h = hero.clientHeight || window.innerHeight;
    props.forEach(function (p) {
      p.bx = p.x / 100 * w; p.by = p.y / 100 * h;
      p.el.style.transform = 'translate(' + (p.bx + p.ox).toFixed(1) + 'px,' + (p.by + p.oy).toFixed(1) + 'px) rotate(' + (p.r + p.or).toFixed(2) + 'deg)';
    });
  }
  if (hero) { placeProps(); window.addEventListener('resize', placeProps); }

  function heroIn() {
    if (!hasGsap || reduce || !hero) return;
    var word = $('.hero-word');
    if (hasSplit && word) {
      var sp = new SplitText(word, { type: 'chars' });
      // The loader's two rings stretch into the two Os of the word, then hand over to the letters
      var os = sp.chars.filter(function (c) { return c.textContent === 'O'; }).slice(0, 2);
      var useRings = !!(ringsFrom && ringsFrom.length >= 2 && os.length >= 2);
      var rest = useRings ? sp.chars.filter(function (c) { return os.indexOf(c) < 0; }) : sp.chars;
      gsap.from(rest, { yPercent: 60, opacity: 0, filter: 'blur(10px)', duration: 1.1, stagger: 0.06, ease: 'expo.out' });
      if (useRings) {
        os.forEach(function (o, i) {
          var from = ringsFrom[i], ring = document.createElement('i');
          ring.className = 'o-ring';
          document.body.appendChild(ring);
          gsap.set(o, { opacity: 0 });
          var to = o.getBoundingClientRect(), inset = to.width * 0.08;
          gsap.timeline({ onComplete: function () { ring.remove(); } })
            .fromTo(ring, { left: from.x, top: from.y, width: from.w, height: from.h, borderWidth: 3 },
              { left: to.left + inset, top: to.top + to.height * 0.12, width: to.width - inset * 2, height: to.height * 0.76, borderWidth: to.width * 0.17, duration: 0.9, delay: i * 0.08, ease: 'expo.inOut' })
            .to(o, { opacity: 1, duration: 0.2 }, '-=0.15')
            .to(ring, { opacity: 0, duration: 0.2 }, '<');
        });
      }
    }
    gsap.from(['.hero-top .lab', '.hero-p'], { y: 20, opacity: 0, duration: 0.9, stagger: 0.1, delay: 0.25, ease: 'power3.out' });
    gsap.from('.frost', { y: 40, opacity: 0, duration: 1, delay: 0.35, ease: 'expo.out' });
    gsap.from('.vid', { y: 40, opacity: 0, duration: 1, delay: 0.45, ease: 'expo.out' });
    // Desk props fly in from off the edges, then settle
    props.forEach(function (p, i) {
      var o = { ox: (p.x < 50 ? -1 : 1) * window.innerWidth * 0.6, oy: (p.y < 50 ? -1 : 1) * 200, or: (i % 2 ? 90 : -90) };
      p.ox = o.ox; p.oy = o.oy; p.or = o.or;
      gsap.to(p, { ox: 0, oy: 0, or: 0, duration: 1.4, delay: 0.15 + i * 0.07, ease: 'expo.out' });
    });
  }

  // Cursor pushes the props; a spring pulls them home and they wobble
  if (hero && props.length) {
    var heroOn = true;
    (function physics() {
      heroOn = (window.scrollY || 0) < window.innerHeight * 1.1;
      if (heroOn) {
        var r = hero.getBoundingClientRect();
        props.forEach(function (p) {
          if (finePointer && mouse.active && !reduce) {
            var cx = r.left + p.bx + p.ox + p.el.offsetWidth / 2, cy = r.top + p.by + p.oy + p.el.offsetHeight / 2;
            var dx = cx - mouse.x, dy = cy - mouse.y, d = Math.sqrt(dx * dx + dy * dy) || 1, R = 170;
            if (d < R) { var f = (1 - d / R) * 2.2; p.vx += dx / d * f; p.vy += dy / d * f; p.vr += (dx > 0 ? 1 : -1) * f * 0.6; }
          }
          p.vx += -p.ox * 0.03; p.vy += -p.oy * 0.03; p.vr += -p.or * 0.04;
          p.vx *= 0.86; p.vy *= 0.86; p.vr *= 0.84;
          p.ox += p.vx; p.oy += p.vy; p.or += p.vr;
        });
        placeProps();
      }
      requestAnimationFrame(physics);
    })();
  }

  /* ---------- Video modal ---------- */
  var modal = $('.vmodal'), lastFocus = null, mVideo = null;
  function openModal() {
    if (!modal) return;
    lastFocus = document.activeElement;
    modal.hidden = false;
    if (lenis) lenis.stop();
    var box = $('.vmodal-box', modal);
    if (!mVideo) {
      var v = document.createElement('video');
      v.controls = true; v.playsInline = true; v.preload = 'metadata';
      v.addEventListener('loadeddata', function () { box.innerHTML = ''; box.appendChild(v); mVideo = v; if (!modal.hidden) v.play(); });
      v.src = 'images/founder.mp4';
    } else mVideo.play();
    $('.vmodal-x', modal).focus();
  }
  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    if (mVideo) mVideo.pause();
    if (lenis) lenis.start();
    if (lastFocus) lastFocus.focus();
  }
  var vidBtn = $('.vid');
  if (vidBtn) vidBtn.addEventListener('click', openModal);
  if (modal) {
    $('.vmodal-x', modal).addEventListener('click', closeModal);
    modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
  }

  /* ---------- AI section: the six-finger hand lives in js/hand.js ---------- */

  /* ---------- Wall photo frames ---------- */
  var bikini = $('.fr-bikini');
  if (bikini) $('.prompt', bikini).addEventListener('submit', function () {
    bikini.classList.add('sent');
    var b = $('.prompt .pill', bikini); b.textContent = 'Sent'; b.disabled = true;
  });
  var odo = $('.odo-col');
  if (odo && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { odo.style.transform = 'translateY(-75%)'; io.disconnect(); } });
    }, { threshold: 0.4 });
    io.observe(odo);
  }

  /* ---------- Smart flip encryption ---------- */
  var enc = $('.enc'), coin = $('.coin'), msgIn = $('#msg'), msgOut = $('.coin-msg'), encBtn = $('.enc-btn');
  if (enc && coin && encBtn) {
    var hidden = false;
    var set = function (ry, rz) { coin.style.transform = 'rotateX(18deg) rotateY(' + ry + 'deg) rotateZ(' + rz + 'deg)'; };
    msgIn.addEventListener('input', function () { msgOut.textContent = msgIn.value.trim().toUpperCase() || 'BOLO'; });
    encBtn.setAttribute('aria-label', 'Encode message');
    encBtn.addEventListener('click', function () {
      hidden = !hidden;
      var rz = Math.round(Math.random() * 50 - 25);
      // Encoding flips the message face down; decoding flips it back up
      set(hidden ? 360 : 180, hidden ? rz : 0);
      enc.classList.toggle('flipped', hidden);
      encBtn.setAttribute('aria-label', hidden ? 'Decode message' : 'Encode message');
      msgIn.disabled = hidden;
    });
  }

  /* ---------- Grip: microscope lens on a spring, shake it for a water bear ---------- */
  var scope = $('.scope'), fval = scope && $('.scope-f b', scope), tex = scope && $('.scope-tex', scope), bears = $('.bears');
  if (scope) {
    var s = { x: 0, y: 0, vx: 0, vy: 0, drag: false, px: 0, py: 0, sx: 0, sy: 0 };
    var flips = [], lastDir = 0, bearOut = 0;
    var noteDir = function (dx) {
      var dir = dx > 3 ? 1 : dx < -3 ? -1 : 0;
      if (dir && dir !== lastDir) { if (lastDir) flips.push(performance.now()); lastDir = dir; }
      var n = performance.now();
      flips = flips.filter(function (t) { return n - t < 700; });
      if (flips.length >= 4 && n - bearOut > 2500) { bearOut = n; flips = []; spawnBears(); }
    };
    scope.addEventListener('pointerdown', function (e) {
      s.drag = true; s.px = e.clientX; s.py = e.clientY; s.sx = s.x; s.sy = s.y;
      if (scope.setPointerCapture) scope.setPointerCapture(e.pointerId);
    });
    scope.addEventListener('pointermove', function (e) {
      if (!s.drag) return;
      var nx = s.sx + e.clientX - s.px, ny = s.sy + e.clientY - s.py;
      noteDir(nx - s.x);
      s.vx = nx - s.x; s.vy = ny - s.y; s.x = nx; s.y = ny;
    });
    var release = function () { s.drag = false; };
    scope.addEventListener('pointerup', release);
    scope.addEventListener('pointercancel', release);
    scope.addEventListener('keydown', function (e) {
      var step = 40, m = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!m) return;
      e.preventDefault();
      s.vx += m[0] * 0.5; s.vy += m[1] * 0.5;
      noteDir(m[0]);
    });
    (function scopeLoop() {
      if (!s.drag) { s.vx += -s.x * 0.08; s.vy += -s.y * 0.08; s.vx *= 0.8; s.vy *= 0.8; s.x += s.vx; s.y += s.vy; }
      scope.style.transform = 'translate(' + s.x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px)';
      if (tex) tex.style.transform = 'scale(1.4) translate(' + (-s.x * 0.35).toFixed(1) + 'px,' + (-s.y * 0.35).toFixed(1) + 'px)';
      var dist = Math.sqrt(s.x * s.x + s.y * s.y);
      var fr = (0.8 + Math.min(0.13, dist / 400 * 0.13)).toFixed(2);
      if (fval && fval.textContent !== fr) { fval.textContent = fr; scope.setAttribute('aria-valuenow', fr); }
      requestAnimationFrame(scopeLoop);
    })();
  }
  function spawnBears() {
    if (!bears || !scope) return;
    var gr = bears.getBoundingClientRect(), sr = scope.getBoundingClientRect();
    var cx = sr.left - gr.left + sr.width / 2, cy = sr.top - gr.top + sr.height / 2;
    var big = makeBear(160);
    big.style.left = (cx - 80) + 'px'; big.style.top = (cy - 60) + 'px';
    if (hasGsap) gsap.timeline({ onComplete: function () { big.remove(); } })
      .fromTo(big, { scale: 0, rotate: -20 }, { scale: 1, rotate: 0, duration: 0.6, ease: 'back.out(2)' })
      .to(big, { y: -30, duration: 0.8, yoyo: true, repeat: 1, ease: 'sine.inOut' })
      .to(big, { scale: 0, opacity: 0, duration: 0.4 });
    else setTimeout(function () { big.remove(); }, 2000);
    for (var i = 0; i < 6; i++) (function (i) {
      var b = makeBear(30 + Math.random() * 30);
      var y = Math.random() * (gr.height - 60);
      b.style.left = '-80px'; b.style.top = y + 'px';
      if (hasGsap) gsap.to(b, { x: gr.width + 160, y: '+=' + (Math.random() * 80 - 40), duration: 5 + Math.random() * 4, delay: i * 0.35, ease: 'none', onComplete: function () { b.remove(); } });
      else b.remove();
    })(i);
  }
  function makeBear(w) {
    var d = document.createElement('div');
    d.className = 'bear';
    d.style.width = w + 'px'; d.style.height = (w * 0.75) + 'px';
    d.innerHTML = '<svg width="100%" height="100%"><use href="#bear"/></svg>';
    bears.appendChild(d);
    return d;
  }

  /* ---------- Model picker ---------- */
  var picks = $$('.pick-btns .pill');
  var names = ['BOLO', 'BOLO Pro', 'BOLO Pro Max'];
  var descs = [
    'The original. Refined until it feels inevitable. Lifts just enough, grips just right, and quietly disappears under your chai like it was never there.',
    'A little more presence. Double the sheesham, double the confidence, and still no plot lost.',
    'Maximum stack for maximum unnecessary satisfaction. A bold little pedestal for your glass and a quiet flex for the whole office.'
  ];
  picks.forEach(function (b) {
    b.addEventListener('click', function () {
      var n = +b.dataset.n;
      picks.forEach(function (o) { var on = o === b; o.classList.toggle('on', on); o.setAttribute('aria-checked', on ? 'true' : 'false'); });
      $('.pick-name').textContent = names[n - 1];
      $('.pick-desc').textContent = descs[n - 1];
      $$('.pick-rows [data-v]').forEach(function (r) { r.textContent = r.dataset.v.split('|')[n - 1]; });
      if (hasGsap && !reduce) gsap.fromTo('.pick-info > *', { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.05, ease: 'power3.out' });
      if (gl) gl.setStack(n);
    });
  });
  // Arrow keys move between the three options, as a radio group should
  var pickGroup = $('.pick-btns');
  if (pickGroup) pickGroup.addEventListener('keydown', function (e) {
    var i = picks.indexOf(document.activeElement);
    if (i < 0) return;
    var d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    var nb = picks[(i + d + picks.length) % picks.length]; nb.focus(); nb.click();
  });

  /* ---------- Footer ---------- */
  var copy = $('.copy');
  if (copy) copy.addEventListener('click', function () {
    var ok = function () { copy.textContent = 'Copied'; copy.classList.add('done'); setTimeout(function () { copy.textContent = 'Copy URL'; copy.classList.remove('done'); }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.href).then(ok, ok);
    else ok();
  });
  var news = $('.news');
  if (news) news.addEventListener('submit', function () { $('.news-msg', news).textContent = 'This is a study build. Nothing was sent.'; });

  // Coffee beans flowing round a spiral; the pointer pushes them aside
  var beansC = $('.beans');
  if (beansC && beansC.getContext) {
    var bx = beansC.getContext('2d');
    var foot = $('.foot'), beans = [], beansOn = false, BW = 0, BH = 0;
    var sizeBeans = function () {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      BW = foot.clientWidth || window.innerWidth; BH = foot.clientHeight || window.innerHeight;
      beansC.width = BW * dpr; beansC.height = BH * dpr;
      if (bx && bx.setTransform) bx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    sizeBeans(); window.addEventListener('resize', sizeBeans);
    for (var i = 0; i < 140; i++) beans.push({ t: Math.random(), sp: 0.00025 + Math.random() * 0.00035, j: Math.random() * 2 - 1, ox: 0, oy: 0, vx: 0, vy: 0, rot: Math.random() * 6.28, sz: 7 + Math.random() * 5 });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { beansOn = en[0].isIntersecting; }).observe(foot);
    else beansOn = true;
    (function beanLoop() {
      if (beansOn && bx && bx.clearRect) {
        bx.clearRect(0, 0, BW, BH);
        var fr = foot.getBoundingClientRect(), cx = BW * 0.72, cy = BH * 0.55, maxR = Math.max(BW, BH) * 0.55;
        beans.forEach(function (b) {
          if (!reduce) b.t += b.sp;
          if (b.t > 1) b.t -= 1;
          var th = b.t * Math.PI * 10, rad = maxR * (1 - b.t) + b.j * 18;
          var x = cx + Math.cos(th) * rad, y = cy + Math.sin(th) * rad * 0.62;
          if (finePointer && mouse.active) {
            var dx = x + b.ox - (mouse.x - fr.left), dy = y + b.oy - (mouse.y - fr.top), d = Math.sqrt(dx * dx + dy * dy) || 1;
            if (d < 120) { var f = (1 - d / 120) * 3; b.vx += dx / d * f; b.vy += dy / d * f; }
          }
          b.vx += -b.ox * 0.04; b.vy += -b.oy * 0.04; b.vx *= 0.86; b.vy *= 0.86; b.ox += b.vx; b.oy += b.vy;
          var a = th + b.rot;
          bx.save(); bx.translate(x + b.ox, y + b.oy); bx.rotate(a);
          bx.globalAlpha = 0.25 + 0.75 * Math.min(1, (1 - b.t) * 3);
          bx.fillStyle = '#7d9440';
          bx.beginPath(); bx.ellipse(0, 0, b.sz, b.sz * 0.68, 0, 0, Math.PI * 2); bx.fill();
          bx.strokeStyle = '#3e4d1c'; bx.lineWidth = 1.4;
          bx.beginPath(); bx.moveTo(-b.sz * 0.8, 0); bx.quadraticCurveTo(0, b.sz * 0.25, b.sz * 0.8, 0); bx.stroke();
          bx.restore();
        });
      }
      requestAnimationFrame(beanLoop);
    })();
  }

  /* ---------- Scroll-driven scenes (GSAP) ---------- */
  if (!hasST) return;

  // Heading characters de-blur in sequence, scrubbed by scroll
  var stickySel = '.intro,.ai,.wear,.wall,.desk';
  $$('.blur-h').forEach(function (h) {
    if (reduce) return;
    var parts = hasSplit ? new SplitText(h, { type: 'chars' }).chars : [h];
    var sec = h.closest(stickySel);
    gsap.fromTo(parts, { opacity: 0, filter: 'blur(14px)' }, {
      opacity: 1, filter: 'blur(0px)', stagger: 0.05, ease: 'none',
      scrollTrigger: { trigger: sec || h, start: sec ? 'top 70%' : 'top 88%', end: sec ? 'top 5%' : 'top 45%', scrub: 0.6 }
    });
  });

  // Paragraph lines slide up through a mask
  $$('.lines').forEach(function (p) {
    if (reduce) return;
    var spans = $$(':scope > span', p);
    if (!spans.length) return;
    var inners = spans.map(function (s) {
      s.classList.add('ln');
      var i = document.createElement('span'); i.className = 'ln-in';
      while (s.firstChild) i.appendChild(s.firstChild);
      s.appendChild(i);
      return i;
    });
    var sec = p.closest(stickySel);
    gsap.from(inners, { yPercent: 110, duration: 0.9, stagger: 0.08, ease: 'expo.out',
      scrollTrigger: { trigger: sec || p, start: sec ? 'top 40%' : 'top 88%', toggleActions: 'play none none reverse' } });
  });
  $$('.lab').forEach(function (l) {
    if (reduce || l.closest('.hero')) return;
    gsap.from(l, { y: 14, opacity: 0, duration: 0.7, ease: 'power3.out', scrollTrigger: { trigger: l, start: 'top 92%' } });
  });

  // AI: the hand rises, the rainbow edge glows while the hand is up
  var ai = $('.ai'), rainbow = $('.rainbow');
  if (ai && !reduce) {
    gsap.set('.hand-wrap', { xPercent: -50, yPercent: 60 });
    gsap.timeline({ scrollTrigger: { trigger: ai, start: 'top top', end: 'bottom bottom', scrub: 0.8 } })
      .to('.hand-wrap', { yPercent: 0, ease: 'power2.out', duration: 0.5 }, 0)
      // The rainbow starts at the right edge, by the scrollbar, and spreads round the frame
      .fromTo(rainbow, { opacity: 0, clipPath: 'inset(0% 0% 0% 100%)' }, { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)', duration: 0.25, ease: 'none' }, 0.15)
      .to(rainbow, { opacity: 0, duration: 0.15 }, 0.85)
      .from(['.ai-try', '.ai-joke', '.ai-foot'], { opacity: 0, y: 30, stagger: 0.05, duration: 0.2 }, 0.3);
  }

  // Wearable: viewfinder, wrapper seals the coaster then tears, the big word slides in, a flash
  var wear = $('.wear');
  if (wear && !reduce) {
    gsap.timeline({ scrollTrigger: { trigger: wear, start: 'top top', end: 'bottom bottom', scrub: 0.8 } })
      .from('.wear .vf', { opacity: 0, scale: 1.25, duration: 0.15 }, 0)
      .to('.wrapper', { opacity: 1, scale: 1, duration: 0.15, ease: 'back.out(1.6)' }, 0.12)
      .to('.wr-l', { xPercent: -70, rotate: -10, opacity: 0, duration: 0.18 }, 0.4)
      .to('.wr-r', { xPercent: 70, rotate: 10, opacity: 0, duration: 0.18 }, 0.4)
      .from('.w-small', { opacity: 0, y: 20, duration: 0.1 }, 0.2)
      .from('.w-big', { xPercent: 55, opacity: 0, duration: 0.3, ease: 'power2.out' }, 0.32)
      .to('.flash', { opacity: 0.9, duration: 0.03 }, 0.9)
      .to('.flash', { opacity: 0, duration: 0.07 }, 0.93);
  }

  // Horizontal photo wall: the section is as tall as the track is wide
  var wall = $('.wall'), track = $('.wall-track');
  function wallDist() { return Math.max(0, track.scrollWidth - window.innerWidth); }
  if (wall && track) {
    ScrollTrigger.addEventListener('refreshInit', function () { wall.style.height = (wallDist() + window.innerHeight) + 'px'; });
    wall.style.height = (wallDist() + window.innerHeight) + 'px';
    gsap.to(track, { x: function () { return -wallDist(); }, ease: 'none',
      scrollTrigger: { trigger: wall, start: 'top top', end: 'bottom bottom', scrub: reduce ? true : 0.6, invalidateOnRefresh: true } });
  }

  // Feature desk: three stops, thermal sweep, then the sketch you can smear
  var desk = $('.desk');
  if (desk) {
    var feats = $$('.feat'), lift = $('.d-lift'), scale = $('.d-scale'), tdm = $('.d-tdm'), rope = $('.d-rope');
    var thermal = $('.desk-thermal'), sketch = $('.desk-sketch'), ropeN = $('.rope-n');
    var step = -1;
    ScrollTrigger.create({
      trigger: desk, start: 'top top', end: 'bottom bottom',
      onUpdate: function (st) {
        var p = st.progress, s = p < 1 / 3 ? 0 : p < 2 / 3 ? 1 : 2;
        if (s !== step) {
          step = s;
          feats.forEach(function (f, i) { f.classList.toggle('on', i === s); });
          lift.classList.toggle('on', s === 0);
          scale.classList.toggle('on', s === 1); tdm.classList.toggle('on', s === 1);
          rope.classList.toggle('on', s === 2);
        }
        // Thermal: a diagonal wipe from lower left to upper right across the middle stop
        var tp = clamp((p - 1 / 3) / (0.7 / 3), 0, 1), v = (tp * 210).toFixed(1);
        thermal.style.clipPath = 'polygon(0 100%, 0 ' + (100 - v) + '%, ' + v + '% 100%)';
        thermal.style.opacity = s === 2 ? '0' : '1';
        var sk = clamp((p - 2 / 3) * 6, 0, 1);
        sketch.style.opacity = sk.toFixed(2);
        var rp = clamp((p - 2 / 3) * 3, 0, 1);
        ropeN.textContent = (0.725 + rp * 0.275).toFixed(3);
      }
    });
    // The pointer drags the sketch layers a little behind it
    var sks = $$('.desk-sketch .sk'), skx = 0, sky = 0, skBlur = 0;
    if (finePointer && !reduce) (function skLoop() {
      if (step === 2) {
        var px = skx, py = sky;
        skx = lerp(skx, mouse.nx * 60, 0.06); sky = lerp(sky, mouse.ny * 60, 0.06);
        // Fast moves smear the drawing into a blur that settles when the pointer rests
        var sp = Math.sqrt((skx - px) * (skx - px) + (sky - py) * (sky - py));
        skBlur = lerp(skBlur, Math.min(7, sp * 2.2), 0.2);
        sketch.style.filter = skBlur > 0.15 ? 'blur(' + skBlur.toFixed(2) + 'px)' : '';
        sks.forEach(function (g, i) { var k = (i + 1) * 0.5; g.setAttribute('transform', 'translate(' + (skx * k).toFixed(1) + ',' + (sky * k).toFixed(1) + ')'); });
      }
      requestAnimationFrame(skLoop);
    })();
  }

  // Sustainability: the bark splits, the page turns cream, the numbers count up
  var sus = $('.sus');
  if (sus) {
    if (!reduce) gsap.timeline({ scrollTrigger: { trigger: '.sus-pin', start: 'top 70%', end: 'top -10%', scrub: 0.6 } })
      .to('.bark-t', { yPercent: -100, ease: 'power2.in' }, 0)
      .to('.bark-b', { yPercent: 100, ease: 'power2.in' }, 0)
      .from('.sus-word', { scale: 0.8, filter: 'blur(10px)', opacity: 0 }, 0.2);
    ScrollTrigger.create({ trigger: '.sus-pin', start: 'top 30%', end: 'max', onToggle: function (st) { sus.classList.toggle('light', st.isActive); } });
    $$('.count').forEach(function (c) {
      var to = +c.dataset.to, suf = c.dataset.suf || '', o = { v: 0 };
      if (reduce || !to) return;
      c.textContent = '0' + suf;
      gsap.to(o, { v: to, duration: 1.4, ease: 'power2.out', scrollTrigger: { trigger: c, start: 'top 90%' },
        onUpdate: function () { c.textContent = Math.round(o.v) + suf; } });
    });
    if (!reduce) gsap.from('.sc', { y: 60, opacity: 0, stagger: 0.08, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: '.sus-cards', start: 'top 85%' } });
  }

  // Reviews: cards move sideways with scroll; the photos drift inside their frames
  var revStrip = $('.rev-strip'), revTrack = $('.rev-track');
  if (revStrip && revTrack) {
    var cards = $$('.rc', revTrack);
    var revDist = function () { return Math.max(0, revTrack.scrollWidth - window.innerWidth); };
    gsap.to(revTrack, { x: function () { return -revDist(); }, ease: 'none',
      scrollTrigger: { trigger: revStrip, start: 'top top', end: 'bottom bottom', scrub: reduce ? true : 0.6, invalidateOnRefresh: true,
        onUpdate: function () {
          if (reduce) return;
          cards.forEach(function (c) {
            var r = c.getBoundingClientRect(), off = (r.left + r.width / 2 - window.innerWidth / 2) / window.innerWidth;
            var ph = c.querySelector('.rc-img .ph');
            if (ph) ph.style.transform = 'translateX(' + (off * -60).toFixed(1) + 'px) scale(1.15)';
          });
        } } });
  }

  // Bento and comparison table fade up
  if (!reduce) {
    gsap.from('.bt', { y: 50, opacity: 0, stagger: 0.06, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: '.bento', start: 'top 80%' } });
    gsap.from('.pick-word', { yPercent: 30, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.pick', start: 'top 70%' } });
    gsap.from('.cmp tr', { y: 20, opacity: 0, stagger: 0.04, duration: 0.6, ease: 'power3.out', scrollTrigger: { trigger: '.cmp', start: 'top 85%' } });
    gsap.from('.foot-h .lines-b', { y: 60, opacity: 0, stagger: 0.12, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.foot', start: 'top 70%' } });
  }

  window.addEventListener('load', function () { ScrollTrigger.refresh(); });
})();
