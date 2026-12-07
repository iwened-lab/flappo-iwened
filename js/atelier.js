/* Atelier : personnalise l'oiseau, son accessoire, les tuyaux et le décor.
 * Ouvert par le code secret de la calculatrice. Les cosmétiques se débloquent avec le meilleur score,
 * la Boutique ou la Roue. Chaque carte porte la couleur de sa rareté.
 * Onglet Fusion : deux oiseaux se mélangent en un nouvel oiseau (payé en Flappo Money).
 * Les oiseaux et accessoires épique et plus s'animent dans la carte (sauf en mode léger).
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK;

  const TABS = [
    { id: 'bird', label: '🐦 Oiseaux', list: A.BIRDS },
    { id: 'acc', label: '🎩 Accessoires', list: A.ACCESSORIES },
    { id: 'pipe', label: '🟢 Tuyaux', list: A.PIPES },
    { id: 'bg', label: '🌅 Décor', list: A.BACKGROUNDS },
    { id: 'fus', label: '🧬 Fusion', list: null }
  ];

  // Raretés dont l'aperçu s'anime
  const LIVE = ['epique', 'atypique', 'superrare', 'ultra'];

  let host = null;
  let tab = 'bird';
  // Les deux oiseaux choisis pour la fusion, et le dernier oiseau créé (pour l'animer)
  let fusA = null, fusB = null, justMade = null;

  // Débloqué par l'un des deux codes de la calculatrice (et non par un score)
  const isCode = (item) => item.need === 'secret' || item.need === 'secret2';
  const fmt = (n) => n.toLocaleString('fr-FR');

  // Petit aperçu dessiné pour chaque carte. t = temps en secondes (0 = image fixe).
  function preview(kind, item, cur) {
    const W = 160, H = 120;
    const c = U.canvasOf(W * 2, H * 2), g = c.getContext('2d');
    const bg = kind === 'bg' ? item : cur.bg;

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
    U.drawBird(g, { x: 32, y: 34, r: 20, bird: item, acc: 'aucun', flap: 0.3, t: 0 });
    return c;
  }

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
      b.textContent = t.label;
      b.addEventListener('click', () => { tab = t.id; render(); });
      host.tabs.appendChild(b);
    }

    host.moneyEl.innerHTML = '';
    host.moneyEl.append(U.coin(26), ' ' + host.money());
    host.bestEl.textContent = 'Meilleur score : ' + host.best();

    host.grid.innerHTML = '';
    host.grid.classList.toggle('fusion', tab === 'fus');
    if (tab === 'fus') {
      renderFusion(cur);
      return;
    }
    const selected = { bird: cur.bird.id, acc: cur.acc.id, pipe: cur.pipe.id, bg: cur.bg.id }[tab];
    const list = tab === 'bird' ? host.birds() : spec.list;
    for (const item of list) {
      const ok = host.unlocked(item, tab);
      const price = host.price(tab, item);
      const isSel = item.id === selected;
      const rar = U.rarityOf(item);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'card ' + rar.id + (isSel ? ' sel' : '') + (ok ? '' : ' locked');
      card.style.borderColor = rar.color;
      card.appendChild(preview(tab, item, cur));

      const tag = document.createElement('i');
      tag.className = 'rar';
      tag.style.color = rar.color;
      tag.textContent = rar.name;
      const name = document.createElement('b');
      name.textContent = item.name;
      const state = document.createElement('small');
      if (ok) state.textContent = isSel ? '✓ Équipé' : 'Disponible';
      else if (isCode(item)) state.textContent = '🔒 Code secret';
      else if (item.need === 'none') state.textContent = '🔒 Boutique ou Roue';
      else state.textContent = '🔒 Score ' + item.need + (price ? ' ou Boutique' : '');
      card.append(tag, name, state);

      card.addEventListener('click', () => {
        if (!ok) {
          host.toast(isCode(item)
            ? 'Trouve le code secret dans la calculatrice'
            : item.need === 'none'
              ? 'Achète-le à la Boutique (' + price + ' Flappo Money) ou tente ta chance à la Roue'
              : price
                ? 'Achète-le à la Boutique (' + price + ' Flappo Money) ou atteins ' + item.need + ' au record'
                : 'Atteins ' + item.need + ' au meilleur score de Flappo');
          return;
        }
        host.pick(tab, item.id);
        render();
      });
      host.grid.appendChild(card);
    }
  }

  // ---------- Fusion ----------
  // Toucher un oiseau : premier emplacement, puis second, puis on le retire en le touchant à nouveau
  function choose(id) {
    justMade = null;
    if (id === fusA) fusA = null;
    else if (id === fusB) fusB = null;
    else if (!fusA) fusA = id;
    else fusB = id;
    render();
  }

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

  function renderFusion(cur) {
    const birds = host.birds().filter((b) => host.unlocked(b, 'bird'));
    const a = birds.find((b) => b.id === fusA) || null;
    const b = birds.find((x) => x.id === fusB) || null;
    const result = a && b ? A.fuse(a, b) : null;
    const exists = !!result && host.birds().some((x) => x.id === result.id);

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
      rs.appendChild(preview('bird', result, cur));
      const rar = U.rarityOf(result);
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
    if (!a || !b) note.textContent = 'Touche deux oiseaux ci-dessous : le nouvel oiseau sera leur mélange.';
    else if (exists) note.textContent = 'Cette fusion existe déjà : tu la trouves dans l’onglet Oiseaux.';
    else note.textContent = 'Fusionner coûte ' + fmt(host.cost) + ' Flappo Money. Les deux oiseaux restent dans ta collection.';
    box.appendChild(note);

    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'play fusion-go';
    go.textContent = 'FUSIONNER · ' + fmt(host.cost) + ' FM';
    go.disabled = !result || exists;
    go.addEventListener('click', () => {
      const r = host.fuse(a, b);
      host.toast(r.text, 3800);
      if (r.ok) {
        justMade = r.bird.id;
        fusA = null;
        fusB = null;
      }
      render();
    });
    box.appendChild(go);

    const h = document.createElement('h3');
    h.className = 'fusion-title';
    h.textContent = 'Tes oiseaux';
    box.appendChild(h);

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
      bt.addEventListener('click', () => choose(bird.id));
      picks.appendChild(bt);
    }
    box.appendChild(picks);
    host.grid.appendChild(box);
  }

  window.Atelier = {
    init: function (opts) { host = opts; },
    render: render,
    preview: preview          // aussi utilisé par la Boutique et la Roue
  };
})();
