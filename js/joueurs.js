/* Joueurs : la liste des comptes (avec le skin le plus rare de chacun) et le casier d'un joueur,
 * trié comme tu veux (rareté, ordre d'obtention, nom). Connexion requise.
 * Les données viennent du serveur : chaque joueur y envoie son casier à chaque sauvegarde.
 * Les aperçus sont dessinés avec les mêmes fonctions que ton casier (Atelier.preview).
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util;
  const RANKS = ['commun', 'rare', 'epique', 'atypique', 'superrare', 'ultra', 'intergalactique'];
  const LISTES = { bird: A.BIRDS, acc: A.ACCESSORIES, pipe: A.PIPES, bg: A.BACKGROUNDS };
  const ROLES = { modo: 'Modérateur', admin: 'Admin' };
  const ORIGINE = { score: 'score', code: 'code secret', fusion: 'fusion', 'roue ou boutique': 'roue ou boutique' };

  const ONGLETS = [
    { id: 'tout', label: 'Tout', icon: 'drawer' },
    { id: 'bird', label: 'Oiseaux', icon: 'bird' },
    { id: 'acc', label: 'Accessoires', icon: 'hat' },
    { id: 'pipe', label: 'Tuyaux', icon: 'pipe' },
    { id: 'bg', label: 'Décor', icon: 'sunset' }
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
    triJoueurs: 'score',
    joueur: null,       // le joueur ouvert (sa ligne de la liste)
    profil: null,       // son casier complet (lu à l'ouverture)
    onglet: 'tout',
    triCasier: 'rare'
  };

  const $ = (id) => document.getElementById(id);
  const rangDe = (r) => Math.max(0, RANKS.indexOf(r));
  const rareDe = (r) => A.RARITY[r] || A.RARITY.commun;
  const nomPour = (a, b) => String(a.o.item.name || '').localeCompare(String(b.o.item.name || ''), 'fr');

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

  // Ce que le joueur a équipé, seulement si c'est dans son casier ; sinon le modèle de base
  function curDe(equipe, casier) {
    const trouve = (kind) => {
      const id = equipe ? equipe[kind] : '';
      const e = id && casier ? casier.find((x) => x.k === kind + ':' + id) : null;
      const o = e ? objetDe(e) : null;
      return o ? o.item : null;
    };
    return {
      bird: trouve('bird') || A.BIRDS[0],
      acc: trouve('acc') || A.ACCESSORIES[0],
      pipe: trouve('pipe') || A.PIPES[0],
      bg: trouve('bg') || A.BACKGROUNDS[0]
    };
  }

  function videApercu() {
    const d = document.createElement('div');
    d.className = 'joueur-vide';
    d.innerHTML = U.icon('lock');
    return d;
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

  // Une ligne de la liste des joueurs : son skin le plus rare, son pseudo, ses chiffres
  function carteJoueur(j) {
    const p = j.profil || {};
    const rar = rareDe(p.cosmetiqueRar);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card ' + rar.id;
    card.style.borderColor = p.plusRare ? rar.color : '#9aa3b2';
    const o = objetDe(p.plusRare);
    card.appendChild(o ? window.Atelier.preview(o.kind, o.item, curDe(null, null)) : videApercu());

    const tag = document.createElement('i');
    tag.className = 'rar';
    tag.style.color = p.plusRare ? rar.color : '#9aa3b2';
    tag.textContent = p.plusRare ? rar.name : 'Aucun skin';
    const nom = document.createElement('b');
    nom.textContent = j.pseudo + (ROLES[j.role] ? ' · ' + ROLES[j.role] : '');
    const chiffres = document.createElement('small');
    chiffres.textContent = (p.nbCosmetiques || 0) + ' skin(s) · record ' + (p.meilleurScore || 0);
    card.append(tag, nom, chiffres);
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
    cherche.value = etat.filtre;
    const grille = document.createElement('div');
    grille.className = 'atelier-grid';
    cherche.addEventListener('input', () => {
      etat.filtre = cherche.value.trim().toLowerCase();
      dessinerListe(grille);
    });
    barre.append(cherche, select(TRIS_JOUEURS, etat.triJoueurs, (v) => {
      etat.triJoueurs = v;
      dessinerListe(grille);
    }));
    corps.append(barre, grille);
    dessinerListe(grille);
  }

  function dessinerListe(grille) {
    U.live.length = 0;
    grille.innerHTML = '';
    let liste = etat.joueurs.filter((j) => !etat.filtre || j.pseudo.toLowerCase().indexOf(etat.filtre) >= 0);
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
    if (!liste.length) {
      const p = document.createElement('p');
      p.className = 'muted casier-empty';
      p.textContent = 'Aucun joueur ne correspond.';
      grille.appendChild(p);
      return;
    }
    for (const j of liste) grille.appendChild(carteJoueur(j));
  }

  // ---------- Casier d'un joueur ----------
  async function ouvrirCasier(j) {
    const corps = $('joueursBody');
    corps.textContent = 'Chargement du casier…';
    const r = await window.FlappoCompte.api('GET', '/api/profil/' + encodeURIComponent(j.pseudo));
    if (r.status !== 200) {
      corps.textContent = r.data.erreur || 'Casier introuvable.';
      return;
    }
    etat.joueur = j;
    etat.profil = r.data.profil || {};
    etat.onglet = 'tout';
    vueCasier();
  }

  function comparateur() {
    const rang = (x) => rangDe(x.o.item.r);
    const parOrdre = (sens) => (a, b) => {
      const oa = a.e.o, ob = b.e.o;
      if (oa < 0 && ob < 0) return (rang(b) - rang(a)) || nomPour(a, b);   // ni achetés ni gagnés : par rareté
      if (oa < 0) return 1;                                                 // les sans rang à la fin
      if (ob < 0) return -1;
      return sens * (oa - ob);
    };
    switch (etat.triCasier) {
      case 'commun': return (a, b) => (rang(a) - rang(b)) || nomPour(a, b);
      case 'premier': return parOrdre(1);
      case 'dernier': return parOrdre(-1);
      case 'nom': return nomPour;
      default: return (a, b) => (rang(b) - rang(a)) || nomPour(a, b);
    }
  }

  function vueCasier() {
    const j = etat.joueur, p = etat.profil;
    $('joueursTitre').textContent = 'Casier de ' + j.pseudo;
    const corps = $('joueursBody');
    corps.innerHTML = '';

    const retour = document.createElement('button');
    retour.type = 'button';
    retour.className = 'tab';
    retour.textContent = '← Retour aux joueurs';
    retour.addEventListener('click', () => vueListe());
    corps.appendChild(retour);

    // en-tête : son skin le plus rare, et ses chiffres
    const haut = document.createElement('div');
    haut.className = 'joueur-haut';
    const cur = curDe(p.equipe, p.casier);
    const rare = objetDe(p.plusRare);
    haut.appendChild(rare ? carteSkin(rare, cur, ['Son skin le plus rare']) : videApercu());
    const stats = document.createElement('div');
    stats.className = 'joueur-stats';
    const ligne = (texte) => { const q = document.createElement('p'); q.textContent = texte; stats.appendChild(q); };
    ligne('Rôle : ' + (ROLES[j.role] || 'Joueur'));
    ligne('Meilleur score : ' + (p.meilleurScore || 0));
    ligne('Skins débloqués : ' + (p.nbCosmetiques || 0));
    if (j.inscrit) ligne('Inscrit le ' + new Date(j.inscrit).toLocaleDateString('fr-FR'));
    haut.appendChild(stats);
    corps.appendChild(haut);

    // onglets (oiseaux, accessoires, tuyaux, décor) et tri
    const onglets = document.createElement('div');
    onglets.className = 'tabs';
    for (const t of ONGLETS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab' + (t.id === etat.onglet ? ' on' : '');
      b.innerHTML = U.icon(t.icon) + ' ' + t.label;
      b.addEventListener('click', () => { etat.onglet = t.id; vueCasier(); });
      onglets.appendChild(b);
    }
    corps.appendChild(onglets);
    const barre = document.createElement('div');
    barre.className = 'joueurs-bar';
    const grille = document.createElement('div');
    grille.className = 'atelier-grid';
    barre.appendChild(select(TRIS_CASIER, etat.triCasier, (v) => { etat.triCasier = v; dessinerCasier(grille, cur); }));
    corps.append(barre, grille);
    dessinerCasier(grille, cur);
  }

  function dessinerCasier(grille, cur) {
    U.live.length = 0;
    grille.innerHTML = '';
    const p = etat.profil;
    let items = (p.casier || []).map((e) => ({ e: e, o: objetDe(e) })).filter((x) => x.o);
    if (etat.onglet !== 'tout') items = items.filter((x) => x.o.kind === etat.onglet);
    items.sort(comparateur());
    if (!items.length) {
      const q = document.createElement('p');
      q.className = 'muted casier-empty';
      q.textContent = 'Rien dans cet onglet pour l’instant.';
      grille.appendChild(q);
      return;
    }
    for (const x of items) {
      const equipe = (p.equipe || {})[x.o.kind] === x.o.item.id;
      const origine = ORIGINE[x.e.obt];
      grille.appendChild(carteSkin(x.o, cur, [
        origine ? 'Débloqué : ' + origine : '',
        equipe ? 'Équipé' : ''
      ]));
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
  }

  window.Joueurs = { ouvrir: ouvrir };
})();
