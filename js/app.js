/* Flappo Iwened : accueil simple, jeux plein écran, calculatrice et Collection */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util;
  const Sound = window.Sound;
  const H = 700;                       // hauteur logique ; la largeur suit la fenêtre
  const STEP = 1 / 60;
  const size = { W: 1000, H: H };
  let scale = 1;                       // pixels d'écran par unité de jeu
  const fmt = (n) => n.toLocaleString('fr-FR');
  // Prix d'une fusion de deux oiseaux, en Flappo Money (la monnaie du jeu)
  const FUSION_COST = 25000;

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const el = {
    home: $('home'), calc: $('calc'), shop: $('shop'), classement: $('classement'), succes: $('succes'), garage: $('garage'), wheel: $('wheel'), admin: $('admin'), compte: $('compte'), joueurs: $('joueurs'), quetes: $('quetes'), codes: $('codes'), boites: $('boites'), style: $('style'), discussion: $('discussion'), toast: $('toast'),
    tiles: $('tiles'), play: $('btnPlay'), goHome: $('btnHome'), full: $('btnFull'),
    lowPower: $('lowPower'), calcExpr: $('calcExpr'), calcOut: $('calcOut'), calcKeys: $('calcKeys'),
    pill: $('moneyPill'), pillAmount: $('pillAmount'), pillBoost: $('pillBoost'), pillCoin: $('pillCoin'), sound: $('soundOn'),
    transi: $('transi'), aide: $('aide'), aideIco: $('aideIco'), aideTitre: $('aideTitre'), aideTexte: $('aideTexte'), aideOk: $('aideOk'), btnAide: $('btnAide'), bienvenue: $('bienvenue')
  };
  let shopTile = null;
  let adminTile = null;
  let joueursTile = null;
  let discussionTile = null;
  let quetesTile = null;
  let succesTuile = null;
  // icône du bouton Admin : un terminal vert
  const ICON_ADMIN = '<svg class="ico-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="2.5" y="4" width="19" height="16" rx="2.5" fill="#06180e" stroke="#2dff7a" stroke-width="1.6"/><path d="M6 9.2l3 2.6-3 2.6" fill="none" stroke="#2dff7a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M11.5 15.2h5.5" stroke="#2dff7a" stroke-width="1.8" stroke-linecap="round"/></svg>';

  // ---------- Stockage local protégé ----------
  const store = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem(key);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignoré */ }
    }
  };

  // ---------- Réglages ----------
  const prefs = {
    lowPower: !!store.get('flappo.lowPower', false),
    // « flappo.gold » : ancienne version du secret, on le garde valide
    secret: !!(store.get('flappo.secret', false) || store.get('flappo.gold', false)),
    // le second code (310113 × 1) débloque les cosmétiques secrets
    secret2: !!store.get('flappo.secret2', false),
    // niveau de Flappo : 0 facile, 1 moyen, 2 dur (par défaut), 3 extrêmement dur
    difficulty: Math.min(3, Math.max(0, Number(store.get('flappo.difficulty', 2)) || 0)),
    // Flappo Money (monnaie fictive) gagnée en jouant, et les cosmétiques achetés ("kind:id")
    money: Math.max(0, Number(store.get('flappo.money', 0)) || 0),
    owned: [].concat(store.get('flappo.owned', [])),
    // le panneau admin peut tout débloquer
    adminAll: !!store.get('flappo.adminAll', false),
    // boost ×2 sur les gains jusqu'à cette date (en millisecondes), donné par la roue
    boostUntil: Number(store.get('flappo.boostUntil', 0)) || 0,
    // potion de chance (Boutique) : chances × 2 à la roue (sauf le malus), jusqu'à cette date
    luckUntil: Number(store.get('flappo.luckUntil', 0)) || 0,
    choice: store.get('flappo.choice', {}) || {},
    // oiseaux créés par fusion (objets complets, recalculés une fois pour toutes)
    fusions: [].concat(store.get('flappo.fusions', [])),
    // « Mon style » : animations équipées et réglages (les achats eux-mêmes sont gardés par le serveur)
    anim: store.get('flappo.anim', {}) || {},
    // jeux déjà lancés (pour le « Nouveau » et le record), aides déjà lues, carte de bienvenue fermée
    vus: [].concat(store.get('flappo.vus', [])),
    aide: [].concat(store.get('flappo.aide', [])),
    bienvenue: !!store.get('flappo.bienvenue', false)
  };

  // Meilleurs scores gardés en mémoire
  const bests = {};
  function bestOf(id) {
    if (!(id in bests)) bests[id] = Number(store.get('best.' + id, 0)) || 0;
    return bests[id];
  }
  function setBest(id, value) {
    bests[id] = value;
    store.set('best.' + id, value);
  }

  // Un cosmétique est débloqué par le score, un code, un achat, une fusion ou le panneau admin
  const isOwned = (kind, id) => prefs.owned.includes(kind + ':' + id);
  // les skins des créateurs (need 'admin') : d'office pour les comptes admin
  const estAdmin = () => !!window.FlappoCompte && window.FlappoCompte.role() === 'admin';
  // « Tout débloqué » n’inclut pas les skins des créateurs : on ne les a que s’ils sont donnés un par un
  const isUnlocked = (item, kind) => (prefs.adminAll && item.need !== 'admin') || isOwned(kind, item.id) || (item.need === 'admin' && estAdmin()) ||
    A.unlocked(item, bestOf('flappo'), prefs.secret, prefs.secret2);

  // Tous les oiseaux : ceux du jeu et ceux créés par fusion
  function allBirds() { return A.BIRDS.concat(prefs.fusions); }

  // ---------- Gains : boost ×2 (roue) et Flappo Money ----------
  function boostLeft() { return Math.max(0, prefs.boostUntil - Date.now()); }
  function luckLeft() { return Math.max(0, prefs.luckUntil - Date.now()); }
  const clock = (ms) => {
    const sec = Math.ceil(ms / 1000);
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  };

  // Ajoute de l'argent sans bonus (roue, achats, admin)
  const MAX_MONEY = 9999999999;   // plafond du solde : 9 999 999 999 (évite les nombres absurdes comme 1e+25)
  const MAX_BEST = 1e9;       // plafond du meilleur score
  function credit(n) {
    prefs.money = Math.min(MAX_MONEY, Math.max(0, prefs.money + n));
    store.set('flappo.money', prefs.money);
    needRedraw = true;
    refreshPill(n > 0 ? n : 0);
  }

  // ---------- Pastille du haut : le solde reste visible dans tous les jeux ----------
  let pillBoost = '';
  // gain > 0 : la pastille rebondit et affiche le gain
  function refreshPill(gain) {
    el.pillAmount.textContent = fmt(prefs.money);
    const bl = boostLeft();
    const parts = [];
    const fois = window.Evenement ? window.Evenement.argent() : 1;
    if (fois > 1) parts.push('Abuse ×' + fois);
    if (bl > 0) parts.push('×2 ' + clock(bl));
    const ll = luckLeft();
    if (ll > 0) parts.push('Chance ' + clock(ll));
    const txt = parts.join(' · ');
    if (txt !== pillBoost) {
      pillBoost = txt;
      el.pillBoost.textContent = txt;
      el.pillBoost.classList.toggle('hidden', !txt);
    }
    if (gain > 0) {
      el.pill.classList.remove('bump');
      void el.pill.offsetWidth;          // relance l'animation
      el.pill.classList.add('bump');
      const f = document.createElement('span');
      f.className = 'pill-gain';
      f.textContent = '+' + gain;
      el.pill.appendChild(f);
      setTimeout(() => f.remove(), 900);
    }
  }

  // Gain de jeu : boost ×2, Admin Abuse (argent réglé par l'admin) et niveau de l'oiseau porté.
  // Les fractions sont gardées pour la suite (niveau 2 : une pièce en plus tous les 10 tuyaux). Renvoie le montant gagné.
  function multiArgent() {
    return (boostLeft() > 0 ? 2 : 1) * (window.Evenement ? window.Evenement.argent() : 1);
  }
  let fraction = 0;
  function earn(n) {
    const bonus = window.Tresor ? window.Tresor.bonus(currentChoice().bird.id) : 1;
    const exact = n * multiArgent() * bonus + fraction;
    const got = Math.floor(exact + 1e-9);
    fraction = Math.max(0, exact - got);
    credit(got);
    return got;
  }

  // Fin de partie dans un petit jeu : affiche le gain
  function reward(n) {
    if (n <= 0) return;
    const got = earn(n);
    toast('+' + got + ' Flappo Money' + (multiArgent() > 1 ? ' (×' + multiArgent() + ')' : ''), 2200);
    if (Sound) Sound.coin(got >= 20 ? 2 : got >= 8 ? 1 : 0);
  }

  // ---------- Roue : chaque tour coûte 100 Flappo Money ----------
  const isCode = (item) => item.need === 'secret' || item.need === 'secret2';

  // Un cosmétique de cette rareté, pas encore débloqué et pas secret : tiré au sort
  function pickNew(rid) {
    const pool = [];
    for (const [kind, list] of [['bird', A.BIRDS], ['acc', A.ACCESSORIES], ['pipe', A.PIPES], ['bg', A.BACKGROUNDS]]) {
      for (const it of list) {
        if (it.r === rid && !isCode(it) && it.need !== 'event' && it.need !== 'trophee' && it.need !== 'admin' && !isUnlocked(it, kind)) pool.push({ kind: kind, it: it });
      }
    }
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  }

  // Tour de roue : on paie d'avance
  function payWheel(n) {
    if (prefs.money < n) {
      toast('Il te faut ' + n + ' Flappo Money pour tourner la roue');
      return false;
    }
    credit(-n);
    return true;
  }

  // Applique le résultat tiré : le message à afficher, et le cosmétique gagné (pour l'aperçu)
  function awardWheel(id) {
    if (window.Quetes) window.Quetes.compteur('roue', 1);
    if (window.Succes) window.Succes.compteur('roue', 1);
    const cash = { fm10: 10, fm20: 20, fm50: 50 }[id];
    if (cash) {
      credit(cash);
      return { kind: 'cash', text: id === 'fm10' ? 'Tu récupères 10 Flappo Money.' : '+' + cash + ' Flappo Money !' };
    }
    if (id === 'boost') {
      prefs.boostUntil = Math.max(Date.now(), prefs.boostUntil) + 5 * 60 * 1000;
      store.set('flappo.boostUntil', prefs.boostUntil);
      needRedraw = true;
      refreshPill(0);
      return { kind: 'boost', text: 'Boost ×2 pendant 5 minutes : tous tes gains sont doublés.' };
    }
    if (id === 'malus') {
      const loss = Math.min(30, prefs.money);
      credit(-loss);
      return { kind: 'malus', text: loss > 0 ? 'Malus : tu perds ' + loss + ' Flappo Money.' : 'Malus : tu n’as plus d’argent à perdre, ouf.' };
    }
    // Admin Abuse : un oiseau de l'événement, pas encore dans ton casier (sinon des pièces)
    if (id === 'admin') {
      const pool = A.BIRDS.filter((b) => b.need === 'event' && !b.concours && !isUnlocked(b, 'bird'));
      if (!pool.length) {
        credit(200);
        return { kind: 'dup', text: 'Tu as déjà tous les oiseaux Admin Abuse : +200 Flappo Money à la place.' };
      }
      const it = pool[Math.floor(Math.random() * pool.length)];
      prefs.owned.push('bird:' + it.id);
      store.set('flappo.owned', prefs.owned);
      needRedraw = true;
      return { kind: 'bird', item: it, text: 'Oiseau Admin Abuse : ' + it.name + ' !' };
    }
    const rar = A.RARITY[id];
    const hit = pickNew(id);
    if (!hit) {
      credit(rar.dup);
      return { kind: 'dup', text: 'Tu as déjà tout ce qui est ' + rar.name.toLowerCase() + ' : +' + rar.dup + ' Flappo Money à la place.' };
    }
    prefs.owned.push(hit.kind + ':' + hit.it.id);
    store.set('flappo.owned', prefs.owned);
    needRedraw = true;
    return { kind: hit.kind, item: hit.it, text: 'Nouveau cosmétique : ' + hit.it.name + ' (' + rar.name + ') !' };
  }

  // Potion de chance (Boutique) : 10 minutes de chances × 2 sur la roue, sauf le malus
  const POTION = { price: 500, minutes: 10 };
  // Pas assez d'argent mais assez de gemmes : on propose de compléter, puis on refait l'achat.
  // Renvoie vrai si la fenêtre de paiement s'ouvre (l'achat se fera après la réponse).
  function avecGemmes(cout, quoi, refaire) {
    if (prefs.money >= cout || !window.Tresor || !window.Tresor.manque(cout)) return false;
    window.Tresor.completer(cout, quoi).then((ok) => { if (ok) refaire(); });
    return true;
  }
  function buyPotion(apres) {
    if (prefs.money < POTION.price) {
      if (avecGemmes(POTION.price, 'Potion de chance', () => { buyPotion(); if (apres) apres(); })) return false;
      toast('Pas assez de Flappo Money : il te manque ' + fmt(POTION.price - prefs.money));
      return false;
    }
    prefs.money -= POTION.price;
    store.set('flappo.money', prefs.money);
    prefs.luckUntil = Math.max(Date.now(), prefs.luckUntil) + POTION.minutes * 60 * 1000;
    store.set('flappo.luckUntil', prefs.luckUntil);
    needRedraw = true;
    refreshPill(0);
    toast('Potion de chance : 10 minutes, chances × 2 sur la roue');
    return true;
  }

  // Achat d'un cosmétique à la Boutique : renvoie true si c'est fait
  function buyItem(kind, item, price, apres) {
    if (isOwned(kind, item.id)) return false;
    if (prefs.money < price) {
      if (avecGemmes(price, item.name, () => { buyItem(kind, item, price); if (apres) apres(); })) return false;
      toast('Pas assez de Flappo Money : il te manque ' + (price - prefs.money));
      return false;
    }
    prefs.money -= price;
    prefs.owned.push(kind + ':' + item.id);
    store.set('flappo.money', prefs.money);
    store.set('flappo.owned', prefs.owned);
    needRedraw = true;      // le solde affiché derrière la fenêtre se met à jour
    refreshPill(0);
    toast(item.name + ' acheté !');
    if (window.Succes) window.Succes.compteur('achat', 1);
    majSousTuiles();
    return true;
  }

  // ---------- Fusion : deux oiseaux en un nouveau (FUSION_COST Flappo Money) ----------
  // Quand c'est possible, une IA dessine le nouvel oiseau (fusionia.js) ; sinon les couleurs sont mélangées.
  // Renvoie { ok, text, bird } ; les deux oiseaux restent dans la collection.
  // Renvoie null s'il faut attendre (l'IA dessine, ou « compléter avec des gemmes ») : le résultat arrive dans « apres ».
  let fusionEnCours = false;
  function fuseBirds(a, b, apres) {
    const fin = apres || (() => {});
    const f = A.fuse(a, b);
    if (!f) return { ok: false, text: 'Choisis deux oiseaux différents.' };
    const ia = !!(window.FusionIA && window.FusionIA.possible(a, b));
    const deja = prefs.fusions.find((x) => x.id === f.id);
    if (deja && (deja.ia || !ia)) return { ok: false, text: 'Cette fusion existe déjà.' };
    if (fusionEnCours) return { ok: false, text: 'L’IA est déjà en train de dessiner…' };
    // une fusion faite avant l'IA : elle se fait redessiner gratuitement
    if (!deja && prefs.money < FUSION_COST) {
      if (avecGemmes(FUSION_COST, 'Fusion : ' + f.name, () => { const r = fuseBirds(a, b, apres); if (r) fin(r); })) return null;
      return { ok: false, text: 'Il te faut ' + fmt(FUSION_COST) + ' Flappo Money pour fusionner (il te manque ' + fmt(FUSION_COST - prefs.money) + ').' };
    }
    if (!ia) return garderFusion(f);
    // on ne paie qu'une fois le dessin reçu
    fusionEnCours = true;
    window.FusionIA.creer(a, b)
      .catch(() => ({ ok: false, text: 'L’IA ne répond pas. Rien n’a été dépensé.' }))
      .then((d) => {
        fusionEnCours = false;
        if (!d.ok) { fin({ ok: false, text: d.text }); return; }
        const ancienne = prefs.fusions.find((x) => x.id === f.id);
        if (ancienne) {
          ancienne.ia = d.cle;
          store.set('flappo.fusions', prefs.fusions);
          needRedraw = true;
          fin({ ok: true, bird: ancienne, text: ancienne.name + ' a été redessiné par l’IA !' });
        } else if (prefs.money < FUSION_COST) {
          fin({ ok: false, text: 'Tu n’as plus assez de Flappo Money. Le dessin est gardé : réessaie plus tard.' });
        } else {
          f.ia = d.cle;
          fin(garderFusion(f));
        }
      });
    return null;
  }
  function garderFusion(f) {
    prefs.money -= FUSION_COST;
    prefs.fusions.push(f);
    prefs.owned.push('bird:' + f.id);
    store.set('flappo.money', prefs.money);
    store.set('flappo.fusions', prefs.fusions);
    store.set('flappo.owned', prefs.owned);
    needRedraw = true;
    refreshPill(0);
    if (window.Succes) window.Succes.compteur('fusion', 1);
    return { ok: true, bird: f, text: 'Nouvel oiseau : ' + f.name + ' (' + U.rarityOf(f).name + ') !' };
  }

  // Les deux oiseaux d'une fusion, retrouvés d'après son identifiant « fus:x+y »
  function parentsDe(f) {
    const tous = allBirds();
    for (const a of tous) {
      const debut = 'fus:' + a.id + '+';
      if (f.id.indexOf(debut) !== 0) continue;
      const b = tous.find((x) => x.id === f.id.slice(debut.length));
      if (b && b !== a) return [a, b];
    }
    return null;
  }
  // Les fusions faites sans l'IA sont redessinées toutes seules, gratuitement, à la première visite.
  // Les parents passent d'abord : une fusion de fusions a besoin de leur dessin.
  let majEnCours = false;
  async function majFusions() {
    const compte = window.FlappoCompte;
    if (majEnCours || !window.FusionIA || !compte || !compte.connecte()) return;
    majEnCours = true;
    let refaites = 0;
    let avance = true;
    const refusees = new Set();
    while (avance) {
      avance = false;
      for (const f of prefs.fusions.filter((x) => !x.ia)) {
        const p = parentsDe(f);
        if (!p || refusees.has(f.id) || !window.FusionIA.possible(p[0], p[1])) continue;
        const d = await window.FusionIA.creer(p[0], p[1]).catch(() => ({ ok: false }));
        if (d.refus) { refusees.add(f.id); continue; }  // l’IA ne veut pas de celle-là : on passe aux autres
        if (!d.ok) { avance = false; break; }          // quota atteint ou IA absente : on réessaiera
        const actuelle = prefs.fusions.find((x) => x.id === f.id);
        if (actuelle && !actuelle.ia) {
          actuelle.ia = d.cle;
          store.set('flappo.fusions', prefs.fusions);
          refaites++;
          avance = true;
        }
      }
    }
    majEnCours = false;
    if (!refaites) return;
    needRedraw = true;
    window.FlappoJeu.actualiser();
    toast('✨ L’IA a redessiné ' + (refaites > 1 ? refaites + ' de tes fusions' : 'une de tes fusions') + ' !', 4200);
  }
  window.addEventListener('flappo-session', () => setTimeout(majFusions, 2500));
  setTimeout(majFusions, 4000);

  // Ce qui est réellement équipé (on revient au modèle de base si un choix n'est pas débloqué)
  function currentChoice() {
    const c = prefs.choice;
    const pick = (kind, list, id) => {
      const it = list.find((x) => x.id === id);
      return it && isUnlocked(it, kind) ? it : list[0];
    };
    return {
      bird: pick('bird', allBirds(), c.bird),
      acc: pick('acc', A.ACCESSORIES, c.acc),
      pipe: pick('pipe', A.PIPES, c.pipe),
      bg: pick('bg', A.BACKGROUNDS, c.bg)
    };
  }

  // La couleur du décor colore aussi les boutons et la calculatrice
  function applyTheme() {
    const bg = currentChoice().bg;
    const s = document.documentElement.style;
    s.setProperty('--accent', bg.ui);
  }

  function pick(kind, id) {
    prefs.choice[kind] = id;
    store.set('flappo.choice', prefs.choice);
    applyTheme();
    needRedraw = true;
  }

  // Mode léger : plus d'animations (interface, cosmétiques, roue décorée)
  function applyMotion() {
    U.motion = !prefs.lowPower;
    document.documentElement.classList.toggle('calm', prefs.lowPower);
  }

  let toastTimer = 0;
  function toast(message, ms) {
    el.toast.textContent = message;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add('hidden'), ms || 2800);
  }

  // Ce que chaque jeu peut utiliser
  const api = {
    get W() { return size.W; },
    get H() { return size.H; },
    lowPower: () => prefs.lowPower,
    difficulty: () => prefs.difficulty,
    // un jeu (le Mémo) peut changer la difficulté : la jauge de l'accueil suit
    setDifficulty: (n) => {
      prefs.difficulty = Math.min(3, Math.max(0, Math.floor(Number(n)) || 0));
      store.set('flappo.difficulty', prefs.difficulty);
      showDiff();
    },
    choice: currentChoice,
    getBest: bestOf,
    setBest: setBest,
    toast: toast,
    money: () => prefs.money,
    earn: earn,
    reward: reward,
    boostLeft: boostLeft,
    anim: equipeAnim,
    niveau: (id) => (window.Tresor ? window.Tresor.niveau(id) : 1),
    // « Plus que 40 pour : Chapeau » : le prochain achat à viser, montré à la fin d'une partie
    objectif: () => (window.Shop ? window.Shop.objectifTexte() : '')
  };

  // Les animations équipées (seulement celles qu'on possède) et les réglages
  function equipeAnim() {
    const out = { aura: prefs.anim.aura !== false, secousse: prefs.anim.secousse !== false };
    for (const c of ['trainee', 'saut', 'chute']) {
      const id = prefs.anim[c];
      out[c] = id && window.Tresor && window.Tresor.possede(id) ? id : '';
    }
    return out;
  }
  function reglerAnim(cle, valeur) {
    if (!['trainee', 'saut', 'chute', 'aura', 'secousse'].includes(cle)) return;
    prefs.anim[cle] = valeur;
    store.set('flappo.anim', prefs.anim);
    needRedraw = true;          // la sauvegarde en ligne suit toute seule (compte.js surveille flappo.*)
  }

  // ---------- Taille : le jeu remplit la fenêtre, à la résolution réelle de l'écran ----------
  // Résolution maximale, propre à cet appareil (pas dans la sauvegarde en ligne) : elle baisse toute seule si le jeu rame
  let dprMax = Number(localStorage.getItem('qualite.dprmax')) || 2;
  function dpr() {
    // Le mode léger reste à 1 : moins de pixels à dessiner sur les PC lents
    return prefs.lowPower ? 1 : Math.min(dprMax, window.devicePixelRatio || 1);
  }
  let qSomme = 0, qN = -60;                 // les 60 premières images d'une partie ne comptent pas
  function surveillerFluidite(ms) {
    if (prefs.lowPower || ms > 100) return;
    if (qN < 0) { qN++; return; }
    qSomme += ms;
    qN++;
    if (qN < 150) return;
    const moyenne = qSomme / qN;
    qSomme = 0; qN = 0;
    if (moyenne > 24 && dprMax > 1 && (window.devicePixelRatio || 1) > 1) {      // moins de 40 images par seconde
      dprMax = dprMax > 1.5 ? 1.5 : 1;
      try { localStorage.setItem('qualite.dprmax', String(dprMax)); } catch (e) { /* ignoré */ }
      layout();
    }
  }

  function layout() {
    const d = dpr();
    canvas.width = Math.max(1, Math.round(window.innerWidth * d));
    canvas.height = Math.max(1, Math.round(window.innerHeight * d));
    scale = canvas.height / H;
    size.H = H;
    size.W = canvas.width / scale;
    U.scale = scale;
    needRedraw = true;
  }
  window.addEventListener('resize', layout);

  function toggleFull() {
    const root = document.documentElement;
    if (!document.fullscreenElement) {
      const p = root.requestFullscreen ? root.requestFullscreen() : null;
      if (p && p.catch) p.catch(() => toast('Le navigateur a refusé le plein écran'));
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  }

  // ---------- Écrans : accueil, jeu, calculatrice, collection… ----------
  const FLAPPO = A.games.find((g) => g.id === 'flappo');
  let mode = 'home';                   // 'home' | 'game' | 'calc' | 'shop' (la Collection) | …
  let current = null;
  let last = 0, acc = 0, frames = 0;
  let needRedraw = true;
  let liveT = 0;

  const ECRANS = { home: el.home, calc: el.calc, shop: el.shop, classement: el.classement, succes: el.succes, garage: el.garage, wheel: el.wheel, admin: el.admin, compte: el.compte, joueurs: el.joueurs, quetes: el.quetes, codes: el.codes, boites: el.boites, style: el.style, discussion: el.discussion };
  function setMode(m) {
    const avant = mode;
    mode = m;
    for (const nom in ECRANS) {
      const n = ECRANS[nom];
      clearTimeout(n._sortie);
      if (nom === m) { n.classList.remove('hidden', 'sortie'); continue; }
      if (n.classList.contains('hidden')) continue;
      if (U.motion && avant === nom) {          // la fenêtre qu'on quitte se ferme en douceur
        n.classList.add('sortie');
        n._sortie = setTimeout(() => { n.classList.add('hidden'); n.classList.remove('sortie'); }, 160);
      } else {
        n.classList.add('hidden');
        n.classList.remove('sortie');
      }
    }
    const pastilleTrophees = document.getElementById('trophyPill');
    if (pastilleTrophees) pastilleTrophees.classList.toggle('hidden', m !== 'home');
    el.goHome.classList.toggle('hidden', m !== 'game');
    el.btnAide.classList.toggle('hidden', m !== 'game');
    needRedraw = true;
  }

  function startScene(meta) {
    current = meta.create(api);
    current.reset();
    acc = 0;
  }

  // Un rideau très court cache le changement d'écran quand on entre dans un jeu ou qu'on en sort
  function voile() {
    if (!U.motion || !el.transi) return;
    el.transi.classList.remove('on');
    void el.transi.offsetWidth;                // relance l'animation
    el.transi.classList.add('on');
  }

  // Comment jouer : une phrase ou deux par jeu, montrée à la première partie (le jeu attend) et avec le bouton ?
  const AIDE = {
    flappo: 'Touche l’écran (ou la barre espace) pour battre des ailes. Passe entre les tuyaux sans les toucher : chaque tuyau passé fait un point.',
    tour: 'Touche l’écran pour poser le bloc qui glisse. Pose-le pile sur la tour : ce qui dépasse est coupé !',
    bulles: 'Touche les bulles pour les éclater avant qu’elles ne s’échappent.',
    trancher: 'Glisse ton doigt (ou la souris) pour couper les fruits avant qu’ils ne retombent.',
    snake: 'Glisse (ou utilise les flèches) pour diriger le serpent. Mange les pommes, mais ne te mords pas la queue !',
    breakout: 'Glisse pour déplacer la raquette. Fais rebondir la balle pour casser toutes les briques.',
    morpion: 'Touche une case pour poser ton signe. Aligne trois signes avant l’ordinateur.',
    attrape: 'Glisse pour déplacer le filet. Attrape les oiseaux qui tombent et évite les bombes.',
    tournee: 'Touche l’écran pour lâcher un cadeau dans les cheminées. Si tu en rates trop, c’est fini.',
    neige: 'Touche les bonhommes de neige qui sortent des trous. Pas les lutins !',
    blast: 'Glisse pour déplacer ton oiseau : il crache tout seul des petits oiseaux. Éclate les gros oiseaux avant qu’ils ne te touchent. Le nombre dessus, c’est le nombre de tirs qu’il faut.',
    grimpe: 'Tiens le côté droit de l’écran pour accélérer, le côté gauche pour freiner. Attention, tu décolles à chaque bosse : en l’air, GAZ lève le nez et FREIN le baisse. Au clavier : Z pour avancer, S pour freiner. Ramasse l’essence et les pièces, et ne te retourne pas ! Les pièces sont gardées au Garage pour améliorer ta voiture.',
    bateau: 'Tiens le côté droit de l’écran pour avancer, le côté gauche pour freiner. Monte sur les vagues, saute les crêtes ! En l’air, GAZ lève le nez et FREIN le baisse. Au clavier : Z pour avancer, S pour freiner. Si ta tête touche l’eau, tu as chaviré. Les pièces sont gardées au Garage pour améliorer ton bateau.',
    dash: 'Ton oiseau court tout seul, dans son cube. Touche l’écran (ou la barre espace) pour sauter par-dessus les piques et les trous. Tu peux atterrir sur les blocs, et les plateformes jaunes te font sauter très haut. Atteins la ligne d’arrivée : le score, c’est le pourcentage du niveau !',
    memo: 'Touche deux cartes pour les retourner. Retrouve toutes les paires avec le moins de coups possible.',
    defi: 'Le défi du jour : tout le monde joue exactement les mêmes tuyaux, en difficulté Dur. Touche l’écran pour voler. Tu peux recommencer : ton meilleur score de la journée compte pour le classement.'
  };
  let aideOuverte = false, jeuAide = null, metaCourante = null;
  function ouvrirAide(meta) {
    jeuAide = meta.id;
    el.aideIco.innerHTML = U.icon(meta.icon || 'bird');
    el.aideTitre.textContent = meta.name;
    el.aideTexte.textContent = AIDE[meta.id] || meta.desc || '';
    el.aide.classList.remove('hidden');
    aideOuverte = true;
    needRedraw = true;
  }
  function fermerAide() {
    if (!aideOuverte) return;
    aideOuverte = false;
    el.aide.classList.add('hidden');
    if (jeuAide && !prefs.aide.includes(jeuAide)) { prefs.aide.push(jeuAide); store.set('flappo.aide', prefs.aide); }
  }

  // La carte de bienvenue (nouveaux joueurs) se ferme dès qu'on a compris, ou qu'on a lancé une partie
  function finBienvenue() {
    el.bienvenue.classList.add('hidden');
    if (!prefs.bienvenue) { prefs.bienvenue = true; store.set('flappo.bienvenue', true); }
  }

  // L'accueil montre une scène calme (l'oiseau qui flotte) derrière le panneau
  function showHome() {
    const venait = mode === 'game';
    fermerAide();
    startScene(FLAPPO);
    setMode('home');
    if (venait) voile();
    majTuiles();
    majSousTuiles();
    if (window.Serie) window.Serie.reafficher();
    if (window.Defi) window.Defi.rafraichir();
  }

  function startGame(meta) {
    const venait = mode !== 'game';
    metaCourante = meta;
    startScene(meta);
    setMode('game');
    if (venait) voile();
    qSomme = 0; qN = -60;
    if (!prefs.vus.includes(meta.id)) { prefs.vus.push(meta.id); store.set('flappo.vus', prefs.vus); }
    if (!prefs.bienvenue) finBienvenue();
    // Flappo se comprend tout seul (« Touche pour voler ») : pas de fenêtre à fermer avant la toute première partie
    if (meta.id === 'flappo' && !prefs.aide.includes('flappo')) { prefs.aide.push('flappo'); store.set('flappo.aide', prefs.aide); }
    if (!prefs.aide.includes(meta.id)) ouvrirAide(meta); else fermerAide();
  }

  function openSheet(name, arg) {
    if (name === 'atelier') name = 'shop';       // l'ancien Casier est dans la Collection
    U.live.length = 0;                 // les aperçus animés sont refaits par la fenêtre ouverte
    if (name === 'shop') window.Shop.render();
    if (name === 'succes' && window.Succes) window.Succes.ouvrir();
    if (name === 'garage' && window.Garage) window.Garage.ouvrir(arg);
    if (name === 'classement' && window.Defi) window.Defi.ouvrir(arg);
    if (name === 'joueurs' && window.Joueurs) window.Joueurs.ouvrir();
    if (name === 'quetes' && window.Quetes) window.Quetes.ouvrir();
    if (name === 'discussion' && window.Discussion) { setMode(name); window.Discussion.ouvrir(); return; }
    if (name === 'codes') ouvrirCodes();
    if (name === 'boites') window.Tresor.ouvrirBoites();
    if (name === 'style') window.Tresor.ouvrirStyle();
    if (name === 'wheel') window.Roue.render();
    if (name === 'admin') openAdminPanel();
    if (name === 'compte' && window.FlappoCompte) window.FlappoCompte.render();
    setMode(name);
  }

  // Les boutons de l'accueil
  let tuileN = 0;
  function tile(icon, name, onClick) {
    const b = document.createElement('button');
    b.style.setProperty('--i', String(Math.min(tuileN++, 26)));          // pour l'arrivée des boutons, l'un après l'autre
    b.type = 'button';
    b.className = 'tile';
    b.innerHTML = '<span class="ico">' + icon + '</span><span class="name">' + name + '</span>';
    b.addEventListener('click', onClick);
    return b;
  }

  // L'accueil est rangé en rubriques : ce qui sert à jouer, à gagner, à changer d'oiseau, à parler aux autres
  const NOUVEAUX = ['blast', 'grimpe', 'bateau', 'dash'];
  let tuilesJeux = [];
  function groupe(titre, legende, classe, parent) {
    const sec = document.createElement('section');
    sec.className = 'sec ' + classe;
    const tete = document.createElement('div');
    tete.className = 'sec-tete';
    const b = document.createElement('b'), l = document.createElement('span');
    b.textContent = titre;
    l.textContent = legende;
    tete.appendChild(b);
    tete.appendChild(l);
    const grille = document.createElement('div');
    grille.className = 'tiles';
    sec.appendChild(tete);
    sec.appendChild(grille);
    (parent || el.tiles).appendChild(sec);
    return grille;
  }
  // Sous le nom d'un jeu : ton record, ou « À essayer » s'il est encore neuf
  function majTuiles() {
    for (const x of tuilesJeux) {
      const m = bestOf(x.g.id), vu = prefs.vus.includes(x.g.id);
      x.sub.textContent = m > 0 ? 'Record ' + fmt(m) : vu ? 'Jouer' : 'À essayer';
      x.t.classList.toggle('nouveau', NOUVEAUX.includes(x.g.id) && !vu);
    }
    const ps = $('playSub'), rec = bestOf('flappo');
    if (ps) ps.textContent = rec > 0 ? 'Flappo · record ' + fmt(rec) : 'Flappo · touche pour voler';
    majAlerteJour();
  }
  // Une ligne sous le logo quand le cadeau du jour attend : un tap y amène (la carte est plus bas, sous les jeux)
  function majAlerteJour() {
    const b = $('alerteJour');
    if (!b) return;
    const dispo = !!(window.Serie && window.Serie.etat && window.Serie.etat().dispo);
    b.classList.toggle('hidden', !dispo);
  }
  $('alerteJour').addEventListener('click', () => {
    const c = $('serieCard');
    if (c && c.scrollIntoView) c.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  setInterval(majAlerteJour, 20000);
  window.addEventListener('flappo-session', () => setTimeout(majAlerteJour, 800));

  function buildTiles() {
    el.tiles.innerHTML = '';
    const zoneJeux = $('jeuxZone');
    zoneJeux.innerHTML = '';
    tuilesJeux = [];
    tuileN = 0;
    // les jeux sont tout en haut, dès l'arrivée : Flappo prend la place de deux cases
    const nbJeux = A.games.filter((g) => g.id !== 'defi').length;
    const jeux = groupe('Choisis ton jeu', nbJeux + ' jeux au choix', 'sec-jeux', zoneJeux);
    jeux.appendChild(el.play);
    for (const g of A.games) {
      if (g.id === 'flappo' || g.id === 'defi') continue;      // Flappo : le bouton JOUER ; le défi : sa carte
      const t = tile(U.icon(g.icon), g.name, () => startGame(g));
      t.title = g.desc || g.name;
      const sub = document.createElement('span');
      sub.className = 'sub';
      t.appendChild(sub);
      tuilesJeux.push({ g: g, t: t, sub: sub });
      jeux.appendChild(t);
    }
    // les boîtes à ouvrir (avec leur nombre), la roue, les trophées et les codes
    const gains = groupe('Récompenses', 'Boîtes, roue, trophées, badges et codes', 'sec-gains');
    const boites = tile(U.icon('box'), 'Boîtes', () => openSheet('boites'));
    const badge = document.createElement('span');
    badge.id = 'boitesBadge';
    badge.className = 'tile-badge hidden';
    boites.appendChild(badge);
    petit(boites, 'à ouvrir');
    gains.appendChild(boites);
    const roueTuile = tile(U.icon('wheel'), 'Roue', () => openSheet('wheel'));
    petit(roueTuile, 'tente ta chance');
    gains.appendChild(roueTuile);
    quetesTile = tile(U.icon('trophy'), 'Trophées', () => openSheet('quetes'));
    petit(quetesTile, 'quêtes du jour');
    gains.appendChild(quetesTile);
    succesTuile = tile(U.icon('medal'), 'Badges', () => openSheet('succes'));
    const succesSub = document.createElement('span');
    succesSub.className = 'sub';
    succesSub.id = 'succesSub';
    succesTuile.appendChild(succesSub);
    gains.appendChild(succesTuile);
    const codesTuile = tile(U.icon('gift'), 'Codes', () => openSheet('codes'));
    petit(codesTuile, 'codes cadeaux');
    gains.appendChild(codesTuile);
    // ton oiseau : un seul endroit pour tout voir, équiper et acheter
    const oiseau = groupe('Mon oiseau', 'Change son look', 'sec-oiseau');
    shopTile = tile(U.icon('cart'), 'Collection', () => openSheet('shop'));
    const collSub = document.createElement('span');
    collSub.className = 'sub';
    collSub.id = 'collSub';
    shopTile.appendChild(collSub);
    oiseau.appendChild(shopTile);
    oiseau.appendChild(tile(U.icon('sparkle'), 'Mon style', () => openSheet('style')));
    const garageTuile = tile(U.icon('voiture'), 'Garage', () => openSheet('garage'));
    const garageSub = document.createElement('span');
    garageSub.className = 'sub';
    garageSub.id = 'garageSub';
    garageTuile.appendChild(garageSub);
    oiseau.appendChild(garageTuile);
    const social = groupe('Communauté', 'Les classements, les autres joueurs et ton compte', 'sec-social');
    const classTuile = tile(U.icon('podium'), 'Classements', () => openSheet('classement', 'defi'));
    petit(classTuile, 'les meilleurs');
    social.appendChild(classTuile);
    joueursTile = tile(U.icon('people'), 'Joueurs', () => openSheet('joueurs'));
    petit(joueursTile, 'leurs profils');
    social.appendChild(joueursTile);
    discussionTile = tile(U.icon('chat'), 'Discussion', () => openSheet('discussion'));
    petit(discussionTile, 'le chat');
    social.appendChild(discussionTile);
    if (window.Discussion) window.Discussion.brancher(discussionTile);
    const compteTuile = tile(U.icon('user'), 'Compte', () => openSheet('compte'));
    petit(compteTuile, 'ta sauvegarde');
    social.appendChild(compteTuile);
    const outils = groupe('Outils', '', 'sec-outils');
    outils.appendChild(tile(U.icon('calc'), 'Calculatrice', () => openSheet('calc')));
    // le bouton Admin n'apparaît que pour le compte admin
    adminTile = tile(ICON_ADMIN, 'Admin', () => openSheet('admin'));
    outils.appendChild(adminTile);
    refreshAdminTile();
    refreshTuilesCompte();
    majTuiles();
    majSousTuiles();
  }
  // Une petite phrase fixe sous une tuile
  function petit(t, texte) {
    const s = document.createElement('span');
    s.className = 'sub';
    s.textContent = texte;
    t.appendChild(s);
  }
  // Sous « Collection » : combien d'objets on a ; sous « Badges » : combien on en a gagné
  function majSousTuiles() {
    const c = document.getElementById('collSub');
    if (c && window.Shop) { const t = window.Shop.compte().tout; c.textContent = t.total ? t.poss + ' sur ' + t.total : ''; }
    const s = document.getElementById('succesSub');
    if (s && window.Succes) s.textContent = window.Succes.nombre() + ' sur ' + window.Succes.total;
    const gar = document.getElementById('garageSub');
    if (gar && window.Garage) { const p = window.Garage.pieces(); gar.textContent = p + (p > 1 ? ' pièces' : ' pièce'); }
  }
  document.addEventListener('flappo-succes', majSousTuiles);

  // La Collection est ouverte à tout le monde. Les Joueurs et la Discussion : seulement pour les comptes connectés.
  function refreshTuilesCompte() {
    const estCompte = !!window.FlappoCompte && window.FlappoCompte.connecte();
    if (joueursTile) joueursTile.classList.toggle('hidden', !estCompte);
    if (discussionTile) discussionTile.classList.toggle('hidden', !estCompte);
    // toujours visible : l'écran des quêtes explique comment se connecter pour gagner des trophées
    if (quetesTile) quetesTile.classList.remove('hidden');
  }
  window.addEventListener('flappo-session', refreshTuilesCompte);

  // Les codes cadeaux : le formulaire, puis la récompense arrive tout de suite
  function ouvrirCodes() {
    const zone = $('codesBody');
    if (!window.FlappoCompte || !window.FlappoCompte.connecte()) {
      zone.textContent = '';
      const p = document.createElement('p');
      p.className = 'code-aide';
      p.textContent = 'Connecte-toi à ton compte pour utiliser un code cadeau.';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'code-go';
      b.textContent = 'ME CONNECTER';
      b.addEventListener('click', () => openSheet('compte'));
      zone.appendChild(p);
      zone.appendChild(b);
      return;
    }
    window.FlappoCodes.monter(zone, {
      envoyer: (code) => window.FlappoCompte.api('POST', '/api/codes/utiliser', { code: code }),
      apres: async () => {
        await window.FlappoCompte.recompenses();
        if (window.Quetes) await window.Quetes.rafraichir();
        if (window.Succes) window.Succes.compteur('code', 1);
        if (Sound) Sound.coin(2);
      }
    });
  }
  window.FlappoOuvrir = openSheet;
  // lancer un jeu par son identifiant (le garage a un bouton JOUER)
  window.FlappoJouer = (id) => { const m = A.games.find((g) => g.id === id); if (m) startGame(m); };
  if (window.Garage) {
    window.Garage.init({ jouer: window.FlappoJouer, toast: (t) => toast(t, 3500), choix: currentChoice });
    document.addEventListener('flappo-garage', majSousTuiles);
  }

  // La barre des trophées de l'accueil ouvre le chemin
  const trophyCard = document.getElementById('trophyCard');
  if (trophyCard) trophyCard.addEventListener('click', () => openSheet('quetes'));

  // La pastille des trophées (en haut à gauche) ouvre les quêtes
  const trophyBtn = document.getElementById('trophyBtn');
  if (trophyBtn) trophyBtn.addEventListener('click', () => openSheet('quetes'));

  // Le bouton Admin : pour l'admin, et pour les modérateurs (qui n'ont que bannir). Le serveur vérifie de toute façon.
  function refreshAdminTile() {
    if (!adminTile) return;
    const role = window.FlappoCompte ? window.FlappoCompte.role() : 'joueur';
    adminTile.classList.toggle('hidden', role !== 'admin' && role !== 'modo');
    const nom = adminTile.querySelector('.name');
    if (nom) nom.textContent = role === 'modo' ? 'Modération' : 'Admin';
  }
  window.addEventListener('flappo-session', refreshAdminTile);

  // Le premier code de la calculatrice (1264 × 1) : le pigeon doré, les tuyaux dorés et le décor Or
  function unlockSecret() {
    const first = !prefs.secret;
    prefs.secret = true;
    store.set('flappo.secret', true);
    applyTheme();
    toast(first
      ? 'Code secret ! Le pigeon doré, les tuyaux dorés et le décor Or sont débloqués.'
      : 'Code secret : ta collection s’ouvre', 4200);
    openSheet('shop');
    if (window.Succes) window.Succes.verifier();
  }

  // Le second code (310113 × 1) : les cosmétiques secrets
  function unlockSecret2() {
    const first = !prefs.secret2;
    prefs.secret2 = true;
    store.set('flappo.secret2', true);
    toast(first
      ? 'Cosmétiques secrets débloqués : oiseaux, chapeau, coupe et 3 décors'
      : 'Cosmétiques secrets : ta collection s’ouvre', 4800);
    openSheet('shop');
    if (window.Succes) window.Succes.verifier();
  }

  // Un petit secret de la calculatrice (1 + 1, 42…) : on le garde, et le succès tombe la première fois
  function unOeuf(id) {
    if (!window.Succes) return;
    if (window.Succes.oeuf(id)) toast('🧮 Nouveau secret trouvé !', 3200);
  }

  // ---------- Boucle principale ----------
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (ts - last) / 1000));
    if (mode === 'game' && !aideOuverte && !document.hidden) surveillerFluidite(ts - last);
    last = ts;
    if (!current) return;

    const sheet = mode !== 'home' && mode !== 'game';
    if (sheet) {
      // Une fenêtre est ouverte : la scène reste figée, on ne la redessine que si besoin
      if (!needRedraw) {
        // Les cosmétiques rares s'animent dans les fenêtres (pas en mode léger), 30 images par seconde
        if (U.motion && U.live.length && ts - liveT > 33) {
          liveT = ts;
          for (const L of U.live) L.draw(ts / 1000);
        }
        return;
      }
    } else {
      if (!aideOuverte) {                // l'aide est ouverte : le jeu attend
        acc += dt;
        while (acc >= STEP) {
          current.update(STEP);
          acc -= STEP;
        }
      }
      frames++;
      if (prefs.lowPower && frames % 2 === 1) return;
    }
    needRedraw = false;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    current.draw(ctx, ts / 1000);
  }

  // ---------- Saisies ----------
  function toGame(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * size.W / r.width, y: (e.clientY - r.top) * size.H / r.height };
  }

  canvas.addEventListener('pointerdown', (e) => {
    // Toucher le fond pendant l'accueil lance Flappo
    if (mode === 'home') startGame(FLAPPO);
    if (mode !== 'game' || !current || aideOuverte) return;
    e.preventDefault();
    const p = toGame(e);
    if (current.onDown) current.onDown(p.x, p.y);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (mode !== 'game' || !current || !current.onMove || aideOuverte) return;
    const p = toGame(e);
    current.onMove(p.x, p.y);
  });
  canvas.addEventListener('pointerup', (e) => {
    if (mode !== 'game' || !current || !current.onUp) return;
    const p = toGame(e);
    current.onUp(p.x, p.y);
  });

  const GAME_KEYS = [' ', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

  window.addEventListener('keydown', (e) => {
    // une fenêtre par-dessus est ouverte (cadeau, question, boîte) : le jeu ne bouge pas
    if (document.querySelector('.cadeau-fond')) {
      const sortie = document.querySelector('.cadeau-non') || document.querySelector('.cadeau-ok');
      if (e.key === 'Escape' && sortie) sortie.click();
      return;
    }
    if (e.key === 'Escape') {
      if (aideOuverte) { fermerAide(); return; }
      if (mode !== 'home') showHome();
      return;
    }
    if (aideOuverte) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); fermerAide(); }
      return;
    }
    if (mode === 'calc') {
      if (window.Calculator.handleKey(e)) e.preventDefault();
      return;
    }
    if (mode !== 'home' && mode !== 'game') return;   // fenêtres ouvertes : pas de raccourcis de jeu
    if (e.key === 'f' || e.key === 'F') { toggleFull(); return; }
    if (mode === 'home') {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) {
          startGame(FLAPPO);
          if (current.onKey && !aideOuverte) current.onKey(e.key, true);
        }
      }
      return;
    }
    if (mode !== 'game' || !current) return;
    if (GAME_KEYS.includes(e.key)) e.preventDefault();
    if (!e.repeat && current.onKey) current.onKey(e.key, true);
  });

  window.addEventListener('keyup', (e) => {
    if (mode !== 'game' || !current || !current.onKey) return;
    current.onKey(e.key, false);
  });

  // Un bouton cliqué ne garde pas le focus (sinon la barre espace le réactiverait)
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button');
    if (b) b.blur();
  });

  // ---------- Boutons ----------
  el.play.addEventListener('click', () => startGame(FLAPPO));
  el.goHome.addEventListener('click', showHome);
  el.aideOk.addEventListener('click', fermerAide);
  el.aide.addEventListener('pointerdown', (e) => { if (e.target === el.aide) fermerAide(); });
  el.btnAide.addEventListener('click', () => { if (metaCourante) ouvrirAide(metaCourante); });
  $('bvOk').addEventListener('click', finBienvenue);
  $('bvCompte').addEventListener('click', () => { finBienvenue(); openSheet('compte'); });
  $('btnAideHome').addEventListener('click', () => {
    el.bienvenue.classList.remove('hidden');
    const panneau = el.home.querySelector('.panel');
    if (panneau) panneau.scrollTo({ top: 0, behavior: U.motion ? 'smooth' : 'auto' });
  });
  el.full.addEventListener('click', toggleFull);
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', showHome));
  el.lowPower.addEventListener('change', () => {
    prefs.lowPower = el.lowPower.checked;
    store.set('flappo.lowPower', prefs.lowPower);
    applyMotion();
    layout();
    toast(prefs.lowPower ? 'Mode léger activé : animations coupées' : 'Mode léger désactivé');
  });
  el.sound.addEventListener('change', () => {
    Sound.setOn(el.sound.checked);
    toast(el.sound.checked ? 'Son activé' : 'Son coupé');
  });

  // ---------- Démarrage ----------
  buildTiles();
  el.lowPower.checked = prefs.lowPower;
  applyMotion();
  el.sound.checked = Sound.isOn();
  el.pillCoin.appendChild(U.coin(26));
  refreshPill(0);
  setInterval(() => refreshPill(0), 500);     // le compte à rebours du boost

  // Jauge de difficulté, sur l'accueil : 4 crans (facile, moyen, dur, extrêmement dur)
  const diffRange = $('diffRange'), diffName = $('diffName');
  function showDiff() {
    diffName.textContent = A.difficulties[prefs.difficulty].name;
    diffRange.value = String(prefs.difficulty);
  }
  diffRange.addEventListener('input', () => {
    prefs.difficulty = Number(diffRange.value);
    store.set('flappo.difficulty', prefs.difficulty);
    showDiff();
  });
  showDiff();
  applyTheme();
  layout();

  window.Calculator.init({
    expr: el.calcExpr,
    out: el.calcOut,
    keys: el.calcKeys,
    onSecret: unlockSecret,
    onSecret2: unlockSecret2,
    onSecret3: openAdmin,
    onOeuf: (id) => unOeuf(id)
  });

  window.Shop.init({
    tabs: $('shopTabs'),
    tete: $('shopTete'),
    filtres: $('shopFiltres'),
    grid: $('shopGrid'),
    moneyEl: $('shopMoney'),
    get: currentChoice,
    money: () => fmt(prefs.money),
    moneyValue: () => prefs.money,
    unlocked: isUnlocked,
    owned: isOwned,
    birds: allBirds,
    fuse: fuseBirds,
    fusionEnCours: () => fusionEnCours,
    cost: FUSION_COST,
    buy: buyItem,
    pick: pick,
    toast: toast,
    potionPrice: POTION.price,
    luckLeft: luckLeft,
    buyPotion: buyPotion
  });

  // Le cadeau du jour (série de jours) et le défi du jour : les cartes de l'accueil
  const donneTemps = (cle, min) => {
    prefs[cle] = Math.max(Date.now(), prefs[cle]) + min * 60 * 1000;
    store.set('flappo.' + cle, prefs[cle]);
    needRedraw = true;
    refreshPill(0);
  };
  if (window.Serie) {
    window.Serie.init({
      zone: $('serieCard'),
      credit: (n) => credit(n),
      chance: (min) => donneTemps('luckUntil', min),
      boost: (min) => donneTemps('boostUntil', min),
      objet: (rid) => {
        const hit = pickNew(rid);
        if (!hit) return null;
        prefs.owned.push(hit.kind + ':' + hit.it.id);
        store.set('flappo.owned', prefs.owned);
        needRedraw = true;
        return hit;
      },
      sonner: () => { if (Sound) Sound.coin(2); },
      depenser: () => openSheet('shop')
    });
  }
  if (window.Defi) {
    window.Defi.init({
      lancer: () => startGame(A.games.find((g) => g.id === 'defi')),
      toast: (m) => toast(m, 4200),
      credit: (n) => credit(n),
      boost: (min) => donneTemps('boostUntil', min),
      classement: (onglet) => openSheet('classement', onglet)
    });
  }

  // Case des statistiques anonymes (à propos)
  const statsBox = $('statsOn');
  if (statsBox && window.Stats) {
    statsBox.checked = window.Stats.actif();
    statsBox.addEventListener('change', () => window.Stats.regler(statsBox.checked));
  }

  window.Roue.init({
    canvas: $('wheelCanvas'),
    fx: $('wheelFx'),
    pointer: $('wheelPointer'),
    spin: $('wheelSpin'),
    result: $('wheelResult'),
    preview: $('wheelPreview'),
    odds: $('wheelOdds'),
    moneyEl: $('wheelMoney'),
    money: () => prefs.money,
    choice: currentChoice,
    lowPower: () => prefs.lowPower,
    pay: payWheel,
    award: awardWheel,
    intro: $('wheelIntro'),
    pick: $('wheelPick'),
    luck: () => luckLeft() > 0,
    evenement: () => (window.Evenement ? window.Evenement.facteur() : 1)
  });

  // Ce que le compte peut changer sur ce PC : les récompenses reçues (ajouts de l'admin, trophées)
  window.FlappoJeu = {
    appliquer: function (rec) {
      if (rec.type === 'argent') prefs.money = Math.min(MAX_MONEY, Math.max(0, prefs.money + (Number(rec.valeur) || 0)));
      else if (rec.type === 'solde') prefs.money = Math.min(MAX_MONEY, Math.max(0, Number(rec.valeur) || 0));
      else if (rec.type === 'cosmetique') {
        if (prefs.owned.indexOf(rec.valeur) < 0) prefs.owned = prefs.owned.concat([rec.valeur]);
      } else if (rec.type === 'retirer') {
        prefs.owned = prefs.owned.filter((c) => c !== rec.valeur);
      } else if (rec.type === 'cle') {
        // une clé de sauvegarde écrite par l'admin : appliquée telle quelle (sauf la session et l'adresse du serveur)
        let d = null;
        try { d = JSON.parse(rec.valeur); } catch (e) { return; }
        if (!d || typeof d.cle !== 'string' || !/^(flappo|best)\.[A-Za-z0-9_.-]{1,60}$/.test(d.cle)) return;
        if (d.cle === 'flappo.session' || d.cle === 'flappo.api') return;
        if (d.valeur === null) localStorage.removeItem(d.cle);
        else localStorage.setItem(d.cle, d.valeur);
        // l'argent, les cosmétiques, « tout débloqué » et les records changent tout de suite
        if (d.cle === 'flappo.money' && d.valeur !== null) prefs.money = Math.min(MAX_MONEY, Math.max(0, Number(d.valeur) || 0));
        if (d.cle === 'flappo.owned' && d.valeur !== null) {
          try { prefs.owned = [].concat(JSON.parse(d.valeur) || []); } catch (e) { /* valeur illisible : ignorée */ }
        }
        if (d.cle === 'flappo.adminAll') prefs.adminAll = d.valeur === 'true';
        if (d.cle.indexOf('best.') === 0) bests[d.cle.slice(5)] = Math.max(0, Number(d.valeur) || 0);
      } else if (rec.type === 'pieces_garage') {
        // des pièces de garage de l'admin (positives ou négatives)
        if (window.Garage) window.Garage.crediter(Number(rec.valeur) || 0);
        return;
      } else if (rec.type === 'succes' || rec.type === 'succes_retirer') {
        // un badge donné ou retiré par l'admin
        if (window.Succes) (rec.type === 'succes' ? window.Succes.donner : window.Succes.retirer)(String(rec.valeur));
        return;
      } else if (rec.type === 'boost') {
        // code « argent × 2 » : les minutes s'ajoutent à un boost déjà en cours
        const min = Math.min(1440, Math.max(0, Number(rec.valeur) || 0));
        prefs.boostUntil = Math.max(Date.now(), prefs.boostUntil) + min * 60000;
        store.set('flappo.boostUntil', prefs.boostUntil);
      } else return;
      store.set('flappo.money', prefs.money);
      store.set('flappo.owned', prefs.owned);
      needRedraw = true;
      refreshPill(0);
    },
    // une partie est en cours : les annonces attendent
    enPartie: () => mode === 'game' && !!current && (current.joue ? current.joue() : true),
    toast: (texte) => toast(texte, 4000),
    // pour les gemmes et « Mon style »
    argent: () => prefs.money,
    crediter: (n) => credit(Number(n) || 0),
    choix: currentChoice,
    anim: () => Object.assign({ aura: true, secousse: true }, prefs.anim),
    reglerAnim: reglerAnim,
    // ce qui est affiché se redessine avec les nouvelles données, sans recharger le site
    actualiser: () => {
      needRedraw = true;
      refreshPill(0);
      applyTheme();
      if (window.Fete) window.Fete.afficher();
      majSousTuiles();
      if (mode === 'shop') {
        U.live.length = 0;
        window.Shop.render();
      } else if (mode === 'wheel') window.Roue.render();
      else if (mode === 'admin' && !$('admLocal').classList.contains('hidden')) renderAdmin();
    }
  };

  // ---------- Panneau admin : ouvert par le code 222922 × 0 de la calculatrice ----------
  const ADMIN_GROUPS = [
    ['bird', 'Oiseaux', A.BIRDS],
    ['acc', 'Accessoires', A.ACCESSORIES],
    ['pipe', 'Tuyaux', A.PIPES],
    ['bg', 'Décors', A.BACKGROUNDS]
  ];

  // Le code de la calculatrice n'ouvre le panneau que pour le compte admin connecté sur ce PC
  function openAdmin() {
    if (!window.FlappoCompte || window.FlappoCompte.role() !== 'admin') return;
    openSheet('admin');
  }

  // Ouvre le panneau (par le bouton Admin ou par le code de la calculatrice)
  function openAdminPanel() {
    if (window.FlappoAdmin) window.FlappoAdmin.ouvrir();
  }
  // l'onglet « Ce PC » du panneau affiche les réglages de cette partie
  window.FlappoJeu.rendreAdmin = () => renderAdmin();

  // Un élément de la liste « Choisir un cosmétique » : { kind, item } ou null
  function adminChoice() {
    const v = $('admItem').value;
    const i = v.indexOf(':');
    if (i < 0) return null;
    const kind = v.slice(0, i), id = v.slice(i + 1);
    const group = ADMIN_GROUPS.find((g) => g[0] === kind);
    const item = group && group[2].find((x) => x.id === id);
    return item ? { kind: kind, item: item } : null;
  }

  function renderAdmin() {
    const bl = boostLeft();
    const ll = luckLeft();
    $('admStatus').textContent = 'Solde : ' + fmt(prefs.money) + ' Flappo Money · Record : ' + bestOf('flappo') +
      ' · Boost ×2 : ' + (bl > 0 ? 'oui (' + Math.ceil(bl / 60000) + ' min)' : 'non') +
      ' · Chance à la roue : ' + (ll > 0 ? 'oui (' + Math.ceil(ll / 60000) + ' min)' : 'non') +
      ' · Fusions : ' + prefs.fusions.length + ' · Tout débloqué : ' + (prefs.adminAll ? 'oui' : 'non') +
      ' · Gemmes : ' + fmt(window.Tresor.gemmes()) +
      (window.Garage ? ' · Pièces de garage : ' + fmt(window.Garage.pieces()) : '');
    $('admMoney').value = String(prefs.money);
    $('admGemsSet').value = String(window.Tresor.gemmes());
    if (window.Garage) $('admGarageSet').value = String(window.Garage.pieces());

    // la liste des cosmétiques, avec ✓ pour ceux déjà possédés
    const sel = $('admItem'), keep = sel.value;
    sel.innerHTML = '';
    for (const [kind, label, list] of ADMIN_GROUPS) {
      const og = document.createElement('optgroup');
      og.label = label;
      for (const it of list) {
        const o = document.createElement('option');
        o.value = kind + ':' + it.id;
        const tags = [U.rarityOf(it).name];
        if (isCode(it)) tags.push('code secret');
        else if (it.need === 'none') tags.push('boutique ou roue');
        else if (it.need === 'event') tags.push('Admin Abuse');
        else if (it.need === 'trophee') tags.push('trophées');
        else if (it.need === 'admin') tags.push('créateurs');
        o.textContent = (isOwned(kind, it.id) ? '[possédé] ' : '') + it.name + ' · ' + tags.join(', ');
        og.appendChild(o);
      }
      sel.appendChild(og);
    }
    if (keep) sel.value = keep;

    $('admFusions').textContent = prefs.fusions.length
      ? prefs.fusions.map((f) => f.name).join(' · ')
      : 'Aucune fusion pour l’instant.';
  }

  // Solde, boost, record
  document.querySelectorAll('[data-add]').forEach((b) => {
    b.addEventListener('click', () => { credit(Number(b.dataset.add)); renderAdmin(); });
  });

  // Saisie d'un nombre entier : chiffres seulement (pas de 1e25, pas de virgule), avec un plafond
  function parseWhole(text, max) {
    const t = String(text).replace(/[\s ]/g, '');
    if (!/^\d{1,13}$/.test(t)) return null;
    const n = Number(t);
    return n <= max ? n : null;
  }
  const badNumber = () => toast('Écris un nombre entier, sans e ni virgule (ex. 150000)');

  $('admSetMoney').addEventListener('click', () => {
    const n = parseWhole($('admMoney').value, MAX_MONEY);
    if (n === null) { badNumber(); return; }
    prefs.money = n;
    store.set('flappo.money', prefs.money);
    needRedraw = true;
    refreshPill(0);
    toast('Solde mis à ' + fmt(prefs.money));
    renderAdmin();
  });

  // Ajouter un montant tapé
  $('admAddBtn').addEventListener('click', () => {
    const n = parseWhole($('admAdd').value, MAX_MONEY);
    if (n === null) { badNumber(); return; }
    credit(n);
    toast('+' + fmt(n) + ' Flappo Money');
    renderAdmin();
  });

  // Les gemmes sont comptées par le serveur : même plafond que la Flappo Money (MAX_MONEY)
  async function mesGemmes(gemmes, mode) {
    const c = window.FlappoCompte;
    if (!c || !c.connecte()) { toast('Connecte-toi à ton compte pour avoir des gemmes'); return; }
    const r = await c.api('POST', '/api/moderation/tresor', { pseudo: c.pseudo(), gemmes: gemmes, mode: mode });
    if (r.status !== 200) { toast(r.data.erreur || 'Impossible pour l’instant'); return; }
    await window.Tresor.rafraichir();
    toast('Tu as maintenant ' + fmt(r.data.gemmes) + ' gemmes');
    renderAdmin();
    c.recompenses();
  }
  document.querySelectorAll('[data-gems]').forEach((b) => {
    b.addEventListener('click', () => mesGemmes(Number(b.dataset.gems), 'ajouter'));
  });
  $('admGemsAddBtn').addEventListener('click', () => {
    const n = parseWhole($('admGemsAdd').value, MAX_MONEY);
    if (n === null || n < 1) { badNumber(); return; }
    mesGemmes(n, 'ajouter');
  });
  $('admGemsSetBtn').addEventListener('click', () => {
    const n = parseWhole($('admGemsSet').value, MAX_MONEY);
    if (n === null) { badNumber(); return; }
    mesGemmes(n, 'fixer');
  });
  document.querySelectorAll('[data-gmul]').forEach((b) => {
    b.addEventListener('click', () => mesGemmes(Math.min(MAX_MONEY, window.Tresor.gemmes() * Number(b.dataset.gmul)), 'fixer'));
  });

  // Les pièces de garage restent sur cet appareil (comme la Flappo Money) : pas besoin du serveur
  const MAX_PIECES = 100000000;
  function mesPiecesGarage(n, mode) {
    if (!window.Garage) return;
    const avant = window.Garage.pieces();
    window.Garage.crediter(mode === 'fixer' ? n - avant : n);
    toast('Tu as maintenant ' + fmt(window.Garage.pieces()) + ' pièces de garage');
    renderAdmin();
  }
  document.querySelectorAll('[data-garage]').forEach((b) => {
    b.addEventListener('click', () => mesPiecesGarage(Number(b.dataset.garage), 'ajouter'));
  });
  $('admGarageAddBtn').addEventListener('click', () => {
    const n = parseWhole($('admGarageAdd').value, MAX_PIECES);
    if (n === null || n < 1) { badNumber(); return; }
    mesPiecesGarage(n, 'ajouter');
  });
  $('admGarageSetBtn').addEventListener('click', () => {
    const n = parseWhole($('admGarageSet').value, MAX_PIECES);
    if (n === null) { badNumber(); return; }
    mesPiecesGarage(n, 'fixer');
  });

  // Les boîtes Admin : seul un admin s'en donne (à lui-même ou à un joueur depuis sa fiche)
  async function mesBoitesAdmin(n) {
    const c = window.FlappoCompte;
    if (!c || !c.connecte()) { toast('Connecte-toi à ton compte admin pour avoir des boîtes Admin'); return; }
    const r = await c.api('POST', '/api/moderation/tresor', { pseudo: c.pseudo(), boitesAdmin: n });
    if (r.status !== 200) { toast(r.data.erreur || 'Impossible pour l’instant'); return; }
    await window.Tresor.rafraichir();
    toast('Tu as ' + r.data.boitesAdmin + ' boîte(s) Admin : ouvre-les dans « Boîtes »');
    renderAdmin();
  }
  document.querySelectorAll('[data-badm]').forEach((b) => {
    b.addEventListener('click', () => mesBoitesAdmin(Number(b.dataset.badm)));
  });
  $('admBoiteAdminOuvrir').addEventListener('click', () => { if (window.FlappoOuvrir) window.FlappoOuvrir('boites'); });

  // Les trophées sont comptés par le serveur : il faut être connecté avec le compte admin
  $('admTropheesBtn').addEventListener('click', async () => {
    const n = parseWhole($('admTrophees').value, 100000);
    if (n === null || n < 1) { toast('Trophées : entre 1 et 100 000'); return; }
    const c = window.FlappoCompte;
    if (!c || !c.connecte()) { toast('Connecte-toi à ton compte pour recevoir des trophées'); return; }
    const r = await c.api('POST', '/api/moderation/trophees', { pseudo: c.pseudo(), montant: n });
    if (r.status !== 200) { toast(r.data.erreur || 'Impossible pour l’instant'); return; }
    toast('Tu as maintenant ' + r.data.trophees + ' trophées');
    if (window.Quetes) window.Quetes.rafraichir();
  });

  // Multiplier le solde : par × 2, × 10, × 100, ou par le facteur tapé (2, 1,5…)
  function multiplyMoney(factor) {
    const before = prefs.money;
    prefs.money = Math.min(MAX_MONEY, Math.floor(prefs.money * factor));
    store.set('flappo.money', prefs.money);
    needRedraw = true;
    refreshPill(0);
    toast('Solde × ' + String(factor).replace('.', ',') + ' : ' + fmt(before) + ' → ' + fmt(prefs.money));
    renderAdmin();
  }
  document.querySelectorAll('[data-mul]').forEach((b) => {
    b.addEventListener('click', () => multiplyMoney(Number(b.dataset.mul)));
  });
  $('admMulBtn').addEventListener('click', () => {
    const t = String($('admMul').value).trim().replace(',', '.');
    const f = /^\d{1,6}(\.\d{1,3})?$/.test(t) ? Number(t) : 0;
    if (!(f > 0)) { toast('Écris un facteur simple, par exemple 2 ou 1,5'); return; }
    multiplyMoney(f);
  });

  $('admSetBest').addEventListener('click', () => {
    const n = parseWhole($('admBest').value, MAX_BEST);
    if (n === null) { badNumber(); return; }
    setBest('flappo', n);
    toast('Meilleur score mis à ' + n);
    renderAdmin();
  });

  $('admBoost').addEventListener('click', () => {
    prefs.boostUntil = Date.now() + 5 * 60 * 1000;
    store.set('flappo.boostUntil', prefs.boostUntil);
    refreshPill(0);
    toast('Boost ×2 pendant 5 minutes');
    renderAdmin();
  });

  $('admNoBoost').addEventListener('click', () => {
    prefs.boostUntil = 0;
    store.set('flappo.boostUntil', 0);
    refreshPill(0);
    toast('Boost arrêté');
    renderAdmin();
  });

  // Potion de chance : 10 minutes de chances × 2 à la roue (le malus non)
  $('admLuck').addEventListener('click', () => {
    prefs.luckUntil = Date.now() + 10 * 60 * 1000;
    store.set('flappo.luckUntil', prefs.luckUntil);
    refreshPill(0);
    toast('Chance × 2 à la roue pendant 10 minutes');
    renderAdmin();
  });

  $('admNoLuck').addEventListener('click', () => {
    prefs.luckUntil = 0;
    store.set('flappo.luckUntil', 0);
    refreshPill(0);
    toast('Potion de chance arrêtée');
    renderAdmin();
  });

  // Donner ou retirer un cosmétique précis (le score, lui, reste ce qu'il est)
  $('admGive').addEventListener('click', () => {
    const c = adminChoice();
    if (!c) return;
    const key = c.kind + ':' + c.item.id;
    if (!prefs.owned.includes(key)) prefs.owned.push(key);
    store.set('flappo.owned', prefs.owned);
    needRedraw = true;
    toast('Donné : ' + c.item.name);
    renderAdmin();
  });

  $('admTake').addEventListener('click', () => {
    const c = adminChoice();
    if (!c) return;
    const key = c.kind + ':' + c.item.id;
    prefs.owned = prefs.owned.filter((k) => k !== key);
    store.set('flappo.owned', prefs.owned);
    if (prefs.choice[c.kind] === c.item.id) {
      delete prefs.choice[c.kind];
      store.set('flappo.choice', prefs.choice);
      applyTheme();
    }
    needRedraw = true;
    toast('Retiré : ' + c.item.name);
    renderAdmin();
  });

  $('admAll').addEventListener('click', () => {
    prefs.adminAll = true;
    store.set('flappo.adminAll', true);
    toast('Tout est débloqué');
    renderAdmin();
  });

  $('admLock').addEventListener('click', () => {
    prefs.adminAll = false;
    store.set('flappo.adminAll', false);
    toast('Verrous remis');
    renderAdmin();
  });

  $('admNoFusion').addEventListener('click', () => {
    if (!window.confirm('Supprimer toutes les fusions ? Les oiseaux créés disparaissent de ta collection.')) return;
    prefs.fusions = [];
    store.set('flappo.fusions', []);
    prefs.owned = prefs.owned.filter((k) => !k.startsWith('bird:fus:'));
    store.set('flappo.owned', prefs.owned);
    if (prefs.choice.bird && String(prefs.choice.bird).startsWith('fus:')) {
      delete prefs.choice.bird;
      store.set('flappo.choice', prefs.choice);
      applyTheme();
    }
    needRedraw = true;
    toast('Fusions supprimées');
    renderAdmin();
  });

  $('admReset').addEventListener('click', () => {
    if (!window.confirm('Remettre à zéro l’argent, les achats, les fusions et le record ?')) return;
    prefs.money = 0;
    prefs.owned = [];
    prefs.fusions = [];
    store.set('flappo.money', 0);
    store.set('flappo.owned', []);
    store.set('flappo.fusions', []);
    prefs.boostUntil = 0;
    store.set('flappo.boostUntil', 0);
    prefs.luckUntil = 0;
    store.set('flappo.luckUntil', 0);
    setBest('flappo', 0);
    needRedraw = true;
    refreshPill(0);
    toast('Tout est remis à zéro');
    renderAdmin();
  });

  // les dessins IA de tes oiseaux fusionnés, chargés tout de suite
  if (window.FusionIA) prefs.fusions.forEach((f) => { if (f.ia) window.FusionIA.charger(f.ia); });
  window.Tresor.demarrer();          // gemmes et boîtes (compte connecté)
  // la carte de bienvenue : seulement pour quelqu'un qui n'a encore rien joué, rien gagné, et pas de compte
  const dejaJoueur = prefs.bienvenue || prefs.money > 0 || bestOf('flappo') > 0 || prefs.owned.length > 0 || prefs.vus.length > 0 ||
    (window.FlappoCompte && window.FlappoCompte.connecte());
  el.bienvenue.classList.toggle('hidden', !!dejaJoueur);
  // Mise à jour douce. Un site ajouté à l'écran d'accueil du téléphone garde parfois une vieille version en mémoire.
  // Quand le joueur est sur l'accueil (jamais pendant une partie ni dans une fenêtre), on regarde si la liste des
  // fichiers du site a changé ; si oui, on recharge, au plus une fois toutes les 2 minutes.
  let majVerifiee = 0;
  function verifierMiseAJour() {
    if (mode !== 'home' || document.hidden || Date.now() - majVerifiee < 300000) return;
    try { if (Date.now() - Number(sessionStorage.getItem('flappo.maj') || 0) < 120000) return; } catch (e) { return; }
    majVerifiee = Date.now();
    fetch('index.html', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).then((html) => {
      if (!html || mode !== 'home') return;
      const connus = new Set(Array.from(document.scripts).map((s) => s.getAttribute('src')).filter(Boolean));
      const neufs = Array.from(html.matchAll(/<script src="([^"]+)"/g)).map((m) => m[1]);
      if (!neufs.length || neufs.every((s) => connus.has(s))) return;
      try { sessionStorage.setItem('flappo.maj', String(Date.now())); } catch (e) { return; }
      location.reload();
    }).catch(() => { /* hors ligne : on réessaiera */ });
  }
  document.addEventListener('visibilitychange', verifierMiseAJour);
  window.addEventListener('pageshow', (e) => { if (e.persisted) { majVerifiee = 0; verifierMiseAJour(); } });
  setTimeout(verifierMiseAJour, 4000);
  setInterval(verifierMiseAJour, 600000);

  showHome();
  requestAnimationFrame(frame);
})();
