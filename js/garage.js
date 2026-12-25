/* Garage : les pièces ramassées dans Bird Climb et Bird Boat sont gardées, et servent à améliorer son véhicule.
 * Cinq améliorations par jeu, cinq niveaux chacune : Moteur, Réservoir, Aimant, Tirelire, Casque.
 * Tout est dans la clé flappo.garage ({p: pièces, n: {grimpe: {moteur: 2, …}, bateau: {…}}}) :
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

  let hote = { jouer: null, toast: null };
  let onglet = 'grimpe';

  // ---------- Les données ----------
  function lire() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(CLE)); } catch (e) { d = null; }
    if (!d || typeof d !== 'object' || Array.isArray(d)) d = {};
    const n = d.n && typeof d.n === 'object' && !Array.isArray(d.n) ? d.n : {};
    return { p: Math.max(0, Math.min(1e8, Math.floor(Number(d.p) || 0))), n: n };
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

    const jouer = el('button', 'btn gar-jouer', 'JOUER À ' + jeu.nom.toUpperCase());
    jouer.type = 'button';
    jouer.addEventListener('click', () => { if (hote.jouer) hote.jouer(jeu.id); });
    corps.appendChild(jouer);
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
    init: init, ouvrir: ouvrir, bonus: bonus, ajouter: ajouter, pieces: pieces, nbAchats: nbAchats,
    finDePartie: finDePartie, toucheBouton: toucheBouton, niveaux: niveaux
  };
})();
