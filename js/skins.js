/* Nouveaux cosmétiques : les skins des créateurs (leur logo avec des ailes d'ange), des oiseaux dessinés,
 * des accessoires, des tuyaux et des décors. Chargé juste après core.js : il complète les mêmes listes.
 * Repères d'un oiseau : centre (0, 0), rayon r, l'œil en (0.42 r, -0.2 r). */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;
  const TOUR = Math.PI * 2;

  // ---------- Petits outils ----------
  function peindre(g, couleur, contour) {
    if (couleur) { g.fillStyle = couleur; g.fill(); }
    if (contour !== false) g.stroke();
  }
  function ov(g, x, y, rx, ry, couleur, contour, angle) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, angle || 0, 0, TOUR);
    peindre(g, couleur, contour);
  }
  function forme(g, r, points, couleur, contour) {
    g.beginPath();
    points.forEach((p, i) => (i ? g.lineTo(p[0] * r, p[1] * r) : g.moveTo(p[0] * r, p[1] * r)));
    g.closePath();
    peindre(g, couleur, contour);
  }
  function trait(g, r, points, couleur, epais) {
    g.save();
    if (couleur) g.strokeStyle = couleur;
    if (epais) g.lineWidth = epais;
    g.beginPath();
    points.forEach((p, i) => (i ? g.lineTo(p[0] * r, p[1] * r) : g.moveTo(p[0] * r, p[1] * r)));
    g.stroke();
    g.restore();
  }
  function decoupe(g, r, dessin) {
    g.save();
    g.beginPath();
    g.ellipse(0, 0, r * 1.04, r * 0.92, 0, 0, TOUR);
    g.clip();
    dessin();
    g.restore();
  }
  const queue = (g, r, couleur) => forme(g, r, [[-0.62, -0.12], [-1.32, -0.5], [-1.12, 0.34]], couleur);
  const corps = (g, r, couleur) => ov(g, 0, 0, r * 1.04, r * 0.92, couleur);
  const ventre = (g, r, couleur) => ov(g, -r * 0.02, r * 0.3, r * 0.6, r * 0.4, couleur, false);
  function aile(g, r, flap, couleur) {
    g.save();
    g.translate(-r * 0.22, r * 0.08);
    g.rotate(-0.2 + flap * 0.65);
    ov(g, 0, 0, r * 0.6, r * 0.34, couleur);
    g.restore();
  }
  function croix(g, x, y, s) {
    g.beginPath();
    g.moveTo(x - s, y - s);
    g.lineTo(x + s, y + s);
    g.moveTo(x + s, y - s);
    g.lineTo(x - s, y + s);
    g.stroke();
  }
  // L'œil habituel : blanc, iris et reflet (une croix quand on a perdu)
  function oeil(g, r, o, iris, blanc, x, y, taille) {
    const ex = r * (x === undefined ? 0.42 : x), ey = r * (y === undefined ? -0.2 : y), er = r * (taille || 0.36);
    if (o.dead) { croix(g, ex, ey, er * 0.6); return; }
    ov(g, ex, ey, er, er, blanc || '#ffffff');
    ov(g, ex + er * 0.3, ey + er * 0.08, er * 0.55, er * 0.55, iris || INK, false);
    ov(g, ex + er * 0.08, ey - er * 0.22, er * 0.2, er * 0.2, '#ffffff', false);
  }
  function bec(g, r, couleur) {
    g.beginPath();
    g.moveTo(r * 0.86, -r * 0.1);
    g.quadraticCurveTo(r * 1.2, -r * 0.08, r * 1.18, r * 0.12);
    g.quadraticCurveTo(r * 1.0, r * 0.26, r * 0.84, r * 0.2);
    g.closePath();
    peindre(g, couleur || '#ff9f1c');
  }
  const joue = (g, r) => ov(g, r * 0.26, r * 0.38, r * 0.17, r * 0.11, 'rgba(255, 90, 120, 0.55)', false);

  // ---------- Les créateurs : leur logo, avec des ailes d'ange de chaque côté ----------
  function aileAnge(g, r, flap, cote, lw) {
    g.save();
    g.scale(cote, 1);
    g.translate(r * 0.82, -r * 0.08);
    g.rotate(-0.08 - flap * 0.3);
    g.beginPath();
    g.moveTo(-r * 0.15, -r * 0.25);
    g.bezierCurveTo(r * 0.15, -r * 1.15, r * 0.9, -r * 1.2, r * 1.34, -r * 1.0);
    g.quadraticCurveTo(r * 1.24, -r * 0.76, r * 0.95, -r * 0.66);
    g.quadraticCurveTo(r * 1.26, -r * 0.56, r * 1.18, -r * 0.36);
    g.quadraticCurveTo(r * 0.94, -r * 0.26, r * 0.74, -r * 0.28);
    g.quadraticCurveTo(r * 0.98, -r * 0.08, r * 0.88, r * 0.1);
    g.quadraticCurveTo(r * 0.62, r * 0.18, r * 0.44, r * 0.06);
    g.quadraticCurveTo(r * 0.5, r * 0.36, r * 0.24, r * 0.44);
    g.quadraticCurveTo(-r * 0.05, r * 0.42, -r * 0.15, r * 0.25);
    g.closePath();
    peindre(g, '#ffffff');
    g.strokeStyle = '#a9bbe8';
    g.lineWidth = lw * 0.7;
    g.beginPath();
    g.moveTo(r * 0.18, -r * 0.5);
    g.quadraticCurveTo(r * 0.52, -r * 0.7, r * 0.9, -r * 0.68);
    g.moveTo(r * 0.18, -r * 0.22);
    g.quadraticCurveTo(r * 0.46, -r * 0.34, r * 0.72, -r * 0.3);
    g.moveTo(r * 0.16, r * 0.05);
    g.quadraticCurveTo(r * 0.3, -r * 0.02, r * 0.44, r * 0.06);
    g.stroke();
    g.restore();
  }
  U.looks.logo = function (g, b, r, flap, lw, o) {
    aileAnge(g, r, flap, -1, lw);
    aileAnge(g, r, flap, 1, lw);
    const im = U.image(b.img);
    ov(g, 0, 0, r * 1.1, r * 1.1, b.body);
    if (im) {
      g.save();
      if (o.dead) g.filter = 'grayscale(0.85)';
      g.drawImage(im, -r * 1.1, -r * 1.1, r * 2.2, r * 2.2);
      g.restore();
    }
    ov(g, 0, 0, r * 1.1, r * 1.1, null);
    g.save();
    g.strokeStyle = b.wing2 || '#ffd43b';
    g.lineWidth = lw * 0.55;
    ov(g, 0, 0, r * 1.02, r * 1.02, null);
    g.restore();
  };
  // La fusion des deux créateurs : le dessin de l'IA (couronne, ailes, les deux noms), qui bat des ailes tout seul
  U.looks.iwenono = function (g, b, r, flap, lw, o) {
    const im = U.image(b.img);
    if (!im) { ov(g, 0, 0, r * 1.1, r * 1.1, b.body); return; }
    const w = r * 3.9, h = w * im.naturalHeight / im.naturalWidth;
    g.save();
    g.translate(0, -flap * r * 0.06);
    if (o.dead) g.filter = 'grayscale(0.85)';
    g.drawImage(im, -w / 2, -h * 0.56, w, h);
    g.restore();
  };
  U.image('assets/skin-iwened.png');
  U.image('assets/skin-nono.png');
  U.image('assets/skin-iwenono.png');

  // ---------- Les oiseaux dessinés ----------
  U.looks.zombie = function (g, b, r, flap, lw, o) {
    queue(g, r, b.tail);
    corps(g, r, b.body);
    ventre(g, r, b.belly);
    // cerveau qui dépasse
    for (const p of [[-0.52, -0.8, 0.2], [-0.24, -0.92, 0.22], [0.04, -0.86, 0.18]]) ov(g, p[0] * r, p[1] * r, p[2] * r, p[2] * r * 0.8, '#ff9bb0');
    // coutures
    g.lineWidth = lw * 0.7;
    trait(g, r, [[-0.9, -0.3], [-0.5, -0.55], [-0.05, -0.62]]);
    for (const p of [[-0.78, -0.38], [-0.55, -0.52], [-0.3, -0.58]]) trait(g, r, [[p[0] - 0.05, p[1] - 0.12], [p[0] + 0.07, p[1] + 0.12]]);
    trait(g, r, [[-0.55, 0.62], [0.05, 0.72], [0.5, 0.56]]);
    for (const p of [[-0.35, 0.66], [-0.05, 0.71], [0.25, 0.66]]) trait(g, r, [[p[0], p[1] - 0.1], [p[0], p[1] + 0.12]]);
    g.lineWidth = lw;
    // aile trouée
    g.save();
    g.translate(-r * 0.22, r * 0.08);
    g.rotate(-0.2 + flap * 0.65);
    forme(g, r, [[-0.6, -0.1], [-0.2, -0.34], [0.55, -0.16], [0.42, 0.08], [0.56, 0.24], [0.16, 0.18], [0.1, 0.36], [-0.34, 0.26]], b.wing);
    g.restore();
    if (o.dead) croix(g, r * 0.42, -r * 0.2, r * 0.22);
    else {
      ov(g, r * 0.44, -r * 0.2, r * 0.4, r * 0.4, '#f4ffd9');
      ov(g, r * 0.56, -r * 0.16, r * 0.11, r * 0.11, '#c1121f', false);
      ov(g, -r * 0.06, -r * 0.24, r * 0.15, r * 0.11, '#f4ffd9');
      ov(g, -r * 0.03, -r * 0.23, r * 0.05, r * 0.05, INK, false);
    }
    bec(g, r, '#c9a24a');
    trait(g, r, [[0.42, 0.36], [0.56, 0.48], [0.68, 0.34], [0.82, 0.46]]);
  };

  U.looks.squelette = function (g, b, r, flap, lw, o) {
    // queue en os
    trait(g, r, [[-0.8, 0], [-1.3, -0.14]], INK, r * 0.24);
    trait(g, r, [[-0.8, 0], [-1.3, -0.14]], b.body, r * 0.12);
    ov(g, -r * 1.34, -r * 0.26, r * 0.13, r * 0.13, b.body);
    ov(g, -r * 1.38, -r * 0.02, r * 0.13, r * 0.13, b.body);
    corps(g, r, b.body);
    ov(g, -r * 0.05, r * 0.34, r * 0.66, r * 0.42, '#2a2736', false);
    g.save();
    g.strokeStyle = b.body;
    g.lineWidth = r * 0.11;
    for (const y of [0.14, 0.36, 0.58]) {
      g.beginPath();
      g.moveTo(-r * 0.52, r * y);
      g.quadraticCurveTo(0, r * (y + 0.14), r * 0.44, r * (y - 0.02));
      g.stroke();
    }
    trait(g, r, [[-0.04, 0.02], [-0.06, 0.72]]);
    g.restore();
    // l'aile : trois doigts d'os
    g.save();
    g.translate(-r * 0.4, -r * 0.02);
    g.rotate(-0.2 + flap * 0.65);
    for (const y of [-0.26, 0, 0.24]) {
      trait(g, r, [[0, 0], [-0.72, y]], INK, r * 0.19);
      trait(g, r, [[0, 0], [-0.72, y]], b.body, r * 0.09);
    }
    g.restore();
    if (o.dead) croix(g, r * 0.42, -r * 0.2, r * 0.22);
    else {
      ov(g, r * 0.42, -r * 0.2, r * 0.3, r * 0.34, '#14111c');
      ov(g, r * 0.48, -r * 0.18, r * 0.09, r * 0.09, '#ff3b3b', false);
    }
    bec(g, r, '#d8d2c0');
    for (const x of [0.5, 0.62, 0.74]) trait(g, r, [[x, 0.32], [x, 0.48]]);
    trait(g, r, [[0.44, 0.4], [0.8, 0.4]]);
  };

  U.looks.voleur = function (g, b, r, flap, lw, o) {
    // le sac du butin, sur le dos
    ov(g, -r * 0.98, -r * 0.22, r * 0.44, r * 0.46, '#a9773f');
    forme(g, r, [[-1.12, -0.6], [-1.24, -0.86], [-0.86, -0.82], [-0.92, -0.62]], '#8a5f30');
    g.save();
    g.fillStyle = INK;
    g.font = 'bold ' + Math.round(r * 0.5) + 'px ' + A.FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('€', -r * 1.04, -r * 0.2);
    g.restore();
    queue(g, r, b.tail);
    corps(g, r, b.body);
    // pull rayé
    decoupe(g, r, () => {
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i % 2 ? '#ffffff' : '#1f1c29';
        g.fillRect(-r * 1.2, r * (0.14 + i * 0.2), r * 2.4, r * 0.2);
      }
    });
    corps(g, r, null);
    aile(g, r, flap, b.wing);
    // masque de bandit
    decoupe(g, r, () => {
      g.fillStyle = '#17141f';
      g.fillRect(-r * 1.2, -r * 0.48, r * 2.4, r * 0.52);
    });
    oeil(g, r, o, INK, '#ffffff', 0.42, -0.22, 0.24);
    bec(g, r, '#ff9f1c');
    if ((o.acc || 'aucun') === 'aucun') {
      g.beginPath();
      g.arc(0, -r * 0.5, r * 0.66, Math.PI * 1.02, Math.PI * 1.98);
      g.closePath();
      peindre(g, '#2b2836');
    }
  };

  U.looks.monstre = function (g, b, r, flap, lw, o) {
    for (const p of [[-0.95, -0.3], [-0.78, -0.62], [-0.5, -0.86]]) {
      forme(g, r, [[p[0] - 0.02, p[1] + 0.3], [p[0] - 0.36, p[1] - 0.26], [p[0] + 0.3, p[1] - 0.04]], '#f97316');
    }
    queue(g, r, b.tail);
    forme(g, r, [[-0.3, -0.76], [-0.34, -1.34], [0.06, -0.86]], '#fff1c9');
    forme(g, r, [[0.34, -0.82], [0.7, -1.32], [0.72, -0.66]], '#fff1c9');
    corps(g, r, b.body);
    ventre(g, r, b.belly);
    aile(g, r, flap, b.wing);
    // un seul gros œil
    if (o.dead) croix(g, r * 0.3, -r * 0.24, r * 0.3);
    else {
      ov(g, r * 0.3, -r * 0.24, r * 0.48, r * 0.48, '#ffffff');
      ov(g, r * 0.42, -r * 0.22, r * 0.25, r * 0.25, '#22c55e');
      ov(g, r * 0.46, -r * 0.22, r * 0.11, r * 0.11, INK, false);
      ov(g, r * 0.34, -r * 0.32, r * 0.08, r * 0.08, '#ffffff', false);
    }
    // grande bouche à crocs
    g.beginPath();
    g.moveTo(r * 0.02, r * 0.34);
    g.quadraticCurveTo(r * 0.5, r * 0.3, r * 1.0, r * 0.14);
    g.quadraticCurveTo(r * 0.72, r * 0.84, r * 0.02, r * 0.34);
    g.closePath();
    peindre(g, '#3d0a18');
    g.lineWidth = lw * 0.5;
    for (const x of [0.22, 0.46, 0.7]) forme(g, r, [[x - 0.09, 0.33], [x + 0.09, 0.29], [x, 0.5]], '#ffffff');
    g.lineWidth = lw;
  };

  U.looks.araignee = function (g, b, r, flap, lw, o) {
    // huit pattes qui gigotent
    g.save();
    g.lineCap = 'round';
    for (const cote of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const y = -0.42 + i * 0.3, bouge = flap * 0.12 * (i % 2 ? 1 : -1);
        g.strokeStyle = INK;
        g.lineWidth = r * 0.17;
        g.beginPath();
        g.moveTo(cote * r * 0.75, r * y);
        g.quadraticCurveTo(cote * r * 1.5, r * (y - 0.5 + bouge), cote * r * 1.62, r * (y + 0.3 + bouge));
        g.stroke();
      }
    }
    g.restore();
    corps(g, r, b.body);
    forme(g, r, [[-0.26, 0.32], [0.22, 0.32], [-0.02, 0.56], [0.22, 0.8], [-0.26, 0.8], [-0.02, 0.56]], '#ef233c', false);
    for (const p of [[0.02, -0.56], [0.24, -0.66], [0.52, -0.66], [0.76, -0.54]]) ov(g, p[0] * r, p[1] * r, r * 0.07, r * 0.07, '#ff4d6d', false);
    oeil(g, r, o, '#c1121f', '#ffffff', 0.5, -0.18, 0.28);
    oeil(g, r, o, '#c1121f', '#ffffff', -0.02, -0.18, 0.2);
    forme(g, r, [[0.42, 0.3], [0.58, 0.28], [0.5, 0.56]], '#ffffff');
    forme(g, r, [[0.68, 0.24], [0.84, 0.2], [0.78, 0.48]], '#ffffff');
  };

  // Aile de chauve-souris (ou de dragon)
  function aileMembrane(g, r, flap, cote, couleur) {
    g.save();
    g.scale(cote, 1);
    g.translate(r * 0.62, -r * 0.18);
    g.rotate(-0.06 - flap * 0.42);
    g.beginPath();
    g.moveTo(0, -r * 0.1);
    g.quadraticCurveTo(r * 0.5, -r * 1.05, r * 1.4, -r * 0.8);
    g.quadraticCurveTo(r * 1.2, -r * 0.52, r * 1.22, -r * 0.16);
    g.quadraticCurveTo(r * 0.98, -r * 0.36, r * 0.82, -r * 0.02);
    g.quadraticCurveTo(r * 0.66, -r * 0.24, r * 0.46, r * 0.14);
    g.quadraticCurveTo(r * 0.3, -r * 0.02, 0, r * 0.3);
    g.closePath();
    peindre(g, couleur);
    trait(g, r, [[0.06, -0.06], [0.82, -0.04]]);
    trait(g, r, [[0.06, -0.08], [1.2, -0.2]]);
    g.restore();
  }

  U.looks.chauvesouris = function (g, b, r, flap, lw, o) {
    aileMembrane(g, r, flap, -1, b.wing);
    aileMembrane(g, r, flap, 1, b.wing);
    forme(g, r, [[-0.74, -0.52], [-0.72, -1.44], [-0.16, -0.86]], b.body);
    forme(g, r, [[0.2, -0.86], [0.74, -1.44], [0.78, -0.52]], b.body);
    corps(g, r, b.body);
    ventre(g, r, b.belly);
    oeil(g, r, o, INK, '#ffe45e', 0.44, -0.18, 0.28);
    oeil(g, r, o, INK, '#ffe45e', -0.18, -0.18, 0.22);
    g.beginPath();
    g.moveTo(-r * 0.02, r * 0.28);
    g.quadraticCurveTo(r * 0.32, r * 0.48, r * 0.66, r * 0.24);
    g.stroke();
    forme(g, r, [[0.1, 0.33], [0.24, 0.37], [0.15, 0.56]], '#ffffff');
    forme(g, r, [[0.42, 0.37], [0.56, 0.31], [0.52, 0.54]], '#ffffff');
  };

  U.looks.vampire = function (g, b, r, flap, lw, o) {
    // la cape et son grand col
    g.beginPath();
    g.moveTo(-r * 0.1, -r * 0.5);
    g.lineTo(-r * 1.3, -r * 1.12);
    g.quadraticCurveTo(-r * 1.1, -r * 0.2, -r * (1.55 + flap * 0.1), r * 0.9);
    g.quadraticCurveTo(-r * 0.9, r * 0.66, -r * 0.55, r * 1.06);
    g.quadraticCurveTo(-r * 0.15, r * 0.78, r * 0.3, r * 0.9);
    g.closePath();
    peindre(g, '#1c1520');
    forme(g, r, [[-0.3, -0.5], [-1.14, -0.94], [-0.98, -0.1]], '#c1121f');
    corps(g, r, b.body);
    // cheveux noirs en pointe
    decoupe(g, r, () => {
      g.fillStyle = '#17121a';
      g.beginPath();
      g.moveTo(-r * 1.2, -r * 1.2);
      g.lineTo(r * 1.2, -r * 1.2);
      g.lineTo(r * 1.2, -r * 0.5);
      g.quadraticCurveTo(r * 0.6, -r * 0.78, r * 0.2, -r * 0.34);
      g.quadraticCurveTo(-r * 0.2, -r * 0.8, -r * 0.7, -r * 0.44);
      g.quadraticCurveTo(-r * 0.9, r * 0.1, -r * 1.2, r * 0.1);
      g.closePath();
      g.fill();
    });
    corps(g, r, null);
    aile(g, r, flap, b.wing);
    oeil(g, r, o, '#c1121f', '#ffffff', 0.44, -0.16, 0.3);
    trait(g, r, [[0.06, -0.5], [0.74, -0.34]], INK, lw * 1.2);
    bec(g, r, '#7a2a3a');
    forme(g, r, [[0.5, 0.3], [0.64, 0.3], [0.57, 0.6]], '#ffffff');
    forme(g, r, [[0.7, 0.26], [0.83, 0.23], [0.79, 0.52]], '#ffffff');
  };

  U.looks.mutant = function (g, b, r, flap, lw, o) {
    queue(g, r, b.tail);
    // antenne à boule fluo
    const bouge = Math.sin((o.t || 0) * 6) * 0.1;
    g.beginPath();
    g.moveTo(-r * 0.3, -r * 0.82);
    g.quadraticCurveTo(-r * 0.5, -r * 1.3, -r * (0.14 - bouge), -r * 1.46);
    g.stroke();
    ov(g, -r * (0.14 - bouge), -r * 1.48, r * 0.17, r * 0.17, '#a3ff12');
    const gr = g.createLinearGradient(-r, r, r, -r);
    gr.addColorStop(0, '#7c3aed');
    gr.addColorStop(0.55, b.body);
    gr.addColorStop(1, '#a3ff12');
    corps(g, r, gr);
    ventre(g, r, b.belly);
    for (const p of [[-0.7, -0.14, 0.14], [-0.38, 0.52, 0.1], [0.2, 0.62, 0.12], [-0.3, -0.56, 0.09]]) ov(g, p[0] * r, p[1] * r, p[2] * r, p[2] * r, '#d9ff66', false);
    // une deuxième petite aile
    g.save();
    g.translate(-r * 0.8, -r * 0.34);
    g.rotate(-0.5 - flap * 0.6);
    ov(g, -r * 0.14, 0, r * 0.36, r * 0.18, b.wing);
    g.restore();
    aile(g, r, flap, b.wing);
    oeil(g, r, o, '#7c3aed', '#ffffff', 0.5, -0.14, 0.3);
    oeil(g, r, o, '#c1121f', '#ffffff', -0.04, -0.3, 0.2);
    oeil(g, r, o, '#15803d', '#ffffff', 0.34, -0.66, 0.17);
    bec(g, r, '#a3ff12');
  };

  U.looks.citrouille = function (g, b, r, flap, lw, o) {
    forme(g, r, [[-0.12, -0.84], [-0.2, -1.3], [0.16, -1.34], [0.14, -0.86]], '#3f7d20');
    corps(g, r, b.body);
    g.lineWidth = lw * 0.6;
    for (const rx of [0.32, 0.7]) ov(g, 0, 0, r * rx, r * 0.92, null);
    g.lineWidth = lw;
    aile(g, r, flap, b.wing);
    if (o.dead) croix(g, r * 0.42, -r * 0.2, r * 0.2);
    else {
      forme(g, r, [[0.18, -0.08], [0.44, -0.52], [0.68, -0.08]], '#ffe45e');
      forme(g, r, [[-0.42, -0.08], [-0.2, -0.46], [0.02, -0.08]], '#ffe45e');
    }
    forme(g, r, [[-0.36, 0.24], [-0.12, 0.4], [0.08, 0.26], [0.3, 0.42], [0.54, 0.24], [0.82, 0.3], [0.58, 0.62], [0.3, 0.56], [0.06, 0.68], [-0.18, 0.54]], '#ffe45e');
  };

  U.looks.fantome = function (g, b, r, flap, lw, o) {
    g.save();
    g.globalAlpha = 0.94;
    g.beginPath();
    g.moveTo(-r * 1.0, r * 0.72);
    g.bezierCurveTo(-r * 1.15, -r * 0.6, -r * 0.6, -r * 1.12, r * 0.06, -r * 1.08);
    g.bezierCurveTo(r * 0.82, -r * 1.02, r * 1.1, -r * 0.3, r * 0.98, r * 0.72);
    for (let i = 0; i < 4; i++) {
      const x = r * (0.98 - i * 0.495), suite = r * (0.98 - (i + 1) * 0.495);
      g.quadraticCurveTo((x + suite) / 2, r * (i % 2 ? 0.62 : 1.14 + flap * 0.06), suite, r * 0.72);
    }
    g.closePath();
    peindre(g, b.body);
    g.restore();
    ov(g, -r * 0.82, r * 0.14, r * 0.24, r * 0.15, b.body, true, -0.5 + flap * 0.4);
    if (o.dead) croix(g, r * 0.42, -r * 0.22, r * 0.18);
    else {
      ov(g, r * 0.44, -r * 0.24, r * 0.17, r * 0.27, INK, false);
      ov(g, -r * 0.08, -r * 0.24, r * 0.16, r * 0.25, INK, false);
      ov(g, r * 0.48, -r * 0.34, r * 0.06, r * 0.08, '#ffffff', false);
    }
    ov(g, r * 0.24, r * 0.3, r * 0.15, r * 0.2, '#3d0a18');
    joue(g, r);
  };

  U.looks.pingouin = function (g, b, r, flap, lw, o) {
    queue(g, r, b.tail);
    forme(g, r, [[-0.44, 0.78], [-0.56, 1.16], [-0.08, 1.04]], '#ff9f1c');
    forme(g, r, [[0.14, 0.8], [0.14, 1.18], [0.56, 0.98]], '#ff9f1c');
    corps(g, r, b.body);
    decoupe(g, r, () => {
      ov(g, r * 0.22, r * 0.34, r * 0.8, r * 0.66, b.belly, false);
      ov(g, r * 0.46, -r * 0.2, r * 0.48, r * 0.46, b.belly, false);
    });
    corps(g, r, null);
    aile(g, r, flap, b.wing);
    oeil(g, r, o, INK, '#ffffff', 0.44, -0.22, 0.28);
    bec(g, r, '#ff9f1c');
    joue(g, r);
  };

  U.looks.renne = function (g, b, r, flap, lw, o) {
    for (const [x, s] of [[-0.42, -1], [0.3, 1]]) {
      const pts = [[x, -0.8], [x + s * 0.14, -1.44], [x + s * 0.5, -1.66]];
      trait(g, r, pts, INK, r * 0.23);
      trait(g, r, [[x + s * 0.1, -1.22], [x - s * 0.18, -1.52]], INK, r * 0.23);
      trait(g, r, pts, '#b98a58', r * 0.11);
      trait(g, r, [[x + s * 0.1, -1.22], [x - s * 0.18, -1.52]], '#b98a58', r * 0.11);
    }
    queue(g, r, b.tail);
    ov(g, -r * 0.74, -r * 0.56, r * 0.3, r * 0.16, b.body, true, 0.6);
    corps(g, r, b.body);
    ventre(g, r, b.belly);
    aile(g, r, flap, b.wing);
    oeil(g, r, o);
    joue(g, r);
    bec(g, r, b.belly);
    ov(g, r * 1.14, 0, r * 0.22, r * 0.21, '#ef233c');
    ov(g, r * 1.07, -r * 0.07, r * 0.06, r * 0.06, '#ffffff', false);
  };

  // Le hérisson : des piquants sur tout le dos, un petit museau pointu et un nez noir
  U.looks.herisson = function (g, b, r, flap, lw, o) {
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = -0.5 - i * (3.3 / (n - 1)), long = i % 2 ? 1.36 : 1.5;
      forme(g, r, [[Math.cos(a - 0.2) * 0.92, Math.sin(a - 0.2) * 0.9], [Math.cos(a) * long, Math.sin(a) * long], [Math.cos(a + 0.2) * 0.92, Math.sin(a + 0.2) * 0.9]], i % 3 === 1 ? '#6b4a2e' : '#4a3523');
    }
    queue(g, r, b.tail);
    corps(g, r, b.body);
    ventre(g, r, b.belly);
    aile(g, r, flap, b.wing);
    forme(g, r, [[0.62, -0.2], [1.5, 0.14], [0.66, 0.4]], b.belly);
    ov(g, r * 1.48, r * 0.14, r * 0.11, r * 0.09, INK, false);
    oeil(g, r, o, INK, '#ffffff', 0.34, -0.24, 0.3);
    joue(g, r);
  };

  U.looks.neige = function (g, b, r, flap, lw, o) {
    // bras en brindille
    trait(g, r, [[-0.8, 0.1], [-1.46, -0.36 - flap * 0.3]], '#6b4220', r * 0.11);
    trait(g, r, [[-1.18, -0.16 - flap * 0.16], [-1.36, 0.04 - flap * 0.2]], '#6b4220', r * 0.09);
    corps(g, r, b.body);
    for (const y of [0.56, 0.8]) ov(g, r * 0.14, r * y, r * 0.09, r * 0.09, INK, false);
    // écharpe
    decoupe(g, r, () => {
      g.fillStyle = '#ef233c';
      g.fillRect(-r * 1.2, r * 0.2, r * 2.4, r * 0.26);
    });
    corps(g, r, null);
    forme(g, r, [[-0.3, 0.4], [-0.56, 1.02], [-0.22, 1.1], [-0.04, 0.44]], '#ef233c');
    if (o.dead) croix(g, r * 0.42, -r * 0.22, r * 0.18);
    else {
      ov(g, r * 0.42, -r * 0.24, r * 0.15, r * 0.17, INK, false);
      ov(g, -r * 0.02, -r * 0.26, r * 0.13, r * 0.15, INK, false);
    }
    forme(g, r, [[0.62, -0.1], [1.62, 0.06], [0.66, 0.18]], '#ff8c1a');
    for (const p of [[0.34, 0.08], [0.5, 0.12]]) ov(g, p[0] * r, p[1] * r, r * 0.04, r * 0.04, INK, false);
  };

  U.looks.dragon = function (g, b, r, flap, lw, o) {
    aileMembrane(g, r, flap, -1, b.wing);
    // queue à pointe de flèche
    g.beginPath();
    g.moveTo(-r * 0.8, r * 0.34);
    g.quadraticCurveTo(-r * 1.4, r * 0.8, -r * 1.64, r * 0.24);
    g.stroke();
    forme(g, r, [[-1.64, 0.3], [-1.86, -0.02], [-1.42, 0.02]], '#f97316');
    for (const p of [[-0.82, -0.56], [-0.5, -0.82], [-0.14, -0.94]]) forme(g, r, [[p[0] - 0.18, p[1] + 0.12], [p[0] - 0.14, p[1] - 0.3], [p[0] + 0.2, p[1] + 0.02]], '#f97316');
    forme(g, r, [[0.18, -0.86], [0.06, -1.42], [0.5, -0.9]], '#fff1c9');
    corps(g, r, b.body);
    decoupe(g, r, () => {
      ov(g, r * 0.04, r * 0.46, r * 0.7, r * 0.52, b.belly, false);
      g.lineWidth = lw * 0.5;
      for (const y of [0.3, 0.52, 0.74]) trait(g, r, [[-0.6, y], [0.02, y + 0.07], [0.66, y - 0.02]], '#c99a2e');
    });
    corps(g, r, null);
    g.save();
    g.translate(-r * 0.3, -r * 0.05);
    g.rotate(-0.2 + flap * 0.65);
    forme(g, r, [[0.2, -0.1], [-0.72, -0.34], [-0.52, -0.02], [-0.68, 0.18], [-0.3, 0.14], [-0.34, 0.36], [0.14, 0.18]], b.wing);
    g.restore();
    oeil(g, r, o, '#b91c1c', '#ffe45e', 0.42, -0.22, 0.3);
    bec(g, r, b.body);
    for (const p of [[1.04, 0.0]]) ov(g, p[0] * r, p[1] * r, r * 0.05, r * 0.05, INK, false);
    trait(g, r, [[0.5, 0.3], [0.84, 0.24], [1.06, 0.18]]);
  };

  U.looks.licorne = function (g, b, r, flap, lw, o) {
    const teintes = ['#ff6b6b', '#ffd43b', '#6ddc8a', '#4cc9f0', '#b388ff'];
    // crinière et queue arc-en-ciel
    teintes.forEach((c, i) => {
      ov(g, -r * (1.02 - i * 0.03), r * (-0.34 + i * 0.16), r * 0.38, r * 0.13, c, true, -0.5 + i * 0.22);
    });
    forme(g, r, [[0.2, -0.82], [0.62, -1.72], [0.6, -0.76]], '#ffd43b');
    g.lineWidth = lw * 0.5;
    trait(g, r, [[0.3, -1.02], [0.6, -1.08]]);
    trait(g, r, [[0.42, -1.3], [0.61, -1.35]]);
    g.lineWidth = lw;
    corps(g, r, b.body);
    ventre(g, r, b.belly);
    teintes.forEach((c, i) => ov(g, r * (-0.5 + i * 0.17), r * (-0.84 - Math.sin(i * 0.8) * 0.08), r * 0.15, r * 0.14, c));
    aile(g, r, flap, b.wing);
    oeil(g, r, o, '#7c3aed');
    trait(g, r, [[0.2, -0.56], [0.06, -0.68]]);
    trait(g, r, [[0.36, -0.6], [0.3, -0.76]]);
    bec(g, r, '#ffb3c6');
    joue(g, r);
  };

  U.looks.robot = function (g, b, r, flap, lw, o) {
    trait(g, r, [[-0.06, -0.86], [-0.06, -1.3]], INK, r * 0.14);
    const allume = Math.sin((o.t || 0) * 5) > 0;
    ov(g, -r * 0.06, -r * 1.42, r * 0.17, r * 0.17, allume ? '#ff3b3b' : '#8b1e2d');
    forme(g, r, [[-0.9, -0.2], [-1.34, -0.44], [-1.34, 0.24], [-0.9, 0.2]], '#64748b');
    const gr = g.createLinearGradient(0, -r, 0, r);
    gr.addColorStop(0, '#f1f5f9');
    gr.addColorStop(1, b.body);
    U.rr(g, -r * 1.02, -r * 0.88, r * 2.02, r * 1.76, r * 0.46);
    peindre(g, gr);
    for (const p of [[-0.82, -0.66], [-0.82, 0.66], [0.78, 0.66]]) ov(g, p[0] * r, p[1] * r, r * 0.08, r * 0.08, '#94a3b8');
    g.save();
    g.translate(-r * 0.24, r * 0.16);
    g.rotate(-0.2 + flap * 0.65);
    U.rr(g, -r * 0.6, -r * 0.24, r * 0.9, r * 0.48, r * 0.14);
    peindre(g, b.wing);
    trait(g, r, [[-0.3, -0.22], [-0.3, 0.22]]);
    trait(g, r, [[0.02, -0.22], [0.02, 0.22]]);
    g.restore();
    U.rr(g, r * 0.06, -r * 0.54, r * 0.78, r * 0.56, r * 0.14);
    peindre(g, '#0f172a');
    if (o.dead) { g.save(); g.strokeStyle = '#ff3b3b'; croix(g, r * 0.45, -r * 0.26, r * 0.16); g.restore(); }
    else {
      U.rr(g, r * 0.4, -r * 0.42, r * 0.24, r * 0.32, r * 0.08);
      peindre(g, '#22d3ee', false);
    }
    bec(g, r, '#94a3b8');
  };

  U.looks.ninja = function (g, b, r, flap, lw, o) {
    // les pans du bandeau qui flottent
    forme(g, r, [[-0.9, -0.5], [-1.72, -0.72 - flap * 0.14], [-1.5, -0.42], [-1.76, -0.14 + flap * 0.14], [-0.9, -0.26]], '#ef233c');
    queue(g, r, b.tail);
    corps(g, r, b.body);
    g.save();
    g.translate(-r * 0.24, r * 0.2);
    aile(g, r, flap, b.wing);
    g.restore();
    // la fente du masque et le bandeau, par-dessus l'aile pour que l'œil reste visible
    decoupe(g, r, () => {
      U.rr(g, r * 0.02, -r * 0.5, r * 1.3, r * 0.56, r * 0.24);
      peindre(g, '#f2c9a0', false);
      g.fillStyle = '#ef233c';
      g.fillRect(-r * 1.2, -r * 0.74, r * 2.4, r * 0.24);
    });
    corps(g, r, null);
    oeil(g, r, o, INK, '#ffffff', 0.46, -0.2, 0.26);
    trait(g, r, [[0.16, -0.5], [0.8, -0.38]], INK, lw * 1.3);
    bec(g, r, '#ff9f1c');
  };

  U.looks.alien = function (g, b, r, flap, lw, o) {
    for (const [x, s] of [[-0.4, -1], [0.24, 1]]) {
      const bouge = Math.sin((o.t || 0) * 5 + s) * 0.08;
      trait(g, r, [[x, -0.8], [x + s * 0.26 + bouge, -1.34]]);
      ov(g, (x + s * 0.26 + bouge) * r, -r * 1.4, r * 0.15, r * 0.15, '#f0abfc');
    }
    queue(g, r, b.tail);
    corps(g, r, b.body);
    ventre(g, r, b.belly);
    aile(g, r, flap, b.wing);
    if (o.dead) croix(g, r * 0.42, -r * 0.2, r * 0.22);
    else {
      ov(g, r * 0.5, -r * 0.18, r * 0.27, r * 0.4, '#101018', true, 0.45);
      ov(g, -r * 0.08, -r * 0.2, r * 0.22, r * 0.36, '#101018', true, -0.45);
      ov(g, r * 0.42, -r * 0.36, r * 0.07, r * 0.1, '#ffffff', false);
      ov(g, -r * 0.1, -r * 0.36, r * 0.06, r * 0.09, '#ffffff', false);
    }
    trait(g, r, [[0.42, 0.38], [0.62, 0.46], [0.84, 0.34]]);
  };

  // ---------- Noël : le Père Noël et le lutin (à remporter pendant l'Admin Abuse de Noël) ----------
  // Un bonnet qui retombe vers l'arrière : bord en fourrure (petites boules) et pompon
  function bonnetFete(g, r, lw, couleur, bord, pompon) {
    g.beginPath();
    g.moveTo(-r * 0.8, -r * 0.5);
    g.quadraticCurveTo(-r * 0.36, -r * 1.8, -r * 1.22, -r * 1.34);
    g.quadraticCurveTo(-r * 0.18, -r * 1.96, r * 0.74, -r * 0.6);
    g.closePath();
    peindre(g, couleur);
    if (bord) {
      const xs = [-0.74, -0.5, -0.26, -0.02, 0.22, 0.46, 0.68];
      xs.forEach((x, i) => ov(g, x * r, (-0.56 - i * 0.012) * r, r * 0.17, r * 0.17, bord));
      xs.forEach((x, i) => ov(g, x * r, (-0.56 - i * 0.012) * r, r * 0.17 - lw * 0.45, r * 0.17 - lw * 0.45, bord, false));
    } else {
      bande(g, r, lw, -0.82, -0.66, 0.72, -0.46, '#c1121f');
    }
    ov(g, -r * 1.24, -r * 1.32, r * 0.2, r * 0.2, pompon);
  }
  // Un nuage de boules blanches (barbe, moustache) : les contours du dedans sont effacés
  function nuage(g, r, lw, boules, couleur) {
    boules.forEach((p) => ov(g, p[0] * r, p[1] * r, p[2] * r, p[2] * r, couleur));
    boules.forEach((p) => ov(g, p[0] * r, p[1] * r, p[2] * r - lw * 0.45, p[2] * r - lw * 0.45, couleur, false));
  }

  U.looks.perenoel = function (g, b, r, flap, lw, o) {
    queue(g, r, b.tail);
    corps(g, r, b.body);
    aile(g, r, flap, b.wing);
    // la grande barbe blanche, qui déborde sous le bec
    nuage(g, r, lw, [[-0.78, 0.34, 0.22], [-0.5, 0.58, 0.3], [-0.14, 0.72, 0.33], [0.24, 0.7, 0.31], [0.58, 0.54, 0.28], [0.8, 0.3, 0.2]], '#ffffff');
    bec(g, r, '#f4a261');
    // la moustache
    nuage(g, r, lw, [[0.62, 0.16, 0.19], [0.82, 0.2, 0.15]], '#ffffff');
    oeil(g, r, o);
    ov(g, r * 0.4, -r * 0.5, r * 0.3, r * 0.1, '#ffffff', true, -0.12);
    bonnetFete(g, r, lw, '#e63946', '#ffffff', '#ffffff');
  };

  // Nouvel An : le chapeau de fête en cône, rayé, avec une étoile au bout
  function chapeauFete(g, r, lw) {
    const pts = [[-0.78, -0.5], [0.52, -0.62], [-0.12, -2.0]];
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0] * r, p[1] * r) : g.moveTo(p[0] * r, p[1] * r)));
    g.closePath();
    peindre(g, '#7c3aed');
    g.save();
    g.clip();
    g.lineWidth = r * 0.2;
    ['#ffd23f', '#ff5cc8', '#22d3ee'].forEach((c, i) => {
      g.strokeStyle = c;
      g.beginPath();
      g.moveTo(-r * 1.0, -r * (0.62 + i * 0.42));
      g.lineTo(r * 0.8, -r * (0.88 + i * 0.42));
      g.stroke();
    });
    g.restore();
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0] * r, p[1] * r) : g.moveTo(p[0] * r, p[1] * r)));
    g.closePath();
    g.stroke();
    ov(g, -r * 0.12, -r * 2.02, r * 0.17, r * 0.17, '#ffd23f');
  }
  U.looks.fetard = function (g, b, r, flap, lw, o) {
    queue(g, r, b.tail);
    corps(g, r, b.body);
    // des confettis de toutes les couleurs
    decoupe(g, r, () => {
      const cs = ['#ffd23f', '#22d3ee', '#ffffff', '#7c3aed', '#34d399', '#ff9f1c'];
      for (let i = 0; i < 16; i++) {
        const x = Math.sin(i * 12.9898) * r * 0.95, y = Math.sin(i * 78.233 + 1.3) * r * 0.8;
        g.save();
        g.translate(x, y);
        g.rotate(i * 1.7);
        g.fillStyle = cs[i % cs.length];
        g.fillRect(-r * 0.09, -r * 0.045, r * 0.18, r * 0.09);
        g.restore();
      }
    });
    corps(g, r, null);
    ventre(g, r, b.belly);
    aile(g, r, flap, b.wing);
    oeil(g, r, o);
    joue(g, r);
    bec(g, r, '#ffd23f');
    chapeauFete(g, r, lw);
  };

  U.looks.lutin = function (g, b, r, flap, lw, o) {
    queue(g, r, b.tail);
    // l'oreille pointue, derrière la tête
    forme(g, r, [[-0.66, -0.34], [-1.46, -0.78], [-0.78, 0.04]], b.body);
    corps(g, r, b.body);
    // la tunique verte, avec une ceinture rouge
    decoupe(g, r, () => {
      g.fillStyle = '#1f8a3f';
      g.beginPath();
      g.moveTo(-r * 1.2, r * 0.5);
      g.quadraticCurveTo(0, r * 0.28, r * 1.2, r * 0.62);
      g.lineTo(r * 1.2, r * 1.2);
      g.lineTo(-r * 1.2, r * 1.2);
      g.closePath();
      g.fill();
      g.fillStyle = '#c1121f';
      g.beginPath();
      g.moveTo(-r * 1.2, r * 0.5);
      g.quadraticCurveTo(0, r * 0.28, r * 1.2, r * 0.62);
      g.lineTo(r * 1.2, r * 0.76);
      g.quadraticCurveTo(0, r * 0.44, -r * 1.2, r * 0.66);
      g.closePath();
      g.fill();
    });
    corps(g, r, null);
    ov(g, -r * 0.04, r * 0.5, r * 0.07, r * 0.07, '#ffd23f');
    // les cheveux bruns sous le bonnet
    decoupe(g, r, () => {
      g.fillStyle = b.hair || '#6b4430';
      g.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 0.78);
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.arc((-0.86 + i * 0.34) * r, -r * 0.42, r * 0.19, 0, TOUR);
        g.fill();
      }
    });
    corps(g, r, null);
    aile(g, r, flap, b.wing);
    oeil(g, r, o);
    joue(g, r);
    bec(g, r, '#ffa86a');
    bonnetFete(g, r, lw, '#1f8a3f', null, '#ffffff');
  };

  // Les nouveaux oiseaux. need 'admin' : les créateurs l'ont d'office, les autres peuvent le trouver dans une boîte
  A.BIRDS.push(
    { id: 'perenoel', name: 'Père Noël', r: 'ultra', need: 'event', price: 0, look: 'perenoel', coiffe: true, concours: true, body: '#c98d62', belly: '#ffffff', wing: '#a8683f', tail: '#d62839' },
    { id: 'lutin', name: 'Lutin', r: 'superrare', need: 'event', price: 0, look: 'lutin', coiffe: true, concours: true, body: '#ffb27a', belly: '#ffd2ae', wing: '#86d29a', tail: '#1f8a3f', hair: '#6b4430' },
    { id: 'iwened', name: 'Iwened', r: 'impossible', need: 'admin', price: 0, look: 'logo', img: 'assets/skin-iwened.png', body: '#22102f', belly: '#c026d3', wing: '#ffffff', tail: '#38bdf8', wing2: '#8be9ff' },
    { id: 'nono', name: 'D_nono44', r: 'impossible', need: 'admin', price: 0, look: 'logo', img: 'assets/skin-nono.png', body: '#1a0b0d', belly: '#ef233c', wing: '#ffffff', tail: '#ef233c', wing2: '#ff5d5d' },
    { id: 'voleur', name: 'Voleur', r: 'rare', need: 'none', price: 800, look: 'voleur', body: '#9aa0ad', belly: '#d7dbe3', wing: '#7b8190', tail: '#4b5063' },
    { id: 'zombie', name: 'Zombie', r: 'epique', need: 'none', price: 1500, look: 'zombie', body: '#93bf6b', belly: '#cfe0ab', wing: '#7aa657', tail: '#4f7a36' },
    { id: 'chauvesouris', name: 'Chauve-souris', r: 'epique', need: 'none', price: 1800, look: 'chauvesouris', body: '#5b4778', belly: '#8d77ab', wing: '#3f2f5c', tail: '#3f2f5c' },
    { id: 'squelette', name: 'Squelette', r: 'atypique', need: 'none', price: 2500, look: 'squelette', body: '#efeadb', belly: '#2a2736', wing: '#efeadb', tail: '#efeadb' },
    { id: 'araignee', name: 'Araignée', r: 'atypique', need: 'none', price: 3000, look: 'araignee', body: '#2b2535', belly: '#ef233c', wing: '#453d55', tail: '#17121f' },
    { id: 'vampire', name: 'Vampire', r: 'superrare', need: 'none', price: 6000, look: 'vampire', body: '#e6e0f0', belly: '#f4f0fa', wing: '#2b2230', tail: '#1c1520', beak: '#7a2a3a' },
    { id: 'monstre', name: 'Monstre', r: 'superrare', need: 'none', price: 8000, look: 'monstre', body: '#8b5cf6', belly: '#c4b5fd', wing: '#6d3fd6', tail: '#4c2a9e' },
    { id: 'mutant', name: 'Mutant', r: 'ultra', need: 'none', price: 15000, look: 'mutant', body: '#22c55e', belly: '#d9ffb0', wing: '#8b5cf6', tail: '#4c1d95' },
    { id: 'citrouille', name: 'Citrouille', r: 'rare', need: 'none', price: 700, look: 'citrouille', body: '#ff8c1a', belly: '#ffc078', wing: '#e8740c', tail: '#c25e06' },
    { id: 'fantome', name: 'Fantôme', r: 'epique', need: 'none', price: 1600, look: 'fantome', body: '#f4f6ff', belly: '#ffffff', wing: '#e3e8ff', tail: '#c7cfee' },
    { id: 'pingouin', name: 'Pingouin', r: 'rare', need: 'none', price: 650, look: 'pingouin', body: '#232a3b', belly: '#ffffff', wing: '#151a28', tail: '#151a28' },
    { id: 'renne', name: 'Renne', r: 'epique', need: 'none', price: 1700, look: 'renne', body: '#a0673a', belly: '#e8c99f', wing: '#8a5530', tail: '#6d4024' },
    { id: 'herisson', name: 'Hérisson', r: 'epique', need: 'none', price: 1500, look: 'herisson', body: '#a9825a', belly: '#f3dcc0', wing: '#8a6a45', tail: '#5b4330' },
    { id: 'neigehomme', name: 'Bonhomme de neige', r: 'atypique', need: 'none', price: 2400, look: 'neige', body: '#ffffff', belly: '#eef4ff', wing: '#e1ebfa', tail: '#c5d4ee' },
    { id: 'ninja', name: 'Ninja', r: 'atypique', need: 'none', price: 3200, look: 'ninja', body: '#2a2740', belly: '#3c3860', wing: '#1c1a2e', tail: '#17152a' },
    { id: 'alien', name: 'Alien', r: 'superrare', need: 'none', price: 5500, look: 'alien', body: '#86efac', belly: '#d9ffe6', wing: '#4ade80', tail: '#22a35a' },
    { id: 'robot', name: 'Robot', r: 'superrare', need: 'none', price: 7000, look: 'robot', body: '#94a3b8', belly: '#cbd5e1', wing: '#64748b', tail: '#475569' },
    { id: 'dragon', name: 'Dragon', r: 'ultra', need: 'none', price: 14000, look: 'dragon', body: '#22a06b', belly: '#fde68a', wing: '#15724b', tail: '#0f5a3a' },
    { id: 'licorne', name: 'Licorne', r: 'ultra', need: 'none', price: 18000, look: 'licorne', body: '#ffffff', belly: '#ffe6f6', wing: '#e8d8ff', tail: '#ff8fd0' }
  );

  // ---------- Accessoires ----------
  const bande = (g, r, lw, x0, y0, x1, y1, couleur) => { U.rr(g, x0 * r, y0 * r, (x1 - x0) * r, (y1 - y0) * r, r * Math.min(0.1, (y1 - y0) / 2)); peindre(g, couleur); };

  U.accs.bonnetnoel = function (g, r, lw) {
    g.beginPath();
    g.moveTo(-r * 0.7, -r * 0.72);
    g.quadraticCurveTo(-r * 0.3, -r * 1.7, -r * 1.14, -r * 1.36);
    g.quadraticCurveTo(-r * 0.2, -r * 1.86, r * 0.62, -r * 0.72);
    g.closePath();
    peindre(g, '#e63946');
    bande(g, r, lw, -0.8, -0.86, 0.72, -0.58, '#ffffff');
    ov(g, -r * 1.16, -r * 1.32, r * 0.2, r * 0.2, '#ffffff');
  };
  U.accs.sorciere = function (g, r, lw) {
    forme(g, r, [[-0.56, -0.82], [-0.16, -1.66], [-0.56, -1.92], [0.16, -1.82], [0.52, -0.82]], '#3b1f5e');
    ov(g, 0, -r * 0.8, r * 1.0, r * 0.2, '#3b1f5e');
    bande(g, r, lw, -0.52, -1.08, 0.46, -0.9, '#ff8c1a');
  };
  U.accs.magicien = function (g, r, lw) {
    forme(g, r, [[-0.6, -0.78], [0, -2.02], [0.56, -0.78]], '#2541b2');
    for (const p of [[-0.2, -1.14, 0.13], [0.14, -1.42, 0.09], [0.22, -1.02, 0.08]]) U.star4(g, p[0] * r, p[1] * r, p[2] * r, '#ffe45e');
    ov(g, -r * 0.02, -r * 0.78, r * 0.74, r * 0.14, '#1b2f8a');
  };
  U.accs.chef = function (g, r, lw) {
    for (const p of [[-0.36, -1.34, 0.3], [0.02, -1.5, 0.34], [0.38, -1.34, 0.3]]) ov(g, p[0] * r, p[1] * r, p[2] * r, p[2] * r, '#ffffff');
    bande(g, r, lw, -0.48, -1.28, 0.5, -0.76, '#ffffff');
  };
  U.accs.lapin = function (g, r, lw) {
    for (const [x, a] of [[-0.46, -0.3], [0.22, 0.22]]) {
      ov(g, x * r, -r * 1.36, r * 0.2, r * 0.58, '#ffffff', true, a);
      ov(g, x * r, -r * 1.34, r * 0.09, r * 0.38, '#ffb3c6', false, a);
    }
  };
  U.accs.chat = function (g, r, lw) {
    for (const s of [-1, 1]) {
      const x = s * 0.44 - 0.04;
      forme(g, r, [[x - 0.3, -0.72], [x + s * 0.06, -1.36], [x + 0.3, -0.72]], '#2b2836');
      forme(g, r, [[x - 0.14, -0.82], [x + s * 0.04, -1.13], [x + 0.14, -0.82]], '#ff8fd0', false);
    }
  };
  U.accs.bois = function (g, r, lw) {
    for (const [x, s] of [[-0.42, -1], [0.26, 1]]) {
      const branches = [[[x, -0.8], [x + s * 0.14, -1.44], [x + s * 0.5, -1.66]], [[x + s * 0.1, -1.22], [x - s * 0.18, -1.52]]];
      for (const b of branches) trait(g, r, b, INK, r * 0.23);
      for (const b of branches) trait(g, r, b, '#b98a58', r * 0.11);
    }
  };
  U.accs.helice = function (g, r, lw, t) {
    g.beginPath();
    g.arc(0, -r * 0.6, r * 0.62, Math.PI, TOUR);
    g.closePath();
    peindre(g, '#4cc9f0');
    trait(g, r, [[0, -1.22], [0, -1.42]], INK, lw);
    const w = 0.16 + Math.abs(Math.sin(t * 12)) * 0.44;
    ov(g, -r * w, -r * 1.46, r * w, r * 0.1, '#ff5d5d');
    ov(g, r * w, -r * 1.46, r * w, r * 0.1, '#ffd43b');
  };
  U.accs.couronnefleurs = function (g, r, lw) {
    g.save();
    g.lineWidth = lw * 0.6;
    ['#ff8fd0', '#ffd43b', '#b388ff', '#ff7a59', '#7dd3fc'].forEach((c, i) => {
      const x = (-0.66 + i * 0.33) * r, y = -r * (0.86 + Math.sin(i / 4 * Math.PI) * 0.16);
      for (let k = 0; k < 5; k++) ov(g, x + Math.cos(k * TOUR / 5) * r * 0.11, y + Math.sin(k * TOUR / 5) * r * 0.11, r * 0.09, r * 0.09, c);
      ov(g, x, y, r * 0.07, r * 0.07, '#fff6c9');
    });
    g.restore();
  };
  U.accs.masquehero = function (g, r, lw) {
    g.beginPath();
    g.moveTo(-r * 0.92, -r * 0.34);
    g.quadraticCurveTo(-r * 0.2, -r * 0.62, r * 0.42, -r * 0.62);
    g.quadraticCurveTo(r * 1.02, -r * 0.62, r * 1.0, -r * 0.2);
    g.quadraticCurveTo(r * 0.96, r * 0.2, r * 0.46, r * 0.2);
    g.quadraticCurveTo(r * 0.06, r * 0.2, -r * 0.1, -r * 0.1);
    g.quadraticCurveTo(-r * 0.5, -r * 0.06, -r * 0.92, -r * 0.34);
    g.closePath();
    // le trou pour l'œil
    g.moveTo(r * 0.72, -r * 0.2);
    g.ellipse(r * 0.44, -r * 0.2, r * 0.28, r * 0.24, 0, 0, TOUR, true);
    g.fillStyle = '#e63946';
    g.fill('evenodd');
    g.stroke();
  };
  U.accs.moustache = function (g, r, lw) {
    g.beginPath();
    g.moveTo(r * 0.9, r * 0.24);
    g.bezierCurveTo(r * 0.66, r * 0.06, r * 0.34, r * 0.2, r * 0.2, r * 0.42);
    g.quadraticCurveTo(r * 0.52, r * 0.56, r * 0.9, r * 0.32);
    g.bezierCurveTo(r * 1.04, r * 0.5, r * 1.3, r * 0.46, r * 1.36, r * 0.18);
    g.quadraticCurveTo(r * 1.16, r * 0.3, r * 0.9, r * 0.24);
    g.closePath();
    peindre(g, '#4a2a16');
  };
  U.accs.echarpe = function (g, r, lw) {
    g.beginPath();
    g.moveTo(-r * 0.9, r * 0.46);
    g.quadraticCurveTo(0, r * 0.84, r * 0.86, r * 0.46);
    g.lineTo(r * 0.78, r * 0.72);
    g.quadraticCurveTo(0, r * 1.1, -r * 0.8, r * 0.72);
    g.closePath();
    peindre(g, '#16a34a');
    forme(g, r, [[-0.56, 0.78], [-1.0, 1.36], [-0.62, 1.42], [-0.3, 0.9]], '#16a34a');
    trait(g, r, [[-0.88, 1.2], [-0.54, 1.26]], '#ffffff', r * 0.1);
  };
  U.accs.bulle = function (g, r, lw) {
    g.save();
    g.globalAlpha = 0.28;
    ov(g, r * 0.06, -r * 0.06, r * 1.32, r * 1.26, '#bfeaff', false);
    g.restore();
    ov(g, r * 0.06, -r * 0.06, r * 1.32, r * 1.26, null);
    g.save();
    g.strokeStyle = '#ffffff';
    g.lineWidth = lw * 1.2;
    g.beginPath();
    g.arc(r * 0.06, -r * 0.06, r * 1.08, Math.PI * 1.15, Math.PI * 1.45);
    g.stroke();
    g.restore();
    bande(g, r, lw, -0.82, 0.92, 0.9, 1.2, '#cbd5e1');
  };

  A.ACCESSORIES.push(
    { id: 'moustache', name: 'Moustache', r: 'commun', need: 'none', price: 120 },
    { id: 'chef', name: 'Toque de chef', r: 'commun', need: 'none', price: 130 },
    { id: 'echarpe', name: 'Écharpe', r: 'commun', need: 'none', price: 110 },
    { id: 'chat', name: 'Oreilles de chat', r: 'commun', need: 'none', price: 150 },
    { id: 'bonnetnoel', name: 'Bonnet de Noël', r: 'rare', need: 'none', price: 300 },
    { id: 'lapin', name: 'Oreilles de lapin', r: 'rare', need: 'none', price: 400 },
    { id: 'couronnefleurs', name: 'Couronne de fleurs', r: 'rare', need: 'none', price: 420 },
    { id: 'helice', name: 'Casquette à hélice', r: 'rare', need: 'none', price: 450 },
    { id: 'bois', name: 'Bois de renne', r: 'rare', need: 'none', price: 500 },
    { id: 'masquehero', name: 'Masque de héros', r: 'epique', need: 'none', price: 800 },
    { id: 'sorciere', name: 'Chapeau de sorcière', r: 'epique', need: 'none', price: 900 },
    { id: 'magicien', name: 'Chapeau de magicien', r: 'atypique', need: 'none', price: 1800 },
    { id: 'bulle', name: 'Casque d’astronaute', r: 'superrare', need: 'none', price: 4500 }
  );

  // ---------- Tuyaux à motif (dessinés par-dessus la couleur, découpés dans le tuyau) ----------
  function dansLeTuyau(g, x, y, w, h, dessin) {
    if (h <= 0) return;
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    dessin();
    g.restore();
  }
  // rangées fixées au monde (multiples du pas) : le motif ne glisse pas quand le tuyau change de hauteur
  const rangees = (y, h, pas, f) => { for (let k = Math.floor(y / pas) - 1; k * pas < y + h + pas; k++) f(k * pas, k); };
  U.deco.sucre = function (g, x, y, w, h) {
    g.strokeStyle = '#e63946';
    g.lineWidth = 11;
    rangees(y, h, 34, (yy) => { g.beginPath(); g.moveTo(x - 6, yy + 30); g.lineTo(x + w + 6, yy - 6); g.stroke(); });
  };
  U.deco.os = function (g, x, y, w, h) {
    g.strokeStyle = '#8a7f63';
    g.lineWidth = 2.5;
    rangees(y, h, 46, (yy, k) => {
      const d = k % 2 ? 0.28 : 0.56;
      g.beginPath();
      g.moveTo(x + w * d, yy);
      g.lineTo(x + w * (d + 0.08), yy + 11);
      g.lineTo(x + w * (d - 0.02), yy + 20);
      g.stroke();
    });
  };
  U.deco.bambou = function (g, x, y, w, h) {
    rangees(y, h, 52, (yy) => {
      g.fillStyle = '#3f6212';
      g.fillRect(x, yy, w, 6);
      g.fillStyle = '#d9f99d';
      g.fillRect(x, yy + 6, w, 3);
    });
  };
  U.deco.toile = function (g, x, y, w, h) {
    g.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    g.lineWidth = 1.5;
    rangees(y, h, 96, (yy, k) => {
      const cx = x + w * (k % 2 ? 0.25 : 0.72), cy = yy + 40;
      for (let i = 0; i < 8; i++) {
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(i * TOUR / 8) * 34, cy + Math.sin(i * TOUR / 8) * 34);
        g.stroke();
      }
      for (const d of [11, 21, 31]) {
        g.beginPath();
        for (let i = 0; i <= 8; i++) {
          const px = cx + Math.cos(i * TOUR / 8) * d, py = cy + Math.sin(i * TOUR / 8) * d;
          if (i) g.lineTo(px, py); else g.moveTo(px, py);
        }
        g.stroke();
      }
    });
  };
  U.deco.citrouille = function (g, x, y, w, h) {
    g.strokeStyle = '#a8480a';
    g.lineWidth = 4;
    for (const d of [0.34, 0.6]) { g.beginPath(); g.moveTo(x + w * d, y); g.lineTo(x + w * d, y + h); g.stroke(); }
  };
  U.deco.sapin = function (g, x, y, w, h) {
    g.lineWidth = 3;
    rangees(y, h, 40, (yy, k) => {
      g.strokeStyle = '#ffd43b';
      g.beginPath();
      g.moveTo(x - 4, yy);
      g.quadraticCurveTo(x + w / 2, yy + 22, x + w + 4, yy);
      g.stroke();
      g.fillStyle = k % 2 ? '#e63946' : '#4cc9f0';
      g.beginPath();
      g.arc(x + w * (k % 2 ? 0.3 : 0.68), yy + 16, 6, 0, TOUR);
      g.fill();
    });
  };
  U.deco.pois = function (g, x, y, w, h) {
    g.fillStyle = 'rgba(255, 255, 255, 0.75)';
    rangees(y, h, 30, (yy, k) => {
      for (const d of k % 2 ? [0.22, 0.66] : [0.44, 0.88]) { g.beginPath(); g.arc(x + w * d, yy, 5, 0, TOUR); g.fill(); }
    });
  };
  U.deco.briques = function (g, x, y, w, h) {
    g.strokeStyle = '#f3d9c4';
    g.lineWidth = 3;
    rangees(y, h, 22, (yy, k) => {
      g.beginPath();
      g.moveTo(x, yy);
      g.lineTo(x + w, yy);
      for (const d of k % 2 ? [0.3, 0.8] : [0.05, 0.55]) { g.moveTo(x + w * d, yy); g.lineTo(x + w * d, yy + 22); }
      g.stroke();
    });
  };
  // Appelé par core.js pour chaque morceau de tuyau
  U.decoTuyau = function (g, x, y, w, h, p) {
    const f = U.deco[p.deco];
    if (f) dansLeTuyau(g, x, y, w, h, () => f(g, x, y, w, h));
  };

  A.PIPES.push(
    { id: 'chewing', name: 'Chewing-gum', r: 'commun', need: 'none', price: 130, deco: 'pois', main: '#f472b6', light: '#fbcfe8', dark: '#be185d' },
    { id: 'briques', name: 'Briques', r: 'commun', need: 'none', price: 140, deco: 'briques', main: '#b4533a', light: '#dd8a6e', dark: '#7c2d1b' },
    { id: 'bambou', name: 'Bambou', r: 'rare', need: 'none', price: 400, deco: 'bambou', main: '#84cc16', light: '#d9f99d', dark: '#4d7c0f' },
    { id: 'citrouille', name: 'Citrouille', r: 'rare', need: 'none', price: 500, deco: 'citrouille', main: '#f97316', light: '#fdba74', dark: '#9a3412' },
    { id: 'sapin', name: 'Sapin de Noël', r: 'epique', need: 'none', price: 800, deco: 'sapin', main: '#15803d', light: '#4ade80', dark: '#14532d' },
    { id: 'sucre', name: 'Sucre d’orge', r: 'epique', need: 'none', price: 900, deco: 'sucre', main: '#ffffff', light: '#ffffff', dark: '#fecdd3' },
    { id: 'toile', name: 'Toile d’araignée', r: 'epique', need: 'none', price: 1200, deco: 'toile', main: '#3b3450', light: '#5b5275', dark: '#231f31' },
    { id: 'os', name: 'Os', r: 'atypique', need: 'none', price: 1800, deco: 'os', main: '#efe9d6', light: '#ffffff', dark: '#c9c0a4' }
  );

  // ---------- Décors ----------
  U.themes.halloween = function (g, bg, W, H, R) {
    // grosse lune
    g.fillStyle = '#ffd27a';
    g.beginPath();
    g.arc(W * 0.76, H * 0.18, R * 1.35, 0, TOUR);
    g.fill();
    // arbres morts et tombes au loin
    g.strokeStyle = '#1a0f24';
    g.lineCap = 'round';
    const rand = U.rng(91);
    for (let x = 60; x < W; x += 230) {
      const bx = x + rand() * 90, base = H * 0.66, haut = 100 + rand() * 80;
      g.lineWidth = 11;
      g.beginPath();
      g.moveTo(bx, base);
      g.lineTo(bx, base - haut);
      g.stroke();
      g.lineWidth = 5;
      for (const [f, dx] of [[0.55, -34], [0.72, 30], [0.92, -22]]) {
        g.beginPath();
        g.moveTo(bx, base - haut * f);
        g.lineTo(bx + dx, base - haut * f - 30);
        g.stroke();
      }
      g.fillStyle = '#1a0f24';
      U.rr(g, bx + 70, base - 44, 34, 52, 16);
      g.fill();
    }
  };
  U.themes.noel = function (g, bg, W, H) {
    const rand = U.rng(58);
    for (let x = 30; x < W; x += 120) {
      const cx = x + rand() * 60, base = H * 0.66, h = 130 + rand() * 90;
      g.fillStyle = '#14532d';
      for (let i = 0; i < 3; i++) {
        const y = base - h * 0.28 * i, l = h * (0.34 - i * 0.07);
        g.beginPath();
        g.moveTo(cx - l, y);
        g.lineTo(cx, y - h * 0.45);
        g.lineTo(cx + l, y);
        g.closePath();
        g.fill();
      }
      for (let i = 0; i < 7; i++) {
        g.fillStyle = ['#e63946', '#ffd43b', '#4cc9f0'][i % 3];
        g.beginPath();
        g.arc(cx + (rand() - 0.5) * h * 0.34, base - rand() * h * 0.7, 3.6, 0, TOUR);
        g.fill();
      }
    }
    g.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let i = 0; i < W / 9; i++) {
      g.beginPath();
      g.arc(rand() * W, rand() * H * 0.75, 1 + rand() * 2.2, 0, TOUR);
      g.fill();
    }
  };
  U.themes.volcan = function (g, bg, W, H) {
    const base = H * 0.82;
    for (const [x, l, h] of [[0.24, 240, 250], [0.78, 180, 170]]) {
      const cx = W * x;
      g.fillStyle = '#2b1013';
      g.beginPath();
      g.moveTo(cx - l, base);
      g.lineTo(cx - l * 0.18, base - h);
      g.lineTo(cx + l * 0.18, base - h);
      g.lineTo(cx + l, base);
      g.closePath();
      g.fill();
      g.strokeStyle = '#ff6a3d';
      g.lineWidth = 9;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(cx, base - h);
      g.quadraticCurveTo(cx - 30, base - h * 0.6, cx - 12, base - h * 0.3);
      g.moveTo(cx + l * 0.1, base - h);
      g.quadraticCurveTo(cx + 36, base - h * 0.75, cx + 30, base - h * 0.55);
      g.stroke();
      g.fillStyle = 'rgba(255, 210, 140, 0.5)';
      for (const [dx, dy, r] of [[0, -20, 18], [20, -50, 24], [-6, -88, 30]]) {
        g.beginPath();
        g.arc(cx + dx, base - h + dy, r, 0, TOUR);
        g.fill();
      }
    }
  };
  U.themes.bonbons = function (g, bg, W, H) {
    const rand = U.rng(73);
    for (let x = 80; x < W; x += 210) {
      const cx = x + rand() * 80, cy = H * (0.32 + rand() * 0.2), r = 34 + rand() * 18;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx, H * 0.82);
      g.stroke();
      const teinte = ['#ff8fab', '#a78bfa', '#4ade80'][Math.floor(rand() * 3)];
      g.fillStyle = teinte;
      g.beginPath();
      g.arc(cx, cy, r, 0, TOUR);
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 6;
      g.beginPath();
      for (let a = 0; a < TOUR * 2.4; a += 0.3) {
        const d = r * a / (TOUR * 2.4);
        g.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
      }
      g.stroke();
    }
  };
  U.themes.lune = function (g, bg, W, H, R) {
    // la Terre au loin
    const x = W * 0.74, y = H * 0.2, r = R * 1.5;
    g.fillStyle = '#2b6fd6';
    g.beginPath();
    g.arc(x, y, r, 0, TOUR);
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = '#43b05c';
    for (const [dx, dy, rr] of [[-0.4, -0.3, 0.42], [0.35, 0.1, 0.36], [-0.1, 0.62, 0.3]]) {
      g.beginPath();
      g.arc(x + dx * r, y + dy * r, rr * r, 0, TOUR);
      g.fill();
    }
    g.fillStyle = 'rgba(0, 0, 0, 0.3)';
    g.beginPath();
    g.arc(x + r * 0.55, y - r * 0.2, r, 0, TOUR);
    g.fill();
    g.restore();
    g.strokeStyle = INK;
    g.lineWidth = LW;
    g.beginPath();
    g.arc(x, y, r, 0, TOUR);
    g.stroke();
  };

  // Tout en bas de la liste : le Fêtard (Nouvel An) puis la fusion des créateurs (Ultra Méga)
  A.BIRDS.push(
    { id: 'fetard', name: 'Le Fêtard', r: 'superrare', need: 'event', price: 0, look: 'fetard', coiffe: true, concours: true, exclu: 'Exclusif Nouvel An', body: '#ff5cc8', belly: '#ffe3f4', wing: '#22d3ee', tail: '#7c3aed' },
    { id: 'iwenono', name: 'Iwened × D_nono44', r: 'ultramega', need: 'admin', price: 0, look: 'iwenono', img: 'assets/skin-iwenono.png', body: '#2a0a14', belly: '#ff1744', wing: '#ffffff', tail: '#ff1744', wing2: '#ffd23f' }
  );

  A.BACKGROUNDS.push(
    { id: 'bonbons', name: 'Pays des bonbons', r: 'rare', need: 'none', price: 600, theme: 'bonbons', top: '#ffd6e8', bottom: '#fff4fa', hill: '#f9a8d4', hill2: '#c4b5fd', cloud: '#ffffff', ground: '#fbcfe8', groundDark: '#f9a8d4', dirt: '#fde68a', dirtDark: '#fbbf24', ui: '#ec4899' },
    { id: 'halloween', name: 'Halloween', r: 'epique', need: 'none', price: 2000, theme: 'halloween', stars: true, top: '#1a0b2e', bottom: '#f97316', hill: '#3b1d4e', hill2: '#24103a', cloud: '#6d3a7c', ground: '#4d3a2a', groundDark: '#372a1e', dirt: '#2b1d14', dirtDark: '#1d130d', ui: '#f97316' },
    { id: 'volcan', name: 'Volcan', r: 'atypique', need: 'none', price: 2500, theme: 'volcan', top: '#1f0a12', bottom: '#f4612d', hill: '#4a1d1a', hill2: '#2d0f10', cloud: '#7a4a45', ground: '#3f2a28', groundDark: '#2b1c1b', dirt: '#b3341a', dirtDark: '#7c2210', ui: '#f4612d' },
    { id: 'noel', name: 'Village de Noël', r: 'superrare', need: 'none', price: 4000, theme: 'noel', stars: true, moon: true, top: '#0b1b3f', bottom: '#3b5a8c', hill: '#e6eefc', hill2: '#c3d3f0', cloud: '#8ea3cc', ground: '#ffffff', groundDark: '#dbe7fb', dirt: '#8aa0c8', dirtDark: '#6c82ab', ui: '#e63946' },
    { id: 'lune', name: 'Sur la Lune', r: 'superrare', need: 'none', price: 6000, theme: 'lune', clouds: false, stars: true, top: '#02030c', bottom: '#1a1f3d', hill: '#8b8fa3', hill2: '#5e6277', cloud: '#3b3f57', ground: '#b9bccb', groundDark: '#989cae', dirt: '#6f7387', dirtDark: '#575a6c', ui: '#a5b4fc' }
  );
})();
