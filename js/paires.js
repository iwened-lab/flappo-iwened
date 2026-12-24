/* Mémo : retrouve les paires de cartes (la version de tous les jours, sans Noël).
 * Les images changent avec la fête du moment : fête du Nouvel An ou d'Halloween, sinon des animaux et des fruits. */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;

  const NORMAL = ['🐶', '🐱', '🐼', '🦊', '🐸', '🐙', '🦄', '🐢', '🍎', '🍓', '🍌', '🍉', '🍇', '🍒', '🌻', '🌈'];
  const FETES = {
    nouvelan: ['🎉', '🎊', '🥂', '🎆', '🎈', '🎩', '🕛', '🎇', '⭐', '🍾'],
    halloween: ['🎃', '👻', '🦇', '🕷️', '🍬', '🧙', '💀', '🕸️', '🌙', '🧛']
  };
  const DOS = { nouvelan: '#7c3aed', halloween: '#f97316' };

  function memo(api) {
    let cartes, ouvertes, coups, score, best, attente, etat, overT, fete;
    function symboles() {
      const pool = (FETES[fete] || NORMAL).slice();
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      const huit = pool.slice(0, 8);
      const l = huit.concat(huit);
      for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
      return l;
    }
    function reset() {
      fete = window.Fete && window.Fete.active ? window.Fete.active() : '';
      cartes = symboles().map((s) => ({ s: s, ouverte: false, trouvee: false }));
      ouvertes = []; coups = 0; score = 0; attente = 0; overT = 0; etat = 'play';
      best = api.getBest('paires');
    }
    function grille() {
      const W = api.W, H = api.H, cote = Math.min(100, (W - 56) / 4), pas = cote + 10;
      const x0 = W / 2 - pas * 1.5, y0 = Math.max(230, H * 0.3);
      return { cote: cote, pas: pas, x0: x0, y0: y0 };
    }
    function fin() {
      etat = 'over'; overT = 0;
      score = Math.max(10, 100 - Math.max(0, coups - 8) * 6);     // 8 coups = parfait
      if (score > best) { best = score; api.setBest('paires', best); }
      api.reward(Math.floor(score / 5));
      window.Quetes.partie('paires');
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
      const L = U.backdrop(W, H, api.choice().bg);
      U.drawLayer(g, L.far, 0, 0);
      U.drawLayer(g, L.hills, 0, H - 260);
      g.lineWidth = LW; g.strokeStyle = INK; g.lineJoin = 'round';
      cartes.forEach((c, i) => {
        const x = G.x0 + (i % 4) * G.pas - G.cote / 2, y = G.y0 + Math.floor(i / 4) * G.pas;
        U.rr(g, x, y, G.cote, G.cote, 14);
        if (c.ouverte || c.trouvee) {
          g.fillStyle = c.trouvee ? '#d7f5dd' : '#ffffff'; g.fill(); g.stroke();
          g.font = Math.floor(G.cote * 0.6) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
          g.fillText(c.s, x + G.cote / 2, y + G.cote / 2 + 3);
        } else {
          g.fillStyle = DOS[fete] || '#3b82f6'; g.fill(); g.stroke();
          U.label(g, '?', x + G.cote / 2, y + G.cote / 2, Math.floor(G.cote * 0.5), '#ffffff');
        }
      });
      if (etat !== 'over') {
        U.label(g, String(coups), W / 2, 84, 72, '#ffffff');
        U.label(g, coups === 1 ? 'coup' : 'coups', W / 2, 136, 26, '#ffffff');
        if (coups === 0) U.label(g, 'Retrouve les paires !', W / 2, 176, 19, '#ffffff');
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

  A.register({ id: 'paires', name: 'Mémo', icon: 'cartes', desc: 'Retrouve les paires', hasBest: true, create: memo });
})();
