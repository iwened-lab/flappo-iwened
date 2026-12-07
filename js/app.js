/* Flappo Iwened : accueil simple, jeux plein écran, calculatrice et Atelier */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util;
  const H = 700;                       // hauteur logique ; la largeur suit la fenêtre
  const STEP = 1 / 60;
  const size = { W: 1000, H: H };
  let scale = 1;                       // pixels d'écran par unité de jeu

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const el = {
    home: $('home'), calc: $('calc'), atelier: $('atelier'), shop: $('shop'), admin: $('admin'), toast: $('toast'),
    tiles: $('tiles'), play: $('btnPlay'), goHome: $('btnHome'), full: $('btnFull'),
    lowPower: $('lowPower'), calcExpr: $('calcExpr'), calcOut: $('calcOut'), calcKeys: $('calcKeys')
  };
  let atelierTile = null;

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
    // le second code (310113 × 0) débloque les cosmétiques secrets
    secret2: !!store.get('flappo.secret2', false),
    // niveau de Flappo : 0 facile, 1 moyen, 2 dur (par défaut), 3 extrêmement dur
    difficulty: Math.min(3, Math.max(0, Number(store.get('flappo.difficulty', 2)) || 0)),
    // Flappo Money (monnaie fictive) gagnée en jouant, et les cosmétiques achetés ("kind:id")
    money: Math.max(0, Number(store.get('flappo.money', 0)) || 0),
    owned: [].concat(store.get('flappo.owned', [])),
    // le panneau admin peut tout débloquer
    adminAll: !!store.get('flappo.adminAll', false),
    choice: store.get('flappo.choice', {}) || {}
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

  // Un cosmétique est débloqué par le score, un code, un achat ou le panneau admin
  const isOwned = (kind, id) => prefs.owned.includes(kind + ':' + id);
  const isUnlocked = (item, kind) => prefs.adminAll || isOwned(kind, item.id) ||
    A.unlocked(item, bestOf('flappo'), prefs.secret, prefs.secret2);

  function earn(n) {
    prefs.money += n;
    store.set('flappo.money', prefs.money);
  }

  // Achat d'un cosmétique à la Boutique : renvoie true si c'est fait
  function buyItem(kind, item, price) {
    if (prefs.money < price) {
      toast('Pas assez de Flappo Money : il te manque ' + (price - prefs.money));
      return false;
    }
    prefs.money -= price;
    prefs.owned.push(kind + ':' + item.id);
    store.set('flappo.money', prefs.money);
    store.set('flappo.owned', prefs.owned);
    needRedraw = true;      // le solde affiché derrière la fenêtre se met à jour
    toast('✅ ' + item.name + ' acheté !');
    return true;
  }

  // Ce qui est réellement équipé (on revient au modèle de base si un choix n'est pas débloqué)
  function currentChoice() {
    const c = prefs.choice;
    const pick = (kind, list, id) => {
      const it = list.find((x) => x.id === id);
      return it && isUnlocked(it, kind) ? it : list[0];
    };
    return {
      bird: pick('bird', A.BIRDS, c.bird),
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
    choice: currentChoice,
    getBest: bestOf,
    setBest: setBest,
    toast: toast,
    money: () => prefs.money,
    earn: earn
  };

  // ---------- Taille : le jeu remplit la fenêtre, à la résolution réelle de l'écran ----------
  function dpr() {
    // Le mode léger reste à 1 : moins de pixels à dessiner sur les PC lents
    return prefs.lowPower ? 1 : Math.min(2, window.devicePixelRatio || 1);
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

  // ---------- Écrans : accueil, jeu, calculatrice, atelier ----------
  const FLAPPO = A.games.find((g) => g.id === 'flappo');
  let mode = 'home';                   // 'home' | 'game' | 'calc' | 'atelier'
  let current = null;
  let last = 0, acc = 0, frames = 0;
  let needRedraw = true;

  function setMode(m) {
    mode = m;
    el.home.classList.toggle('hidden', m !== 'home');
    el.calc.classList.toggle('hidden', m !== 'calc');
    el.atelier.classList.toggle('hidden', m !== 'atelier');
    el.shop.classList.toggle('hidden', m !== 'shop');
    el.admin.classList.toggle('hidden', m !== 'admin');
    el.goHome.classList.toggle('hidden', m !== 'game');
    needRedraw = true;
  }

  function startScene(meta) {
    current = meta.create(api);
    current.reset();
    acc = 0;
  }

  // L'accueil montre une scène calme (l'oiseau qui flotte) derrière le panneau
  function showHome() {
    startScene(FLAPPO);
    setMode('home');
  }

  function startGame(meta) {
    startScene(meta);
    setMode('game');
  }

  function openSheet(name) {
    if (name === 'atelier') window.Atelier.render();
    if (name === 'shop') window.Shop.render();
    if (name === 'admin') renderAdmin();
    setMode(name);
  }

  // Les boutons de l'accueil
  function tile(icon, name, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tile';
    b.innerHTML = '<span class="ico">' + icon + '</span><span class="name">' + name + '</span>';
    b.addEventListener('click', onClick);
    return b;
  }

  function buildTiles() {
    el.tiles.innerHTML = '';
    for (const g of A.games) {
      if (g.id === 'flappo') continue;
      el.tiles.appendChild(tile(g.icon, g.name, () => startGame(g)));
    }
    el.tiles.appendChild(tile('🧮', 'Calculatrice', () => openSheet('calc')));
    el.tiles.appendChild(tile('🛒', 'Boutique', () => openSheet('shop')));
    atelierTile = tile('🎨', 'Atelier', () => openSheet('atelier'));
    atelierTile.classList.toggle('hidden', !(prefs.secret || prefs.secret2));
    el.tiles.appendChild(atelierTile);
  }

  // Le secret de la calculatrice : ouvre l'Atelier
  function unlockSecret() {
    const first = !prefs.secret;
    prefs.secret = true;
    store.set('flappo.secret', true);
    atelierTile.classList.remove('hidden');
    applyTheme();
    toast(first
      ? '🔓 Secret trouvé ! Le pigeon doré, les tuyaux dorés et le décor Or sont débloqués.'
      : '🔓 Atelier ouvert', 4200);
    openSheet('atelier');
  }

  // Le second code (310113 × 0) : ouvre l'Atelier avec les cosmétiques secrets
  function unlockSecret2() {
    const first = !prefs.secret2;
    prefs.secret2 = true;
    store.set('flappo.secret2', true);
    atelierTile.classList.remove('hidden');
    toast(first
      ? '✨ Cosmétiques secrets débloqués : oiseaux, chapeau, coupe et 3 décors'
      : '✨ Cosmétiques secrets : Atelier ouvert', 4800);
    openSheet('atelier');
  }

  // ---------- Boucle principale ----------
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (ts - last) / 1000));
    last = ts;
    if (!current) return;

    const sheet = mode !== 'home' && mode !== 'game';
    if (sheet) {
      // Une fenêtre est ouverte : la scène reste figée, on ne la redessine que si besoin
      if (!needRedraw) return;
    } else {
      acc += dt;
      while (acc >= STEP) {
        current.update(STEP);
        acc -= STEP;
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
    if (mode !== 'game' || !current) return;
    e.preventDefault();
    const p = toGame(e);
    if (current.onDown) current.onDown(p.x, p.y);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (mode !== 'game' || !current || !current.onMove) return;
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
    if (e.key === 'Escape') {
      if (mode !== 'home') showHome();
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
          if (current.onKey) current.onKey(e.key, true);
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
  el.full.addEventListener('click', toggleFull);
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', showHome));
  el.lowPower.addEventListener('change', () => {
    prefs.lowPower = el.lowPower.checked;
    store.set('flappo.lowPower', prefs.lowPower);
    layout();
    toast(prefs.lowPower ? 'Mode léger activé' : 'Mode léger désactivé');
  });

  // ---------- Démarrage ----------
  buildTiles();
  el.lowPower.checked = prefs.lowPower;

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
    onSecret3: openAdmin
  });
  window.Atelier.init({
    tabs: $('atelierTabs'),
    grid: $('atelierGrid'),
    bestEl: $('atelierBest'),
    get: currentChoice,
    unlocked: isUnlocked,
    price: (kind, item) => window.Shop.priceOf(kind, item),
    pick: pick,
    toast: toast,
    best: () => bestOf('flappo')
  });

  window.Shop.init({
    tabs: $('shopTabs'),
    grid: $('shopGrid'),
    moneyEl: $('shopMoney'),
    get: currentChoice,
    money: () => prefs.money,
    unlocked: isUnlocked,
    owned: isOwned,
    buy: buyItem,
    toast: toast
  });

  // ---------- Panneau admin : ouvert par le code 222922 × 0 de la calculatrice ----------
  function openAdmin() {
    openSheet('admin');
  }

  function renderAdmin() {
    $('admStatus').textContent = 'Solde : ' + prefs.money + ' Flappo Money · Record : ' + bestOf('flappo') +
      ' · Tout débloqué : ' + (prefs.adminAll ? 'oui' : 'non');
  }

  function addMoney(n) {
    prefs.money += n;
    store.set('flappo.money', prefs.money);
    needRedraw = true;
    renderAdmin();
  }

  document.querySelectorAll('[data-add]').forEach((b) => {
    b.addEventListener('click', () => addMoney(Number(b.dataset.add)));
  });

  $('admSetBest').addEventListener('click', () => {
    const n = Math.max(0, Math.floor(Number($('admBest').value) || 0));
    setBest('flappo', n);
    toast('Meilleur score mis à ' + n);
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

  $('admReset').addEventListener('click', () => {
    if (!window.confirm('Remettre à zéro l’argent, les achats et le record ?')) return;
    prefs.money = 0;
    prefs.owned = [];
    store.set('flappo.money', 0);
    store.set('flappo.owned', []);
    setBest('flappo', 0);
    toast('Tout est remis à zéro');
    renderAdmin();
  });

  showHome();
  requestAnimationFrame(frame);
})();
