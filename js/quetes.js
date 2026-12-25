// Trophées : le chemin des récompenses (façon Brawl Stars) et les quêtes du jour et de la semaine.
// Les trophées ne viennent que des quêtes (ou d'un code). Le serveur compte et tranche ; ce fichier affiche
// l'écran et envoie les événements des parties (regroupés quelques secondes avant l'envoi).
(function () {
  'use strict';

  const DELAI_ENVOI = 2000;      // ms : on regroupe les événements de quelques secondes
  const DELAI_REESSAI = 30000;   // ms : nouvel essai si le réseau ou le serveur refuse
  const MAX_FILE = 200;          // événements gardés en attente si le réseau est coupé

  const A = window.ARCADE, U = A.util;

  let etat = null;               // réponse du serveur : { trophees, quetes, paliers, fins, x2Jusqu }
  let file = [];                 // événements pas encore envoyés
  let timer = 0;
  let envoiEnCours = false;
  let message = '';               // petit message affiché sous le titre (erreur, réussite)
  let decalage = 0;              // écart entre l'heure du serveur et celle de cet appareil (ms)
  let onglet = 'chemin';          // 'chemin' ou 'quetes'

  const $ = (id) => document.getElementById(id);
  const connecte = () => !!window.FlappoCompte && window.FlappoCompte.connecte();
  const api = (m, c, corps) => (window.FlappoCompte ? window.FlappoCompte.api(m, c, corps) : Promise.resolve({ status: 0, data: {} }));

  function el(tag, classe, texte) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    return e;
  }
  function bouton(texte, classe, action) {
    const b = el('button', classe, texte);
    b.type = 'button';
    b.addEventListener('click', action);
    return b;
  }
  function duree(ms) {
    const min = Math.max(0, Math.round(ms / 60000));
    const j = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
    if (j > 0) return j + ' j ' + h + ' h';
    if (h > 0) return h + ' h ' + String(m).padStart(2, '0');
    return m + ' min';
  }

  // Le serveur dit les trophées : où on en est entre le palier précédent et le prochain
  function progression() {
    const paliers = etat.paliers.slice().sort((a, b) => a.seuil - b.seuil);
    const i = paliers.findIndex((p) => !p.atteint);
    if (i < 0) return { prochain: null, part: 1 };
    const avant = i === 0 ? 0 : paliers[i - 1].seuil;
    return { prochain: paliers[i], part: Math.max(0, Math.min(1, (etat.trophees - avant) / (paliers[i].seuil - avant))) };
  }
  const aRecuperer = () => (etat ? etat.paliers.filter((p) => p.atteint && p.disponible && !p.recupere).length : 0);

  // Garde la réponse du serveur, et l'heure qu'il indique (les remises à zéro suivent son horloge)
  function recevoir(donnees) {
    etat = donnees;
    if (donnees && typeof donnees.serveur === 'number') decalage = donnees.serveur - Date.now();
    majAccueil();
  }

  // Sur l'accueil : la pastille en haut à gauche et la grande barre des trophées
  function majAccueil() {
    const pastille = $('trophyBtn');
    if (pastille) {
      if (!connecte()) pastille.textContent = '🏆 Connexion';
      else if (!etat) pastille.textContent = '🏆 …';
      else pastille.textContent = '🏆 ' + etat.trophees;
      pastille.title = connecte() ? 'Tes trophées et tes quêtes' : 'Connecte-toi pour gagner des trophées';
    }
    const carte = $('trophyCard');
    if (!carte) return;
    carte.textContent = '';
    const haut = el('span', 'tc-haut');
    const barre = el('span', 'tc-barre');
    const plein = el('i');
    barre.appendChild(plein);
    if (!connecte()) {
      haut.appendChild(el('b', '', '🏆 Chemin des trophées'));
      haut.appendChild(el('span', '', 'Connecte-toi'));
      plein.style.width = '0%';
    } else if (!etat) {
      haut.appendChild(el('b', '', '🏆 Chemin des trophées'));
      haut.appendChild(el('span', '', '…'));
      plein.style.width = '0%';
    } else {
      const p = progression();
      const pret = aRecuperer();
      haut.appendChild(el('b', '', '🏆 ' + etat.trophees + (etat.x2Jusqu > Date.now() ? '  ×2' : '')));
      haut.appendChild(el('span', '', pret ? '🎁 ' + pret + ' à récupérer !' : p.prochain ? p.prochain.nom + ' à ' + p.prochain.seuil : 'Tout est débloqué'));
      plein.style.width = Math.round(p.part * 100) + '%';
      carte.classList.toggle('pret', pret > 0);
    }
    carte.appendChild(haut);
    carte.appendChild(barre);
  }

  // Un événement venant d'un jeu : { t:'partie', jeu } | { t:'victoire', jeu:'morpion' } | { t:'compteur', c, n }
  function evenement(ev) {
    if (!connecte() || !ev) return;
    file.push(ev);
    if (file.length > MAX_FILE) file = file.slice(-MAX_FILE);
    clearTimeout(timer);
    timer = setTimeout(envoyer, DELAI_ENVOI);
  }

  async function envoyer() {
    clearTimeout(timer);
    if (envoiEnCours || !file.length || !connecte()) return;
    envoiEnCours = true;
    const lot = file.slice(0, 40);
    const r = await api('POST', '/api/quetes/progres', { evenements: lot });
    envoiEnCours = false;
    if (r.status === 200) {
      file = file.slice(lot.length);
      recevoir(r.data);
      dessinerSiOuvert();
      if (file.length) timer = setTimeout(envoyer, DELAI_ENVOI);
    } else if (r.status === 401 || r.status === 403) {
      file = [];                 // session finie ou compte banni : on oublie les événements
    } else {
      timer = setTimeout(envoyer, DELAI_REESSAI);
    }
  }

  async function chargerEtat() {
    if (file.length) await envoyer();
    if (!connecte()) return;
    const r = await api('GET', '/api/quetes');
    if (r.status === 200) recevoir(r.data);
  }

  async function ouvrir() {
    message = '';
    dessiner(true);
    await chargerEtat();
    dessiner(true);
  }

  async function reclamer(p, b) {
    b.disabled = true;
    const r = await api('POST', '/api/trophees/reclamer', { palier: p.i });
    if (r.status === 200) {
      recevoir(r.data);
      message = r.data.deja ? 'Tu avais déjà ' + p.nom + ' : +2 000 Flappo Money à la place.' : '🎉 ' + p.nom + ' récupéré !';
      // la récompense est dans la file : on la reçoit tout de suite, sans attendre le prochain chargement
      if (window.FlappoCompte && window.FlappoCompte.recompenses) await window.FlappoCompte.recompenses();
    } else {
      message = r.data.erreur || 'Impossible pour l’instant.';
    }
    dessiner(false);
  }

  function dessinerSiOuvert() {
    const ecran = $('quetes');
    if (ecran && !ecran.classList.contains('hidden')) dessiner(false);
  }

  // L'image d'une récompense : une pièce, ou l'oiseau dessiné
  function image(p) {
    const cv = el('canvas', 'palier-image');
    cv.width = 144;
    cv.height = 128;
    const g = cv.getContext('2d');
    const parts = String(p.valeur || '').split(':');
    const oiseau = p.type === 'cosmetique' && parts[0] === 'bird' ? A.BIRDS.find((b) => b.id === parts[1]) : null;
    if (oiseau) U.drawBird(g, { x: 72, y: 70, r: 32, bird: oiseau, acc: 'aucun', flap: 0.3, t: 0 });
    else {
      const gros = Math.min(3, p.seuil >= 40 ? 3 : p.seuil >= 15 ? 2 : 1);
      if (gros > 1) U.drawCoin(g, 46, 78, 24);
      if (gros > 2) U.drawCoin(g, 98, 80, 24);
      U.drawCoin(g, 72, 60, 32);
    }
    return cv;
  }

  function vueChemin(corps) {
    const liste = el('div', 'chemin');
    let premierAFaire = null;
    etat.paliers.slice().sort((a, b) => a.seuil - b.seuil).forEach((p) => {
      const pret = p.atteint && p.disponible && !p.recupere;
      const ligne = el('div', 'palier' + (p.atteint ? ' atteint' : '') + (p.recupere ? ' fait' : '') + (pret ? ' pret' : ''));
      ligne.appendChild(el('span', 'palier-seuil', p.seuil + ' 🏆'));
      const carte = el('div', 'palier-carte');
      carte.appendChild(image(p));
      const texte = el('div', 'palier-texte');
      texte.appendChild(el('b', '', p.nom));
      if (p.recupere) texte.appendChild(el('span', 'palier-etat', 'Récupéré ✓'));
      else if (pret) texte.appendChild(bouton('RÉCUPÉRER', 'quete-btn', (e) => reclamer(p, e.currentTarget)));
      else texte.appendChild(el('span', 'palier-etat', 'Encore ' + (p.seuil - etat.trophees) + ' 🏆'));
      carte.appendChild(texte);
      ligne.appendChild(carte);
      liste.appendChild(ligne);
      if (!premierAFaire && !p.recupere) premierAFaire = ligne;
    });
    corps.appendChild(liste);
    return premierAFaire;
  }

  function ligneQuete(q) {
    const ligne = el('div', 'quete' + (q.fini ? ' fini' : ''));
    const haut = el('div', 'quete-ligne');
    haut.appendChild(el('span', '', (q.fini ? '✓ ' : '') + q.nom));
    haut.appendChild(el('b', '', '+' + (q.trophees * (etat.x2Jusqu > Date.now() ? 2 : 1)) + ' 🏆 +' + (q.periode === 'semaine' ? 2 : 1) + ' 🎁'));
    ligne.appendChild(haut);
    const barre = el('div', 'quete-barre');
    const plein = el('i');
    plein.style.width = Math.round((q.progres / q.cible) * 100) + '%';
    barre.appendChild(plein);
    ligne.appendChild(barre);
    ligne.appendChild(el('div', 'quete-compte', q.progres + ' / ' + q.cible));
    return ligne;
  }

  function vueQuetes(corps) {
    const maintenantMs = Date.now() + decalage;
    const fois = etat.x2Jusqu > Date.now() ? 2 : 1;
    const reste = (periode) => etat.quetes.filter((q) => q.periode === periode && !q.fini).reduce((s, q) => s + q.trophees * fois, 0);
    corps.appendChild(el('p', 'quetes-msg', 'À gagner : ' + reste('jour') + ' 🏆 aujourd’hui, ' + reste('semaine') + ' 🏆 cette semaine.'));
    corps.appendChild(el('h3', 'quetes-titre', 'Aujourd’hui · encore ' + duree(etat.fins.jour - maintenantMs)));
    etat.quetes.filter((q) => q.periode === 'jour').forEach((q) => corps.appendChild(ligneQuete(q)));
    corps.appendChild(el('h3', 'quetes-titre', 'Cette semaine · encore ' + duree(etat.fins.semaine - maintenantMs)));
    etat.quetes.filter((q) => q.periode === 'semaine').forEach((q) => corps.appendChild(ligneQuete(q)));
  }

  // viser : faire défiler jusqu'au prochain palier (à l'ouverture)
  function dessiner(viser) {
    const corps = $('quetesBody');
    if (!corps) return;
    corps.textContent = '';
    if (!connecte()) {
      const vide = el('div', 'trophees-vide');
      vide.appendChild(el('div', 'trophees-coupe', '🏆'));
      vide.appendChild(el('p', '', 'Connecte-toi à ton compte pour gagner des trophées et débloquer des skins.'));
      vide.appendChild(bouton('ME CONNECTER', 'quete-btn', () => window.FlappoOuvrir && window.FlappoOuvrir('compte')));
      corps.appendChild(vide);
      return;
    }
    if (!etat) {
      corps.appendChild(el('p', 'muted', 'Chargement…'));
      return;
    }

    const p = progression();
    const tete = el('div', 'trophees-tete');
    tete.appendChild(el('div', 'trophees-total', '🏆 ' + etat.trophees));
    const barre = el('div', 'quete-barre grande');
    const plein = el('i');
    plein.style.width = Math.round(p.part * 100) + '%';
    barre.appendChild(plein);
    tete.appendChild(barre);
    tete.appendChild(el('div', 'trophees-sous', p.prochain
      ? 'Encore ' + (p.prochain.seuil - etat.trophees) + ' pour : ' + p.prochain.nom
      : 'Tous les paliers sont atteints, bravo !'));
    if (etat.x2Jusqu > Date.now() + decalage) {
      tete.appendChild(el('div', 'trophees-x2', '⚡ Trophées × 2 encore ' + duree(etat.x2Jusqu - Date.now() - decalage)));
    }
    corps.appendChild(tete);

    const onglets = el('div', 'trophees-onglets');
    const pretes = aRecuperer();
    for (const [id, nom] of [['chemin', 'Chemin' + (pretes ? ' (' + pretes + ')' : '')], ['quetes', 'Quêtes']]) {
      onglets.appendChild(bouton(nom, onglet === id ? 'on' : '', () => { onglet = id; message = ''; dessiner(true); }));
    }
    corps.appendChild(onglets);
    if (message) corps.appendChild(el('p', 'quetes-msg', message));

    if (onglet === 'quetes') { vueQuetes(corps); return; }
    const cible = vueChemin(corps);
    if (viser && cible) requestAnimationFrame(() => cible.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  }

  // Connexion ou déconnexion : on repart de l'état du serveur (ou de rien)
  window.addEventListener('flappo-session', () => {
    if (connecte()) chargerEtat().then(majAccueil);
    else { etat = null; file = []; majAccueil(); }
  });
  majAccueil();
  if (connecte()) chargerEtat().then(majAccueil);

  // La lecture en direct donne le total : s'il a changé (cadeau, autre appareil), on relit tout
  function trophees(total) {
    if (!etat || typeof total !== 'number' || total === etat.trophees) return;
    chargerEtat().then(dessinerSiOuvert);
  }

  window.Quetes = {
    trophees: trophees,
    ouvrir: ouvrir,
    envoyer: envoyer,
    rafraichir: chargerEtat,
    partie: (jeu, plus) => {
      // statistiques anonymes et succès comptent aussi les joueurs sans compte
      if (window.Stats) window.Stats.partie(jeu);
      if (window.Succes) window.Succes.partie(jeu);
      evenement(Object.assign({ t: 'partie', jeu: jeu }, plus || {}));
    },
    victoire: (jeu) => evenement({ t: 'victoire', jeu: jeu }),
    compteur: (c, n) => evenement({ t: 'compteur', c: c, n: n })
  };
})();
