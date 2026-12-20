/* Roue : deux roues.
 *  - La roue classique (100 FM par tour) : des gains, un boost ×2, un malus (−30 FM) et des cosmétiques.
 *  - La roue dorée (1 000 FM par tour) : que des cosmétiques, au moins rares. Pas de cash, pas de malus.
 * Une potion de chance (Boutique, 10 minutes) multiplie par 2 la chance de chaque case, sauf le malus.
 * Les parts font la même taille pour la lisibilité : seules les chances du tableau comptent.
 * La récompense est donnée par app.js. Animation : tic-tac, cadre clignotant, fanfare, confettis.
 * En mode léger, la rotation reste mais sans effets.
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK;
  const SIZE = 640;              // résolution du dessin (affiché plus petit, net)
  const TAU = Math.PI * 2;
  const DURATION = 5200;         // durée de la rotation, en millisecondes
  const BULBS = 20;              // lumières du cadre
  const RIM = 40;                // marge entre le bord du dessin et le cercle des parts
  const CUT = SIZE / 2 - RIM;    // rayon des parts
  const LUCK = 2;                // potion de chance : × 2 sur la chance des belles cases (voir boostee)

  // Poids sur 100 000 : 42 000 = 42 %. level : force de la fanfare (0 à 6). txt : couleur du texte sur la part.
  // coins : pièces dessinées sur la part. bird : oiseau d'exemple. minus : case de malus.
  const CLASSIC = [
    { id: 'fm10', label: '10 FM', sub: 'mise rendue', color: '#cbd5e1', txt: INK, w: 42000, level: 0, coins: 1,
      title: '10 Flappo Money', desc: 'tu récupères ta mise' },
    { id: 'fm20', label: '20 FM', color: '#fde68a', txt: INK, w: 15000, level: 1, coins: 2,
      title: '20 Flappo Money', desc: 'un petit gain' },
    { id: 'fm50', label: '50 FM', color: '#fcd34d', txt: INK, w: 5000, level: 2, coins: 3,
      title: '50 Flappo Money', desc: 'un gros gain' },
    { id: 'boost', label: '×2', sub: '5 minutes', color: '#67e8f9', txt: INK, w: 8000, level: 2, bolt: true,
      title: 'Boost ×2', desc: 'tous tes gains sont doublés pendant 5 minutes' },
    { id: 'malus', label: '−30 FM', sub: 'perte', color: '#f87171', txt: INK, w: 10000, level: 0, minus: true,
      title: 'Malus : −30 Flappo Money', desc: 'tu perds 30 FM (ou tout ton solde, s’il est plus bas)' },
    { id: 'rare', label: 'Rare', sub: '★', color: '#3b82f6', w: 12000, level: 2, bird: 'rouge',
      title: 'Cosmétique Rare', desc: 'un oiseau, un accessoire, un tuyau ou un décor, au hasard' },
    { id: 'epique', label: 'Épique', sub: '★★', color: '#a855f7', w: 5000, level: 3, bird: 'violet',
      title: 'Cosmétique Épique', desc: 'un cosmétique épique, au hasard' },
    { id: 'atypique', label: 'Atypique', sub: '★★★', color: '#10b981', w: 2000, level: 4, bird: 'cristal',
      title: 'Cosmétique Atypique', desc: 'un cosmétique atypique, au hasard' },
    { id: 'superrare', label: 'Super rare', sub: '★★★★', color: '#ec4899', w: 993, level: 5, bird: 'galaxie',
      title: 'Cosmétique Super rare', desc: 'un cosmétique super rare, au hasard' },
    { id: 'ultra', label: 'Ultra rare', sub: '★★★★★', color: '#fbbf24', txt: INK, w: 7, level: 6, bird: 'soleil',
      title: 'Cosmétique Ultra rare', desc: 'un cosmétique ultra rare, au hasard' },
    { id: 'admin', label: 'Admin', sub: 'Abuse', color: '#34c759', txt: '#ffffff', w: 1500, level: 5, bird: 'jef',
      title: 'Admin Abuse', desc: 'un oiseau de l’événement Admin Abuse (seulement pendant l’événement)' }
  ];

  // Roue dorée : que des cosmétiques, au moins rares
  const GOLD = [
    { id: 'rare', label: 'Rare', sub: '★', color: '#60a5fa', w: 40000, level: 2, bird: 'rouge',
      title: 'Cosmétique Rare', desc: 'un cosmétique rare, au hasard' },
    { id: 'epique', label: 'Épique', sub: '★★', color: '#c084fc', w: 30000, level: 3, bird: 'violet',
      title: 'Cosmétique Épique', desc: 'un cosmétique épique, au hasard' },
    { id: 'atypique', label: 'Atypique', sub: '★★★', color: '#34d399', w: 17000, level: 4, bird: 'cristal',
      title: 'Cosmétique Atypique', desc: 'un cosmétique atypique, au hasard' },
    { id: 'superrare', label: 'Super rare', sub: '★★★★', color: '#f472b6', w: 9000, level: 5, bird: 'galaxie',
      title: 'Cosmétique Super rare', desc: 'un cosmétique super rare, au hasard' },
    { id: 'ultra', label: 'Ultra rare', sub: '★★★★★', color: '#fbbf24', txt: INK, w: 3500, level: 6, bird: 'soleil',
      title: 'Cosmétique Ultra rare', desc: 'un cosmétique ultra rare, au hasard' },
    { id: 'intergalactique', label: 'Intergal.', sub: '★★★★★★', color: '#22d3ee', txt: INK, w: 500, level: 6, bird: 'gamer',
      title: 'Cosmétique Intergalactique', desc: 'un cosmétique intergalactique, au hasard' },
    { id: 'admin', label: 'Admin', sub: 'Abuse', color: '#34c759', txt: '#ffffff', w: 1000, level: 6, bird: 'jef',
      title: 'Admin Abuse', desc: 'un oiseau de l’événement Admin Abuse (seulement pendant l’événement)' }
  ];

  const WHEELS = [
    { id: 'classic', name: 'Roue classique', cost: 100, outcomes: CLASSIC, rim: ['#fff1a8', '#e0a526', '#8a5a00'],
      intro: 'Un tour coûte 100 FM. FM = Flappo Money, la monnaie du jeu que tu gagnes en jouant. Chaque case montre ce qu’elle peut donner, malus compris.' },
    { id: 'gold', name: 'Roue dorée', cost: 1000, outcomes: GOLD, rim: ['#f5e1ff', '#a855f7', '#3b0764'],
      intro: 'Un tour coûte 1 000 FM, mais tu gagnes forcément un cosmétique au moins rare : pas d’argent, pas de malus.' }
  ];

  const POINTER = '<svg viewBox="0 0 40 48" aria-hidden="true">' +
    '<path d="M20 47 5 17C2 11 5 2 20 2s18 9 15 15z" fill="#ff5d5d" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' +
    '<circle cx="20" cy="15" r="6" fill="#fff7c2" stroke="' + INK + '" stroke-width="2.5"/></svg>';

  const pct = (w, total) => (w / total * 100).toLocaleString('fr-FR', { maximumFractionDigits: 3 }) + ' %';
  const mod = (x, m) => ((x % m) + m) % m;
  const fmt = (n) => n.toLocaleString('fr-FR');
  // « 1 h 05 » ou « 42 min » : le temps qui reste à l'événement
  const duree = (ms) => {
    const min = Math.max(0, Math.round(ms / 60000));
    const h = Math.floor(min / 60), m = min % 60;
    return h > 0 ? h + ' h ' + String(m).padStart(2, '0') : m + ' min';
  };
  const isCode = (item) => item.need === 'secret' || item.need === 'secret2';

  // Mélange une couleur avec du blanc (t = 0 : la couleur, t = 1 : blanc)
  function tint(hex, t) {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => Math.round(v + (255 - v) * t));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  let host = null, canvas = null, fx = null, fxCtx = null, spinBtn = null, resultEl = null, oddsEl = null,
      moneyEl = null, pointerEl = null, previewEl = null, introEl = null, pickEl = null, base = null;
  let wheel = WHEELS[0], outs = wheel.outcomes.filter((o) => o.id !== 'admin'), S = TAU / outs.length;
  let angle = 0, spinning = false, kick = 0, parts = [], fxRaf = 0, fxLast = 0;
  let gagnant = -1, gagneA = 0, eclair = 0;          // la case gagnée (pour la faire briller) et l'éclair blanc

  // Facteur de chance : potion (× 2) et événement Admin Abuse (réglé par l'admin), qui se cumulent.
  // Il porte sur les belles cases seulement : multiplier toutes les cases ne changerait rien aux chances.
  function facteurChance() {
    const potion = host && host.luck && host.luck() ? LUCK : 1;
    const evt = host && host.evenement ? Math.max(1, host.evenement()) : 1;
    return potion * evt;
  }
  // Roue classique : tous les cosmétiques. Roue dorée (que des cosmétiques) : Atypique et mieux.
  const seuilChance = () => (wheel.id === WHEELS[0].id ? 2 : 4);
  const boostee = (o) => !o.coins && !o.bolt && !o.minus && o.level >= seuilChance();
  const quoiEstBooste = () => (wheel.id === WHEELS[0].id ? 'les cosmétiques' : 'les Atypique et mieux');

  // Les poids du tour, avec ce facteur sur les belles cases
  function weightsNow() {
    const f = facteurChance();
    return outs.map((o) => (f > 1 && boostee(o) ? o.w * f : o.w));
  }

  // Tirage au sort selon les poids : renvoie l'indice de la case
  function pickIndex() {
    const ws = weightsNow();
    const total = ws.reduce((s, w) => s + w, 0);
    let r = Math.random() * total;
    for (let i = 0; i < ws.length; i++) {
      if (r < ws[i]) return i;
      r -= ws[i];
    }
    return 0;
  }

  // Un oiseau d'exemple pour une rareté (celui de la part)
  const exampleBird = (o) => A.BIRDS.find((b) => b.id === o.bird) || null;

  // Dessine l'illustration d'une part, à la position (x, y) du dessin, à l'endroit
  function drawSymbol(g, o, x, y) {
    if (o.coins) {
      const n = o.coins, gap = 40;
      for (let k = 0; k < n; k++) U.drawCoin(g, x + (k - (n - 1) / 2) * gap * 0.62, y, 20);
    } else if (o.bolt) {
      g.save();
      g.translate(x, y);
      g.beginPath();
      g.moveTo(6, -28); g.lineTo(-14, 6); g.lineTo(-2, 6); g.lineTo(-8, 28);
      g.lineTo(14, -6); g.lineTo(2, -6); g.closePath();
      g.fillStyle = '#fde047';
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = INK;
      g.stroke();
      g.restore();
    } else if (o.minus) {
      g.beginPath();
      g.arc(x, y, 22, 0, TAU);
      g.fillStyle = '#b91c1c';
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = INK;
      g.stroke();
      g.beginPath();
      g.moveTo(x - 11, y);
      g.lineTo(x + 11, y);
      g.lineWidth = 6;
      g.lineCap = 'round';
      g.strokeStyle = '#ffffff';
      g.stroke();
      g.lineCap = 'butt';
    } else if (o.bird) {
      const b = exampleBird(o);
      if (b) U.drawBird(g, { x: x, y: y, r: 22, bird: b, acc: 'aucun', flap: 0.3, t: 0 });
    }
  }

  // Le dessin fixe de la roue (parts, illustrations, textes, cadre, moyeu), préparé à chaque changement de roue
  function buildBase() {
    base = document.createElement('canvas');
    base.width = SIZE;
    base.height = SIZE;
    const g = base.getContext('2d');
    const c = SIZE / 2;
    g.translate(c, c);
    g.lineJoin = 'round';

    // cadre épais : donne le relief du disque
    const rimOuter = CUT + 30;
    const rim = g.createRadialGradient(0, 0, CUT, 0, 0, rimOuter);
    rim.addColorStop(0, wheel.rim[0]);
    rim.addColorStop(0.5, wheel.rim[1]);
    rim.addColorStop(1, wheel.rim[2]);
    g.beginPath();
    g.arc(0, 0, rimOuter, 0, TAU);
    g.fillStyle = rim;
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = INK;
    g.stroke();

    // les parts : couleur qui s'éclaircit vers le centre, contour net
    outs.forEach((o, i) => {
      const a0 = -Math.PI / 2 + i * S;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, CUT, a0, a0 + S);
      g.closePath();
      const sg = g.createRadialGradient(0, 0, CUT * 0.1, 0, 0, CUT);
      sg.addColorStop(0, tint(o.color, 0.55));
      sg.addColorStop(1, o.color);
      g.fillStyle = sg;
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = INK;
      g.stroke();
    });

    // relief : lumière au centre, ombre sur le bord
    const shade = g.createRadialGradient(0, 0, CUT * 0.25, 0, 0, CUT);
    shade.addColorStop(0, 'rgba(255,255,255,0.12)');
    shade.addColorStop(0.7, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.3)');
    g.beginPath();
    g.arc(0, 0, CUT, 0, TAU);
    g.fillStyle = shade;
    g.fill();

    outs.forEach((o, i) => {
      const mid = -Math.PI / 2 + (i + 0.5) * S;
      const flip = Math.cos(mid) < 0;
      // l'illustration, à l'endroit (jamais tournée)
      const ri = CUT * 0.38;
      drawSymbol(g, o, Math.cos(mid) * ri, Math.sin(mid) * ri);
      // le nom de la part, le long du rayon, jamais à l'envers
      g.save();
      g.rotate(flip ? mid + Math.PI : mid);
      const x = flip ? -CUT * 0.74 : CUT * 0.74;
      const col = o.txt || '#ffffff';
      U.label(g, o.label, x, o.sub ? -16 : 0, 26, col);
      if (o.sub) U.label(g, o.sub, x, 18, 20, col);
      g.restore();
    });

    // moyeu : une pièce au centre
    g.beginPath();
    g.arc(0, 0, 60, 0, TAU);
    const hub = g.createRadialGradient(-14, -16, 8, 0, 0, 60);
    hub.addColorStop(0, '#ffffff');
    hub.addColorStop(1, '#f1e6c4');
    g.fillStyle = hub;
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = INK;
    g.stroke();
    U.drawCoin(g, 0, 0, 42);
  }

  // Dessin d'une image : la roue tourne, les lumières clignotent pendant la rotation
  function draw(now) {
    const g = canvas.getContext('2d');
    const c = SIZE / 2;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, SIZE, SIZE);
    g.translate(c, c);
    g.rotate(angle);
    g.drawImage(base, -c, -c);

    // la case gagnée brille, les autres s'assombrissent
    if (gagnant >= 0) {
      const a0 = -Math.PI / 2 + gagnant * S, pulse = 0.5 + 0.5 * Math.sin((now - gagneA) / 130);
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, CUT, a0 + S, a0 + TAU);
      g.closePath();
      g.fillStyle = 'rgba(20, 16, 40, 0.42)';
      g.fill();
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, CUT, a0, a0 + S);
      g.closePath();
      g.fillStyle = 'rgba(255, 255, 255, ' + (0.05 + 0.3 * pulse).toFixed(3) + ')';
      g.fill();
      g.lineJoin = 'round';
      g.lineWidth = 12 + 8 * pulse;
      g.strokeStyle = '#fff7b0';
      g.stroke();
      U.drawCoin(g, 0, 0, 42);
      for (let i = 0; i < 3; i++) {
        const a = a0 + S * (0.2 + 0.3 * i), d = CUT * (0.56 + 0.3 * ((i + 1) % 2));
        U.star4(g, Math.cos(a) * d, Math.sin(a) * d, 10 + 18 * Math.abs(Math.sin((now - gagneA) / 170 + i * 2)), '#ffffff');
      }
    }

    const blink = (spinning || gagnant >= 0) && !host.lowPower();
    const ring = CUT + 15;
    for (let i = 0; i < BULBS; i++) {
      const a = (i / BULBS) * TAU;
      const x = Math.cos(a) * ring, y = Math.sin(a) * ring;
      const lit = blink ? (i + Math.floor(now / 80)) % 2 === 0 : i % 2 === 0;
      if (lit && blink) {
        g.beginPath();
        g.arc(x, y, 16, 0, TAU);
        g.fillStyle = 'rgba(255, 245, 180, 0.5)';
        g.fill();
      }
      g.beginPath();
      g.arc(x, y, 9, 0, TAU);
      g.fillStyle = lit ? '#fffbe0' : '#b9851c';
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = INK;
      g.stroke();
    }
  }

  function showMoney() {
    moneyEl.innerHTML = '';
    moneyEl.append(U.coin(26), ' ' + host.money());
  }

  // Le texte au-dessus de la roue : le prix, puis ce qui booste les chances (Admin Abuse, potion)
  function refreshText() {
    spinBtn.textContent = 'TOURNER · ' + fmt(wheel.cost) + ' FM';
    const potion = !!(host && host.luck && host.luck());
    const evt = host && host.evenement ? Math.max(1, host.evenement()) : 1;
    const restant = evt > 1 && window.Evenement ? window.Evenement.restant() : 0;
    const boosts = [];
    if (evt > 1) boosts.push('Admin Abuse' + (restant > 0 ? ' (encore ' + duree(restant) + ')' : ''));
    if (potion) boosts.push('potion de chance');
    introEl.textContent = wheel.intro + (boosts.length
      ? ' Chances ×' + facteurChance() + ' sur ' + quoiEstBooste() + ' (' + boosts.join(' + ') + ').'
      : '');
  }

  // Les deux roues, en onglets
  function drawPick() {
    pickEl.innerHTML = '';
    for (const w of WHEELS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab' + (w.id === wheel.id ? ' on' : '');
      b.textContent = w.name + ' · ' + fmt(w.cost) + ' FM';
      b.addEventListener('click', () => setWheel(w.id));
      pickEl.appendChild(b);
    }
  }

  // Les parts de la roue : la part Admin Abuse n'existe que pendant l'événement
  function outcomesNow() {
    const evt = host && host.evenement ? host.evenement() > 1 : false;
    return wheel.outcomes.filter((o) => o.id !== 'admin' || evt);
  }

  function setWheel(id) {
    if (spinning) return;
    wheel = WHEELS.find((w) => w.id === id) || WHEELS[0];
    gagnant = -1;
    outs = outcomesNow();
    S = TAU / outs.length;
    buildBase();
    drawPick();
    refreshText();
    buildOdds();
    previewEl.replaceChildren();
    resultEl.textContent = '';
    resultEl.className = 'wheel-result';
    draw(0);
  }

  // Quelques cosmétiques de cette rareté, pour la légende (répartis entre oiseaux, accessoires, tuyaux, décors)
  function sampleOf(rid, n) {
    const all = [];
    for (const [kind, list] of [['bird', A.BIRDS], ['acc', A.ACCESSORIES], ['pipe', A.PIPES], ['bg', A.BACKGROUNDS]]) {
      for (const it of list) {
        if (it.r === rid && !isCode(it) && it.need !== 'event' && it.need !== 'trophee' && it.need !== 'admin') all.push({ kind: kind, item: it });
      }
    }
    const k = Math.min(n, all.length);
    const out = [];
    for (let i = 0; i < k; i++) out.push(all[Math.floor(i * all.length / k)]);
    return out;
  }

  // La légende : chaque ligne montre ce qu'on peut gagner, avec des images, et la chance (potion comprise)
  function buildOdds() {
    oddsEl.innerHTML = '';
    const ws = weightsNow();
    const total = ws.reduce((s, w) => s + w, 0);
    const cur = host.choice();
    outs.forEach((o, i) => {
      const li = document.createElement('li');
      const thumbs = document.createElement('div');
      thumbs.className = 'odds-thumbs';
      if (o.coins) {
        for (let k = 0; k < o.coins; k++) {
          const coin = U.coin(26);
          coin.classList.add('odds-coin');
          thumbs.appendChild(coin);
        }
      } else if (o.bolt) {
        thumbs.innerHTML = '<span class="odds-bolt">' + U.icon('bolt') + '</span>';
      } else if (o.minus) {
        thumbs.innerHTML = '<span class="odds-minus">' + U.icon('minus') + '</span>';
      } else {
        for (const s of sampleOf(o.id, 4)) thumbs.appendChild(window.Atelier.preview(s.kind, s.item, cur));
      }
      const text = document.createElement('div');
      text.className = 'odds-text';
      const t = document.createElement('b');
      t.textContent = o.title;
      const d = document.createElement('small');
      d.textContent = o.desc;
      text.append(t, d);
      const p = document.createElement('b');
      p.className = 'odds-pct';
      p.textContent = pct(ws[i], total);
      li.append(thumbs, text, p);
      oddsEl.appendChild(li);
    });
  }

  // Confettis qui partent du centre (raretés épique et plus)
  function burst(color, level) {
    const n = 26 + level * 14;
    const cols = [color, '#fff7c2', '#ffffff', '#ff8fd0', '#4cc9f0'];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const v = 260 + Math.random() * 460;
      parts.push({
        x: 300, y: 300,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 14,
        w: 9 + Math.random() * 8, h: 5 + Math.random() * 5,
        c: cols[i % cols.length],
        life: 1.6 + Math.random() * 0.9
      });
    }
    if (!fxRaf) {
      fxLast = performance.now();
      fxRaf = requestAnimationFrame(fxStep);
    }
  }

  function fxStep(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - fxLast) / 1000));
    fxLast = now;
    const g = fxCtx;
    g.clearRect(0, 0, fx.width, fx.height);
    eclair = Math.max(0, eclair - dt * 2.2);
    if (eclair > 0) {
      const halo = g.createRadialGradient(300, 300, 30, 300, 300, 300);
      halo.addColorStop(0, 'rgba(255, 255, 255, ' + eclair.toFixed(3) + ')');
      halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, fx.width, fx.height);
    }
    for (const q of parts) {
      q.vy += 900 * dt;
      q.vx *= 0.99;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.rot += q.vr * dt;
      q.life -= dt;
      if (q.life <= 0) continue;
      g.save();
      g.globalAlpha = Math.min(1, q.life);
      g.translate(q.x, q.y);
      g.rotate(q.rot);
      g.fillStyle = q.c;
      g.fillRect(-q.w / 2, -q.h / 2, q.w, q.h);
      g.restore();
    }
    parts = parts.filter((q) => q.life > 0);
    if (parts.length || eclair > 0) {
      fxRaf = requestAnimationFrame(fxStep);
    } else {
      fxRaf = 0;
      g.clearRect(0, 0, fx.width, fx.height);
    }
  }

  // Quelques étincelles sous le repère, quand une case passe au ralenti
  function etincelles(couleur) {
    for (let i = 0; i < 6; i++) {
      parts.push({ x: 300 + (Math.random() - 0.5) * 16, y: 46, vx: (Math.random() - 0.5) * 300, vy: -60 - Math.random() * 160,
        rot: Math.random() * TAU, vr: 8, w: 7, h: 7, c: i % 2 ? '#ffffff' : couleur, life: 0.5 });
    }
    lancerFx();
  }
  function lancerFx() {
    if (fxRaf) return;
    fxLast = performance.now();
    fxRaf = requestAnimationFrame(fxStep);
  }
  // La case gagnée continue de briller quelques secondes
  function celebrer(idx) {
    gagnant = idx;
    gagneA = performance.now();
    const boucle = (now) => {
      if (spinning || gagnant < 0 || !canvas.isConnected) return;
      draw(now);
      if (now - gagneA < 3600) requestAnimationFrame(boucle);
      else { gagnant = -1; draw(now); }
    };
    requestAnimationFrame(boucle);
  }

  // Le lot est tiré : la roue s'arrête sur sa part, puis on affiche le résultat
  function land(o, idx) {
    spinning = false;
    spinBtn.disabled = false;
    kick = 0;
    pointerEl.style.transform = 'translateX(-50%)';
    const res = host.award(o.id);
    resultEl.textContent = res.text;
    resultEl.style.background = o.color;
    resultEl.style.color = o.txt || '#ffffff';
    resultEl.classList.remove('win');
    void resultEl.offsetWidth;          // relance l'animation d'apparition
    resultEl.classList.add('win');
    showMoney();

    previewEl.replaceChildren();
    U.live.length = 0;                  // on oublie l'aperçu du tour précédent
    if (res.item) {
      const apercu = window.Atelier.preview(res.kind, res.item, host.choice());
      apercu.className = 'wheel-gagne';          // le lot arrive en tournoyant
      previewEl.appendChild(apercu);
    }

    if (res.kind === 'malus') Sound.tick(0.2);
    else if (res.kind === 'cash' || res.kind === 'dup') Sound.coin(o.level);
    else Sound.fanfare(o.level);
    if (!host.lowPower()) {
      if (res.kind !== 'malus') {
        celebrer(idx);
        burst(o.color, Math.max(0, o.level));
        if (o.level >= 3) { eclair = 0.9; setTimeout(() => burst(o.color, o.level), 350); setTimeout(() => burst('#ffd43b', o.level), 700); }
      }
    } else draw(0);
    buildOdds();                        // la potion peut s'être terminée pendant le tour
    refreshText();
  }

  function spin() {
    if (spinning || !host.pay(wheel.cost)) return;
    showMoney();                        // le solde de la fenêtre suit la mise tout de suite
    Sound.unlock();
    const idx = pickIndex();
    const o = outs[idx];
    // l'angle final met le milieu de la part tirée juste sous le repère, en haut
    const want = mod(-(idx + 0.5) * S, TAU);
    const start = angle;
    const turns = 5 + Math.floor(Math.random() * 2);
    const delta = mod(want - mod(start, TAU), TAU) + turns * TAU;
    const t0 = performance.now();
    let seg = Math.floor(start / S);

    spinning = true;
    gagnant = -1;
    spinBtn.disabled = true;
    resultEl.className = 'wheel-result';
    resultEl.style.background = '';
    resultEl.style.color = '';
    resultEl.textContent = 'La roue tourne…';
    previewEl.replaceChildren();
    Sound.whoosh();

    // trois temps : on recule pour prendre de l'élan, on tourne et on dépasse un peu, puis on revient se caler
    const vif = !host.lowPower();
    const ELAN = vif ? 320 : 0, RETOUR = vif ? 620 : 0;
    const recul = vif ? 0.34 : 0, depasse = vif ? S * 0.32 : 0;
    let lance = false;
    const step = (now) => {
      const t = now - t0;
      let p = 1;
      if (t < ELAN) {
        const q = Math.max(0, t / ELAN);
        angle = start - recul * Math.sin(q * Math.PI / 2);
        p = 0;
      } else if (t < ELAN + DURATION) {
        if (!lance) { lance = true; Sound.whoosh(); }
        p = (t - ELAN) / DURATION;
        const e = 1 - Math.pow(1 - p, 4);          // part vite, puis ralentit petit à petit
        angle = start - recul + (delta + recul + depasse) * e;
      } else {
        const q = RETOUR ? Math.min(1, (t - ELAN - DURATION) / RETOUR) : 1;
        angle = start + delta + depasse * (1 - q) * (1 - q) * Math.cos(q * Math.PI * 2);
        if (q >= 1) { angle = start + delta; }
      }
      // une part passe sous le repère : tic, le repère se courbe, et quelques étincelles au ralenti
      const s = Math.floor(angle / S);
      if (s !== seg) {
        seg = s;
        kick = 1;
        Sound.tick(Math.max(0.3, 1 - p * 0.7));
        if (vif && p > 0.55 && p < 1) etincelles(outs[idx].color);
      }
      kick *= 0.86;
      pointerEl.style.transform = 'translateX(-50%) rotate(' + (-kick * 22).toFixed(1) + 'deg)';
      draw(now);
      if (t < ELAN + DURATION + RETOUR) requestAnimationFrame(step);
      else land(o, idx);
    };
    requestAnimationFrame(step);
  }

  window.Roue = {
    init: function (opts) {
      host = opts;
      canvas = opts.canvas;
      fx = opts.fx;
      spinBtn = opts.spin;
      resultEl = opts.result;
      oddsEl = opts.odds;
      moneyEl = opts.moneyEl;
      pointerEl = opts.pointer;
      previewEl = opts.preview;
      introEl = opts.intro;
      pickEl = opts.pick;
      canvas.width = SIZE;
      canvas.height = SIZE;
      fx.width = 600;
      fx.height = 600;
      fxCtx = fx.getContext('2d');
      pointerEl.innerHTML = POINTER;
      spinBtn.addEventListener('click', spin);
      buildBase();
      drawPick();
      refreshText();
      draw(0);
    },
    // à l'ouverture de la fenêtre : solde, texte, légende et choix de roue à jour
    render: function () {
      showMoney();
      // la part Admin Abuse apparaît ou disparaît selon l'événement, au moment où la roue s'ouvre
      if (!spinning) { outs = outcomesNow(); S = TAU / outs.length; buildBase(); }
      refreshText();
      drawPick();
      buildOdds();
    }
  };
})();
