/* Panneau admin : un accueil clair avec les chiffres, puis les joueurs, les codes, la sécurité,
 * l'événement et les outils de ce PC. Le modérateur n'a que les joueurs (bannir) et le journal.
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
    admin: [['accueil', '🏠', 'Accueil'], ['joueurs', '👥', 'Joueurs'], ['codes', '🎁', 'Codes'], ['securite', '🛡️', 'Sécurité'], ['evenement', '⚡', 'Événement'], ['pc', '💻', 'Ce PC']],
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

  function message(texte, mauvais) {
    const m = $('admMsg');
    if (!m) return;
    m.textContent = texte || '';
    m.classList.toggle('bad', !!mauvais);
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
  function avatar(u) {
    const cv = el('canvas', 'adm-avatar');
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

  function aller(id) {
    onglet = id;
    message('');
    document.querySelectorAll('.adm-onglet').forEach((b) => b.classList.toggle('on', b.dataset.onglet === id));
    const zone = $('admServeur'), pc = $('admLocal');
    zone.textContent = '';
    zone.classList.toggle('hidden', id === 'pc');
    pc.classList.toggle('hidden', id !== 'pc');
    if (id === 'pc') { if (window.FlappoJeu && window.FlappoJeu.rendreAdmin) window.FlappoJeu.rendreAdmin(); return; }
    const vue = el('div', 'adm-vue');
    zone.appendChild(vue);
    VUES[id](vue);
  }

  // ---------- Accueil ----------
  async function vueAccueil(vue) {
    vue.appendChild(el('p', 'muted', 'Chargement…'));
    const d = await appel('GET', '/api/moderation/resume');
    vue.textContent = '';
    if (!d) return;

    const chiffres = el('div', 'adm-chiffres');
    const stats = [['Joueurs', d.joueurs, 'joueurs'], ['En ligne', d.enLigne, 'joueurs'], ['Nouveaux (7 j)', d.nouveaux, 'joueurs'],
      ['Bannis', d.bannis, 'joueurs'], ['Codes cadeaux libres', d.codesLibres, 'codes'], ['Invitations libres', d.invitationsLibres, 'codes']];
    stats.forEach(([nom, val, vers]) => {
      const c = el('button', 'adm-chiffre');
      c.type = 'button';
      c.appendChild(el('b', '', nombre(val)));
      c.appendChild(el('span', '', nom));
      c.addEventListener('click', () => aller(vers));
      chiffres.appendChild(c);
    });
    vue.appendChild(chiffres);

    const grille = el('div', 'adm-grid');
    const g = d.reglages;
    const secu = carte('Protection contre les multi-comptes');
    const etats = [
      [g.inscriptions !== 'ouvertes', g.inscriptions === 'code' ? 'Inscriptions sur invitation' : g.inscriptions === 'fermees' ? 'Inscriptions fermées' : 'Inscriptions ouvertes à tous'],
      [g.vpn === 'bloque', g.vpn === 'bloque' ? 'VPN refusés' : 'VPN autorisés'],
      [g.appareil === 'un', g.appareil === 'un' ? 'Un compte par appareil' : 'Plusieurs comptes par appareil']
    ];
    etats.forEach(([bon, texte]) => secu.appendChild(el('p', 'adm-etat ' + (bon ? 'ok' : 'attention'), texte)));
    secu.appendChild(bouton('Régler la sécurité', () => aller('securite'), 'gris'));
    grille.appendChild(secu);

    const inv = carte('Inviter un ami');
    inv.appendChild(el('p', 'muted', 'Un code d’invitation = un seul compte. Sans code, personne ne peut s’inscrire.'));
    const sortie = el('div');
    inv.appendChild(bouton('Créer un code d’invitation', async (b) => {
      b.disabled = true;
      const r = await appel('POST', '/api/moderation/codes', { type: 'invitation', usages: 1, nombre: 1 });
      b.disabled = false;
      if (r) sortie.appendChild(ligneCode(r.codes[0], 'à envoyer à ton ami'));
    }));
    inv.appendChild(sortie);
    grille.appendChild(inv);
    grille.appendChild(boiteNotifications());
    vue.appendChild(grille);
  }

  function boiteNotifications() {
    const b = carte('Notifications', 'adm-wide');
    const titre = b.querySelector('h3');
    const zone = el('div', 'adm-liste');
    const charger = async () => {
      const d = await appel('GET', '/api/moderation/notifications');
      zone.textContent = '';
      if (!d) return;
      titre.textContent = 'Notifications' + (d.non_lues ? ' (' + d.non_lues + ' nouvelle' + (d.non_lues > 1 ? 's' : '') + ')' : '');
      if (!d.notifications.length) zone.appendChild(el('p', 'muted', 'Rien à signaler.'));
      d.notifications.slice(0, 12).forEach((n) => {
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

  // ---------- Joueurs ----------
  function vueJoueurs(vue) {
    const saisie = el('input', 'adm-recherche');
    saisie.type = 'search';
    saisie.setAttribute('placeholder', 'Chercher un pseudo…');
    saisie.setAttribute('maxlength', '16');
    saisie.setAttribute('aria-label', 'Chercher un pseudo');
    // sinon le téléphone remplit la recherche avec ton pseudo, et il ne reste que toi dans la liste
    saisie.setAttribute('autocomplete', 'off');
    saisie.setAttribute('name', 'chercher-joueur');
    const liste = el('div', 'adm-liste');
    let delai = 0, tour = 0;
    const lancer = async (ouvert) => {
      const moi = ++tour;
      const d = await appel('GET', '/api/moderation/utilisateurs?q=' + encodeURIComponent(saisie.value.trim()));
      if (moi !== tour || !d) return;
      createur = !!d.createur;
      liste.textContent = '';
      if (!d.utilisateurs.length) liste.appendChild(el('p', 'muted', 'Aucun joueur trouvé.'));
      d.utilisateurs.forEach((u) => liste.appendChild(ligneJoueur(u, () => lancer(u.pseudo), ouvert === u.pseudo)));
    };
    saisie.addEventListener('input', () => { clearTimeout(delai); delai = setTimeout(lancer, 250); });
    vue.appendChild(saisie);
    vue.appendChild(liste);
    liste.appendChild(el('p', 'muted', 'Chargement…'));
    lancer();
  }

  function ligneJoueur(u, rafraichir, ouvert) {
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
    texte.appendChild(nom);
    texte.appendChild(el('span', 'muted', '🏆 ' + nombre(u.trophees) + '  ·  💰 ' + nombre(u.argent) + '  ·  record ' + nombre(u.meilleurScore)));
    tete.appendChild(texte);
    tete.appendChild(el('span', 'adm-fleche', '›'));
    const detail = el('div', 'adm-detail');
    detail.hidden = true;
    const basculer = () => {
      detail.hidden = !detail.hidden;
      tete.setAttribute('aria-expanded', String(!detail.hidden));
      bloc.classList.toggle('ouvert', !detail.hidden);
      if (!detail.hidden && !detail.childNodes.length) actions(detail, u, rafraichir);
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

    const agir = async (chemin, corps, reussite) => {
      const d = await appel('POST', chemin, corps);
      if (!d) return;
      if (soi) {
        await window.FlappoCompte.recompenses();
        if (window.Quetes) window.Quetes.rafraichir();
        if (window.Tresor) window.Tresor.rafraichir();
      }
      message(typeof reussite === 'function' ? reussite(d) : reussite);
      rafraichir();
    };

    if (admin) {
      const infos = el('p', 'adm-infos muted');
      infos.textContent = 'Inscrit le ' + date(u.inscrit) + (u.reseau ? ' · ' + u.reseau + (u.pays ? ' (' + u.pays + ')' : '') : '') +
        (u.code ? ' · code ' + u.code : '') + ' · appareils : ' + u.appareils;
      zone.appendChild(infos);

      // --- Cadeaux ---
      const cadeaux = carte('Cadeaux', 'plate');
      const argent = champ('Flappo Money', { type: 'text', inputmode: 'numeric', maxlength: '10', autocomplete: 'off', placeholder: 'ex. 5000' });
      const donnerArgent = (mode) => {
        const t = argent.input.value.trim();
        if (!/^\d{1,10}$/.test(t)) { message('Montant : un nombre entier, sans espace.', true); return; }
        agir('/api/moderation/argent', { pseudo: u.pseudo, montant: Number(t), mode: mode },
          (mode === 'fixer' ? 'Solde fixé pour ' : 'Argent ajouté pour ') + u.pseudo + (soi ? '.' : ' (reçu tout de suite s’il joue, sinon à sa prochaine ouverture).'));
      };
      cadeaux.appendChild(argent.wrap);
      cadeaux.appendChild(ligne(bouton('Ajouter', () => donnerArgent('ajouter')), bouton('Fixer le solde', () => donnerArgent('fixer'), 'gris')));
      const trophees = champ('Trophées', { type: 'text', inputmode: 'numeric', maxlength: '6', autocomplete: 'off', placeholder: 'ex. 10' });
      cadeaux.appendChild(trophees.wrap);
      cadeaux.appendChild(ligne(bouton('Donner les trophées', () => {
        const t = trophees.input.value.trim();
        if (!/^\d{1,6}$/.test(t) || Number(t) < 1 || Number(t) > 100000) { message('Trophées : entre 1 et 100 000.', true); return; }
        agir('/api/moderation/trophees', { pseudo: u.pseudo, montant: Number(t) }, (d) => u.pseudo + ' a maintenant ' + d.trophees + ' trophées.');
      })));
      const gemmes = champ('Gemmes', { type: 'text', inputmode: 'numeric', maxlength: '10', autocomplete: 'off', placeholder: 'ex. 50' });
      const boites = champ('Boîtes à ouvrir', { type: 'text', inputmode: 'numeric', maxlength: '3', autocomplete: 'off', placeholder: 'ex. 3' });
      cadeaux.appendChild(gemmes.wrap);
      const boitesAdmin = champ('Boîtes Admin (jamais au hasard, toujours Méga ou mieux)', { type: 'text', inputmode: 'numeric', maxlength: '3', autocomplete: 'off', placeholder: 'ex. 1' });
      cadeaux.appendChild(boites.wrap);
      cadeaux.appendChild(boitesAdmin.wrap);
      cadeaux.appendChild(ligne(bouton('Donner gemmes et boîtes', () => {
        const g = gemmes.input.value.trim() || '0', b = boites.input.value.trim() || '0', ba = boitesAdmin.input.value.trim() || '0';
        if (!/^\d{1,10}$/.test(g) || !/^\d{1,3}$/.test(b) || !/^\d{1,3}$/.test(ba) || (!Number(g) && !Number(b) && !Number(ba))) { message('Écris un nombre de gemmes ou de boîtes.', true); return; }
        agir('/api/moderation/tresor', { pseudo: u.pseudo, gemmes: Number(g), boites: Number(b), boitesAdmin: Number(ba) },
          (d) => u.pseudo + ' a maintenant ' + d.gemmes + ' gemmes, ' + d.boites + ' boîte(s) et ' + d.boitesAdmin + ' boîte(s) Admin.');
      })));
      const objet = champ('Skin ou objet', {}, 'select');
      remplirObjets(objet.input);
      cadeaux.appendChild(objet.wrap);
      cadeaux.appendChild(ligne(
        bouton('Donner', () => agir('/api/moderation/cosmetique', { pseudo: u.pseudo, cle: objet.input.value, mode: 'donner' }, 'Objet donné à ' + u.pseudo + '.')),
        bouton('Retirer', () => agir('/api/moderation/cosmetique', { pseudo: u.pseudo, cle: objet.input.value, mode: 'retirer' }, 'Objet retiré à ' + u.pseudo + '.'), 'gris')));
      zone.appendChild(cadeaux);
    }

    if (soi) return;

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
    const usages = champ('Utilisable combien de fois ? (1 à 100)', { type: 'text', inputmode: 'numeric', maxlength: '3', autocomplete: 'off' });
    usages.input.value = '1';
    const nb = champ('Combien de codes ? (1 à 30)', { type: 'text', inputmode: 'numeric', maxlength: '2', autocomplete: 'off' });
    nb.input.value = '1';
    const sortie = el('div', 'adm-liste');
    creer.appendChild(type.wrap);
    creer.appendChild(zoneValeur);
    creer.appendChild(usages.wrap);
    creer.appendChild(nb.wrap);
    creer.appendChild(ligne(bouton('Créer', async (b) => {
      b.disabled = true;
      const d = await appel('POST', '/api/moderation/codes', {
        type: type.input.value, valeur: valeur ? valeur.input.value : '', usages: Number(usages.input.value), nombre: Number(nb.input.value)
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
        const l = ligneCode(c.code, TYPES[c.type] + ' · ' + detailValeur(c.type, c.valeur) + ' · ' + c.usages + '/' + c.usages_max + (c.par ? ' · ' + c.par : '') + (c.actif ? '' : ' · coupé'));
        if (!libres(c)) l.classList.add('pris');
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
    vueJournal(vue);
  }

  // ---------- Journal ----------
  function vueJournal(vue) {
    const c = carte('Journal des actions', 'adm-wide');
    const zone = el('div', 'adm-liste adm-journal');
    c.appendChild(zone);
    vue.appendChild(c);
    appel('GET', '/api/moderation/journal').then((d) => {
      if (!d) return;
      if (!d.entrees.length) zone.appendChild(el('p', 'muted', 'Rien pour l’instant.'));
      d.entrees.slice(0, 60).forEach((e) => {
        const p = el('p', 'adm-notif');
        p.appendChild(el('span', 'muted', date(e.created_at)));
        p.appendChild(el('span', '', e.actor + ' : ' + e.action + ' → ' + e.target));
        zone.appendChild(p);
      });
    });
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

  function vueEvenement(vue) {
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
    vue.appendChild(planning);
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
    vue.appendChild(decor);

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
    vue.appendChild(texte);

    // ----- Pluie de boîtes -----
    const pluie = carte('Pluie de boîtes', 'adm-wide');
    pluie.appendChild(el('p', 'muted', 'Tous les joueurs connectés en ce moment reçoivent des boîtes à ouvrir.'));
    const dit = (d) => 'Pluie de boîtes : ' + d.servis + ' joueur(s) servi(s).';
    pluie.appendChild(ligne(
      bouton('🎁 1 boîte', () => agir({ action: 'pluie', boites: 1 }, dit)),
      bouton('🎁 3 boîtes', () => agir({ action: 'pluie', boites: 3 }, dit)),
      bouton('🎁 5 boîtes', () => agir({ action: 'pluie', boites: 5 }, dit))));
    vue.appendChild(pluie);
    const minuteur = setInterval(() => { if (!c.isConnected) { clearInterval(minuteur); return; } afficher(); dessinerListe(); }, 15000);
    charger();
    chargerProgrammes();
    appel('GET', '/api/moderation/reglages').then((d) => { if (d && d.reglages) marquerSamedi(d.reglages.samedi); });
  }

  const VUES = { accueil: vueAccueil, joueurs: vueJoueurs, codes: vueCodes, securite: vueSecurite, evenement: vueEvenement, journal: vueJournal };

  window.FlappoAdmin = { ouvrir: ouvrir };
})();
