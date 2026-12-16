/* Animations qu'on peut acheter avec des gemmes : traînée, effet de saut, effet quand on perd.
 * Ici on les dessine seulement ; les prix et ce que tu possèdes sont gardés par le serveur.
 * Aussi : les petits dessins de la gemme, de la boîte et des étoiles de niveau.
 */
(function () {
  'use strict';

  const INK = '#2d2a3e';
  const TAU = Math.PI * 2;
  const COULEURS = ['#ff5d5d', '#ff9f1c', '#ffd43b', '#6ddc8a', '#4cc9f0', '#b388ff', '#ff8fd0'];
  const hasard = (a, b) => a + Math.random() * (b - a);
  const un = (liste) => liste[Math.floor(Math.random() * liste.length)];

  // Le catalogue affiché dans « Mon style » (les identifiants sont ceux du serveur)
  const CATEGORIES = [
    { id: 'trainee', nom: 'Traînée', aide: 'Ce qui sort derrière ton oiseau quand il vole.' },
    { id: 'saut', nom: 'Saut', aide: 'Ce qui apparaît à chaque battement d’ailes.' },
    { id: 'chute', nom: 'Perdu', aide: 'Ce qui se passe quand tu perds.' }
  ];
  const NOMS = {
    'trainee:etincelles': 'Étincelles', 'trainee:bulles': 'Bulles', 'trainee:coeurs': 'Cœurs', 'trainee:notes': 'Musique',
    'trainee:etoiles': 'Étoiles', 'trainee:neige': 'Neige', 'trainee:confettis': 'Confettis', 'trainee:flammes': 'Flammes',
    'trainee:arcenciel': 'Arc-en-ciel',
    'saut:pouf': 'Petit nuage', 'saut:plumes': 'Plumes', 'saut:anneau': 'Onde', 'saut:eclair': 'Éclairs',
    'chute:confettis': 'Fête', 'chute:explosion': 'Boum', 'chute:fantome': 'Fantôme'
  };

  // ---------- Petites formes ----------
  function etoile(g, x, y, r, branches, creux) {
    g.beginPath();
    for (let i = 0; i < branches * 2; i++) {
      const a = -Math.PI / 2 + i * Math.PI / branches;
      const d = i % 2 ? r * creux : r;
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    g.closePath();
  }
  function coeur(g, x, y, r) {
    g.beginPath();
    g.moveTo(x, y + r * 0.85);
    g.bezierCurveTo(x - r * 1.5, y - r * 0.15, x - r * 0.75, y - r * 1.15, x, y - r * 0.4);
    g.bezierCurveTo(x + r * 0.75, y - r * 1.15, x + r * 1.5, y - r * 0.15, x, y + r * 0.85);
    g.closePath();
  }
  function rond(g, x, y, r) {
    g.beginPath();
    g.arc(x, y, Math.max(0.1, r), 0, TAU);
  }
  function contour(g, couleur, largeur) {
    g.lineWidth = largeur;
    g.strokeStyle = couleur || INK;
    g.stroke();
  }

  // ---------- Gemme et boîte ----------
  function gemme(g, x, y, r) {
    g.save();
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(x - r * 0.55, y - r * 0.8);
    g.lineTo(x + r * 0.55, y - r * 0.8);
    g.lineTo(x + r, y - r * 0.2);
    g.lineTo(x, y + r);
    g.lineTo(x - r, y - r * 0.2);
    g.closePath();
    g.fillStyle = '#22d3ee';
    g.fill();
    contour(g, INK, Math.max(1.5, r * 0.13));
    g.beginPath();
    g.moveTo(x - r, y - r * 0.2);
    g.lineTo(x + r, y - r * 0.2);
    g.moveTo(x - r * 0.3, y - r * 0.2);
    g.lineTo(x, y + r);
    g.lineTo(x + r * 0.3, y - r * 0.2);
    contour(g, 'rgba(45,42,62,0.45)', Math.max(1, r * 0.08));
    g.beginPath();
    g.moveTo(x - r * 0.45, y - r * 0.66);
    g.lineTo(x - r * 0.1, y - r * 0.66);
    g.lineTo(x - r * 0.45, y - r * 0.3);
    g.closePath();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fill();
    g.restore();
  }
  // Une boîte-cadeau, de la couleur de la rareté. ouverture : 0 fermée, 1 couvercle envolé
  function boite(g, x, y, r, couleur, ouverture) {
    const o = ouverture || 0;
    g.save();
    g.lineJoin = 'round';
    const lw = Math.max(2, r * 0.09);
    // corps
    g.fillStyle = couleur;
    g.fillRect(x - r * 0.82, y - r * 0.2, r * 1.64, r * 1.1);
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.fillRect(x + r * 0.3, y - r * 0.2, r * 0.52, r * 1.1);
    g.fillStyle = '#fff1a8';
    g.fillRect(x - r * 0.17, y - r * 0.2, r * 0.34, r * 1.1);
    g.lineWidth = lw;
    g.strokeStyle = INK;
    g.strokeRect(x - r * 0.82, y - r * 0.2, r * 1.64, r * 1.1);
    // couvercle (il saute quand la boîte s'ouvre)
    g.translate(x + o * r * 0.7, y - r * 0.36 - o * r * 1.25);
    g.rotate(o * 0.55);
    g.fillStyle = couleur;
    g.fillRect(-r, -r * 0.22, r * 2, r * 0.44);
    g.fillStyle = 'rgba(255,255,255,0.28)';
    g.fillRect(-r, -r * 0.22, r * 2, r * 0.14);
    g.fillStyle = '#fff1a8';
    g.fillRect(-r * 0.17, -r * 0.22, r * 0.34, r * 0.44);
    g.strokeRect(-r, -r * 0.22, r * 2, r * 0.44);
    // nœud
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(s * r * 0.26, -r * 0.42, r * 0.26, r * 0.17, s * -0.5, 0, TAU);
      g.fillStyle = '#ffd43b';
      g.fill();
      contour(g, INK, lw * 0.8);
    }
    g.restore();
  }
  // Niveau de l'oiseau : de petites étoiles qui tournent autour de lui (niveau 2 = une étoile)
  function niveau(g, x, y, r, lvl, t) {
    const n = Math.max(0, Math.min(4, (lvl || 1) - 1));
    if (!n) return;
    g.save();
    if (lvl >= 5) {
      rond(g, x, y, r * 1.55);
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(255,212,59,0.75)';
      g.stroke();
    }
    for (let i = 0; i < n; i++) {
      const a = t * 1.8 + i * TAU / n;
      etoile(g, x + Math.cos(a) * r * 1.55, y + Math.sin(a) * r * 1.2, r * 0.24, 5, 0.45);
      g.fillStyle = '#ffd43b';
      g.fill();
      contour(g, INK, 1.5);
    }
    g.restore();
  }

  // ---------- Les effets d'une partie ----------
  function creer() {
    let bouts = [];          // petites choses qui volent
    let ruban = [];          // points de l'arc-en-ciel
    let chrono = 0;

    function ajouter(p) {
      p.max = p.vie;
      bouts.push(p);
      if (bouts.length > 260) bouts.shift();
    }

    // appelé à chaque pas tant que l'oiseau vole
    function trainee(x, y, dt, id) {
      if (!id) return;
      const sorte = id.split(':')[1];
      if (sorte === 'arcenciel') {
        ruban.push({ x: x, y: y });
        if (ruban.length > 34) ruban.shift();
        return;
      }
      chrono -= dt;
      if (chrono > 0) return;
      chrono = sorte === 'etincelles' || sorte === 'flammes' || sorte === 'confettis' ? 0.04 : 0.11;
      const p = { sorte: sorte, x: x - 8, y: y + hasard(-9, 9), vx: hasard(-210, -150), vy: hasard(-25, 25), ay: 0, r: hasard(5, 8), vie: hasard(0.55, 0.9), rot: hasard(0, TAU), vr: hasard(-5, 5), c: un(COULEURS) };
      if (sorte === 'bulles') { p.ay = -90; p.r = hasard(4, 9); p.vie += 0.3; }
      else if (sorte === 'neige') { p.ay = 70; p.r = hasard(3, 6); }
      else if (sorte === 'confettis') { p.ay = 160; p.vr = hasard(-12, 12); }
      else if (sorte === 'flammes') { p.r = hasard(7, 11); p.vie = hasard(0.25, 0.45); p.vy = hasard(-60, 20); }
      else if (sorte === 'etincelles') { p.r = hasard(3, 6); p.vie = hasard(0.3, 0.55); }
      ajouter(p);
    }

    function saut(x, y, id, couleur) {
      if (!id) return;
      const sorte = id.split(':')[1];
      if (sorte === 'pouf') {
        for (let i = 0; i < 6; i++) ajouter({ sorte: 'pouf', x: x + hasard(-14, 10), y: y + hasard(10, 20), vx: hasard(-190, -90), vy: hasard(20, 90), ay: 0, r: hasard(5, 9), vie: 0.4, rot: 0, vr: 0 });
      } else if (sorte === 'plumes') {
        for (let i = 0; i < 3; i++) ajouter({ sorte: 'plume', x: x, y: y + 6, vx: hasard(-190, -80), vy: hasard(-30, 70), ay: 150, r: hasard(7, 10), vie: 0.8, rot: hasard(0, TAU), vr: hasard(-6, 6), c: couleur || '#ffffff' });
      } else if (sorte === 'anneau') {
        ajouter({ sorte: 'anneau', x: x, y: y + 6, vx: -180, vy: 0, ay: 0, r: 16, vie: 0.35, rot: 0, vr: 0 });
      } else if (sorte === 'eclair') {
        for (let i = 0; i < 3; i++) ajouter({ sorte: 'eclair', x: x + hasard(-18, 6), y: y + hasard(8, 18), vx: -190, vy: hasard(30, 130), ay: 0, r: hasard(10, 14), vie: 0.22, rot: hasard(-0.5, 0.5), vr: 0 });
      }
    }

    function chute(x, y, id) {
      if (!id) return;
      const sorte = id.split(':')[1];
      if (sorte === 'confettis') {
        for (let i = 0; i < 60; i++) {
          const a = hasard(0, TAU), s = hasard(120, 420);
          ajouter({ sorte: 'confettis', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 220, ay: 600, r: hasard(5, 9), vie: hasard(0.9, 1.6), rot: a, vr: hasard(-12, 12), c: un(COULEURS) });
        }
      } else if (sorte === 'explosion') {
        ajouter({ sorte: 'boum', x: x, y: y, vx: 0, vy: 0, ay: 0, r: 22, vie: 0.55, rot: 0, vr: 0 });
        for (let i = 0; i < 26; i++) {
          const a = hasard(0, TAU), s = hasard(160, 460);
          ajouter({ sorte: 'flammes', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ay: 300, r: hasard(6, 12), vie: hasard(0.35, 0.8), rot: 0, vr: 0 });
        }
      } else if (sorte === 'fantome') {
        ajouter({ sorte: 'fantome', x: x, y: y, vx: 0, vy: -70, ay: -20, r: 20, vie: 2.2, rot: 0, vr: 0 });
      }
    }

    function update(dt) {
      for (const p of bouts) {
        p.vy += p.ay * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.vie -= dt;
      }
      bouts = bouts.filter((p) => p.vie > 0);
      for (const q of ruban) q.x -= 200 * dt;
    }

    function dessinerRuban(g) {
      if (ruban.length < 3) return;
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.lineWidth = 4;
      for (let c = 0; c < 6; c++) {
        g.beginPath();
        ruban.forEach((q, i) => {
          const yy = q.y + (c - 2.5) * 3.6;
          if (i === 0) g.moveTo(q.x, yy); else g.lineTo(q.x, yy);
        });
        g.strokeStyle = COULEURS[c];
        g.globalAlpha = 0.85;
        g.stroke();
      }
      g.restore();
    }

    function dessinerBout(g, p) {
      const k = Math.max(0, p.vie / p.max);       // 1 au début, 0 à la fin
      g.globalAlpha = Math.min(1, k * 2);
      if (p.sorte === 'etincelles') {
        etoile(g, p.x, p.y, p.r * 1.3, 4, 0.3);
        g.fillStyle = '#fff1a8';
        g.fill();
        contour(g, '#e0a800', 1.2);
      } else if (p.sorte === 'bulles') {
        rond(g, p.x, p.y, p.r);
        g.fillStyle = 'rgba(190,235,255,0.55)';
        g.fill();
        contour(g, '#2a8fc4', 1.6);
        rond(g, p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.22);
        g.fillStyle = '#ffffff';
        g.fill();
      } else if (p.sorte === 'coeurs') {
        coeur(g, p.x, p.y, p.r * 1.15);
        g.fillStyle = '#ff5d9e';
        g.fill();
        contour(g, INK, 1.4);
      } else if (p.sorte === 'notes') {
        g.fillStyle = INK;
        g.beginPath();
        g.ellipse(p.x, p.y + p.r * 0.7, p.r * 0.62, p.r * 0.45, -0.4, 0, TAU);
        g.fill();
        g.beginPath();
        g.moveTo(p.x + p.r * 0.52, p.y + p.r * 0.6);
        g.lineTo(p.x + p.r * 0.52, p.y - p.r * 1.1);
        g.quadraticCurveTo(p.x + p.r * 1.5, p.y - p.r * 0.7, p.x + p.r * 1.3, p.y - p.r * 0.1);
        contour(g, INK, 2.2);
      } else if (p.sorte === 'etoiles') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        etoile(g, 0, 0, p.r * 1.2, 5, 0.46);
        g.fillStyle = '#ffd43b';
        g.fill();
        contour(g, INK, 1.4);
        g.restore();
      } else if (p.sorte === 'neige') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = i * Math.PI / 3;
          g.moveTo(-Math.cos(a) * p.r, -Math.sin(a) * p.r);
          g.lineTo(Math.cos(a) * p.r, Math.sin(a) * p.r);
        }
        g.lineCap = 'round';
        contour(g, '#ffffff', 2.4);
        g.restore();
      } else if (p.sorte === 'confettis') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillStyle = p.c;
        g.fillRect(-p.r * 0.6, -p.r * 0.35, p.r * 1.2, p.r * 0.7);
        g.restore();
      } else if (p.sorte === 'flammes') {
        rond(g, p.x, p.y, p.r * (0.35 + k * 0.65));
        g.fillStyle = k > 0.6 ? '#ffe066' : k > 0.3 ? '#ff9f1c' : '#e63946';
        g.fill();
      } else if (p.sorte === 'pouf') {
        rond(g, p.x, p.y, p.r * (1.5 - k * 0.6));
        g.fillStyle = 'rgba(255,255,255,0.9)';
        g.fill();
      } else if (p.sorte === 'plume') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.beginPath();
        g.ellipse(0, 0, p.r, p.r * 0.36, 0, 0, TAU);
        g.fillStyle = p.c;
        g.fill();
        contour(g, INK, 1.2);
        g.beginPath();
        g.moveTo(-p.r, 0);
        g.lineTo(p.r, 0);
        contour(g, INK, 1);
        g.restore();
      } else if (p.sorte === 'anneau') {
        rond(g, p.x, p.y, p.r + (1 - k) * 34);
        contour(g, '#ffffff', 2 + k * 4);
      } else if (p.sorte === 'eclair') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.beginPath();
        g.moveTo(2, -p.r);
        g.lineTo(-p.r * 0.45, p.r * 0.1);
        g.lineTo(0, p.r * 0.1);
        g.lineTo(-3, p.r);
        g.lineTo(p.r * 0.5, -p.r * 0.2);
        g.lineTo(p.r * 0.05, -p.r * 0.2);
        g.closePath();
        g.fillStyle = '#fde047';
        g.fill();
        contour(g, INK, 1.4);
        g.restore();
      } else if (p.sorte === 'boum') {
        const r = p.r + (1 - k) * 70;
        etoile(g, p.x, p.y, r, 11, 0.62);
        g.fillStyle = '#ff9f1c';
        g.fill();
        contour(g, INK, 3);
        etoile(g, p.x, p.y, r * 0.55, 11, 0.62);
        g.fillStyle = '#ffe066';
        g.fill();
      } else if (p.sorte === 'fantome') {
        const x = p.x + Math.sin((p.max - p.vie) * 5) * 8, y = p.y, r = p.r;
        g.globalAlpha = Math.min(0.85, k * 1.6);
        g.beginPath();
        g.arc(x, y - r * 0.2, r, Math.PI, 0);
        g.lineTo(x + r, y + r * 0.9);
        for (let i = 2; i >= -3; i--) g.lineTo(x + i * r / 3, y + r * (i % 2 ? 0.9 : 0.55));
        g.closePath();
        g.fillStyle = '#ffffff';
        g.fill();
        contour(g, INK, 2.2);
        g.fillStyle = INK;
        for (const s of [-1, 1]) {
          rond(g, x + s * r * 0.34, y - r * 0.28, r * 0.14);
          g.fill();
        }
        g.beginPath();
        g.ellipse(x, y - r * 1.55, r * 0.6, r * 0.2, 0, 0, TAU);
        contour(g, '#ffc93c', 3.5);
      }
      g.globalAlpha = 1;
    }

    return {
      trainee: trainee,
      saut: saut,
      chute: chute,
      update: update,
      vider: () => { bouts = []; ruban = []; chrono = 0; },
      // derrière l'oiseau : la traînée ; devant : les effets de saut et de chute
      derriere: (g) => { dessinerRuban(g); for (const p of bouts) if (p.sorte !== 'fantome' && p.sorte !== 'boum') dessinerBout(g, p); },
      devant: (g) => { for (const p of bouts) if (p.sorte === 'fantome' || p.sorte === 'boum') dessinerBout(g, p); }
    };
  }

  window.Effets = { CATEGORIES: CATEGORIES, NOMS: NOMS, creer: creer, gemme: gemme, boite: boite, niveau: niveau };
})();
