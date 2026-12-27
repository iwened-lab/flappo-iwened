/* Garage : les pièces ramassées dans Bird Climb et Bird Boat sont gardées, et servent à améliorer son véhicule.
 * Cinq améliorations par jeu, cinq niveaux chacune : Moteur, Réservoir, Aimant, Tirelire, Casque.
 * On peut aussi changer l'allure du véhicule (couleur, bande, châssis, aileron, jantes) : c'est gratuit et ça ne change rien au jeu.
 * Tout est dans la clé flappo.garage ({p: pièces, n: {grimpe: {moteur: 2, …}, bateau: {…}}, s: {grimpe: {couleur, …}, bateau: {…}}}) :
 * la sauvegarde en ligne la suit comme le reste. Ce ne sont PAS des Flappo Money.
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util;
  const CLE = 'flappo.garage';
  const NIV_MAX = 5;
  const PRIX = [25, 60, 110, 180, 280];                 // prix du niveau 1, 2, 3, 4, 5 (en pièces)
  const JEUX = [
    { id: 'grimpe', nom: 'Bird Climb', ico: '🚗', veh: 'ta voiture' },
    { id: 'bateau', nom: 'Bird Boat', ico: '⛵', veh: 'ton bateau' }
  ];
  const CASQUES = [0, 1, 2, 3, 4, 5];                   // secondes chances par partie, selon le niveau
  const AMELIORATIONS = [
    { id: 'moteur', ico: '🔧', nom: 'Moteur', effet: (n) => (n ? '+' + 7 * n + ' % de puissance' : 'puissance normale') },
    { id: 'reservoir', ico: '⛽', nom: 'Réservoir', effet: (n) => (n ? '−' + 9 * n + ' % d’essence utilisée · bidons +' + 4 * n + ' %' : 'essence normale') },
    { id: 'aimant', ico: '🧲', nom: 'Aimant', effet: (n) => (n ? 'ramasse les pièces de plus loin (+' + 14 * n + ')' : 'portée normale') },
    { id: 'tirelire', ico: '🐷', nom: 'Tirelire', effet: (n) => (n ? '+' + 12 * n + ' % de pièces en bonus' : 'pas de bonus') },
    { id: 'casque', ico: '⛑️', nom: 'Casque', effet: (n) => (n ? CASQUES[n] + ' seconde' + (CASQUES[n] > 1 ? 's' : '') + ' chance' + (CASQUES[n] > 1 ? 's' : '') + ' par partie' : 'aucune seconde chance') }
  ];

  // ---------- L'allure du véhicule (gratuit) ----------
  const PALETTE = [
    ['#ef4444', 'rouge'], ['#fb923c', 'orange'], ['#facc15', 'jaune'], ['#4ade80', 'vert'], ['#2dd4bf', 'turquoise'],
    ['#3b82f6', 'bleu'], ['#a855f7', 'violet'], ['#f472b6', 'rose'], ['#334155', 'noir'], ['#f8fafc', 'blanc']
  ];
  const COULEURS = PALETTE.map((c) => c[0]);
  const CHASSIS = {
    classique: { nom: 'Classique', corps: [-58, -12, 116, 30, 9], vitre: [[14, -12], [26, -30], [32, -30], [28, -12]], phare: [54, -2], dy: 0 },
    sport: { nom: 'Sport', corps: [-64, -5, 128, 23, 11], vitre: [[8, -5], [26, -19], [34, -19], [34, -5]], phare: [58, 3], dy: 7 },
    pickup: { nom: 'Pick-up', corps: [-58, -14, 116, 32, 6], vitre: [[6, -14], [14, -34], [36, -34], [38, -14]], phare: [54, -3], dy: 0, benne: true }
  };
  const AILERONS = { aucun: 'Aucun', petit: 'Petit', grand: 'Grand', double: 'Double' };
  const DEFAUT_STYLE = { couleur: null, bande: null, chassis: 'classique', aileron: 'aucun', jantes: null };
  const bonneCouleur = (c) => (COULEURS.indexOf(c) >= 0 ? c : null);

  let hote = { jouer: null, toast: null, choix: null };
  let onglet = 'grimpe';

  // ---------- Les données ----------
  function lire() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(CLE)); } catch (e) { d = null; }
    if (!d || typeof d !== 'object' || Array.isArray(d)) d = {};
    const n = d.n && typeof d.n === 'object' && !Array.isArray(d.n) ? d.n : {};
    const s = d.s && typeof d.s === 'object' && !Array.isArray(d.s) ? d.s : {};
    return { p: Math.max(0, Math.min(1e8, Math.floor(Number(d.p) || 0))), n: n, s: s };
  }
  // Le style d'un véhicule, toujours valide (une valeur inconnue redevient la valeur d'origine)
  function style(jeu) {
    const t = lire().s[jeu] || {};
    return {
      couleur: bonneCouleur(t.couleur),
      bande: bonneCouleur(t.bande),
      chassis: CHASSIS[t.chassis] ? t.chassis : DEFAUT_STYLE.chassis,
      aileron: AILERONS[t.aileron] ? t.aileron : DEFAUT_STYLE.aileron,
      jantes: bonneCouleur(t.jantes)
    };
  }
  function choisir(jeu, cle, valeur) {
    if (!(cle in DEFAUT_STYLE)) return;
    if ((cle === 'couleur' || cle === 'bande' || cle === 'jantes') && valeur !== null && COULEURS.indexOf(valeur) < 0) return;
    if (cle === 'chassis' && !CHASSIS[valeur]) return;
    if (cle === 'aileron' && !AILERONS[valeur]) return;
    const d = lire();
    d.s[jeu] = Object.assign({}, d.s[jeu] || {});
    d.s[jeu][cle] = valeur;
    ecrire(d);
  }

  // ---------- Le dessin de la voiture (partagé par Bird Climb et l'aperçu du garage) ----------
  // Tout se dessine autour du centre de la voiture ; l'oiseau est posé par le jeu, juste avant (sa hauteur : CHASSIS[...].dy)
  function dessinerCaisse(g, st, couleurDefaut) {
    const ch = CHASSIS[st.chassis] || CHASSIS.classique;
    const [bx, by, bw, bh, br] = ch.corps;
    g.lineWidth = A.LW;
    g.strokeStyle = A.INK;
    g.lineJoin = 'round';
    // l'aileron, derrière la caisse
    const plaque = st.bande || '#334155';
    const aile = (y, larg) => {
      U.rr(g, -58 - larg / 2 - 4, y, larg, 6, 2);
      g.fillStyle = plaque;
      g.fill();
      g.stroke();
    };
    const pied = (x, y1, y2) => { g.beginPath(); g.moveTo(x, y1); g.lineTo(x, y2); g.lineWidth = A.LW * 1.2; g.stroke(); g.lineWidth = A.LW; };
    if (st.aileron === 'petit') { pied(-58, by - 6, by + 4); aile(by - 12, 22); }
    if (st.aileron === 'grand') { pied(-66, by - 18, by + 4); pied(-50, by - 18, by + 4); aile(by - 24, 34); }
    if (st.aileron === 'double') { pied(-66, by - 22, by + 4); pied(-50, by - 22, by + 4); aile(by - 28, 34); aile(by - 17, 34); }
    U.rr(g, bx, by, bw, bh, br);
    g.fillStyle = st.couleur || couleurDefaut;
    g.fill();
    g.stroke();
    if (ch.benne) {                                        // le pick-up : la paroi de la benne, derrière la cabine
      U.rr(g, -58, by - 9, 36, 10, 3);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fill();
      g.stroke();
    }
    g.beginPath();                                         // le pare-brise
    ch.vitre.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
    g.fillStyle = 'rgba(186, 230, 253, 0.75)';
    g.fill();
    g.stroke();
    g.beginPath();                                         // le phare
    g.arc(ch.phare[0], ch.phare[1], 5, 0, Math.PI * 2);
    g.fillStyle = '#fde047';
    g.fill();
    g.stroke();
    const yb = by + bh * 0.55;
    g.beginPath();                                         // la bande de côté
    g.moveTo(bx + 8, yb); g.lineTo(bx + bw - 12, yb);
    g.strokeStyle = st.bande || 'rgba(255,255,255,0.7)';
    g.lineWidth = 4;
    g.stroke();
    g.strokeStyle = A.INK;
    g.lineWidth = A.LW;
  }
  const dyChassis = (st) => (CHASSIS[st && st.chassis] || CHASSIS.classique).dy;

  // L'aperçu du garage : le véhicule, au repos, avec l'oiseau du joueur
  function apercu(cv, jeu) {
    const g = cv.getContext('2d');
    const ch = hote.choix ? hote.choix() : null;
    const st = style(jeu);
    g.clearRect(0, 0, cv.width, cv.height);
    const fond = g.createLinearGradient(0, 0, 0, cv.height);
    fond.addColorStop(0, '#bfe9ff');
    fond.addColorStop(1, '#eaf8ff');
    g.fillStyle = fond;
    g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = jeu === 'bateau' ? '#58b6e8' : '#8fdc67';
    g.fillRect(0, cv.height - 22, cv.width, 22);
    g.save();
    g.translate(cv.width / 2, cv.height - 70);
    g.lineJoin = 'round';
    const bird = ch ? ch.bird : A.BIRDS[0];
    if (jeu === 'bateau') {
      if (ch) U.drawBird(g, { enJeu: true, x: -4, y: -34, r: 20, bird: ch.bird, acc: ch.acc.id, flap: 0.2, t: 0, vy: 0 });
      g.lineWidth = A.LW;
      g.strokeStyle = A.INK;
      g.beginPath();
      g.moveTo(-60, -10); g.lineTo(66, -18); g.quadraticCurveTo(60, 8, 32, 22); g.lineTo(-42, 22); g.quadraticCurveTo(-58, 14, -60, -10);
      g.closePath();
      g.fillStyle = st.couleur || bird.body || '#ff5d5d';
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(-58, -2); g.lineTo(63, -9);
      g.strokeStyle = st.bande || 'rgba(255,255,255,0.85)';
      g.lineWidth = 5;
      g.stroke();
    } else {
      if (ch) U.drawBird(g, { enJeu: true, x: -6, y: -30 + dyChassis(st), r: 20, bird: ch.bird, acc: ch.acc.id, flap: 0.2, t: 0, vy: 0 });
      dessinerCaisse(g, st, bird.body || '#ff9f1c');
      for (const x of [-40, 40]) {
        g.save();
        g.translate(x, 32);
        g.lineWidth = A.LW;
        g.strokeStyle = A.INK;
        g.beginPath(); g.arc(0, 0, 17, 0, Math.PI * 2); g.fillStyle = '#2d2a3e'; g.fill(); g.stroke();
        g.beginPath(); g.arc(0, 0, 8.5, 0, Math.PI * 2); g.fillStyle = st.jantes || '#cbd5e1'; g.fill();
        g.beginPath(); g.moveTo(-8.5, 0); g.lineTo(8.5, 0); g.moveTo(0, -8.5); g.lineTo(0, 8.5); g.lineWidth = 2; g.stroke();
        g.restore();
      }
    }
    g.restore();
  }
  function ecrire(d) {
    try { localStorage.setItem(CLE, JSON.stringify(d)); } catch (e) { /* stockage bloqué */ }
  }
  const niv = (d, jeu, id) => {
    const t = d.n[jeu];
    return Math.max(0, Math.min(NIV_MAX, Math.floor(Number(t && t[id]) || 0)));
  };
  const pieces = () => lire().p;
  const niveaux = (jeu) => { const d = lire(); const o = {}; AMELIORATIONS.forEach((m) => { o[m.id] = niv(d, jeu, m.id); }); return o; };
  const nbAchats = () => { const d = lire(); return JEUX.reduce((s, j) => s + AMELIORATIONS.reduce((x, m) => x + niv(d, j.id, m.id), 0), 0); };

  // Ce que les jeux lisent au début de chaque partie
  function bonus(jeu) {
    const n = niveaux(jeu);
    return {
      moteur: 1 + 0.07 * n.moteur,
      vmax: 1 + 0.04 * n.moteur,
      conso: 1 - 0.09 * n.reservoir,
      bidon: 0.55 + 0.04 * n.reservoir,
      aimant: 14 * n.aimant,
      tirelire: 0.12 * n.tirelire,
      casque: CASQUES[n.casque]
    };
  }
  // Fin de partie : les pièces ramassées vont au garage
  function ajouter(n) {
    n = Math.max(0, Math.floor(Number(n) || 0));
    if (!n) return 0;
    const d = lire();
    d.p = Math.min(1e8, d.p + n);
    ecrire(d);
    document.dispatchEvent(new CustomEvent('flappo-garage'));
    return n;
  }

  // L'admin donne (ou retire) des pièces : le solde reste entre 0 et 100 000 000
  function crediter(n) {
    n = Math.floor(Number(n) || 0);
    if (!n) return;
    const d = lire();
    d.p = Math.max(0, Math.min(1e8, d.p + n));
    ecrire(d);
    document.dispatchEvent(new CustomEvent('flappo-garage'));
  }

  function acheter(jeu, id) {
    const d = lire();
    const n = niv(d, jeu, id);
    if (n >= NIV_MAX) return false;
    const prix = PRIX[n];
    if (d.p < prix) {
      if (hote.toast) hote.toast('Il te manque ' + (prix - d.p) + ' pièce' + (prix - d.p > 1 ? 's' : '') + ' : ramasse-en dans Bird Climb ou Bird Boat !');
      return false;
    }
    d.p -= prix;
    d.n[jeu] = Object.assign({}, d.n[jeu] || {});
    d.n[jeu][id] = n + 1;
    ecrire(d);
    if (window.Succes) window.Succes.compteur('garage', 1);
    if (window.Sound && window.Sound.coin) window.Sound.coin();
    return true;
  }

  // ---------- L'écran ----------
  const $ = (id) => document.getElementById(id);
  function el(tag, classe, texte) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    return e;
  }

  function vue() {
    const corps = $('garageBody');
    if (!corps) return;
    corps.textContent = '';
    const d = lire();
    const jeu = JEUX.find((j) => j.id === onglet) || JEUX[0];

    const tete = el('div', 'gar-tete');
    const bourse = el('div', 'gar-bourse');
    bourse.appendChild(el('span', 'gar-piece', '🪙'));
    bourse.appendChild(el('b', '', String(d.p)));
    bourse.appendChild(el('span', '', d.p > 1 ? 'pièces' : 'pièce'));
    tete.appendChild(bourse);
    tete.appendChild(el('p', 'gar-aide', 'Les pièces que tu ramasses dans Bird Climb et Bird Boat sont gardées ici, même quand tu perds. Ce n’est pas de la Flappo Money.'));
    corps.appendChild(tete);

    const chips = el('div', 'chips');
    JEUX.forEach((j) => {
      const b = el('button', 'chip' + (j.id === jeu.id ? ' on' : ''), j.ico + ' ' + j.nom);
      b.type = 'button';
      b.addEventListener('click', () => { onglet = j.id; vue(); });
      chips.appendChild(b);
    });
    corps.appendChild(chips);

    const liste = el('div', 'gar-liste');
    AMELIORATIONS.forEach((m) => {
      const n = niv(d, jeu.id, m.id);
      const ligne = el('div', 'gar-ligne' + (n >= NIV_MAX ? ' max' : ''));
      ligne.appendChild(el('span', 'gar-ico', m.ico));
      const txt = el('div', 'gar-txt');
      txt.appendChild(el('b', '', m.nom));
      const pas = el('div', 'gar-pas');
      for (let i = 1; i <= NIV_MAX; i++) pas.appendChild(el('i', i <= n ? 'on' : ''));
      txt.appendChild(pas);
      txt.appendChild(el('small', '', 'Maintenant : ' + m.effet(n) + (n < NIV_MAX ? ' → ensuite : ' + m.effet(n + 1) : '')));
      ligne.appendChild(txt);
      let bouton;
      if (n >= NIV_MAX) {
        bouton = el('span', 'gar-max', 'MAX');
      } else {
        const peut = d.p >= PRIX[n];
        bouton = el('button', 'gar-achat' + (peut ? ' pret' : ''), '🪙 ' + PRIX[n]);
        bouton.type = 'button';
        bouton.addEventListener('click', () => { if (acheter(jeu.id, m.id)) vue(); });
      }
      ligne.appendChild(bouton);
      liste.appendChild(ligne);
    });
    corps.appendChild(liste);
    corps.appendChild(vueStyle(jeu));

    const jouer = el('button', 'btn gar-jouer', 'JOUER À ' + jeu.nom.toUpperCase());
    jouer.type = 'button';
    jouer.addEventListener('click', () => { if (hote.jouer) hote.jouer(jeu.id); });
    corps.appendChild(jouer);
  }

  // La partie « Ton style » : un aperçu, des pastilles de couleur et quelques choix de forme
  function vueStyle(jeu) {
    const bloc = el('div', 'gar-style');
    bloc.appendChild(el('h3', 'gar-titre', jeu.id === 'bateau' ? 'Le style de ton bateau' : 'Le style de ta voiture'));
    bloc.appendChild(el('p', 'gar-aide', 'Gratuit, et ça ne change rien au jeu : c’est juste pour te faire plaisir.'));
    const cv = el('canvas', 'gar-apercu');
    cv.width = 280;
    cv.height = 140;
    bloc.appendChild(cv);
    const st = style(jeu.id);
    const redessiner = () => { vue(); };
    const pastilles = (titre, cle, avecDefaut) => {
      const ligne = el('div', 'gar-opt');
      ligne.appendChild(el('b', '', titre));
      const z = el('div', 'gar-pastilles');
      if (avecDefaut) {
        const b = el('button', 'gar-pastille defaut' + (st[cle] === null ? ' on' : ''), 'Origine');
        b.type = 'button';
        b.addEventListener('click', () => { choisir(jeu.id, cle, null); redessiner(); });
        z.appendChild(b);
      }
      PALETTE.forEach(([hex, nom]) => {
        const b = el('button', 'gar-pastille' + (st[cle] === hex ? ' on' : ''));
        b.type = 'button';
        b.style.background = hex;
        b.title = nom;
        b.setAttribute('aria-label', titre + ' : ' + nom);
        b.addEventListener('click', () => { choisir(jeu.id, cle, hex); redessiner(); });
        z.appendChild(b);
      });
      ligne.appendChild(z);
      return ligne;
    };
    const formes = (titre, cle, liste) => {
      const ligne = el('div', 'gar-opt');
      ligne.appendChild(el('b', '', titre));
      const z = el('div', 'chips');
      Object.keys(liste).forEach((id) => {
        const b = el('button', 'chip' + (st[cle] === id ? ' on' : ''), typeof liste[id] === 'string' ? liste[id] : liste[id].nom);
        b.type = 'button';
        b.addEventListener('click', () => { choisir(jeu.id, cle, id); redessiner(); });
        z.appendChild(b);
      });
      ligne.appendChild(z);
      return ligne;
    };
    bloc.appendChild(pastilles(jeu.id === 'bateau' ? 'Couleur de la coque' : 'Couleur de la voiture', 'couleur', true));
    bloc.appendChild(pastilles(jeu.id === 'bateau' ? 'Couleur de la bande' : 'Couleur de la bande et de l’aileron', 'bande', true));
    if (jeu.id === 'grimpe') {
      bloc.appendChild(formes('Châssis', 'chassis', CHASSIS));
      bloc.appendChild(formes('Aileron', 'aileron', AILERONS));
      bloc.appendChild(pastilles('Couleur des jantes', 'jantes', true));
    }
    setTimeout(() => apercu(cv, jeu.id), 0);
    return bloc;
  }

  function ouvrir(jeu) {
    if (jeu && JEUX.some((j) => j.id === jeu)) onglet = jeu;
    vue();
  }

  // ---------- Dans les jeux : la fin de partie ----------
  // Le texte « +N pièces » et le bouton GARAGE, sous la carte de fin (dessinés par Bird Climb et Bird Boat)
  const yBouton = (H) => H * 0.42 + 150 + 92;
  function finDePartie(g, W, H, overT, time, gagnees) {
    if (overT < 0.8) return;
    const y = yBouton(H);
    U.label(g, '+' + gagnees + (gagnees > 1 ? ' pièces' : ' pièce') + ' au garage · total ' + pieces(), W / 2, y - 56, 21, '#ffe066');
    g.save();
    g.translate(W / 2, y);
    const p = 1 + Math.sin(time * 5 + 1) * 0.02;
    g.scale(p, p);
    U.button(g, 0, 0, 190, 46, 'GARAGE');
    g.restore();
  }
  function toucheBouton(x, y, W, H) {
    return Math.abs(x - W / 2) < 105 && Math.abs(y - yBouton(H)) < 30;
  }

  function init(opts) {
    hote = Object.assign(hote, opts || {});
  }

  window.Garage = {
    init: init, ouvrir: ouvrir, bonus: bonus, ajouter: ajouter, crediter: crediter, style: style, dessinerCaisse: dessinerCaisse, dyChassis: dyChassis, pieces: pieces, nbAchats: nbAchats,
    finDePartie: finDePartie, toucheBouton: toucheBouton, niveaux: niveaux
  };
})();
