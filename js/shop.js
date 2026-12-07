/* Boutique : on achète les cosmétiques avec la Flappo Money, gagnée en jouant à Flappo (1 point = 1 Flappo Money).
 * Monnaie fictive. Les cosmétiques à code secret ne sont pas en vente.
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util;

  // Prix par cosmétique (kind:id). Absent = pas en vente. Le plus rare (Galaxie) vaut 5000.
  const PRICES = {
    bird: { bleu: 60, rouge: 150, vert: 300, rose: 600, violet: 1200, galaxie: 5000 },
    acc: { casquette: 50, lunettes: 200, couronne: 700, halo: 1500 },
    pipe: { glace: 150, lave: 400 },
    bg: { coucher: 120, nuit: 400 }
  };

  const TABS = [
    { id: 'bird', label: '🐦 Oiseaux', list: A.BIRDS },
    { id: 'acc', label: '🎩 Accessoires', list: A.ACCESSORIES },
    { id: 'pipe', label: '🟢 Tuyaux', list: A.PIPES },
    { id: 'bg', label: '🌅 Décor', list: A.BACKGROUNDS }
  ];

  let host = null;
  let tab = 'bird';

  function priceOf(kind, item) {
    return (PRICES[kind] && PRICES[kind][item.id]) || 0;
  }

  function render() {
    if (!host) return;
    const cur = host.get();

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

    host.grid.innerHTML = '';
    const spec = TABS.find((t) => t.id === tab);
    for (const item of spec.list) {
      const ok = host.unlocked(item, tab);
      const price = priceOf(tab, item);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'card' + (ok ? '' : ' locked');
      card.appendChild(window.Atelier.preview(tab, item, cur));

      const name = document.createElement('b');
      name.textContent = item.name;
      const state = document.createElement('small');
      if (ok) {
        state.textContent = host.owned(tab, item.id) ? '✓ Acheté' : 'Déjà débloqué';
      } else if (price) {
        state.append('Acheter · ', U.coin(14), ' ' + price);
      } else {
        state.textContent = '🔒 Code secret';
      }
      card.append(name, state);

      card.addEventListener('click', () => {
        if (ok) { host.toast('Déjà à toi !'); return; }
        if (!price) { host.toast('Ce cosmétique se débloque avec un code secret'); return; }
        if (host.buy(tab, item, price)) render();
      });
      host.grid.appendChild(card);
    }
  }

  window.Shop = {
    init: function (opts) { host = opts; },
    render: render,
    priceOf: priceOf
  };
})();
