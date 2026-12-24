/* Boutique : tous les cosmétiques ; ceux de ton casier restent affichés avec « Possédé ». On y achète avec la Flappo Money gagnée en jouant,
 * on y achète des potions (chance à la roue), et on y fusionne deux oiseaux du casier (onglet Fusion).
 * Elle s'ouvre avec le premier code de la calculatrice. Le prix vient de chaque cosmétique (champ price).
 * Les cosmétiques à code secret ne sont pas en vente.
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util;

  const TABS = [
    { id: 'bird', label: 'Oiseaux', icon: 'bird', list: A.BIRDS },
    { id: 'acc', label: 'Accessoires', icon: 'hat', list: A.ACCESSORIES },
    { id: 'pipe', label: 'Tuyaux', icon: 'pipe', list: A.PIPES },
    { id: 'bg', label: 'Décor', icon: 'sunset', list: A.BACKGROUNDS },
    { id: 'pot', label: 'Potions', icon: 'potion', list: null },
    { id: 'fus', label: 'Fusion', icon: 'dna', list: null }
  ];

  let host = null;
  let tab = 'bird';

  const isCode = (item) => item.need === 'secret' || item.need === 'secret2';

  function priceOf(kind, item) {
    return item.price || 0;
  }

  const clock = (ms) => {
    const sec = Math.ceil(ms / 1000);
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  };

  // Pas assez d'argent mais assez de gemmes : on le dit sur la carte (« + 3 gemmes »)
  function avecGemmes(ou, prix) {
    const n = window.Tresor ? window.Tresor.manque(prix) : 0;
    if (!n) return;
    const s = document.createElement('span');
    s.className = 'prix-gemmes en-plus';
    s.textContent = ' (+ ' + n + ' gemme' + (n > 1 ? 's' : '') + ')';
    ou.appendChild(s);
  }

  // Les potions : une seule pour l'instant (chance à la roue, 10 minutes)
  function renderPotions() {
    const left = host.luckLeft();
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card commun';
    card.style.borderColor = '#67e8f9';

    const ico = document.createElement('div');
    ico.className = 'potion-ico';
    ico.innerHTML = U.icon('potion');

    const name = document.createElement('b');
    name.textContent = 'Potion de chance';
    const desc = document.createElement('small');
    desc.textContent = '10 minutes : chances × 2 sur les cosmétiques de la roue';
    const state = document.createElement('small');
    state.append('Acheter · ', U.coin(14), ' ' + host.potionPrice);
    avecGemmes(state, host.potionPrice);
    card.append(ico, name, desc, state);

    card.addEventListener('click', () => { if (host.buyPotion(render)) render(); });
    host.grid.appendChild(card);

    const info = document.createElement('p');
    info.className = 'muted casier-empty';
    info.textContent = left > 0
      ? 'Chance active encore ' + clock(left) + '. Elle se cumule si tu rachètes une potion.'
      : 'Aucune potion active. Une potion dure 10 minutes et se voit en haut de l’écran.';
    host.grid.appendChild(info);
  }

  function render() {
    if (!host) return;
    U.live.length = 0;
    const cur = host.get();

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

    host.grid.innerHTML = '';
    if (tab === 'fus') {
      window.Atelier.fusionView(host, cur, render);
      return;
    }
    host.grid.classList.remove('fusion');
    if (tab === 'pot') {
      renderPotions();
      return;
    }

    const spec = TABS.find((t) => t.id === tab);
    for (const item of spec.list) {
      const possede = host.unlocked(item, tab);
      const price = priceOf(tab, item);
      const rar = U.rarityOf(item);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'card ' + rar.id + (possede ? ' possede' : ' locked');
      card.style.borderColor = rar.color;
      card.appendChild(window.Atelier.preview(tab, item, cur));

      const tag = document.createElement('i');
      tag.className = 'rar';
      tag.style.color = rar.color;
      tag.textContent = rar.name;
      const name = document.createElement('b');
      name.textContent = item.name;
      const state = document.createElement('small');
      if (possede) {
        state.className = 'possede-txt';
        state.textContent = '✓ Possédé';
      } else if (price) {
        state.append('Acheter · ', U.coin(14), ' ' + price);
        avecGemmes(state, price);
      } else if (isCode(item)) {
        state.innerHTML = U.icon('lock') + ' Code secret';
      } else if (item.need === 'event') {
        state.innerHTML = U.icon('lock') + (item.exclu ? ' ' + item.exclu : item.concours ? ' Concours de l’Admin Abuse' : ' Admin Abuse seulement');
      } else if (item.need === 'trophee') {
        state.textContent = '🏆 Chemin des trophées';
      } else if (item.need === 'admin') {
        state.textContent = '👑 Donné par les créateurs';
      } else if (item.need === 'none') {
        state.innerHTML = U.icon('wheel') + ' Roue uniquement';
      } else {
        state.innerHTML = U.icon('lock') + ' Score ' + item.need;
      }
      card.append(tag, name, state);

      card.addEventListener('click', () => {
        if (possede) { host.toast('Déjà à toi : équipe-le dans le Casier'); return; }
        if (!price) {
          host.toast(isCode(item)
            ? 'Ce cosmétique se débloque avec un code secret'
            : item.need === 'event'
              ? (item.exclu ? 'Skin exclusif : il se gagne en étant présent à minuit pour le Nouvel An' : item.concours ? 'Ce skin se gagne au score à Flappo pendant l’Admin Abuse : tirage à la fin' : 'Ce cosmétique sort pendant l’événement Admin Abuse')
              : item.need === 'trophee'
              ? 'Ce cosmétique se gagne avec les trophées (quêtes)'
              : item.need === 'admin'
              ? 'Skin d’un créateur : impossible à gagner, seuls les créateurs peuvent le donner'
              : item.need === 'none'
              ? 'Ce cosmétique sort à la Roue'
              : 'Atteins ' + item.need + ' au meilleur score de Flappo');
          return;
        }
        if (host.buy(tab, item, price, render)) render();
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
