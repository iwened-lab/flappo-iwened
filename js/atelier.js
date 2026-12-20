/* Casier : tout ce que tu as débloqué (oiseaux, accessoires, tuyaux, décors), à équiper.
 * La Boutique montre le reste, et contient la fusion de deux oiseaux (fusionView, exporté).
 * Chaque carte porte la couleur de sa rareté. Les oiseaux et accessoires épique et plus s'animent
 * dans la carte (sauf en mode léger).
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK;

  const TABS = [
    { id: 'bird', label: 'Oiseaux', icon: 'bird', list: A.BIRDS },
    { id: 'acc', label: 'Accessoires', icon: 'hat', list: A.ACCESSORIES },
    { id: 'pipe', label: 'Tuyaux', icon: 'pipe', list: A.PIPES },
    { id: 'bg', label: 'Décor', icon: 'sunset', list: A.BACKGROUNDS }
  ];

  // Raretés dont l'aperçu s'anime
  const LIVE = ['epique', 'atypique', 'superrare', 'ultra', 'intergalactique', 'impossible'];

  let host = null;
  let tab = 'bird';

  const fmt = (n) => n.toLocaleString('fr-FR');

  // Le fond derrière un oiseau, un accessoire ou un tuyau : la couleur de sa rareté (jaune pour l'ultra, etc.)
  const tint = (hex, t) => {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => Math.round(v + (255 - v) * t));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  };
  const rarityBg = (item) => {
    const col = U.rarityOf(item).color;
    return { top: col, bottom: tint(col, 0.4) };
  };

  // Petit aperçu dessiné pour chaque carte. t = temps en secondes (0 = image fixe).
  function preview(kind, item, cur) {
    const W = 160, H = 120;
    const c = U.canvasOf(W * 2, H * 2), g = c.getContext('2d');
    const bg = kind === 'bg' ? item : kind === 'bird' || kind === 'acc' || kind === 'pipe' ? rarityBg(item) : cur.bg;

    const paint = (t) => {
      g.setTransform(2, 0, 0, 2, 0, 0);
      g.clearRect(0, 0, W, H);

      const grd = g.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, bg.top);
      grd.addColorStop(1, bg.bottom);
      g.fillStyle = grd;
      g.fillRect(0, 0, W, H);

      if (kind === 'bg') {
        if (bg.theme) U.paintTheme(g, bg, W, H, 16);
        if (bg.sun) {
          g.beginPath();
          g.arc(122, 30, 16, 0, Math.PI * 2);
          g.fillStyle = bg.sun;
          g.fill();
          g.lineWidth = 3;
          g.strokeStyle = INK;
          g.stroke();
        }
        if (bg.moon) {
          g.beginPath();
          g.arc(122, 30, 14, 0, Math.PI * 2);
          g.fillStyle = '#fef9c3';
          g.fill();
          g.lineWidth = 3;
          g.strokeStyle = INK;
          g.stroke();
        }
        g.fillStyle = bg.hill;
        g.beginPath();
        g.moveTo(0, 80);
        g.quadraticCurveTo(40, 40, 80, 80);
        g.quadraticCurveTo(120, 56, 160, 82);
        g.lineTo(160, 120);
        g.lineTo(0, 120);
        g.closePath();
        g.fill();
        g.fillStyle = bg.ground;
        g.fillRect(0, 94, W, 12);
        g.fillStyle = bg.dirt;
        g.fillRect(0, 106, W, 14);
        g.strokeStyle = INK;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(0, 94);
        g.lineTo(W, 94);
        g.stroke();
      } else if (kind === 'bird') {
        U.drawBird(g, { x: 80, y: 66, r: 27, bird: item, acc: cur.acc.id, flap: 0.3, t: t });
      } else if (kind === 'acc') {
        U.drawBird(g, { x: 80, y: 70, r: 27, bird: cur.bird, acc: item.id, flap: 0.3, t: t });
      } else if (kind === 'pipe') {
        U.drawTube(g, 52, 0, 56, 120, item, false);
        U.drawCap(g, 44, 52, 72, 26, item, false);
      }
    };

    paint(0);
    const rare = kind === 'bird' ? LIVE.includes(item.r)
      : kind === 'acc' ? (LIVE.includes(item.r) || LIVE.includes(cur.bird.r))
      : false;
    if (rare && U.motion) U.live.push({ draw: paint });
    return c;
  }

  // Petite image d'oiseau seul, pour les listes et les emplacements de fusion
  function birdIcon(item) {
    const c = U.canvasOf(128, 128), g = c.getContext('2d');
    g.setTransform(2, 0, 0, 2, 0, 0);
    U.drawBird(g, { x: 32, y: 34, r: item.look === 'logo' ? 14 : 20, bird: item, acc: 'aucun', flap: 0.3, t: 0 });   // place pour les ailes
    return c;
  }

  // ---------- Casier ----------
  function render() {
    if (!host) return;
    U.live.length = 0;
    const cur = host.get();
    const spec = TABS.find((t) => t.id === tab);

    host.tabs.innerHTML = '';
    for (const t of TABS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab' + (t.id === tab ? ' on' : '');
      b.innerHTML = U.icon(t.icon) + ' ' + t.label;
      b.addEventListener('click', () => { tab = t.id; render(); });
      host.tabs.appendChild(b);
    }

    host.moneyEl.innerHTML = '';
    host.moneyEl.append(U.coin(26), ' ' + host.money());
    host.bestEl.textContent = 'Meilleur score : ' + host.best();

    host.grid.innerHTML = '';
    host.grid.classList.remove('fusion');
    const selected = { bird: cur.bird.id, acc: cur.acc.id, pipe: cur.pipe.id, bg: cur.bg.id }[tab];
    const list = tab === 'bird' ? host.birds() : spec.list;
    let shown = 0;
    for (const item of list) {
      if (!host.unlocked(item, tab)) continue;      // le casier ne montre que ce que tu as
      shown++;
      const isSel = item.id === selected;
      const rar = U.rarityOf(item);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'card ' + rar.id + (isSel ? ' sel' : '');
      card.style.borderColor = rar.color;
      card.appendChild(preview(tab, item, cur));

      const tag = document.createElement('i');
      tag.className = 'rar';
      tag.style.color = rar.color;
      tag.textContent = rar.name;
      const name = document.createElement('b');
      name.textContent = item.name;
      const state = document.createElement('small');
      state.innerHTML = isSel ? U.icon('check') + ' Équipé' : 'Toucher pour équiper';
      card.append(tag, name, state);

      card.addEventListener('click', () => {
        if (isSel) { host.toast('Déjà équipé'); return; }
        host.pick(tab, item.id);
        host.toast('Équipé : ' + item.name);
        render();
      });
      host.grid.appendChild(card);
    }
    if (!shown) {
      const p = document.createElement('p');
      p.className = 'muted casier-empty';
      p.textContent = 'Rien ici pour l’instant. Va voir la Boutique pour compléter ton casier.';
      host.grid.appendChild(p);
    }
  }

  // ---------- Fusion (affichée dans la Boutique) ----------
  // h : la Boutique (grid, birds, unlocked, fuse, cost, toast, get). redraw : redessine la Boutique.
  // Les deux oiseaux choisis : fusA et fusB. Toucher un oiseau : premier emplacement, puis second,
  // puis on le retire en le touchant à nouveau.
  let fusA = null, fusB = null, justMade = null;

  function slot(bird, label) {
    const s = document.createElement('div');
    s.className = 'fusion-slot';
    if (bird) {
      s.appendChild(birdIcon(bird));
    } else {
      const q = document.createElement('div');
      q.className = 'fusion-empty';
      q.textContent = '?';
      s.appendChild(q);
    }
    const b = document.createElement('b');
    b.textContent = bird ? bird.name : label;
    s.appendChild(b);
    return s;
  }

  function fusionView(h, cur, redraw) {
    h.grid.innerHTML = '';
    h.grid.classList.add('fusion');
    const birds = h.birds().filter((b) => h.unlocked(b, 'bird'));
    const a = birds.find((b) => b.id === fusA) || null;
    const b = birds.find((x) => x.id === fusB) || null;
    const result = a && b ? A.fuse(a, b) : null;
    const deja = result ? h.birds().find((x) => x.id === result.id) : null;
    const ia = !!(a && b && window.FusionIA && window.FusionIA.possible(a, b));
    const enCours = !!(h.fusionEnCours && h.fusionEnCours());
    const redessin = !!(deja && !deja.ia && ia);       // fusion d'avant l'IA : redessin gratuit

    const box = document.createElement('div');
    box.className = 'fusion-box';

    // les deux parents, le résultat
    const row = document.createElement('div');
    row.className = 'fusion-row';
    const plus = (s) => {
      const p = document.createElement('span');
      p.className = 'fusion-sign';
      p.textContent = s;
      return p;
    };
    row.append(slot(a, 'Oiseau 1'), plus('+'), slot(b, 'Oiseau 2'), plus('='));

    const rs = document.createElement('div');
    rs.className = 'fusion-slot result' + (result && result.id === justMade ? ' win-pop' : '');
    if (result) {
      if (deja) rs.appendChild(preview('bird', deja, cur));
      else if (ia || enCours) {                       // surprise : c'est l'IA qui le dessinera
        const q = document.createElement('div');
        q.className = 'fusion-empty' + (enCours ? ' travail' : '');
        q.textContent = enCours ? '🎨' : '✨';
        rs.appendChild(q);
      } else rs.appendChild(preview('bird', result, cur));
      const rar = U.rarityOf(deja || result);
      const tag = document.createElement('i');
      tag.className = 'rar';
      tag.style.color = rar.color;
      tag.textContent = rar.name;
      const nm = document.createElement('b');
      nm.textContent = result.name;
      rs.append(tag, nm);
    } else {
      const q = document.createElement('div');
      q.className = 'fusion-empty';
      q.textContent = '?';
      rs.append(q);
      const nm = document.createElement('b');
      nm.textContent = 'Nouvel oiseau';
      rs.appendChild(nm);
    }
    row.appendChild(rs);
    box.appendChild(row);

    const note = document.createElement('p');
    note.className = 'fusion-note';
    if (enCours) note.textContent = 'L’IA dessine ton nouvel oiseau… quelques secondes.';
    else if (!a || !b) note.textContent = 'Touche deux oiseaux de ton casier ci-dessous : une IA les dessine en un seul oiseau.';
    else if (redessin) note.textContent = 'Tu as déjà cette fusion en version simple : l’IA peut la redessiner, gratuitement.';
    else if (deja) note.textContent = 'Cette fusion est dans ton casier.';
    else {
      note.textContent = (ia ? 'Une IA va dessiner le mélange des deux. ' : 'Mélange simple (pas d’IA pour les skins spéciaux ni les anciennes fusions). ') +
        'Fusionner coûte ' + fmt(h.cost) + ' Flappo Money. Les deux oiseaux restent dans ton casier.';
    }
    const gemmes = a && b && !deja && !enCours && window.Tresor ? window.Tresor.manque(h.cost) : 0;
    if (gemmes) note.textContent += ' Il te manque de l’argent : tu peux compléter avec ' + gemmes + ' gemme' + (gemmes > 1 ? 's' : '') + '.';
    box.appendChild(note);

    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'play fusion-go';
    go.textContent = enCours ? '🎨 L’IA TRAVAILLE…' : redessin ? '✨ REDESSINER AVEC L’IA · GRATUIT' : 'FUSIONNER · ' + fmt(h.cost) + ' FM';
    go.disabled = !result || enCours || !!(deja && !redessin);
    go.addEventListener('click', () => {
      const fini = (r) => {
        h.toast(r.text, 3800);
        if (r.ok) justMade = r.bird.id;          // les deux parents restent : le nouvel oiseau s'affiche à droite
        redraw();
      };
      // null : il manque de l'argent, la fenêtre « compléter avec des gemmes » répondra plus tard
      const r = h.fuse(a, b, fini);
      if (r) fini(r);
      else redraw();                             // « l'IA travaille… »
    });
    box.appendChild(go);

    const title = document.createElement('h3');
    title.className = 'fusion-title';
    title.textContent = 'Tes oiseaux';
    box.appendChild(title);

    const picks = document.createElement('div');
    picks.className = 'fusion-picks';
    for (const bird of birds) {
      const bt = document.createElement('button');
      bt.type = 'button';
      bt.className = 'pick-bird' + (bird.id === fusA || bird.id === fusB ? ' sel' : '');
      const rar = U.rarityOf(bird);
      bt.style.borderColor = rar.color;
      const nm = document.createElement('small');
      nm.textContent = bird.name;
      bt.append(birdIcon(bird), nm);
      bt.addEventListener('click', () => {
        justMade = null;
        if (bird.id === fusA) fusA = null;
        else if (bird.id === fusB) fusB = null;
        else if (!fusA) fusA = bird.id;
        else fusB = bird.id;
        redraw();
      });
      picks.appendChild(bt);
    }
    box.appendChild(picks);
    h.grid.appendChild(box);
  }

  window.Atelier = {
    init: function (opts) { host = opts; },
    render: render,
    preview: preview,          // aussi utilisé par la Boutique et la Roue
    fusionView: fusionView     // la fusion, dans la Boutique
  };
})();
