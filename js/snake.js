/* Snake : la grille remplit l'écran, le serpent prend les couleurs du pigeon choisi */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;
  const CELL = 26;          // taille d'une case (unités de jeu)
  const ROWS = 17;          // nombre de lignes de la grille
  const TOP = 150;          // la grille commence sous le score

  const KEYDIR = {
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    w: [0, -1], W: [0, -1], z: [0, -1], Z: [0, -1],
    s: [0, 1], S: [0, 1],
    a: [-1, 0], A: [-1, 0], q: [-1, 0], Q: [-1, 0],
    d: [1, 0], D: [1, 0]
  };

  // Marge sur les côtés : laisse la place à la barre de navigation
  const sideOf = (W) => (W < 520 ? 16 : 80);

  function create(api) {
    let cols = 20;
    let board = null, boardCols = 0;
    let snake, dir, nextDir, food, score, best, state, acc, pop, deadT, sx, sy, sDown;

    function placeFood() {
      let p, tries = 0;
      do {
        p = { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * ROWS) };
        tries++;
      } while (tries < 2000 && snake.some((s) => s.x === p.x && s.y === p.y));
      food = p;
    }

    function reset() {
      // Autant de colonnes que la fenêtre peut en accueillir
      cols = Math.max(8, Math.floor((api.W - 2 * sideOf(api.W)) / CELL));
      const cx = Math.floor(cols / 2), cy = Math.floor(ROWS / 2);
      snake = [{ x: cx, y: cy }, { x: cx - 1, y: cy }, { x: cx - 2, y: cy }];
      dir = [1, 0];
      nextDir = [1, 0];
      score = 0;
      acc = 0;
      pop = 0;
      deadT = 0;
      state = 'ready';
      best = api.getBest('snake');
      sDown = false;
      placeFood();
    }

    // Plus le serpent est long, plus il va vite (mais avec une limite)
    const stepTime = () => Math.max(0.065, 0.13 - snake.length * 0.0012);

    function die() {
      state = 'over';
      deadT = 0;
      if (score > best) {
        best = score;
        api.setBest('snake', best);
      }
      api.reward(Math.floor(score / 10));   // 1 Flappo Money par pomme
      window.Quetes.partie('snake');
      window.Quetes.compteur('pommes', Math.floor(score / 10));
    }

    function step() {
      dir = nextDir;
      const head = { x: snake[0].x + dir[0], y: snake[0].y + dir[1] };
      const eats = head.x === food.x && head.y === food.y;
      const hitWall = head.x < 0 || head.y < 0 || head.x >= cols || head.y >= ROWS;
      // La queue s'éloigne, sauf si on mange : on la compte alors comme obstacle
      const body = eats ? snake : snake.slice(0, -1);
      if (hitWall || body.some((s) => s.x === head.x && s.y === head.y)) { die(); return; }
      snake.unshift(head);
      if (eats) {
        score += 10;
        pop = 1;
        placeFood();
      } else {
        snake.pop();
      }
    }

    // Empêche le demi-tour immédiat (on compare à la direction réellement suivie)
    function turn(dx, dy) {
      if (state === 'over') return;
      if (state === 'ready') state = 'play';
      if (dx === -dir[0] && dy === -dir[1]) return;
      nextDir = [dx, dy];
    }

    function update(dt) {
      if (pop > 0) pop = Math.max(0, pop - dt * 4);
      if (state === 'play') {
        acc += dt;
        const st = stepTime();
        while (acc >= st && state === 'play') {
          acc -= st;
          step();
        }
      } else if (state === 'over') {
        deadT += dt;
      }
    }

    // Le damier est peint une seule fois, puis réutilisé
    function boardImage() {
      if (board && boardCols === cols) return board;
      board = U.canvasOf(cols * CELL, ROWS * CELL);
      const bg = board.getContext('2d');
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < cols; x++) {
          bg.fillStyle = (x + y) % 2 ? '#a7e35c' : '#8fd34b';
          bg.fillRect(x * CELL, y * CELL, CELL, CELL);
        }
      }
      boardCols = cols;
      return board;
    }

    function draw(g, time) {
      const W = api.W, H = api.H, low = api.lowPower();
      const ch = api.choice(), bird = ch.bird;
      const L = U.backdrop(W, H, ch.bg);
      const bw = cols * CELL, bh = ROWS * CELL;
      const ox = Math.round((W - bw) / 2), oy = TOP;

      U.drawLayer(g, L.far, 0, 0);
      U.drawLayer(g, L.hills, 0, H - 260);

      // Cadre en carte blanche
      U.rr(g, ox - 10, oy - 10, bw + 20, bh + 20, 26);
      g.fillStyle = '#fff8e1';
      g.fill();
      g.lineWidth = LW;
      g.strokeStyle = INK;
      g.stroke();

      // Damier
      g.save();
      U.rr(g, ox, oy, bw, bh, 18);
      g.clip();
      g.drawImage(boardImage(), ox, oy);
      g.restore();

      // Pomme
      const fx = ox + food.x * CELL + CELL / 2, fy = oy + food.y * CELL + CELL / 2;
      const pr = CELL * 0.36 + (low ? 0 : Math.sin(time * 6) * 1);
      g.beginPath();
      g.arc(fx, fy + 2, pr, 0, Math.PI * 2);
      g.fillStyle = '#ff5d5d';
      g.fill();
      g.lineWidth = LW * 0.8;
      g.strokeStyle = INK;
      g.stroke();
      g.beginPath();
      g.ellipse(fx + 4, fy - pr + 3, 5, 2.8, -0.5, 0, Math.PI * 2);
      g.fillStyle = '#4ade80';
      g.fill();
      g.stroke();
      g.beginPath();
      g.arc(fx - pr * 0.4, fy - pr * 0.1 + 2, pr * 0.2, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255, 255, 255, 0.75)';
      g.fill();

      // Serpent : de la queue vers la tête, rayé aux couleurs du pigeon
      for (let i = snake.length - 1; i >= 0; i--) {
        const s = snake[i];
        const x = ox + s.x * CELL + 2, y = oy + s.y * CELL + 2, w = CELL - 4;
        U.rr(g, x, y, w, w, i === 0 ? 9 : 7);
        g.fillStyle = i % 2 === 0 ? bird.body : bird.tail;
        g.fill();
        g.lineWidth = LW * 0.75;
        g.strokeStyle = INK;
        g.stroke();
      }

      // Yeux de la tête
      const h = snake[0];
      const hx = ox + h.x * CELL + CELL / 2, hy = oy + h.y * CELL + CELL / 2;
      for (const side of [-1, 1]) {
        const ex = hx + dir[0] * 5 - dir[1] * 5 * side;
        const ey = hy + dir[1] * 5 + dir[0] * 5 * side;
        g.beginPath();
        g.arc(ex, ey, 4.2, 0, Math.PI * 2);
        g.fillStyle = '#ffffff';
        g.fill();
        g.lineWidth = 2.5;
        g.strokeStyle = INK;
        g.stroke();
        g.beginPath();
        g.arc(ex + dir[0] * 1.3, ey + dir[1] * 1.3, 2, 0, Math.PI * 2);
        g.fillStyle = INK;
        g.fill();
      }

      // Score et indications
      const k = 1 + pop * 0.22;
      g.save();
      g.translate(W / 2, 78);
      g.scale(k, k);
      U.label(g, String(score), 0, 0, 72, '#ffffff');
      g.restore();

      if (state === 'ready') {
        g.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(time * 3));
        U.label(g, 'Glisse ou utilise les flèches', W / 2, oy + bh / 2, 26, '#ffffff');
        g.globalAlpha = 1;
      }

      if (state === 'over' && deadT > 0.2) {
        const a = Math.min(1, (deadT - 0.2) * 3);
        const cy = oy + bh / 2;
        g.globalAlpha = a;
        U.card(g, W / 2, cy, 320, 250);
        U.label(g, 'PERDU !', W / 2, cy - 84, 46, '#ff5d5d');
        U.text(g, 'SCORE', W / 2, cy - 30, 20, INK);
        U.label(g, String(score), W / 2, cy + 10, 60, '#ffffff');
        U.text(g, 'Meilleur : ' + best, W / 2, cy + 56, 20, INK);
        if (deadT > 0.6) {
          const pulse = 1 + Math.sin(time * 5) * 0.03;
          g.save();
          g.translate(W / 2, cy + 100);
          g.scale(pulse, pulse);
          U.button(g, 0, 0, 200, 52, 'REJOUER');
          g.restore();
        }
        g.globalAlpha = 1;
      }
    }

    function onKey(key, isDown) {
      if (!isDown) return;
      if (state === 'over') { if (deadT > 0.5) reset(); return; }
      const d = KEYDIR[key];
      if (d) turn(d[0], d[1]);
      else if ((key === ' ' || key === 'Enter') && state === 'ready') state = 'play';
    }

    function onDown(x, y) {
      sx = x;
      sy = y;
      sDown = true;
    }

    function onUp(x, y) {
      if (!sDown) return;
      sDown = false;
      if (state === 'over') { if (deadT > 0.5) reset(); return; }
      const dx = x - sx, dy = y - sy;
      if (Math.hypot(dx, dy) < 18) {          // simple appui : démarre la partie
        if (state === 'ready') state = 'play';
        return;
      }
      if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? 1 : -1, 0);
      else turn(0, dy > 0 ? 1 : -1);
    }

    return { reset: reset, update: update, draw: draw, onKey: onKey, onDown: onDown, onUp: onUp };
  }

  A.register({
    id: 'snake',
    name: 'Snake',
    icon: 'snake',
    desc: 'Mange, grandis, ne te mords pas',
    hasBest: true,
    create: create
  });
})();
