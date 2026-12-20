/* Fusion par IA : le serveur dessine le nouvel oiseau à partir de ses deux parents.
 * Ici : on demande le dessin, on enlève le fond blanc de l'image reçue, et on s'en sert comme oiseau.
 * Tant que l'image n'est pas là, c'est le mélange simple (core.js) qui est affiché. */
(function () {
  'use strict';
  const CLE_RE = /^[0-9a-f]{32}$/;
  // skins inspirés de vraies personnes et logos des créateurs : jamais envoyés à l'IA
  const EXCLUS = ['image', 'logo', 'ange', 'guignolo', 'renan', 'asterion'];
  const toiles = {};        // clé -> image détourée, prête à dessiner
  const demandes = {};      // clé -> chargement en cours
  const echecs = {};        // clé -> heure du dernier échec (on ne redemande pas à chaque image)
  const aRefaire = {};      // clé -> vignettes dessinées avant l'arrivée de l'image

  // Ce qu'on dit au serveur pour un parent : son nom, ou « ia:<clé> » s'il a déjà été dessiné par l'IA
  function reference(b) {
    if (!b) return null;
    if (b.ia) return CLE_RE.test(b.ia) ? 'ia:' + b.ia : null;
    if (b.fused || EXCLUS.indexOf(b.look) >= 0) return null;
    return b.id;
  }
  const possible = (a, b) => !!(reference(a) && reference(b));

  // Enlève le fond (la couleur du coin, en partant des bords : le contour noir de l'oiseau l'arrête) et recadre
  function detourer(img) {
    const w = img.width, h = img.height;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, w, h), p = d.data;
    const fr = p[0], fg = p[1], fb = p[2];
    const ecart = (k) => Math.abs(p[k * 4] - fr) + Math.abs(p[k * 4 + 1] - fg) + Math.abs(p[k * 4 + 2] - fb);
    const fond = new Uint8Array(w * h);
    const pile = new Int32Array(w * h);
    let n = 0;
    const voir = (k) => { if (!fond[k] && ecart(k) < 48) { fond[k] = 1; pile[n++] = k; } };
    for (let x = 0; x < w; x++) { voir(x); voir((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { voir(y * w); voir(y * w + w - 1); }
    while (n) {
      const k = pile[--n];
      const x = k % w;
      p[k * 4 + 3] = 0;
      if (x > 0) voir(k - 1);
      if (x < w - 1) voir(k + 1);
      if (k >= w) voir(k - w);
      if (k < w * (h - 1)) voir(k + w);
    }
    // bord adouci, et cadre autour de ce qui reste
    let gauche = w, droite = -1, haut = h, bas = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const k = y * w + x;
        if (fond[k]) continue;
        if ((x > 0 && fond[k - 1]) || (x < w - 1 && fond[k + 1]) || (y > 0 && fond[k - w]) || (y < h - 1 && fond[k + w])) {
          p[k * 4 + 3] = Math.min(255, Math.round(ecart(k) * 1.4));
        }
        if (p[k * 4 + 3] > 40) {
          if (x < gauche) gauche = x;
          if (x > droite) droite = x;
          if (y < haut) haut = y;
          if (y > bas) bas = y;
        }
      }
    }
    if (droite - gauche < w * 0.15 || bas - haut < h * 0.15) return null;     // il ne reste presque rien
    g.putImageData(d, 0, 0);
    const out = document.createElement('canvas');
    out.width = droite - gauche + 1;
    out.height = bas - haut + 1;
    out.getContext('2d').drawImage(c, gauche, haut, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  }

  // Les images arrivent après les premiers dessins : on refait ces dessins-là
  function arrivee(cle) {
    const liste = aRefaire[cle];
    delete aRefaire[cle];
    if (liste) {
      for (const [toile, d] of liste) {
        d.g.save();
        d.g.setTransform(1, 0, 0, 1, 0, 0);
        d.g.clearRect(0, 0, toile.width, toile.height);
        d.g.setTransform(d.depart);
        window.ARCADE.util.drawBird(d.g, d.o);
        d.g.restore();
      }
    }
    if (window.FlappoJeu && window.FlappoJeu.actualiser) window.FlappoJeu.actualiser();
  }

  function charger(cle) {
    if (!CLE_RE.test(cle) || !window.FlappoCompte) return Promise.resolve(false);
    if (toiles[cle]) return Promise.resolve(true);
    if (demandes[cle]) return demandes[cle];
    if (echecs[cle] && Date.now() - echecs[cle] < 20000) return Promise.resolve(false);
    demandes[cle] = fetch(window.FlappoCompte.adresse() + '/api/fusion-ia/' + cle)
      .then((r) => { if (!r.ok) throw new Error('dessin ' + r.status); return r.blob(); })
      .then((blob) => window.createImageBitmap(blob))
      .then((img) => {
        const toile = detourer(img);
        if (!toile) throw new Error('dessin vide');
        toiles[cle] = toile;
        delete demandes[cle];
        arrivee(cle);
        return true;
      })
      .catch(() => {
        echecs[cle] = Date.now();
        delete demandes[cle];
        return false;
      });
    return demandes[cle];
  }

  // Dessine l'oiseau IA centré en 0,0 (r = rayon du corps, comme les autres). false : image pas encore là
  function dessiner(g, r, cle, flap) {
    const t = toiles[cle];
    if (!t) { charger(cle); return false; }
    const k = Math.min(2.8 * r / t.width, 2.5 * r / t.height);
    const w = t.width * k, h = t.height * k;
    g.save();
    g.imageSmoothingQuality = 'high';
    g.scale(1 - flap * 0.02, 1 + flap * 0.05);       // il « bat » en respirant un peu
    g.drawImage(t, -w / 2, -h / 2, w, h);
    g.restore();
    return true;
  }

  // Une petite vignette dessinée sans l'image sera refaite (les grandes toiles se redessinent toutes seules)
  function redessiner(cle, g, o, depart) {
    if (!g.canvas || g.canvas.width > 360 || !CLE_RE.test(cle)) return;
    if (!aRefaire[cle]) aRefaire[cle] = new Map();
    aRefaire[cle].set(g.canvas, { g: g, o: o, depart: depart });
  }

  // Demande au serveur de dessiner le mélange de deux oiseaux : { ok, cle } ou { ok: false, text }
  async function creer(a, b) {
    const compte = window.FlappoCompte;
    if (!compte || !compte.connecte()) return { ok: false, text: 'Connecte-toi (Mon compte) pour que l’IA dessine ton oiseau.' };
    const r = await compte.api('POST', '/api/fusion-ia', { a: reference(a), b: reference(b) });
    const d = r.data || {};
    if (r.status !== 200 || !CLE_RE.test(d.cle || '')) {
      return { ok: false, text: (d.erreur || 'L’IA ne répond pas.') + ' Rien n’a été dépensé.' };
    }
    delete echecs[d.cle];
    if (!await charger(d.cle)) return { ok: false, text: 'Le dessin n’est pas arrivé. Rien n’a été dépensé : réessaie, il est déjà prêt.' };
    return { ok: true, cle: d.cle };
  }

  window.FusionIA = { possible: possible, creer: creer, charger: charger, dessiner: dessiner, redessiner: redessiner };
})();
