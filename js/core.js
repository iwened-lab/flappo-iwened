/* Socle commun : registre des jeux, thèmes (oiseaux, accessoires, tuyaux, décors) et dessins partagés */
(function () {
  'use strict';

  const INK = '#2d2a3e';                  // contour : violet très sombre, plus doux que le noir pur
  const LW = 3;                           // épaisseur des contours (unités de jeu)
  const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

  // need = meilleur score requis ; 'secret' = débloqué avec le code de la calculatrice
  const BIRDS = [
    { id: 'jaune', name: 'Jaune', need: 0, body: '#ffd43b', belly: '#fff3b0', wing: '#ffffff', tail: '#f08c00' },
    { id: 'bleu', name: 'Bleu ciel', need: 5, body: '#4cc9f0', belly: '#e6f9ff', wing: '#ffffff', tail: '#2a8fc4' },
    { id: 'rouge', name: 'Rouge feu', need: 10, body: '#ff5d5d', belly: '#ffe0dc', wing: '#ffd166', tail: '#c92a2a' },
    { id: 'vert', name: 'Vert menthe', need: 15, body: '#6ddc8a', belly: '#e6ffee', wing: '#ffffff', tail: '#2b9e5e' },
    { id: 'rose', name: 'Rose bonbon', need: 25, body: '#ff8fd0', belly: '#ffe6f6', wing: '#ffffff', tail: '#d6479a' },
    { id: 'violet', name: 'Violet néon', need: 40, body: '#b388ff', belly: '#f1e8ff', wing: '#ffffff', tail: '#6a3fd1' },
    { id: 'galaxie', name: 'Galaxie', need: 80, body: '#2e2a7a', belly: '#6f63ff', wing: '#8f85ff', tail: '#15133f', stars: true },
    { id: 'or', name: 'Or royal', need: 'secret', body: '#f2a900', belly: '#fff6c9', wing: '#fff1a8', tail: '#b07800', metal: true }
  ];

  const ACCESSORIES = [
    { id: 'aucun', name: 'Nu', need: 0 },
    { id: 'casquette', name: 'Casquette', need: 3 },
    { id: 'lunettes', name: 'Lunettes', need: 12 },
    { id: 'couronne', name: 'Couronne', need: 30 },
    { id: 'halo', name: 'Auréole', need: 60 }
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
      cloud: '#fffbe6', ground: '#ffc93c', groundDark: '#f0b020', dirt: '#f9dc7a', dirtDark: '#e9c25a', ui: '#f59e0b', sun: '#fff7d1' }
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

  U.unlocked = function (item, best, secret) {
    return item.need === 'secret' ? !!secret : best >= item.need;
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
  U.drawBird = function (g, o) {
    const r = o.r, b = o.bird;
    const lw = Math.max(2, r * 0.15);
    const flap = o.flap || 0;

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

    // joue
    g.fillStyle = 'rgba(255, 90, 120, 0.55)';
    g.beginPath();
    g.ellipse(r * 0.26, r * 0.38, r * 0.17, r * 0.11, 0, 0, Math.PI * 2);
    g.fill();

    // aile qui bat
    g.save();
    g.translate(-r * 0.22, r * 0.08);
    g.rotate(-0.2 + flap * 0.65);
    g.fillStyle = b.wing;
    g.beginPath();
    g.ellipse(0, 0, r * 0.6, r * 0.34, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();

    // œil (en X quand on est mort)
    const ex = r * 0.42, ey = -r * 0.2, er = r * 0.36;
    if (o.dead) {
      g.beginPath();
      g.moveTo(ex - er * 0.6, ey - er * 0.6);
      g.lineTo(ex + er * 0.6, ey + er * 0.6);
      g.moveTo(ex + er * 0.6, ey - er * 0.6);
      g.lineTo(ex - er * 0.6, ey + er * 0.6);
      g.stroke();
    } else {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(ex, ey, er, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = INK;
      g.beginPath();
      g.arc(ex + er * 0.3, ey + er * 0.08, er * 0.55, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(ex + er * 0.08, ey - er * 0.22, er * 0.2, 0, Math.PI * 2);
      g.fill();
    }

    // bec court
    g.fillStyle = '#ff9f1c';
    g.beginPath();
    g.moveTo(r * 0.86, -r * 0.1);
    g.quadraticCurveTo(r * 1.2, -r * 0.08, r * 1.18, r * 0.12);
    g.quadraticCurveTo(r * 1.0, r * 0.26, r * 0.84, r * 0.2);
    g.closePath();
    g.fill();
    g.stroke();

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
