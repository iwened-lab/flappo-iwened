/* Atelier : personnalise l'oiseau, son accessoire, les tuyaux et le décor.
 * Ouvert par le code secret de la calculatrice. Les skins se débloquent avec le meilleur score.
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;

  const TABS = [
    { id: 'bird', label: '🐦 Oiseaux', list: A.BIRDS },
    { id: 'acc', label: '🎩 Accessoires', list: A.ACCESSORIES },
    { id: 'pipe', label: '🟢 Tuyaux', list: A.PIPES },
    { id: 'bg', label: '🌅 Décor', list: A.BACKGROUNDS }
  ];

  let host = null;
  let tab = 'bird';

  // Débloqué par l'un des deux codes de la calculatrice (et non par un score)
  const isCode = (item) => item.need === 'secret' || item.need === 'secret2';

  // Petit aperçu dessiné pour chaque carte
  function preview(kind, item, cur) {
    const W = 160, H = 120;
    const c = U.canvasOf(W * 2, H * 2), g = c.getContext('2d');
    g.scale(2, 2);
    const bg = kind === 'bg' ? item : cur.bg;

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
      U.drawBird(g, { x: 80, y: 66, r: 27, bird: item, acc: cur.acc.id, flap: 0.3 });
    } else if (kind === 'acc') {
      U.drawBird(g, { x: 80, y: 70, r: 27, bird: cur.bird, acc: item.id, flap: 0.3 });
    } else if (kind === 'pipe') {
      U.drawTube(g, 52, 0, 56, 120, item, false);
      U.drawCap(g, 44, 52, 72, 26, item, false);
    }
    return c;
  }

  function render() {
    if (!host) return;
    const cur = host.get();
    const spec = TABS.find((t) => t.id === tab);
    const selected = { bird: cur.bird.id, acc: cur.acc.id, pipe: cur.pipe.id, bg: cur.bg.id }[tab];

    host.tabs.innerHTML = '';
    for (const t of TABS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab' + (t.id === tab ? ' on' : '');
      b.textContent = t.label;
      b.addEventListener('click', () => { tab = t.id; render(); });
      host.tabs.appendChild(b);
    }

    host.grid.innerHTML = '';
    for (const item of spec.list) {
      const ok = host.unlocked(item, tab);
      const price = host.price(tab, item);
      const isSel = item.id === selected;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'card' + (isSel ? ' sel' : '') + (ok ? '' : ' locked');
      card.appendChild(preview(tab, item, cur));

      const name = document.createElement('b');
      name.textContent = item.name;
      const state = document.createElement('small');
      if (ok) state.textContent = isSel ? '✓ Équipé' : 'Disponible';
      else state.textContent = isCode(item) ? '🔒 Code secret' : '🔒 Score ' + item.need + (price ? ' ou Boutique' : '');
      card.append(name, state);

      card.addEventListener('click', () => {
        if (!ok) {
          host.toast(isCode(item)
            ? 'Trouve le code secret dans la calculatrice'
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
    host.bestEl.textContent = 'Meilleur score : ' + host.best();
  }

  window.Atelier = {
    init: function (opts) { host = opts; },
    render: render,
    preview: preview          // aussi utilisé par la Boutique
  };
})();
