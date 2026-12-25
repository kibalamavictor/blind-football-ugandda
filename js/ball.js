/* The ball on the home page.
   It rolls to where you point, tap or press. Like a real blind football ball,
   it only makes a sound while it is moving. */
(function () {
  var hero = document.querySelector('.hero');
  var ball = document.getElementById('ball');
  var skin = ball.querySelector('g');
  var button = document.getElementById('hear');
  var label = document.getElementById('hear-label');
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var base = +getComputedStyle(document.querySelector('.shout')).getPropertyValue('--base');

  // Split the headline into letters so each one can get wider near the ball.
  var letters = [];
  document.querySelectorAll('.shout span').forEach(function (line) {
    var text = line.textContent;
    line.textContent = '';
    text.split('').forEach(function (c) {
      var el = document.createElement('i');
      el.textContent = c;
      line.appendChild(el);
      letters.push({ el: el, x: 0, y: 0, w: base });
    });
  });

  var W, H, R, x, y, vx = 0, vy = 0, tx, ty, turn = 0;
  var frame = 0, last = 0, sinceWave = 0, sinceClick = 0;
  var route = [], waitUntil = 0;

  function measure() {
    base = +getComputedStyle(document.querySelector('.shout')).getPropertyValue('--base');
    letters.forEach(function (l) { l.el.style.removeProperty('--w'); l.w = base; });
    var box = hero.getBoundingClientRect();
    W = box.width; H = box.height; R = ball.getBoundingClientRect().width / 2;
    letters.forEach(function (l) {
      var b = l.el.getBoundingClientRect();
      l.x = b.left - box.left + b.width / 2;
      l.y = b.top - box.top + b.height / 2;
    });
  }
  function rest() {
    var end = letters[letters.length - 1];
    return [Math.min(W - R * 1.6, end.x + R * 3.4), end.y];
  }
  function aim(px, py) {
    if (W === undefined) return; // still loading
    tx = Math.max(R, Math.min(W - R, px));
    ty = Math.max(R, Math.min(H - R - 14, py));
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
  }
  function draw() {
    ball.style.transform = 'translate(' + (x - R) + 'px,' + (y - R) + 'px)';
    skin.setAttribute('transform', 'rotate(' + turn + ' 50 50)');
    var reach = Math.max(W * 0.13, 90);
    letters.forEach(function (l) {
      var d = Math.hypot(l.x - x, (l.y - y) * 1.25) / reach;
      var w = Math.round(base + (150 - base) * Math.exp(-d * d));
      if (w !== l.w) { l.w = w; l.el.style.setProperty('--w', w); }
    });
  }
  function step(now) {
    var dt = Math.max(0.001, Math.min(0.04, (now - last) / 1000)); last = now;
    vx += ((tx - x) * 14 - vx * 6.5) * dt;
    vy += ((ty - y) * 14 - vy * 6.5) * dt;
    var dx = vx * dt, dy = vy * dt, moved = Math.hypot(dx, dy);
    x += dx; y += dy;
    x = Math.max(-R * 2, Math.min(W - R, x));
    turn += (dx + dy * 0.4) / R * 57.3;
    draw();

    sinceClick += moved; sinceWave += moved;
    if (sinceClick > 17) { sinceClick = 0; rattle(moved / dt); }
    if (!calm && sinceWave > W * 0.11 + 60) {
      sinceWave = 0;
      var ring = document.createElement('div');
      ring.className = 'wave';
      ring.style.left = x + 'px'; ring.style.top = y + 'px';
      ring.addEventListener('animationend', function () { ring.remove(); });
      hero.appendChild(ring);
    }
    var near = Math.hypot(tx - x, ty - y);
    if (route.length && near < R) { var p = route.shift(); tx = p[0]; ty = p[1]; }
    else if (near < 0.6 && Math.hypot(vx, vy) < 4) { frame = 0; return; }
    frame = requestAnimationFrame(step);
  }

  // Sound: short bursts of filtered noise, like small metal pieces in a shell.
  var audio, pan, burst, on = false;
  function rattle(speed) {
    if (!on || !audio) return;
    var t = audio.currentTime;
    pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, x / W * 2 - 1)), t, 0.02);
    for (var i = 0; i < 2; i++) {
      var s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
      s.buffer = burst;
      f.type = 'bandpass'; f.Q.value = 6; f.frequency.value = 2400 + Math.random() * 3000;
      g.gain.value = Math.min(1.5, 0.35 + speed / 700) * (0.6 + Math.random() * 0.6);
      s.connect(f); f.connect(g); g.connect(pan);
      s.start(t + i * 0.018 + Math.random() * 0.012);
    }
  }
  function setUpSound() {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    pan = audio.createStereoPanner(); pan.connect(audio.destination);
    burst = audio.createBuffer(1, audio.sampleRate * 0.06, audio.sampleRate);
    var d = burst.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audio.sampleRate * 0.009));
  }

  button.addEventListener('click', function (e) {
    e.stopPropagation();
    on = !on;
    label.textContent = on ? 'Turn the sound off' : 'Hear the ball';
    if (!on) { route = []; return; }
    if (!audio) setUpSound();
    audio.resume();
    // Roll across the pitch and back, then wait for the visitor.
    var end = rest();
    route = [[W - R, H * 0.45], [R, H * 0.6], end];
    waitUntil = performance.now() + 5000;
    aim(R, H * 0.4);
  });
  button.addEventListener('keydown', function (e) {
    var go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!go || !on) return;
    e.preventDefault(); route = [];
    aim(x + go[0] * W * 0.25, y + go[1] * H * 0.25);
  });
  hero.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse' || performance.now() < waitUntil) return;
    var b = hero.getBoundingClientRect(); route = [];
    aim(e.clientX - b.left, e.clientY - b.top);
  });
  hero.addEventListener('click', function (e) {
    if (e.target.closest('a,button')) return;
    var b = hero.getBoundingClientRect(); route = []; waitUntil = 0;
    aim(e.clientX - b.left, e.clientY - b.top);
  });

  function start() {
    measure();
    var r = rest();
    if (calm) { x = r[0]; y = r[1]; draw(); }
    else { x = -R * 2; y = letters[0].y; aim(W * 0.6, letters[0].y); route = [r]; }
    ball.classList.add('on');
  }
  var width = innerWidth;
  addEventListener('resize', function () {
    if (innerWidth === width) return;
    width = innerWidth; measure(); route = [];
    var r = rest(); x = tx = r[0]; y = ty = r[1]; draw();
  });
  (document.fonts ? Promise.all([document.fonts.load('800 80px Anybody'), document.fonts.ready]) : Promise.resolve()).then(start, start);
})();
