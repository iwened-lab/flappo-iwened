/* Bird Blast : ton oiseau, la bouche grande ouverte, crache de petits oiseaux pour éclater les gros oiseaux qui rebondissent.
   Glisse le doigt (ou la souris, ou les flèches) pour te placer : il tire tout seul.
   Le nombre sur un gros oiseau, c'est le nombre de tirs qu'il faut pour l'éclater. Il se coupe en deux avant de disparaître.
   Un gros oiseau qui te touche te coûte un cœur. Toutes les 20 secondes, ton tir s'améliore. */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;
  const TAU = Math.PI * 2;
  const SOL = 96;                    // hauteur du sol, en bas de l'écran
  const GRAV = 1050;
  const COULEURS = ['#7dd3fc', '#86efac', '#fde68a', '#fca5a5', '#c4b5fd', '#f9a8d4', '#fdba74', '#5eead4'];
  const rayon = (n) => Math.min(84, 17 + Math.sqrt(n) * 7.5);

  function create(api) {
    let tirs, gros, parts, texts, px, cible, score, vies, niveau, tNiveau, tSpawn, tTir, best, state, overT, inv, bouche, banniere, touches, duree;

    const intervalle = () => Math.max(0.09, 0.22 - 0.012 * niveau);
    const puissance = () => 1 + Math.floor(niveau / 3);
    // la vitesse du jeu : les gros oiseaux démarrent à 60 % et accélèrent peu à peu, même entre deux niveaux
    const vitesse = () => Math.min(1.45, 0.6 + niveau * 0.06 + (tNiveau / 20) * 0.06);
    const nbTirs = () => 1 + (niveau >= 1 ? 1 : 0) + (niveau >= 5 ? 1 : 0);
    const yJoueur = () => api.H - SOL - 62;            // centre de l'oiseau
    const MIN_X = 34;

    function reset() {
      tirs = []; gros = []; parts = []; texts = [];
      px = api.W / 2; cible = px;
      score = 0; vies = 4; niveau = 0; tNiveau = 0; tSpawn = 2.2; tTir = 0.4; duree = 0;
      best = api.getBest('blast');
      state = 'play'; overT = 0; inv = 0; bouche = 0; banniere = null; touches = {};
    }

    function nouveau(total, x, y, vx, vy) {
      gros.push({
        x: x, y: y, vx: vx, vy: vy, r: rayon(total), hp: total, total: total, hit: 0, wob: Math.random() * TAU,
        c: COULEURS[Math.floor(Math.log2(Math.max(1, total))) % COULEURS.length]
      });
    }

    function vague() {
      const n = Math.min(5, 1 + Math.floor(niveau / 3));
      for (let i = 0; i < n && gros.length < 36; i++) {
        const total = Math.round(4 * Math.pow(1.28, niveau)) + Math.floor(Math.random() * (2 + niveau / 2));
        const r = rayon(total);
        nouveau(total, r + Math.random() * Math.max(1, api.W - 2 * r), -r - i * 110, (Math.random() < 0.5 ? 1 : -1) * (70 + Math.random() * 45), 0);
      }
    }

    function eclats(x, y, couleur, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, s = 90 + Math.random() * 230;
        parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, r: 3 + Math.random() * 4, life: 0.45 + Math.random() * 0.35, c: Math.random() < 0.65 ? couleur : '#ffffff' });
      }
    }

    function eclater(g, couper) {
      const pts = Math.max(1, Math.ceil(g.total / 4));
      score += pts;
      texts.push({ x: g.x, y: g.y, s: '+' + pts, life: 0.8 });
      eclats(g.x, g.y, g.c, Math.min(26, 8 + Math.floor(g.total / 2)));
      if (couper && g.total >= 4) {
        const moitie = Math.ceil(g.total / 2), v = 150 + Math.random() * 70;
        nouveau(moitie, g.x - g.r * 0.4, g.y, -v, -520);
        nouveau(moitie, g.x + g.r * 0.4, g.y, v, -520);
      }
    }

    function tirer() {
      const n = nbTirs(), dmg = puissance(), y = yJoueur() - 52;
      for (let i = 0; i < n; i++) {
        const k = n === 1 ? 0 : (i - (n - 1) / 2) * 2;      // -1, 1 ou -2, 0, 2
        tirs.push({ x: px + k * 9, y: y, vx: k * 28, vy: 780, dmg: dmg, w: Math.random() * TAU });
      }
      bouche = 1;
    }

    function die() {
      if (state === 'over') return;
      state = 'over';
      overT = 0;
      if (score > best) { best = score; api.setBest('blast', best); }
      api.reward(Math.floor(score / 15));
      window.Quetes.partie('blast');
    }

    function fx(dt) {
      for (const p of parts) { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
      parts = parts.filter((p) => p.life > 0);
      for (const q of texts) q.life -= dt;
      texts = texts.filter((q) => q.life > 0);
    }

    function update(dt) {
      if (state === 'over') { overT += dt; fx(dt); return; }
      duree += dt;
      const dir = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0);
      if (dir) cible = Math.min(api.W - MIN_X, Math.max(MIN_X, cible + dir * 700 * dt));
      px += (cible - px) * Math.min(1, dt * 18);
      px = Math.min(api.W - MIN_X, Math.max(MIN_X, px));
      inv = Math.max(0, inv - dt);
      bouche = Math.max(0, bouche - dt * 5);
      if (banniere) { banniere.t -= dt; if (banniere.t <= 0) banniere = null; }

      // le tir s'améliore toutes les 20 secondes
      tNiveau += dt;
      if (tNiveau >= 20) {
        tNiveau = 0;
        niveau++;
        const phrases = ['Tir plus rapide !', 'Plus de puissance !', 'Tir double !', 'Tir plus rapide !', 'Plus de puissance !'];
        banniere = { s: 'NIVEAU ' + (niveau + 1), sous: niveau === 1 ? 'Tir double !' : niveau === 5 ? 'Tir triple !' : phrases[niveau % phrases.length], t: 2.4 };
        if (vitesse() < 1.45) banniere.vite = true;
      }

      tTir -= dt;
      if (tTir <= 0) { tirer(); tTir = intervalle(); }
      tSpawn -= dt;
      if (tSpawn <= 0) { vague(); tSpawn = Math.max(3.5, 8 - 0.4 * niveau); }

      // les petits oiseaux
      for (let i = tirs.length - 1; i >= 0; i--) {
        const t = tirs[i];
        t.y -= t.vy * dt;
        t.x += t.vx * dt;
        t.w += dt * 30;
        if (t.y < -20) { tirs.splice(i, 1); continue; }
        for (let j = 0; j < gros.length; j++) {
          const g = gros[j];
          if (g.y < -g.r * 0.6) continue;
          if (Math.hypot(g.x - t.x, g.y - t.y) < g.r + 7) {
            g.hp -= t.dmg;
            g.hit = 0.09;
            tirs.splice(i, 1);
            if (g.hp <= 0) { gros.splice(j, 1); eclater(g, true); }
            break;
          }
        }
      }

      // les gros oiseaux : gravité, rebonds sur le sol et les murs
      const sol = api.H - SOL, py = yJoueur(), dte = dt * vitesse();
      for (let i = gros.length - 1; i >= 0; i--) {
        const g = gros[i];
        g.vy += GRAV * dte;
        g.x += g.vx * dte;
        g.y += g.vy * dte;
        g.wob += dte * 7;
        g.hit = Math.max(0, g.hit - dt);
        if (g.x < g.r) { g.x = g.r; g.vx = Math.abs(g.vx); }
        if (g.x > api.W - g.r) { g.x = api.W - g.r; g.vx = -Math.abs(g.vx); }
        if (g.y > sol - g.r) { g.y = sol - g.r; g.vy = -Math.sqrt(2 * GRAV * (330 + g.r * 2.5)); }
        if (inv <= 0 && g.y > -g.r && Math.hypot(g.x - px, g.y - py) < g.r + 28) {
          vies--;
          inv = 1.7;
          gros.splice(i, 1);
          eclater(g, false);
          texts.push({ x: px, y: py - 60, s: '−1 ♥', life: 1 });
          if (vies <= 0) { die(); break; }
        }
      }
      fx(dt);
    }

    // ----- dessin -----

    function dessineGros(g, o, cx, cy) {
      const r = o.r, f = Math.sin(o.wob) * 0.35;
      g.save();
      g.translate(o.x, o.y);
      g.lineWidth = LW;
      g.strokeStyle = INK;
      g.lineJoin = 'round';
      g.fillStyle = o.c;
      for (const s of [-1, 1]) {            // les ailes, derrière le corps
        g.beginPath();
        g.ellipse(s * r * 0.98, r * (0.12 - f * 0.55), r * 0.3, r * 0.5, s * (0.5 + f), 0, TAU);
        g.fill();
        g.stroke();
      }
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.fill();
      g.stroke();
      g.beginPath();
      g.ellipse(0, r * 0.36, r * 0.68, r * 0.5, 0, 0, TAU);
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.fill();
      // les yeux regardent le joueur, sourcils en colère
      const dx = cx - o.x, dy = cy - o.y, l = Math.hypot(dx, dy) || 1;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.arc(s * r * 0.3, -r * 0.3, r * 0.2, 0, TAU);
        g.fillStyle = '#ffffff';
        g.fill();
        g.stroke();
        g.beginPath();
        g.arc(s * r * 0.3 + (dx / l) * r * 0.07, -r * 0.3 + (dy / l) * r * 0.07, r * 0.09, 0, TAU);
        g.fillStyle = INK;
        g.fill();
        g.beginPath();
        g.moveTo(s * r * 0.55, -r * 0.66);
        g.lineTo(s * r * 0.1, -r * 0.5);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(-r * 0.13, -r * 0.1);
      g.lineTo(r * 0.13, -r * 0.1);
      g.lineTo(0, r * 0.1);
      g.closePath();
      g.fillStyle = '#ffa43b';
      g.fill();
      g.stroke();
      if (o.hit > 0) {
        g.beginPath();
        g.arc(0, 0, r, 0, TAU);
        g.fillStyle = 'rgba(255,255,255,' + Math.min(0.75, o.hit * 9) + ')';
        g.fill();
      }
      g.restore();
      const chiffres = String(o.hp).length;
      U.label(g, String(o.hp), o.x, o.y + r * 0.36, Math.max(15, r * (chiffres > 2 ? 0.5 : 0.62)), '#ffffff');
    }

    function dessineTir(g, t, corps) {
      g.save();
      g.translate(t.x, t.y);
      g.rotate(t.vx / 900);
      g.lineWidth = Math.max(2, LW * 0.7);
      g.strokeStyle = INK;
      g.lineJoin = 'round';
      const f = Math.sin(t.w) * 4;
      g.fillStyle = 'rgba(255,255,255,0.85)';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(s * 8, 3 + f * s * 0.5, 3.4, 6.5, s * 0.5, 0, TAU);
        g.fill();
        g.stroke();
      }
      g.beginPath();
      g.arc(0, 0, 8, 0, TAU);
      g.fillStyle = corps;
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(-3, -6);
      g.lineTo(3, -6);
      g.lineTo(0, -13);
      g.closePath();
      g.fillStyle = '#ffa43b';
      g.fill();
      g.stroke();
      g.beginPath();
      g.arc(-3, -1, 1.7, 0, TAU);
      g.arc(3, -1, 1.7, 0, TAU);
      g.fillStyle = INK;
      g.fill();
      g.restore();
    }

    function dessineJoueur(g, time, ch) {
      const sol = api.H - SOL, cy = yJoueur();
      if (inv > 0 && Math.floor(time * 14) % 2 === 0) g.globalAlpha = 0.45;      // clignote après un coup
      g.lineWidth = LW;
      g.strokeStyle = INK;
      g.lineJoin = 'round';
      // le chariot : une plate-forme et deux roues
      U.rr(g, px - 42, sol - 28, 84, 18, 8);
      g.fillStyle = '#5b6477';
      g.fill();
      g.stroke();
      for (const s of [-1, 1]) {
        g.beginPath();
        g.arc(px + s * 27, sol - 10, 13, 0, TAU);
        g.fillStyle = '#2d2a3e';
        g.fill();
        g.stroke();
        g.beginPath();
        g.arc(px + s * 27, sol - 10, 5, 0, TAU);
        g.fillStyle = '#cbd5e1';
        g.fill();
      }
      // l'oiseau regarde vers le haut
      U.drawBird(g, { enJeu: true, x: px, y: cy, r: 30, rot: -Math.PI / 2, bird: ch.bird, acc: ch.acc.id, flap: Math.sin(time * 16), t: time, vy: 0 });
      // la bouche grande ouverte : deux becs écartés et le fond rouge
      const ouv = 0.2 + 0.26 * bouche, by = cy - 33;
      g.beginPath();
      g.ellipse(px, by - 6, 15, 13, 0, 0, TAU);
      g.fillStyle = '#8f1d2c';
      g.fill();
      g.beginPath();
      g.ellipse(px, by - 1, 8, 5.5, 0, 0, TAU);
      g.fillStyle = '#ff8fa3';
      g.fill();
      g.fillStyle = '#ffa43b';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(px + s * 4, by + 4);
        g.lineTo(px + s * 22, by - 6 - ouv * 8);
        g.lineTo(px + s * (15 + ouv * 22), by - 30 - ouv * 6);
        g.lineTo(px + s * 5, by - 16);
        g.closePath();
        g.fill();
        g.stroke();
      }
      if (bouche > 0.2) {           // un éclat au moment du tir
        g.globalAlpha = Math.min(1, bouche);
        U.star4(g, px, by - 30, 16 + bouche * 8, '#fff3b0');
      }
      g.globalAlpha = 1;
    }

    function draw(g, time) {
      const W = api.W, H = api.H, ch = api.choice();
      const L = U.backdrop(W, H, ch.bg);
      U.drawLayer(g, L.far, 0, 0);
      U.drawLayer(g, L.hills, 0, H - 260);
      U.drawGround(g, L, H - SOL, W, 0);
      const py = yJoueur();
      for (const o of gros) dessineGros(g, o, px, py);
      for (const t of tirs) dessineTir(g, t, ch.bird.body || '#ffd43b');
      dessineJoueur(g, time, ch);

      g.lineWidth = LW;
      for (const p of parts) {
        g.globalAlpha = Math.min(1, p.life * 2);
        g.fillStyle = p.c;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
      for (const q of texts) {
        g.globalAlpha = Math.min(1, q.life * 2);
        U.label(g, q.s, q.x, q.y - (0.8 - Math.min(0.8, q.life)) * 70, 24, '#ffffff');
      }
      g.globalAlpha = 1;

      if (state !== 'over') {
        U.label(g, String(score), W / 2, 84, 72, '#ffffff');
        U.label(g, '♥'.repeat(Math.max(0, vies)), W / 2, 136, 30, '#ff8fd0');
        U.label(g, 'Niveau ' + (niveau + 1), W / 2, 172, 20, '#ffffff');
        // la barre qui monte jusqu'au prochain niveau
        U.rr(g, W / 2 - 60, 190, 120, 10, 5);
        g.fillStyle = 'rgba(45,42,62,0.35)';
        g.fill();
        U.rr(g, W / 2 - 60, 190, Math.max(8, 120 * tNiveau / 20), 10, 5);
        g.fillStyle = '#ffd43b';
        g.fill();
        if (duree < 5 && score === 0) U.label(g, 'Glisse pour te déplacer : il tire tout seul', W / 2, 232, 19, '#ffffff');
        if (banniere) {
          g.globalAlpha = Math.min(1, banniere.t * 1.5);
          const k = 1 + Math.max(0, banniere.t - 2) * 1.5;
          g.save();
          g.translate(W / 2, H * 0.4);
          g.scale(k, k);
          U.label(g, banniere.s, 0, 0, 54, '#ffd43b');
          U.label(g, banniere.sous, 0, 46, 24, '#ffffff');
          if (banniere.vite) U.label(g, 'Les gros oiseaux accélèrent !', 0, 80, 19, '#ffc9c9');
          g.restore();
          g.globalAlpha = 1;
        }
      }
      U.endCard(g, W, H, overT, time, score, best, 'ÉCLATÉ !');
    }

    // ----- commandes -----

    function onDown(x) {
      if (state === 'over') { if (overT > 0.8) reset(); return; }
      cible = x;
    }
    function onMove(x) { if (state === 'play') cible = x; }
    function onKey(k, bas) { touches[k] = bas; }

    return { reset: reset, update: update, draw: draw, onDown: onDown, onMove: onMove, onKey: onKey };
  }

  A.register({ id: 'blast', name: 'Bird Blast', icon: 'blast', desc: 'Éclate les gros oiseaux avec tes petits oiseaux', hasBest: true, create: create });
})();
