/* Bulles : éclate les bulles avant qu'elles ne s'échappent par le haut */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;
  const COLORS = ['#ff8fd0', '#4cc9f0', '#6ddc8a', '#b388ff', '#ff9f1c'];

  function create(api) {
    let bubbles, parts, rings, texts, score, lives, combo, comboT, best, state, overT, spawnT, pressed;

    function reset() {
      bubbles = [];
      parts = [];
      rings = [];
      texts = [];
      score = 0;
      lives = 3;
      combo = 0;
      comboT = 0;
      best = api.getBest('bulles');
      state = 'play';
      overT = 0;
      spawnT = 0.3;
      pressed = false;
    }

    function spawn() {
      const r = 26 + Math.random() * 14;
      const gold = Math.random() < 0.08;
      bubbles.push({
        x: r + Math.random() * Math.max(1, api.W - 2 * r),
        y: api.H + r,
        r: r,
        v: 60 + Math.random() * 50 + Math.min(score, 60) * 1.2,
        wob: Math.random() * Math.PI * 2,
        color: gold ? '#ffd43b' : COLORS[Math.floor(Math.random() * COLORS.length)],
        gold: gold
      });
    }

    function burst(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = 90 + Math.random() * 230;
        parts.push({
          x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80,
          r: 3 + Math.random() * 4, life: 0.5 + Math.random() * 0.35,
          c: Math.random() < 0.6 ? color : '#ffffff'
        });
      }
    }

    function die() {
      state = 'over';
      overT = 0;
      if (score > best) {
        best = score;
        api.setBest('bulles', best);
      }
      api.reward(Math.floor(score / 10));   // 1 Flappo Money par bulle
      window.Quetes.partie('bulles');
    }

    // Éclate la bulle la plus haute sous le doigt
    function popAt(x, y) {
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        if (Math.hypot(x - b.x, y - b.y) > b.r + 4) continue;
        bubbles.splice(i, 1);
        combo = comboT > 0 ? combo + 1 : 1;
        comboT = 1.2;
        const pts = (b.gold ? 50 : 10) * Math.min(combo, 5);
        score += pts;
        burst(b.x, b.y, b.color, b.gold ? 26 : 16);
        rings.push({ x: b.x, y: b.y, r: b.r, life: 0.35 });
        texts.push({ x: b.x, y: b.y, s: '+' + pts, life: 0.8 });
        return;
      }
    }

    function updateFx(dt) {
      for (const p of parts) {
        p.vy += 900 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
      }
      parts = parts.filter((p) => p.life > 0);
      for (const q of rings) q.life -= dt;
      rings = rings.filter((q) => q.life > 0);
      for (const q of texts) q.life -= dt;
      texts = texts.filter((q) => q.life > 0);
    }

    function update(dt) {
      if (state === 'over') {
        overT += dt;
        updateFx(dt);
        return;
      }
      spawnT -= dt;
      if (spawnT <= 0) {
        spawn();
        spawnT = Math.max(0.4, 0.9 - score * 0.008) * (0.7 + Math.random() * 0.6);
      }
      if (comboT > 0) {
        comboT -= dt;
        if (comboT <= 0) combo = 0;
      }
      for (const b of bubbles) {
        b.y -= b.v * dt;
        b.wob += dt * 3;
      }
      for (let i = bubbles.length - 1; i >= 0; i--) {
        if (bubbles[i].y + bubbles[i].r < 0) {
          bubbles.splice(i, 1);
          lives--;
          if (lives <= 0) {
            die();
            break;
          }
        }
      }
      updateFx(dt);
    }

    function draw(g, time) {
      const W = api.W, H = api.H, low = api.lowPower();
      const L = U.backdrop(W, H, api.choice().bg);
      U.drawLayer(g, L.far, 0, 0);
      U.drawLayer(g, L.hills, 0, H - 260);

      for (const b of bubbles) {
        const r = b.r * (1 + Math.sin(b.wob) * 0.025);
        g.beginPath();
        g.arc(b.x, b.y, r, 0, Math.PI * 2);
        g.fillStyle = b.color;
        g.fill();
        g.lineWidth = LW;
        g.strokeStyle = INK;
        g.stroke();
        if (!low) {
          g.beginPath();
          g.arc(b.x - r * 0.35, b.y - r * 0.35, r * 0.22, 0, Math.PI * 2);
          g.fillStyle = 'rgba(255, 255, 255, 0.85)';
          g.fill();
        }
      }

      // Anneaux de pop
      g.lineWidth = LW;
      g.strokeStyle = INK;
      for (const q of rings) {
        g.globalAlpha = Math.max(0, q.life / 0.35);
        g.beginPath();
        g.arc(q.x, q.y, q.r * (1 + (0.35 - q.life) * 4), 0, Math.PI * 2);
        g.stroke();
      }
      for (const p of parts) {
        g.globalAlpha = Math.min(1, p.life * 2);
        g.fillStyle = p.c;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      for (const q of texts) {
        g.globalAlpha = Math.min(1, q.life * 2);
        U.label(g, q.s, q.x, q.y - (0.8 - q.life) * 70, 28, '#ffffff');
      }
      g.globalAlpha = 1;

      if (state !== 'over') {
        U.label(g, String(score), W / 2, 84, 72, '#ffffff');
        U.label(g, '♥'.repeat(Math.max(0, lives)), W - 24, 40, 30, '#ff8fd0', 'right');
        if (combo > 1 && comboT > 0) U.label(g, 'x' + Math.min(combo, 5), W / 2, 150, 26, '#fff3a0');
      }
      U.endCard(g, W, H, overT, time, score, best, 'PERDU !');
    }

    function onDown(x, y) {
      if (state === 'over') {
        if (overT > 0.8) reset();
        return;
      }
      pressed = true;
      popAt(x, y);
    }

    function onMove(x, y) {
      if (pressed && state === 'play') popAt(x, y);
    }

    function onUp() { pressed = false; }

    return { reset: reset, update: update, draw: draw, onDown: onDown, onMove: onMove, onUp: onUp };
  }

  A.register({
    id: 'bulles',
    name: 'Bulles',
    icon: 'ball',
    desc: 'Éclate-les avant qu’elles s’échappent',
    hasBest: true,
    create: create
  });
})();
