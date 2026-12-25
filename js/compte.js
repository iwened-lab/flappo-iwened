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
  const RANKS = ['commun', 'rare', 'epique', 'atypique', 'superrare', 'ultra', 'intergalactique', 'impossible', 'ultramega'];
  const ROLES = { joueur: 'Joueur', modo: 'Modérateur', admin: 'Admin' };

  const state = {
    session: null,       // { jeton, pseudo, role }
    applying: false,     // vrai pendant l'écriture de la sauvegarde reçue : pas de renvoi
    chargement: false,   // vrai pendant qu'une connexion va chercher la sauvegarde du compte
    pending: false,      // des modifications attendent d'être envoyées
    sending: false,
    etat: '',            // état affiché : « Sauvegardé à 10:32 », « Envoi… », etc.
    timer: 0,
    form: 'connexion',   // onglet du formulaire : 'connexion' ou 'creation'
    recus: [],           // récompenses appliquées sur ce PC, à accuser avec la prochaine sauvegarde
    inscription: ''      // ce que demande l'inscription : 'code', 'ouvertes' ou 'fermees'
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
    const m = $('compteStatus');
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

  // Numéro de cet appareil, tiré au hasard une fois (hors de la sauvegarde du jeu) : un seul compte par appareil
  function appareil() {
    let a = localStorage.getItem('appareil.v1') || '';
    if (!/^[0-9a-f]{32}$/.test(a)) {
      const t = new Uint8Array(16);
      crypto.getRandomValues(t);
      a = Array.from(t, (b) => b.toString(16).padStart(2, '0')).join('');
      try { localStorage.setItem('appareil.v1', a); } catch (e) { /* stockage bloqué */ }
    }
    return a;
  }

  // ---------- Présence (qui est connecté en ce moment) ----------
  // Un battement par minute tant que le compte est connecté : le serveur sait ainsi qui est là
  let presenceTimer = null;
  async function battement() {
    if (!state.session || !base()) return;
    const r = await appel('POST', '/api/presence', undefined, true);
    if (r.status === 401 || r.status === 403) expirer(r.data.erreur || 'Session terminée : reconnecte-toi.');
  }
  function demarrerPresence() {
    if (presenceTimer || !state.session) return;
    battement();
    presenceTimer = setInterval(battement, 60 * 1000);
  }
  function arreterPresence() {
    clearInterval(presenceTimer);
    presenceTimer = null;
  }

  // Le profil envoyé avant l'ajout du skin le plus rare est ancien sur le serveur.
  // On le renvoie une fois par compte et par appareil, seulement si l'appareil a une progression
  // (une sauvegarde vide ne doit jamais partir). Clé « profil.v2: » : hors de la sauvegarde du jeu.
  function profilKey() {
    return 'profil.v2:' + (state.session ? state.session.pseudo : '');
  }
  function renvoyerProfilUneFois() {
    if (!state.session || localStorage.getItem(profilKey()) || !progressionLocale()) return;
    touch();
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
    if (s) demarrerPresence(); else arreterPresence();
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
      if (it.need === 'admin' && !owned.includes('bird:' + it.id)) return 'créateur';
      return 'roue ou boutique';
    }
    const ajouter = (kind, it) => trouves.push({ kind: kind, it: it, obt: obtention(it) });
    const lists = [['bird', A.BIRDS], ['acc', A.ACCESSORIES], ['pipe', A.PIPES], ['bg', A.BACKGROUNDS]];
    lists.forEach(([kind, liste]) => {
      liste.forEach((it) => {
        if (owned.includes(kind + ':' + it.id) || A.unlocked(it, best, codeA, codeB) || (it.need === 'admin' && roleActuel() === 'admin')) ajouter(kind, it);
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
      // les succès : combien, lesquels, et les 3 épinglés sur le profil
      succes: window.Succes ? window.Succes.nombre() : 0,
      succesIds: window.Succes ? window.Succes.ids() : [],
      badges: window.Succes ? window.Succes.badges() : [],
      serie: Math.max(0, Number((lire('flappo.serie', {}) || {}).n) || 0),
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
    const envoyes = state.recus.slice();
    const r = await appel('PUT', '/api/sauvegarde', { donnees: sauvegardeLocale(), profil: profilLocal(), recus: envoyes }, true);
    state.sending = false;
    if (r.status === 401) { expirer('Session expirée : reconnecte-toi pour sauvegarder ta progression.'); return; }
    if (r.status === 200) {
      state.recus = state.recus.filter((id) => envoyes.indexOf(id) < 0);
      state.etat = 'sauvegardé à ' + heure();
      try { localStorage.setItem(profilKey(), '1'); } catch (e) { /* stockage bloqué */ }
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
        body: JSON.stringify({ donnees: sauvegardeLocale(), profil: profilLocal(), recus: state.recus.slice() })
      });
    } catch (e) { /* tant pis : le prochain lancement renverra tout */ }
  }

  // ---------- Récompenses reçues (ajouts de l'admin, trophées) ----------
  // Chaque récompense est appliquée une seule fois sur ce PC (mémorisé à part, hors sauvegarde),
  // puis accusée par la prochaine sauvegarde : celle qui contient son effet. Pas de double versement.
  function cleRecus() { return 'recus.v1:' + (state.session ? state.session.pseudo : ''); }
  function lireRecus() {
    try { return [].concat(JSON.parse(localStorage.getItem(cleRecus()) || '[]')); } catch (e) { return []; }
  }
  function ecrireRecus(liste) {
    try { localStorage.setItem(cleRecus(), JSON.stringify(liste.slice(-300))); } catch (e) { /* stockage bloqué */ }
  }
  // Les lectures se suivent une par une : deux en même temps appliqueraient deux fois le même cadeau
  let lecture = Promise.resolve();
  function recevoirRecompenses() {
    lecture = lecture.then(lireEnDirect).catch((e) => console.error('Cadeaux illisibles :', e));
    return lecture;
  }
  async function lireEnDirect() {
    // pendant une connexion, la sauvegarde du compte va remplacer celle de ce PC : on attend
    if (!state.session || !window.FlappoJeu || state.chargement) return;
    const pseudo = state.session.pseudo;
    const r = await appel('GET', '/api/recompenses', undefined, true);
    if (r.status === 401 || r.status === 403) { expirer(r.data.erreur || 'Session terminée : reconnecte-toi.'); return; }
    if (r.status !== 200 || !state.session || state.session.pseudo !== pseudo || state.chargement) return;
    if (!r.data || !Array.isArray(r.data.recompenses)) return;
    const vus = lireRecus();
    const nouvelles = [];
    r.data.recompenses.forEach((rec) => {
      if (vus.indexOf(rec.id) < 0) {
        window.FlappoJeu.appliquer(rec);
        vus.push(rec.id);
        nouvelles.push(rec);
      }
      if (state.recus.indexOf(rec.id) < 0) state.recus.push(rec.id);
    });
    if (nouvelles.length) {
      ecrireRecus(vus);
      if (window.Cadeaux) window.Cadeaux.annoncer(nouvelles, pseudo);
      if (window.FlappoJeu.actualiser) window.FlappoJeu.actualiser();
    }
    // en direct : l'Admin Abuse et les trophées suivent sans recharger le site
    if (window.Evenement && window.Evenement.recevoir) window.Evenement.recevoir(r.data.evenement);
    if (window.Quetes && window.Quetes.trophees) window.Quetes.trophees(r.data.trophees);
    if (window.Tresor) window.Tresor.resume(r.data.tresor);
    if (state.recus.length) touch();
  }

  // Toutes les 6 secondes tant que la page est visible, et dès qu'on y revient
  const DIRECT_MS = 6000;
  let enLecture = false;
  setInterval(() => {
    if (document.hidden || enLecture) return;     // réseau lent : on n'empile pas les lectures
    enLecture = true;
    recevoirRecompenses().then(() => { enLecture = false; });
  }, DIRECT_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) recevoirRecompenses(); });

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

  async function connecter(pseudo, mdp, nouveau, code) {
    const corps = { pseudo: pseudo, motDePasse: mdp, appareil: appareil() };
    if (nouveau && code) corps.code = code;
    const r = await appel('POST', nouveau ? '/api/inscription' : '/api/connexion', corps);
    if (r.status !== 200 && r.status !== 201) { setMsg(r.data.erreur || 'Connexion impossible.', true); return; }
    state.chargement = !nouveau;
    ecrireSession({ jeton: r.data.jeton, pseudo: r.data.pseudo, role: r.data.role });
    setMsg('');
    if (nouveau) {
      state.pending = true;
      await envoyer();
      setMsg('Compte créé. Ta progression de ce PC est sauvegardée.');
      render();
      return;
    }
    // si la sauvegarde remplace celle de ce PC, la page se recharge et la lecture en direct repart
    const ok = await chargerSauvegarde();
    if (!ok || !state.applying) state.chargement = false;
    if (ok && !state.applying) render();     // compte encore vide : la page reste, on montre qu'on est connecté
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
      renvoyerProfilUneFois();
      recevoirRecompenses();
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

  async function chargerInscription() {
    const r = await appel('GET', '/api/inscription', undefined, false);
    if (r.status !== 200) return;
    state.inscription = r.data.mode;
    if (!state.session && state.form === 'creation') render();
  }

  function vueConnexion() {
    const grille = el('div', 'adm-grid');
    const boite = el('section', 'adm-box adm-wide');
    const creation = state.form === 'creation';
    const onglets = el('div', 'adm-segments');
    [['connexion', 'Se connecter'], ['creation', 'Créer un compte']].forEach(([id, nom]) => {
      const b = el('button', (id === 'creation') === creation ? 'on' : '', nom);
      b.type = 'button';
      b.addEventListener('click', () => {
        state.form = id;
        if (id === 'creation') state.inscription = '';
        render();
      });
      onglets.appendChild(b);
    });
    boite.appendChild(onglets);

    const pseudo = champ('Pseudo (3 à 16 : lettres, chiffres, _ ou -)', 'text', { autocomplete: 'username', maxlength: '16' });
    const mdp = champ(creation ? 'Mot de passe (8 caractères minimum)' : 'Mot de passe', 'password',
      { autocomplete: creation ? 'new-password' : 'current-password', maxlength: '128' });
    boite.appendChild(pseudo.wrap);
    boite.appendChild(mdp.wrap);
    // code d'invitation : demandé seulement si l'admin l'exige
    let invitation = null;
    if (creation) {
      if (!state.inscription) chargerInscription();
      if (state.inscription === 'fermees') {
        boite.appendChild(el('p', 'acc-line', 'Les inscriptions sont fermées pour le moment.'));
        grille.appendChild(boite);
        return grille;
      }
      if (state.inscription !== 'ouvertes') {
        invitation = champ('Code d’invitation (demande-le à l’admin)', 'text', { autocomplete: 'off', maxlength: '20', placeholder: 'INV-XXXX-XXXX', autocapitalize: 'characters' });
        boite.appendChild(invitation.wrap);
      }
    }

    const go = bouton(creation ? 'Créer mon compte' : 'Me connecter', async () => {
      const p = pseudo.input.value.trim();
      const m = mdp.input.value;
      if (!PSEUDO_RE.test(p)) { setMsg('Pseudo : 3 à 16 caractères, lettres, chiffres, _ ou - seulement.', true); return; }
      if (creation && (m.length < 8 || m.length > 128)) { setMsg('Mot de passe : entre 8 et 128 caractères.', true); return; }
      if (!creation && m.length === 0) { setMsg('Écris ton mot de passe.', true); return; }
      const code = invitation ? invitation.input.value.trim() : '';
      if (invitation && !code) { setMsg('Écris ton code d’invitation.', true); return; }
      go.disabled = true;
      setMsg(creation ? 'Création du compte…' : 'Connexion…');
      await connecter(p, m, creation, code);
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
    boite.appendChild(lignePseudo('Pseudo : ', moi.pseudo, role));
    boite.appendChild(el('p', 'acc-line', 'Rôle : ' + (ROLES[role] || role)));
    const sync = el('p', 'acc-line', 'Sauvegarde : ' + (state.etat || 'à jour'));
    sync.id = 'compteSync';
    boite.appendChild(sync);
    boite.appendChild(el('p', 'acc-line', 'Meilleur score : ' + p.meilleurScore));
    boite.appendChild(el('p', 'acc-line', 'Argent : ' + p.argent.toLocaleString('fr-FR') + ' Flappo Money'));
    boite.appendChild(el('p', 'acc-line', 'Objet le plus rare : ' +
      (p.cosmetique ? p.cosmetique + ' (' + p.rarete + ', ' + p.obtention + ')' : 'aucun pour l\'instant')));
    boite.appendChild(el('p', 'acc-line', p.nbCosmetiques + ' cosmétique(s) débloqué(s)'));
    if (window.Succes) {
      const l = el('p', 'acc-line');
      l.append('Succès : ' + window.Succes.nombre() + ' sur ' + window.Succes.total + '  ', window.Succes.pastilles(window.Succes.badges()));
      boite.appendChild(l);
      boite.appendChild(bouton('Mes succès (choisis 3 badges à afficher)', () => window.FlappoOuvrir && window.FlappoOuvrir('succes'), 'wide'));
    }
    boite.appendChild(boiteMotDePasse());
    boite.appendChild(bouton('Se déconnecter', deconnecter, 'wide danger'));
    grille.appendChild(boite);

    grille.appendChild(boiteProfil());
    if (role === 'modo' || role === 'admin') {
      boite.appendChild(bouton(role === 'admin' ? 'Ouvrir le panneau admin' : 'Ouvrir la modération', () => window.FlappoOuvrir && window.FlappoOuvrir('admin'), 'wide'));
    }
    return grille;
  }

  function boiteMotDePasse() {
    const pli = el('details', 'adm-pli');
    pli.appendChild(el('summary', '', 'Changer mon mot de passe'));
    const ancien = champ('Mot de passe actuel', 'password', { autocomplete: 'current-password', maxlength: '128' });
    const nouveau = champ('Nouveau mot de passe (8 caractères minimum, ni ton prénom ni une date)', 'password', { autocomplete: 'new-password', maxlength: '128' });
    pli.appendChild(ancien.wrap);
    pli.appendChild(nouveau.wrap);
    pli.appendChild(bouton('Enregistrer', async () => {
      const a = ancien.input.value, n = nouveau.input.value;
      if (!a) { setMsg('Écris ton mot de passe actuel.', true); return; }
      if (n.length < 8 || n.length > 128) { setMsg('Nouveau mot de passe : entre 8 et 128 caractères.', true); return; }
      const r = await appel('POST', '/api/compte/mot-de-passe', { ancien: a, nouveau: n }, true);
      if (r.status !== 200) { setMsg(r.data.erreur || 'Changement impossible.', true); return; }
      ancien.input.value = '';
      nouveau.input.value = '';
      pli.open = false;
      setMsg('Mot de passe changé. Tes autres appareils sont déconnectés.');
    }, 'wide'));
    return pli;
  }

  function lignePseudo(avant, nom, role, apres) {
    const p = el('p', 'acc-line');
    p.append(avant, window.ARCADE.util.pseudo(nom, role), apres || '');
    return p;
  }

  function affichageProfil(zone, d) {
    const pr = d.profil || {};
    zone.appendChild(lignePseudo('', d.pseudo, d.role, d.banni ? '  (banni)' : ''));
    zone.appendChild(el('p', 'acc-line', 'Rôle : ' + (ROLES[d.role] || d.role)));
    zone.appendChild(el('p', 'acc-line', 'Inscrit le ' + dateTexte(d.inscrit)));
    zone.appendChild(el('p', 'acc-line', 'Meilleur score : ' + (pr.meilleurScore || 0)));
    zone.appendChild(el('p', 'acc-line', 'Argent : ' + (pr.argent || 0).toLocaleString('fr-FR') + ' Flappo Money'));
    zone.appendChild(el('p', 'acc-line', 'Objet le plus rare : ' +
      (pr.cosmetique ? pr.cosmetique + ' (' + pr.rarete + ', ' + pr.obtention + ')' : 'aucun')));
    zone.appendChild(el('p', 'acc-line', 'Cosmétiques débloqués : ' + (pr.nbCosmetiques || 0)));
    if (window.Succes && (pr.succes || (pr.badges || []).length)) {
      const l = el('p', 'acc-line');
      l.append('Succès : ' + (pr.succes || 0) + '  ', window.Succes.pastilles(pr.badges));
      zone.appendChild(l);
    }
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
  demarrerPresence();
  verifier();

  window.FlappoCompte = {
    render: render, touch: touch, role: roleActuel, connecte: () => !!state.session,
    adresse: () => base(),
    pseudo: () => (state.session ? state.session.pseudo : ''),
    expirer: expirer,
    // appel au serveur avec ton jeton (joueurs, profils) : renvoie { status, data }
    api: (methode, chemin, corps) => appel(methode, chemin, corps, true),
    // appel public, sans jeton (événement, etc.)
    publique: (chemin) => appel('GET', chemin, undefined, false),
    // relit la file de récompenses tout de suite (ex. après avoir récupéré un palier de trophées)
    recompenses: () => recevoirRecompenses()
  };
})();
