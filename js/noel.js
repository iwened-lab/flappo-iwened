/* Mini-jeux de Noël, faits vite et simples : la Tournée du Père Noël (lâche les cadeaux dans les cheminées),
 * les Boules de neige (touche les bonhommes, pas les lutins) et le Mémo de Noël (retrouve les paires). */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;
  const TAU = Math.PI * 2;

  function fond(g, api) {
    const L = U.backdrop(api.W, api.H, api.choice().bg);
    U.drawLayer(g, L.far, 0, 0);
    U.drawLayer(g, L.hills, 0, api.H - 260);
  }
  function rond(g, x, y, r, couleur) {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fillStyle = couleur;
    g.fill();
    g.stroke();
  }
  function eclats(liste, x, y, couleur, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = 80 + Math.random() * 200;
      liste.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, r: 3 + Math.random() * 3, life: 0.5 + Math.random() * 0.3, c: Math.random() < 0.6 ? couleur : '#ffffff' });
    }
  }
  function bougerEclats(parts, texts, dt) {
    for (const p of parts) { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    for (const q of texts) q.life -= dt;
    return [parts.filter((p) => p.life > 0), texts.filter((q) => q.life > 0)];
  }
  function dessinerEclats(g, parts, texts) {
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
      U.label(g, q.s, q.x, q.y - (0.8 - q.life) * 70, 26, q.c || '#ffffff');
    }
    g.globalAlpha = 1;
  }

  // ---------- 1. La Tournée du Père Noël ----------
  function tournee(api) {
    const SOL = 84, SY = 190, MAISONS = ['#ffb4a2', '#a5d8ff', '#ffe08a', '#b8e0a5', '#d0bfff'];
    let maisons, cadeaux, parts, texts, score, vies, best, state, overT, suivant, cool;
    const sx = () => api.W * 0.28;
    const sol = () => api.H - SOL;
    const vitesse = () => Math.min(400, 170 + score * 7);

    function maison() {
      const w = 120 + Math.random() * 50;
      maisons.push({ x: suivant, w: w, h: 80 + Math.random() * 70, fait: false, rate: false, c: MAISONS[Math.floor(Math.random() * MAISONS.length)] });
      suivant += w + 110 + Math.random() * 120;
    }
    function reset() {
      maisons = []; cadeaux = []; parts = []; texts = [];
      score = 0; vies = 3; cool = 0; overT = 0; state = 'play';
      best = api.getBest('tournee');
      suivant = sx() + 260;
      while (suivant < api.W + 200) maison();
    }
    function die() {
      if (state === 'over') return;
      state = 'over';
      overT = 0;
      if (score > best) { best = score; api.setBest('tournee', best); }
      api.reward(score * 3);                 // 3 Flappo Money par cheminée
      window.Quetes.partie('tournee');
    }
    function update(dt) {
      if (state === 'over') { overT += dt; [parts, texts] = bougerEclats(parts, texts, dt); return; }
      const v = vitesse();
      for (const m of maisons) m.x -= v * dt;
      suivant -= v * dt;
      while (suivant < api.W + 200) maison();
      maisons = maisons.filter((m) => m.x + m.w > -60);
      cool -= dt;
      const s = sol();
      for (let i = cadeaux.length - 1; i >= 0; i--) {
        const c = cadeaux[i];
        c.vy += 1100 * dt;
        c.y += c.vy * dt;
        let fini = c.y > s;
        for (const m of maisons) {
          if (fini) break;
          const cx = m.x + m.w * 0.66, haut = s - m.h - 34;
          if (!m.fait && c.y + 12 >= haut && c.y - 12 <= haut + 34 && Math.abs(c.x - cx) <= 15) {
            m.fait = true; score++; fini = true;
            eclats(parts, cx, haut, '#ffd43b', 16);
            texts.push({ x: cx, y: haut - 10, s: '+1', life: 0.8 });
          } else if (c.y + 12 >= s - m.h && c.x > m.x && c.x < m.x + m.w) {
            fini = true;                     // sur le toit : raté
            eclats(parts, c.x, s - m.h, '#ffffff', 6);
          }
        }
        if (fini) cadeaux.splice(i, 1);
      }
      for (const m of maisons) {
        if (!m.fait && !m.rate && m.x + m.w * 0.66 < sx() - 50) {
          m.rate = true; vies--;
          texts.push({ x: sx(), y: SY + 70, s: '−1 ♥', life: 0.9 });
        }
      }
      if (vies <= 0) die();
      [parts, texts] = bougerEclats(parts, texts, dt);
    }
    function draw(g, time) {
      const W = api.W, H = api.H, s = sol();
      fond(g, api);
      g.lineWidth = LW; g.strokeStyle = INK; g.lineJoin = 'round';
      g.fillStyle = '#ffffff';
      g.fillRect(0, s, W, SOL);
      g.beginPath(); g.moveTo(0, s); g.lineTo(W, s); g.stroke();
      for (const m of maisons) {
        const haut = s - m.h, cx = m.x + m.w * 0.66;
        g.fillStyle = m.c; g.fillRect(m.x, haut, m.w, m.h); g.strokeRect(m.x, haut, m.w, m.h);
        g.beginPath(); g.moveTo(m.x - 10, haut); g.lineTo(m.x + m.w / 2, haut - 46); g.lineTo(m.x + m.w + 10, haut); g.closePath();
        g.fillStyle = '#c1121f'; g.fill(); g.stroke();
        g.beginPath(); g.moveTo(m.x - 10, haut); g.lineTo(m.x + m.w * 0.3, haut - 30); g.lineTo(m.x + m.w * 0.3 + 18, haut - 26); g.lineTo(m.x + 24, haut);
        g.closePath(); g.fillStyle = '#ffffff'; g.fill();
        g.fillStyle = '#ffd43b'; g.fillRect(m.x + 16, haut + 22, 26, 26); g.strokeRect(m.x + 16, haut + 22, 26, 26);
        g.fillStyle = m.fait ? '#ffe9a8' : '#b45309';       // la cheminée devient dorée quand elle a son cadeau
        g.fillRect(cx - 15, haut - 34, 30, 40); g.strokeRect(cx - 15, haut - 34, 30, 40);
        g.fillStyle = '#ffffff'; g.fillRect(cx - 18, haut - 40, 36, 10); g.strokeRect(cx - 18, haut - 40, 36, 10);
      }
      for (const c of cadeaux) {
        g.fillStyle = '#ef4444'; g.fillRect(c.x - 12, c.y - 12, 24, 24); g.strokeRect(c.x - 12, c.y - 12, 24, 24);
        g.fillStyle = '#ffd43b'; g.fillRect(c.x - 3, c.y - 12, 6, 24); g.fillRect(c.x - 12, c.y - 3, 24, 6);
      }
      // le traîneau et l'oiseau
      const x = sx(), ch = api.choice();
      g.beginPath(); g.moveTo(x - 46, SY + 10); g.lineTo(x + 46, SY + 10); g.lineTo(x + 36, SY + 40); g.lineTo(x - 40, SY + 40); g.closePath();
      g.fillStyle = '#e63946'; g.fill(); g.stroke();
      g.beginPath(); g.moveTo(x - 56, SY + 50); g.quadraticCurveTo(x - 20, SY + 54, x + 54, SY + 50); g.stroke();
      U.drawBird(g, { enJeu: true, x: x, y: SY - 6, r: 26, bird: ch.bird, acc: ch.acc.id, flap: Math.sin(time * 10), t: time, vy: 0 });
      dessinerEclats(g, parts, texts);
      if (state !== 'over') {
        U.label(g, String(score), W / 2, 84, 72, '#ffffff');
        U.label(g, '♥'.repeat(Math.max(0, vies)), W / 2, 136, 30, '#ff8fd0');
        if (score === 0) U.label(g, 'Touche pour lâcher un cadeau', W / 2, 270, 20, '#ffffff');
      }
      U.endCard(g, W, H, overT, time, score, best, 'TOURNÉE FINIE !');
    }
    function onDown() {
      if (state === 'over') { if (overT > 0.8) reset(); return; }
      if (cool > 0) return;
      cool = 0.6;
      cadeaux.push({ x: sx(), y: SY + 40, vy: 0 });
    }
    return { reset: reset, update: update, draw: draw, onDown: onDown };
  }

  // ---------- 2. Les Boules de neige ----------
  function neige(api) {
    const DUREE = 30;
    let trous, cibles, parts, texts, score, best, reste, etat, overT, prochaine;
    function disposition() {
      const W = api.W, H = api.H, colonnes = 3, pas = Math.min(150, (W - 40) / colonnes);
      const x0 = W / 2 - pas, y0 = Math.max(250, H * 0.36);
      trous = [];
      for (let i = 0; i < 9; i++) trous.push({ x: x0 + (i % colonnes) * pas, y: y0 + Math.floor(i / colonnes) * (pas * 0.95), pas: pas });
    }
    function reset() {
      disposition();
      cibles = []; parts = []; texts = [];
      score = 0; reste = DUREE; overT = 0; etat = 'play'; prochaine = 0.4;
      best = api.getBest('neige');
    }
    function fin() {
      if (etat === 'over') return;
      etat = 'over'; overT = 0;
      if (score > best) { best = score; api.setBest('neige', best); }
      api.reward(Math.floor(score / 10));
      window.Quetes.partie('neige');
    }
    function update(dt) {
      if (etat === 'over') { overT += dt; [parts, texts] = bougerEclats(parts, texts, dt); return; }
      reste -= dt;
      if (reste <= 0) { fin(); return; }
      prochaine -= dt;
      if (prochaine <= 0) {
        const libres = trous.filter((t) => !cibles.some((c) => c.t === t));
        if (libres.length) {
          const x = Math.random();
          cibles.push({ t: libres[Math.floor(Math.random() * libres.length)], kind: x < 0.18 ? 'lutin' : x < 0.26 ? 'or' : 'bonhomme', age: 0, vie: Math.max(0.7, 1.5 - (DUREE - reste) * 0.025) });
        }
        prochaine = Math.max(0.28, 0.75 - (DUREE - reste) * 0.014);
      }
      for (const c of cibles) c.age += dt;
      cibles = cibles.filter((c) => c.age < c.vie);
      [parts, texts] = bougerEclats(parts, texts, dt);
    }
    const hauteur = (c) => Math.sin(Math.min(1, c.age / c.vie) * Math.PI);      // monte puis redescend
    function draw(g, time) {
      const W = api.W, H = api.H;
      fond(g, api);
      g.lineWidth = LW; g.strokeStyle = INK; g.lineJoin = 'round';
      g.fillStyle = '#ffffff'; g.fillRect(0, trous[0].y - 90, W, H);
      g.beginPath(); g.moveTo(0, trous[0].y - 90); g.lineTo(W, trous[0].y - 90); g.stroke();
      for (const t of trous) {
        g.beginPath(); g.ellipse(t.x, t.y + 28, t.pas * 0.3, t.pas * 0.1, 0, 0, TAU); g.fillStyle = '#9db4d8'; g.fill(); g.stroke();
      }
      // les cibles sortent du trou : on les découpe pour qu'elles ne passent pas sous la neige
      for (const c of cibles) {
        const t = c.t, h = hauteur(c), s = t.pas * 0.36, y = t.y + 28 - h * s * 1.2;
        g.save();
        g.beginPath(); g.rect(t.x - t.pas / 2, t.y - t.pas, t.pas, t.pas + 28); g.clip();
        if (c.kind === 'lutin') {
          rond(g, t.x, y, s * 0.62, '#ffb27a');
          g.beginPath(); g.moveTo(t.x - s * 0.7, y - s * 0.3); g.lineTo(t.x + s * 0.7, y - s * 0.3); g.lineTo(t.x - s * 0.2, y - s * 1.5); g.closePath();
          g.fillStyle = '#1f8a3f'; g.fill(); g.stroke();
          rond(g, t.x - s * 0.2, y - s * 1.5, s * 0.14, '#ffffff');
        } else {
          rond(g, t.x, y + s * 0.5, s * 0.72, c.kind === 'or' ? '#ffe08a' : '#ffffff');
          rond(g, t.x, y - s * 0.2, s * 0.5, c.kind === 'or' ? '#ffd43b' : '#ffffff');
          g.fillStyle = INK; g.beginPath(); g.arc(t.x - s * 0.17, y - s * 0.3, s * 0.07, 0, TAU); g.arc(t.x + s * 0.17, y - s * 0.3, s * 0.07, 0, TAU); g.fill();
          g.beginPath(); g.moveTo(t.x, y - s * 0.18); g.lineTo(t.x + s * 0.5, y - s * 0.1); g.lineTo(t.x, y - s * 0.02); g.closePath(); g.fillStyle = '#ff8c1a'; g.fill(); g.stroke();
          g.fillStyle = '#2d2a3e'; g.fillRect(t.x - s * 0.4, y - s * 0.72, s * 0.8, s * 0.14); g.fillRect(t.x - s * 0.26, y - s * 1.05, s * 0.52, s * 0.36);
        }
        g.restore();
      }
      dessinerEclats(g, parts, texts);
      if (etat !== 'over') {
        U.label(g, String(score), W / 2, 84, 72, '#ffffff');
        U.label(g, Math.ceil(reste) + ' s', W / 2, 136, 30, reste < 6 ? '#ff5d5d' : '#ffffff');
        if (score === 0 && reste > DUREE - 3) U.label(g, 'Touche les bonhommes, pas les lutins !', W / 2, 176, 19, '#ffffff');
      }
      U.endCard(g, W, H, overT, time, score, best, 'TEMPS ÉCOULÉ !');
    }
    function onDown(px, py) {
      if (etat === 'over') { if (overT > 0.8) reset(); return; }
      for (let i = cibles.length - 1; i >= 0; i--) {
        const c = cibles[i], t = c.t, s = t.pas * 0.36, h = hauteur(c), y = t.y + 28 - h * s * 1.2;
        if (h > 0.15 && Math.hypot(px - t.x, py - (y + s * 0.2)) < s * 1.1) {
          const pts = c.kind === 'or' ? 30 : c.kind === 'lutin' ? -15 : 10;
          score = Math.max(0, score + pts);
          eclats(parts, t.x, y, c.kind === 'lutin' ? '#1f8a3f' : '#ffffff', 14);
          texts.push({ x: t.x, y: y - 20, s: (pts > 0 ? '+' : '') + pts, life: 0.8, c: pts > 0 ? '#ffffff' : '#ff8f8f' });
          cibles.splice(i, 1);
          return;
        }
      }
    }
    return { reset: reset, update: update, draw: draw, onDown: onDown };
  }

  // ---------- 3. Le Mémo de Noël ----------
  function memo(api) {
    const SYMBOLES = ['🎄', '🎅', '🧝', '⛄', '🎁', '🔔', '⭐', '🦌'];
    let cartes, ouvertes, coups, score, best, attente, etat, overT;
    function melange() {
      const l = SYMBOLES.concat(SYMBOLES);
      for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
      return l;
    }
    function reset() {
      cartes = melange().map((s) => ({ s: s, ouverte: false, trouvee: false }));
      ouvertes = []; coups = 0; score = 0; attente = 0; overT = 0; etat = 'play';
      best = api.getBest('memo');
    }
    function grille() {
      const W = api.W, H = api.H, cote = Math.min(100, (W - 56) / 4), pas = cote + 10;
      const x0 = W / 2 - pas * 1.5, y0 = Math.max(230, H * 0.3);
      return { cote: cote, pas: pas, x0: x0, y0: y0 };
    }
    function fin() {
      etat = 'over'; overT = 0;
      score = Math.max(10, 100 - Math.max(0, coups - 8) * 6);     // 8 coups = parfait
      if (score > best) { best = score; api.setBest('memo', best); }
      api.reward(Math.floor(score / 5));
      window.Quetes.partie('memo');
    }
    function update(dt) {
      if (etat === 'over') { overT += dt; return; }
      if (attente > 0) {
        attente -= dt;
        if (attente <= 0 && ouvertes.length === 2) {
          const [a, b] = ouvertes.map((i) => cartes[i]);
          if (a.s === b.s) { a.trouvee = b.trouvee = true; } else { a.ouverte = b.ouverte = false; }
          ouvertes = [];
          if (cartes.every((c) => c.trouvee)) fin();
        }
      }
    }
    function draw(g, time) {
      const W = api.W, H = api.H, G = grille();
      fond(g, api);
      g.lineWidth = LW; g.strokeStyle = INK; g.lineJoin = 'round';
      cartes.forEach((c, i) => {
        const x = G.x0 + (i % 4) * G.pas - G.cote / 2, y = G.y0 + Math.floor(i / 4) * G.pas;
        U.rr(g, x, y, G.cote, G.cote, 14);
        if (c.ouverte || c.trouvee) {
          g.fillStyle = c.trouvee ? '#d7f5dd' : '#ffffff'; g.fill(); g.stroke();
          g.font = Math.floor(G.cote * 0.6) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
          g.fillText(c.s, x + G.cote / 2, y + G.cote / 2 + 3);
        } else {
          g.fillStyle = '#e63946'; g.fill(); g.stroke();
          U.label(g, '❄', x + G.cote / 2, y + G.cote / 2, Math.floor(G.cote * 0.45), '#ffffff');
        }
      });
      if (etat !== 'over') {
        U.label(g, String(coups), W / 2, 84, 72, '#ffffff');
        U.label(g, coups === 1 ? 'coup' : 'coups', W / 2, 136, 26, '#ffffff');
      }
      U.endCard(g, W, H, overT, time, score, best, 'BRAVO !');
    }
    function onDown(px, py) {
      if (etat === 'over') { if (overT > 0.8) reset(); return; }
      if (attente > 0) return;
      const G = grille();
      for (let i = 0; i < cartes.length; i++) {
        const c = cartes[i], x = G.x0 + (i % 4) * G.pas - G.cote / 2, y = G.y0 + Math.floor(i / 4) * G.pas;
        if (px < x || px > x + G.cote || py < y || py > y + G.cote || c.ouverte || c.trouvee) continue;
        c.ouverte = true;
        ouvertes.push(i);
        if (ouvertes.length === 2) { coups++; attente = cartes[ouvertes[0]].s === cartes[ouvertes[1]].s ? 0.35 : 0.8; }
        return;
      }
    }
    return { reset: reset, update: update, draw: draw, onDown: onDown };
  }

  A.register({ id: 'tournee', name: 'Père Noël', icon: 'sapin', desc: 'Lâche les cadeaux dans les cheminées', hasBest: true, create: tournee });
  A.register({ id: 'neige', name: 'Boules de neige', icon: 'flocon', desc: 'Touche les bonhommes, pas les lutins', hasBest: true, create: neige });
  A.register({ id: 'memo', name: 'Mémo de Noël', icon: 'cloche', desc: 'Retrouve les paires', hasBest: true, create: memo });
})();
