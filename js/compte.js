/* Compte joueur : inscription, connexion, sauvegarde en ligne, profil public et modération.
 * Le serveur (Cloudflare) vérifie tout : ici on affiche et on envoie seulement.
 * Données sauvegardées : les clés flappo.* et best.* du navigateur (sauf la session et l'adresse de test).
 */
(function () {
  'use strict';

  const A = window.ARCADE;
  const $ = (id) => document.getElementById(id);
  const SESSION_KEY = 'flappo.session';
  const API_TEST_KEY = 'flappo.api';           // adresse de test local seulement
  const SYNC_DELAY = 2000;                     // ms après la dernière modification
  const RETRY_DELAY = 30000;                   // ms avant un nouvel essai après une panne
  const PSEUDO_RE = /^[A-Za-z0-9_-]{3,16}$/;
  const RANKS = ['commun', 'rare', 'epique', 'atypique', 'superrare', 'ultra', 'intergalactique'];
  const ROLES = { joueur: 'Joueur', modo: 'Modérateur', admin: 'Admin' };

  const state = {
    session: null,       // { jeton, pseudo, role }
    applying: false,     // vrai pendant l'écriture de la sauvegarde reçue : pas de renvoi
    pending: false,      // des modifications attendent d'être envoyées
    sending: false,
    etat: '',            // état affiché : « Sauvegardé à 10:32 », « Envoi… », etc.
    timer: 0,
    form: 'connexion'    // onglet du formulaire : 'connexion' ou 'creation'
  };

  // ---------- Outils ----------
  function el(tag, cls, texte) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texte !== undefined && texte !== null) e.textContent = texte;
    return e;
  }
  function bouton(texte, onClick, cls) {
    const b = el('button', 'adm-btn' + (cls ? ' ' + cls : ''), texte);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  function champ(libelle, type, attributs) {
    const wrap = el('label', 'adm-field', libelle);
    const input = el('input');
    input.type = type;
    Object.keys(attributs || {}).forEach((k) => input.setAttribute(k, attributs[k]));
    wrap.appendChild(input);
    return { wrap: wrap, input: input };
  }
  function lire(cle, defaut) {
    try {
      const v = JSON.parse(localStorage.getItem(cle));
      return v === null || v === undefined ? defaut : v;
    } catch (e) { return defaut; }
  }
  function dateTexte(ms) {
    return ms ? new Date(ms).toLocaleString('fr-FR') : '';
  }
  function heure() {
    return new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  function base() {
    const test = (localStorage.getItem(API_TEST_KEY) || '').trim();
    return (test || window.FLAPPO_API || '').replace(/\/+$/, '');
  }
  function setMsg(texte, mauvais) {
    // le message s'affiche dans le panneau admin si c'est lui qui est ouvert
    const adminOuvert = $('admin') && !$('admin').classList.contains('hidden');
    const m = (adminOuvert && $('admMsg')) || $('compteStatus');
    if (!m) return;
    m.textContent = texte || '';
    m.classList.toggle('bad', !!mauvais);
  }
  function majEtat() {
    const e = $('compteSync');
    if (e) e.textContent = 'Sauvegarde : ' + (state.etat || 'à jour');
  }

  // Clés de la progression (celles qui vont sur le serveur)
  function estCleJeu(k) {
    return (k.indexOf('flappo.') === 0 || k.indexOf('best.') === 0) &&
      k !== SESSION_KEY && k !== API_TEST_KEY;
  }
  function sauvegardeLocale() {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (estCleJeu(k)) out[k] = localStorage.getItem(k);
    }
    return out;
  }
  function effacerLocale() {
    const cles = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (estCleJeu(k)) cles.push(k);
    }
    cles.forEach((k) => localStorage.removeItem(k));
  }
  function progressionLocale() {
    return lire('flappo.money', 0) > 0 || lire('best.flappo', 0) > 0 || [].concat(lire('flappo.owned', [])).length > 0;
  }

  // ---------- Session ----------
  function lireSession() {
    try {
      const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (s && typeof s.jeton === 'string' && /^[0-9a-f]{64}$/.test(s.jeton)) return s;
    } catch (e) { /* illisible : on l'oublie */ }
    return null;
  }
  function ecrireSession(s) {
    state.session = s;
    try {
      if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) { /* stockage bloqué */ }
    // l'accueil affiche (ou cache) le bouton admin selon le rôle
    window.dispatchEvent(new Event('flappo-session'));
  }
  function roleActuel() {
    return state.session && state.session.role ? state.session.role : 'joueur';
  }
  function expirer(message) {
    clearTimeout(state.timer);
    state.pending = false;
    ecrireSession(null);
    setMsg(message, true);
    render();
  }

  // ---------- Appels au serveur ----------
  // Renvoie { status, data }. status 0 : le serveur ne répond pas.
  async function appel(methode, chemin, corps, avecJeton) {
    if (!base()) return { status: 0, data: { erreur: 'Serveur des comptes non branché.' } };
    const entetes = {};
    if (corps !== undefined) entetes['Content-Type'] = 'application/json';
    if (avecJeton && state.session) entetes.Authorization = 'Bearer ' + state.session.jeton;
    let r;
    try {
      r = await fetch(base() + chemin, {
        method: methode,
        headers: entetes,
        body: corps === undefined ? undefined : JSON.stringify(corps),
        cache: 'no-store'
      });
    } catch (e) {
      return { status: 0, data: { erreur: 'Pas de réponse du serveur. Vérifie ta connexion.' } };
    }
    let data = {};
    try { data = await r.json(); } catch (e) { data = {}; }
    return { status: r.status, data: data };
  }

  // ---------- Profil (calculé ici, à partir de ce que tu as) ----------
  function profilLocal() {
    const best = Number(lire('best.flappo', 0)) || 0;
    const argent = Number(lire('flappo.money', 0)) || 0;
    const owned = [].concat(lire('flappo.owned', []));
    const fusions = [].concat(lire('flappo.fusions', []));
    const codeA = !!(lire('flappo.secret', false) || lire('flappo.gold', false));
    const codeB = !!lire('flappo.secret2', false);
    const trouves = [];

    function obtention(it) {
      if (it.fused) return 'fusion';
      if ((it.need === 'secret' && codeA) || (it.need === 'secret2' && codeB)) return 'code';
      if (typeof it.need === 'number' && best >= it.need) return 'score';
      return 'roue ou boutique';
    }
    const ajouter = (kind, it) => trouves.push({ kind: kind, it: it, obt: obtention(it) });
    const lists = [['bird', A.BIRDS], ['acc', A.ACCESSORIES], ['pipe', A.PIPES], ['bg', A.BACKGROUNDS]];
    lists.forEach(([kind, liste]) => {
      liste.forEach((it) => {
        if (owned.includes(kind + ':' + it.id) || A.unlocked(it, best, codeA, codeB)) ajouter(kind, it);
      });
    });
    fusions.forEach((f) => ajouter('bird', f));

    const rang = (c) => RANKS.indexOf(c.it.r);
    const plusRare = (liste) => liste.reduce((m, c) => (!m || rang(c) > rang(m) ? c : m), null);
    const nomRarete = (r) => (A.RARITY && A.RARITY[r] ? A.RARITY[r].name : r);
    // une entrée du casier : o = position dans tes objets achetés ou gagnés (-1 si débloqué par un score ou un code)
    const entree = (c) => {
      const e = { k: c.kind + ':' + c.it.id, o: owned.indexOf(c.kind + ':' + c.it.id), obt: c.obt };
      if (c.it.fused) e.f = c.it;      // un oiseau fusionné n'existe pas dans la liste de base : on envoie ses couleurs
      return e;
    };
    const cosm = plusRare(trouves);
    const oiseau = plusRare(trouves.filter((c) => c.kind === 'bird'));
    const choix = lire('flappo.choice', {}) || {};
    return {
      meilleurScore: best,
      argent: argent,
      cosmetique: cosm ? cosm.it.name : '',
      rarete: cosm ? nomRarete(cosm.it.r) : '',
      obtention: cosm ? cosm.obt : '',
      oiseau: oiseau ? oiseau.it.name : '',
      oiseauRarete: oiseau ? nomRarete(oiseau.it.r) : '',
      nbCosmetiques: trouves.length,
      cosmetiqueCle: cosm ? cosm.kind + ':' + cosm.it.id : '',
      cosmetiqueRar: cosm ? cosm.it.r : '',
      plusRare: cosm ? entree(cosm) : null,
      equipe: { bird: choix.bird || '', acc: choix.acc || '', pipe: choix.pipe || '', bg: choix.bg || '' },
      casier: trouves.map(entree)
    };
  }

  // ---------- Synchronisation ----------
  function touch() {
    if (!state.session || state.applying) return;
    state.pending = true;
    state.etat = 'modifications à envoyer…';
    majEtat();
    clearTimeout(state.timer);
    state.timer = setTimeout(envoyer, SYNC_DELAY);
  }

  async function envoyer() {
    clearTimeout(state.timer);
    if (!state.session || state.sending) return;
    state.sending = true;
    state.pending = false;
    state.etat = 'envoi…';
    majEtat();
    const r = await appel('PUT', '/api/sauvegarde', { donnees: sauvegardeLocale(), profil: profilLocal() }, true);
    state.sending = false;
    if (r.status === 401) { expirer('Session expirée : reconnecte-toi pour sauvegarder ta progression.'); return; }
    if (r.status === 200) {
      state.etat = 'sauvegardé à ' + heure();
      if (state.pending) state.timer = setTimeout(envoyer, SYNC_DELAY);
    } else {
      state.pending = true;
      state.etat = 'pas envoyé (' + (r.data.erreur || 'erreur') + '), nouvel essai bientôt';
      state.timer = setTimeout(envoyer, RETRY_DELAY);
    }
    majEtat();
  }

  // À la fermeture de la page : on envoie ce qui reste, sans attendre
  function envoyerEnPartant() {
    if (!state.session || !state.pending || !base()) return;
    try {
      fetch(base() + '/api/sauvegarde', {
        method: 'PUT',
        keepalive: true,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + state.session.jeton },
        body: JSON.stringify({ donnees: sauvegardeLocale(), profil: profilLocal() })
      });
    } catch (e) { /* tant pis : le prochain lancement renverra tout */ }
  }

  // Après connexion : si le compte a déjà une sauvegarde, elle remplace celle de ce PC
  async function chargerSauvegarde() {
    const r = await appel('GET', '/api/sauvegarde', undefined, true);
    if (r.status === 401) { expirer('Session expirée : reconnecte-toi.'); return false; }
    if (r.status !== 200) { setMsg('Sauvegarde illisible : ' + (r.data.erreur || 'erreur'), true); return false; }
    const serveur = r.data.donnees || {};
    if (Object.keys(serveur).length === 0) {
      // compte neuf : la progression de ce PC part sur le compte
      state.pending = true;
      await envoyer();
      return true;
    }
    if (progressionLocale() && !window.confirm('Ta progression sur ce PC sera remplacée par celle du compte. Continuer ?')) {
      await appel('POST', '/api/deconnexion', undefined, true);
      ecrireSession(null);
      setMsg('Connexion annulée : ta progression de ce PC n\'a pas été remplacée.');
      render();
      return false;
    }
    state.applying = true;
    effacerLocale();
    Object.keys(serveur).forEach((k) => {
      if (estCleJeu(k) && typeof serveur[k] === 'string') localStorage.setItem(k, serveur[k]);
    });
    location.reload();
    return true;
  }

  async function connecter(pseudo, mdp, nouveau) {
    const r = await appel('POST', nouveau ? '/api/inscription' : '/api/connexion', { pseudo: pseudo, motDePasse: mdp });
    if (r.status !== 200 && r.status !== 201) { setMsg(r.data.erreur || 'Connexion impossible.', true); return; }
    ecrireSession({ jeton: r.data.jeton, pseudo: r.data.pseudo, role: r.data.role });
    setMsg('');
    if (nouveau) {
      state.pending = true;
      await envoyer();
      setMsg('Compte créé. Ta progression de ce PC est sauvegardée.');
      render();
      return;
    }
    await chargerSauvegarde();
  }

  async function deconnecter() {
    if (!window.confirm('Se déconnecter sur ce PC ? Ta progression reste sur ton compte. Les données de ce PC seront effacées.')) return;
    if (state.pending) {
      await envoyer();
      if (state.pending) { setMsg('Impossible d\'envoyer ta progression pour l\'instant. Réessaie plus tard.', true); return; }
    }
    await appel('POST', '/api/deconnexion', undefined, true);
    ecrireSession(null);
    effacerLocale();
    location.reload();
  }

  // Au chargement : vérifie que la session est encore bonne (et récupère le rôle)
  async function verifier() {
    if (!state.session || !base()) return;
    const r = await appel('GET', '/api/moi', undefined, true);
    if (r.status === 200) {
      ecrireSession(Object.assign({}, state.session, { pseudo: r.data.pseudo, role: r.data.role }));
    } else if (r.status === 401 || r.status === 403) {
      expirer(r.data.erreur || 'Session terminée : reconnecte-toi.');
    }
  }

  // ---------- Affichage ----------
  function render() {
    const corps = $('compteBody');
    if (!corps) return;
    corps.innerHTML = '';
    if (!base()) {
      corps.appendChild(el('p', 'acc-line', 'Le serveur des comptes n\'est pas encore branché. Il se met en place avec deploy.ps1 (dossier flappo-serveur).'));
      return;
    }
    corps.appendChild(state.session ? vueCompte() : vueConnexion());
  }

  function vueConnexion() {
    const grille = el('div', 'adm-grid');
    const boite = el('section', 'adm-box adm-wide');
    const creation = state.form === 'creation';
    boite.appendChild(el('h3', '', creation ? 'Créer un compte' : 'Se connecter'));
    const onglets = el('div', 'adm-row');
    onglets.appendChild(bouton('Se connecter', () => { state.form = 'connexion'; render(); }));
    onglets.appendChild(bouton('Créer un compte', () => { state.form = 'creation'; render(); }));
    boite.appendChild(onglets);

    const pseudo = champ('Pseudo (3 à 16 : lettres, chiffres, _ ou -)', 'text', { autocomplete: 'username', maxlength: '16' });
    const mdp = champ(creation ? 'Mot de passe (8 caractères minimum)' : 'Mot de passe', 'password',
      { autocomplete: creation ? 'new-password' : 'current-password', maxlength: '128' });
    boite.appendChild(pseudo.wrap);
    boite.appendChild(mdp.wrap);

    const go = bouton(creation ? 'Créer mon compte' : 'Me connecter', async () => {
      const p = pseudo.input.value.trim();
      const m = mdp.input.value;
      if (!PSEUDO_RE.test(p)) { setMsg('Pseudo : 3 à 16 caractères, lettres, chiffres, _ ou - seulement.', true); return; }
      if (creation && (m.length < 8 || m.length > 128)) { setMsg('Mot de passe : entre 8 et 128 caractères.', true); return; }
      if (!creation && m.length === 0) { setMsg('Écris ton mot de passe.', true); return; }
      go.disabled = true;
      setMsg(creation ? 'Création du compte…' : 'Connexion…');
      await connecter(p, m, creation);
      go.disabled = false;
    }, 'wide');
    mdp.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go.click(); });
    boite.appendChild(go);
    boite.appendChild(el('p', 'acc-line muted', creation
      ? 'Ta progression de ce PC est gardée et sauvegardée sur ton compte.'
      : 'Ta progression du compte remplace celle de ce PC.'));
    grille.appendChild(boite);
    return grille;
  }

  function vueCompte() {
    const grille = el('div', 'adm-grid');
    const moi = state.session;
    const role = moi.role || 'joueur';
    const p = profilLocal();

    const boite = el('section', 'adm-box');
    boite.appendChild(el('h3', '', 'Mon compte'));
    boite.appendChild(el('p', 'acc-line', 'Pseudo : ' + moi.pseudo));
    boite.appendChild(el('p', 'acc-line', 'Rôle : ' + (ROLES[role] || role)));
    const sync = el('p', 'acc-line', 'Sauvegarde : ' + (state.etat || 'à jour'));
    sync.id = 'compteSync';
    boite.appendChild(sync);
    boite.appendChild(el('p', 'acc-line', 'Meilleur score : ' + p.meilleurScore));
    boite.appendChild(el('p', 'acc-line', 'Argent : ' + p.argent.toLocaleString('fr-FR') + ' Flappo Money'));
    boite.appendChild(el('p', 'acc-line', 'Objet le plus rare : ' +
      (p.cosmetique ? p.cosmetique + ' (' + p.rarete + ', ' + p.obtention + ')' : 'aucun pour l\'instant')));
    boite.appendChild(el('p', 'acc-line', p.nbCosmetiques + ' cosmétique(s) débloqué(s)'));
    boite.appendChild(bouton('Se déconnecter', deconnecter, 'wide danger'));
    grille.appendChild(boite);

    grille.appendChild(boiteProfil());
    if (role === 'modo' || role === 'admin') {
      grille.appendChild(boiteModeration(role));
      grille.appendChild(boiteJournal());
    }
    return grille;
  }

  function affichageProfil(zone, d) {
    const pr = d.profil || {};
    zone.appendChild(el('p', 'acc-line', d.pseudo + (d.banni ? '  (banni)' : '')));
    zone.appendChild(el('p', 'acc-line', 'Rôle : ' + (ROLES[d.role] || d.role)));
    zone.appendChild(el('p', 'acc-line', 'Inscrit le ' + dateTexte(d.inscrit)));
    zone.appendChild(el('p', 'acc-line', 'Meilleur score : ' + (pr.meilleurScore || 0)));
    zone.appendChild(el('p', 'acc-line', 'Argent : ' + (pr.argent || 0).toLocaleString('fr-FR') + ' Flappo Money'));
    zone.appendChild(el('p', 'acc-line', 'Objet le plus rare : ' +
      (pr.cosmetique ? pr.cosmetique + ' (' + pr.rarete + ', ' + pr.obtention + ')' : 'aucun')));
    zone.appendChild(el('p', 'acc-line', 'Cosmétiques débloqués : ' + (pr.nbCosmetiques || 0)));
    if (d.misAJour) zone.appendChild(el('p', 'acc-line muted', 'Dernière sauvegarde : ' + dateTexte(d.misAJour)));
  }

  function boiteProfil() {
    const b = el('section', 'adm-box');
    b.appendChild(el('h3', '', 'Voir un profil'));
    const saisie = champ('Pseudo du joueur', 'text', { maxlength: '16', autocomplete: 'off' });
    b.appendChild(saisie.wrap);
    const zone = el('div', 'acc-zone');
    const chercher = async () => {
      const p = saisie.input.value.trim();
      zone.textContent = '';
      if (!PSEUDO_RE.test(p)) { zone.textContent = 'Pseudo invalide.'; return; }
      zone.textContent = 'Recherche…';
      const r = await appel('GET', '/api/profil/' + encodeURIComponent(p), undefined, false);
      zone.textContent = '';
      if (r.status !== 200) { zone.textContent = r.data.erreur || 'Introuvable.'; return; }
      affichageProfil(zone, r.data);
    };
    saisie.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') chercher(); });
    b.appendChild(bouton('Voir le profil', chercher));
    b.appendChild(zone);
    return b;
  }

  // Une ligne par joueur, avec « Gérer » qui ouvre les actions permises à ton rôle
  function ligneUtilisateur(u, moiRole, rafraichir) {
    const bloc = el('div', 'acc-user');
    const tete = el('div', 'acc-user-head');
    tete.appendChild(el('span', 'acc-pseudo', u.pseudo));
    tete.appendChild(el('span', 'acc-tag', ROLES[u.role] || u.role));
    if (u.banni) tete.appendChild(el('span', 'acc-tag bad', 'banni'));
    const detail = el('div', 'acc-detail');
    detail.hidden = true;
    tete.appendChild(bouton('Gérer', () => {
      detail.hidden = !detail.hidden;
      if (!detail.hidden && detail.childNodes.length === 0) remplirActions(detail, u, moiRole, rafraichir);
    }));
    bloc.appendChild(tete);
    bloc.appendChild(detail);
    return bloc;
  }

  function remplirActions(zone, u, moiRole, rafraichir) {
    if (u.role === 'admin') {
      zone.appendChild(el('p', 'acc-line muted', 'Le compte admin ne se modifie pas d\'ici.'));
      return;
    }
    const admin = moiRole === 'admin';
    // Une action : le serveur refait toutes les vérifications, l'interface ne fait qu'afficher le résultat
    const action = async (chemin, corps, reussite) => {
      const r = await appel('POST', chemin, corps, true);
      if (r.status === 401) { expirer('Session expirée : reconnecte-toi.'); return; }
      if (r.status !== 200) { setMsg(r.data.erreur || 'Action refusée.', true); return; }
      setMsg(typeof reussite === 'function' ? reussite(r.data) : reussite);
      rafraichir();
    };

    zone.appendChild(bouton(u.banni ? 'Débannir' : 'Bannir', () => action(
      '/api/moderation/bannir', { pseudo: u.pseudo, banni: !u.banni },
      u.banni ? 'Débanni : ' + u.pseudo : 'Banni : ' + u.pseudo), 'danger'));

    if (!admin) return;

    if (u.role === 'modo') {
      zone.appendChild(bouton('Retirer le rôle modo', () => action(
        '/api/moderation/role', { pseudo: u.pseudo, role: 'joueur' }, 'Rôle retiré : ' + u.pseudo)));
    } else {
      zone.appendChild(bouton('Nommer modérateur', () => action(
        '/api/moderation/role', { pseudo: u.pseudo, role: 'modo' }, 'Modérateur : ' + u.pseudo)));
    }

    const ligne = el('div', 'adm-row acc-row');
    const montant = champ('Montant (Flappo Money)', 'text', { inputmode: 'numeric', autocomplete: 'off', maxlength: '14' });
    ligne.appendChild(montant.wrap);
    const nombre = () => {
      const t = montant.input.value.trim();
      return /^-?\d{1,13}$/.test(t) ? Number(t) : NaN;
    };
    const donner = (mode) => {
      const n = nombre();
      if (isNaN(n)) { setMsg('Montant : un nombre entier, sans espace.', true); return; }
      action('/api/moderation/argent', { pseudo: u.pseudo, montant: n, mode: mode },
        (d) => 'Solde de ' + u.pseudo + ' : ' + Number(d.solde).toLocaleString('fr-FR'));
    };
    ligne.appendChild(bouton('Ajouter', () => donner('ajouter')));
    ligne.appendChild(bouton('Fixer le solde', () => donner('fixer')));
    zone.appendChild(ligne);

    const suppr = champ('Pour supprimer, retape le pseudo exact (efface tout, sans retour)', 'text', { autocomplete: 'off', maxlength: '16' });
    zone.appendChild(suppr.wrap);
    zone.appendChild(bouton('Supprimer le compte', () => action(
      '/api/moderation/supprimer', { pseudo: u.pseudo, confirmation: suppr.input.value.trim() },
      'Compte supprimé : ' + u.pseudo), 'wide danger'));

    // outils de l'admin : nouveau mot de passe et sauvegarde complète du joueur
    const mdp = champ('Nouveau mot de passe pour ce joueur (8 caractères minimum)', 'text', { autocomplete: 'off', maxlength: '128' });
    zone.appendChild(mdp.wrap);
    zone.appendChild(bouton('Changer son mot de passe', () => {
      const m = mdp.input.value;
      if (m.length < 8 || m.length > 128) { setMsg('Mot de passe : entre 8 et 128 caractères.', true); return; }
      action('/api/moderation/mot-de-passe', { pseudo: u.pseudo, motDePasse: m }, 'Mot de passe changé : ' + u.pseudo);
    }, 'wide'));

    // changer le pseudo (ex. un pseudo gênant) : le compte garde sa progression
    const nouveauPseudo = champ('Nouveau pseudo (3 à 16 : lettres, chiffres, _ ou -)', 'text', { autocomplete: 'off', maxlength: '16' });
    zone.appendChild(nouveauPseudo.wrap);
    zone.appendChild(bouton('Changer son pseudo', () => {
      const p = nouveauPseudo.input.value.trim();
      if (!PSEUDO_RE.test(p)) { setMsg('Pseudo : 3 à 16 caractères, lettres, chiffres, _ ou - seulement.', true); return; }
      action('/api/moderation/pseudo', { pseudo: u.pseudo, nouveau: p }, 'Pseudo changé : ' + u.pseudo + ' → ' + p);
    }, 'wide'));
    const zoneSave = el('div', 'acc-zone hidden');
    zone.appendChild(bouton('Voir et modifier sa sauvegarde', () => {
      const ouvrir = zoneSave.classList.contains('hidden');
      zoneSave.classList.toggle('hidden', !ouvrir);
      if (ouvrir) ouvrirSauvegarde(zoneSave, u);
    }, 'wide'));
    zone.appendChild(zoneSave);
  }

  // Sauvegarde d'un joueur : ce qu'il a, et de quoi le modifier (admin seulement, le serveur vérifie)
  async function ouvrirSauvegarde(zone, u) {
    zone.textContent = 'Chargement de la sauvegarde…';
    const r = await appel('GET', '/api/moderation/sauvegarde?pseudo=' + encodeURIComponent(u.pseudo), undefined, true);
    zone.textContent = '';
    if (r.status === 401) { expirer('Session expirée : reconnecte-toi.'); return; }
    if (r.status !== 200) { zone.textContent = r.data.erreur || 'Erreur.'; return; }
    const d = r.data.donnees || {};
    const lu = (cle, defaut) => {
      try {
        const v = JSON.parse(d[cle]);
        return v === null || v === undefined ? defaut : v;
      } catch (e) { return defaut; }
    };
    const owned = [].concat(lu('flappo.owned', []));
    const fusions = [].concat(lu('flappo.fusions', []));

    const resume = el('div', 'acc-list');
    resume.appendChild(el('p', 'acc-line', 'Solde : ' + Number(lu('flappo.money', 0)).toLocaleString('fr-FR') + ' Flappo Money'));
    resume.appendChild(el('p', 'acc-line', 'Meilleur score : ' + lu('best.flappo', 0)));
    resume.appendChild(el('p', 'acc-line', 'Cosmétiques possédés : ' + owned.length + ' · fusions : ' + fusions.length));
    resume.appendChild(el('p', 'acc-line', 'Tout débloqué : ' + (lu('flappo.adminAll', false) ? 'oui' : 'non')));
    resume.appendChild(el('p', 'acc-line muted', 'Dernière sauvegarde : ' + (dateTexte(r.data.misAJour) || 'jamais')));
    zone.appendChild(resume);

    // écrit une clé (valeur null = effacer), puis réaffiche la sauvegarde
    const ecrire = async (cle, valeur, ok) => {
      const w = await appel('POST', '/api/moderation/cle', { pseudo: u.pseudo, cle: cle, valeur: valeur }, true);
      if (w.status === 401) { expirer('Session expirée : reconnecte-toi.'); return; }
      if (w.status !== 200) { setMsg(w.data.erreur || 'Action refusée.', true); return; }
      setMsg(ok);
      ouvrirSauvegarde(zone, u);
    };

    // donner ou retirer un cosmétique
    const choix = el('select');
    const groupes = [['bird', 'Oiseaux', A.BIRDS], ['acc', 'Accessoires', A.ACCESSORIES], ['pipe', 'Tuyaux', A.PIPES], ['bg', 'Décors', A.BACKGROUNDS]];
    for (const [kind, label, liste] of groupes) {
      const og = document.createElement('optgroup');
      og.label = label;
      for (const it of liste) {
        const o = document.createElement('option');
        o.value = kind + ':' + it.id;
        o.textContent = (owned.includes(o.value) ? '[possédé] ' : '') + it.name;
        og.appendChild(o);
      }
      choix.appendChild(og);
    }
    const champCosm = el('label', 'adm-field', 'Cosmétique');
    champCosm.appendChild(choix);
    zone.appendChild(champCosm);
    const ligneC = el('div', 'adm-row acc-row');
    ligneC.appendChild(bouton('Donner', () => {
      if (owned.includes(choix.value)) { setMsg('Il le possède déjà.', true); return; }
      ecrire('flappo.owned', JSON.stringify(owned.concat([choix.value])), 'Cosmétique donné.');
    }));
    ligneC.appendChild(bouton('Retirer', () => ecrire('flappo.owned',
      JSON.stringify(owned.filter((x) => x !== choix.value)), 'Cosmétique retiré.'), 'danger'));
    zone.appendChild(ligneC);

    // meilleur score
    const best = champ('Meilleur score (Flappo)', 'text', { inputmode: 'numeric', autocomplete: 'off', maxlength: '10' });
    zone.appendChild(best.wrap);
    zone.appendChild(bouton('Fixer le meilleur score', () => {
      const t = best.input.value.trim();
      if (!/^\d{1,9}$/.test(t)) { setMsg('Meilleur score : un nombre entier, sans espace.', true); return; }
      ecrire('best.flappo', t, 'Meilleur score fixé : ' + t);
    }, 'wide'));

    // tout débloquer pour ce joueur (même effet que le panneau admin local)
    const ligneT = el('div', 'adm-row acc-row');
    ligneT.appendChild(bouton('Tout débloquer', () => ecrire('flappo.adminAll', 'true', 'Tout débloqué pour ' + u.pseudo)));
    ligneT.appendChild(bouton('Remettre les verrous', () => ecrire('flappo.adminAll', 'false', 'Verrous remis pour ' + u.pseudo)));
    zone.appendChild(ligneT);

    // clé brute : pour tout le reste (la liste complète est en bas)
    const cle = champ('Clé (ex. flappo.money, flappo.owned, best.flappo)', 'text', { autocomplete: 'off', maxlength: '70' });
    const valeur = champ('Valeur (texte JSON : 1000, true, ["bird:x"])', 'text', { autocomplete: 'off', maxlength: '20000' });
    zone.appendChild(cle.wrap);
    zone.appendChild(valeur.wrap);
    const ligneR = el('div', 'adm-row acc-row');
    ligneR.appendChild(bouton('Écrire la clé', () => {
      const k = cle.input.value.trim();
      if (!/^(flappo|best)\.[A-Za-z0-9_.-]{1,60}$/.test(k)) { setMsg('Clé : flappo.nom ou best.nom, sans espace.', true); return; }
      if (valeur.input.value === '') { setMsg('Valeur vide : écris par exemple 1000 ou true.', true); return; }
      ecrire(k, valeur.input.value, 'Clé écrite : ' + k);
    }));
    ligneR.appendChild(bouton('Effacer la clé', () => {
      const k = cle.input.value.trim();
      if (!/^(flappo|best)\.[A-Za-z0-9_.-]{1,60}$/.test(k)) { setMsg('Clé : flappo.nom ou best.nom, sans espace.', true); return; }
      ecrire(k, null, 'Clé effacée : ' + k);
    }, 'danger'));
    zone.appendChild(ligneR);

    const tout = el('details', 'acc-list');
    tout.appendChild(el('summary', 'acc-line', 'Toutes les clés de sa sauvegarde (' + Object.keys(d).length + ')'));
    Object.keys(d).sort().forEach((k) => {
      const t = String(d[k]);
      tout.appendChild(el('p', 'acc-line muted', k + ' = ' + (t.length > 120 ? t.slice(0, 120) + '…' : t)));
    });
    zone.appendChild(tout);
  }

  function boiteModeration(moiRole, toutDeSuite) {
    const b = el('section', 'adm-box adm-wide');
    b.appendChild(el('h3', '', moiRole === 'admin' ? 'Modération (admin)' : 'Modération (modérateur)'));
    const ligne = el('div', 'adm-row acc-row');
    const saisie = champ('Chercher un pseudo (vide : les derniers inscrits)', 'text', { autocomplete: 'off', maxlength: '16' });
    ligne.appendChild(saisie.wrap);
    const liste = el('div', 'acc-list');
    const lancer = async () => {
      liste.textContent = 'Recherche…';
      const q = saisie.input.value.trim();
      const r = await appel('GET', '/api/moderation/utilisateurs?q=' + encodeURIComponent(q), undefined, true);
      liste.textContent = '';
      if (r.status === 401) { expirer('Session expirée : reconnecte-toi.'); return; }
      if (r.status !== 200) { liste.textContent = r.data.erreur || 'Erreur.'; return; }
      if (!r.data.utilisateurs.length) liste.textContent = 'Aucun joueur trouvé.';
      r.data.utilisateurs.forEach((u) => liste.appendChild(ligneUtilisateur(u, moiRole, lancer)));
    };
    saisie.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') lancer(); });
    ligne.appendChild(bouton('Chercher', lancer));
    b.appendChild(ligne);
    b.appendChild(liste);
    if (toutDeSuite) lancer();
    return b;
  }

  function boiteJournal() {
    const b = el('section', 'adm-box adm-wide');
    b.appendChild(el('h3', '', 'Journal des actions'));
    const zone = el('div', 'acc-list');
    const charger = async () => {
      zone.textContent = 'Chargement…';
      const r = await appel('GET', '/api/moderation/journal', undefined, true);
      zone.textContent = '';
      if (r.status === 401) { expirer('Session expirée : reconnecte-toi.'); return; }
      if (r.status !== 200) { zone.textContent = r.data.erreur || 'Erreur.'; return; }
      if (!r.data.entrees.length) zone.textContent = 'Rien pour l\'instant.';
      r.data.entrees.forEach((e) => zone.appendChild(el('p', 'acc-line',
        dateTexte(e.created_at) + ' · ' + e.actor + ' : ' + e.action + ' → ' + e.target)));
    };
    b.appendChild(bouton('Afficher le journal', charger));
    b.appendChild(zone);
    return b;
  }

  // Le panneau admin (onglet « Tous les comptes ») : tous les joueurs, leurs actions, le journal
  function panneauServeur(zone) {
    zone.textContent = '';
    if (!state.session) { zone.appendChild(el('p', 'acc-line', 'Connecte-toi avec ton compte admin.')); return; }
    if (roleActuel() !== 'admin') { zone.appendChild(el('p', 'acc-line', 'Réservé à l’admin.')); return; }
    zone.appendChild(boiteModeration('admin', true));
    zone.appendChild(boiteJournal());
  }

  // ---------- Démarrage ----------
  // Toute écriture de la progression (store de l'app, sons, etc.) déclenche l'envoi
  const setItemOrigine = Storage.prototype.setItem;
  Storage.prototype.setItem = function (cle, valeur) {
    setItemOrigine.call(this, cle, valeur);
    if (this === window.localStorage && estCleJeu(String(cle))) touch();
  };
  window.addEventListener('pagehide', envoyerEnPartant);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') envoyerEnPartant();
  });

  state.session = lireSession();
  verifier();

  window.FlappoCompte = {
    render: render, touch: touch, role: roleActuel, connecte: () => !!state.session, panneauServeur: panneauServeur,
    // appel au serveur avec ton jeton (joueurs, profils) : renvoie { status, data }
    api: (methode, chemin, corps) => appel(methode, chemin, corps, true)
  };
})();
