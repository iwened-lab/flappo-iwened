/* Succès : des petits défis à réussir (50 Flappos, 10 objets, 7 jours de suite, un secret de la calculatrice…).
 * Chaque succès gagné rapporte quelques Flappo Money. On peut en épingler 3 : ils s'affichent sur ton profil
 * (écran Compte) et dans la liste des Joueurs. Tout est gardé dans flappo.succes / flappo.badges / flappo.cpt,
 * donc la sauvegarde en ligne les suit. Ce ne sont pas les trophées (les quêtes du jour et de la semaine).
 */
(function () {
  'use strict';

  const A = window.ARCADE;
  const RANGS = ['commun', 'rare', 'epique', 'atypique', 'superrare', 'ultra', 'intergalactique', 'impossible', 'ultramega'];

  const lire = (cle, defaut) => {
    try {
      const v = localStorage.getItem(cle);
      return v === null ? defaut : JSON.parse(v);
    } catch (e) { return defaut; }
  };
  const ecrire = (cle, valeur) => {
    try { localStorage.setItem(cle, JSON.stringify(valeur)); } catch (e) { /* stockage bloqué */ }
  };
  const fmt = (n) => Math.floor(n).toLocaleString('fr-FR');

  // ---------- Les compteurs (parties, roue, boîtes, achats…) ----------
  const cpt = () => {
    const c = lire('flappo.cpt', {});
    return c && typeof c === 'object' && !Array.isArray(c) ? c : {};
  };
  const valeur = (nom) => Math.max(0, Number(cpt()[nom]) || 0);
  function ajouter(nom, n) {
    const c = cpt();
    c[nom] = Math.min(1e9, (Number(c[nom]) || 0) + (n === undefined ? 1 : n));
    ecrire('flappo.cpt', c);
  }
  const record = () => Math.max(0, Number(lire('best.flappo', 0)) || 0);
  const argent = () => Math.max(0, Number(lire('flappo.money', 0)) || 0);
  const jeuxEssayes = () => (lire('flappo.vus', []) || []).filter((j) => j !== 'defi').length;
  const nbJeux = () => A.games.filter((g) => g.id !== 'defi').length;
  const serieMax = () => {
    const s = lire('flappo.serie', {});
    return Math.max(0, Number(s && s.max) || 0);
  };
  const oeufs = () => [].concat(lire('flappo.oeufs', []));
  const NB_OEUFS = 9;                       // les secrets de la calculatrice (voir calculator.js)
  const possedes = () => (window.Shop && window.Shop.possedes ? window.Shop.possedes() : []);
  const rangMax = () => possedes().reduce((m, x) => Math.max(m, RANGS.indexOf(x.item.r)), -1);
  const enCompte = () => !!(window.FlappoCompte && window.FlappoCompte.connecte());

  // ---------- Les succès ----------
  // seuil : un score à Flappo atteint pendant la partie. cache : le nom reste secret avant de l'avoir gagné.
  const CATS = [
    ['flappo', 'Flappo'], ['parties', 'Parties'], ['collection', 'Collection'], ['argent', 'Argent'],
    ['fidele', 'Fidélité'], ['defi', 'Défi du jour'], ['calc', 'Calculatrice'], ['autres', 'Autres']
  ];
  const nb = (nom, cible) => ({ test: () => valeur(nom) >= cible, prog: () => [valeur(nom), cible] });
  const DEFS = [
    { id: 'f10', cat: 'flappo', ico: '🐣', nom: 'Décollage', desc: 'Passe 10 tuyaux dans une partie de Flappo', fm: 30, seuil: 10, test: () => record() >= 10, prog: () => [record(), 10] },
    { id: 'f25', cat: 'flappo', ico: '🕊️', nom: 'Ça vole !', desc: 'Passe 25 tuyaux dans une partie', fm: 50, seuil: 25, test: () => record() >= 25, prog: () => [record(), 25] },
    { id: 'f50', cat: 'flappo', ico: '🏆', nom: '50 Flappos', desc: 'Passe 50 tuyaux dans une partie', fm: 120, seuil: 50, test: () => record() >= 50, prog: () => [record(), 50] },
    { id: 'f100', cat: 'flappo', ico: '💯', nom: 'Centenaire', desc: 'Passe 100 tuyaux dans une partie', fm: 300, seuil: 100, test: () => record() >= 100, prog: () => [record(), 100] },
    { id: 'f200', cat: 'flappo', ico: '👑', nom: 'Légende', desc: 'Passe 200 tuyaux dans une partie', fm: 600, seuil: 200, test: () => record() >= 200, prog: () => [record(), 200] },
    { id: 'f1000', cat: 'flappo', ico: '🐉', nom: 'Roi du Flappo', desc: 'Passe 1 000 tuyaux dans une partie (presque impossible !)', fm: 5000, seuil: 1000, test: () => record() >= 1000, prog: () => [record(), 1000] },

    Object.assign({ id: 'p1', cat: 'parties', ico: '🎮', nom: 'Premier vol', desc: 'Termine ta première partie', fm: 50 }, nb('parties', 1)),
    Object.assign({ id: 'p10', cat: 'parties', ico: '🔁', nom: 'Habitué', desc: 'Joue 10 parties', fm: 40 }, nb('parties', 10)),
    Object.assign({ id: 'p50', cat: 'parties', ico: '🔥', nom: 'Accro', desc: 'Joue 50 parties', fm: 100 }, nb('parties', 50)),
    Object.assign({ id: 'p200', cat: 'parties', ico: '🏛️', nom: 'Pilier', desc: 'Joue 200 parties', fm: 250 }, nb('parties', 200)),
    Object.assign({ id: 'p1000', cat: 'parties', ico: '🚀', nom: 'Increvable', desc: 'Joue 1 000 parties', fm: 600 }, nb('parties', 1000)),
    { id: 'j3', cat: 'parties', ico: '🧭', nom: 'Curieux', desc: 'Essaie 3 jeux différents', fm: 40, test: () => jeuxEssayes() >= 3, prog: () => [jeuxEssayes(), 3] },
    { id: 'j8', cat: 'parties', ico: '🎲', nom: 'Touche-à-tout', desc: 'Essaie 8 jeux différents', fm: 120, test: () => jeuxEssayes() >= 8, prog: () => [jeuxEssayes(), 8] },
    { id: 'jall', cat: 'parties', ico: '🌟', nom: 'Tout essayé', desc: 'Essaie tous les jeux', fm: 300, test: () => jeuxEssayes() >= nbJeux(), prog: () => [jeuxEssayes(), nbJeux()] },

    { id: 'c10', cat: 'collection', ico: '🎒', nom: 'Petite collection', desc: 'Aie 10 objets dans ta collection', fm: 40, test: () => possedes().length >= 10, prog: () => [possedes().length, 10] },
    { id: 'c25', cat: 'collection', ico: '🗃️', nom: 'Collectionneur', desc: 'Aie 25 objets', fm: 100, test: () => possedes().length >= 25, prog: () => [possedes().length, 25] },
    { id: 'c50', cat: 'collection', ico: '🏺', nom: 'Grand collectionneur', desc: 'Aie 50 objets', fm: 250, test: () => possedes().length >= 50, prog: () => [possedes().length, 50] },
    { id: 'c100', cat: 'collection', ico: '🏰', nom: 'Musée vivant', desc: 'Aie 100 objets', fm: 600, test: () => possedes().length >= 100, prog: () => [possedes().length, 100] },
    { id: 'r_sup', cat: 'collection', ico: '💎', nom: 'Chanceux', desc: 'Possède un objet super rare', fm: 150, test: () => rangMax() >= RANGS.indexOf('superrare') },
    { id: 'r_ultra', cat: 'collection', ico: '✨', nom: 'Doré', desc: 'Possède un objet ultra', fm: 300, test: () => rangMax() >= RANGS.indexOf('ultra') },
    { id: 'r_inter', cat: 'collection', ico: '🌌', nom: 'Cosmique', desc: 'Possède un objet intergalactique', fm: 600, test: () => rangMax() >= RANGS.indexOf('intergalactique') },
    Object.assign({ id: 'achat1', cat: 'collection', ico: '🛍️', nom: 'Premier achat', desc: 'Achète un objet dans la Collection', fm: 30 }, nb('achat', 1)),
    Object.assign({ id: 'fusion1', cat: 'collection', ico: '🧬', nom: 'Savant fou', desc: 'Fusionne deux oiseaux', fm: 150 }, nb('fusion', 1)),
    Object.assign({ id: 'roue1', cat: 'collection', ico: '🎡', nom: 'Tour de roue', desc: 'Tourne la roue une fois', fm: 30 }, nb('roue', 1)),
    Object.assign({ id: 'roue10', cat: 'collection', ico: '🎰', nom: 'Roulette', desc: 'Tourne la roue 10 fois', fm: 100 }, nb('roue', 10)),
    Object.assign({ id: 'boite1', cat: 'collection', ico: '📦', nom: 'Première boîte', desc: 'Ouvre une boîte', fm: 30 }, nb('boite', 1)),
    Object.assign({ id: 'boite10', cat: 'collection', ico: '🎁', nom: 'Ouvre-boîtes', desc: 'Ouvre 10 boîtes', fm: 100 }, nb('boite', 10)),

    { id: 'm1k', cat: 'argent', ico: '🐷', nom: 'Tirelire', desc: 'Aie 1 000 Flappo Money', fm: 30, test: () => argent() >= 1000, prog: () => [argent(), 1000] },
    { id: 'm10k', cat: 'argent', ico: '💰', nom: 'Coffre-fort', desc: 'Aie 10 000 Flappo Money', fm: 100, test: () => argent() >= 10000, prog: () => [argent(), 10000] },
    { id: 'm100k', cat: 'argent', ico: '🏦', nom: 'Banquier', desc: 'Aie 100 000 Flappo Money', fm: 300, test: () => argent() >= 100000, prog: () => [argent(), 100000] },
    { id: 'm1m', cat: 'argent', ico: '🤑', nom: 'Millionnaire', desc: 'Aie 1 000 000 Flappo Money', fm: 1000, test: () => argent() >= 1000000, prog: () => [argent(), 1000000] },

    { id: 's3', cat: 'fidele', ico: '📅', nom: 'Fidèle', desc: 'Prends ton cadeau 3 jours de suite', fm: 60, test: () => serieMax() >= 3, prog: () => [serieMax(), 3] },
    { id: 's7', cat: 'fidele', ico: '🗓️', nom: 'Semaine parfaite', desc: '7 jours de suite', fm: 200, test: () => serieMax() >= 7, prog: () => [serieMax(), 7] },
    { id: 's14', cat: 'fidele', ico: '🔥', nom: 'Deux semaines', desc: '14 jours de suite', fm: 400, test: () => serieMax() >= 14, prog: () => [serieMax(), 14] },
    { id: 's30', cat: 'fidele', ico: '💞', nom: 'Inséparable', desc: '30 jours de suite', fm: 1000, test: () => serieMax() >= 30, prog: () => [serieMax(), 30] },
    Object.assign({ id: 'cadeau1', cat: 'fidele', ico: '🎀', nom: 'Cadeau du jour', desc: 'Prends ton premier cadeau du jour', fm: 20 }, nb('cadeau', 1)),

    Object.assign({ id: 'd1', cat: 'defi', ico: '⚡', nom: 'Défi relevé', desc: 'Fais le défi du jour une fois', fm: 60 }, nb('defi', 1)),
    Object.assign({ id: 'd7', cat: 'defi', ico: '🎯', nom: 'Défi : 7 jours', desc: 'Fais le défi du jour pendant 7 jours', fm: 300 }, nb('defi', 7)),
    Object.assign({ id: 'podium', cat: 'defi', ico: '🥇', nom: 'Sur le podium', desc: 'Termine dans les 3 premiers du défi du jour', fm: 500 }, nb('podium', 1)),

    { id: 'k1', cat: 'calc', ico: '🧮', nom: 'Calculateur', desc: 'Trouve un secret de la calculatrice', fm: 30, test: () => oeufs().length >= 1 },
    { id: 'k5', cat: 'calc', ico: '📐', nom: 'Mathématicien', desc: 'Trouve 5 secrets de la calculatrice', fm: 100, test: () => oeufs().length >= 5, prog: () => [Math.min(oeufs().length, 5), 5] },
    { id: 'kall', cat: 'calc', ico: '🧠', nom: 'Maître des chiffres', desc: 'Trouve tous les secrets de la calculatrice', fm: 300, test: () => oeufs().length >= NB_OEUFS, prog: () => [Math.min(oeufs().length, NB_OEUFS), NB_OEUFS] },
    { id: 'code1', cat: 'calc', ico: '🗝️', nom: 'Code secret', desc: 'Trouve le premier vrai code', fm: 150, cache: true, test: () => !!lire('flappo.secret', false) },
    { id: 'code2', cat: 'calc', ico: '🕵️', nom: 'Agent secret', desc: 'Trouve le second vrai code', fm: 250, cache: true, test: () => !!lire('flappo.secret2', false) },

    { id: 'acc1', cat: 'autres', ico: '🪪', nom: 'Membre', desc: 'Connecte-toi à un compte', fm: 100, test: enCompte },
    Object.assign({ id: 'cdk1', cat: 'autres', ico: '🎟️', nom: 'Code cadeau', desc: 'Utilise un code cadeau', fm: 50 }, nb('code', 1)),
    Object.assign({ id: 'dash50', cat: 'parties', ico: '🔷', nom: 'Mi-parcours', desc: 'Atteins la moitié du niveau de Bird Dash', fm: 80 }, nb('dash50', 1)),
    Object.assign({ id: 'dashwin', cat: 'parties', ico: '🏁', nom: 'Dasher', desc: 'Termine le niveau de Bird Dash', fm: 400 }, nb('dashwin', 1)),
    Object.assign({ id: 'garage1', cat: 'autres', ico: '🔧', nom: 'Mécano', desc: 'Améliore ton véhicule au garage', fm: 50 }, nb('garage', 1)),
    Object.assign({ id: 'garage10', cat: 'autres', ico: '🏎️', nom: 'Garage de pro', desc: 'Achète 10 améliorations au garage', fm: 200 }, nb('garage', 10)),
    { id: 'abuse', cat: 'autres', ico: '⚡', nom: 'Abuseur', desc: 'Joue pendant un Admin Abuse', fm: 80, cache: true, test: () => false },
    { id: 'nuit', cat: 'autres', ico: '🌙', nom: 'Oiseau de nuit', desc: 'Joue une partie entre 1 h et 5 h du matin', fm: 60, cache: true, test: () => false },
    { id: 'noel', cat: 'autres', ico: '🎄', nom: 'Joyeux Noël', desc: 'Joue un 24, 25 ou 26 décembre', fm: 100, cache: true, test: () => false },
    { id: 'ecran', cat: 'autres', ico: '📲', nom: 'Sur l’écran d’accueil', desc: 'Ouvre le jeu depuis l’écran d’accueil de ton téléphone', fm: 80, cache: true, test: () => !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true }
  ];
  const PAR_ID = {};
  DEFS.forEach((d) => { PAR_ID[d.id] = d; });

  // ---------- Ce qui est gagné, ce qui est épinglé ----------
  const gagnes = () => {
    const s = lire('flappo.succes', {});
    return s && typeof s === 'object' && !Array.isArray(s) ? s : {};
  };
  const a = (id) => !!gagnes()[id];
  const epingles = () => [].concat(lire('flappo.badges', [])).filter((id) => PAR_ID[id] && a(id)).slice(0, 3);

  // ---------- L'annonce d'un succès (en haut de l'écran, même pendant une partie) ----------
  let bandeau = null, file = [], enCours = false;
  function afficher() {
    if (enCours || !file.length) return;
    enCours = true;
    const x = file.shift();
    if (!bandeau) {
      bandeau = document.createElement('div');
      bandeau.className = 'succes-bandeau hidden';
      bandeau.setAttribute('role', 'status');
      document.body.appendChild(bandeau);
    }
    bandeau.textContent = '';
    const ico = document.createElement('span');
    ico.className = 'sb-ico';
    ico.textContent = x.ico;
    const txt = document.createElement('div');
    txt.className = 'sb-txt';
    const t1 = document.createElement('small');
    t1.textContent = x.titre;
    const t2 = document.createElement('b');
    t2.textContent = x.nom;
    txt.append(t1, t2);
    bandeau.append(ico, txt);
    if (x.fm) {
      const g = document.createElement('span');
      g.className = 'sb-fm';
      g.textContent = '+' + fmt(x.fm);
      bandeau.appendChild(g);
    }
    bandeau.classList.remove('hidden', 'sort');
    void bandeau.offsetWidth;
    bandeau.classList.add('entre');
    if (window.Sound && window.Sound.coin) { try { window.Sound.coin(2); } catch (e) { /* son indisponible */ } }
    setTimeout(() => {
      bandeau.classList.remove('entre');
      bandeau.classList.add('sort');
      setTimeout(() => { bandeau.classList.add('hidden'); enCours = false; afficher(); }, 380);
    }, 3300);
  }

  function crediter(n) {
    if (n > 0 && window.FlappoJeu && window.FlappoJeu.crediter) window.FlappoJeu.crediter(n);
  }

  // Débloque une liste de succès : l'argent, l'annonce, l'épinglage automatique tant qu'il reste de la place
  function gagner(liste) {
    if (!liste.length) return;
    const g = gagnes();
    const now = Date.now();
    let total = 0;
    liste.forEach((d) => { g[d.id] = now; total += d.fm || 0; });
    ecrire('flappo.succes', g);
    crediter(total);
    // les plus beaux d'abord pour remplir les 3 places du profil
    let badges = [].concat(lire('flappo.badges', [])).filter((id) => PAR_ID[id]);
    const classes = liste.slice().sort((x, y) => (y.fm || 0) - (x.fm || 0));
    for (const d of classes) if (badges.length < 3 && !badges.includes(d.id)) badges.push(d.id);
    ecrire('flappo.badges', badges);
    if (liste.length > 3) {
      file.push({ ico: '🏅', titre: liste.length + ' badges débloqués !', nom: classes.slice(0, 3).map((d) => d.nom).join(', '), fm: total });
    } else {
      for (const d of classes.slice().reverse()) file.push({ ico: d.ico, titre: 'Badge débloqué', nom: d.nom, fm: d.fm });
    }
    afficher();
    document.dispatchEvent(new CustomEvent('flappo-succes'));
  }

  // Passe tout en revue : chaque succès pas encore gagné dont la condition est remplie
  function verifier() {
    const g = gagnes();
    const nouveaux = DEFS.filter((d) => !g[d.id] && d.test && d.test());
    gagner(nouveaux);
  }
  // Débloque directement un succès (dont la condition est un moment précis)
  function debloquer(id) {
    const d = PAR_ID[id];
    if (d && !a(id)) gagner([d]);
  }

  // ---------- Ce que le jeu signale ----------
  function partie(jeu) {
    ajouter('parties', 1);
    const h = new Date();
    if (h.getHours() >= 1 && h.getHours() < 5) debloquer('nuit');
    const j = h.getMonth() === 11 ? h.getDate() : 0;
    if (j >= 24 && j <= 26) debloquer('noel');
    if (window.Evenement && window.Evenement.argent && window.Evenement.argent() > 1) debloquer('abuse');
    verifier();
  }
  // Un score atteint en pleine partie de Flappo (pas besoin d'attendre la fin)
  const SEUILS = DEFS.filter((d) => d.seuil);
  function score(n) {
    for (const d of SEUILS) if (n >= d.seuil && !a(d.id)) gagner([d]);
  }
  function compteur(nom, n) {
    ajouter(nom, n);
    verifier();
  }
  // Un secret de la calculatrice trouvé : renvoie vrai si c'est la première fois
  function oeuf(id) {
    const l = oeufs();
    if (l.includes(id)) return false;
    l.push(id);
    ecrire('flappo.oeufs', l);
    verifier();
    return true;
  }

  // ---------- Les pastilles (profil, liste des joueurs) ----------
  // ids : les identifiants épinglés (3 au plus) ; renvoie un élément à poser dans la page
  function pastilles(ids, petit) {
    const z = document.createElement('span');
    z.className = 'badges' + (petit ? ' petit' : '');
    for (const id of (ids || []).slice(0, 3)) {
      const d = PAR_ID[id];
      if (!d) continue;
      const b = document.createElement('span');
      b.className = 'badge';
      b.title = d.nom;
      b.setAttribute('aria-label', 'Badge : ' + d.nom);
      b.textContent = d.ico;
      z.appendChild(b);
    }
    return z;
  }
  const infos = (id) => (PAR_ID[id] ? { ico: PAR_ID[id].ico, nom: PAR_ID[id].nom, desc: PAR_ID[id].desc } : null);

  // ---------- L'écran Succès ----------
  function ouvrir() {
    const corps = document.getElementById('succesBody');
    if (!corps) return;
    verifier();
    dessiner(corps);
  }
  function dessiner(corps) {
    corps.textContent = '';
    const g = gagnes();
    const pris = DEFS.filter((d) => g[d.id]).length;
    const badges = epingles();

    const tete = document.createElement('div');
    tete.className = 'succes-tete';
    const gros = document.createElement('b');
    gros.textContent = pris + ' / ' + DEFS.length;
    const sous = document.createElement('span');
    sous.textContent = 'badges gagnés';
    const barre = document.createElement('div');
    barre.className = 'coll-barre';
    const plein = document.createElement('i');
    plein.style.width = Math.max(2, Math.round((100 * pris) / DEFS.length)) + '%';
    barre.appendChild(plein);
    tete.append(gros, sous, barre);
    corps.appendChild(tete);

    const aide = document.createElement('p');
    aide.className = 'succes-aide';
    aide.append('Sur ton profil : ');
    aide.appendChild(badges.length ? pastilles(badges) : document.createTextNode('rien pour l’instant'));
    aide.append(' · touche un badge gagné pour l’afficher ou le retirer (3 au maximum).');
    corps.appendChild(aide);

    for (const [cat, titre] of CATS) {
      const liste = DEFS.filter((d) => d.cat === cat);
      if (!liste.length) continue;
      const h = document.createElement('h3');
      h.className = 'succes-cat';
      const n = liste.filter((d) => g[d.id]).length;
      h.textContent = titre + ' · ' + n + '/' + liste.length;
      corps.appendChild(h);
      const grille = document.createElement('div');
      grille.className = 'succes-grille';
      for (const d of liste) grille.appendChild(carte(d, g, badges, corps));
      corps.appendChild(grille);
    }
  }
  function carte(d, g, badges, corps) {
    const fait = !!g[d.id];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'succes' + (fait ? ' fait' : '') + (badges.includes(d.id) ? ' epingle' : '');
    const ico = document.createElement('span');
    ico.className = 'succes-ico';
    ico.textContent = fait || !d.cache ? d.ico : '❔';
    const txt = document.createElement('div');
    txt.className = 'succes-txt';
    const nom = document.createElement('b');
    nom.textContent = fait || !d.cache ? d.nom : 'Badge secret';
    const desc = document.createElement('small');
    desc.textContent = fait || !d.cache ? d.desc : 'À toi de le trouver…';
    txt.append(nom, desc);
    if (!fait && d.prog) {
      const p = d.prog();
      const barre = document.createElement('div');
      barre.className = 'coll-barre fin';
      const plein = document.createElement('i');
      plein.style.width = Math.max(2, Math.min(100, Math.round((100 * p[0]) / p[1]))) + '%';
      barre.appendChild(plein);
      const n = document.createElement('small');
      n.className = 'succes-prog';
      n.textContent = fmt(Math.min(p[0], p[1])) + ' / ' + fmt(p[1]);
      txt.append(barre, n);
    }
    const fin = document.createElement('span');
    fin.className = 'succes-fin';
    fin.textContent = fait ? (badges.includes(d.id) ? '📌' : '✓') : '+' + fmt(d.fm);
    b.append(ico, txt, fin);
    b.addEventListener('click', () => {
      if (!fait) {
        if (window.FlappoJeu && window.FlappoJeu.toast) window.FlappoJeu.toast(d.cache ? 'Badge secret : cherche bien !' : d.desc);
        return;
      }
      let l = [].concat(lire('flappo.badges', [])).filter((id) => PAR_ID[id] && gagnes()[id]);
      if (l.includes(d.id)) l = l.filter((id) => id !== d.id);
      else if (l.length >= 3) { if (window.FlappoJeu && window.FlappoJeu.toast) window.FlappoJeu.toast('3 badges au maximum : retire-en un d’abord'); return; }
      else l.push(d.id);
      ecrire('flappo.badges', l);
      dessiner(corps);
    });
    return b;
  }

  // Un badge donné par l'admin : gagné sans argent, et épinglé sur le profil s'il reste une place
  function donner(id) {
    if (!PAR_ID[id]) return;
    const g = gagnes();
    if (!g[id]) { g[id] = Date.now(); ecrire('flappo.succes', g); }
    const badges = [].concat(lire('flappo.badges', [])).filter((x) => PAR_ID[x]);
    if (badges.length < 3 && !badges.includes(id)) { badges.push(id); ecrire('flappo.badges', badges); }
    document.dispatchEvent(new CustomEvent('flappo-succes'));
  }
  function retirer(id) {
    const g = gagnes();
    if (g[id]) { delete g[id]; ecrire('flappo.succes', g); }
    ecrire('flappo.badges', [].concat(lire('flappo.badges', [])).filter((x) => x !== id));
    document.dispatchEvent(new CustomEvent('flappo-succes'));
  }

  // Connexion à un compte, retour sur le jeu : on repasse tout en revue
  window.addEventListener('flappo-session', () => setTimeout(verifier, 600));
  setTimeout(verifier, 2500);

  window.Succes = {
    verifier: verifier,
    debloquer: debloquer,
    partie: partie,
    score: score,
    compteur: compteur,
    oeuf: oeuf,
    pastilles: pastilles,
    infos: infos,
    ouvrir: ouvrir,
    dessiner: (corps) => { verifier(); dessiner(corps); },
    donner: donner,
    retirer: retirer,
    liste: () => DEFS.map((d) => ({ id: d.id, ico: d.ico, nom: d.nom, desc: d.desc })),
    // pour le profil envoyé au serveur et la pastille de l'accueil
    nombre: () => DEFS.filter((d) => gagnes()[d.id]).length,
    total: DEFS.length,
    ids: () => DEFS.filter((d) => gagnes()[d.id]).map((d) => d.id),
    badges: epingles,
    nbOeufs: NB_OEUFS
  };
})();
