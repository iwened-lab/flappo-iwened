/* Gemmes et boîtes. Le serveur compte et tire au sort ; ce fichier affiche :
 *  - l'écran « Boîtes » (ouverture en trois tapes, comme dans les jeux de boîtes) ;
 *  - l'écran « Mon style » (animations à acheter ou à enlever, niveau de l'oiseau) ;
 *  - la fenêtre « compléter avec des gemmes » quand il manque de la Flappo Money.
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, E = window.Effets;
  const $ = (id) => document.getElementById(id);
  const nombre = (n) => Number(n || 0).toLocaleString('fr-FR');

  const RARETES = [
    { id: 'commun', nom: 'Commune', couleur: '#9aa3b2', contenu: 'Flappo Money ou quelques gemmes' },
    { id: 'rare', nom: 'Rare', couleur: '#3b82f6', contenu: 'Flappo Money, gemmes ou trophées' },
    { id: 'epique', nom: 'Épique', couleur: '#a855f7', contenu: 'gros lot, gemmes, animation ou skin épique' },
    { id: 'mega', nom: 'Méga', couleur: '#ec4899', contenu: 'skin super rare, animation ou beaucoup de gemmes' },
    { id: 'legendaire', nom: 'Légendaire', couleur: '#fbbf24', contenu: 'skin ultra rare ou 80 gemmes' }
  ];
  const GROUPES = { bird: A.BIRDS, acc: A.ACCESSORIES, pipe: A.PIPES, bg: A.BACKGROUNDS };
  const SORTES = { bird: 'Oiseau', acc: 'Accessoire', pipe: 'Tuyau', bg: 'Décor' };
  const BONUS_PAR_NIVEAU = 0.1;     // + 10 % de Flappo Money par niveau au-dessus du premier

  let etat = null;                  // réponse complète du serveur
  let resume = null;                // { gemmes, boites } de la lecture en direct
  let cache = { niveaux: {}, animations: [] };     // pour jouer sans attendre le serveur
  let message = '';
  let occupe = false;

  const connecte = () => !!window.FlappoCompte && window.FlappoCompte.connecte();
  const pseudo = () => (window.FlappoCompte && window.FlappoCompte.pseudo ? window.FlappoCompte.pseudo() : '');
  const api = (m, c, corps) => (window.FlappoCompte ? window.FlappoCompte.api(m, c, corps) : Promise.resolve({ status: 0, data: {} }));
  const jeu = () => window.FlappoJeu;
  const sonner = (n) => { if (window.Sound) window.Sound.coin(n); };

  function el(tag, classe, texte) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    return e;
  }
  function bouton(texte, classe, action) {
    const b = el('button', classe, texte);
    b.type = 'button';
    b.addEventListener('click', () => action(b));
    return b;
  }
  function toile(largeur, hauteur, classe) {
    const c = el('canvas', classe);
    c.width = largeur;
    c.height = hauteur;
    return c;
  }
  function iconeGemme(taille) {
    const c = toile(taille * 2, taille * 2, 'gemme-ico');
    c.style.width = c.style.height = taille + 'px';
    E.gemme(c.getContext('2d'), taille, taille, taille * 0.9);
    return c;
  }
  // « 30 » suivi d'une petite gemme
  function prix(n) {
    const s = el('span', 'prix-gemmes', nombre(n) + ' ');
    s.appendChild(iconeGemme(16));
    return s;
  }

  // ---------- Ce qu'on a ----------
  const solde = () => (etat ? etat.gemmes : resume ? resume.gemmes : 0);
  const boites = () => (etat ? etat.boites : resume ? resume.boites : 0);

  function lireCache() {
    cache = { niveaux: {}, animations: [] };
    try {
      const c = JSON.parse(localStorage.getItem('tresor.cache:' + pseudo()) || 'null');
      if (c && c.niveaux && Array.isArray(c.animations)) cache = c;
    } catch (e) { /* illisible : on attendra le serveur */ }
  }
  function ecrireCache() {
    if (!etat) return;
    cache = { niveaux: etat.niveaux, animations: etat.animations };
    try { localStorage.setItem('tresor.cache:' + pseudo(), JSON.stringify(cache)); } catch (e) { /* stockage bloqué */ }
  }
  function recevoir(donnees) {
    etat = donnees;
    resume = { gemmes: donnees.gemmes, boites: donnees.boites };
    ecrireCache();
    majAffichage();
  }
  async function rafraichir() {
    if (!connecte()) return;
    const r = await api('GET', '/api/tresor');
    if (r.status === 200) recevoir(r.data);
    dessinerSiOuvert();
  }
  // La lecture en direct donne les totaux : s'ils ont changé (cadeau, quête), on relit tout
  function resumer(t) {
    if (!t || !connecte()) return;
    const change = !resume || resume.gemmes !== t.gemmes || resume.boites !== t.boites;
    resume = { gemmes: t.gemmes, boites: t.boites };
    if (change) {
      majAffichage();
      rafraichir();
    }
  }

  const niveau = (id) => (connecte() ? Math.max(1, Math.min(5, Number(cache.niveaux[id]) || 1)) : 1);
  const bonus = (id) => 1 + (niveau(id) - 1) * BONUS_PAR_NIVEAU;
  const possede = (anim) => connecte() && cache.animations.includes(anim);

  // La pastille du haut et le numéro sur le bouton « Boîtes »
  function majAffichage() {
    const g = $('pillGems');
    if (g) {
      g.classList.toggle('hidden', !connecte() || !resume);
      if (resume) {
        g.textContent = '';
        g.append(iconeGemme(18), ' ' + nombre(solde()));
      }
    }
    const badge = $('boitesBadge');
    if (badge) {
      const n = connecte() && resume ? boites() : 0;
      badge.textContent = n > 99 ? '99+' : String(n);
      badge.classList.toggle('hidden', !n);
    }
  }

  // ---------- Petite fenêtre oui / non ----------
  function demander(titre, texte, oui, contenu) {
    return new Promise((fin) => {
      const fond = el('div', 'cadeau-fond question');
      const boite = el('section', 'cadeau');
      boite.setAttribute('role', 'dialog');
      boite.setAttribute('aria-modal', 'true');
      boite.setAttribute('aria-label', titre);
      boite.appendChild(el('h2', '', titre.replace(' ?', String.fromCharCode(160) + '?')));
      if (texte) boite.appendChild(el('p', 'question-texte', texte));
      if (contenu) boite.appendChild(contenu);
      const repondre = (v) => { fond.remove(); fin(v); };
      boite.appendChild(bouton(oui, 'cadeau-ok', () => repondre(true)));
      boite.appendChild(bouton('Annuler', 'cadeau-non', () => repondre(false)));
      fond.appendChild(boite);
      document.body.appendChild(fond);
    });
  }

  // ---------- Compléter avec des gemmes ----------
  const taux = () => (etat ? etat.catalogue.taux : 500);
  // Combien de gemmes il faudrait pour ce prix (0 si tu as assez d'argent, ou pas assez de gemmes)
  function manque(prixFM) {
    if (!connecte() || !jeu()) return 0;
    const trou = prixFM - jeu().argent();
    if (trou <= 0) return 0;
    const n = Math.ceil(trou / taux());
    return n <= solde() ? n : 0;
  }
  // Renvoie vrai si, après la réponse, il y a assez d'argent pour acheter
  async function completer(prixFM, quoi) {
    const n = manque(prixFM);
    if (!n || occupe) return false;
    const lignes = el('div', 'paiement');
    const paye = Math.max(0, prixFM - n * taux());                  // la part payée en Flappo Money
    const reste = jeu().argent() + n * taux() - prixFM;             // ce qu'il y aura après l'achat
    const a = el('p', '', 'Prix : ' + nombre(prixFM) + ' Flappo Money');
    const b = el('p', 'paiement-gemmes', 'Tu paies : ' + (paye ? nombre(paye) + ' Flappo Money + ' : ''));
    b.appendChild(prix(n));
    const c = el('p', '', 'Il te restera : ' + nombre(reste) + ' Flappo Money et ');
    c.appendChild(prix(solde() - n));
    const d = el('p', 'muted', '1 gemme = ' + nombre(taux()) + ' Flappo Money');
    lignes.append(a, b, c, d);
    if (!(await demander('Compléter avec des gemmes ?', quoi, 'PAYER', lignes))) return false;
    occupe = true;
    const r = await api('POST', '/api/tresor/payer', { gemmes: n });
    occupe = false;
    if (r.status !== 200) { jeu().toast(r.data.erreur || 'Paiement impossible.'); return false; }
    jeu().crediter(r.data.argent);
    recevoir(r.data);
    return jeu().argent() >= prixFM;
  }

  // ---------- Écran « Boîtes » ----------
  function sansCompte(corps, texte) {
    const vide = el('div', 'trophees-vide');
    const c = toile(160, 160, 'boite-grande');
    E.boite(c.getContext('2d'), 80, 92, 52, '#a855f7', 0);
    vide.appendChild(c);
    vide.appendChild(el('p', '', texte));
    vide.appendChild(bouton('ME CONNECTER', 'quete-btn', () => window.FlappoOuvrir && window.FlappoOuvrir('compte')));
    corps.appendChild(vide);
  }

  function dessinerBoites() {
    const corps = $('boitesBody');
    if (!corps) return;
    corps.textContent = '';
    if (!connecte()) { sansCompte(corps, 'Connecte-toi à ton compte pour gagner des boîtes et des gemmes.'); return; }
    if (!etat) { corps.appendChild(el('p', 'muted', 'Chargement…')); return; }

    const tete = el('div', 'tresor-tete');
    const g = el('b', '', nombre(etat.gemmes) + ' ');
    g.appendChild(iconeGemme(22));
    tete.append(g, el('b', '', nombre(etat.boites) + (etat.boites > 1 ? ' boîtes' : ' boîte')));
    corps.appendChild(tete);
    if (etat.chance > 1) corps.appendChild(el('p', 'tresor-chance', 'Admin Abuse : chance × ' + etat.chance + ' dans les boîtes !'));

    const scene = toile(320, 220, 'boite-grande');
    const ctx = scene.getContext('2d');
    const peindre = (t) => {
      ctx.clearRect(0, 0, 320, 220);
      const saut = etat.boites > 0 ? Math.abs(Math.sin(t * 2.6)) * 10 : 0;
      E.boite(ctx, 160, 134 - saut, 66, etat.boites > 0 ? '#a855f7' : '#b9b5c6', 0);
    };
    peindre(0);
    if (U.motion) U.live.push({ draw: peindre });
    corps.appendChild(scene);

    const ouvrir = bouton(etat.boites > 0 ? 'OUVRIR UNE BOÎTE' : 'Plus de boîte pour l’instant', 'play boite-go', ouvrirUne);
    ouvrir.disabled = !etat.boites;
    scene.addEventListener('click', () => { if (etat && etat.boites > 0) ouvrirUne(); });
    corps.appendChild(ouvrir);
    if (message) corps.appendChild(el('p', 'quetes-msg', message));

    const offertes = el('div', 'boites-offertes');
    if (etat.boiteJour) offertes.appendChild(bouton('🎁 Prendre la boîte du jour', 'quete-btn', (b) => prendre(b, '/api/boites/jour')));
    if (etat.boiteEvenement) offertes.appendChild(bouton('⚡ Prendre la boîte Admin Abuse', 'quete-btn', (b) => prendre(b, '/api/boites/evenement')));
    if (offertes.children.length) corps.appendChild(offertes);

    corps.appendChild(el('p', 'muted boites-aide', 'Pour avoir des boîtes : finis des quêtes (1 boîte, ou 2 pour une quête de la semaine), prends la boîte du jour, ou utilise un code.'));

    corps.appendChild(el('h3', 'odds-title', 'Les chances exactes' + (etat.chance > 1 ? ' (chance × ' + etat.chance + ')' : '')));
    const liste = el('div', 'boites-chances');
    for (const r of RARETES) {
      const l = el('div', 'boite-chance');
      const pastille = el('i');
      pastille.style.background = r.couleur;
      const texte = el('span', '');
      texte.append(el('b', '', r.nom), el('small', '', r.contenu));
      l.append(pastille, texte, el('em', '', String(etat.chances[r.id]).replace('.', ',') + ' %'));
      liste.appendChild(l);
    }
    corps.appendChild(liste);
  }

  async function prendre(b, chemin) {
    b.disabled = true;
    const r = await api('POST', chemin, {});
    if (r.status === 200) { message = 'Boîte ajoutée !'; recevoir(r.data); sonner(1); }
    else message = r.data.erreur || 'Impossible pour l’instant.';
    dessinerBoites();
  }

  // Le serveur tire au sort d'abord ; les trois tapes ne font que dévoiler la rareté
  async function ouvrirUne() {
    if (occupe || !etat || !etat.boites) return;
    occupe = true;
    message = '';
    const r = await api('POST', '/api/boites/ouvrir', {});
    if (r.status !== 200) {
      occupe = false;
      message = r.data.erreur || 'Impossible pour l’instant.';
      rafraichir();
      return;
    }
    montrerOuverture(r.data);
  }

  function nomDuGain(gain) {
    if (gain.type === 'argent') return '+' + nombre(gain.valeur) + ' Flappo Money';
    if (gain.type === 'gemmes') return '+' + nombre(gain.valeur) + ' gemme' + (gain.valeur > 1 ? 's' : '');
    if (gain.type === 'trophees') return '+' + gain.valeur + ' trophée' + (gain.valeur > 1 ? 's' : '');
    if (gain.type === 'animation') return 'Animation « ' + (E.NOMS[gain.valeur] || gain.valeur) + ' » (à équiper dans Mon style)';
    const item = cosmetique(gain.valeur);
    return item ? SORTES[item.sorte] + ' ' + item.item.name + ' !' : 'Nouveau skin !';
  }
  function cosmetique(cle) {
    const i = String(cle).indexOf(':');
    const sorte = String(cle).slice(0, i);
    const item = GROUPES[sorte] && GROUPES[sorte].find((x) => x.id === String(cle).slice(i + 1));
    return item ? { sorte: sorte, item: item } : null;
  }
  function imageDuGain(gain) {
    if (gain.type === 'cosmetique') {
      const c = cosmetique(gain.valeur);
      if (c) {
        const image = window.Atelier.preview(c.sorte, c.item, jeu().choix());
        image.className = 'gain-skin';
        return image;
      }
    }
    const cv = toile(320, 240, 'gain-image');
    const g = cv.getContext('2d');
    if (gain.type === 'gemmes') {
      E.gemme(g, 100, 140, 40);
      E.gemme(g, 220, 146, 36);
      E.gemme(g, 160, 100, 64);
    } else if (gain.type === 'argent') {
      U.drawCoin(g, 100, 150, 40);
      U.drawCoin(g, 222, 154, 40);
      U.drawCoin(g, 160, 108, 58);
    } else if (gain.type === 'animation') {
      apercuEffet(cv, gain.valeur);
    } else {
      g.font = '130px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('🏆', 160, 124);
    }
    return cv;
  }

  function montrerOuverture(data) {
    const final = Math.max(0, RARETES.findIndex((x) => x.id === data.rarete));
    const fond = el('div', 'cadeau-fond ouverture');
    const carte = el('section', 'ouverture-carte');
    const titre = el('h2', '', 'Tape la boîte !');
    const scene = toile(360, 300, 'ouverture-scene');
    const ctx = scene.getContext('2d');
    const aide = el('p', 'ouverture-aide', 'Encore 3 tapes');
    carte.append(titre, scene, aide);
    fond.appendChild(carte);
    document.body.appendChild(fond);

    let tapes = 0, secousse = 0, fini = false;
    let montre = RARETES[0];
    const debut = performance.now();
    const peindre = (ms) => {
      if (!fond.isConnected && ms > debut + 500) return;
      const t = ms / 1000;
      secousse = Math.max(0, secousse - 0.03);
      ctx.clearRect(0, 0, 360, 300);
      // des rayons de la couleur de la rareté
      ctx.save();
      ctx.translate(180, 170);
      ctx.rotate(U.motion ? t * 0.5 : 0);
      ctx.fillStyle = montre.couleur;
      ctx.globalAlpha = 0.18 + tapes * 0.07;
      for (let i = 0; i < 12; i++) {
        ctx.rotate(Math.PI / 6);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-24, -170);
        ctx.lineTo(24, -170);
        ctx.fill();
      }
      ctx.restore();
      const angle = Math.sin(t * 60) * secousse * 0.25;
      ctx.save();
      ctx.translate(180, 180);
      ctx.rotate(angle);
      E.boite(ctx, 0, 0, 78 + tapes * 5, montre.couleur, 0);
      ctx.restore();
      if (!fini) requestAnimationFrame(peindre);
    };
    requestAnimationFrame(peindre);

    const reveler = () => {
      fini = true;
      const r = RARETES[final];
      carte.textContent = '';
      carte.style.setProperty('--rarete', r.couleur);
      const t = el('h2', 'ouverture-rarete', r.nom + ' !');
      const image = imageDuGain(data.gain);
      const nom = el('p', 'ouverture-gain', nomDuGain(data.gain));
      carte.append(t, image, nom);
      const suite = async () => {
        fond.remove();
        occupe = false;
        recevoir(data.etat);
        // l'argent et les skins passent par la file : on les reçoit tout de suite
        if (window.FlappoCompte.recompenses) await window.FlappoCompte.recompenses();
        if (data.gain.type === 'trophees' && window.Quetes) window.Quetes.rafraichir();
        dessinerSiOuvert();
      };
      if (data.etat.boites > 0) {
        carte.appendChild(bouton('OUVRIR LA SUIVANTE (' + data.etat.boites + ')', 'cadeau-ok', async () => { await suite(); ouvrirUne(); }));
        carte.appendChild(bouton('Fermer', 'cadeau-non', suite));
      } else {
        carte.appendChild(bouton('Super !', 'cadeau-ok', suite));
      }
      sonner(final >= 3 ? 2 : final >= 1 ? 1 : 0);
    };

    const taper = () => {
      if (fini) return;
      tapes++;
      secousse = 1;
      montre = RARETES[Math.min(final, Math.ceil(final * tapes / 3))];
      titre.textContent = montre.nom;
      titre.style.color = montre.couleur;
      aide.textContent = tapes >= 3 ? 'Elle s’ouvre…' : 'Encore ' + (3 - tapes) + ' tape' + (3 - tapes > 1 ? 's' : '');
      sonner(Math.min(2, tapes - 1));
      if (tapes >= 3) setTimeout(reveler, U.motion ? 450 : 0);
    };
    scene.addEventListener('pointerdown', taper);
    if (!U.motion) reveler();
  }

  // ---------- Écran « Mon style » ----------
  // Un aperçu d'effet : l'oiseau vole sur place, avec la traînée, le saut ou la chute
  function apercuEffet(cv, anim, style) {
    const g = cv.getContext('2d');
    const effets = E.creer();
    const W = cv.width, H = cv.height;
    const choix = jeu().choix();
    let dernier = 0, chrono = 0, chute = 0;
    const s = style || { [anim.split(':')[0]]: anim };
    const peindre = (t) => {
      const dt = Math.min(0.05, Math.max(0, t - dernier)) || 0.033;
      dernier = t;
      chrono += dt;
      chute += dt;
      const y = H * 0.55 + Math.sin(t * 6) * H * 0.06;
      const x = W * 0.6;
      if (chrono > 0.55) { chrono = 0; effets.saut(x, y, s.saut, choix.bird.body); }
      if (s.chute && chute > 2.2) { chute = 0; effets.chute(x, y, s.chute); }
      effets.trainee(x - 14, y, dt, s.trainee);
      effets.update(dt);
      const fond = g.createLinearGradient(0, 0, 0, H);
      fond.addColorStop(0, choix.bg.top);
      fond.addColorStop(1, choix.bg.bottom);
      g.fillStyle = fond;
      g.fillRect(0, 0, W, H);
      effets.derriere(g);
      U.drawBird(g, { x: x, y: y, r: 26, bird: choix.bird, acc: choix.acc.id, flap: Math.sin(t * 20), t: t, sansAura: s.aura === false });
      E.niveau(g, x, y, 26, niveau(choix.bird.id), t);
      effets.devant(g);
    };
    // quelques pas d'avance pour que l'image fixe montre déjà l'effet
    for (let i = 1; i <= 24; i++) peindre(i * 0.033);
    if (U.motion) U.live.push({ draw: peindre });
    return effets;
  }

  async function acheter(article) {
    const p = etat.catalogue.animations[article];
    if (etat.gemmes < p) { jeu().toast('Pas assez de gemmes : il t’en manque ' + (p - etat.gemmes)); return; }
    const ok = await demander('Acheter cette animation ?', '« ' + E.NOMS[article] + ' » pour ' + p + ' gemmes.', 'ACHETER');
    if (!ok || occupe) return;
    occupe = true;
    const r = await api('POST', '/api/tresor/acheter', { article: article });
    occupe = false;
    if (r.status !== 200) { jeu().toast(r.data.erreur || 'Achat impossible.'); rafraichir(); return; }
    recevoir(r.data);
    jeu().reglerAnim(article.split(':')[0], article);      // équipée tout de suite
    jeu().toast('« ' + E.NOMS[article] + ' » équipée !');
    sonner(2);
    dessinerStyle();
  }
  async function ameliorer(id) {
    if (occupe) return;
    occupe = true;
    const r = await api('POST', '/api/tresor/ameliorer', { oiseau: id });
    occupe = false;
    if (r.status !== 200) { jeu().toast(r.data.erreur || 'Impossible pour l’instant.'); rafraichir(); return; }
    recevoir(r.data);
    jeu().toast('Niveau ' + r.data.niveaux[id] + ' !');
    sonner(2);
    dessinerStyle();
  }

  function dessinerStyle() {
    const corps = $('styleBody');
    if (!corps) return;
    U.live.length = 0;
    corps.textContent = '';
    if (!connecte()) { sansCompte(corps, 'Connecte-toi à ton compte pour personnaliser ton oiseau avec des gemmes.'); return; }
    if (!etat) { corps.appendChild(el('p', 'muted', 'Chargement…')); return; }

    const style = jeu().anim();
    const choix = jeu().choix();
    const actif = {};
    for (const c of E.CATEGORIES) if (style[c.id] && possede(style[c.id])) actif[c.id] = style[c.id];
    actif.aura = style.aura;

    const tete = el('div', 'tresor-tete');
    const g = el('b', '', nombre(etat.gemmes) + ' ');
    g.appendChild(iconeGemme(22));
    tete.appendChild(g);
    corps.appendChild(tete);

    const vue = toile(360, 190, 'style-vue');
    corps.appendChild(vue);
    const effets = apercuEffet(vue, 'trainee:', actif);
    vue.addEventListener('pointerdown', () => effets.chute(vue.width * 0.6, vue.height * 0.55, actif.chute));

    // Niveau de l'oiseau porté
    const n = niveau(choix.bird.id);
    const bloc = el('section', 'style-bloc');
    bloc.appendChild(el('h3', '', choix.bird.name + ' · niveau ' + n + ' / ' + etat.catalogue.niveauMax));
    bloc.appendChild(el('p', 'muted', n > 1 ? '+' + (n - 1) * 10 + ' % de Flappo Money en jouant avec lui.' : 'Chaque niveau : + 10 % de Flappo Money en jouant avec lui, et une étoile.'));
    if (n < etat.catalogue.niveauMax) {
      const p = etat.catalogue.niveaux[n + 1];
      const b = bouton('AMÉLIORER · ', 'quete-btn', () => ameliorer(choix.bird.id));
      b.appendChild(prix(p));
      b.disabled = etat.gemmes < p;
      bloc.appendChild(b);
      if (etat.gemmes < p) bloc.appendChild(el('p', 'muted', 'Il te manque ' + (p - etat.gemmes) + ' gemmes.'));
    } else {
      bloc.appendChild(el('p', 'quetes-msg', 'Niveau maximum : cet oiseau est au top !'));
    }
    corps.appendChild(bloc);

    for (const cat of E.CATEGORIES) {
      const sec = el('section', 'style-bloc');
      sec.appendChild(el('h3', '', cat.nom));
      sec.appendChild(el('p', 'muted', cat.aide));
      const grille = el('div', 'style-grille');
      const aucune = bouton('', 'style-choix' + (actif[cat.id] ? '' : ' on'), () => { jeu().reglerAnim(cat.id, ''); dessinerStyle(); });
      aucune.append(el('b', '', 'Aucune'), el('small', '', actif[cat.id] ? 'enlever' : 'équipé ✓'));
      grille.appendChild(aucune);
      for (const article of Object.keys(etat.catalogue.animations).filter((x) => x.indexOf(cat.id + ':') === 0)) {
        const eue = etat.animations.includes(article);
        const on = actif[cat.id] === article;
        const b = bouton('', 'style-choix' + (on ? ' on' : '') + (eue ? '' : ' a-vendre'), () => {
          if (!eue) { acheter(article); return; }
          jeu().reglerAnim(cat.id, article);
          dessinerStyle();
        });
        const sous = el('small', '', on ? 'équipé ✓' : eue ? 'équiper' : '');
        if (!eue) sous.appendChild(prix(etat.catalogue.animations[article]));
        b.append(el('b', '', E.NOMS[article]), sous);
        grille.appendChild(b);
      }
      sec.appendChild(grille);
      corps.appendChild(sec);
    }

    const reglages = el('section', 'style-bloc');
    reglages.appendChild(el('h3', '', 'Mes réglages'));
    for (const [cle, texte] of [['aura', 'Aura autour de l’oiseau (selon sa rareté)'], ['secousse', 'Secousse de l’écran quand je perds']]) {
      const l = el('label', 'check');
      const c = el('input');
      c.type = 'checkbox';
      c.checked = style[cle] !== false;
      c.addEventListener('change', () => { jeu().reglerAnim(cle, c.checked); dessinerStyle(); });
      l.append(c, ' ' + texte);
      reglages.appendChild(l);
    }
    reglages.appendChild(el('p', 'muted', 'Pour tout couper d’un coup : « Mode léger » sur l’accueil.'));
    corps.appendChild(reglages);
  }

  // ---------- Ouverture des écrans ----------
  const visible = (id) => { const e = $(id); return !!e && !e.classList.contains('hidden'); };
  function dessinerSiOuvert() {
    if (visible('boites')) { U.live.length = 0; dessinerBoites(); }
    else if (visible('style')) dessinerStyle();
  }
  async function ouvrirBoites() {
    message = '';
    dessinerBoites();
    await rafraichir();
  }
  async function ouvrirStyle() {
    dessinerStyle();
    await rafraichir();
  }

  // Connexion ou déconnexion : on repart de zéro
  function session() {
    etat = null;
    resume = null;
    lireCache();
    majAffichage();
    if (connecte()) rafraichir();
  }
  window.addEventListener('flappo-session', () => {
    if (connecte() && etat) return;          // même session (le rôle vient d'être relu) : rien à refaire
    session();
  });

  const pastille = $('pillGems');
  if (pastille) pastille.addEventListener('click', () => window.FlappoOuvrir && window.FlappoOuvrir('boites'));

  window.Tresor = {
    resume: resumer,
    rafraichir: rafraichir,
    demarrer: session,
    ouvrirBoites: ouvrirBoites,
    ouvrirStyle: ouvrirStyle,
    manque: manque,
    completer: completer,
    gemmes: solde,
    niveau: niveau,
    bonus: bonus,
    possede: possede
  };
})();
