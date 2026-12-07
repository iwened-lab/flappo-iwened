/* Socle commun : registre des jeux, thèmes (oiseaux, accessoires, tuyaux, décors) et dessins partagés */
(function () {
  'use strict';

  const INK = '#2d2a3e';                  // contour : violet très sombre, plus doux que le noir pur
  const LW = 3;                           // épaisseur des contours (unités de jeu)
  const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

  // need = meilleur score requis ; 'secret' = code 1264 × 0 ; 'secret2' = code 310113 × 0 (cosmétiques secrets)
  const BIRDS = [
    { id: 'jaune', name: 'Jaune', need: 0, body: '#ffd43b', belly: '#fff3b0', wing: '#ffffff', tail: '#f08c00' },
    { id: 'bleu', name: 'Bleu ciel', need: 5, body: '#4cc9f0', belly: '#e6f9ff', wing: '#ffffff', tail: '#2a8fc4' },
    { id: 'rouge', name: 'Rouge feu', need: 10, body: '#ff5d5d', belly: '#ffe0dc', wing: '#ffd166', tail: '#c92a2a' },
    { id: 'vert', name: 'Vert menthe', need: 15, body: '#6ddc8a', belly: '#e6ffee', wing: '#ffffff', tail: '#2b9e5e' },
    { id: 'rose', name: 'Rose bonbon', need: 25, body: '#ff8fd0', belly: '#ffe6f6', wing: '#ffffff', tail: '#d6479a' },
    { id: 'violet', name: 'Violet néon', need: 40, body: '#b388ff', belly: '#f1e8ff', wing: '#ffffff', tail: '#6a3fd1' },
    { id: 'galaxie', name: 'Galaxie', need: 80, body: '#2e2a7a', belly: '#6f63ff', wing: '#8f85ff', tail: '#15133f', stars: true },
    { id: 'or', name: 'Or royal', need: 'secret', body: '#f2a900', belly: '#fff6c9', wing: '#fff1a8', tail: '#b07800', metal: true },
    { id: 'furry', name: 'Furry', need: 'secret2', body: '#ff8a3d', belly: '#ffb374', wing: '#ff7a1a', tail: '#d9531e', look: 'furry' },
    { id: 'asterion', name: 'Asterion', need: 'secret2', body: '#f2c9a0', belly: '#f2c9a0', wing: '#e9b98f', tail: '#2a1d15', look: 'asterion', beak: '#e3a27c' }
  ];

  const ACCESSORIES = [
    { id: 'aucun', name: 'Nu', need: 0 },
    { id: 'casquette', name: 'Casquette', need: 3 },
    { id: 'lunettes', name: 'Lunettes', need: 12 },
    { id: 'couronne', name: 'Couronne', need: 30 },
    { id: 'halo', name: 'Auréole', need: 60 },
    { id: 'chapeau', name: 'Chapeau Israël', need: 'secret2' },
    { id: 'coupe', name: 'Coupe de cheveux', need: 'secret2' }
  ];

  const PIPES = [
    { id: 'vert', name: 'Vert', need: 0, main: '#63c93e', light: '#b8f08a', dark: '#2f7d1c' },
    { id: 'glace', name: 'Glace', need: 10, main: '#4fb3ff', light: '#c4ecff', dark: '#1d5fb0' },
    { id: 'lave', name: 'Lave', need: 20, main: '#ff6f3c', light: '#ffc2a3', dark: '#a8321a' },
    { id: 'or', name: 'Or', need: 'secret', main: '#e89b00', light: '#ffe27a', dark: '#8a5a00' }
  ];

  const BACKGROUNDS = [
    { id: 'jour', name: 'Jour', need: 0, top: '#4cc9f0', bottom: '#d9f6ff', hill: '#8ee36b', hill2: '#5cc24a',
      cloud: '#ffffff', ground: '#8be04e', groundDark: '#6cc13a', dirt: '#f3d27e', dirtDark: '#e0b35a', ui: '#4cc9f0', sun: '#ffe066' },
    { id: 'coucher', name: 'Coucher', need: 8, top: '#ff7a59', bottom: '#ffd29a', hill: '#f08a5d', hill2: '#c8553d',
      cloud: '#ffe9d6', ground: '#f4a259', groundDark: '#e08a3e', dirt: '#e9c46a', dirtDark: '#d4a84b', ui: '#ff7a59', sun: '#ffd166' },
    { id: 'nuit', name: 'Nuit', need: 20, top: '#1b1a4a', bottom: '#4b3d8f', hill: '#2d2b6b', hill2: '#211f55',
      cloud: '#7e78c9', ground: '#3e8e6a', groundDark: '#2f7356', dirt: '#5b4a7a', dirtDark: '#48396a', ui: '#a78bfa', moon: true, stars: true },
    { id: 'or', name: 'Or', need: 'secret', top: '#ffd84d', bottom: '#fff4c2', hill: '#f7c04a', hill2: '#e6a222',
      cloud: '#fffbe6', ground: '#ffc93c', groundDark: '#f0b020', dirt: '#f9dc7a', dirtDark: '#e9c25a', ui: '#f59e0b', sun: '#fff7d1' },
    // Décors secrets (code 310113 × 0) : un dessin propre à chacun (theme)
    { id: 'israel', name: 'Israël', need: 'secret2', theme: 'israel', top: '#1e90d6', bottom: '#eaf6ff', hill: '#bfe3f7', hill2: '#8fcbef',
      cloud: '#ffffff', ground: '#f2e2b0', groundDark: '#dcc88f', dirt: '#e8cf8f', dirtDark: '#d4b874', ui: '#1e90d6' },
    { id: 'asterion', name: 'Astérion', need: 'secret2', theme: 'asterion', clouds: false, top: '#241812', bottom: '#5a2c22', hill: '#6b2e26', hill2: '#44201a',
      cloud: '#4a2a22', ground: '#8a5a3b', groundDark: '#6d4128', dirt: '#4a2c1a', dirtDark: '#3a2014', ui: '#e63946' },
    { id: 'furry', name: 'Furry', need: 'secret2', theme: 'furry', top: '#b5246b', bottom: '#ff9a5c', hill: '#ff8a3d', hill2: '#d9531e',
      cloud: '#ffd7b0', ground: '#ff9f3d', groundDark: '#e27320', dirt: '#7a3a1a', dirtDark: '#5e2a10', ui: '#ff5a1f' }
  ];

  const U = {};
  U.scale = 1;   // pixels d'écran par unité de jeu, réglé par app.js : tout est dessiné à cette résolution, donc net

  U.canvasOf = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };

  // Générateur pseudo-aléatoire à graine : les décors sont toujours identiques
  U.rng = function (seed) {
    return function () {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
  };

  U.rr = function (g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };

  // need 'secret' = premier code ; 'secret2' = second code ; sinon le meilleur score
  U.unlocked = function (item, best, secret, secret2) {
    if (item.need === 'secret') return !!secret;
    if (item.need === 'secret2') return !!secret2;
    return best >= item.need;
  };

  // Titre avec contour
  U.label = function (g, s, x, y, size, fill, align) {
    g.font = '900 ' + size + 'px ' + FONT;
    g.textAlign = align || 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = Math.max(3, size * 0.13);
    g.strokeStyle = INK;
    g.strokeText(s, x, y);
    g.fillStyle = fill || '#ffffff';
    g.fillText(s, x, y);
  };

  // Texte simple, sans contour
  U.text = function (g, s, x, y, size, color, align) {
    g.font = '900 ' + size + 'px ' + FONT;
    g.textAlign = align || 'center';
    g.textBaseline = 'middle';
    g.fillStyle = color || INK;
    g.fillText(s, x, y);
  };

  // Carte crème, contour net
  U.card = function (g, cx, cy, w, h) {
    U.rr(g, cx - w / 2, cy - h / 2, w, h, 26);
    g.fillStyle = '#fffbef';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = INK;
    g.stroke();
  };

  // Gros bouton orange
  U.button = function (g, cx, cy, w, h, s) {
    U.rr(g, cx - w / 2, cy - h / 2, w, h, h / 2);
    g.fillStyle = '#ff9f1c';
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = INK;
    g.stroke();
    U.label(g, s, cx, cy + 1, Math.round(h * 0.46), '#ffffff');
  };

  // Carte de fin de partie, commune aux petits jeux
  U.endCard = function (g, W, H, overT, time, score, best, title) {
    if (overT < 0.4) return;
    const a = Math.min(1, (overT - 0.4) * 3), cy = H * 0.42;
    g.globalAlpha = a;
    U.card(g, W / 2, cy, 320, 300);
    U.label(g, title, W / 2, cy - 100, 46, '#ff5d5d');
    U.text(g, 'SCORE', W / 2, cy - 52, 20, INK);
    U.label(g, String(score), W / 2, cy - 6, 56, '#ffffff');
    U.text(g, 'Meilleur : ' + best, W / 2, cy + 44, 22, INK);
    if (overT > 0.8) {
      const pulse = 1 + Math.sin(time * 5) * 0.03;
      g.save();
      g.translate(W / 2, cy + 110);
      g.scale(pulse, pulse);
      U.button(g, 0, 0, 200, 52, 'REJOUER');
      g.restore();
    }
    g.globalAlpha = 1;
  };

  // ---------- L'oiseau ----------
  // Les deux skins secrets reprennent les dessins de l'utilisateur : Furry (chat orange en colère)
  // et Asterion (visage en dessin simplifié : cheveux bruns en bataille, barbe, yeux bruns, sweat rouge).
  U.drawBird = function (g, o) {
    const r = o.r, b = o.bird;
    const lw = Math.max(2, r * 0.15);
    const flap = o.flap || 0;
    const look = b.look || '';
    const BROWN = '#2a1d15';

    g.save();
    g.translate(o.x, o.y);
    g.rotate(o.rot || 0);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.lineWidth = lw;
    g.strokeStyle = INK;

    // queue
    g.fillStyle = b.tail;
    g.beginPath();
    g.moveTo(-r * 0.62, -r * 0.12);
    g.lineTo(-r * 1.32, -r * 0.5);
    g.lineTo(-r * 1.12, r * 0.34);
    g.closePath();
    g.fill();
    g.stroke();

    // oreilles pointues du skin Furry (derrière le corps)
    if (look === 'furry') {
      g.fillStyle = b.body;
      const ears = [
        [[-0.9, -0.5], [-0.42, -0.72], [-0.7, -1.42]],
        [[0.0, -0.8], [0.6, -0.64], [0.44, -1.4]]
      ];
      for (const e of ears) {
        g.beginPath();
        g.moveTo(e[0][0] * r, e[0][1] * r);
        g.lineTo(e[2][0] * r, e[2][1] * r);
        g.lineTo(e[1][0] * r, e[1][1] * r);
        g.closePath();
        g.fill();
        g.stroke();
      }
    }

    // corps
    if (b.metal) {
      const gr = g.createLinearGradient(0, -r, 0, r);
      gr.addColorStop(0, '#fffbe0');
      gr.addColorStop(0.45, b.body);
      gr.addColorStop(1, '#b57a00');
      g.fillStyle = gr;
    } else {
      g.fillStyle = b.body;
    }
    g.beginPath();
    g.ellipse(0, 0, r * 1.04, r * 0.92, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    if (b.stars) {
      g.fillStyle = '#ffffff';
      for (const p of [[-0.4, -0.35], [0.1, 0.42], [-0.05, -0.1], [0.55, -0.1]]) {
        g.beginPath();
        g.arc(p[0] * r, p[1] * r, r * 0.07, 0, Math.PI * 2);
        g.fill();
      }
    }

    // ventre clair
    g.fillStyle = b.belly;
    g.beginPath();
    g.ellipse(-r * 0.02, r * 0.3, r * 0.6, r * 0.4, 0, 0, Math.PI * 2);
    g.fill();

    // col du sweat à capuche rouge (Asterion), dessiné dans le corps
    if (look === 'asterion') {
      g.save();
      g.beginPath();
      g.ellipse(0, 0, r * 1.04, r * 0.92, 0, 0, Math.PI * 2);
      g.clip();
      g.fillStyle = '#d62828';
      g.beginPath();
      g.moveTo(-r * 1.2, r * 0.66);
      g.quadraticCurveTo(0, r * 0.84, r * 1.2, r * 0.64);
      g.lineTo(r * 1.2, r * 1.2);
      g.lineTo(-r * 1.2, r * 1.2);
      g.closePath();
      g.fill();
      g.restore();
      g.beginPath();
      g.moveTo(-r * 0.98, r * 0.68);
      g.quadraticCurveTo(0, r * 0.86, r * 0.98, r * 0.64);
      g.stroke();
    }

    // barbe de Asterion : une ombre sombre et quelques poils
    if (look === 'asterion') {
      g.fillStyle = BROWN;
      g.beginPath();
      g.ellipse(r * 0.14, r * 0.4, r * 0.56, r * 0.26, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#5a4131';
      for (const p of [[-0.3, 0.5], [-0.05, 0.6], [0.2, 0.58], [0.42, 0.48], [-0.18, 0.36], [0.12, 0.3], [0.36, 0.36], [0.0, 0.46], [0.5, 0.3]]) {
        g.beginPath();
        g.arc(p[0] * r, p[1] * r, r * 0.035, 0, Math.PI * 2);
        g.fill();
      }
    }

    // grand sourire aux dents du skin Furry, moustaches à la place du bec
    if (look === 'furry') {
      g.fillStyle = '#3d0a18';
      g.beginPath();
      g.moveTo(-r * 0.72, r * 0.02);
      g.quadraticCurveTo(-r * 0.02, r * 0.98, r * 0.7, r * 0.0);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#ffffff';
      g.lineWidth = lw * 0.6;
      for (const x of [-0.5, -0.2, 0.1, 0.4]) {
        g.beginPath();
        g.moveTo(x * r - r * 0.1, r * 0.02);
        g.lineTo(x * r + r * 0.1, r * 0.02);
        g.lineTo(x * r, r * 0.22);
        g.closePath();
        g.fill();
        g.stroke();
      }
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(r * 0.9, r * 0.1);
      g.lineTo(r * 1.5, -r * 0.06);
      g.moveTo(r * 0.92, r * 0.22);
      g.lineTo(r * 1.48, r * 0.3);
      g.moveTo(r * 0.8, r * 0.34);
      g.lineTo(r * 1.3, r * 0.5);
      g.lineWidth = lw * 0.8;
      g.stroke();
      g.lineWidth = lw;
    }

    // joue (pas pour le chat furry)
    if (look !== 'furry') {
      g.fillStyle = 'rgba(255, 90, 120, 0.55)';
      g.beginPath();
      g.ellipse(r * 0.26, r * 0.38, r * 0.17, r * 0.11, 0, 0, Math.PI * 2);
      g.fill();
    }

    // aile qui bat (le chat furry n'en a pas, comme sur le dessin)
    if (look !== 'furry') {
      g.save();
      g.translate(-r * 0.22, r * 0.08);
      g.rotate(-0.2 + flap * 0.65);
      g.fillStyle = b.wing;
      g.beginPath();
      g.ellipse(0, 0, r * 0.6, r * 0.34, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
    }

    // cheveux bruns en bataille de Asterion (sur la tête, avant l'œil)
    if (look === 'asterion') {
      g.fillStyle = BROWN;
      g.beginPath();
      g.moveTo(-r * 0.95, -r * 0.2);
      g.lineTo(-r * 0.92, -r * 0.78);
      g.lineTo(-r * 0.62, -r * 0.92);
      g.lineTo(-r * 0.5, -r * 1.2);
      g.lineTo(-r * 0.18, -r * 1.02);
      g.lineTo(r * 0.08, -r * 1.34);
      g.lineTo(r * 0.42, -r * 1.08);
      g.lineTo(r * 0.7, -r * 1.12);
      g.lineTo(r * 0.6, -r * 0.8);
      g.lineTo(r * 0.98, -r * 0.66);
      g.lineTo(r * 0.78, -r * 0.46);
      g.lineTo(r * 0.3, -r * 0.62);
      g.lineTo(-r * 0.3, -r * 0.6);
      g.closePath();
      g.fill();
      g.stroke();
    }

    // œil (en X quand on est mort)
    const ex = r * 0.42, ey = -r * 0.2, er = r * 0.36;
    if (o.dead) {
      g.beginPath();
      g.moveTo(ex - er * 0.6, ey - er * 0.6);
      g.lineTo(ex + er * 0.6, ey + er * 0.6);
      g.moveTo(ex + er * 0.6, ey - er * 0.6);
      g.lineTo(ex - er * 0.6, ey + er * 0.6);
      g.stroke();
    } else if (look === 'furry') {
      // œil rouge, en colère, avec un sourcil qui descend vers l'avant
      g.fillStyle = '#ff2a3d';
      g.beginPath();
      g.ellipse(ex, ey + r * 0.04, er * 1.05, er * 0.62, -0.3, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = INK;
      g.beginPath();
      g.arc(ex + er * 0.35, ey + r * 0.06, er * 0.26, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = lw * 1.4;
      g.beginPath();
      g.moveTo(ex - er * 1.2, ey - er * 0.95);
      g.lineTo(ex + er * 1.0, ey - er * 0.35);
      g.stroke();
      g.lineWidth = lw;
    } else {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(ex, ey, er, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = look === 'asterion' ? '#6b3e1e' : INK;   // iris brun pour Asterion
      g.beginPath();
      g.arc(ex + er * 0.3, ey + er * 0.08, er * 0.55, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(ex + er * 0.08, ey - er * 0.22, er * 0.2, 0, Math.PI * 2);
      g.fill();
      if (look === 'asterion') {
        // sourcil brun épais, comme sur la photo
        g.strokeStyle = BROWN;
        g.lineWidth = lw * 1.3;
        g.beginPath();
        g.moveTo(ex - er * 1.0, ey - er * 1.08);
        g.lineTo(ex + er * 0.9, ey - er * 0.9);
        g.stroke();
        g.strokeStyle = INK;
        g.lineWidth = lw;
      }
    }

    // bec court (le skin Furry n'en a pas)
    if (look !== 'furry') {
      g.fillStyle = b.beak || '#ff9f1c';
      g.beginPath();
      g.moveTo(r * 0.86, -r * 0.1);
      g.quadraticCurveTo(r * 1.2, -r * 0.08, r * 1.18, r * 0.12);
      g.quadraticCurveTo(r * 1.0, r * 0.26, r * 0.84, r * 0.2);
      g.closePath();
      g.fill();
      g.stroke();
    }

    // petit sourire en coin, comme sur la photo
    if (look === 'asterion') {
      g.beginPath();
      g.moveTo(r * 0.5, r * 0.36);
      g.quadraticCurveTo(r * 0.66, r * 0.5, r * 0.8, r * 0.34);
      g.lineWidth = lw * 0.8;
      g.stroke();
      g.lineWidth = lw;
    }

    // accessoires
    const acc = o.acc || 'aucun';
    if (acc === 'casquette') {
      g.fillStyle = '#e63946';
      U.rr(g, -r * 0.62, -r * 1.0, r * 1.05, r * 0.55, r * 0.25);
      g.fill();
      g.stroke();
      g.fillStyle = '#b52a35';
      U.rr(g, r * 0.05, -r * 0.5, r * 0.62, r * 0.16, r * 0.08);
      g.fill();
      g.stroke();
    } else if (acc === 'lunettes') {
      g.fillStyle = 'rgba(190, 240, 255, 0.6)';
      g.beginPath();
      g.arc(ex, ey, er * 1.2, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = lw * 1.3;
      g.stroke();
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(ex - er * 1.2, ey);
      g.lineTo(-r * 0.9, ey - r * 0.12);
      g.stroke();
    } else if (acc === 'couronne') {
      g.fillStyle = '#ffd43b';
      g.beginPath();
      g.moveTo(-r * 0.55, -r * 0.8);
      g.lineTo(-r * 0.62, -r * 1.36);
      g.lineTo(-r * 0.25, -r * 1.02);
      g.lineTo(0, -r * 1.46);
      g.lineTo(r * 0.25, -r * 1.02);
      g.lineTo(r * 0.62, -r * 1.36);
      g.lineTo(r * 0.55, -r * 0.8);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#ff4d6d';
      g.beginPath();
      g.arc(0, -r * 1.1, r * 0.08, 0, Math.PI * 2);
      g.fill();
    } else if (acc === 'halo') {
      g.strokeStyle = '#fff176';
      g.lineWidth = lw * 1.4;
      g.beginPath();
      g.ellipse(-r * 0.05, -r * 1.22, r * 0.5, r * 0.15, 0, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = lw;
    } else if (acc === 'chapeau') {
      // calotte en dôme (comme le dessin) : deux bandes bleues qui suivent la courbe, étoile de David au centre
      const dome = () => {
        g.beginPath();
        g.moveTo(-r * 0.8, -r * 0.56);
        g.bezierCurveTo(-r * 0.84, -r * 1.3, r * 0.84, -r * 1.3, r * 0.8, -r * 0.56);
        g.closePath();
      };
      dome();
      g.fillStyle = '#ffffff';
      g.fill();
      g.save();
      dome();
      g.clip();
      // ombre sur le côté droit : le dôme paraît rond, pas plat
      const dg = g.createLinearGradient(-r * 0.8, 0, r * 0.8, 0);
      dg.addColorStop(0, '#ffffff');
      dg.addColorStop(0.55, '#eef2f8');
      dg.addColorStop(1, '#aab6cc');
      g.fillStyle = dg;
      g.fillRect(-r * 1.2, -r * 1.5, r * 2.4, r * 1.5);
      // bande bleue du haut
      g.strokeStyle = '#1e90d6';
      g.lineWidth = r * 0.12;
      g.beginPath();
      g.moveTo(-r * 0.95, -r * 0.8);
      g.quadraticCurveTo(0, -r * 1.2, r * 0.95, -r * 0.8);
      g.stroke();
      // bande bleue du bas, près du bord
      g.lineWidth = r * 0.14;
      g.beginPath();
      g.moveTo(-r * 1.0, -r * 0.52);
      g.quadraticCurveTo(0, -r * 0.7, r * 1.0, -r * 0.52);
      g.stroke();
      g.restore();
      // contour du dôme
      dome();
      g.stroke();
      // étoile de David (contour bleu) entre les deux bandes
      g.strokeStyle = '#1e90d6';
      g.lineWidth = lw * 0.9;
      const sr = r * 0.12, sy = -r * 0.8;
      for (const dir of [-1, 1]) {
        g.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = (dir < 0 ? -Math.PI / 2 : Math.PI / 2) + i * Math.PI * 2 / 3;
          const px = Math.cos(a) * sr, py = sy + Math.sin(a) * sr;
          if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.closePath();
        g.stroke();
      }
      g.strokeStyle = INK;
      g.lineWidth = lw;
    } else if (acc === 'coupe') {
      // coupe de cheveux brune en balayage, avec des mèches sombres
      g.fillStyle = '#a8674a';
      g.beginPath();
      g.moveTo(-r * 0.74, -r * 0.72);
      g.quadraticCurveTo(-r * 0.7, -r * 1.36, -r * 0.05, -r * 1.34);
      g.quadraticCurveTo(r * 0.55, -r * 1.3, r * 1.02, -r * 0.66);
      g.quadraticCurveTo(r * 0.5, -r * 0.98, r * 0.02, -r * 0.94);
      g.quadraticCurveTo(-r * 0.4, -r * 0.86, -r * 0.74, -r * 0.72);
      g.closePath();
      g.fill();
      g.stroke();
      g.lineWidth = lw * 0.6;
      g.beginPath();
      g.moveTo(-r * 0.3, -r * 1.16);
      g.quadraticCurveTo(r * 0.1, -r * 1.12, r * 0.55, -r * 0.9);
      g.moveTo(-r * 0.46, -r * 1.0);
      g.quadraticCurveTo(-r * 0.1, -r * 0.98, r * 0.3, -r * 0.8);
      g.moveTo(r * 0.1, -r * 1.2);
      g.quadraticCurveTo(r * 0.4, -r * 1.1, r * 0.8, -r * 0.78);
      g.stroke();
      g.lineWidth = lw;
    }
    g.restore();
  };

  // ---------- Tuyaux ----------
  U.drawTube = function (g, x, y, w, h, p, low) {
    g.fillStyle = p.main;
    g.fillRect(x, y, w, h);
    if (!low) {
      g.fillStyle = p.light;
      g.fillRect(x + w * 0.14, y, w * 0.14, h);
      g.fillStyle = p.dark;
      g.fillRect(x + w * 0.76, y, w * 0.12, h);
    }
    g.lineWidth = LW;
    g.strokeStyle = INK;
    g.strokeRect(x, y, w, h);
  };

  U.drawCap = function (g, x, y, w, h, p, low) {
    g.fillStyle = p.main;
    U.rr(g, x, y, w, h, 8);
    g.fill();
    if (!low) {
      g.fillStyle = p.light;
      g.fillRect(x + w * 0.12, y + 6, w * 0.12, h - 12);
      g.fillStyle = p.dark;
      g.fillRect(x + w * 0.78, y + 6, w * 0.1, h - 12);
    }
    g.lineWidth = LW;
    g.strokeStyle = INK;
    U.rr(g, x, y, w, h, 8);
    g.stroke();
  };

  // ---------- Décors : calques prérendus à la résolution de l'écran ----------
  // Chaque calque est dessiné en unités de jeu, mais stocké en pixels réels : il reste net en plein écran
  function layer(w, h, S, paint) {
    const c = U.canvasOf(w * S, h * S), g = c.getContext('2d');
    g.setTransform(S, 0, 0, S, 0, 0);
    paint(g);
    return { canvas: c, w: w, h: h };
  }

  // ---------- Dessins des décors à thème ----------
  // Étoile de David blanche, contour bleu : le soleil du décor Israël
  function starOfDavid(g, x, y, R) {
    g.lineWidth = LW * 0.9;
    for (const dir of [-1, 1]) {
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (dir < 0 ? -Math.PI / 2 : Math.PI / 2) + i * Math.PI * 2 / 3;
        const px = x + Math.cos(a) * R, py = y + Math.sin(a) * R;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath();
      g.fillStyle = '#ffffff';
      g.fill();
      g.strokeStyle = '#1e90d6';
      g.stroke();
    }
    g.strokeStyle = INK;
  }

  // Le visage du chat furry, en guise de soleil : oreilles, yeux rouges, grand sourire
  function furryFace(g, x, y, R) {
    g.lineWidth = LW;
    g.strokeStyle = INK;
    g.fillStyle = '#ff8a3d';
    const ears = [[[-0.9, -0.3], [-0.62, -1.25], [-0.12, -0.7]], [[0.12, -0.7], [0.62, -1.25], [0.9, -0.3]]];
    for (const e of ears) {
      g.beginPath();
      g.moveTo(x + e[0][0] * R, y + e[0][1] * R);
      g.lineTo(x + e[1][0] * R, y + e[1][1] * R);
      g.lineTo(x + e[2][0] * R, y + e[2][1] * R);
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.beginPath();
    g.arc(x, y, R, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#ff2a3d';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(x + s * R * 0.4, y - R * 0.12, R * 0.26, R * 0.16, -s * 0.35, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.fillStyle = '#3d0a18';
    g.beginPath();
    g.moveTo(x - R * 0.6, y + R * 0.2);
    g.quadraticCurveTo(x, y + R * 0.95, x + R * 0.6, y + R * 0.2);
    g.closePath();
    g.fill();
    g.stroke();
  }

  // Bibliothèque remplie de DVD (comme la pièce de la photo), avec une lumière rouge
  function shelves(g, W, H) {
    const rand = U.rng(53);
    const cols = ['#e63946', '#ffd43b', '#3a86ff', '#f1f1f1', '#1d1d2b', '#ff7b00', '#2a9d8f', '#8d5524', '#b5179e'];
    for (let row = 0; row < 4; row++) {
      const plank = H * (0.135 + row * 0.135);   // dessus de la planche du bas
      const rowH = H * 0.112;
      let x = 0;
      while (x < W) {
        const w = H * (0.014 + rand() * 0.01);
        if (rand() > 0.06) {
          const h = rowH * (0.8 + rand() * 0.18);
          g.fillStyle = cols[Math.floor(rand() * cols.length)];
          g.fillRect(x, plank - h, w - 1, h);
        }
        x += w;
      }
      g.fillStyle = '#6b3f24';
      g.fillRect(0, plank, W, H * 0.014);
    }
    const gx = W * 0.8, gy = H * 0.16;
    const glow = g.createRadialGradient(gx, gy, 0, gx, gy, H * 0.3);
    glow.addColorStop(0, 'rgba(230, 57, 70, 0.4)');
    glow.addColorStop(1, 'rgba(230, 57, 70, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H * 0.6);
  }

  // Dessin du thème d'un décor, sur le ciel (R = taille du soleil)
  U.paintTheme = function (g, bg, W, H, R) {
    const x = W * 0.8, y = H * 0.16;
    if (bg.theme === 'israel') starOfDavid(g, x, y, R);
    else if (bg.theme === 'furry') furryFace(g, x, y, R);
    else if (bg.theme === 'asterion') shelves(g, W, H);
  };

  function buildFar(W, H, bg, S) {
    return layer(W, H, S, function (g) {
      const grd = g.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, bg.top);
      grd.addColorStop(0.7, bg.bottom);
      grd.addColorStop(1, bg.bottom);
      g.fillStyle = grd;
      g.fillRect(0, 0, W, H);

      const rand = U.rng(7);
      if (bg.stars) {
        g.fillStyle = '#ffffff';
        const n = Math.round(W / 5);
        for (let i = 0; i < n; i++) {
          const x = rand() * W, y = rand() * H * 0.72, r = 0.7 + rand() * 1.9;
          g.beginPath();
          g.arc(x, y, r, 0, Math.PI * 2);
          g.fill();
        }
      }

      if (bg.theme) U.paintTheme(g, bg, W, H, 46);
      const sx = W * 0.8, sy = H * 0.16;
      if (bg.sun) {
        g.beginPath();
        g.arc(sx, sy, 46, 0, Math.PI * 2);
        g.fillStyle = bg.sun;
        g.fill();
        g.lineWidth = LW;
        g.strokeStyle = INK;
        g.stroke();
      }
      if (bg.moon) {
        g.beginPath();
        g.arc(sx, sy, 40, 0, Math.PI * 2);
        g.fillStyle = '#fef9c3';
        g.fill();
        g.lineWidth = LW;
        g.strokeStyle = INK;
        g.stroke();
        g.fillStyle = 'rgba(45, 42, 62, 0.16)';
        for (const p of [[-12, -8, 7], [10, 6, 5], [-4, 16, 4]]) {
          g.beginPath();
          g.arc(sx + p[0], sy + p[1], p[2], 0, Math.PI * 2);
          g.fill();
        }
      }
    });
  }

  function buildClouds(W, bg, S) {
    return layer(W, 300, S, function (g) {
      const rand = U.rng(31);
      const n = Math.max(3, Math.round(W / 280));
      const puffs = [[-36, 8, 24], [-6, -8, 34], [28, 4, 28], [56, 12, 19]];
      for (let i = 0; i < n; i++) {
        const cx = 110 + rand() * Math.max(10, W - 220);
        const cy = 50 + rand() * 170;
        const s = 0.8 + rand() * 0.5;
        g.strokeStyle = INK;
        g.lineWidth = LW * 2;
        for (const p of puffs) {
          g.beginPath();
          g.arc(cx + p[0] * s, cy + p[1] * s, p[2] * s, 0, Math.PI * 2);
          g.stroke();
        }
        g.fillStyle = bg.cloud;
        for (const p of puffs) {
          g.beginPath();
          g.arc(cx + p[0] * s, cy + p[1] * s, p[2] * s, 0, Math.PI * 2);
          g.fill();
        }
      }
    });
  }

  function buildHills(W, bg, S) {
    return layer(W, 260, S, function (g) {
      const ridge = (base, amp, color, ph) => {
        const top = [];
        for (let x = 0; x <= W; x += 3) {
          const p = (x / W) * Math.PI * 2;   // périodique : pas de couture quand ça défile
          top.push([x, base + Math.sin(p * 2 + ph) * amp + Math.sin(p * 3 + ph * 1.7) * amp * 0.4]);
        }
        g.beginPath();
        g.moveTo(0, 260);
        for (const q of top) g.lineTo(q[0], q[1]);
        g.lineTo(W, 260);
        g.closePath();
        g.fillStyle = color;
        g.fill();
        g.beginPath();
        top.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
        g.lineWidth = LW;
        g.strokeStyle = INK;
        g.stroke();
      };
      ridge(70, 34, bg.hill2, 0.4);
      ridge(130, 26, bg.hill, 2.0);
    });
  }

  // Motif du sol (40 unités, se répète) : herbe au-dessus, terre dessous
  function buildGround(bg, S) {
    return layer(40, 96, S, function (g) {
      g.fillStyle = bg.dirt;
      g.fillRect(0, 0, 40, 96);
      g.fillStyle = bg.dirtDark;
      for (const p of [[9, 48], [29, 70], [20, 30]]) {
        g.beginPath();
        g.arc(p[0], p[1], 3.2, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = bg.ground;
      g.fillRect(0, 0, 40, 22);
      g.fillStyle = bg.groundDark;
      g.fillRect(6, 0, 10, 22);
      g.fillRect(26, 0, 10, 22);
      g.strokeStyle = INK;
      g.lineWidth = LW;
      g.beginPath();
      g.moveTo(0, 22);
      g.lineTo(40, 22);
      g.stroke();
    });
  }

  let backdropKey = '', backdropVal = null;
  // Renvoie les calques du décor pour une taille, un thème et une résolution donnés (mis en cache)
  U.backdrop = function (W, H, bg) {
    const S = U.scale || 1;
    const key = [W, H, bg.id, S].join('|');
    if (key !== backdropKey) {
      backdropKey = key;
      backdropVal = {
        far: buildFar(W, H, bg, S),
        clouds: buildClouds(W, bg, S),
        hills: buildHills(W, bg, S),
        ground: buildGround(bg, S)
      };
    }
    return backdropVal;
  };

  // Colle un calque à la position (unités de jeu)
  U.drawLayer = function (g, L, x, y) {
    g.drawImage(L.canvas, x, y, L.w, L.h);
  };

  // Sol qui défile : le motif se répète jusqu'au bord, puis le trait du dessus
  U.drawGround = function (g, L, gy, W, scroll) {
    const P = L.ground.w;
    for (let x = -((scroll || 0) % P); x < W; x += P) U.drawLayer(g, L.ground, x, gy);
    g.strokeStyle = INK;
    g.lineWidth = LW;
    g.beginPath();
    g.moveTo(0, gy);
    g.lineTo(W, gy);
    g.stroke();
  };

  // ---------- Pièce Flappo Money : disque doré, oiseau gravé dans le métal (creusé, pas posé dessus) ----------
  U.drawCoin = function (g, x, y, r) {
    g.save();
    g.translate(x, y);
    const gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    gr.addColorStop(0, '#fff6c2');
    gr.addColorStop(0.5, '#ffc93c');
    gr.addColorStop(1, '#b97a00');
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fillStyle = gr;
    g.fill();
    g.lineWidth = Math.max(1, r * 0.12);
    g.strokeStyle = INK;
    g.stroke();
    // anneau en relief autour de l'oiseau
    g.beginPath();
    g.arc(0, 0, r * 0.8, 0, Math.PI * 2);
    g.lineWidth = Math.max(1, r * 0.06);
    g.strokeStyle = '#a86a00';
    g.stroke();
    // l'oiseau : un bord clair en bas à droite, puis le creux sombre de la gravure
    const bird = (dx, dy, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(dx - r * 0.04, dy + r * 0.05, r * 0.42, r * 0.28, 0, 0, Math.PI * 2);
      g.moveTo(dx + r * 0.32, dy - r * 0.04);
      g.lineTo(dx + r * 0.6, dy + r * 0.04);
      g.lineTo(dx + r * 0.32, dy + r * 0.14);
      g.closePath();
      g.moveTo(dx - r * 0.36, dy + r * 0.02);
      g.lineTo(dx - r * 0.66, dy - r * 0.16);
      g.lineTo(dx - r * 0.62, dy + r * 0.2);
      g.closePath();
      g.fill();
    };
    bird(r * 0.025, r * 0.025, '#fff1a8');
    bird(0, 0, '#9a6100');
    g.fillStyle = '#fff1a8';
    g.beginPath();
    g.arc(r * 0.18, -r * 0.06, r * 0.05, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };

  // Une pièce sur un petit canevas, à côté d'un prix
  U.coin = function (px) {
    const c = U.canvasOf(px * 2, px * 2), g = c.getContext('2d');
    g.scale(2, 2);
    U.drawCoin(g, px / 2, px / 2, px / 2 - 1);
    c.style.width = px + 'px';
    c.style.height = px + 'px';
    c.style.display = 'inline-block';
    c.style.verticalAlign = 'middle';
    c.style.margin = '0 3px 0 0';
    c.style.background = 'none';
    c.style.borderRadius = '0';
    return c;
  };

  window.ARCADE = {
    INK: INK,
    LW: LW,
    FONT: FONT,
    BIRDS: BIRDS,
    ACCESSORIES: ACCESSORIES,
    PIPES: PIPES,
    BACKGROUNDS: BACKGROUNDS,
    unlocked: U.unlocked,
    util: U,
    games: [],
    register: function (game) { this.games.push(game); }
  };
})();
