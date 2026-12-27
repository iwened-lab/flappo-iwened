/* Collection : un seul écran pour tout ce qui change ton oiseau (avant : le Casier et la Boutique).
 * Tout y est : ce que tu as (on le touche pour l'équiper), ce que tu peux acheter (avec la Flappo Money gagnée en jouant)
 * et ce qui se gagne autrement (score, roue, codes, événements). Un filtre montre seulement ce qu'on veut,
 * un bandeau dit quoi acheter ensuite, et on y trouve aussi les potions et la fusion de deux oiseaux.
 * Le prix vient de chaque cosmétique (champ price). Les cosmétiques à code secret ne sont pas en vente.
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util;

  const TABS = [
    { id: 'bird', label: 'Oiseaux', icon: 'bird', list: A.BIRDS },
    { id: 'acc', label: 'Accessoires', icon: 'hat', list: A.ACCESSORIES },
    { id: 'pipe', label: 'Tuyaux', icon: 'pipe', list: A.PIPES },
    { id: 'bg', label: 'Décor', icon: 'sunset', list: A.BACKGROUNDS },
    { id: 'bad', label: 'Badges', icon: 'medal', list: null },
    { id: 'pot', label: 'Potions', icon: 'potion', list: null },
    { id: 'fus', label: 'Fusion', icon: 'dna', list: null }
  ];
  const FILTRES = [
    { id: 'tout', label: 'Tout' },
    { id: 'poss', label: 'À moi' },
    { id: 'achat', label: 'À acheter' },
    { id: 'gagner', label: 'À gagner' }
  ];

  let host = null;
  let tab = 'bird';
  let filtre = 'tout';

  const fmt = (n) => Math.floor(n).toLocaleString('fr-FR');
  const isCode = (item) => item.need === 'secret' || item.need === 'secret2';

  function priceOf(kind, item) {
    return item.price || 0;
  }

  const clock = (ms) => {
    const sec = Math.ceil(ms / 1000);
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  };

  // La liste d'un onglet (les oiseaux comptent aussi ceux créés par fusion)
  function listeDe(id) {
    if (id === 'bird') return host.birds();
    const t = TABS.find((x) => x.id === id);
    return t && t.list ? t.list : [];
  }
  // Où en est un objet : à moi, à acheter (il a un prix), ou à gagner autrement
  function classe(id, item) {
    if (host.unlocked(item, id)) return 'poss';
    return priceOf(id, item) > 0 ? 'achat' : 'gagner';
  }
  // Les skins des créateurs ne se gagnent pas : ils ne comptent pas dans « X sur Y »
  const compte = {};
  function compter() {
    let poss = 0, total = 0;
    for (const t of TABS) {
      if (!t.list) continue;
      let p = 0, n = 0;
      for (const item of listeDe(t.id)) {
        const c = classe(t.id, item);
        if (c === 'poss') { p++; n++; } else if (item.need !== 'admin') n++;
      }
      compte[t.id] = { poss: p, total: n };
      poss += p; total += n;
    }
    compte.tout = { poss: poss, total: total };
    return compte;
  }

  // Pas assez d'argent mais assez de gemmes : on le dit sur la carte (« + 3 gemmes »)
  function avecGemmes(ou, prix) {
    const n = window.Tresor ? window.Tresor.manque(prix) : 0;
    if (!n) return;
    const s = document.createElement('span');
    s.className = 'prix-gemmes en-plus';
    s.textContent = ' (+ ' + n + ' gemme' + (n > 1 ? 's' : '') + ')';
    ou.appendChild(s);
  }

  // Comment obtenir un objet qu'on ne peut pas acheter : le petit texte de la carte, et l'explication complète
  function commentGagner(item) {
    if (isCode(item)) return { court: U.icon('lock') + ' Code secret', long: 'Ce cosmétique se débloque avec un code secret' };
    if (item.need === 'event') {
      return {
        court: U.icon('lock') + (item.exclu ? ' ' + item.exclu : item.concours ? ' Concours de l’Admin Abuse' : ' Admin Abuse seulement'),
        long: item.exclu ? 'Skin exclusif : il se gagne en étant présent à minuit pour le Nouvel An'
          : item.concours ? 'Ce skin se gagne au score à Flappo pendant l’Admin Abuse : tirage à la fin'
          : 'Ce cosmétique sort pendant l’événement Admin Abuse'
      };
    }
    if (item.need === 'trophee') return { court: '🏆 Chemin des trophées', long: 'Ce cosmétique se gagne avec les trophées (quêtes)' };
    if (item.need === 'admin') return { court: '👑 Donné par les créateurs', long: 'Skin d’un créateur : impossible à gagner, seuls les créateurs peuvent le donner' };
    if (item.need === 'none') return { court: U.icon('wheel') + ' Roue uniquement', long: 'Ce cosmétique sort à la Roue' };
    return { court: U.icon('lock') + ' Score ' + item.need, long: 'Atteins ' + item.need + ' au meilleur score de Flappo' };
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

  // L'objet à viser : celui qu'on peut acheter tout de suite (le plus cher que le solde permet),
  // sinon le moins cher qu'il reste à acheter
  function objectif() {
    const sous = host.moneyValue();
    let abordable = null, proche = null;
    for (const t of TABS) {
      if (!t.list) continue;
      for (const item of listeDe(t.id)) {
        if (classe(t.id, item) !== 'achat') continue;
        const p = priceOf(t.id, item);
        const x = { tab: t.id, item: item, prix: p };
        if (p <= sous && (!abordable || p > abordable.prix)) abordable = x;
        if (p > sous && (!proche || p < proche.prix)) proche = x;
      }
    }
    return abordable ? Object.assign(abordable, { pret: true }) : proche ? Object.assign(proche, { pret: false }) : null;
  }

  // En haut : ton oiseau tel qu'il est équipé, combien d'objets tu as, et le prochain achat
  function renderTete(cur) {
    const z = host.tete;
    z.textContent = '';
    const c = compter().tout;

    const moi = document.createElement('div');
    moi.className = 'coll-moi';
    const img = window.Atelier.preview('bird', cur.bird, cur);
    img.className = 'coll-img';
    const txt = document.createElement('div');
    txt.className = 'coll-txt';
    const t1 = document.createElement('small');
    t1.textContent = 'Ton oiseau';
    const t2 = document.createElement('b');
    t2.textContent = cur.bird.name + (cur.acc && cur.acc.id !== 'aucun' ? ' + ' + cur.acc.name : '');
    const t3 = document.createElement('span');
    t3.className = 'coll-compte';
    t3.textContent = c.poss + ' objets sur ' + c.total;
    const barre = document.createElement('div');
    barre.className = 'coll-barre';
    const plein = document.createElement('i');
    plein.style.width = Math.max(2, Math.round((100 * c.poss) / Math.max(1, c.total))) + '%';
    barre.appendChild(plein);
    txt.append(t1, t2, t3, barre);
    moi.append(img, txt);
    z.appendChild(moi);

    const o = objectif();
    if (o) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'coll-but' + (o.pret ? ' pret' : '');
      const nom = document.createElement('b');
      nom.textContent = o.item.name;
      if (o.pret) b.append('Tu peux acheter ', nom, ' · ', U.coin(14), ' ' + fmt(o.prix));
      else b.append('Plus que ', U.coin(14), ' ' + fmt(o.prix - host.moneyValue()) + ' pour ', nom);
      b.addEventListener('click', () => { tab = o.tab; filtre = 'achat'; render(); });
      z.appendChild(b);
    }
  }

  function renderFiltres() {
    const z = host.filtres;
    z.textContent = '';
    if (tab === 'pot' || tab === 'fus' || tab === 'bad') { z.classList.add('hidden'); return; }
    z.classList.remove('hidden');
    for (const f of FILTRES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (f.id === filtre ? ' on' : '');
      let n = 0;
      for (const item of listeDe(tab)) if (f.id === 'tout' || classe(tab, item) === f.id) n++;
      b.textContent = f.label + ' · ' + n;
      b.addEventListener('click', () => { filtre = f.id; render(); });
      z.appendChild(b);
    }
  }

  function carte(item, cur) {
    const c = classe(tab, item);
    const price = priceOf(tab, item);
    const rar = U.rarityOf(item);
    const selected = { bird: cur.bird.id, acc: cur.acc.id, pipe: cur.pipe.id, bg: cur.bg.id }[tab];
    const isSel = c === 'poss' && item.id === selected;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card ' + rar.id + (c === 'poss' ? ' possede' : c === 'gagner' ? ' locked' : '') + (isSel ? ' sel' : '');
    card.style.borderColor = rar.color;
    card.appendChild(window.Atelier.preview(tab, item, cur));

    const tag = document.createElement('i');
    tag.className = 'rar';
    tag.style.color = rar.color;
    tag.textContent = rar.name;
    const name = document.createElement('b');
    name.textContent = item.name;
    const state = document.createElement('small');
    const gagner = c === 'gagner' ? commentGagner(item) : null;
    if (c === 'poss') {
      if (isSel) { state.className = 'possede-txt'; state.innerHTML = U.icon('check') + ' Équipé'; }
      else state.textContent = 'Toucher pour équiper';
    } else if (c === 'achat') {
      state.append('Acheter · ', U.coin(14), ' ' + fmt(price));
      avecGemmes(state, price);
    } else {
      state.innerHTML = gagner.court;
    }
    card.append(tag, name, state);

    card.addEventListener('click', () => {
      if (c === 'poss') {
        if (isSel) { host.toast('Déjà équipé'); return; }
        host.pick(tab, item.id);
        host.toast('Équipé : ' + item.name);
        render();
        return;
      }
      if (c === 'gagner') { host.toast(gagner.long, 3600); return; }
      // l'achat est équipé tout de suite : on voit le résultat sans chercher
      if (host.buy(tab, item, price, render)) {
        host.pick(tab, item.id);
        host.toast(item.name + ' acheté et équipé !', 2800);
        render();
      }
    });
    return card;
  }

  function render() {
    if (!host) return;
    U.live.length = 0;
    const cur = host.get();

    host.tabs.innerHTML = '';
    compter();
    compte.bad = window.Succes ? { poss: window.Succes.nombre(), total: window.Succes.total } : null;
    for (const t of TABS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab' + (t.id === tab ? ' on' : '');
      b.innerHTML = U.icon(t.icon) + ' ' + t.label;
      if (compte[t.id]) {
        const n = document.createElement('small');
        n.className = 'tab-n';
        n.textContent = compte[t.id].poss + '/' + compte[t.id].total;
        b.appendChild(n);
      }
      b.addEventListener('click', () => { tab = t.id; render(); });
      host.tabs.appendChild(b);
    }

    host.moneyEl.innerHTML = '';
    host.moneyEl.append(U.coin(26), ' ' + host.money());
    renderTete(cur);
    renderFiltres();

    host.grid.innerHTML = '';
    if (tab === 'fus') {
      window.Atelier.fusionView(host, cur, render);
      return;
    }
    host.grid.classList.remove('fusion');
    if (tab === 'bad') {
      // les badges : tout ce qu'on gagne en jouant, et les 3 qu'on affiche sur son profil
      host.grid.classList.add('fusion');
      if (window.Succes) window.Succes.dessiner(host.grid);
      return;
    }
    if (tab === 'pot') {
      renderPotions();
      return;
    }

    // d'abord ce qui est à moi (l'objet équipé en premier), puis ce qu'on peut acheter du moins cher au plus cher, puis le reste
    const ordre = { poss: 0, achat: 1, gagner: 2 };
    const selected = { bird: cur.bird.id, acc: cur.acc.id, pipe: cur.pipe.id, bg: cur.bg.id }[tab];
    const liste = listeDe(tab)
      .map((item, i) => ({ item: item, i: i, c: classe(tab, item) }))
      .filter((x) => filtre === 'tout' || x.c === filtre);
    liste.sort((a, b) => {
      if (a.c !== b.c) return ordre[a.c] - ordre[b.c];
      if (a.c === 'poss') return (b.item.id === selected) - (a.item.id === selected) || a.i - b.i;
      if (a.c === 'achat') return priceOf(tab, a.item) - priceOf(tab, b.item) || a.i - b.i;
      return a.i - b.i;
    });
    for (const x of liste) host.grid.appendChild(carte(x.item, cur));
    if (!liste.length) {
      const p = document.createElement('p');
      p.className = 'muted casier-empty';
      p.textContent = filtre === 'poss' ? 'Rien ici pour l’instant : regarde « À acheter ».'
        : filtre === 'achat' ? 'Tout ce qui est en vente ici est déjà à toi !'
        : 'Tout est déjà à toi ici, bravo !';
      host.grid.appendChild(p);
    }
  }

  window.Shop = {
    init: function (opts) { host = opts; },
    render: render,
    priceOf: priceOf,
    // combien d'objets sont à moi, sur combien (pour les succès)
    compte: function () { return host ? compter() : { tout: { poss: 0, total: 0 } }; },
    // la liste de ce que j'ai : { kind, item }
    possedes: function () {
      const out = [];
      if (!host) return out;
      for (const t of TABS) {
        if (!t.list) continue;
        for (const item of listeDe(t.id)) if (host.unlocked(item, t.id)) out.push({ kind: t.id, item: item });
      }
      return out;
    },
    // une phrase pour la fin de partie : « Plus que 40 pour Chapeau » (ou rien)
    objectifTexte: function () {
      if (!host) return '';
      const o = objectif();
      if (!o) return '';
      return o.pret ? 'Tu peux acheter : ' + o.item.name + ' (' + fmt(o.prix) + ')' : 'Plus que ' + fmt(o.prix - host.moneyValue()) + ' pour : ' + o.item.name;
    }
  };
})();
