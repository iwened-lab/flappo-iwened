/* Tour parfaite : pose le bloc qui se balance pile sur la tour */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;
  const BH = 40;                 // hauteur d'un bloc
  const MOVE_Y = 150;            // hauteur du bloc qui se balance (sous le score)
  const GROUND_H = 96;
  const COLORS = ['#ff8fd0', '#ff9f1c', '#ffd43b', '#6ddc8a', '#4cc9f0', '#b388ff', '#ff6b6b', '#2ec4b6'];

  function create(api) {
    let blocks, drop, debris, parts, score, best, state, phase, cam, overT, msg, msgT, shake;

    const groundY = () => api.H - GROUND_H;
    const topBlock = () => blocks[blocks.length - 1];
    const colorFor = (n) => COLORS[n % COLORS.length];

    // Le bloc qui se balance balaie toute la largeur de l'écran
    function moveX() {
      const top = topBlock();
      const amp = Math.max(0, (api.W - top.w) / 2 - 12);
      return api.W / 2 + Math.sin(phase) * amp;
    }

    function reset() {
      const w0 = Math.min(240, api.W * 0.5);
      blocks = [{ x: api.W / 2, w: w0, color: colorFor(0) }];
      drop = null;
      debris = [];
      parts = [];
      score = 0;
      best = api.getBest('tour');
      state = 'ready';
      phase = 0;
      cam = 0;
      overT = 0;
      msg = '';
      msgT = 0;
      shake = 0;
    }

    function burst(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 220;
        parts.push({
          x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120,
          r: 3 + Math.random() * 4, life: 0.5 + Math.random() * 0.4,
          c: Math.random() < 0.7 ? color : '#ffffff'
        });
      }
    }

    // Morceau coupé : il part sur le côté
    function piece(x, w, d) {
      return { x: x, y: d.y, w: w, color: d.color, vx: (x - d.x) * 3, vy: -80, rot: 0, vr: (x < d.x ? -1 : 1) * 2.5 };
    }

    // Raté : toute la tour s'écroule
    function collapse(d) {
      state = 'over';
      overT = 0;
      shake = 1;
      debris.push({ x: d.x, y: d.y, w: d.w, color: d.color, vx: (d.x < api.W / 2 ? -1 : 1) * 90, vy: 0, rot: 0, vr: 2 });
      blocks.forEach((b, i) => {
        debris.push({
          x: b.x, y: groundY() - (i + 1) * BH + cam, w: b.w, color: b.color,
          vx: (Math.random() - 0.5) * 260, vy: -60 - Math.random() * 140, rot: 0, vr: (Math.random() - 0.5) * 5
        });
      });
      score = blocks.length - 1;
      if (score > best) {
        best = score;
        api.setBest('tour', best);
      }
      api.reward(score);   // 1 Flappo Money par bloc posé
      window.Quetes.partie('tour');
    }

    // Le bloc touche la tour : on regarde ce qui reste dessus
    function land() {
      const top = topBlock(), d = drop;
      drop = null;
      const lo = Math.max(top.x - top.w / 2, d.x - d.w / 2);
      const hi = Math.min(top.x + top.w / 2, d.x + d.w / 2);
      if (hi - lo <= 3) { collapse(d); return; }

      const perfect = Math.abs(d.x - top.x) < 4;
      if (perfect) {
        blocks.push({ x: top.x, w: top.w, color: d.color });
        burst(d.x, d.y + BH / 2, '#ffffff', 18);
        msg = 'PARFAIT !';
        msgT = 0.8;
        shake = 0.4;
      } else {
        const dl = d.x - d.w / 2, dr = d.x + d.w / 2;
        if (lo - dl > 0.5) debris.push(piece((dl + lo) / 2, lo - dl, d));
        if (dr - hi > 0.5) debris.push(piece((hi + dr) / 2, dr - hi, d));
        blocks.push({ x: (lo + hi) / 2, w: hi - lo, color: d.color });
        burst(d.x, d.y + BH, d.color, 8);
        shake = 0.15;
      }
      score = blocks.length - 1;
      state = 'play';
    }

    function act() {
      if (state === 'over') { if (overT > 0.8) reset(); return; }
      if (drop) return;
      state = 'play';
      drop = { x: moveX(), w: topBlock().w, y: MOVE_Y, vy: 260, color: colorFor(blocks.length) };
    }

    function update(dt) {
      if (state === 'over') overT += dt;
      else phase += (2.2 + Math.min(score, 25) * 0.06) * dt;

      // Caméra : quand la tour est haute, la scène descend pour garder le haut visible
      const target = Math.max(0, blocks.length * BH - (groundY() - 280));
      cam += (target - cam) * Math.min(1, dt * 5);

      if (drop) {
        drop.vy += 2400 * dt;
        drop.y += drop.vy * dt;
        const tgt = groundY() - (blocks.length + 1) * BH + cam;
        if (drop.y >= tgt) {
          drop.y = tgt;
          land();
        }
      }

      for (const d of debris) {
        d.vy += 1600 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.rot += d.vr * dt;
      }
      debris = debris.filter((d) => d.y < api.H + 200);

      for (const p of parts) {
        p.vy += 900 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
      }
      parts = parts.filter((p) => p.life > 0);

      if (msgT > 0) msgT -= dt;
      if (shake > 0) shake = Math.max(0, shake - dt * 3);
    }

    function drawBlock(g, cx, top, w, color, low) {
      U.rr(g, cx - w / 2, top, w, BH, 9);
      g.fillStyle = color;
      g.fill();
      g.lineWidth = LW;
      g.strokeStyle = INK;
      g.stroke();
      if (!low && w > 16) {
        U.rr(g, cx - w / 2 + 7, top + 6, w - 14, 6, 3);
        g.fillStyle = 'rgba(255, 255, 255, 0.5)';
        g.fill();
      }
    }

    function draw(g, time) {
      const W = api.W, H = api.H, low = api.lowPower();
      const L = U.backdrop(W, H, api.choice().bg);

      g.save();
      if (shake > 0) {
        const k = shake * 8;
        g.translate((Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
      }
      U.drawLayer(g, L.far, 0, 0);
      U.drawLayer(g, L.hills, 0, H - 260);

      if (state !== 'over') {
        blocks.forEach((b, i) => drawBlock(g, b.x, groundY() - (i + 1) * BH + cam, b.w, b.color, low));
        if (drop) drawBlock(g, drop.x, drop.y, drop.w, drop.color, low);
        else drawBlock(g, moveX(), MOVE_Y, topBlock().w, colorFor(blocks.length), low);
      }

      for (const d of debris) {
        g.save();
        g.translate(d.x, d.y + BH / 2);
        g.rotate(d.rot);
        drawBlock(g, 0, -BH / 2, d.w, d.color, low);
        g.restore();
      }
      U.drawGround(g, L, groundY(), W, 0);

      for (const p of parts) {
        g.globalAlpha = Math.min(1, p.life * 2);
        g.fillStyle = p.c;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      g.restore();

      // Score et messages (sans tremblement)
      if (state !== 'over') {
        U.label(g, String(score), W / 2, 80, 72, '#ffffff');
        if (msgT > 0) {
          const k = 1 + Math.max(0, msgT - 0.6) * 2;
          g.save();
          g.translate(W / 2, 230);
          g.scale(k, k);
          U.label(g, msg, 0, 0, 36, '#ffd43b');
          g.restore();
        }
        if (state === 'ready') {
          g.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(time * 3));
          U.label(g, 'Touche pour poser', W / 2, 260, 26, '#ffffff');
          g.globalAlpha = 1;
        }
      }
      U.endCard(g, W, H, overT, time, score, best, 'RATÉ !');
    }

    function onDown() { act(); }

    function onKey(key, isDown) {
      if (isDown && [' ', 'Enter', 'ArrowDown', 'ArrowUp', 'w', 'W', 'z', 'Z'].includes(key)) act();
    }

    return { reset: reset, update: update, draw: draw, onDown: onDown, onKey: onKey };
  }

  A.register({
    id: 'tour',
    name: 'Tour parfaite',
    icon: 'tower',
    desc: 'Pose les blocs pile',
    hasBest: true,
    create: create
  });
})();
