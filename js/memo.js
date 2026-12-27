/* Mémo : retrouve les paires de cartes. Un seul jeu pour toute l'année : les images suivent la fête du moment
 * (Nouvel An, Halloween), sinon ce sont des animaux et des fruits. Plus de thème Noël : c'est fini. Les cartes se retournent en s'animant.
 * La difficulté change la taille de la grille : facile 3×3, moyen 4×4, dur 5×5, extrême 6×6.
 * Quand la grille a un nombre impair de cartes (3×3, 5×5), la case du milieu est une étoile « joker » déjà retournée. */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;
  const TAU = Math.PI * 2;

  const THEMES = {
    // pas d'étoile ⭐ dans les images : c'est la carte « joker » du milieu des grilles impaires
    nouvelan: { symboles: ['🎉', '🎊', '🥂', '🎆', '🎈', '🎩', '🕛', '🎇', '🍾', '🥳'], dos: '#7c3aed', motif: '★' },
    halloween: { symboles: ['🎃', '👻', '🦇', '🕷️', '🍬', '🧙', '💀', '🕸️', '🌙', '🧛'], dos: '#f97316', motif: '☽' },
    normal: { symboles: ['🐶', '🐱', '🐼', '🦊', '🐸', '🐙', '🦄', '🐢', '🍎', '🍓', '🍌', '🍉', '🍇', '🍒', '🌻', '🌈', '🐝', '🍕'], dos: '#3b82f6', motif: '?' }
  };
  // taille de la grille et bonus de score (une petite grille se gagne plus facilement)
  const NIVEAUX = [
    { n: 3, nom: 'Facile', mult: 0.4 },
    { n: 4, nom: 'Moyen', mult: 0.7 },
    { n: 5, nom: 'Dur', mult: 1 },
    { n: 6, nom: 'Extrême', mult: 1.4 }
  ];

  function memo(api) {
    let cartes, ouvertes, coups, score, best, attente, etat, overT, theme, duree, niveau, paires;

    function melanger(l) {
      for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
      return l;
    }
    function reset() {
      const fete = window.Fete && window.Fete.active ? window.Fete.active() : '';
      theme = THEMES[fete] || THEMES.normal;
      niveau = NIVEAUX[Math.min(NIVEAUX.length - 1, Math.max(0, api.difficulty()))];
      paires = Math.floor((niveau.n * niveau.n) / 2);
      // les images de la fête, complétées par les animaux et les fruits si la grille est grande
      const reserve = melanger(THEMES.normal.symboles.filter((s) => theme.symboles.indexOf(s) < 0));
      const choisis = melanger(theme.symboles.slice()).concat(reserve).slice(0, paires);
      cartes = melanger(choisis.concat(choisis)).map((s) => ({ s: s, ouverte: false, trouvee: false, f: 0, pop: 0, vib: 0 }));
      if (niveau.n % 2) cartes.splice((niveau.n * niveau.n - 1) / 2, 0, { s: '⭐', joker: true, ouverte: true, trouvee: true, f: 1, pop: 0, vib: 0 });
      ouvertes = []; coups = 0; score = 0; attente = 0; overT = 0; duree = 0; etat = 'play';
      best = api.getBest('memo');
    }
    function grille() {
      const W = api.W, H = api.H, n = niveau.n, ecart = n >= 5 ? 6 : 10;
      const y0 = n >= 6 ? 196 : Math.max(214, H * 0.3);
      // la grille tient dans le téléphone : la largeur et la hauteur limitent la taille des cartes
      const cote = Math.max(36, Math.min(100, (W - 36 - (n - 1) * ecart) / n, (H - y0 - 90 - (n - 1) * ecart) / n));
      const pas = cote + ecart;
      return { cote: cote, pas: pas, x0: W / 2 - (pas * n - ecart) / 2, y0: y0, n: n };
    }
    const place = (G, i) => ({ x: G.x0 + (i % G.n) * G.pas, y: G.y0 + Math.floor(i / G.n) * G.pas });
    // les 4 boutons de difficulté, en bas : visibles avant de jouer
    function boutonsNiveau() {
      const W = api.W, H = api.H, w = Math.min(104, (W - 40 - 24) / 4);
      return NIVEAUX.map((v, i) => ({ i: i, v: v, x: W / 2 + (i - 1.5) * (w + 8), y: H - 52, w: w, h: 38 }));
    }

    function fin() {
      etat = 'over'; overT = 0;
      // parfait = une paire par coup ; chaque coup de trop retire des points ; les grandes grilles valent plus
      score = Math.round(Math.max(10, 100 - Math.max(0, coups - paires) * (48 / paires)) * niveau.mult);
      if (score > best) { best = score; api.setBest('memo', best); }
      api.reward(Math.floor(score / 5));
      window.Quetes.partie('memo');
    }
    function update(dt) {
      duree += dt;
      for (const c of cartes) {
        const but = c.ouverte || c.trouvee ? 1 : 0;
        c.f += (but - c.f) * Math.min(1, dt * 16);
        if (Math.abs(but - c.f) < 0.01) c.f = but;
        c.pop = Math.max(0, c.pop - dt);
        c.vib = Math.max(0, c.vib - dt);
      }
      if (etat === 'over') { overT += dt; return; }
      if (attente > 0) {
        attente -= dt;
        if (attente <= 0 && ouvertes.length === 2) {
          const [a, b] = ouvertes.map((i) => cartes[i]);
          if (a.s === b.s) { a.trouvee = b.trouvee = true; a.pop = b.pop = 0.4; } else { a.ouverte = b.ouverte = false; }
          ouvertes = [];
          if (cartes.every((c) => c.trouvee)) fin();
        } else if (attente <= 0.55 && ouvertes.length === 2 && cartes[ouvertes[0]].s !== cartes[ouvertes[1]].s) {
          cartes[ouvertes[0]].vib = cartes[ouvertes[1]].vib = 0.3;      // les deux cartes secouent la tête
        }
      }
    }
    function draw(g, time) {
      const W = api.W, H = api.H, G = grille();
      const L = U.backdrop(W, H, api.choice().bg);
      U.drawLayer(g, L.far, 0, 0);
      U.drawLayer(g, L.hills, 0, H - 260);
      g.lineWidth = LW; g.strokeStyle = INK; g.lineJoin = 'round';
      cartes.forEach((c, i) => {
        const p = place(G, i), cx = p.x + G.cote / 2, cy = p.y + G.cote / 2;
        const sx = Math.max(0.04, Math.abs(Math.cos(c.f * Math.PI)));          // la carte se retourne
        const bond = c.pop > 0 ? 1 + Math.sin((1 - c.pop / 0.4) * Math.PI) * 0.16 : 1;
        const tremble = c.vib > 0 ? Math.sin(time * 70) * 5 * (c.vib / 0.3) : 0;
        g.save();
        g.translate(cx + tremble, cy);
        g.scale(sx * bond, bond);
        U.rr(g, -G.cote / 2, -G.cote / 2, G.cote, G.cote, 14);
        if (c.f > 0.5) {
          g.fillStyle = c.joker ? '#ffe9a8' : c.trouvee ? '#d7f5dd' : '#ffffff'; g.fill(); g.stroke();
          g.font = Math.floor(G.cote * 0.6) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
          g.fillText(c.s, 0, 3);
        } else {
          g.fillStyle = theme.dos; g.fill(); g.stroke();
          U.rr(g, -G.cote / 2 + 8, -G.cote / 2 + 8, G.cote - 16, G.cote - 16, 9);
          g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2.5; g.stroke();
          U.label(g, theme.motif, 0, 1, Math.floor(G.cote * 0.45), '#ffffff');
        }
        g.restore();
      });
      if (etat !== 'over') {
        const trouvees = cartes.filter((c) => c.trouvee && !c.joker).length / 2;
        U.label(g, String(coups), W / 2, 84, 72, '#ffffff');
        U.label(g, coups === 1 ? 'coup' : 'coups', W / 2, 136, 26, '#ffffff');
        U.label(g, trouvees + ' / ' + paires + ' paires · ' + niveau.nom + ' ' + niveau.n + '×' + niveau.n, W / 2, 176, 20, '#ffffff');
        if (coups === 0 && duree < 7 && niveau.n < 6) U.label(g, 'Touche deux cartes : trouve les paires', W / 2, 204, 18, '#ffffff');
        // avant le premier coup, on peut changer la taille de la grille
        if (coups === 0 && attente <= 0) {
          for (const b of boutonsNiveau()) {
            const on = b.i === NIVEAUX.indexOf(niveau);
            g.lineWidth = 3.5; g.strokeStyle = INK;
            U.rr(g, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, b.h / 2);
            g.fillStyle = on ? '#ff9f1c' : 'rgba(255,255,255,0.92)'; g.fill(); g.stroke();
            U.label(g, b.v.n + '×' + b.v.n, b.x, b.y + 1, 17, on ? '#ffffff' : INK);
          }
        }
      }
      U.endCard(g, W, H, overT, time, score, best, 'BRAVO !');
    }
    function onDown(px, py) {
      if (etat === 'over') { if (overT > 0.8) reset(); return; }
      if (attente > 0) return;
      if (coups === 0) {
        for (const b of boutonsNiveau()) {
          if (Math.abs(px - b.x) <= b.w / 2 && Math.abs(py - b.y) <= b.h / 2) {
            if (b.i !== NIVEAUX.indexOf(niveau)) { api.setDifficulty(b.i); reset(); }
            return;
          }
        }
      }
      const G = grille();
      for (let i = 0; i < cartes.length; i++) {
        const c = cartes[i], p = place(G, i);
        if (px < p.x || px > p.x + G.cote || py < p.y || py > p.y + G.cote || c.ouverte || c.trouvee) continue;
        c.ouverte = true;
        ouvertes.push(i);
        if (ouvertes.length === 2) { coups++; attente = cartes[ouvertes[0]].s === cartes[ouvertes[1]].s ? 0.45 : 0.9; }
        return;
      }
    }
    return { reset: reset, update: update, draw: draw, onDown: onDown };
  }

  A.register({ id: 'memo', name: 'Mémo', icon: 'cartes', desc: 'Retrouve les paires de cartes : la grille grandit avec la difficulté', hasBest: true, create: memo });
})();
