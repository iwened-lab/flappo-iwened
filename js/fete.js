/* Décor de fête : à Noël (et à Halloween) de petites choses tombent du ciel, derrière les tuyaux, et
 * l'oiseau porte un tout petit bonnet. L'admin choisit la fête (Événement), chaque joueur peut la couper.
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK;
  const TAU = Math.PI * 2;
  const NOMS = { noel: 'Noël', halloween: 'Halloween', nouvelan: 'Nouvel An' };
  const FETES = ['noel', 'halloween', 'nouvelan'];

  // La fête choisie par l'admin : '' = au calendrier, 'noel', 'halloween', 'nouvelan' ou 'rien'
  let choix = '';
  try { choix = localStorage.getItem('fete.choix') || ''; } catch (e) { /* stockage bloqué */ }

  // Au calendrier : Noël du 1er décembre au 6 janvier (sauf le 31 et le 1er : Nouvel An), Halloween du 29 octobre au 2 novembre
  function duCalendrier(d) {
    const m = d.getMonth() + 1, j = d.getDate();
    if ((m === 12 && j === 31) || (m === 1 && j === 1)) return 'nouvelan';
    if (m === 12 || (m === 1 && j <= 6)) return 'noel';
    if ((m === 10 && j >= 29) || (m === 11 && j <= 2)) return 'halloween';
    return '';
  }
  // La fête du moment, que le joueur l'ait coupée ou non
  function enCours() {
    if (FETES.indexOf(choix) >= 0) return choix;
    if (choix === 'rien') return '';
    return duCalendrier(new Date());
  }
  function coupee() {
    try { return localStorage.getItem('flappo.fete') === 'false'; } catch (e) { return false; }
  }
  // La fête à dessiner : '' s'il n'y en a pas ou si le joueur l'a coupée
  const active = () => (coupee() ? '' : enCours());
  // Le petit chapeau sur l'oiseau (bonnet, chapeau de fête…) se coupe séparément du reste du décor
  function chapeauCoupe() {
    try { return localStorage.getItem('flappo.fetechapeau') === 'false'; } catch (e) { return false; }
  }

  function recevoir(valeur) {
    const v = FETES.indexOf(valeur) >= 0 || valeur === 'rien' ? valeur : '';
    if (v === choix) return;
    choix = v;
    try { localStorage.setItem('fete.choix', v); } catch (e) { /* stockage bloqué */ }
    afficherBouton();
  }

  // ---------- Les petites choses qui tombent ----------
  function contour(g, largeur) {
    g.lineWidth = largeur || 2;
    g.strokeStyle = INK;
    g.stroke();
  }
  function disque(g, x, y, r, couleur, bord) {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fillStyle = couleur;
    g.fill();
    if (bord) contour(g, 1.6);
  }
  function poly(g, pts, couleur, bord) {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
    g.fillStyle = couleur;
    g.fill();
    if (bord !== false) contour(g, 1.8);
  }
  // Chaque dessin tient dans un carré d'environ 24 × 24, centré
  const DESSINS = {
    bonnet: (g) => {
      poly(g, [[-10, 6], [-1, -11], [11, -3], [6, 1], [9, 6]], '#e63946');
      poly(g, [[-12, 5], [11, 5], [11, 11], [-12, 11]], '#ffffff');
      disque(g, 11, -3, 4, '#ffffff', true);
    },
    flocon: (g) => {
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = i * Math.PI / 3, c = Math.cos(a) * 11, s = Math.sin(a) * 11;
        g.moveTo(-c, -s);
        g.lineTo(c, s);
      }
      g.lineCap = 'round';
      g.lineWidth = 5;
      g.strokeStyle = 'rgba(45, 42, 62, 0.55)';
      g.stroke();
      g.lineWidth = 2.6;
      g.strokeStyle = '#ffffff';
      g.stroke();
    },
    cadeau: (g) => {
      poly(g, [[-10, -5], [10, -5], [10, 11], [-10, 11]], '#2fb457');
      poly(g, [[-2.5, -5], [2.5, -5], [2.5, 11], [-2.5, 11]], '#ffd43b', false);
      poly(g, [[-12, -9], [12, -9], [12, -3], [-12, -3]], '#2fb457');
      disque(g, -4, -11, 3, '#ffd43b', true);
      disque(g, 4, -11, 3, '#ffd43b', true);
    },
    sucre: (g) => {
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(4, 12);
      g.lineTo(4, -5);
      g.arc(-2, -5, 6, 0, Math.PI, true);
      g.lineWidth = 8;
      g.strokeStyle = INK;
      g.stroke();
      g.lineWidth = 5;
      g.strokeStyle = '#ffffff';
      g.stroke();
      g.setLineDash([4, 5]);
      g.strokeStyle = '#e63946';
      g.stroke();
      g.setLineDash([]);
    },
    boule: (g) => {
      poly(g, [[-3, -12], [3, -12], [3, -8], [-3, -8]], '#ffd43b');
      disque(g, 0, 2, 10, '#4cc9f0', true);
      disque(g, -4, -2, 2.6, '#ffffff');
    },
    sapin: (g) => {
      poly(g, [[-2.5, 6], [2.5, 6], [2.5, 12], [-2.5, 12]], '#8b5a2b');
      poly(g, [[0, -12], [7, -2], [3, -2], [11, 7], [-11, 7], [-3, -2], [-7, -2]], '#15803d');
      disque(g, 0, -12, 2.6, '#ffd43b', true);
    },
    citrouille: (g) => {
      poly(g, [[-2, -12], [3, -12], [2, -7], [-2, -7]], '#3f8f29');
      g.beginPath();
      g.ellipse(0, 2, 11, 9.5, 0, 0, TAU);
      g.fillStyle = '#f97316';
      g.fill();
      contour(g);
      poly(g, [[-6, -1], [-3, -5], [-1, -1]], '#fde047', false);
      poly(g, [[2, -1], [4, -5], [7, -1]], '#fde047', false);
      poly(g, [[-6, 4], [-3, 7], [0, 5], [3, 7], [6, 4], [3, 9], [-3, 9]], '#fde047', false);
    },
    chauvesouris: (g, t) => {
      const b = Math.sin(t * 9) * 4;
      for (const s of [-1, 1]) {
        poly(g, [[s * 3, -3], [s * 13, -8 + b], [s * 11, 2 + b * 0.5], [s * 8, -1], [s * 6, 4], [s * 3, 2]], '#3b2a55');
      }
      disque(g, 0, 0, 5, '#3b2a55', true);
      disque(g, -2, -1, 1.2, '#fde047');
      disque(g, 2, -1, 1.2, '#fde047');
    },
    fantome: (g) => {
      g.beginPath();
      g.arc(0, -2, 9, Math.PI, 0);
      g.lineTo(9, 11);
      g.lineTo(4.5, 7);
      g.lineTo(0, 11);
      g.lineTo(-4.5, 7);
      g.lineTo(-9, 11);
      g.closePath();
      g.fillStyle = '#ffffff';
      g.fill();
      contour(g);
      disque(g, -3.5, -3, 1.9, INK);
      disque(g, 3.5, -3, 1.9, INK);
    },
    // Nouvel An : confettis, serpentin, chapeau de fête, ballon, étoile, coupe de champagne
    confetti: (g, t) => {
      const cs = ['#ff5cc8', '#ffd23f', '#22d3ee', '#7c3aed', '#34d399'];
      for (let i = 0; i < 5; i++) {
        g.save();
        g.translate(Math.cos(i * 2.4) * 12, Math.sin(i * 1.9) * 12);
        g.rotate(i * 1.3 + t * 2);
        g.fillStyle = cs[i];
        g.fillRect(-5.2, -2.6, 10.4, 5.2);
        g.restore();
      }
    },
    serpentin: (g) => {
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-10, -11);
      g.bezierCurveTo(8, -9, -12, -3, 6, 0);
      g.bezierCurveTo(-8, 4, 8, 7, -4, 12);
      g.lineWidth = 6;
      g.strokeStyle = INK;
      g.stroke();
      g.lineWidth = 3.4;
      g.strokeStyle = '#ff5cc8';
      g.stroke();
      g.setLineDash([5, 5]);
      g.strokeStyle = '#ffd23f';
      g.stroke();
      g.setLineDash([]);
    },
    chapeau: (g) => {
      poly(g, [[-9, 9], [9, 9], [0, -11]], '#7c3aed');
      poly(g, [[-6.2, 3], [6.2, 3], [5, 6], [-5, 6]], '#ffd23f', false);
      poly(g, [[-3.2, -3.5], [3.2, -3.5], [2.2, -0.5], [-2.2, -0.5]], '#ff5cc8', false);
      disque(g, 0, -11, 3.2, '#ffd23f', true);
    },
    ballon: (g) => {
      g.beginPath();
      g.moveTo(0, 11);
      g.quadraticCurveTo(-3, 14, 1, 17);
      g.lineWidth = 1.6;
      g.strokeStyle = INK;
      g.stroke();
      g.beginPath();
      g.ellipse(0, 0, 8.5, 10.5, 0, 0, TAU);
      g.fillStyle = '#ff5cc8';
      g.fill();
      contour(g);
      poly(g, [[-2.2, 11], [2.2, 11], [0, 8.6]], '#ff5cc8');
      disque(g, -3, -4, 2.2, '#ffffff');
    },
    etoile: (g, t) => {
      U.star4(g, 0, 0, 11 + Math.sin(t * 6) * 1.5, '#ffd23f');
      U.star4(g, 0, 0, 5, '#ffffff');
    },
    coupe: (g) => {
      poly(g, [[-8, -10], [8, -10], [5, 0], [1.4, 3], [1.4, 9], [6, 11], [-6, 11], [-1.4, 9], [-1.4, 3], [-5, 0]], '#e0f2fe');
      poly(g, [[-6.4, -6], [6.4, -6], [4.6, 0], [-4.6, 0]], '#facc15', false);
      disque(g, -2, -3, 1.2, '#ffffff');
      disque(g, 2, -8.5, 1, '#ffffff');
    },
    bonbon: (g) => {
      poly(g, [[-6, 0], [-13, -6], [-13, 6]], '#ff8fd0');
      poly(g, [[6, 0], [13, -6], [13, 6]], '#ff8fd0');
      disque(g, 0, 0, 7, '#b388ff', true);
      g.beginPath();
      g.arc(0, 0, 3.6, 0.3, 4.6);
      g.lineWidth = 1.8;
      g.strokeStyle = '#ffffff';
      g.stroke();
    }
  };
  const SORTES = {
    noel: ['flocon', 'bonnet', 'flocon', 'cadeau', 'flocon', 'sucre', 'flocon', 'boule', 'bonnet', 'flocon', 'sapin', 'flocon'],
    halloween: ['chauvesouris', 'citrouille', 'fantome', 'chauvesouris', 'bonbon', 'citrouille', 'chauvesouris', 'fantome'],
    nouvelan: ['confetti', 'serpentin', 'confetti', 'chapeau', 'etoile', 'confetti', 'ballon', 'confetti', 'coupe', 'serpentin', 'etoile', 'confetti']
  };

  // hasard fixe : chaque objet garde sa place, sa taille et sa vitesse d'une image à l'autre
  const de = (i, n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };

  // Le temps t fait tomber ; rien à mémoriser. À appeler avant les tuyaux pour rester en arrière-plan.
  function dessiner(g, W, H, t) {
    const fete = active();
    if (!fete) return;
    const sortes = SORTES[fete];
    const n = Math.max(9, Math.min(20, Math.round(W / 42))) + (fete === 'nouvelan' ? 6 : 0);   // plus de confettis
    g.save();
    g.globalAlpha = 0.6;
    g.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      const vitesse = 26 + de(i, 1) * 34, echelle = 0.62 + de(i, 2) * 0.55, haut = H + 60;
      const y = ((de(i, 3) * haut + t * vitesse) % haut) - 30;
      const x = (i + de(i, 4) * 0.9) * W / n + Math.sin(t * (0.5 + de(i, 5)) + i) * 16;
      const sorte = sortes[i % sortes.length];
      g.save();
      g.translate(x, y);
      g.scale(echelle, echelle);
      g.rotate(sorte === 'flocon' ? t * (de(i, 6) - 0.5) * 2 : sorte === 'confetti' ? 0 : Math.sin(t * 1.3 + i) * 0.35);
      DESSINS[sorte](g, t + i);
      g.restore();
    }
    g.restore();
  }

  // Le tout petit bonnet (ou chapeau de sorcière) sur l'oiseau, par-dessus ce qu'il porte.
  // r : rayon de l'oiseau, dont le centre est à (0, 0)
  const HAUTS = ['haut_de_forme', 'couronne', 'couronne_cristal', 'sombrero', 'pirate', 'chef', 'sorciere', 'magicien', 'bonnetnoel', 'helice', 'lapin', 'bois', 'bulle', 'melon'];
  U.miniBonnet = function (g, r, lw, acc) {
    const fete = active();
    if (!fete || chapeauCoupe()) return;
    g.save();
    // penché vers l'arrière ; plus haut quand l'oiseau a déjà un grand chapeau
    g.translate(-r * 0.3, HAUTS.indexOf(acc) >= 0 ? -r * 1.5 : -r * 0.92);
    g.rotate(-0.32);
    const k = r / 17 * 0.62;
    g.scale(k, k);
    g.lineJoin = 'round';
    if (fete === 'noel') DESSINS.bonnet(g);
    else if (fete === 'nouvelan') DESSINS.chapeau(g);
    else {
      poly(g, [[-13, 6], [13, 6], [13, 10], [-13, 10]], '#3b2a55');
      poly(g, [[-8, 6], [-1, -12], [8, 6]], '#3b2a55');
      poly(g, [[-6, 1], [5.5, 1], [7, 5], [-7, 5]], '#f97316', false);
    }
    g.restore();
  };

  // La petite case de l'accueil : couper ou remettre le décor
  function afficherBouton() {
    const b = document.getElementById('feteBtn');
    if (!b) return;
    const fete = enCours();
    b.classList.toggle('hidden', !fete);
    const c0 = document.getElementById('feteChapeauBtn');
    if (!fete) { if (c0) c0.classList.add('hidden'); return; }
    b.textContent = (fete === 'halloween' ? 'Décor d’Halloween' : fete === 'nouvelan' ? 'Décor du Nouvel An' : 'Décor de Noël') + ' : ' + (coupee() ? 'non' : 'oui');
    b.setAttribute('aria-pressed', coupee() ? 'false' : 'true');
    // le petit chapeau, qui se coupe à part (seulement si le décor est allumé)
    const c = document.getElementById('feteChapeauBtn');
    if (!c) return;
    c.classList.toggle('hidden', coupee());
    c.textContent = (fete === 'halloween' ? 'Chapeau de sorcière' : fete === 'nouvelan' ? 'Chapeau de fête' : 'Bonnet') + ' : ' + (chapeauCoupe() ? 'non' : 'oui');
    c.setAttribute('aria-pressed', chapeauCoupe() ? 'false' : 'true');
  }
  function basculerChapeau() {
    try { localStorage.setItem('flappo.fetechapeau', chapeauCoupe() ? 'true' : 'false'); } catch (e) { return; }
    afficherBouton();
  }
  function basculer() {
    try { localStorage.setItem('flappo.fete', coupee() ? 'true' : 'false'); } catch (e) { return; }
    afficherBouton();
  }

  const bouton = document.getElementById('feteBtn');
  if (bouton) bouton.addEventListener('click', basculer);
  const boutonChapeau = document.getElementById('feteChapeauBtn');
  if (boutonChapeau) boutonChapeau.addEventListener('click', basculerChapeau);
  afficherBouton();

  window.Fete = { dessiner: dessiner, active: active, enCours: enCours, recevoir: recevoir, basculer: basculer, noms: NOMS, afficher: afficherBouton };
})();
