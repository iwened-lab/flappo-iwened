/* Mémo : retrouve les paires de cartes. Un seul jeu pour toute l'année : les images suivent la fête du moment
 * (Noël, Nouvel An, Halloween), sinon ce sont des animaux et des fruits. Les cartes se retournent en s'animant. */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;
  const TAU = Math.PI * 2;

  const THEMES = {
    noel: { symboles: ['🎄', '🎅', '🧝', '⛄', '🎁', '🔔', '⭐', '🦌'], dos: '#e63946', motif: '❄' },
    nouvelan: { symboles: ['🎉', '🎊', '🥂', '🎆', '🎈', '🎩', '🕛', '🎇', '⭐', '🍾'], dos: '#7c3aed', motif: '★' },
    halloween: { symboles: ['🎃', '👻', '🦇', '🕷️', '🍬', '🧙', '💀', '🕸️', '🌙', '🧛'], dos: '#f97316', motif: '☽' },
    normal: { symboles: ['🐶', '🐱', '🐼', '🦊', '🐸', '🐙', '🦄', '🐢', '🍎', '🍓', '🍌', '🍉', '🍇', '🍒', '🌻', '🌈'], dos: '#3b82f6', motif: '?' }
  };

  function memo(api) {
    let cartes, ouvertes, coups, score, best, attente, etat, overT, theme, duree;

    function melanger(l) {
      for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
      return l;
    }
    function reset() {
      const fete = window.Fete && window.Fete.active ? window.Fete.active() : '';
      theme = THEMES[fete] || THEMES.normal;
      const huit = melanger(theme.symboles.slice()).slice(0, 8);
      cartes = melanger(huit.concat(huit)).map((s) => ({ s: s, ouverte: false, trouvee: false, f: 0, pop: 0, vib: 0 }));
      ouvertes = []; coups = 0; score = 0; attente = 0; overT = 0; duree = 0; etat = 'play';
      best = api.getBest('memo');
    }
    function grille() {
      const W = api.W, H = api.H, cote = Math.min(100, (W - 56) / 4), pas = cote + 10;
      return { cote: cote, pas: pas, x0: W / 2 - pas * 1.5, y0: Math.max(230, H * 0.3) };
    }
    const place = (G, i) => ({ x: G.x0 + (i % 4) * G.pas - G.cote / 2, y: G.y0 + Math.floor(i / 4) * G.pas });

    function fin() {
      etat = 'over'; overT = 0;
      score = Math.max(10, 100 - Math.max(0, coups - 8) * 6);     // 8 coups = parfait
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
          g.fillStyle = c.trouvee ? '#d7f5dd' : '#ffffff'; g.fill(); g.stroke();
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
        const paires = cartes.filter((c) => c.trouvee).length / 2;
        U.label(g, String(coups), W / 2, 84, 72, '#ffffff');
        U.label(g, coups === 1 ? 'coup' : 'coups', W / 2, 136, 26, '#ffffff');
        U.label(g, paires + ' / 8 paires', W / 2, 176, 20, '#ffffff');
        if (coups === 0 && duree < 7) U.label(g, 'Touche deux cartes : trouve les paires', W / 2, 208, 18, '#ffffff');
      }
      U.endCard(g, W, H, overT, time, score, best, 'BRAVO !');
    }
    function onDown(px, py) {
      if (etat === 'over') { if (overT > 0.8) reset(); return; }
      if (attente > 0) return;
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

  A.register({ id: 'memo', name: 'Mémo', icon: 'cartes', desc: 'Retrouve les paires de cartes', hasBest: true, create: memo });
})();
