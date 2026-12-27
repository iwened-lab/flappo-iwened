/* Panneau admin : un centre de commande (chiffres, classements, actions rapides), puis les joueurs, l'événement
 * (dont le cadeau pour tout le monde), les codes, la sécurité, le journal et les outils de ce PC.
 * Le modérateur n'a que les joueurs (bannir, faire taire) et le journal.
 * Le serveur revérifie tous les droits : ici on affiche et on envoie seulement.
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util;
  const $ = (id) => document.getElementById(id);
  const ROLES = { joueur: 'Joueur', modo: 'Modérateur', admin: 'Admin' };
  const TYPES = { invitation: 'Invitation', argent: 'Argent', cosmetique: 'Skin ou objet', trophees: 'Trophées', gemmes: 'Gemmes', boites: 'Boîtes à ouvrir', boites_admin: 'Boîtes Admin', x2_argent: 'Argent × 2', x2_trophees: 'Trophées × 2' };
  const GROUPES = [['bird', 'Oiseaux', A.BIRDS], ['acc', 'Accessoires', A.ACCESSORIES], ['pipe', 'Tuyaux', A.PIPES], ['bg', 'Décors', A.BACKGROUNDS]];
  const ONGLETS = {
    admin: [['accueil', '🏠', 'Accueil'], ['joueurs', '👥', 'Joueurs'], ['evenement', '⚡', 'Événement'], ['stats', '📈', 'Visites'], ['codes', '🎟️', 'Codes'], ['securite', '🛡️', 'Sécurité'], ['journal', '📜', 'Journal'], ['pc', '💻', 'Ce PC']],
    modo: [['joueurs', '👥', 'Joueurs'], ['journal', '📜', 'Journal']]
  };

  let onglet = 'accueil';
  let dernierRole = 'admin';
  let createur = false;        // le créateur du jeu peut aussi modifier les autres admins

  // ---------- Outils ----------
  function el(tag, cls, texte) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texte !== undefined && texte !== null) e.textContent = texte;
    return e;
  }
  function bouton(texte, action, cls) {
    const b = el('button', 'adm-btn' + (cls ? ' ' + cls : ''), texte);
    b.type = 'button';
    b.addEventListener('click', () => action(b));
    return b;
  }
  function champ(libelle, attributs, type) {
    const wrap = el('label', 'adm-field', libelle);
    const input = el(type || 'input');
    Object.keys(attributs || {}).forEach((k) => input.setAttribute(k, attributs[k]));
    wrap.appendChild(input);
    return { wrap: wrap, input: input };
  }
  function carte(titre, cls) {
    const c = el('section', 'adm-box' + (cls ? ' ' + cls : ''));
    if (titre) c.appendChild(el('h3', '', titre));
    return c;
  }
  function ligne(...enfants) {
    const l = el('div', 'adm-row');
    enfants.forEach((x) => l.appendChild(x));
    return l;
  }
  const nombre = (n) => Number(n || 0).toLocaleString('fr-FR');
  const date = (ms) => (ms ? new Date(ms).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');

  // Un nombre qui monte jusqu'à sa valeur
  function compter(noeud, valeur) {
    const cible = Number(valeur) || 0;
    if (!U.motion || cible < 2) { noeud.textContent = nombre(cible); return; }
    const debut = performance.now(), duree = Math.min(1100, 350 + Math.log10(cible + 1) * 140);
    noeud.textContent = '0';
    const pas = (maintenant) => {
      if (!noeud.isConnected && maintenant - debut > 300) return;
      const k = Math.min(1, (maintenant - debut) / duree);
      noeud.textContent = nombre(Math.round(cible * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  }

  // Une explosion de petits cadeaux qui sort du bouton
  function confettis(depuis) {
    if (!U.motion || !depuis || !depuis.getBoundingClientRect) return;
    const r = depuis.getBoundingClientRect();
    const x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
    const images = ['🎁', '✨', '🎉', '💰', '💎', '⭐', '🏆', '🎊'];
    for (let i = 0; i < 24; i++) {
      const p = el('span', 'adm-confetti', images[i % images.length]);
      const angle = Math.random() * Math.PI * 2, force = 70 + Math.random() * 150;
      p.style.left = x0 + 'px';
      p.style.top = y0 + 'px';
      p.style.setProperty('--dx', Math.cos(angle) * force + 'px');
      p.style.setProperty('--dy', Math.sin(angle) * force - 70 + 'px');
      p.style.setProperty('--rot', Math.round(Math.random() * 540 - 270) + 'deg');
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 1300);
    }
  }

  // Le message du serveur : une pastille qui glisse en bas de l'écran, puis repart
  let minuteurMessage = 0;
  function message(texte, mauvais) {
    const m = $('admMsg');
    if (!m) return;
    clearTimeout(minuteurMessage);
    m.textContent = texte || '';
    m.classList.toggle('bad', !!mauvais);
    m.classList.remove('montre');
    if (!texte) return;
    void m.offsetWidth;
    m.classList.add('montre');
    minuteurMessage = setTimeout(() => m.classList.remove('montre'), mauvais ? 6500 : 4500);
  }

  // Un appel au serveur : affiche l'erreur et renvoie les données, ou null
  async function appel(methode, chemin, corps) {
    const r = await window.FlappoCompte.api(methode, chemin, corps);
    if (r.status === 401) { window.FlappoCompte.expirer('Session expirée : reconnecte-toi.'); return null; }
    if (r.status !== 200 && r.status !== 201) { message(r.data.erreur || 'Action refusée.', true); return null; }
    return r.data;
  }

  async function copier(texte, b) {
    try {
      await navigator.clipboard.writeText(texte);
      const avant = b.textContent;
      b.textContent = 'Copié ✓';
      setTimeout(() => { b.textContent = avant; }, 1200);
    } catch (e) {
      message('Copie impossible ici : note le code à la main.', true);
    }
  }
  function ligneCode(code, detail) {
    const l = el('div', 'adm-code');
    l.appendChild(el('code', '', code));
    if (detail) l.appendChild(el('span', 'muted', detail));
    l.appendChild(bouton('Copier', (b) => copier(code, b), 'petit'));
    return l;
  }

  function oiseauDe(u) {
    const id = (u.equipe && u.equipe.bird) || '';
    return A.BIRDS.find((b) => b.id === id) || A.BIRDS[0];
  }
  function avatar(u, classe) {
    const cv = el('canvas', classe === undefined ? 'adm-avatar' : classe);
    cv.width = 96;
    cv.height = 96;
    U.drawBird(cv.getContext('2d'), { x: 46, y: 52, r: 26, bird: oiseauDe(u), acc: 'aucun', flap: 0.3, t: 0 });
    return cv;
  }

  // ---------- Navigation ----------
  function ouvrir() {
    const role = window.FlappoCompte ? window.FlappoCompte.role() : 'joueur';
    if (role !== 'admin' && role !== 'modo') return;
    dernierRole = role;
    if (!ONGLETS[role].some((o) => o[0] === onglet)) onglet = ONGLETS[role][0][0];
    const titre = document.querySelector('#admin .head h2');
    if (titre) titre.textContent = role === 'admin' ? 'Panneau admin' : 'Espace modérateur';
    const nav = $('admNav');
    nav.textContent = '';
    ONGLETS[role].forEach(([id, ico, nom]) => {
      const b = el('button', 'adm-onglet');
      b.type = 'button';
      b.dataset.onglet = id;
      b.appendChild(el('span', 'ico', ico));
      b.appendChild(el('span', '', nom));
      b.addEventListener('click', () => aller(id));
      nav.appendChild(b);
    });
    aller(onglet);
  }

  // opts : où aller dans la rubrique (un filtre de joueurs, un pseudo à chercher, un groupe de l'événement)
  function aller(id, opts) {
    onglet = id;
    message('');
    document.querySelectorAll('.adm-onglet').forEach((b) => {
      const sur = b.dataset.onglet === id;
      b.classList.toggle('on', sur);
      if (sur) b.scrollIntoView({ block: 'nearest', inline: 'center' });
    });
    const zone = $('admServeur'), pc = $('admLocal');
    zone.textContent = '';
    zone.classList.toggle('hidden', id === 'pc');
    pc.classList.toggle('hidden', id !== 'pc');
    const panneau = document.querySelector('#admin .panel.adm');
    if (panneau) panneau.scrollTop = 0;
    if (id === 'pc') { if (window.FlappoJeu && window.FlappoJeu.rendreAdmin) window.FlappoJeu.rendreAdmin(); return; }
    const vue = el('div', 'adm-vue');
    zone.appendChild(vue);
    VUES[id](vue, opts || {});
  }

  // ---------- Accueil : le centre de commande ----------
  async function vueAccueil(vue) {
    vue.appendChild(el('p', 'muted', 'Chargement…'));
    const [d, t] = await Promise.all([appel('GET', '/api/moderation/resume'), appel('GET', '/api/moderation/tableau')]);
    vue.textContent = '';
    if (!d) return;

    // La bannière
    const hero = el('section', 'adm-hero');
    hero.appendChild(el('span', 'sur', 'Centre de commande'));
    hero.appendChild(el('h3', '', 'Salut ' + (window.FlappoCompte.pseudo() || 'chef') + ' !'));
    const phrase = el('p');
    phrase.appendChild(el('span', 'adm-live'));
    phrase.appendChild(document.createTextNode(nombre(d.enLigne) + ' joueur' + (d.enLigne > 1 ? 's' : '') + ' en ligne · ' +
      new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })));
    hero.appendChild(phrase);
    vue.appendChild(hero);

    // Les chiffres, qui montent jusqu'à leur valeur
    const stats = [
      ['👥', 'Joueurs', d.joueurs, { vers: 'joueurs' }],
      ['🟢', 'En ligne', d.enLigne, { vers: 'joueurs', filtre: 'enligne' }, true],
      ['🆕', 'Nouveaux (7 j)', d.nouveaux, { vers: 'joueurs', filtre: 'nouveaux' }],
      ['🚫', 'Bannis', d.bannis, { vers: 'joueurs', filtre: 'bannis' }],
      ['🎟️', 'Codes libres', d.codesLibres, { vers: 'codes' }],
      ['✉️', 'Invitations libres', d.invitationsLibres, { vers: 'codes' }]
    ];
    if (t) stats.push(
      ['💬', 'Messages (24 h)', t.messages24h, { vers: 'joueurs' }],
      ['🔇', 'Joueurs muets', t.muets, { vers: 'joueurs' }],
      ['📦', 'Cadeaux en attente', t.cadeauxEnAttente, { vers: 'journal' }],
      ['💰', 'Argent en jeu', t.argentTotal, { vers: 'joueurs' }]);
    const chiffres = el('div', 'adm-chiffres');
    stats.forEach(([pic, nom, val, cible, vif]) => {
      const c = el('button', 'adm-chiffre' + (vif && val > 0 ? ' vif' : ''));
      c.type = 'button';
      c.appendChild(el('span', 'pic', pic));
      const gros = el('b');
      compter(gros, val);
      c.appendChild(gros);
      c.appendChild(el('span', '', nom));
      c.addEventListener('click', () => aller(cible.vers, cible));
      chiffres.appendChild(c);
    });
    vue.appendChild(chiffres);

    // Les actions rapides : un geste, et c'est fait (les deux du milieu demandent une deuxième touche)
    const tuiles = el('div', 'adm-tuiles');
    const sortieCode = el('div', 'adm-liste');
    const tuile = (gros, titre, sous, action, confirmer) => {
      const b = el('button', 'adm-tuile');
      b.type = 'button';
      b.appendChild(el('span', 'gros', gros));
      b.appendChild(el('b', '', titre));
      b.appendChild(el('span', 'sous', sous));
      if (confirmer) avecConfirmation(b, action); else b.addEventListener('click', () => action(b));
      tuiles.appendChild(b);
    };
    tuile('🎁', 'Cadeau pour tous', 'Argent, gemmes, boîtes, skins…', () => aller('evenement', { groupe: 'cadeaux' }));
    tuile('🌧️', 'Pluie de boîtes', '3 boîtes aux joueurs en ligne', async (b) => {
      const r = await appel('POST', '/api/moderation/evenement', { action: 'pluie', boites: 3 });
      if (r) { message('Pluie de boîtes : ' + r.servis + ' joueur(s) servi(s).'); confettis(b); }
    }, true);
    tuile('⚡', 'Admin Abuse 1 h', 'Le lance tout de suite', async (b) => {
      const r = await appel('POST', '/api/moderation/evenement', { action: 'lancer', minutes: 60 });
      if (r) { message('Admin Abuse lancé pour 1 h.'); confettis(b); if (window.Evenement) window.Evenement.rafraichir(); }
    }, true);
    tuile('📣', 'Message à tous', 'Un texte en grand à l’écran', () => aller('evenement', { groupe: 'ambiance' }));
    tuile('👥', 'Joueurs', 'Cadeaux, muets, bans…', () => aller('joueurs'));
    tuile('🎟️', 'Invitation', 'Un code pour un ami', async (b) => {
      b.disabled = true;
      const r = await appel('POST', '/api/moderation/codes', { type: 'invitation', usages: 1, nombre: 1 });
      b.disabled = false;
      if (r) { sortieCode.appendChild(ligneCode(r.codes[0], 'à envoyer à ton ami')); confettis(b); }
    });
    tuile('🛡️', 'Sécurité', 'Inscriptions, VPN, adresses', () => aller('securite'));
    tuile('💻', 'Ce PC', 'Argent, skins, records', () => aller('pc'));
    vue.appendChild(tuiles);
    vue.appendChild(sortieCode);

    const grille = el('div', 'adm-grid');

    // Qui est là
    if (t) {
      const ici = carte('🟢 En ligne maintenant');
      const pastilles = el('div', 'adm-enligne');
      if (!t.enLigne.length) pastilles.appendChild(el('p', 'muted', 'Personne pour l’instant.'));
      t.enLigne.forEach((u) => {
        const p = el('button', 'adm-pastille');
        p.type = 'button';
        p.appendChild(avatar(u, ''));
        p.appendChild(document.createTextNode(u.pseudo));
        p.addEventListener('click', () => aller('joueurs', { cherche: u.pseudo }));
        pastilles.appendChild(p);
      });
      ici.appendChild(pastilles);
      grille.appendChild(ici);

      // Les inscriptions des 14 derniers jours
      const histo = carte('📈 Inscriptions');
      const parJour = {};
      (t.inscriptions || []).forEach((r) => { parJour[r.j] = r.n; });
      const serie = [];
      for (let i = 13; i >= 0; i--) serie.push([t.aujourdhui - i, parJour[t.aujourdhui - i] || 0]);
      const total = serie.reduce((s, x) => s + x[1], 0);
      const max = Math.max(1, ...serie.map((x) => x[1]));
      histo.appendChild(el('p', 'muted', total + ' nouveau' + (total > 1 ? 'x' : '') + ' compte' + (total > 1 ? 's' : '') + ' en 14 jours'));
      const colonnes = el('div', 'adm-histo');
      const barres = [];
      serie.forEach(([j, n], i) => {
        const col = el('div', 'col' + (n === 0 ? ' zero' : '') + (i === serie.length - 1 ? ' auj' : ''));
        if (n > 0) col.appendChild(el('span', 'val', String(n)));
        const barre = el('div', 'barre');
        col.appendChild(barre);
        col.appendChild(el('small', '', String(new Date(j * 86400000).getUTCDate())));
        barres.push([barre, Math.max(4, Math.round(n / max * 74))]);
        colonnes.appendChild(col);
      });
      histo.appendChild(colonnes);
      grille.appendChild(histo);
      // les barres poussent après l'affichage (la hauteur passe de 0 à sa valeur)
      requestAnimationFrame(() => requestAnimationFrame(() => barres.forEach(([b, h]) => { b.style.height = h + 'px'; })));

      // Les classements
      const tops = carte('🏅 Classements', 'adm-wide');
      const choix = el('div', 'adm-segments');
      const zoneTop = el('div', 'adm-liste');
      const listes = [['💰 Fortune', t.topArgent], ['🏆 Trophées', t.topTrophees], ['🎯 Records', t.topRecord]];
      listes.forEach(([nom, lignes], i) => {
        const b = el('button', i === 0 ? 'on' : '', nom);
        b.type = 'button';
        b.addEventListener('click', () => {
          choix.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
          dessinerTop(zoneTop, lignes);
        });
        choix.appendChild(b);
      });
      tops.appendChild(choix);
      tops.appendChild(zoneTop);
      dessinerTop(zoneTop, listes[0][1]);
      grille.appendChild(tops);
    }

    // La sécurité en un coup d'œil
    const g = d.reglages;
    const secu = carte('🛡️ Protection contre les multi-comptes');
    const etats = [
      [g.inscriptions !== 'ouvertes', g.inscriptions === 'code' ? 'Inscriptions sur invitation' : g.inscriptions === 'fermees' ? 'Inscriptions fermées' : 'Inscriptions ouvertes à tous'],
      [g.vpn === 'bloque', g.vpn === 'bloque' ? 'VPN refusés' : 'VPN autorisés'],
      [g.appareil === 'un', g.appareil === 'un' ? 'Un compte par appareil' : 'Plusieurs comptes par appareil']
    ];
    etats.forEach(([bon, texte]) => secu.appendChild(el('p', 'adm-etat ' + (bon ? 'ok' : 'attention'), texte)));
    secu.appendChild(bouton('Régler la sécurité', () => aller('securite'), 'gris'));
    grille.appendChild(secu);

    grille.appendChild(boiteNotifications());
    grille.appendChild(boiteDerniersGestes());
    vue.appendChild(grille);
  }

  function dessinerTop(zone, lignes) {
    zone.textContent = '';
    if (!lignes || !lignes.length) { zone.appendChild(el('p', 'muted', 'Personne pour l’instant.')); return; }
    const max = Math.max(1, lignes[0].v);
    const pistes = [];
    lignes.forEach((l, i) => {
      const b = el('button', 'adm-rang');
      b.type = 'button';
      b.appendChild(el('span', 'place', ['🥇', '🥈', '🥉'][i] || String(i + 1)));
      b.appendChild(avatar(l, ''));
      const milieu = el('span');
      const nom = el('span', 'nom');
      nom.appendChild(U.pseudo(l.pseudo, l.role));
      milieu.appendChild(nom);
      const piste = el('span', 'piste');
      const remplissage = el('i');
      piste.appendChild(remplissage);
      milieu.appendChild(piste);
      b.appendChild(milieu);
      const score = el('span', 'score');
      compter(score, l.v);
      b.appendChild(score);
      b.addEventListener('click', () => aller('joueurs', { cherche: l.pseudo }));
      pistes.push([remplissage, Math.max(3, Math.round(l.v / max * 100))]);
      zone.appendChild(b);
    });
    requestAnimationFrame(() => requestAnimationFrame(() => pistes.forEach(([p, w]) => { p.style.width = w + '%'; })));
  }

  function boiteNotifications() {
    const b = carte('🔔 Notifications');
    const titre = b.querySelector('h3');
    const zone = el('div', 'adm-liste');
    const charger = async () => {
      const d = await appel('GET', '/api/moderation/notifications');
      zone.textContent = '';
      if (!d) return;
      titre.textContent = '🔔 Notifications' + (d.non_lues ? ' (' + d.non_lues + ' nouvelle' + (d.non_lues > 1 ? 's' : '') + ')' : '');
      if (!d.notifications.length) zone.appendChild(el('p', 'muted', 'Rien à signaler.'));
      d.notifications.slice(0, 8).forEach((n) => {
        const p = el('p', 'adm-notif' + (n.lue ? ' lue' : ''));
        p.appendChild(el('span', 'muted', date(n.date)));
        p.appendChild(el('span', '', n.texte));
        zone.appendChild(p);
      });
      if (d.non_lues) zone.appendChild(bouton('Tout marquer comme lu', async () => {
        await appel('POST', '/api/moderation/notifications/lues', {});
        charger();
      }, 'gris'));
    };
    b.appendChild(zone);
    charger();
    return b;
  }

  // Les derniers gestes de l'équipe (le détail est dans le Journal)
  function boiteDerniersGestes() {
    const b = carte('📜 Derniers gestes');
    const zone = el('div', 'adm-liste');
    b.appendChild(zone);
    appel('GET', '/api/moderation/journal').then((d) => {
      if (!d) return;
      if (!d.entrees.length) zone.appendChild(el('p', 'muted', 'Rien pour l’instant.'));
      d.entrees.slice(0, 6).forEach((e) => {
        const p = el('p', 'adm-notif');
        p.appendChild(el('span', 'muted', date(e.created_at)));
        p.appendChild(el('span', '', e.actor + ' : ' + e.action + ' → ' + e.target));
        zone.appendChild(p);
      });
      if (d.entrees.length) zone.appendChild(bouton('Voir tout le journal', () => aller('journal'), 'gris'));
    });
    return b;
  }

  // ---------- Joueurs ----------
  const FILTRES = [['tous', 'Tous'], ['enligne', '🟢 En ligne'], ['nouveaux', '🆕 Nouveaux'], ['equipe', '👑 Équipe'], ['bannis', '🚫 Bannis']];
  const TRIS = [['recents', 'Plus récents'], ['riches', '💰 Plus riches'], ['trophees', '🏆 Trophées'], ['record', '🎯 Records'], ['nom', 'A → Z']];

  function vueJoueurs(vue, opts) {
    opts = opts || {};
    let filtre = opts.filtre || 'tous', tri = 'recents', ouvert = opts.cherche || null, utilisateurs = [], animer = true, defiler = !!opts.cherche;
    const saisie = el('input', 'adm-recherche');
    saisie.type = 'search';
    saisie.setAttribute('placeholder', 'Chercher un pseudo…');
    saisie.setAttribute('maxlength', '16');
    saisie.setAttribute('aria-label', 'Chercher un pseudo');
    // sinon le téléphone remplit la recherche avec ton pseudo, et il ne reste que toi dans la liste
    saisie.setAttribute('autocomplete', 'off');
    saisie.setAttribute('name', 'chercher-joueur');
    saisie.value = opts.cherche || '';
    const choixTri = el('select', 'adm-tri');
    choixTri.setAttribute('aria-label', 'Trier les joueurs');
    TRIS.forEach(([v, nom]) => { const o = el('option', '', nom); o.value = v; choixTri.appendChild(o); });
    const outils = el('div', 'adm-barre-outils');
    outils.appendChild(saisie);
    outils.appendChild(choixTri);
    const barreFiltres = el('div', 'adm-filtres');
    const compteur = el('p', 'adm-nombre', '');
    const liste = el('div', 'adm-liste');

    const visibles = () => {
      const semaine = Date.now() - 7 * 86400000;
      const garde = (u) => filtre === 'tous' || (filtre === 'enligne' && u.enLigne) || (filtre === 'nouveaux' && u.inscrit >= semaine) ||
        (filtre === 'equipe' && u.role !== 'joueur') || (filtre === 'bannis' && u.banni);
      const ordre = {
        recents: (a, b) => b.inscrit - a.inscrit,
        riches: (a, b) => b.argent - a.argent,
        trophees: (a, b) => b.trophees - a.trophees,
        record: (a, b) => b.meilleurScore - a.meilleurScore,
        nom: (a, b) => a.pseudo.localeCompare(b.pseudo, 'fr', { sensitivity: 'base' })
      }[tri];
      return utilisateurs.filter(garde).sort(ordre);
    };
    const dessiner = () => {
      liste.textContent = '';
      liste.classList.toggle('anime', animer);
      const l = visibles();
      compteur.textContent = l.length + ' joueur' + (l.length > 1 ? 's' : '') + (l.length !== utilisateurs.length ? ' sur ' + utilisateurs.length : '');
      if (!l.length) {
        const v = el('div', 'adm-vide');
        v.appendChild(el('span', 'gros', '🔍'));
        v.appendChild(document.createTextNode('Aucun joueur ici.'));
        liste.appendChild(v);
        return;
      }
      let cible = null;
      l.forEach((u, i) => {
        const carteJoueur = ligneJoueur(u, rafraichir, ouvert === u.pseudo, (p) => { ouvert = p; });
        carteJoueur.style.setProperty('--i', String(Math.min(i, 14)));
        if (ouvert === u.pseudo) cible = carteJoueur;
        liste.appendChild(carteJoueur);
      });
      if (cible && defiler) { defiler = false; requestAnimationFrame(() => cible.scrollIntoView({ block: 'center', behavior: U.motion ? 'smooth' : 'auto' })); }
    };
    let delai = 0, tour = 0;
    const lancer = async () => {
      const moi = ++tour;
      const d = await appel('GET', '/api/moderation/utilisateurs?q=' + encodeURIComponent(saisie.value.trim()));
      if (moi !== tour || !d) return;
      createur = !!d.createur;
      utilisateurs = d.utilisateurs;
      dessiner();
    };
    const rafraichir = () => { animer = false; return lancer(); };

    FILTRES.forEach(([id, nom]) => {
      const b = el('button', 'adm-filtre' + (id === filtre ? ' on' : ''), nom);
      b.type = 'button';
      b.addEventListener('click', () => {
        filtre = id;
        animer = true;
        barreFiltres.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        dessiner();
      });
      barreFiltres.appendChild(b);
    });
    choixTri.addEventListener('change', () => { tri = choixTri.value; animer = true; dessiner(); });
    saisie.addEventListener('input', () => { clearTimeout(delai); animer = true; delai = setTimeout(lancer, 250); });
    vue.appendChild(outils);
    vue.appendChild(barreFiltres);
    vue.appendChild(compteur);
    vue.appendChild(liste);
    liste.appendChild(el('p', 'muted', 'Chargement…'));
    lancer();
  }

  function ligneJoueur(u, rafraichir, ouvert, noter) {
    const bloc = el('article', 'adm-joueur' + (u.banni ? ' banni' : ''));
    const tete = el('button', 'adm-joueur-tete');
    tete.type = 'button';
    tete.setAttribute('aria-expanded', 'false');
    tete.appendChild(avatar(u));
    const texte = el('span', 'adm-joueur-texte');
    const nom = el('span', 'adm-joueur-nom');
    const lien = el('b');
    lien.appendChild(window.ARCADE.util.pseudo(u.pseudo, u.role));
    nom.appendChild(lien);
    if (u.enLigne) nom.appendChild(el('i', 'point'));
    if (u.role !== 'joueur') nom.appendChild(el('span', 'adm-tag', ROLES[u.role] || u.role));
    if (u.banni) nom.appendChild(el('span', 'adm-tag rouge', 'Banni'));
    if (Date.now() - u.inscrit < 7 * 86400000) nom.appendChild(el('span', 'adm-tag or', 'Nouveau'));
    texte.appendChild(nom);
    texte.appendChild(el('span', 'muted', '🏆 ' + nombre(u.trophees) + '  ·  💰 ' + nombre(u.argent) + '  ·  record ' + nombre(u.meilleurScore)));
    tete.appendChild(texte);
    tete.appendChild(el('span', 'adm-fleche', '›'));
    const detail = el('div', 'adm-detail');
    const dedans = el('div', 'dedans');
    detail.appendChild(dedans);
    let rempli = false;
    const basculer = () => {
      const ouvre = !bloc.classList.contains('ouvert');
      bloc.classList.toggle('ouvert', ouvre);
      tete.setAttribute('aria-expanded', String(ouvre));
      if (noter) noter(ouvre ? u.pseudo : null);
      if (ouvre && !rempli) { rempli = true; actions(dedans, u, rafraichir); }
    };
    tete.addEventListener('click', basculer);
    bloc.appendChild(tete);
    bloc.appendChild(detail);
    if (ouvert) basculer();
    return bloc;
  }

  function actions(zone, u, rafraichir) {
    const admin = dernierRole === 'admin';
    const monPseudo = window.FlappoCompte.pseudo();
    const soi = admin && monPseudo === u.pseudo;       // son propre compte : seulement les cadeaux
    if (u.role === 'admin' && !soi && !createur) { zone.appendChild(el('p', 'muted', 'Seul le créateur du jeu peut modifier un autre admin.')); return; }

    // depuis : le bouton d'où part le geste (une pluie de confettis s'en échappe)
    const agir = async (chemin, corps, reussite, depuis) => {
      const d = await appel('POST', chemin, corps);
      if (!d) return;
      if (soi) {
        await window.FlappoCompte.recompenses();
        if (window.Quetes) window.Quetes.rafraichir();
        if (window.Tresor) window.Tresor.rafraichir();
      }
      message(typeof reussite === 'function' ? reussite(d) : reussite);
      if (depuis) confettis(depuis);
      rafraichir();
    };
    const attente = soi ? '.' : ' (reçu tout de suite s’il joue, sinon à sa prochaine ouverture).';

    if (admin) {
      const infos = el('p', 'adm-infos muted');
      infos.textContent = 'Inscrit le ' + date(u.inscrit) + (u.reseau ? ' · ' + u.reseau + (u.pays ? ' (' + u.pays + ')' : '') : '') +
        (u.code ? ' · code ' + u.code : '') + ' · appareils : ' + u.appareils;
      zone.appendChild(infos);
      zone.appendChild(ligne(bouton('Copier le pseudo', (b) => copier(u.pseudo, b), 'petit gris')));

      // --- Actions rapides : un clic, un cadeau ---
      const rapide = carte('⚡ Actions rapides', 'plate');
      const rangee = (titre, puces) => {
        rapide.appendChild(el('p', 'adm-sous-titre', titre));
        const l = el('div', 'adm-row adm-puces-ligne');
        puces.forEach(([texte, chemin, corps, ok]) => l.appendChild(bouton(texte, (b) => agir(chemin, Object.assign({ pseudo: u.pseudo }, corps), ok, b), 'puce')));
        rapide.appendChild(l);
      };
      const argent = (n) => ['+' + nombre(n), '/api/moderation/argent', { montant: n, mode: 'ajouter' }, '+' + nombre(n) + ' Flappo Money pour ' + u.pseudo + attente];
      rangee('💰 Flappo Money', [argent(1000), argent(10000), argent(100000), argent(1000000)]);
      const trophees = (n) => ['+' + n, '/api/moderation/trophees', { montant: n }, (d) => u.pseudo + ' a maintenant ' + d.trophees + ' trophées.'];
      rangee('🏆 Trophées', [trophees(5), trophees(25), trophees(100)]);
      const tresor = (texte, corps) => [texte, '/api/moderation/tresor', corps, (d) => u.pseudo + ' a maintenant ' + d.gemmes + ' gemmes, ' + d.boites + ' boîte(s) et ' + d.boitesAdmin + ' boîte(s) Admin.'];
      rangee('💎 Gemmes et boîtes', [tresor('+10 💎', { gemmes: 10 }), tresor('+100 💎', { gemmes: 100 }), tresor('+1 🎁', { boites: 1 }), tresor('+5 🎁', { boites: 5 }), tresor('+1 👑 Admin', { boitesAdmin: 1 })]);
      const boost = (texte, type, minutes) => [texte, '/api/moderation/boost', { type: type, minutes: minutes }, texte + ' pour ' + u.pseudo + '.'];
      rangee('✨ Boosts', [boost('Argent × 2 · 30 min', 'argent', 30), boost('Argent × 2 · 2 h', 'argent', 120), boost('Trophées × 2 · 30 min', 'trophees', 30), boost('Trophées × 2 · 2 h', 'trophees', 120)]);
      zone.appendChild(rapide);

      // --- Message privé ---
      if (!soi) {
        const prive = carte('✉️ Message privé', 'plate');
        const texte = champ('S’affiche en grand chez ' + u.pseudo + ' (120 caractères)', { type: 'text', maxlength: '120', autocomplete: 'off', placeholder: 'ex. Bravo pour ton record !' });
        const envoyer = async (b) => {
          const t = texte.input.value.trim();
          if (!t) { message('Écris un message.', true); return; }
          const d = await appel('POST', '/api/moderation/prive', { pseudo: u.pseudo, texte: t });
          if (!d) return;
          message('Message envoyé à ' + u.pseudo + '.');
          texte.input.value = '';
          confettis(b);
        };
        texte.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') envoyer(texte.input); });
        prive.appendChild(texte.wrap);
        prive.appendChild(ligne(bouton('Envoyer le message', envoyer)));
        zone.appendChild(prive);
      }

      // --- Cadeaux sur mesure ---
      const cadeaux = pli('🎁 Cadeaux sur mesure');
      const montant = champ('Flappo Money', { type: 'text', inputmode: 'numeric', maxlength: '10', autocomplete: 'off', placeholder: 'ex. 5000' });
      const donnerArgent = (mode) => {
        const t = montant.input.value.trim();
        if (!/^\d{1,10}$/.test(t)) { message('Montant : un nombre entier, sans espace.', true); return; }
        agir('/api/moderation/argent', { pseudo: u.pseudo, montant: Number(t), mode: mode },
          (mode === 'fixer' ? 'Solde fixé pour ' : 'Argent ajouté pour ') + u.pseudo + attente);
      };
      cadeaux.corps.appendChild(montant.wrap);
      cadeaux.corps.appendChild(ligne(bouton('Ajouter', () => donnerArgent('ajouter')), bouton('Fixer le solde', () => donnerArgent('fixer'), 'gris')));
      const tropheesChamp = champ('Trophées', { type: 'text', inputmode: 'numeric', maxlength: '6', autocomplete: 'off', placeholder: 'ex. 10' });
      cadeaux.corps.appendChild(tropheesChamp.wrap);
      cadeaux.corps.appendChild(ligne(bouton('Donner les trophées', () => {
        const t = tropheesChamp.input.value.trim();
        if (!/^\d{1,6}$/.test(t) || Number(t) < 1 || Number(t) > 100000) { message('Trophées : entre 1 et 100 000.', true); return; }
        agir('/api/moderation/trophees', { pseudo: u.pseudo, montant: Number(t) }, (d) => u.pseudo + ' a maintenant ' + d.trophees + ' trophées.');
      })));
      const gemmes = champ('Gemmes', { type: 'text', inputmode: 'numeric', maxlength: '10', autocomplete: 'off', placeholder: 'ex. 50' });
      const boites = champ('Boîtes à ouvrir', { type: 'text', inputmode: 'numeric', maxlength: '3', autocomplete: 'off', placeholder: 'ex. 3' });
      const boitesAdmin = champ('Boîtes Admin (jamais au hasard, toujours Méga ou mieux)', { type: 'text', inputmode: 'numeric', maxlength: '3', autocomplete: 'off', placeholder: 'ex. 1' });
      cadeaux.corps.appendChild(gemmes.wrap);
      cadeaux.corps.appendChild(boites.wrap);
      cadeaux.corps.appendChild(boitesAdmin.wrap);
      cadeaux.corps.appendChild(ligne(bouton('Donner gemmes et boîtes', () => {
        const g = gemmes.input.value.trim() || '0', b = boites.input.value.trim() || '0', ba = boitesAdmin.input.value.trim() || '0';
        if (!/^\d{1,10}$/.test(g) || !/^\d{1,3}$/.test(b) || !/^\d{1,3}$/.test(ba) || (!Number(g) && !Number(b) && !Number(ba))) { message('Écris un nombre de gemmes ou de boîtes.', true); return; }
        agir('/api/moderation/tresor', { pseudo: u.pseudo, gemmes: Number(g), boites: Number(b), boitesAdmin: Number(ba) },
          (d) => u.pseudo + ' a maintenant ' + d.gemmes + ' gemmes, ' + d.boites + ' boîte(s) et ' + d.boitesAdmin + ' boîte(s) Admin.');
      })));
      const objet = champ('Skin ou objet', {}, 'select');
      remplirObjets(objet.input);
      cadeaux.corps.appendChild(objet.wrap);
      cadeaux.corps.appendChild(ligne(
        bouton('Donner', (b) => agir('/api/moderation/cosmetique', { pseudo: u.pseudo, cle: objet.input.value, mode: 'donner' }, 'Objet donné à ' + u.pseudo + '.', b)),
        bouton('Retirer', () => agir('/api/moderation/cosmetique', { pseudo: u.pseudo, cle: objet.input.value, mode: 'retirer' }, 'Objet retiré à ' + u.pseudo + '.'), 'gris')));
      const garage = champ('Pièces de garage (Bird Climb et Bird Boat)', { type: 'text', inputmode: 'numeric', maxlength: '7', autocomplete: 'off' });
      garage.input.value = '500';
      cadeaux.corps.appendChild(garage.wrap);
      const pieces = (signe) => {
        const n = Number(garage.input.value.trim());
        if (!Number.isInteger(n) || n < 1 || n > 1000000) { message('Écris un nombre de pièces entre 1 et 1 000 000.', true); return; }
        agir('/api/moderation/pieces', { pseudo: u.pseudo, montant: signe * n }, (signe > 0 ? n + ' pièces de garage données à ' : n + ' pièces de garage retirées à ') + u.pseudo + '.');
      };
      cadeaux.corps.appendChild(ligne(bouton('Donner ces pièces', () => pieces(1)), bouton('Retirer', () => pieces(-1), 'gris')));
      const badge = champ('Badge (50 Flappos, 100, 1 000…)', {}, 'select');
      (window.Succes && window.Succes.liste ? window.Succes.liste() : []).forEach((s) => {
        const o = document.createElement('option');
        o.value = s.id;
        o.textContent = s.ico + ' ' + s.nom + ' · ' + s.desc;
        badge.input.appendChild(o);
      });
      badge.input.value = 'f50';
      cadeaux.corps.appendChild(badge.wrap);
      cadeaux.corps.appendChild(ligne(
        bouton('Donner le badge', (b) => agir('/api/moderation/succes', { pseudo: u.pseudo, id: badge.input.value, mode: 'donner' }, 'Badge donné à ' + u.pseudo + '. Il le verra sur son profil.', b)),
        bouton('Retirer', () => agir('/api/moderation/succes', { pseudo: u.pseudo, id: badge.input.value, mode: 'retirer' }, 'Badge retiré à ' + u.pseudo + '.'), 'gris')));
      zone.appendChild(cadeaux.bloc);
    }

    if (soi) return;

    // --- Discussion : faire taire (modérateurs et admin) ---
    if (!(u.role === 'modo' && !admin)) {
      const muet = carte('🔇 Discussion entre joueurs', 'plate');
      muet.appendChild(el('p', 'muted', 'Faire taire ' + u.pseudo + ' pour un temps, ou lui rendre la parole.'));
      const l = el('div', 'adm-row adm-puces-ligne');
      [['10 min', 10], ['1 h', 60], ['24 h', 1440], ['7 jours', 10080], ['Rendre la parole', 0]].forEach(([nom, minutes]) => {
        l.appendChild(bouton(nom, async () => {
          const d = await appel('POST', '/api/discussion/muet', { pseudo: u.pseudo, minutes: minutes });
          if (d) message(minutes ? u.pseudo + ' est muet pour ' + nom + '.' : 'Parole rendue à ' + u.pseudo + '.');
        }, 'puce'));
      });
      muet.appendChild(l);
      zone.appendChild(muet);
    }

    if (admin) {
      // --- Compte ---
      const compte = pli('Compte : rôle, pseudo, mot de passe');
      compte.corps.appendChild(ligne(u.role === 'admin'
        ? bouton('Retirer le rôle admin', () => { if (window.confirm('Retirer le rôle admin à ' + u.pseudo + ' ?')) agir('/api/moderation/role', { pseudo: u.pseudo, role: 'joueur' }, 'Rôle admin retiré.'); }, 'gris')
        : u.role === 'modo'
        ? bouton('Retirer le rôle modo', () => agir('/api/moderation/role', { pseudo: u.pseudo, role: 'joueur' }, 'Rôle retiré.'), 'gris')
        : bouton('Nommer modérateur', () => agir('/api/moderation/role', { pseudo: u.pseudo, role: 'modo' }, u.pseudo + ' est modérateur.'), 'gris'),
      bouton('Autoriser un nouveau compte sur son appareil', () => agir('/api/moderation/appareils/oublier', { pseudo: u.pseudo }, 'Appareil oublié.'), 'gris')));
      const pseudo = champ('Nouveau pseudo', { type: 'text', maxlength: '16', autocomplete: 'off' });
      compte.corps.appendChild(pseudo.wrap);
      compte.corps.appendChild(ligne(bouton('Changer le pseudo', () => agir('/api/moderation/pseudo', { pseudo: u.pseudo, nouveau: pseudo.input.value.trim() }, 'Pseudo changé.'), 'gris')));
      const mdp = champ('Nouveau mot de passe (8 caractères minimum)', { type: 'text', maxlength: '128', autocomplete: 'off' });
      compte.corps.appendChild(mdp.wrap);
      compte.corps.appendChild(ligne(bouton('Changer le mot de passe', () => agir('/api/moderation/mot-de-passe', { pseudo: u.pseudo, motDePasse: mdp.input.value }, 'Mot de passe changé.'), 'gris')));
      zone.appendChild(compte.bloc);

      const save = pli('Sauvegarde du joueur (avancé)');
      save.bloc.addEventListener('toggle', () => { if (save.bloc.open && !save.corps.childNodes.length) sauvegarde(save.corps, u); });
      zone.appendChild(save.bloc);
    }

    // un admin ne se bannit pas et ne se supprime pas : il faut d’abord lui retirer son rôle
    if (u.role === 'admin') return;

    // --- Zone de danger ---
    const danger = carte('Zone de danger', 'plate danger-zone');
    danger.appendChild(ligne(bouton(u.banni ? 'Débannir' : 'Bannir', () => agir('/api/moderation/bannir', { pseudo: u.pseudo, banni: !u.banni },
      (u.banni ? 'Débanni : ' : 'Banni : ') + u.pseudo), u.banni ? 'gris' : 'danger')));
    if (admin) {
      const confirme = champ('Pour supprimer le compte, retape « ' + u.pseudo + ' » (sans retour)', { type: 'text', maxlength: '16', autocomplete: 'off' });
      danger.appendChild(confirme.wrap);
      danger.appendChild(ligne(bouton('Supprimer le compte', () => agir('/api/moderation/supprimer',
        { pseudo: u.pseudo, confirmation: confirme.input.value.trim() }, 'Compte supprimé : ' + u.pseudo), 'danger')));
    }
    zone.appendChild(danger);
  }

  function pli(titre) {
    const bloc = el('details', 'adm-pli');
    bloc.appendChild(el('summary', '', titre));
    const corps = el('div');
    bloc.appendChild(corps);
    return { bloc: bloc, corps: corps };
  }
  function remplirObjets(select) {
    GROUPES.forEach(([kind, label, liste]) => {
      const og = document.createElement('optgroup');
      og.label = label;
      liste.forEach((it) => {
        const o = document.createElement('option');
        o.value = kind + ':' + it.id;
        o.textContent = it.name + ' (' + U.rarityOf(it).name + ')';
        og.appendChild(o);
      });
      select.appendChild(og);
    });
  }

  // Ce qu'un joueur a sur son compte, et de quoi corriger une clé
  async function sauvegarde(zone, u) {
    zone.textContent = 'Chargement…';
    const d = await appel('GET', '/api/moderation/sauvegarde?pseudo=' + encodeURIComponent(u.pseudo));
    zone.textContent = '';
    if (!d) return;
    const donnees = d.donnees || {};
    const lu = (cle, defaut) => {
      try {
        const v = JSON.parse(donnees[cle]);
        return v === null || v === undefined ? defaut : v;
      } catch (e) { return defaut; }
    };
    zone.appendChild(el('p', '', 'Solde ' + nombre(lu('flappo.money', 0)) + ' · record ' + lu('best.flappo', 0) +
      ' · objets ' + [].concat(lu('flappo.owned', [])).length + ' · tout débloqué : ' + (lu('flappo.adminAll', false) ? 'oui' : 'non')));
    zone.appendChild(el('p', 'muted', 'Dernière sauvegarde : ' + date(d.misAJour) + ((d.enAttente || []).length ? ' · ' + d.enAttente.length + ' cadeau(x) en attente' : '')));
    const ecrire = async (cle, valeur, ok) => {
      const r = await appel('POST', '/api/moderation/cle', { pseudo: u.pseudo, cle: cle, valeur: valeur });
      if (!r) return;
      message(ok);
      sauvegarde(zone, u);
    };
    zone.appendChild(ligne(
      bouton('Tout débloquer', () => ecrire('flappo.adminAll', 'true', 'Tout débloqué pour ' + u.pseudo), 'gris'),
      bouton('Remettre les verrous', () => ecrire('flappo.adminAll', 'false', 'Verrous remis.'), 'gris')));
    const best = champ('Meilleur score (Flappo)', { type: 'text', inputmode: 'numeric', maxlength: '10', autocomplete: 'off' });
    zone.appendChild(best.wrap);
    zone.appendChild(ligne(bouton('Fixer le meilleur score', () => {
      const t = best.input.value.trim();
      if (!/^\d{1,9}$/.test(t)) { message('Meilleur score : un nombre entier.', true); return; }
      ecrire('best.flappo', t, 'Meilleur score fixé : ' + t);
    }, 'gris')));
    const cle = champ('Clé (ex. flappo.owned)', { type: 'text', maxlength: '70', autocomplete: 'off' });
    const valeur = champ('Valeur (ex. 1000, true, ["bird:ange"])', { type: 'text', maxlength: '20000', autocomplete: 'off' });
    zone.appendChild(cle.wrap);
    zone.appendChild(valeur.wrap);
    zone.appendChild(ligne(bouton('Écrire la clé', () => {
      if (!/^(flappo|best)\.[A-Za-z0-9_.-]{1,60}$/.test(cle.input.value.trim()) || !valeur.input.value) { message('Clé ou valeur incorrecte.', true); return; }
      ecrire(cle.input.value.trim(), valeur.input.value, 'Clé écrite.');
    }, 'gris')));
    const tout = pli('Toutes les clés (' + Object.keys(donnees).length + ')');
    Object.keys(donnees).sort().forEach((k) => {
      const t = String(donnees[k]);
      tout.corps.appendChild(el('p', 'adm-brut', k + ' = ' + (t.length > 120 ? t.slice(0, 120) + '…' : t)));
    });
    zone.appendChild(tout.bloc);
  }

  // ---------- Codes ----------
  function detailValeur(type, valeur) {
    if (type === 'invitation') return 'un compte';
    if (type === 'argent') return '+' + nombre(valeur) + ' Flappo Money';
    if (type === 'trophees') return '+' + valeur + ' trophées';
    if (type === 'gemmes') return '+' + valeur + ' gemmes';
    if (type === 'boites') return '+' + valeur + ' boîte(s)';
    if (type === 'boites_admin') return '+' + valeur + ' boîte(s) Admin';
    if (type === 'x2_argent' || type === 'x2_trophees') return valeur + ' min';
    const [kind, id] = String(valeur).split(':');
    const g = GROUPES.find((x) => x[0] === kind);
    const it = g && g[2].find((x) => x.id === id);
    return it ? it.name : valeur;
  }

  function vueCodes(vue) {
    const creer = carte('Créer des codes', 'adm-wide');
    const type = champ('Ce que donne le code', {}, 'select');
    Object.keys(TYPES).forEach((k) => {
      const o = document.createElement('option');
      o.value = k;
      o.textContent = TYPES[k];
      type.input.appendChild(o);
    });
    type.input.value = 'argent';
    const zoneValeur = el('div');
    let valeur = null;
    const majValeur = () => {
      zoneValeur.textContent = '';
      const t = type.input.value;
      if (t === 'invitation') { valeur = null; return; }
      if (t === 'cosmetique') {
        valeur = champ('Skin ou objet', {}, 'select');
        remplirObjets(valeur.input);
      } else {
        const libelle = { argent: 'Montant de Flappo Money', trophees: 'Nombre de trophées', gemmes: 'Nombre de gemmes', boites: 'Nombre de boîtes' }[t] || 'Durée du × 2 (minutes)';
        valeur = champ(libelle, { type: 'text', inputmode: 'numeric', maxlength: '7', autocomplete: 'off' });
        valeur.input.value = { argent: '1000', trophees: '5', gemmes: '20', boites: '2' }[t] || '30';
      }
      zoneValeur.appendChild(valeur.wrap);
    };
    type.input.addEventListener('change', majValeur);
    const qui = champ('Qui peut l’utiliser ?', {}, 'select');
    [['premiers', 'Les premiers seulement (le premier qui l’entre gagne)'], ['tous', 'Tout le monde (une fois par compte)']].forEach(([v, t]) => {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = t;
      qui.input.appendChild(o);
    });
    const usages = champ('Utilisable combien de fois ? (1 à 100)', { type: 'text', inputmode: 'numeric', maxlength: '3', autocomplete: 'off' });
    usages.input.value = '1';
    qui.input.addEventListener('change', () => usages.wrap.classList.toggle('hidden', qui.input.value === 'tous'));
    const nb = champ('Combien de codes ? (1 à 30)', { type: 'text', inputmode: 'numeric', maxlength: '2', autocomplete: 'off' });
    nb.input.value = '1';
    const sortie = el('div', 'adm-liste');
    creer.appendChild(type.wrap);
    creer.appendChild(zoneValeur);
    creer.appendChild(qui.wrap);
    creer.appendChild(usages.wrap);
    creer.appendChild(nb.wrap);
    creer.appendChild(ligne(bouton('Créer', async (b) => {
      b.disabled = true;
      const d = await appel('POST', '/api/moderation/codes', {
        type: type.input.value, valeur: valeur ? valeur.input.value : '', usages: Number(usages.input.value), nombre: Number(nb.input.value), tous: qui.input.value === 'tous'
      });
      b.disabled = false;
      if (!d) return;
      message(d.codes.length + ' code(s) créé(s).');
      sortie.textContent = '';
      d.codes.forEach((c) => sortie.appendChild(ligneCode(c)));
      if (d.codes.length > 1) sortie.appendChild(bouton('Copier tous', (x) => copier(d.codes.join('\n'), x), 'gris'));
      charger();
    })));
    creer.appendChild(sortie);
    majValeur();
    vue.appendChild(creer);

    const liste = carte('Tous les codes', 'adm-wide');
    const filtres = el('div', 'adm-filtres');
    const zone = el('div', 'adm-liste');
    let filtre = 'libres', codes = [];
    const dessiner = () => {
      zone.textContent = '';
      const libres = (c) => c.actif && c.usages < c.usages_max;
      const vus = codes.filter((c) => filtre === 'tous' || (filtre === 'libres' ? libres(c) : !libres(c)));
      if (!vus.length) zone.appendChild(el('p', 'muted', 'Aucun code ici.'));
      vus.forEach((c) => {
        const pourTous = c.usages_max >= 1000000;
        const l = ligneCode(c.code, TYPES[c.type] + ' · ' + detailValeur(c.type, c.valeur) + ' · ' + (pourTous ? 'tout le monde (' + c.usages + ' ont pris)' : c.usages + '/' + c.usages_max + (c.par ? ' · ' + c.par : '')) + (c.actif ? '' : ' · coupé'));
        if (!libres(c)) l.classList.add('pris');
        if (!pourTous && c.type !== 'invitation') {
          l.appendChild(bouton('Ouvrir à tous', async () => {
            if (await appel('POST', '/api/moderation/codes/etat', { code: c.code, ouvrir: 'tous' })) { message('Code ouvert : chaque compte peut l’utiliser une fois.'); charger(); }
          }, 'petit'));
        }
        l.appendChild(bouton(c.actif ? 'Couper' : 'Réactiver', async () => {
          if (await appel('POST', '/api/moderation/codes/etat', { code: c.code, actif: !c.actif })) charger();
        }, 'petit gris'));
        zone.appendChild(l);
      });
    };
    for (const [id, nom] of [['libres', 'Libres'], ['finis', 'Utilisés ou coupés'], ['tous', 'Tous']]) {
      const b = el('button', 'adm-filtre' + (id === filtre ? ' on' : ''), nom);
      b.type = 'button';
      b.addEventListener('click', () => {
        filtre = id;
        filtres.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        dessiner();
      });
      filtres.appendChild(b);
    }
    const charger = async () => {
      const d = await appel('GET', '/api/moderation/codes');
      if (!d) return;
      codes = d.codes;
      dessiner();
    };
    liste.appendChild(filtres);
    liste.appendChild(zone);
    vue.appendChild(liste);
    charger();
  }

  // ---------- Sécurité ----------
  async function vueSecurite(vue) {
    vue.appendChild(el('p', 'muted', 'Chargement…'));
    const d = await appel('GET', '/api/moderation/reglages');
    vue.textContent = '';
    if (!d) return;

    const reglage = (titre, explication, cle, choix, actuel) => {
      const c = carte(titre, 'adm-wide');
      c.appendChild(el('p', 'muted', explication));
      const groupe = el('div', 'adm-segments');
      choix.forEach(([val, nom]) => {
        const b = el('button', val === actuel ? 'on' : '', nom);
        b.type = 'button';
        b.addEventListener('click', async () => {
          const r = await appel('POST', '/api/moderation/reglages', { cle: cle, valeur: val });
          if (!r) return;
          groupe.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
          message('Réglage enregistré.');
        });
        groupe.appendChild(b);
      });
      c.appendChild(groupe);
      return c;
    };
    const g = d.reglages;
    vue.appendChild(reglage('Qui peut créer un compte ?', 'Le vrai verrou : avec « Sur invitation », changer de Wi-Fi, de DNS ou de VPN ne sert à rien sans un code que toi seul fabriques.',
      'inscriptions', [['code', 'Sur invitation'], ['ouvertes', 'Tout le monde'], ['fermees', 'Personne']], g.inscriptions));
    vue.appendChild(reglage('VPN et relais', 'Refuse l’inscription à travers un VPN, Cloudflare WARP, Tor ou un serveur loué.',
      'vpn', [['bloque', 'Refusés'], ['autorise', 'Autorisés']], g.vpn));
    vue.appendChild(reglage('Comptes par appareil', 'Un téléphone ou un PC ne peut créer qu’un seul compte, même après suppression.',
      'appareil', [['un', 'Un seul'], ['libre', 'Plusieurs']], g.appareil));

    vue.appendChild(el('p', 'adm-fixe', 'Toujours actifs : 5 essais de mot de passe puis 15 minutes d’attente, 20 nouveaux comptes par jour au maximum, gains limités à 50 000 le premier jour, toutes les règles vérifiées par le serveur.'));

    const adresses = carte('Adresses bloquées', 'adm-wide');
    const zone = el('div', 'adm-liste');
    const charger = async () => {
      const r = await appel('GET', '/api/moderation/adresses');
      if (!r) return;
      zone.textContent = '';
      if (!r.adresses.length) zone.appendChild(el('p', 'muted', 'Aucune adresse bloquée.'));
      r.adresses.forEach((a) => {
        const l = el('div', 'adm-code');
        l.appendChild(el('code', '', a.ip));
        l.appendChild(el('span', 'muted', a.motif));
        l.appendChild(bouton('Débloquer', async () => {
          if (await appel('POST', '/api/moderation/adresses', { ip: a.ip, action: 'retirer' })) charger();
        }, 'petit gris'));
        zone.appendChild(l);
      });
    };
    const ip = champ('Ajouter une adresse IP', { type: 'text', maxlength: '50', autocomplete: 'off', placeholder: 'ex. 203.0.113.7' });
    adresses.appendChild(zone);
    adresses.appendChild(ip.wrap);
    adresses.appendChild(ligne(bouton('Bloquer', async () => {
      if (await appel('POST', '/api/moderation/adresses', { ip: ip.input.value.trim(), motif: 'ajoutée depuis le panneau' })) { ip.input.value = ''; charger(); }
    }, 'danger')));
    vue.appendChild(adresses);
    charger();
  }

  // ---------- Journal ----------
  function vueJournal(vue) {
    const c = carte('📜 Journal des actions', 'adm-wide');
    const filtre = el('input', 'adm-recherche');
    filtre.type = 'search';
    filtre.setAttribute('placeholder', 'Filtrer : un pseudo, « argent », « bannir »…');
    filtre.setAttribute('autocomplete', 'off');
    filtre.setAttribute('name', 'filtrer-journal');
    filtre.setAttribute('aria-label', 'Filtrer le journal');
    const zone = el('div', 'adm-liste adm-journal');
    c.appendChild(filtre);
    c.appendChild(zone);
    vue.appendChild(c);
    let entrees = null;
    const dessiner = () => {
      zone.textContent = '';
      if (!entrees) return;
      const q = filtre.value.trim().toLowerCase();
      const l = entrees.filter((e) => !q || (e.actor + ' ' + e.action + ' ' + e.target).toLowerCase().indexOf(q) >= 0);
      if (!l.length) zone.appendChild(el('p', 'muted', entrees.length ? 'Rien ne correspond.' : 'Rien pour l’instant.'));
      l.slice(0, 100).forEach((e) => {
        const p = el('p', 'adm-notif');
        p.appendChild(el('span', 'muted', date(e.created_at)));
        p.appendChild(el('span', '', e.actor + ' : ' + e.action + ' → ' + e.target));
        zone.appendChild(p);
      });
    };
    filtre.addEventListener('input', dessiner);
    appel('GET', '/api/moderation/journal').then((d) => {
      if (!d) return;
      entrees = d.entrees;
      dessiner();
    });
  }

  // ---------- Cadeau pour tout le monde ----------
  // [clé du serveur, icône, nom, quantités toutes prêtes, maximum, unité]
  const CADEAUX = [
    ['argent', '💰', 'Flappo Money', [1000, 10000, 100000, 1000000], 10000000, ''],
    ['trophees', '🏆', 'Trophées', [5, 10, 50, 100], 10000, ''],
    ['gemmes', '💎', 'Gemmes', [10, 50, 100, 500], 10000, ''],
    ['boites', '🎁', 'Boîtes à ouvrir', [1, 3, 5, 10], 50, ''],
    ['boitesAdmin', '👑', 'Boîtes Admin', [1, 2, 3, 5], 10, ''],
    ['boost', '✨', 'Argent × 2', [15, 30, 60, 120], 1440, ' min'],
    ['boostTrophees', '🏅', 'Trophées × 2', [15, 30, 60, 120], 1440, ' min'],
    ['cosmetique', '🎨', 'Skin ou objet', null, 1, '']
  ];
  const QUI = [['tous', '👥 Tous les joueurs'], ['actifs', '🔥 Vus cette semaine'], ['connectes', '🟢 En ligne']];
  const NOMS_QUI = { tous: 'tous les joueurs', actifs: 'les joueurs vus cette semaine', connectes: 'les joueurs en ligne' };
  function libelleCadeau(quoi, n) {
    return {
      argent: '+' + nombre(n) + ' Flappo Money', trophees: '+' + nombre(n) + ' trophée' + (n > 1 ? 's' : ''), gemmes: '+' + nombre(n) + ' gemme' + (n > 1 ? 's' : ''),
      boites: '+' + nombre(n) + ' boîte' + (n > 1 ? 's' : '') + ' à ouvrir', boitesAdmin: '+' + nombre(n) + ' boîte' + (n > 1 ? 's' : '') + ' Admin',
      boost: 'argent × 2 pendant ' + nombre(n) + ' min', boostTrophees: 'trophées × 2 pendant ' + nombre(n) + ' min'
    }[quoi] || '';
  }

  function cadeauTous() {
    const c = carte('🎁 Cadeau pour tout le monde', 'adm-wide adm-cadeau');
    c.appendChild(el('p', 'muted', 'Un seul geste, et tous les joueurs reçoivent le cadeau. Ceux qui ne sont pas en ligne le trouvent à leur prochaine ouverture du jeu.'));
    let qui = 'tous', choix = CADEAUX[0], valeur = CADEAUX[0][3][1];
    let champValeur = null, selectObjet = null;

    // 1. Qui reçoit
    c.appendChild(el('h4', 'adm-etape', '1 · Qui reçoit ?'));
    const segQui = el('div', 'adm-segments');
    const combien = el('p', 'adm-combien', '');
    const compterJoueurs = async () => {
      combien.textContent = '…';
      const d = await appel('POST', '/api/moderation/tous', { qui: qui, quoi: 'argent', valeur: 1, apercu: true });
      combien.textContent = d ? '≈ ' + d.joueurs + ' joueur' + (d.joueurs > 1 ? 's' : '') + ' recevront le cadeau' : '';
    };
    QUI.forEach(([id, nom]) => {
      const b = el('button', id === qui ? 'on' : '', nom);
      b.type = 'button';
      b.addEventListener('click', () => {
        qui = id;
        segQui.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        zoneConfirme.textContent = '';
        compterJoueurs();
      });
      segQui.appendChild(b);
    });
    c.appendChild(segQui);
    c.appendChild(combien);

    // 2. Quoi
    c.appendChild(el('h4', 'adm-etape', '2 · Quel cadeau ?'));
    const tuiles = el('div', 'adm-quoi-liste');
    CADEAUX.forEach((cadeau) => {
      const b = el('button', 'adm-quoi' + (cadeau === choix ? ' on' : ''));
      b.type = 'button';
      b.appendChild(el('span', 'gros', cadeau[1]));
      b.appendChild(el('span', '', cadeau[2]));
      b.addEventListener('click', () => {
        choix = cadeau;
        valeur = cadeau[3] ? cadeau[3][1] : 1;
        tuiles.querySelectorAll('.adm-quoi').forEach((x) => x.classList.toggle('on', x === b));
        zoneConfirme.textContent = '';
        majValeur();
      });
      tuiles.appendChild(b);
    });
    c.appendChild(tuiles);

    // 3. Combien
    c.appendChild(el('h4', 'adm-etape', '3 · Combien ?'));
    const zoneValeur = el('div');
    const majValeur = () => {
      zoneValeur.textContent = '';
      champValeur = selectObjet = null;
      if (choix[0] === 'cosmetique') {
        const s = champ('Skin ou objet à offrir', {}, 'select');
        remplirObjets(s.input);
        selectObjet = s.input;
        zoneValeur.appendChild(s.wrap);
        return;
      }
      const saisie = champ('Ou une autre quantité (maximum ' + nombre(choix[4]) + ')', { type: 'text', inputmode: 'numeric', maxlength: '9', autocomplete: 'off' });
      saisie.input.value = String(valeur);
      const rang = el('div', 'adm-row adm-puces-ligne');
      const boutons = [];
      choix[3].forEach((v) => {
        const b = bouton(choix[5] ? v + choix[5] : '+' + nombre(v), () => {
          valeur = v;
          saisie.input.value = String(v);
          boutons.forEach((x) => x.classList.toggle('on', x === b));
        }, 'puce' + (v === valeur ? ' on' : ''));
        boutons.push(b);
        rang.appendChild(b);
      });
      saisie.input.addEventListener('input', () => {
        valeur = Number(saisie.input.value.replace(/\D/g, '')) || 0;
        boutons.forEach((x) => x.classList.remove('on'));
      });
      champValeur = saisie.input;
      zoneValeur.appendChild(rang);
      zoneValeur.appendChild(saisie.wrap);
    };
    c.appendChild(zoneValeur);
    majValeur();

    // 4. Envoyer : un récapitulatif d'abord, pour ne pas se tromper
    const caseAnnonce = el('label', 'adm-case');
    const cb = el('input');
    cb.type = 'checkbox';
    cb.checked = true;
    caseAnnonce.appendChild(cb);
    caseAnnonce.appendChild(el('span', '', 'Afficher « CADEAU POUR TOUT LE MONDE ! » en grand à l’écran des joueurs'));
    c.appendChild(caseAnnonce);
    const zoneConfirme = el('div');
    const dernier = el('p', 'muted', '');
    const envoyer = bouton('🎁 Envoyer à tout le monde', async (b) => {
      zoneConfirme.textContent = '';
      let n = 1, cle = '', nomObjet = '';
      if (choix[0] === 'cosmetique') {
        cle = selectObjet.value;
        nomObjet = selectObjet.options[selectObjet.selectedIndex].textContent;
      } else {
        n = Math.floor(Number(valeur));
        if (!Number.isFinite(n) || n < 1 || n > choix[4]) { message('Quantité : entre 1 et ' + nombre(choix[4]) + '.', true); return; }
      }
      const corps = { qui: qui, quoi: choix[0], valeur: n, cle: cle, annoncer: cb.checked };
      b.disabled = true;
      const apercu = await appel('POST', '/api/moderation/tous', Object.assign({ apercu: true }, corps));
      b.disabled = false;
      if (!apercu) return;
      if (!apercu.joueurs) { message('Personne à servir pour le moment.', true); return; }
      const boite = el('div', 'adm-confirme');
      const phrase = el('p');
      phrase.appendChild(document.createTextNode('Tu vas donner '));
      phrase.appendChild(el('strong', '', choix[0] === 'cosmetique' ? nomObjet : libelleCadeau(choix[0], n)));
      phrase.appendChild(document.createTextNode(' à '));
      phrase.appendChild(el('strong', '', apercu.joueurs + ' joueur' + (apercu.joueurs > 1 ? 's' : '')));
      phrase.appendChild(document.createTextNode(' (' + NOMS_QUI[qui] + '). Tu es sûr ?'));
      boite.appendChild(phrase);
      boite.appendChild(ligne(
        bouton('✅ Oui, envoyer', async (oui) => {
          oui.disabled = true;
          const r = await appel('POST', '/api/moderation/tous', corps);
          oui.disabled = false;
          if (!r) return;
          message('🎁 Cadeau envoyé à ' + r.joueurs + ' joueur' + (r.joueurs > 1 ? 's' : '') + ' !');
          confettis(envoyer);
          zoneConfirme.textContent = '';
          dernier.textContent = 'Dernier envoi : ' + (choix[0] === 'cosmetique' ? nomObjet : libelleCadeau(choix[0], n)) + ' → ' + r.joueurs + ' joueur(s), à ' +
            new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + '.';
          if (window.Evenement) window.Evenement.rafraichir();
        }),
        bouton('Annuler', () => { zoneConfirme.textContent = ''; }, 'gris')));
      zoneConfirme.appendChild(boite);
      boite.scrollIntoView({ block: 'nearest', behavior: U.motion ? 'smooth' : 'auto' });
    }, 'gros wide');
    c.appendChild(envoyer);
    c.appendChild(zoneConfirme);
    c.appendChild(dernier);
    compterJoueurs();
    return c;
  }

  // Un bouton qui demande une deuxième touche avant d'agir (pas de fenêtre du navigateur)
  function avecConfirmation(b, action) {
    const texte = b.querySelector('.sous') || b;
    const avant = texte.textContent;
    let minuteur = 0;
    const calmer = () => { minuteur = 0; b.classList.remove('attend'); texte.textContent = avant; };
    b.addEventListener('click', async () => {
      if (!minuteur) {
        b.classList.add('attend');
        texte.textContent = 'Touche encore pour confirmer';
        minuteur = setTimeout(calmer, 3500);
        return;
      }
      clearTimeout(minuteur);
      calmer();
      b.disabled = true;
      await action(b);
      b.disabled = false;
    });
  }

  // Des pluies toutes prêtes pour les joueurs en ligne (deux touches : la première arme, la deuxième envoie)
  function pluiesExpress() {
    const c = carte('🌧️ Pluies express', 'adm-wide');
    c.appendChild(el('p', 'muted', 'Un cadeau tout de suite pour les joueurs qui sont en ligne. Touche une quantité, puis touche encore pour confirmer.'));
    const pluies = [
      ['💰 Pluie d’argent', 'argent', [5000, 20000, 100000], 'PLUIE D’ARGENT !'],
      ['💎 Pluie de gemmes', 'gemmes', [10, 50, 200], 'PLUIE DE GEMMES !'],
      ['🏆 Pluie de trophées', 'trophees', [5, 25, 100], 'PLUIE DE TROPHÉES !'],
      ['✨ Argent × 2 pour tous', 'boost', [15, 30, 60], 'ARGENT × 2 POUR TOUS !']
    ];
    pluies.forEach(([titre, quoi, valeurs, bandeau]) => {
      c.appendChild(el('p', 'adm-sous-titre', titre));
      const rang = el('div', 'adm-row adm-puces-ligne');
      valeurs.forEach((n) => {
        const b = bouton(quoi === 'boost' ? n + ' min' : '+' + nombre(n), () => {}, 'puce');
        avecConfirmation(b, async () => {
          const r = await appel('POST', '/api/moderation/tous', { qui: 'connectes', quoi: quoi, valeur: n, annoncer: true, texte: bandeau });
          if (!r) return;
          message(titre.replace(/^\S+\s/, '') + ' : ' + r.joueurs + ' joueur' + (r.joueurs > 1 ? 's' : '') + ' servi' + (r.joueurs > 1 ? 's' : '') + '.');
          confettis(b);
          if (window.Evenement) window.Evenement.rafraichir();
        });
        rang.appendChild(b);
      });
      c.appendChild(rang);
    });
    return c;
  }

  // ---------- Admin Abuse ----------
  function duree(ms) {
    const min = Math.max(0, Math.round(ms / 60000));
    const j = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
    if (j > 0) return j + ' j ' + h + ' h';
    if (h > 0) return h + ' h ' + String(m).padStart(2, '0');
    return m + ' min';
  }
  // ---------- Admin Abuse : l'état en direct, le planning (programmes à phases), le samedi, le lancement rapide ----------
  // Les heures du panneau sont toujours à l'heure de Paris (le serveur convertit).
  const FACTEURS = [['chance', 'Chance', 20], ['argent', 'Argent', 50], ['trophees', 'Trophées', 50], ['gemmes', 'Gemmes', 50]];
  function parisChamp(ms) {
    const p = {};
    for (const x of new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(ms))) p[x.type] = x.value;
    return p.year + '-' + p.month + '-' + p.day + 'T' + (p.hour === '24' ? '00' : p.hour) + ':' + p.minute;
  }
  const jourHeure = (ms) => new Date(ms).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
  // « Tout × 20 » quand les quatre sont pareils, sinon chacun
  function resumePhase(p) {
    const v = FACTEURS.map((f) => p[f[0]] || 1);
    return v.every((x) => x === v[0]) ? 'Tout × ' + v[0] : FACTEURS.map((f, i) => f[1] + ' × ' + v[i]).join(' · ');
  }
  function puces(parent, p) {
    const v = FACTEURS.map((f) => p[f[0]] || 1);
    const liste = v.every((x) => x === v[0]) ? [['Tout × ' + v[0], v[0]]] : FACTEURS.map((f, i) => [f[1] + ' × ' + v[i], v[i]]);
    liste.forEach(([texte, n]) => parent.appendChild(el('span', 'adm-puce' + (n >= 10 ? ' fort' : n >= 2 ? ' moyen' : ''), texte)));
  }

  function vueEvenement(racine, opts) {
    opts = opts || {};
    // quatre groupes : on n'en voit qu'un à la fois
    const groupes = {};
    const barreGroupes = el('div', 'adm-groupes');
    const boutonsGroupes = {};
    const choisirGroupe = (id) => {
      Object.keys(groupes).forEach((k) => {
        groupes[k].classList.toggle('hidden', k !== id);
        boutonsGroupes[k].classList.toggle('on', k === id);
      });
    };
    [['direct', '⚡ En direct'], ['cadeaux', '🎁 Cadeaux'], ['planning', '📅 Planning'], ['ambiance', '🎄 Ambiance']].forEach(([id, nom]) => {
      const b = el('button', '', nom);
      b.type = 'button';
      if (id === 'cadeaux') b.appendChild(el('span', 'neuf', 'NOUVEAU'));
      b.addEventListener('click', () => choisirGroupe(id));
      boutonsGroupes[id] = b;
      barreGroupes.appendChild(b);
      groupes[id] = el('div', 'adm-groupe hidden');
    });
    racine.appendChild(barreGroupes);
    Object.keys(groupes).forEach((k) => racine.appendChild(groupes[k]));
    const vue = groupes.direct;       // le direct, le samedi et le lancement rapide
    choisirGroupe(groupes[opts.groupe] ? opts.groupe : 'direct');
    let donnees = null, recu = 0, programmes = [];
    const maintenantSrv = () => (donnees ? donnees.serveur + (Date.now() - recu) : Date.now());

    // ===== 1. En direct =====
    const c = carte('Admin Abuse en direct', 'adm-wide adm-evt');
    const scene = el('canvas', 'adm-evt-scene');
    scene.width = 600;
    scene.height = 200;
    c.appendChild(scene);
    const statut = el('p', 'adm-evt-statut', 'Chargement…');
    const lesPuces = el('div', 'adm-puces');
    const barre = el('div', 'adm-barre hidden');
    const compteur = el('p', 'muted', '');
    [statut, lesPuces, barre, compteur].forEach((x) => c.appendChild(x));
    const oiseaux = A.BIRDS.filter((b) => b.need === 'event');
    const g = scene.getContext('2d');
    const debutScene = performance.now();
    const animer = (ms) => {
      if (!scene.isConnected && ms > debutScene + 500) return;
      g.clearRect(0, 0, scene.width, scene.height);
      oiseaux.forEach((b, i) => {
        const t = ms / 1000 + i * 0.7;
        U.drawBird(g, { x: 600 * (i + 1) / (oiseaux.length + 1), y: 128 + Math.sin(t * 4) * 12, r: 30, bird: b, acc: 'aucun', flap: Math.sin(t * 14), t: t, vy: Math.cos(t * 4) * 320 });
      });
      requestAnimationFrame(animer);
    };
    requestAnimationFrame(animer);

    const afficher = () => {
      if (!donnees) return;
      const ms = maintenantSrv();
      lesPuces.textContent = '';
      barre.textContent = '';
      barre.classList.add('hidden');
      if (donnees.aucun) {
        statut.textContent = '⚪ Aucun Admin Abuse prévu';
        compteur.textContent = 'Crée un programme dans le planning ci-dessous, ou lance un Admin Abuse tout de suite.';
        return;
      }
      puces(lesPuces, donnees);
      if (donnees.actif) {
        statut.textContent = '🟢 ' + donnees.nom + ' en cours' + (donnees.force === 'lancer' ? ' (lancé par toi)' : '');
        let t = 'Encore ' + duree(donnees.fin - ms) + ' · fin ' + jourHeure(donnees.fin);
        const suivante = (donnees.phases || []).find((p) => p.debut > ms);
        if (suivante) t += ' · prochaine phase (' + resumePhase(suivante) + ') ' + jourHeure(suivante.debut) + ', dans ' + duree(suivante.debut - ms);
        compteur.textContent = t;
      } else {
        statut.textContent = donnees.force === 'arreter' ? '⏸️ Arrêté par toi' : '⚪ Pas en cours';
        compteur.textContent = 'Prochain : ' + donnees.nom + ' — ' + jourHeure(donnees.debut) + ' (dans ' + duree(donnees.debut - ms) + ').';
      }
      if (donnees.phases && donnees.phases.length > 1) {
        barre.classList.remove('hidden');
        const total = donnees.fin - donnees.debut;
        donnees.phases.forEach((p) => {
          const s = el('div', 'seg' + ((p.chance >= 10 || p.argent >= 10) ? ' fort' : ' moyen'), resumePhase(p).replace('Tout ', ''));
          s.style.width = ((p.fin - p.debut) / total * 100) + '%';
          s.title = jourHeure(p.debut) + ' → ' + jourHeure(p.fin);
          barre.appendChild(s);
        });
        if (donnees.actif) {
          const m = el('div', 'maintenant');
          m.style.left = Math.min(99.5, Math.max(0, (ms - donnees.debut) / total * 100)) + '%';
          barre.appendChild(m);
        }
      }
    };
    const charger = async () => {
      const d = await appel('GET', '/api/evenement');
      if (!d) return;
      donnees = d;
      recu = Date.now();
      afficher();
      marquer();
      dessinerListe();
    };
    const agir = async (corps, texte) => {
      const d = await appel('POST', '/api/moderation/evenement', corps);
      if (!d) return false;
      message(typeof texte === 'function' ? texte(d) : texte);
      if (window.Evenement) window.Evenement.rafraichir();
      charger();
      return true;
    };
    c.appendChild(ligne(
      bouton('Arrêter maintenant', () => agir({ action: 'arreter' }, 'Admin Abuse arrêté.'), 'danger'),
      bouton('Annuler l’arrêt / le lancement', () => agir({ action: 'auto' }, 'Retour au planning.'), 'gris')));
    vue.appendChild(c);

    // ===== 2. Le planning =====
    const planning = carte('Planning des Admin Abuse', 'adm-wide');
    planning.appendChild(el('p', 'muted', 'Un programme = une période, découpée en phases. Chaque phase fixe les multiplicateurs (chance, argent, trophées, gemmes) ' +
      'jusqu’à la phase suivante. Un programme passe avant le samedi. Les skins Père Noël et Lutin sortent des boîtes et de la roue pendant tout Admin Abuse.'));
    const liste = el('div', 'adm-progs');
    const editeur = el('div', 'adm-editeur-zone');
    planning.appendChild(liste);
    planning.appendChild(editeur);

    const versChamps = (p) => ({
      id: p.id, nom: p.nom, fete: p.fete || '', concours: !!p.concours, debut: parisChamp(p.debut), fin: parisChamp(p.fin),
      phases: p.phases.map((ph) => Object.assign({}, ph, { debut: parisChamp(ph.debut) }))
    });
    const jourSuivant = (jour) => { const t = new Date(jour + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };
    // Un programme « 36 heures : × 2 puis × 20 à minuit » qui commence à la prochaine heure pile
    const modeleDouble = () => {
      const debut = parisChamp(Date.now() + 3600000).slice(0, 13) + ':00';
      const fin = new Date(debut + ':00Z');
      fin.setUTCHours(fin.getUTCHours() + 36);
      const tout = (n) => ({ chance: n, argent: n, trophees: n, gemmes: n });
      return { nom: 'Admin Abuse', fete: '', debut: debut, fin: fin.toISOString().slice(0, 16),
        phases: [Object.assign({ debut: debut }, tout(2)), Object.assign({ debut: jourSuivant(debut.slice(0, 10)) + 'T00:00' }, tout(20))] };
    };

    function ouvrirEditeur(p) {
      editeur.textContent = '';
      const f = el('div', 'adm-editeur');
      f.appendChild(el('h4', '', p.id ? 'Modifier « ' + p.nom + ' »' : 'Nouveau programme'));
      const nom = champ('Nom', { type: 'text', maxlength: '40', value: p.nom, autocomplete: 'off' });
      const debut = champ('Début (heure de Paris)', { type: 'datetime-local', value: p.debut });
      const fin = champ('Fin (heure de Paris)', { type: 'datetime-local', value: p.fin });
      const decor = champ('Décor', {}, 'select');
      [['', 'Pas de décor imposé'], ['noel', '🎄 Noël'], ['nouvelan', '🎆 Nouvel An'], ['halloween', '🎃 Halloween']].forEach(([v, t]) => {
        const o = el('option', '', t);
        o.value = v;
        decor.input.appendChild(o);
      });
      decor.input.value = p.fete || '';
      f.appendChild(ligne(nom.wrap, debut.wrap, fin.wrap, decor.wrap));
      const caseConcours = el('label', 'adm-case');
      const cb = el('input');
      cb.type = 'checkbox';
      cb.checked = !!p.concours;
      caseConcours.appendChild(cb);
      caseConcours.appendChild(el('span', '', '🏆 Concours au score : le meilleur score à Flappo pendant le programme donne une chance de gagner le Lutin et le Père Noël (tirage automatique à la fin)'));
      f.appendChild(caseConcours);
      f.appendChild(el('h4', '', 'Les phases'));
      f.appendChild(el('p', 'muted', 'La première phase commence au début du programme. Pour changer les multiplicateurs à un moment précis (par exemple à minuit), ajoute une phase.'));
      const zonePhases = el('div', 'adm-phases');
      const phases = [];
      const ajouterPhase = (ph) => {
        const bloc = el('div', 'adm-phase');
        const d = champ('À partir de (heure de Paris)', { type: 'datetime-local', value: ph.debut });
        const v = FACTEURS.map((x) => x[0]).map((k) => ph[k] || 1);
        const tout = champ('Tout ×', { type: 'number', min: '1', max: '50', value: v.every((x) => x === v[0]) ? String(v[0]) : '' });
        tout.input.classList.add('adm-mini');
        const entrees = {};
        const rang = el('div', 'adm-row');
        rang.appendChild(d.wrap);
        rang.appendChild(tout.wrap);
        FACTEURS.forEach(([cle, titre, max]) => {
          const x = champ(titre + ' ×', { type: 'number', min: '1', max: String(max), value: String(ph[cle] || 1) });
          x.input.classList.add('adm-mini');
          entrees[cle] = x.input;
          rang.appendChild(x.wrap);
        });
        tout.input.addEventListener('input', () => {
          const n = Math.floor(Number(tout.input.value)) || 1;
          FACTEURS.forEach(([cle,, max]) => { entrees[cle].value = String(Math.min(max, Math.max(1, n))); });
        });
        const rec = { d: d.input, entrees: entrees };
        const retirer = bouton('Retirer', () => { bloc.remove(); phases.splice(phases.indexOf(rec), 1); }, 'gris petit');
        bloc.appendChild(rang);
        bloc.appendChild(retirer);
        phases.push(rec);
        zonePhases.appendChild(bloc);
      };
      p.phases.forEach(ajouterPhase);
      f.appendChild(zonePhases);
      f.appendChild(ligne(bouton('➕ Ajouter une phase', () => ajouterPhase({ debut: fin.input.value || debut.input.value, chance: 2, argent: 2, trophees: 2, gemmes: 2 }), 'gris')));
      const enregistrer = async () => {
        if (!nom.input.value.trim()) { message('Donne un nom au programme.', true); return; }
        if (!debut.input.value || !fin.input.value) { message('Choisis le début et la fin.', true); return; }
        if (!phases.length) { message('Garde au moins une phase.', true); return; }
        const corps = {
          action: p.id ? 'modifier' : 'creer', id: p.id, nom: nom.input.value, debut: debut.input.value, fin: fin.input.value, fete: decor.input.value, concours: cb.checked,
          phases: phases.map((r) => ({ debut: r.d.value || debut.input.value, chance: Number(r.entrees.chance.value), argent: Number(r.entrees.argent.value), trophees: Number(r.entrees.trophees.value), gemmes: Number(r.entrees.gemmes.value) }))
        };
        const d = await appel('POST', '/api/moderation/programmes', corps);
        if (!d) return;
        message('Programme enregistré.');
        programmes = d.programmes;
        editeur.textContent = '';
        if (window.Evenement) window.Evenement.rafraichir();
        charger();
      };
      f.appendChild(ligne(bouton('Enregistrer', enregistrer), bouton('Annuler', () => { editeur.textContent = ''; }, 'gris')));
      editeur.appendChild(f);
      f.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function dessinerListe() {
      liste.textContent = '';
      if (!programmes.length) { liste.appendChild(el('p', 'muted', 'Aucun programme pour l’instant.')); return; }
      const ms = maintenantSrv();
      programmes.forEach((p) => {
        const etat = !p.actif ? ['En pause', ''] : ms >= p.fin ? ['Terminé', ''] : ms >= p.debut ? ['En cours', 'vert'] : ['À venir', 'bleu'];
        const k = el('div', 'adm-prog' + (etat[0] === 'En cours' ? ' encours' : ''));
        const t = el('h4', '', p.nom);
        t.appendChild(el('span', 'adm-badge ' + etat[1], etat[0]));
        k.appendChild(t);
        k.appendChild(el('p', 'muted', jourHeure(p.debut) + ' → ' + jourHeure(p.fin) + ' · ' + duree(p.fin - p.debut) + (p.fete ? ' · décor ' + p.fete : '') + (p.concours ? ' · 🏆 concours au score' + (p.tire ? ' (tirage fait)' : '') : '')));
        p.phases.forEach((ph) => {
          const l = el('div', 'adm-phase-ligne');
          l.appendChild(el('span', 'muted', 'dès ' + jourHeure(ph.debut)));
          puces(l, ph);
          k.appendChild(l);
        });
        let sur = false;
        const supprimer = bouton('Supprimer', async (b) => {
          if (!sur) { sur = true; b.textContent = 'Sûr ? Supprimer'; setTimeout(() => { sur = false; b.textContent = 'Supprimer'; }, 3500); return; }
          const d = await appel('POST', '/api/moderation/programmes', { action: 'supprimer', id: p.id });
          if (!d) return;
          message('Programme supprimé.');
          programmes = d.programmes;
          if (window.Evenement) window.Evenement.rafraichir();
          charger();
        }, 'danger petit');
        k.appendChild(ligne(
          bouton('Modifier', () => ouvrirEditeur(versChamps(p)), 'gris petit'),
          bouton(p.actif ? 'Mettre en pause' : 'Réactiver', async () => {
            const d = await appel('POST', '/api/moderation/programmes', { action: 'activer', id: p.id, actif: !p.actif });
            if (!d) return;
            message(p.actif ? 'Programme mis en pause.' : 'Programme réactivé.');
            programmes = d.programmes;
            if (window.Evenement) window.Evenement.rafraichir();
            charger();
          }, 'gris petit'),
          bouton('Dupliquer', () => { const x = versChamps(p); x.id = undefined; x.nom = p.nom + ' (copie)'; ouvrirEditeur(x); }, 'gris petit'),
          supprimer));
        if (p.concours) {
          // le classement du concours : les meilleurs scores et les skins gagnés
          const zone = el('div', 'adm-classement');
          const voir = bouton('🏆 Classement', async () => {
            if (zone.textContent) { zone.textContent = ''; return; }
            const d = await appel('GET', '/api/moderation/concours?id=' + p.id);
            if (!d) return;
            zone.appendChild(el('p', 'muted', d.joueurs + ' joueur(s) dans le concours' + (p.tire ? ' · tirage fait' : ' · tirage à la fin du programme')));
            d.classement.forEach((l, i) => {
              const gagne = l.gagne ? ' · a gagné ' + l.gagne.split(',').map((x) => x.replace('bird:', '')).join(' + ') : '';
              zone.appendChild(el('div', 'adm-classe-ligne', (i + 1) + '. ' + l.pseudo + ' — ' + l.score + ' pts' + gagne));
            });
            if (!d.classement.length) zone.appendChild(el('p', 'muted', 'Personne n’a encore de score.'));
          }, 'gris petit');
          k.appendChild(ligne(voir));
          k.appendChild(zone);
        }
        liste.appendChild(k);
      });
    }
    planning.appendChild(ligne(bouton('➕ Nouveau programme (× 2 puis × 20 à minuit)', () => ouvrirEditeur(modeleDouble()))));
    groupes.planning.appendChild(planning);
    const chargerProgrammes = async () => {
      const d = await appel('GET', '/api/moderation/programmes');
      if (!d) return;
      programmes = d.programmes;
      dessinerListe();
    };

    // ===== 3. Le samedi =====
    const samedi = carte('Admin Abuse du samedi', 'adm-wide');
    samedi.appendChild(el('p', 'muted', 'Chaque samedi de 18 h à 22 h (heure de Paris), avec les réglages « lancement rapide » plus bas. Coupé : il n’y a plus que les programmes du planning.'));
    const boutonsSamedi = [];
    const marquerSamedi = (v) => boutonsSamedi.forEach(([x, b]) => b.classList.toggle('gris', x !== v));
    const reglerSamedi = async (v) => {
      const d = await appel('POST', '/api/moderation/reglages', { cle: 'samedi', valeur: v });
      if (!d) return;
      message(v === 'oui' ? 'Admin Abuse du samedi : activé.' : 'Admin Abuse du samedi : coupé.');
      marquerSamedi(d.reglages.samedi);
      if (window.Evenement) window.Evenement.rafraichir();
      charger();
    };
    [['oui', '✅ Activé'], ['non', '⛔ Coupé']].forEach(([v, t]) => boutonsSamedi.push([v, bouton(t, () => reglerSamedi(v), 'gris')]));
    const ligneSamedi = ligne(...boutonsSamedi.map((x) => x[1]));
    ligneSamedi.classList.add('adm-choix');
    samedi.appendChild(ligneSamedi);
    vue.appendChild(samedi);

    // ===== 4. Lancement rapide : tout de suite, hors planning =====
    const rapide = carte('Lancement rapide', 'adm-wide');
    rapide.appendChild(el('p', 'muted', 'Lance un Admin Abuse tout de suite (il passe avant le planning), avec la chance et l’argent choisis ci-dessous. Ces deux réglages servent aussi au samedi.'));
    rapide.appendChild(ligne(
      bouton('Lancer 30 min', () => agir({ action: 'lancer', minutes: 30 }, 'Admin Abuse lancé pour 30 min.')),
      bouton('Lancer 1 h', () => agir({ action: 'lancer', minutes: 60 }, 'Admin Abuse lancé pour 1 h.')),
      bouton('Lancer 2 h', () => agir({ action: 'lancer', minutes: 120 }, 'Admin Abuse lancé pour 2 h.'))));
    const choix = { chance: [], argent: [], fete: [] };
    const marquer = () => {
      if (!donnees) return;
      const libre = !donnees.programme;          // pendant un programme, ce sont les phases qui décident
      for (const cle of ['chance', 'argent']) choix[cle].forEach(([v, bt]) => bt.classList.toggle('gris', !(libre && v === donnees[cle])));
      choix.fete.forEach(([v, bt]) => bt.classList.toggle('gris', v !== (donnees.feteChoisie || '')));
    };
    const rangee = (cle, titre, valeurs, dit) => {
      rapide.appendChild(el('p', 'muted', titre));
      const l = ligne(...valeurs.map((v) => {
        const b = bouton('× ' + v, () => agir({ action: 'reglages', [cle]: v }, dit + ' × ' + v + '.'), 'gris');
        choix[cle].push([v, b]);
        return b;
      }));
      l.classList.add('adm-choix');
      rapide.appendChild(l);
    };
    rangee('chance', 'Chance (roue et boîtes)', [1, 2, 4, 10, 20], 'Chance réglée sur');
    rangee('argent', 'Argent gagné en jouant', [1, 2, 3, 5, 10, 20], 'Argent réglé sur');
    vue.appendChild(rapide);

    // ----- Le décor de Noël ou d'Halloween qui tombe du ciel, chez tout le monde -----
    const decor = carte('Décor de fête', 'adm-wide');
    decor.appendChild(el('p', 'muted', 'Des petites choses tombent derrière le jeu et l’oiseau porte un mini chapeau. ' +
      '« Au calendrier » : Noël du 1er décembre au 6 janvier, Halloween du 29 octobre au 2 novembre. Chaque joueur peut le couper chez lui.'));
    const fetes = ligne(...[['', 'Au calendrier'], ['noel', '🎄 Noël'], ['nouvelan', '🎆 Nouvel An'], ['halloween', '🎃 Halloween'], ['rien', 'Aucun']].map(([v, nom]) => {
      const b = bouton(nom, () => agir({ action: 'fete', fete: v }, 'Décor de fête : ' + nom + '.'), 'gris');
      choix.fete.push([v, b]);
      return b;
    }));
    fetes.classList.add('adm-choix');
    decor.appendChild(fetes);
    groupes.ambiance.appendChild(decor);

    // ----- Un texte en grand chez tout le monde -----
    const texte = carte('Afficher un message à tous les joueurs', 'adm-wide');
    const saisie = champ('Ton message (90 caractères)', { type: 'text', maxlength: '90', autocomplete: 'off', placeholder: 'ex. PLUIE DE CHANCE, TOUS À LA ROUE !' });
    texte.appendChild(saisie.wrap);
    const envoyer = async (t) => {
      if (!t.trim()) { message('Écris un message.', true); return; }
      if (await agir({ action: 'message', texte: t }, 'Message affiché chez tous les joueurs.')) saisie.input.value = '';
    };
    saisie.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') envoyer(saisie.input.value); });
    texte.appendChild(ligne(bouton('AFFICHER', () => envoyer(saisie.input.value))));
    texte.appendChild(el('p', 'muted', 'Messages tout prêts :'));
    texte.appendChild(ligne(...['L’ADMIN EST LÀ !', 'CHANCE AU MAXIMUM !', 'ARGENT EN FOLIE !', 'DERNIÈRE MINUTE !'].map((t) => bouton(t, () => envoyer(t), 'gris'))));
    groupes.ambiance.appendChild(texte);

    // ----- Pluie de boîtes -----
    const pluie = carte('Pluie de boîtes', 'adm-wide');
    pluie.appendChild(el('p', 'muted', 'Tous les joueurs connectés en ce moment reçoivent des boîtes à ouvrir.'));
    const dit = (d) => 'Pluie de boîtes : ' + d.servis + ' joueur(s) servi(s).';
    pluie.appendChild(ligne(
      bouton('🎁 1 boîte', () => agir({ action: 'pluie', boites: 1 }, dit)),
      bouton('🎁 3 boîtes', () => agir({ action: 'pluie', boites: 3 }, dit)),
      bouton('🎁 5 boîtes', () => agir({ action: 'pluie', boites: 5 }, dit))));
    groupes.cadeaux.appendChild(cadeauTous());
    groupes.cadeaux.appendChild(pluiesExpress());
    groupes.cadeaux.appendChild(pluie);
    const minuteur = setInterval(() => { if (!c.isConnected) { clearInterval(minuteur); return; } afficher(); dessinerListe(); }, 15000);
    charger();
    chargerProgrammes();
    appel('GET', '/api/moderation/reglages').then((d) => { if (d && d.reglages) marquerSamedi(d.reglages.samedi); });
  }

  // ---------- Visites : est-ce que les joueurs reviennent ? (statistiques anonymes, sans pseudo ni adresse) ----------
  const NOMS_JEUX = { flappo: 'Flappo', defi: 'Défi du jour', morpion: 'Morpion', snake: 'Snake', breakout: 'Casse-briques', bulles: 'Bulles', tour: 'Tour parfaite', trancher: 'Trancher', attrape: 'Attrape-oiseaux', tournee: 'Père Noël', neige: 'Boules de neige', memo: 'Mémo', paires: 'Paires', blast: 'Bird Blast', grimpe: 'Bird Climb', bateau: 'Bird Boat' };
  const pct = (a, b) => (b > 0 ? Math.round((100 * a) / b) + ' %' : '—');
  function barre(part, couleur) {
    const b = el('div', 'st-barre');
    const i = el('i');
    i.style.width = Math.max(part > 0 ? 3 : 0, Math.min(100, Math.round(part * 100))) + '%';
    if (couleur) i.style.background = couleur;
    b.appendChild(i);
    return b;
  }
  async function vueStats(vue) {
    vue.appendChild(el('p', 'muted', 'Chargement…'));
    const d = await appel('GET', '/api/moderation/stats');
    vue.textContent = '';
    if (!d) return;

    const haut = carte('📈 Les joueurs reviennent-ils ?', 'adm-wide');
    haut.appendChild(el('p', 'muted', d.total
      ? nombre(d.total) + ' visiteur' + (d.total > 1 ? 's' : '') + ' compté' + (d.total > 1 ? 's' : '') + ' depuis le ' + d.depuis + '. Chaque navigateur a un numéro tiré au hasard : aucun pseudo, aucune adresse.'
      : 'Pas encore de visite comptée : les chiffres arrivent dès que des joueurs ouvrent la nouvelle version.'));
    const r = d.retention;
    const grille = el('div', 'st-grille');
    [['Reviennent le lendemain', r.j1, 'Parmi ceux venus hier ou avant'], ['Reviennent après 7 jours', r.j7, 'Parmi ceux venus il y a 7 jours ou plus'], ['Sont déjà revenus un autre jour', r.revenus, 'Sur les 14 derniers jours']].forEach(([titre, x, aide]) => {
      const c = el('div', 'st-case');
      c.appendChild(el('b', 'st-gros', pct(x.ok, x.n)));
      c.appendChild(el('span', 'st-titre', titre));
      c.appendChild(el('small', '', nombre(x.ok) + ' sur ' + nombre(x.n) + ' · ' + aide));
      grille.appendChild(c);
    });
    haut.appendChild(grille);
    haut.appendChild(el('p', 'muted', 'Repère : pour un petit jeu, environ 30 % reviennent le lendemain, 10 % après 7 jours.'));
    vue.appendChild(haut);

    const chemin = carte('🧭 Le chemin d’un nouveau joueur', 'adm-wide');
    const c = d.chemin;
    [['A ouvert le jeu', c.visiteurs, '#4cc9f0'], ['A fait au moins 1 partie', c.jouent, '#6ddc8a'], ['A fait au moins 3 parties', c.trois, '#ffd43b'], ['Est revenu un autre jour', c.revenus, '#ff9f1c'], ['A un compte', c.comptes, '#b388ff'], ['Ouvre depuis l’écran d’accueil', c.ecran, '#ff8fd0']].forEach(([nom, n, couleur]) => {
      const l = el('div', 'st-ligne');
      l.appendChild(el('span', 'st-nom', nom));
      l.appendChild(barre(c.visiteurs ? n / c.visiteurs : 0, couleur));
      l.appendChild(el('b', 'st-val', nombre(n) + ' · ' + pct(n, c.visiteurs)));
      chemin.appendChild(l);
    });
    vue.appendChild(chemin);

    const jours = carte('📅 Visiteurs par jour (14 derniers jours)', 'adm-wide');
    const max = Math.max(1, ...d.jours.map((j) => j.visiteurs));
    const colonnes = el('div', 'st-jours');
    d.jours.forEach((j) => {
      const col = el('div', 'st-col');
      const b = el('div', 'st-bar');
      b.style.height = Math.max(4, Math.round((100 * j.visiteurs) / max)) + '%';
      b.title = j.date + ' : ' + j.visiteurs + ' visiteur(s), dont ' + j.nouveaux + ' nouveau(x), ' + j.parties + ' parties';
      col.appendChild(el('small', '', String(j.visiteurs)));
      col.appendChild(b);
      col.appendChild(el('small', 'st-date', j.date.slice(8) + '/' + j.date.slice(5, 7)));
      colonnes.appendChild(col);
    });
    if (!d.jours.length) colonnes.appendChild(el('p', 'muted', 'Rien pour l’instant.'));
    jours.appendChild(colonnes);
    vue.appendChild(jours);

    const jeux = carte('🎮 Jeux les plus joués (14 jours)', 'adm-wide');
    const top = d.jeux.length ? d.jeux[0].n : 1;
    d.jeux.forEach((x) => {
      const l = el('div', 'st-ligne');
      l.appendChild(el('span', 'st-nom', NOMS_JEUX[x.jeu] || x.jeu));
      l.appendChild(barre(x.n / top));
      l.appendChild(el('b', 'st-val', nombre(x.n)));
      jeux.appendChild(l);
    });
    if (!d.jeux.length) jeux.appendChild(el('p', 'muted', 'Rien pour l’instant.'));
    vue.appendChild(jeux);
  }

  const VUES = { accueil: vueAccueil, joueurs: vueJoueurs, codes: vueCodes, securite: vueSecurite, evenement: vueEvenement, stats: vueStats, journal: vueJournal };

  window.FlappoAdmin = { ouvrir: ouvrir };
})();
