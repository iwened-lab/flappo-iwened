/* Joueurs : la liste des comptes (avec ce que chacun porte) et le casier d'un joueur, comme le tien :
 * oiseaux, accessoires, tuyaux, décors, trié comme tu veux. Connexion requise.
 * Le serveur donne la sauvegarde utile du joueur : son casier est reconstruit avec les mêmes règles que le tien.
 * Les aperçus sont dessinés avec les mêmes fonctions que ton casier (Atelier.preview).
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util;
  const RANKS = ['commun', 'rare', 'epique', 'atypique', 'superrare', 'ultra', 'intergalactique', 'impossible', 'ultramega'];
  const LISTES = { bird: A.BIRDS, acc: A.ACCESSORIES, pipe: A.PIPES, bg: A.BACKGROUNDS };
  const ROLES = { modo: 'Modérateur', admin: 'Admin' };
  const ORIGINE = { score: 'score', code: 'code secret', fusion: 'fusion', 'roue ou boutique': 'roue ou boutique' };

  const ONGLETS = [
    { id: 'bird', label: 'Oiseaux', icon: 'bird' },
    { id: 'acc', label: 'Accessoires', icon: 'hat' },
    { id: 'pipe', label: 'Tuyaux', icon: 'pipe' },
    { id: 'bg', label: 'Décor', icon: 'sunset' },
    { id: 'tout', label: 'Tout', icon: 'drawer' }
  ];
  const TRIS_CASIER = [
    { id: 'rare', label: 'Plus rare d’abord' },
    { id: 'commun', label: 'Plus commun d’abord' },
    { id: 'premier', label: 'Premier obtenu d’abord' },
    { id: 'dernier', label: 'Dernier obtenu d’abord' },
    { id: 'nom', label: 'Nom (A à Z)' }
  ];
  const TRIS_JOUEURS = [
    { id: 'score', label: 'Meilleur score' },
    { id: 'rare', label: 'Skin le plus rare' },
    { id: 'nombre', label: 'Nombre de skins' },
    { id: 'pseudo', label: 'Pseudo (A à Z)' }
  ];

  const etat = {
    joueurs: [],        // la liste, telle que le serveur l'envoie
    filtre: '',
    enLigneSeul: false,  // ne montrer que les joueurs connectés en ce moment
    triJoueurs: 'score',
    joueur: null,       // le joueur ouvert (sa ligne de la liste)
    profil: null,       // son casier complet (lu à l'ouverture)
    casier: [],         // ses objets, reconstruits comme dans ton casier : { kind, item, o, obt }
    cur: null,          // ce qu'il porte : { bird, acc, pipe, bg }
    onglet: 'bird',
    triCasier: 'rare'
  };

  let vue = null;              // la liste affichée (ses éléments), pour la mettre à jour sans tout redessiner
  let rafraichissement = null; // minuterie qui relit la liste pendant qu'elle est ouverte

  const $ = (id) => document.getElementById(id);
  const rangDe = (r) => Math.max(0, RANKS.indexOf(r));

  // L'objet d'une entrée du casier : la liste de base, ou l'oiseau fusionné envoyé avec l'entrée
  function objetDe(entree) {
    if (!entree || typeof entree.k !== 'string') return null;
    const i = entree.k.indexOf(':');
    const kind = entree.k.slice(0, i), id = entree.k.slice(i + 1);
    if (!LISTES[kind]) return null;
    if (entree.f) return { kind: kind, item: entree.f };
    const item = LISTES[kind].find((x) => x.id === id);
    return item ? { kind: kind, item: item } : null;
  }

  // Ce que porte un joueur dans la liste : son choix, sinon le modèle de base
  function porte(j) {
    const e = j.equipe || (j.profil && j.profil.equipe) || {};
    const trouve = (kind) => LISTES[kind].find((x) => x.id === e[kind]) || LISTES[kind][0];
    const fusion = j.fusion && j.fusion.id === e.bird ? j.fusion : null;
    return { bird: fusion || trouve('bird'), acc: trouve('acc'), pipe: trouve('pipe'), bg: trouve('bg') };
  }

  // Le casier d'un joueur, avec les mêmes règles que le tien (achats, score, codes, fusions, tout débloqué)
  function casierDe(garde, profil, role) {
    if (!garde) {
      return ((profil && profil.casier) || []).map((e) => {
        const o = objetDe(e);
        return o ? { kind: o.kind, item: o.item, o: e.o, obt: e.obt } : null;
      }).filter(Boolean);
    }
    const sortie = [];
    for (const kind of Object.keys(LISTES)) {
      for (const item of LISTES[kind]) {
        const rang = garde.owned.indexOf(kind + ':' + item.id);
        const createur = item.need === 'admin' && role === 'admin';
        const parScore = A.unlocked(item, garde.record, garde.secret, garde.secret2);
        if (rang < 0 && !parScore && !createur && !(garde.tout && item.need !== 'admin')) continue;
        let obt = 'roue ou boutique';
        if (rang < 0 && createur) obt = 'créateur';
        else if (rang < 0 && (item.need === 'secret' || item.need === 'secret2')) obt = 'code secret';
        else if (rang < 0 && typeof item.need === 'number' && garde.record >= item.need) obt = 'score';
        else if (rang < 0 || item.need === 'event' || item.need === 'trophee') obt = '';
        sortie.push({ kind: kind, item: item, o: rang, obt: obt });
      }
    }
    for (const f of garde.fusions) sortie.push({ kind: 'bird', item: f, o: -1, obt: 'fusion' });
    return sortie;
  }

  // Ce qu'il porte, pris dans son casier ; sinon le modèle de base
  function curDe(choix, casier) {
    const trouve = (kind) => {
      const e = casier.find((x) => x.kind === kind && x.item.id === (choix || {})[kind]);
      return e ? e.item : LISTES[kind][0];
    };
    return { bird: trouve('bird'), acc: trouve('acc'), pipe: trouve('pipe'), bg: trouve('bg') };
  }

  // Son oiseau tel qu'il le joue : son décor, ses tuyaux, son accessoire
  function scene(cur) {
    const fond = window.Atelier.preview('bg', cur.bg, cur);
    const c = U.canvasOf(320, 240), g = c.getContext('2d');
    const paint = (t) => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(fond, 0, 0);
      g.setTransform(2, 0, 0, 2, 0, 0);
      U.drawTube(g, 124, 0, 24, 26, cur.pipe, false);
      U.drawCap(g, 120, 24, 32, 12, cur.pipe, false);
      U.drawTube(g, 124, 92, 24, 28, cur.pipe, false);
      U.drawCap(g, 120, 82, 32, 12, cur.pipe, false);
      U.drawBird(g, { x: 70, y: 62, r: 31, bird: cur.bird, acc: cur.acc.id, flap: Math.sin(t * 9), t: t });
    };
    paint(0);
    if (U.motion) U.live.push({ draw: paint });
    return c;
  }

  // Une carte de skin : son aperçu, sa rareté, son nom, et quelques lignes
  function carteSkin(o, cur, lignes) {
    const rar = U.rarityOf(o.item);
    const card = document.createElement('div');
    card.className = 'card ' + rar.id;
    card.style.borderColor = rar.color;
    card.appendChild(window.Atelier.preview(o.kind, o.item, cur));
    const tag = document.createElement('i');
    tag.className = 'rar';
    tag.style.color = rar.color;
    tag.textContent = rar.name;
    const nom = document.createElement('b');
    nom.textContent = o.item.name || 'Oiseau fusionné';
    card.append(tag, nom);
    for (const texte of lignes) {
      if (!texte) continue;
      const s = document.createElement('small');
      s.textContent = texte;
      card.appendChild(s);
    }
    return card;
  }

  // Carte de secours : quand un aperçu ne peut pas être dessiné, on garde au moins le nom
  function carteSecours(nom) {
    const card = document.createElement('div');
    card.className = 'card';
    const titre = document.createElement('b');
    titre.textContent = String(nom || '?');
    const q = document.createElement('small');
    q.textContent = 'Aperçu indisponible';
    card.append(titre, q);
    return card;
  }

  // « il y a 5 min », « il y a 2 h », ou la date
  function depuis(ms) {
    const min = Math.round((Date.now() - ms) / 60000);
    if (min < 2) return 'à l’instant';
    if (min < 60) return 'il y a ' + min + ' min';
    if (min < 1440) return 'il y a ' + Math.round(min / 60) + ' h';
    return 'le ' + new Date(ms).toLocaleDateString('fr-FR');
  }

  // Une ligne de la liste des joueurs : ce qu'il porte, son pseudo, ses chiffres
  function carteJoueur(j) {
    const p = j.profil || {};
    const cur = porte(j);
    const rar = U.rarityOf(cur.bird);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card ' + rar.id;
    card.style.borderColor = rar.color;
    card.appendChild(window.Atelier.preview('bird', cur.bird, cur));

    const tag = document.createElement('i');
    tag.className = 'rar';
    tag.style.color = rar.color;
    tag.textContent = cur.bird.name || 'Oiseau fusionné';
    const nom = document.createElement('b');
    nom.appendChild(U.pseudo(j.pseudo, j.role));
    if (j.role === 'admin') card.classList.add('createur');
    const titre = document.createElement('i');
    titre.className = 'role-tag';
    titre.textContent = ROLES[j.role] || '';
    // les succès épinglés sur son profil
    const badges = window.Succes ? window.Succes.pastilles(p.badges, true) : null;
    const chiffres = document.createElement('small');
    chiffres.textContent = (p.nbCosmetiques || 0) + ' skin(s) · record ' + (p.meilleurScore || 0) + ' · ' + (j.trophees || 0) + ' 🏆';
    // en ligne, ou la dernière fois qu'il a été vu
    const presence = document.createElement('small');
    presence.className = 'presence' + (j.enLigne ? ' on' : '');
    presence.textContent = j.enLigne ? '● En ligne' : 'Hors ligne' + (j.vuLe ? ' · vu ' + depuis(j.vuLe) : '');
    card.append(tag, nom);
    if (titre.textContent) card.appendChild(titre);
    if (badges && badges.childNodes.length) card.appendChild(badges);
    card.append(chiffres, presence);
    card.addEventListener('click', () => ouvrirCasier(j));
    return card;
  }

  function select(options, valeur, quandChange) {
    const s = document.createElement('select');
    s.setAttribute('aria-label', 'Trier');
    for (const o of options) {
      const opt = document.createElement('option');
      opt.value = o.id;
      opt.textContent = o.label;
      if (o.id === valeur) opt.selected = true;
      s.appendChild(opt);
    }
    s.addEventListener('change', () => quandChange(s.value));
    return s;
  }

  // ---------- Liste des joueurs ----------
  function vueListe() {
    etat.joueur = null;
    $('joueursTitre').textContent = 'Joueurs';
    const corps = $('joueursBody');
    corps.innerHTML = '';

    const barre = document.createElement('div');
    barre.className = 'joueurs-bar';
    const cherche = document.createElement('input');
    cherche.type = 'search';
    cherche.placeholder = 'Chercher un pseudo';
    cherche.maxLength = 16;
    cherche.autocomplete = 'off';
    cherche.name = 'chercher-joueur';
    cherche.value = etat.filtre;
    const grille = document.createElement('div');
    grille.className = 'atelier-grid';
    cherche.addEventListener('input', () => {
      etat.filtre = cherche.value.trim().toLowerCase();
      dessinerListe(grille);
    });
    const compte = document.createElement('p');
    compte.className = 'muted joueurs-compte';
    const enLigne = document.createElement('button');
    enLigne.type = 'button';
    enLigne.className = 'tab' + (etat.enLigneSeul ? ' on' : '');
    enLigne.textContent = '● Connectés seulement';
    enLigne.addEventListener('click', () => {
      etat.enLigneSeul = !etat.enLigneSeul;
      enLigne.classList.toggle('on', etat.enLigneSeul);
      dessinerListe(grille);
    });
    barre.append(cherche, enLigne, select(TRIS_JOUEURS, etat.triJoueurs, (v) => {
      etat.triJoueurs = v;
      dessinerListe(grille);
    }));
    corps.append(barre, compte, grille);
    vue = { grille: grille, compte: compte };
    dessinerListe(grille);
  }

  function dessinerListe(grille) {
    U.live.length = 0;
    grille.innerHTML = '';
    if (vue && vue.grille === grille) {
      const n = etat.joueurs.filter((j) => j.enLigne).length;
      vue.compte.textContent = n
        ? n + (n > 1 ? ' joueurs connectés' : ' joueur connecté') + ' en ce moment'
        : 'Aucun joueur connecté en ce moment';
    }
    let liste = etat.joueurs.filter((j) => (!etat.filtre || j.pseudo.toLowerCase().indexOf(etat.filtre) >= 0) && (!etat.enLigneSeul || j.enLigne));
    if (etat.triJoueurs === 'pseudo') {
      liste.sort((a, b) => a.pseudo.localeCompare(b.pseudo, 'fr'));
    } else {
      const cle = {
        score: (j) => (j.profil.meilleurScore || 0),
        rare: (j) => rangDe(j.profil.cosmetiqueRar),
        nombre: (j) => (j.profil.nbCosmetiques || 0)
      }[etat.triJoueurs] || ((j) => (j.profil.meilleurScore || 0));
      liste = liste.slice().sort((a, b) => (cle(b) - cle(a)) || a.pseudo.localeCompare(b.pseudo, 'fr'));
    }
    // les admins passent devant, quel que soit le tri choisi
    liste = liste.slice().sort((a, b) => (b.role === 'admin') - (a.role === 'admin'));
    if (!liste.length) {
      const p = document.createElement('p');
      p.className = 'muted casier-empty';
      p.textContent = 'Aucun joueur ne correspond.';
      grille.appendChild(p);
      return;
    }
    // une carte qui ne peut pas être dessinée ne doit pas arrêter toute la liste
    for (const j of liste) {
      try { grille.appendChild(carteJoueur(j)); }
      catch (e) { console.error('Carte joueur impossible :', j.pseudo, e); grille.appendChild(carteSecours(j.pseudo)); }
    }
  }

  // ---------- Casier d'un joueur ----------
  async function ouvrirCasier(j) {
    const corps = $('joueursBody');
    U.live.length = 0;
    corps.textContent = 'Chargement de la collection…';
    const r = await window.FlappoCompte.api('GET', '/api/profil/' + encodeURIComponent(j.pseudo));
    if (r.status !== 200) {
      corps.textContent = r.data.erreur || 'Collection introuvable.';
      return;
    }
    etat.joueur = j;
    etat.profil = Object.assign({ trophees: r.data.trophees }, r.data.profil || {});
    etat.casier = casierDe(r.data.garde, etat.profil, r.data.role);
    etat.cur = curDe((r.data.garde && r.data.garde.choix) || etat.profil.equipe, etat.casier);
    etat.record = r.data.garde ? r.data.garde.record : (etat.profil.meilleurScore || 0);
    etat.onglet = 'bird';
    vueCasier();
  }

  function comparateur() {
    const rang = (x) => rangDe(x.item.r);
    const nom = (a, b) => String(a.item.name || '').localeCompare(String(b.item.name || ''), 'fr');
    const parOrdre = (sens) => (a, b) => {
      if (a.o < 0 && b.o < 0) return (rang(b) - rang(a)) || nom(a, b);   // ni achetés ni gagnés : par rareté
      if (a.o < 0) return 1;                                             // les sans rang à la fin
      if (b.o < 0) return -1;
      return sens * (a.o - b.o);
    };
    switch (etat.triCasier) {
      case 'commun': return (a, b) => (rang(a) - rang(b)) || nom(a, b);
      case 'premier': return parOrdre(1);
      case 'dernier': return parOrdre(-1);
      case 'nom': return nom;
      default: return (a, b) => (rang(b) - rang(a)) || nom(a, b);
    }
  }

  function vueCasier() {
    const j = etat.joueur, p = etat.profil, cur = etat.cur;
    const titre = document.createElement('span');
    titre.className = 'joueur-titre';
    titre.append('Collection de', U.pseudo(j.pseudo, j.role));
    $('joueursTitre').replaceChildren(titre);
    const corps = $('joueursBody');
    U.live.length = 0;
    corps.innerHTML = '';

    const retour = document.createElement('button');
    retour.type = 'button';
    retour.className = 'tab';
    retour.textContent = '← Retour aux joueurs';
    retour.addEventListener('click', () => vueListe());
    corps.appendChild(retour);

    // en-tête : exactement ce qu'il porte, et ses chiffres
    const haut = document.createElement('div');
    haut.className = 'joueur-haut';
    const porteBloc = document.createElement('div');
    porteBloc.className = 'joueur-porte';
    porteBloc.appendChild(scene(cur));
    const nom = document.createElement('b');
    nom.textContent = cur.bird.name || 'Oiseau fusionné';
    const detail = document.createElement('small');
    detail.className = 'muted';
    detail.textContent = [cur.acc.name, cur.pipe.name, cur.bg.name].filter(Boolean).join(' · ');
    porteBloc.append(nom, detail);
    haut.appendChild(porteBloc);
    const stats = document.createElement('div');
    stats.className = 'joueur-stats';
    const ligne = (texte) => { const q = document.createElement('p'); q.textContent = texte; stats.appendChild(q); };
    ligne('Rôle : ' + (ROLES[j.role] || 'Joueur'));
    ligne('Meilleur score : ' + (etat.record || 0));
    ligne('Trophées : ' + (p.trophees || 0) + ' 🏆');
    ligne('Skins débloqués : ' + etat.casier.length);
    if (window.Succes && (p.succes || (p.badges || []).length)) {
      const q = document.createElement('p');
      q.append('Succès : ' + (p.succes || 0) + '  ', window.Succes.pastilles(p.badges));
      stats.appendChild(q);
    }
    if (j.inscrit) ligne('Inscrit le ' + new Date(j.inscrit).toLocaleDateString('fr-FR'));
    haut.appendChild(stats);
    corps.appendChild(haut);

    // onglets (oiseaux, accessoires, tuyaux, décor, tout) et tri
    const onglets = document.createElement('div');
    onglets.className = 'tabs';
    for (const t of ONGLETS) {
      const n = etat.casier.filter((x) => t.id === 'tout' || x.kind === t.id).length;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab' + (t.id === etat.onglet ? ' on' : '');
      b.innerHTML = U.icon(t.icon) + ' ' + t.label + ' (' + n + ')';
      b.addEventListener('click', () => { etat.onglet = t.id; vueCasier(); });
      onglets.appendChild(b);
    }
    corps.appendChild(onglets);
    const barre = document.createElement('div');
    barre.className = 'joueurs-bar';
    const grille = document.createElement('div');
    grille.className = 'atelier-grid';
    barre.appendChild(select(TRIS_CASIER, etat.triCasier, (v) => { etat.triCasier = v; vueCasier(); }));
    corps.append(barre, grille);
    dessinerCasier(grille, cur);
  }

  function dessinerCasier(grille, cur) {
    let items = etat.casier.slice();
    if (etat.onglet !== 'tout') items = items.filter((x) => x.kind === etat.onglet);
    items.sort(comparateur());
    if (!items.length) {
      const q = document.createElement('p');
      q.className = 'muted casier-empty';
      q.textContent = 'Rien dans cet onglet pour l’instant.';
      grille.appendChild(q);
      return;
    }
    for (const x of items) {
      const equipe = cur[x.kind].id === x.item.id;
      const origine = ORIGINE[x.obt] || x.obt;
      try {
        const carte = carteSkin(x, cur, [
          equipe ? '✓ Équipé' : '',
          origine ? 'Débloqué : ' + origine : ''
        ]);
        if (equipe) carte.classList.add('equipe');
        grille.appendChild(carte);
      } catch (e) {
        console.error('Cosmétique impossible à dessiner :', x.kind, x.item.id, e);
        grille.appendChild(carteSecours(x.item.name || x.item.id));
      }
    }
  }

  // Ouvert depuis l'accueil (tuile Joueurs) : charge la liste à chaque ouverture
  async function ouvrir() {
    etat.joueur = null;
    vueListe();
    const corps = $('joueursBody');
    corps.textContent = 'Chargement des joueurs…';
    const r = await window.FlappoCompte.api('GET', '/api/joueurs');
    if (r.status !== 200) {
      corps.textContent = r.data.erreur || 'Impossible de charger les joueurs.';
      return;
    }
    etat.joueurs = r.data.joueurs || [];
    vueListe();
    if (!rafraichissement) rafraichissement = setInterval(actualiser, 60 * 1000);
  }

  // Relit la liste pendant qu'elle est ouverte : qui est connecté change vite
  async function actualiser() {
    if (!vue || etat.joueur || $('joueurs').classList.contains('hidden')) return;
    const r = await window.FlappoCompte.api('GET', '/api/joueurs');
    if (r.status === 200 && vue) {
      etat.joueurs = r.data.joueurs || [];
      dessinerListe(vue.grille);
    }
  }

  window.Joueurs = { ouvrir: ouvrir };
})();
