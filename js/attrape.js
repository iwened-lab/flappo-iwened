/* Attrape-oiseaux : rattrape les oiseaux qui tombent avec le filet, évite les bombes.
   Le filet suit le doigt (ou la souris). Oiseau : 10 points. Doré : 50 points. Bombe : une vie. */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;
  const FILET_LARGEUR = 150;   // px : largeur du filet (haut)
  const FILET_HAUTEUR = 34;    // px : hauteur du filet
  const FILET_BAS = 110;       // px : le filet est à cette distance du bas de l'écran
  const COULEURS = ['#ffb86b', '#7dd3fc', '#86efac', '#fca5a5', '#c4b5fd'];

  function create(api) {
    let objets, parts, texts, score, vies, attrapes, best, state, overT, spawnT, cible, filetX, pressed;

    function reset() {
      objets = [];
      parts = [];
      texts = [];
      score = 0;
      vies = 3;
      attrapes = 0;
      best = api.getBest('attrape');
      state = 'play';
      overT = 0;
      spawnT = 0.6;
      cible = api.W / 2;
      filetX = api.W / 2;
      pressed = false;
    }

    // Position du filet, toujours entièrement à l'écran
    function filet() {
      return Math.min(Math.max(filetX, FILET_LARGEUR / 2), api.W - FILET_LARGEUR / 2);
    }

    function spawn() {
      const roue = Math.random();
      const kind = roue < 0.14 ? 'bombe' : roue < 0.2 ? 'or' : 'oiseau';
      const r = kind === 'bombe' ? 22 : 20 + Math.random() * 6;
      objets.push({
        kind: kind,
        x: r + Math.random() * Math.max(1, api.W - 2 * r),
        y: -r,
        r: r,
        v: 110 + Math.random() * 70 + Math.min(score, 200) * 0.5,
        wob: Math.random() * Math.PI * 2,
        color: kind === 'or' ? '#ffd43b' : COULEURS[Math.floor(Math.random() * COULEURS.length)]
      });
    }

    function burst(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = 90 + Math.random() * 220;
        parts.push({
          x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80,
          r: 3 + Math.random() * 4, life: 0.5 + Math.random() * 0.35,
          c: Math.random() < 0.6 ? color : '#ffffff'
        });
      }
    }

    function die() {
      if (state === 'over') return;
      state = 'over';
      overT = 0;
      if (score > best) {
        best = score;
        api.setBest('attrape', best);
      }
      api.reward(Math.floor(score / 10));   // 1 Flappo Money par tranche de 10 points
      window.Quetes.partie('attrape');
    }

    function attraper(o) {
      if (o.kind === 'bombe') {
        vies--;
        burst(o.x, o.y, '#2d2a3e', 18);
        texts.push({ x: o.x, y: o.y, s: '−1 ♥', life: 0.9 });
        return;
      }
      const pts = o.kind === 'or' ? 50 : 10;
      score += pts;
      attrapes++;
      burst(o.x, o.y, o.color, o.kind === 'or' ? 24 : 14);
      texts.push({ x: o.x, y: o.y, s: '+' + pts, life: 0.8 });
    }

    function updateFx(dt) {
      for (const p of parts) {
        p.vy += 900 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
      }
      parts = parts.filter((p) => p.life > 0);
      for (const q of texts) q.life -= dt;
      texts = texts.filter((q) => q.life > 0);
    }

    function update(dt) {
      if (state === 'over') {
        overT += dt;
        updateFx(dt);
        return;
      }
      // le filet glisse vers le doigt, avec un peu d'inertie
      filetX += (cible - filetX) * Math.min(1, dt * 14);

      spawnT -= dt;
      if (spawnT <= 0) {
        spawn();
        spawnT = Math.max(0.35, 0.9 - score * 0.004) * (0.7 + Math.random() * 0.6);
      }

      const yFilet = api.H - FILET_BAS;
      const x = filet();
      for (let i = objets.length - 1; i >= 0; i--) {
        const o = objets[i];
        o.y += o.v * dt;
        o.wob += dt * 4;
        o.x += Math.sin(o.wob) * 18 * dt;
        const dansFilet = o.y + o.r >= yFilet && o.y - o.r <= yFilet + FILET_HAUTEUR &&
          Math.abs(o.x - x) <= FILET_LARGEUR / 2 + o.r * 0.4;
        if (dansFilet) {
          objets.splice(i, 1);
          attraper(o);
          continue;
        }
        if (o.y - o.r > api.H) objets.splice(i, 1);   // tombé : sans conséquence
      }
      if (vies <= 0) die();
      updateFx(dt);
    }

    // ----- dessin -----

    function drawOiseau(g, o) {
      const r = o.r;
      if (o.kind === 'or') {
        g.beginPath();
        g.arc(o.x, o.y, r, 0, Math.PI * 2);
        g.fillStyle = o.color;
        g.fill();
        g.lineWidth = LW;
        g.strokeStyle = INK;
        g.stroke();
        // reflet qui scintille
        g.beginPath();
        g.arc(o.x - r * 0.35, o.y - r * 0.35, r * 0.2, 0, Math.PI * 2);
        g.fillStyle = 'rgba(255, 255, 255, 0.9)';
        g.fill();
        return;
      }
      const battement = Math.sin(o.wob) * 0.25;
      g.lineWidth = LW;
      g.strokeStyle = INK;
      // corps
      g.beginPath();
      g.arc(o.x, o.y, r, 0, Math.PI * 2);
      g.fillStyle = o.color;
      g.fill();
      g.stroke();
      // bec
      g.beginPath();
      g.moveTo(o.x + r * 0.7, o.y - r * 0.15);
      g.lineTo(o.x + r * 1.25, o.y + r * 0.1);
      g.lineTo(o.x + r * 0.7, o.y + r * 0.35);
      g.closePath();
      g.fillStyle = '#ffa43b';
      g.fill();
      g.stroke();
      // œil
      g.beginPath();
      g.arc(o.x + r * 0.3, o.y - r * 0.25, r * 0.22, 0, Math.PI * 2);
      g.fillStyle = '#ffffff';
      g.fill();
      g.stroke();
      g.beginPath();
      g.arc(o.x + r * 0.36, o.y - r * 0.25, r * 0.1, 0, Math.PI * 2);
      g.fillStyle = INK;
      g.fill();
      // aile qui bat
      g.beginPath();
      g.ellipse(o.x - r * 0.25, o.y + r * 0.1 + battement * r, r * 0.55, r * 0.3, -0.4, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255, 255, 255, 0.7)';
      g.fill();
      g.stroke();
    }

    function drawBombe(g, o) {
      g.lineWidth = LW;
      g.strokeStyle = INK;
      g.beginPath();
      g.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      g.fillStyle = '#2d2a3e';
      g.fill();
      g.stroke();
      // mèche et étincelle
      g.beginPath();
      g.moveTo(o.x, o.y - o.r);
      g.quadraticCurveTo(o.x + 8, o.y - o.r - 10, o.x + 16, o.y - o.r - 6);
      g.stroke();
      g.beginPath();
      g.arc(o.x + 16, o.y - o.r - 6, 4, 0, Math.PI * 2);
      g.fillStyle = '#ffd43b';
      g.fill();
    }

    function drawFilet(g, W) {
      const w = FILET_LARGEUR, h = FILET_HAUTEUR, y = api.H - FILET_BAS, x = filet();
      const gauche = x - w / 2, droite = x + w / 2, inset = 22;
      // le filet : un trapèze bleu translucide
      g.beginPath();
      g.moveTo(gauche, y);
      g.lineTo(droite, y);
      g.lineTo(droite - inset, y + h);
      g.lineTo(gauche + inset, y + h);
      g.closePath();
      g.fillStyle = 'rgba(125, 211, 252, 0.55)';
      g.fill();
      // mailles
      g.lineWidth = Math.max(1, LW * 0.5);
      g.strokeStyle = INK;
      for (let i = 1; i < 6; i++) {
        const haut = gauche + (w * i) / 6;
        const bas = gauche + inset + ((w - 2 * inset) * i) / 6;
        g.beginPath();
        g.moveTo(haut, y);
        g.lineTo(bas, y + h);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(gauche + inset / 2, y + h / 2);
      g.lineTo(droite - inset / 2, y + h / 2);
      g.stroke();
      // cadre du haut
      g.lineWidth = LW * 1.5;
      g.beginPath();
      g.moveTo(gauche - 6, y);
      g.lineTo(droite + 6, y);
      g.stroke();
    }

    function draw(g, time) {
      const W = api.W, H = api.H, low = api.lowPower();
      const L = U.backdrop(W, H, api.choice().bg);
      U.drawLayer(g, L.far, 0, 0);
      U.drawLayer(g, L.hills, 0, H - 260);

      for (const o of objets) {
        if (o.kind === 'bombe') drawBombe(g, o);
        else drawOiseau(g, o);
      }

      drawFilet(g, W);

      // effets et textes qui s'envolent
      g.lineWidth = LW;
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
        U.label(g, q.s, q.x, q.y - (0.8 - q.life) * 70, 26, '#ffffff');
      }
      g.globalAlpha = 1;

      // HUD centré sous le score (le coin haut gauche porte l'accueil, le haut droit le solde)
      if (state !== 'over') {
        U.label(g, String(score), W / 2, 84, 72, '#ffffff');
        U.label(g, '♥'.repeat(Math.max(0, vies)), W / 2, 136, 30, '#ff8fd0');
        U.label(g, attrapes + ' attrapé' + (attrapes > 1 ? 's' : ''), W / 2, 172, 20, '#ffffff');
      }
      U.endCard(g, W, H, overT, time, score, best, 'PERDU !');
    }

    // ----- commandes : le filet suit le doigt ou la souris -----

    function onDown(x) {
      if (state === 'over') {
        if (overT > 0.8) reset();
        return;
      }
      pressed = true;
      cible = x;
    }

    function onMove(x) {
      if (state === 'play') cible = x;
    }

    function onUp() { pressed = false; }

    return { reset: reset, update: update, draw: draw, onDown: onDown, onMove: onMove, onUp: onUp };
  }

  A.register({
    id: 'attrape',
    name: 'Attrape-oiseaux',
    icon: 'net',
    desc: 'Rattrape les oiseaux avec le filet, évite les bombes',
    hasBest: true,
    create: create
  });
})();
