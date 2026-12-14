/* Morpion contre l'IA (elle fait parfois une erreur, pour rester battable) */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;
  const OY = 200;                           // haut de la grille
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

  function winner(b) {
    for (const l of LINES) {
      const a = l[0], c = l[1], d = l[2];
      if (b[a] && b[a] === b[c] && b[a] === b[d]) return { p: b[a], line: l };
    }
    return null;
  }

  // Minimax : l'IA parfaite (utilisée quatre fois sur cinq seulement, voir plus bas)
  function minimax(b, isO, depth) {
    const w = winner(b);
    if (w) return w.p === 'O' ? 10 - depth : depth - 10;
    if (b.every(Boolean)) return 0;
    let best = isO ? -Infinity : Infinity;
    for (let i = 0; i < 9; i++) {
      if (b[i]) continue;
      b[i] = isO ? 'O' : 'X';
      const s = minimax(b, !isO, depth + 1);
      b[i] = null;
      best = isO ? Math.max(best, s) : Math.min(best, s);
    }
    return best;
  }

  function bestMove(b) {
    let bestS = -Infinity, move = -1;
    for (let i = 0; i < 9; i++) {
      if (b[i]) continue;
      b[i] = 'O';
      const s = minimax(b, false, 1);
      b[i] = null;
      if (s > bestS) { bestS = s; move = i; }
    }
    return move;
  }

  function create(api) {
    let board, state, result, wait, overT;
    let score = { me: 0, ai: 0, draw: 0 };

    // Taille des cases : 120 au plus, moins sur petit écran
    const cell = () => Math.min(120, Math.floor((api.W - 40) / 3));

    function origin() {
      const c = cell();
      return { c: c, ox: Math.round((api.W - 3 * c) / 2), oy: OY };
    }

    function centerOf(i) {
      const o = origin();
      return { x: o.ox + (i % 3) * o.c + o.c / 2, y: o.oy + Math.floor(i / 3) * o.c + o.c / 2 };
    }

    function cellAt(x, y) {
      const o = origin();
      const col = Math.floor((x - o.ox) / o.c), row = Math.floor((y - o.oy) / o.c);
      if (col < 0 || col > 2 || row < 0 || row > 2) return -1;
      return row * 3 + col;
    }

    function newRound() {
      board = Array(9).fill(null);
      state = 'play';
      result = null;
      wait = 0;
      overT = 0;
    }

    function reset() {
      score = { me: 0, ai: 0, draw: 0 };
      newRound();
    }

    function finish(r) {
      state = 'over';
      overT = 0;
      result = r;
      // 3 Flappo Money pour une victoire, 1 pour un match nul
      if (r === 'draw') api.reward(1);
      else if (r.p === 'X') api.reward(3);
      window.Quetes.partie('morpion');
      if (r !== 'draw' && r.p === 'X') window.Quetes.victoire('morpion');
    }

    function place(i, who) {
      board[i] = who;
      const w = winner(board);
      if (w) {
        if (who === 'X') score.me++; else score.ai++;
        finish(w);
        return;
      }
      if (board.every(Boolean)) {
        score.draw++;
        finish('draw');
        return;
      }
      if (who === 'X') {
        state = 'ai';
        wait = 0.45;
      } else {
        state = 'play';
      }
    }

    function randomEmpty() {
      const empty = [];
      for (let i = 0; i < 9; i++) if (!board[i]) empty.push(i);
      return empty[Math.floor(Math.random() * empty.length)];
    }

    function update(dt) {
      if (state === 'over') { overT += dt; return; }
      if (state === 'ai') {
        wait -= dt;
        if (wait <= 0) {
          const move = Math.random() < 0.2 ? randomEmpty() : bestMove(board.slice());
          place(move, 'O');
        }
      }
    }

    function humanMove(i) {
      if (state !== 'play' || i < 0 || board[i]) return;
      place(i, 'X');
    }

    // Croix cyan et rond rose, avec le même contour noir que le reste
    function drawX(g, p, s) {
      const path = () => {
        g.beginPath();
        g.moveTo(p.x - s, p.y - s); g.lineTo(p.x + s, p.y + s);
        g.moveTo(p.x + s, p.y - s); g.lineTo(p.x - s, p.y + s);
      };
      g.lineCap = 'round';
      path();
      g.strokeStyle = INK;
      g.lineWidth = 22;
      g.stroke();
      path();
      g.strokeStyle = '#22d3ee';
      g.lineWidth = 12;
      g.stroke();
    }

    function drawO(g, p, s) {
      const path = () => { g.beginPath(); g.arc(p.x, p.y, s, 0, Math.PI * 2); };
      path();
      g.strokeStyle = INK;
      g.lineWidth = 22;
      g.stroke();
      path();
      g.strokeStyle = '#f472b6';
      g.lineWidth = 12;
      g.stroke();
    }

    function draw(g, time) {
      const W = api.W, H = api.H;
      const L = U.backdrop(W, H, api.choice().bg);
      const o = origin(), c = o.c, s = c * 0.26;

      U.drawLayer(g, L.far, 0, 0);
      U.drawLayer(g, L.hills, 0, H - 260);

      U.label(g, 'Toi ' + score.me + '  ·  IA ' + score.ai + '  ·  Nuls ' + score.draw, W / 2, 110, 20, '#fde68a');

      // Plateau en carte blanche
      U.rr(g, o.ox - 16, o.oy - 16, 3 * c + 32, 3 * c + 32, 26);
      g.fillStyle = '#fff8e1';
      g.fill();
      g.lineWidth = LW;
      g.strokeStyle = INK;
      g.stroke();

      // Grille
      g.lineCap = 'round';
      g.strokeStyle = INK;
      g.lineWidth = 8;
      g.beginPath();
      for (let i = 1; i < 3; i++) {
        g.moveTo(o.ox + i * c, o.oy + 16); g.lineTo(o.ox + i * c, o.oy + 3 * c - 16);
        g.moveTo(o.ox + 16, o.oy + i * c); g.lineTo(o.ox + 3 * c - 16, o.oy + i * c);
      }
      g.stroke();

      // Coups
      for (let i = 0; i < 9; i++) {
        if (!board[i]) continue;
        const p = centerOf(i);
        if (board[i] === 'X') drawX(g, p, s);
        else drawO(g, p, s * 1.05);
      }

      // Ligne gagnante
      if (state === 'over' && result && result !== 'draw') {
        const a = centerOf(result.line[0]), d = centerOf(result.line[2]);
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(d.x, d.y);
        g.strokeStyle = INK;
        g.lineWidth = 26;
        g.stroke();
        g.strokeStyle = '#ffd43b';
        g.lineWidth = 14;
        g.stroke();
      }

      // Message
      let msg;
      if (state === 'play') msg = 'À toi de jouer (X)';
      else if (state === 'ai') msg = 'L’IA réfléchit' + '.'.repeat(1 + (Math.floor(time * 3) % 3));
      else if (result === 'draw') msg = 'Match nul !';
      else if (result.p === 'X') msg = 'Tu as gagné !';
      else msg = 'L’IA gagne !';
      const youWin = state === 'over' && result !== 'draw' && result && result.p === 'X';
      U.label(g, msg, W / 2, o.oy + 3 * c + 60, 26, youWin ? '#67e8f9' : '#ffffff');

      if (state === 'over' && overT > 0.6) {
        g.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(time * 3));
        U.label(g, 'Touche pour rejouer', W / 2, o.oy + 3 * c + 104, 20, '#ffffff');
        g.globalAlpha = 1;
      }
    }

    function onDown(x, y) {
      if (state === 'over') { if (overT > 0.6) newRound(); return; }
      humanMove(cellAt(x, y));
    }

    function onKey(key, isDown) {
      if (!isDown) return;
      if (state === 'over') { if (overT > 0.6) newRound(); return; }
      if (/^[1-9]$/.test(key)) {
        // Disposition du pavé numérique : 7 en haut à gauche, 1 en bas à gauche
        const n = Number(key) - 1;
        humanMove((2 - Math.floor(n / 3)) * 3 + (n % 3));
      }
    }

    return { reset: reset, update: update, draw: draw, onDown: onDown, onKey: onKey };
  }

  A.register({
    id: 'morpion',
    name: 'Morpion',
    icon: 'circle',
    desc: 'Tu contre l’IA',
    hasBest: false,
    create: create
  });
})();
