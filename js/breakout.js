/* Casse-briques : détruis toutes les briques sans perdre tes 3 vies */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;
  const ROWS = 6, BH = 28, GAP = 7, TOP = 170;   // grille de briques
  const PAD_H = 18, PAD_Y = 618;                  // raquette
  const BALL_R = 11;
  const ROW_COLORS = ['#ff8fd0', '#ff9f1c', '#ffd43b', '#6ddc8a', '#4cc9f0', '#b388ff'];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Marge sur les côtés : laisse la place à la barre de navigation
  const sideOf = (W) => (W < 520 ? 16 : 80);

  function create(api) {
    let cols = 8;
    let bricks = [], paddleX = 0, ball = null;
    let lives = 3, score = 0, level = 1, best = 0, briques = 0;
    let state = 'serve', keys = { l: false, r: false }, pop = 0, overT = 0;

    const paddleW = () => clamp(api.W * 0.15, 100, 170);

    // Position d'une brique à partir de sa ligne et de sa colonne
    function brickBox(b) {
      const side = sideOf(api.W);
      const bw = (api.W - 2 * side - (cols - 1) * GAP) / cols;
      return { x: side + b.c * (bw + GAP), y: TOP + b.r * (BH + GAP), w: bw, h: BH };
    }

    function buildBricks() {
      bricks = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < cols; c++) bricks.push({ r: r, c: c, alive: true });
      }
    }

    function serve() {
      state = 'serve';
      ball = { x: paddleX, y: PAD_Y - BALL_R - 1, vx: 0, vy: 0 };
    }

    function reset() {
      cols = clamp(Math.round((api.W - 2 * sideOf(api.W)) / 72), 5, 12);
      lives = 3;
      score = 0;
      briques = 0;
      level = 1;
      pop = 0;
      overT = 0;
      paddleX = api.W / 2;
      keys = { l: false, r: false };
      best = api.getBest('breakout');
      buildBricks();
      serve();
    }

    function launch() {
      const speed = 330 + (level - 1) * 30;
      const a = -Math.PI / 2 + (Math.random() * 0.6 - 0.3);
      ball.vx = Math.cos(a) * speed;
      ball.vy = Math.sin(a) * speed;
      state = 'play';
    }

    function lose() {
      lives--;
      if (lives <= 0) {
        window.Quetes.partie('breakout');
        window.Quetes.compteur('briques', briques);
        state = 'over';
        overT = 0;
        if (score > best) {
          best = score;
          api.setBest('breakout', best);
        }
        api.reward(Math.floor(score / 20));   // Flappo Money selon le score
      } else {
        serve();
      }
    }

    function moveBall(h) {
      const W = api.W;
      ball.x += ball.vx * h;
      ball.y += ball.vy * h;

      // Murs et plafond
      if (ball.x - BALL_R < 0) { ball.x = BALL_R; ball.vx = Math.abs(ball.vx); }
      if (ball.x + BALL_R > W) { ball.x = W - BALL_R; ball.vx = -Math.abs(ball.vx); }
      if (ball.y - BALL_R < 0) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy); }

      // Raquette : l'angle dépend de l'endroit touché
      const pw = paddleW();
      if (ball.vy > 0 && ball.y + BALL_R >= PAD_Y && ball.y + BALL_R <= PAD_Y + PAD_H + 10 &&
          ball.x >= paddleX - pw / 2 - BALL_R && ball.x <= paddleX + pw / 2 + BALL_R) {
        const off = clamp((ball.x - paddleX) / (pw / 2), -1, 1);
        const speed = Math.hypot(ball.vx, ball.vy);
        const a = off * 1.05;
        ball.vx = Math.sin(a) * speed;
        ball.vy = -Math.cos(a) * speed;
        ball.y = PAD_Y - BALL_R;
      }

      // Briques (une seule par sous-pas)
      for (const b of bricks) {
        if (!b.alive) continue;
        const q = brickBox(b);
        if (ball.x + BALL_R < q.x || ball.x - BALL_R > q.x + q.w ||
            ball.y + BALL_R < q.y || ball.y - BALL_R > q.y + q.h) continue;
        b.alive = false;
        score += (ROWS - b.r) * 10;
        briques++;
        pop = 1;
        const penL = ball.x + BALL_R - q.x;
        const penR = q.x + q.w - (ball.x - BALL_R);
        const penT = ball.y + BALL_R - q.y;
        const penB = q.y + q.h - (ball.y - BALL_R);
        if (Math.min(penL, penR) < Math.min(penT, penB)) ball.vx = -ball.vx;
        else ball.vy = -ball.vy;
        break;
      }

      if (bricks.every((b) => !b.alive)) {
        level++;
        buildBricks();
        api.toast('Niveau ' + level + ' !');
        serve();
        return;
      }

      if (ball.y - BALL_R > api.H) lose();
    }

    function update(dt) {
      if (pop > 0) pop = Math.max(0, pop - dt * 3);
      if (state === 'over') { overT += dt; return; }

      const W = api.W, pw = paddleW();
      const k = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
      if (k) paddleX += k * 560 * dt;
      paddleX = clamp(paddleX, pw / 2, W - pw / 2);

      if (state === 'serve') { ball.x = paddleX; return; }
      if (state !== 'play') return;

      const steps = 4, h = dt / steps;
      for (let i = 0; i < steps && state === 'play'; i++) moveBall(h);
    }

    function draw(g, time) {
      const W = api.W, H = api.H, low = api.lowPower();
      const ch = api.choice();
      const L = U.backdrop(W, H, ch.bg);
      const side = sideOf(W);

      U.drawLayer(g, L.far, 0, 0);
      U.drawLayer(g, L.hills, 0, H - 260);

      // Briques, façon dessin animé
      for (const b of bricks) {
        if (!b.alive) continue;
        const q = brickBox(b);
        U.rr(g, q.x, q.y, q.w, q.h, 8);
        g.fillStyle = ROW_COLORS[b.r];
        g.fill();
        g.lineWidth = LW * 0.8;
        g.strokeStyle = INK;
        g.stroke();
        if (!low) {
          U.rr(g, q.x + 6, q.y + 4, q.w - 12, 5, 2.5);
          g.fillStyle = 'rgba(255, 255, 255, 0.5)';
          g.fill();
        }
      }

      // Raquette, à la couleur du décor
      const pw = paddleW();
      U.rr(g, paddleX - pw / 2, PAD_Y, pw, PAD_H, 9);
      g.fillStyle = ch.bg.ui;
      g.fill();
      g.lineWidth = LW;
      g.strokeStyle = INK;
      g.stroke();

      // Balle : la couleur du pigeon
      g.beginPath();
      g.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
      g.fillStyle = ch.bird.body;
      g.fill();
      g.lineWidth = LW * 0.8;
      g.strokeStyle = INK;
      g.stroke();

      // Tableau de bord
      U.label(g, 'Score ' + score, side, 104, 24, '#ffffff', 'left');
      U.label(g, '♥'.repeat(Math.max(0, lives)), W - side, 104, 26, '#ff8fd0', 'right');

      if (state === 'serve') {
        g.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(time * 3));
        U.label(g, 'Clique ou appuie sur Espace pour lancer', W / 2, 470, 20, '#ffffff');
        g.globalAlpha = 1;
      }

      if (state === 'over') {
        const a = Math.min(1, overT * 3);
        g.globalAlpha = a;
        U.card(g, W / 2, 380, 320, 240);
        U.label(g, 'Perdu !', W / 2, 310, 46, '#ff5d5d');
        U.text(g, 'SCORE', W / 2, 355, 20, INK);
        U.label(g, String(score), W / 2, 392, 56, '#ffffff');
        if (overT > 0.6) {
          const pulse = 1 + Math.sin(time * 5) * 0.03;
          g.save();
          g.translate(W / 2, 452);
          g.scale(pulse, pulse);
          U.button(g, 0, 0, 200, 52, 'REJOUER');
          g.restore();
        }
        g.globalAlpha = 1;
      }
    }

    function onMove(x) { paddleX = x; }

    function onDown(x) {
      if (state === 'serve') { paddleX = x; launch(); }
      else if (state === 'over' && overT > 0.6) reset();
    }

    function onKey(key, isDown) {
      if (key === 'ArrowLeft' || key === 'q' || key === 'Q' || key === 'a' || key === 'A') keys.l = isDown;
      if (key === 'ArrowRight' || key === 'd' || key === 'D') keys.r = isDown;
      if (!isDown) return;
      if (state === 'serve' && [' ', 'Enter', 'ArrowUp', 'z', 'Z', 'w', 'W'].includes(key)) launch();
      else if (state === 'over' && overT > 0.6) reset();
    }

    return { reset: reset, update: update, draw: draw, onMove: onMove, onDown: onDown, onKey: onKey };
  }

  A.register({
    id: 'breakout',
    name: 'Casse-briques',
    icon: 'brick',
    desc: 'Détruis toutes les briques',
    hasBest: true,
    create: create
  });
})();
