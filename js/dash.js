/* Bird Dash : un niveau façon « Geometry Dash ». Ton oiseau, dans son cube, court tout seul.
 * Touche l'écran (ou espace, flèche haut, Z) pour sauter : par-dessus les piques et les trous.
 * On peut atterrir sur les blocs, et rebondir très haut sur les plateformes jaunes.
 * Le score, c'est le pourcentage du niveau atteint ; 100 % = niveau terminé.
 *
 * La physique est écrite à part (niveau, état, avancer) : elle ne dessine rien, donc on peut la tester.
 * Repères : une case fait 44 px ; le dessus du sol est à y = 0 ; vers le haut, y est négatif.
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;
  const TAU = Math.PI * 2;

  const S = 44;                       // la taille d'une case (et du cube)
  const VIT = 320;                    // vitesse de la course, en px par seconde
  const GRAV = 2100, SAUT = 700, SAUT_PAD = 950;
  const TEMPS_SAUT = (2 * SAUT) / GRAV;                 // durée d'un saut normal (≈ 0,53 s)
  const ROT = (Math.PI / 2) / TEMPS_SAUT;               // le cube fait un quart de tour par saut
  const DEPART = 12;                                    // cases de course avant le premier piège

  // ---------- Le niveau : des motifs bout à bout ----------
  // t : 's' pique, 'b' bloc, 'p' plateforme de saut, 'g' trou (w cases) ; x en cases ; y = hauteur en cases (0 = sur le sol)
  // des marches larges et collées : 5 cases de long chacune, de plus en plus hautes (on ne peut sauter que d'une marche à la fois)
  function marches(hauteurs, large) {
    const it = [];
    hauteurs.forEach((h, k) => {
      for (let i = 0; i < large; i++) for (let y = 0; y < h; y++) it.push({ t: 'b', x: k * large + i, y: y });
    });
    return it;
  }
  const MOTIFS = {
    s1: { w: 1, it: [{ t: 's', x: 0 }] },
    s2: { w: 2, it: [{ t: 's', x: 0 }, { t: 's', x: 1 }] },
    s3: { w: 3, it: [{ t: 's', x: 0 }, { t: 's', x: 1 }, { t: 's', x: 2 }] },
    mid: { w: 7, it: [{ t: 's', x: 0 }, { t: 's', x: 6 }] },
    bl1: { w: 1, it: [{ t: 'b', x: 0, y: 0 }] },
    bl2: { w: 3, it: [{ t: 'b', x: 0, y: 0 }, { t: 'b', x: 1, y: 0 }, { t: 'b', x: 2, y: 0 }] },
    blS: { w: 5, it: [{ t: 'b', x: 0, y: 0 }, { t: 'b', x: 1, y: 0 }, { t: 's', x: 2 }, { t: 's', x: 3 }] },
    stairs: { w: 15, it: marches([1, 2, 3], 5) },
    gap3: { w: 3, it: [{ t: 'g', x: 0, w: 3 }] },
    gap2s: { w: 6, it: [{ t: 'g', x: 0, w: 2 }, { t: 's', x: 5 }] },
    padS3: { w: 5, it: [{ t: 'p', x: 0 }, { t: 's', x: 1 }, { t: 's', x: 2 }, { t: 's', x: 3 }] }
  };
  // [motif, cases libres avant lui] : ça se complique peu à peu
  const SUITE = [
    ['s1', 8], ['s1', 9], ['s2', 8], ['s1', 7], ['s2', 8], ['bl1', 7], ['s3', 8], ['bl2', 7], ['s1', 6], ['mid', 8],
    ['gap3', 8], ['s2', 7], ['stairs', 8], ['s3', 8], ['padS3', 8], ['gap3', 7], ['blS', 8], ['s2', 6], ['mid', 7], ['stairs', 7],
    ['gap2s', 8], ['s3', 7], ['padS3', 7], ['blS', 7], ['gap3', 6], ['s2', 6], ['mid', 6], ['stairs', 6], ['padS3', 6], ['s3', 6],
    ['gap3', 6], ['blS', 6], ['s2', 5], ['stairs', 6], ['s3', 6]
  ];

  function construireNiveau() {
    const niv = { spikes: [], blocks: [], pads: [], gaps: [], fin: 0 };
    let c = DEPART;
    for (const [nom, libre] of SUITE) {
      const m = MOTIFS[nom];
      c += libre;
      for (const o of m.it) {
        const x = (c + o.x) * S;
        if (o.t === 's') niv.spikes.push({ x: x, y: o.y || 0 });
        else if (o.t === 'b') niv.blocks.push({ x: x, y: o.y || 0 });
        else if (o.t === 'p') niv.pads.push({ x: x, y: o.y || 0 });
        else if (o.t === 'g') niv.gaps.push({ x0: x, x1: x + o.w * S });
      }
      c += m.w;
    }
    niv.fin = (c + 12) * S;
    for (const l of [niv.spikes, niv.blocks, niv.pads]) l.sort((a, b) => a.x - b.x);
    return niv;
  }

  function nouvelEtat() {
    return { px: 0, py: -S, vy: 0, enSol: true, rot: 0, mort: false, gagne: false, tampon: 0, pris: {}, sauts: 0 };
  }

  // Un petit pas de physique (h en secondes). tenu : le doigt est posé, donc on ressaute dès qu'on atterrit.
  function pas(niv, e, h, tenu) {
    e.tampon = Math.max(0, e.tampon - h);
    if (e.enSol && (tenu || e.tampon > 0)) { e.vy = -SAUT; e.enSol = false; e.tampon = 0; e.sauts++; }
    const avantBas = e.py + S;
    e.vy += GRAV * h;
    e.py += e.vy * h;
    e.px += VIT * h;
    let sol = false;
    const centre = e.px + S / 2;
    // le sol, sauf au-dessus d'un trou
    if (e.vy >= 0 && avantBas <= 6 && e.py + S >= 0 && !niv.gaps.some((g) => centre > g.x0 && centre < g.x1)) { e.py = -S; e.vy = 0; sol = true; }
    // les blocs : on peut se poser dessus, mais les prendre de face fait perdre
    for (const b of niv.blocks) {
      if (b.x > e.px + S + 4) break;
      if (b.x + S < e.px - 4) continue;
      const haut = -(b.y + 1) * S;
      if (e.px + S - 5 > b.x && e.px + 5 < b.x + S && e.vy >= 0 && avantBas <= haut + 8 && e.py + S >= haut) { e.py = haut - S; e.vy = 0; sol = true; }
      else if (e.px + S > b.x + 3 && e.px < b.x + S - 3 && e.py + S > haut + 6 && e.py < haut + S - 6) { e.mort = true; return; }
    }
    // les piques : une zone de toucher un peu plus petite que le dessin
    for (const s of niv.spikes) {
      if (s.x > e.px + S) break;
      if (s.x + S < e.px) continue;
      const bas = -s.y * S, pointe = bas - S;
      if (e.px + S - 10 > s.x + 14 && e.px + 10 < s.x + S - 14 && e.py + S - 5 > pointe + 16 && e.py + 6 < bas) { e.mort = true; return; }
    }
    // les plateformes jaunes : un grand saut
    for (let i = 0; i < niv.pads.length; i++) {
      const p = niv.pads[i];
      if (p.x > e.px + S) break;
      if (e.pris[i] || p.x + S < e.px) continue;
      const bas = -p.y * S, haut = bas - 12;
      if (e.px + S - 6 > p.x + 6 && e.px + 6 < p.x + S - 6 && e.py + S >= haut && e.py <= bas) { e.vy = -SAUT_PAD; sol = false; e.pris[i] = 1; }
    }
    if (e.py > 400) { e.mort = true; return; }              // tombé dans un trou
    if (sol && !e.enSol) e.rot = Math.round(e.rot / (Math.PI / 2)) * (Math.PI / 2);   // posé : le cube se remet d'aplomb
    if (!sol) e.rot += ROT * h;
    e.enSol = sol;
    if (e.px >= niv.fin) e.gagne = true;
  }
  function avancer(niv, e, dt, tenu) {
    if (e.mort || e.gagne) return;
    const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n;
    for (let i = 0; i < n && !e.mort && !e.gagne; i++) pas(niv, e, h, tenu);
  }
  A.dashCore = { construireNiveau: construireNiveau, nouvelEtat: nouvelEtat, avancer: avancer, S: S, VIT: VIT };

  // ---------- Le jeu ----------
  function create(api) {
    let niv, e, etat, tenu, essai, best, overT, parts, duree, pct, gain;

    // on remet tout au départ (le numéro d'essai ne bouge pas)
    function remise() {
      if (!niv) niv = construireNiveau();
      niv.pads.forEach((p) => { p.flash = 0; });
      e = nouvelEtat();
      etat = 'ready';
      tenu = false; overT = 0; parts = []; duree = 0; pct = 0; gain = 0;
      best = api.getBest('dash');
    }
    function reset() { essai = 1; remise(); }
    // après une défaite : on repart tout de suite, sans écran d'attente
    function rejouer() {
      essai++;
      remise();
      etat = 'play';
      duree = 0;
    }
    const pourcent = () => Math.max(0, Math.min(100, Math.floor((100 * e.px) / niv.fin)));

    function finir() {
      etat = 'over';
      overT = 0;
      pct = e.gagne ? 100 : pourcent();
      if (pct > best) { best = pct; api.setBest('dash', best); }
      gain = Math.floor(pct / 4) + (e.gagne ? 40 : 0);
      api.reward(gain);
      if (window.Quetes) window.Quetes.partie('dash');
      if (window.Succes) {
        if (pct >= 50) window.Succes.compteur('dash50', 1);
        if (e.gagne) window.Succes.compteur('dashwin', 1);
      }
      const ch = api.choice();
      const cx = api.W * 0.24 + S / 2;
      if (!e.gagne) {
        for (let i = 0; i < 18; i++) {
          const a = Math.random() * TAU, v = 120 + Math.random() * 320;
          parts.push({ x: cx, y: e.py + S / 2, vx: Math.cos(a) * v - 60, vy: Math.sin(a) * v - 140, t: 0.9 + Math.random() * 0.5, c: i % 3 ? (ch.bird.body || '#ff9f1c') : '#ffffff', s: 6 + Math.random() * 8 });
        }
        if (window.Sound) window.Sound.thud();
      } else if (window.Sound) window.Sound.fanfare(2);
    }

    function update(dt) {
      duree += dt;
      for (const p of parts) { p.t -= dt; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      parts = parts.filter((p) => p.t > 0);
      niv.pads.forEach((p) => { p.flash = Math.max(0, (p.flash || 0) - dt); });
      if (etat === 'over') { overT += dt; return; }
      if (etat !== 'play') return;
      const pris = Object.keys(e.pris).length;
      avancer(niv, e, Math.min(dt, 0.05), tenu);
      if (Object.keys(e.pris).length > pris) niv.pads.forEach((p, i) => { if (e.pris[i]) p.flash = 0.3; });
      if (e.mort || e.gagne) finir();
    }

    // ----- le dessin -----
    function teinte(t) { return 'hsl(' + Math.round(214 + 80 * t) + ', 72%, 52%)'; }
    function dessiner(g, time) {
      const W = api.W, H = api.H, gy = Math.round(H * 0.72), ecranX = W * 0.24;
      const cam = e.px - ecranX;                                    // le monde défile : x écran = x monde - cam
      const prog = Math.max(0, Math.min(1, e.px / niv.fin));
      const fonds = g.createLinearGradient(0, 0, 0, H);
      fonds.addColorStop(0, teinte(prog));
      fonds.addColorStop(1, 'hsl(' + Math.round(244 + 80 * prog) + ', 60%, 26%)');
      g.fillStyle = fonds;
      g.fillRect(0, 0, W, H);
      // de grands carrés qui flottent derrière, plus lents que le décor
      g.save();
      for (let i = 0; i < 9; i++) {
        const t = 90 + ((i * 37) % 70);
        const x = ((((i * 263 + 40) - cam * 0.25) % (W + 240)) + (W + 240)) % (W + 240) - 120;
        const y = 90 + ((i * 97) % Math.max(60, gy - 240));
        g.save();
        g.translate(x, y);
        g.rotate(((i * 29) % 7) * 0.11 + time * 0.05 * (i % 2 ? 1 : -1));
        g.globalAlpha = 0.09;
        g.fillStyle = '#ffffff';
        g.fillRect(-t / 2, -t / 2, t, t);
        g.restore();
      }
      g.restore();
      // le sol, avec ses trous
      let x0 = -S;
      const finX = W + S;
      const trous = niv.gaps.filter((t) => t.x1 - cam > -S && t.x0 - cam < finX).sort((a, b) => a.x0 - b.x0);
      const morceaux = [];
      for (const t of trous) { morceaux.push([x0, t.x0 - cam]); x0 = t.x1 - cam; }
      morceaux.push([x0, finX]);
      for (const [a, b] of morceaux) {
        if (b <= a) continue;
        g.fillStyle = '#14173a';
        g.fillRect(a, gy, b - a, H - gy);
        g.fillStyle = '#9bd0ff';
        g.fillRect(a, gy, b - a, 4);
        g.fillStyle = 'rgba(155, 208, 255, 0.14)';
        for (let x = Math.floor((a + cam) / S) * S; x < b + cam; x += S) {
          const sx = x - cam;
          if (sx >= a - 1 && sx <= b + 1) g.fillRect(sx, gy + 4, 2, H - gy);
        }
      }
      // les blocs, les piques, les plateformes
      g.lineJoin = 'round';
      for (const b of niv.blocks) {
        const sx = b.x - cam;
        if (sx < -S || sx > W + S) continue;
        const sy = gy - (b.y + 1) * S;
        U.rr(g, sx + 1.5, sy + 1.5, S - 3, S - 3, 5);
        g.fillStyle = '#262a5a';
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = '#9bd0ff';
        g.stroke();
        g.fillStyle = 'rgba(155, 208, 255, 0.18)';
        g.fillRect(sx + 9, sy + 9, S - 18, S - 18);
      }
      for (const s of niv.spikes) {
        const sx = s.x - cam;
        if (sx < -S || sx > W + S) continue;
        const bas = gy - s.y * S;
        g.beginPath();
        g.moveTo(sx + 3, bas);
        g.lineTo(sx + S / 2, bas - S + 2);
        g.lineTo(sx + S - 3, bas);
        g.closePath();
        g.fillStyle = '#0e0f24';
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = '#ffffff';
        g.stroke();
      }
      niv.pads.forEach((p) => {
        const sx = p.x - cam;
        if (sx < -S || sx > W + S) return;
        const bas = gy - p.y * S, chaud = (p.flash || 0) > 0;
        U.rr(g, sx + 4, bas - (chaud ? 17 : 12), S - 8, chaud ? 17 : 12, 5);
        g.fillStyle = chaud ? '#fff3a8' : '#ffd43b';
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = INK;
        g.stroke();
      });
      // la ligne d'arrivée
      const fx = niv.fin - cam;
      if (fx > -40 && fx < W + 40) {
        for (let i = 0; i < 12; i++) {
          g.fillStyle = i % 2 ? '#ffffff' : '#111111';
          g.fillRect(fx, gy - (i + 1) * 28, 18, 28);
          g.fillStyle = i % 2 ? '#111111' : '#ffffff';
          g.fillRect(fx + 18, gy - (i + 1) * 28, 18, 28);
        }
        U.label(g, 'ARRIVÉE', fx + 18, gy - 12 * 28 - 22, 22, '#ffe066');
      }
      // l'oiseau dans son cube
      if (etat !== 'over' || e.gagne) {
        const ch = api.choice();
        const cy = gy + e.py + S / 2;
        g.save();
        g.translate(ecranX + S / 2, cy);
        g.save();
        g.rotate(e.rot);
        U.rr(g, -S / 2, -S / 2, S, S, 9);
        g.fillStyle = ch.bird.body || '#ff9f1c';
        g.fill();
        g.lineWidth = LW;
        g.strokeStyle = INK;
        g.stroke();
        U.rr(g, -S / 2 + 6, -S / 2 + 6, S - 12, S - 12, 5);
        g.fillStyle = 'rgba(255,255,255,0.28)';
        g.fill();
        g.restore();
        U.drawBird(g, { enJeu: true, x: 1, y: 1, r: 14, bird: ch.bird, acc: ch.acc.id, flap: Math.sin(time * 9) * (e.enSol ? 0.3 : 0.8), t: time, vy: 0 });
        g.restore();
        // une petite traînée derrière le cube
        if (etat === 'play') {
          g.fillStyle = 'rgba(255,255,255,0.35)';
          for (let i = 1; i <= 3; i++) g.fillRect(ecranX - i * 14, cy - 3 + (i % 2) * 6, 8 - i, 5 - i * 0.6);
        }
      }
      for (const p of parts) {
        g.globalAlpha = Math.max(0, Math.min(1, p.t));
        g.fillStyle = p.c;
        g.fillRect(p.x - p.s / 2, gy + p.y - p.s / 2, p.s, p.s);
      }
      g.globalAlpha = 1;
      return gy;
    }

    function draw(g, time) {
      const W = api.W, H = api.H;
      dessiner(g, time);
      // en haut : la barre de progression et l'essai
      const bw = Math.min(210, W - 150), bx = W / 2 - bw / 2, by = 100;
      U.rr(g, bx, by, bw, 14, 7);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fill();
      const p = etat === 'over' ? pct : pourcent();
      if (p > 0) {
        U.rr(g, bx, by, Math.max(14, (bw * p) / 100), 14, 7);
        g.fillStyle = '#6ddc8a';
        g.fill();
      }
      g.lineWidth = 3;
      g.strokeStyle = INK;
      U.rr(g, bx, by, bw, 14, 7);
      g.stroke();
      U.label(g, p + ' %', W / 2, by - 24, 34, '#ffffff');
      U.label(g, 'Essai ' + (essai || 1), W / 2, by + 34, 17, '#ffffff');
      if (etat === 'ready') {
        U.label(g, 'TOUCHE POUR COMMENCER', W / 2, H * 0.4, 25, '#ffffff');
        U.label(g, 'puis touche pour sauter', W / 2, H * 0.4 + 32, 19, '#ffffff');
      } else if (etat === 'play' && duree < 4) {
        U.label(g, 'Touche pour sauter !', W / 2, H * 0.4, 24, '#ffffff');
      }
      if (etat === 'over' && overT > 0.35) {
        const a = Math.min(1, (overT - 0.35) * 3), cy = H * 0.4;
        g.globalAlpha = a;
        U.card(g, W / 2, cy, 320, 290);
        U.label(g, e.gagne ? 'NIVEAU RÉUSSI !' : 'PERDU !', W / 2, cy - 96, e.gagne ? 36 : 46, e.gagne ? '#2fb457' : '#ff5d5d');
        U.label(g, pct + ' %', W / 2, cy - 26, 66, '#ffffff');
        U.text(g, 'Meilleur : ' + best + ' %', W / 2, cy + 30, 22, INK);
        if (gain > 0) U.text(g, '+' + gain + (gain > 1 ? ' pièces' : ' pièce'), W / 2, cy + 58, 18, '#b45309');
        if (overT > 0.8) {
          const pulse = 1 + Math.sin(time * 5) * 0.03;
          g.save();
          g.translate(W / 2, cy + 108);
          g.scale(pulse, pulse);
          U.button(g, 0, 0, 200, 52, 'REJOUER');
          g.restore();
        }
        g.globalAlpha = 1;
      }
    }

    // ----- les commandes -----
    function appui() {
      if (etat === 'over') { if (overT > 0.8) rejouer(); return; }
      if (etat === 'ready') { etat = 'play'; duree = 0; }
      tenu = true;
      e.tampon = 0.12;
    }
    function onDown() { appui(); }
    function onUp() { tenu = false; }
    function onKey(k, bas) {
      const t = String(k).toLowerCase();
      if (t === ' ' || t === 'arrowup' || t === 'w' || t === 'z' || t === 'enter') {
        if (bas) appui(); else tenu = false;
      }
    }
    return { reset: reset, update: update, draw: draw, onDown: onDown, onUp: onUp, onKey: onKey };
  }

  A.register({ id: 'dash', name: 'Bird Dash', icon: 'dash', desc: 'Saute les pièges : le niveau défile tout seul', hasBest: true, create: create });
})();
