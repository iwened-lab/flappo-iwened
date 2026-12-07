/* Boutique : on achète les cosmétiques avec la Flappo Money, gagnée en jouant à Flappo et aux autres jeux.
 * Le prix vient de chaque cosmétique (champ price). Les cosmétiques à code secret ne sont pas en vente.
 * Toucher un cosmétique déjà débloqué l'équipe (comme dans l'Atelier).
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util;

  const TABS = [
    { id: 'bird', label: '🐦 Oiseaux', list: A.BIRDS },
    { id: 'acc', label: '🎩 Accessoires', list: A.ACCESSORIES },
    { id: 'pipe', label: '🟢 Tuyaux', list: A.PIPES },
    { id: 'bg', label: '🌅 Décor', list: A.BACKGROUNDS }
  ];

  let host = null;
  let tab = 'bird';

  const isCode = (item) => item.need === 'secret' || item.need === 'secret2';

  function priceOf(kind, item) {
    return item.price || 0;
  }

  function render() {
    if (!host) return;
    U.live.length = 0;
    const cur = host.get();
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

    host.moneyEl.innerHTML = '';
    host.moneyEl.append(U.coin(26), ' ' + host.money());

    host.grid.innerHTML = '';
    const spec = TABS.find((t) => t.id === tab);
    for (const item of spec.list) {
      const ok = host.unlocked(item, tab);
      const price = priceOf(tab, item);
      const isSel = item.id === selected;
      const rar = U.rarityOf(item);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'card ' + rar.id + (isSel ? ' sel' : '') + (ok ? '' : ' locked');
      card.style.borderColor = rar.color;
      card.appendChild(window.Atelier.preview(tab, item, cur));

      const tag = document.createElement('i');
      tag.className = 'rar';
      tag.style.color = rar.color;
      tag.textContent = rar.name;
      const name = document.createElement('b');
      name.textContent = item.name;
      const state = document.createElement('small');
      if (ok) {
        state.textContent = isSel ? '✓ Équipé' : 'Toucher pour équiper';
      } else if (price) {
        state.append('Acheter · ', U.coin(14), ' ' + price);
      } else if (isCode(item)) {
        state.textContent = '🔒 Code secret';
      } else if (item.need === 'none') {
        state.textContent = '🎰 Roue uniquement';
      } else {
        state.textContent = '🔒 Score ' + item.need;
      }
      card.append(tag, name, state);

      card.addEventListener('click', () => {
        if (ok) {
          if (isSel) { host.toast('Déjà équipé'); return; }
          host.pick(tab, item.id);
          host.toast('✅ Équipé : ' + item.name);
          render();
          return;
        }
        if (!price) {
          host.toast(isCode(item)
            ? 'Ce cosmétique se débloque avec un code secret'
            : item.need === 'none'
              ? 'Ce cosmétique sort à la Roue'
              : 'Atteins ' + item.need + ' au meilleur score de Flappo');
          return;
        }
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
