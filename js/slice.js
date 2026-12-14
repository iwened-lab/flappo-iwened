/* Trancher : glisse le doigt pour couper les fruits avant qu'ils ne retombent */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;
  const GRAV = 1100;
  const FRUITS = ['#ff9f1c', '#8ac926', '#ff5d8f', '#ffd43b', '#4cc9f0'];
  const FLESH = '#fff4d6';

  // Distance d'un point à un segment
  function distSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    let t = len2 ? ((px - x1) * dx + (py - y1) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
  }

  function create(api) {
    let fruits, halves, parts, trail, score, lives, best, state, overT, spawnT, t, pressed, last;

    function reset() {
      fruits = [];
      halves = [];
      parts = [];
      trail = [];
      score = 0;
      lives = 3;
      best = api.getBest('trancher');
      state = 'play';
      overT = 0;
      spawnT = 0.6;
      t = 0;
      pressed = false;
      last = null;
    }

    function spawn() {
      const r = 34 + Math.random() * 12;
      const x = r + Math.random() * Math.max(1, api.W - 2 * r);
      fruits.push({
        x: x,
        y: api.H + r,
        r: r,
        vx: (api.W / 2 - x) * 0.45 + (Math.random() - 0.5) * 120,
        vy: -(900 + Math.random() * 180),
        color: FRUITS[Math.floor(Math.random() * FRUITS.length)]
      });
    }

    function die() {
      state = 'over';
      overT = 0;
      if (score > best) {
        best = score;
        api.setBest('trancher', best);
      }
      api.reward(score);   // 1 Flappo Money par fruit tranché
      window.Quetes.partie('trancher');
    }

    // Coupe les fruits touchés par le segment du doigt
    function slice(x1, y1, x2, y2) {
      for (let i = fruits.length - 1; i >= 0; i--) {
        const f = fruits[i];
        if (distSeg(f.x, f.y, x1, y1, x2, y2) > f.r) continue;
        fruits.splice(i, 1);
        score++;
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        for (const side of [1, -1]) {
          halves.push({
            x: f.x, y: f.y, r: f.r, color: f.color, ang: ang, side: side, rot: 0,
            vx: f.vx + side * nx * 140, vy: f.vy + side * ny * 140, vr: side * 3
          });
        }
        for (let k = 0; k < 14; k++) {
          const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 200;
          parts.push({
            x: f.x, y: f.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 100,
            r: 3 + Math.random() * 3, life: 0.5 + Math.random() * 0.4,
            c: Math.random() < 0.6 ? f.color : FLESH
          });
        }
      }
    }

    function fx(dt) {
      for (const h of halves) {
        h.vy += GRAV * dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.rot += h.vr * dt;
      }
      halves = halves.filter((h) => h.y < api.H + 200);
      for (const p of parts) {
        p.vy += 900 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
      }
      parts = parts.filter((p) => p.life > 0);
      for (const q of trail) q.life -= dt;
      trail = trail.filter((q) => q.life > 0);
    }

    function update(dt) {
      t += dt;
      if (state === 'over') {
        overT += dt;
        fx(dt);
        return;
      }
      spawnT -= dt;
      if (spawnT <= 0) {
        spawn();
        spawnT = Math.max(0.5, 1.0 - score * 0.012) * (0.75 + Math.random() * 0.5);
      }
      for (let i = fruits.length - 1; i >= 0; i--) {
        const f = fruits[i];
        f.vy += GRAV * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        // Un fruit qui retombe sans être coupé fait perdre une vie
        if (f.vy > 0 && f.y - f.r > api.H) {
          fruits.splice(i, 1);
          lives--;
        }
      }
      if (lives <= 0) die();
      fx(dt);
    }

    function drawFruit(g, f) {
      g.beginPath();
      g.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      g.fillStyle = f.color;
      g.fill();
      g.lineWidth = LW;
      g.strokeStyle = INK;
      g.stroke();
      g.beginPath();
      g.arc(f.x - f.r * 0.4, f.y - f.r * 0.4, f.r * 0.2, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255, 255, 255, 0.7)';
      g.fill();
    }

    // Une moitié de fruit : un demi-disque coupé droit, qui tourne en tombant
    function drawHalf(g, h) {
      g.save();
      g.translate(h.x, h.y);
      g.rotate(h.ang + h.rot);
      const a0 = h.side > 0 ? 0 : Math.PI, a1 = a0 + Math.PI;
      g.beginPath();
      g.arc(0, 0, h.r, a0, a1);
      g.closePath();
      g.fillStyle = h.color;
      g.fill();
      g.beginPath();
      g.arc(0, 0, h.r * 0.74, a0, a1);
      g.closePath();
      g.fillStyle = FLESH;
      g.fill();
      g.beginPath();
      g.arc(0, 0, h.r, a0, a1);
      g.closePath();
      g.lineWidth = LW;
      g.strokeStyle = INK;
      g.stroke();
      g.restore();
    }

    function draw(g, time) {
      const W = api.W, H = api.H;
      const L = U.backdrop(W, H, api.choice().bg);
      U.drawLayer(g, L.far, 0, 0);
      U.drawLayer(g, L.hills, 0, H - 260);

      for (const f of fruits) drawFruit(g, f);
      for (const h of halves) drawHalf(g, h);

      for (const p of parts) {
        g.globalAlpha = Math.min(1, p.life * 2);
        g.fillStyle = p.c;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;

      // Traînée du doigt
      if (trail.length > 1) {
        g.lineCap = 'round';
        g.lineJoin = 'round';
        for (let i = 1; i < trail.length; i++) {
          const p = trail[i - 1], q = trail[i];
          g.globalAlpha = Math.max(0, q.life / 0.18);
          g.beginPath();
          g.moveTo(p.x, p.y);
          g.lineTo(q.x, q.y);
          g.strokeStyle = INK;
          g.lineWidth = 12;
          g.stroke();
          g.strokeStyle = '#ffffff';
          g.lineWidth = 6;
          g.stroke();
        }
        g.globalAlpha = 1;
      }

      if (state !== 'over') {
        U.label(g, String(score), W / 2, 84, 72, '#ffffff');
        U.label(g, '♥'.repeat(Math.max(0, lives)), W - 24, 40, 30, '#ff8fd0', 'right');
        if (t < 4) {
          g.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(time * 3));
          U.label(g, 'Glisse le doigt pour couper', W / 2, H * 0.62, 24, '#ffffff');
          g.globalAlpha = 1;
        }
      }
      U.endCard(g, W, H, overT, time, score, best, 'PERDU !');
    }

    function onDown(x, y) {
      if (state === 'over') {
        if (overT > 0.8) reset();
        return;
      }
      pressed = true;
      last = { x: x, y: y };
      trail.push({ x: x, y: y, life: 0.18 });
    }

    function onMove(x, y) {
      if (!pressed || state !== 'play' || !last) return;
      slice(last.x, last.y, x, y);
      trail.push({ x: x, y: y, life: 0.18 });
      last = { x: x, y: y };
    }

    function onUp() {
      pressed = false;
      last = null;
    }

    return { reset: reset, update: update, draw: draw, onDown: onDown, onMove: onMove, onUp: onUp };
  }

  A.register({
    id: 'trancher',
    name: 'Trancher',
    icon: 'orange',
    desc: 'Glisse pour couper les fruits',
    hasBest: true,
    create: create
  });
})();
