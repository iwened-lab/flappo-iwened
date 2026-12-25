/* Bird Climb : ton oiseau conduit une voiture sur des collines de plus en plus raides.
   Maintiens le côté droit de l'écran pour accélérer, le côté gauche pour freiner (ou les flèches).
   En l'air, accélérer fait basculer la voiture en arrière, freiner la fait basculer en avant.
   Ramasse les pièces et les bidons d'essence. Perdu si l'essence est finie ou si ta tête touche le sol. */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;
  const TAU = Math.PI * 2;

  const BOSSE_A = 40, BOSSE_L = 90, BOSSE_RAMPE = 5500;

  // ----- le terrain : plat au départ, puis des collines qui grandissent avec la distance -----
  function sol(x) {
    const d = Math.max(0, x - 480);
    const fondu = Math.min(1, d / 600);
    const amp = 55 + Math.min(105, d / 100);
    // les bosses : courtes et hautes, elles font décoller la voiture dès le début
    const bosses = Math.min(1, Math.max(0, (x - 300) / BOSSE_RAMPE)) * BOSSE_A * Math.sin(x / BOSSE_L + 0.7);
    return -fondu * amp * (0.5 * Math.sin(x / 210 + 1.0) + 0.16 * Math.sin(x / 83 + 0.4) + 0.05 * Math.sin(x / 41)) - bosses;
  }
  function pente(x) { return (sol(x + 2) - sol(x - 2)) / 4; }

  // ----- la voiture (masse 1, tout est en pixels et en secondes) -----
  // une physique « flottante » : peu de gravité, des amortisseurs mous, la voiture décolle et il faut la rattraper en l'air
  const GRAV = 500, RAYON = 17, DEMI = 40, ANCRE = 14, INERTIE = 2000;
  const RAIDEUR = 36, AMORT = 3.0, MOTEUR = 540, VMAX = 560, FREIN = 700, ROULE = 0.45, AIR = 9;

  function create(api) {
    let voiture, gaz, frein, clavier, tenu, essence, pieces, objets, parts, texts, best, state, overT, raison, camX, camY, prochain, panne, duree, aTouche, groupe, airT, conseil, bn, casques, protege, gagnees;

    function reset() {
      voiture = { x: 0, y: sol(0) - 50, vx: 0, vy: 0, th: 0, om: 0, contact: 0, roues: [{ y: 0 }, { y: 0 }] };
      voiture.roues[0].y = voiture.y; voiture.roues[1].y = voiture.y;
      gaz = false; frein = false; clavier = {}; tenu = false;
      essence = 1; pieces = 0; objets = []; parts = []; texts = [];
      prochain = 380; groupe = 0; panne = 0; duree = 0; aTouche = false; airT = 0; conseil = 0;
      // les améliorations du garage (voir garage.js)
      bn = window.Garage ? window.Garage.bonus('grimpe') : { moteur: 1, vmax: 1, conso: 1, bidon: 0.55, aimant: 0, tirelire: 0, casque: 0 };
      casques = bn.casque; protege = 0; gagnees = 0;
      best = api.getBest('grimpe');
      state = 'play'; overT = 0; raison = '';
      camX = voiture.x - api.W * 0.3; camY = voiture.y - api.H * 0.55;
      generer(camX + api.W * 1.6);
    }

    // pièces en arc de cercle et bidons d'essence, posés un peu avant d'arriver
    function generer(jusqu) {
      while (prochain < jusqu) {
        if (groupe % 4 === 3) {
          objets.push({ type: 'bidon', x: prochain, y: sol(prochain) - 40, pris: false });
        } else {
          const n = 3 + (groupe % 2);
          for (let i = 0; i < n; i++) {
            const x = prochain + i * 46;
            objets.push({ type: 'piece', x: x, y: sol(x) - 46 - Math.sin((i / (n - 1)) * Math.PI) * 26, pris: false });
          }
        }
        prochain += 560 + (groupe % 3) * 140;
        groupe++;
      }
    }

    const metres = () => Math.max(0, Math.floor(voiture.x / 40));

    function fin(pourquoi) {
      if (state === 'over') return;
      state = 'over';
      overT = 0;
      raison = pourquoi;
      const score = metres();
      if (score > best) { best = score; api.setBest('grimpe', best); }
      api.reward(Math.floor(score / 30) + Math.floor(pieces / 10));
      gagnees = window.Garage ? window.Garage.ajouter(pieces) : 0;
      window.Quetes.partie('grimpe');
    }

    // un pas de physique : les deux roues portent la voiture sur des ressorts, le moteur pousse le long du sol
    function pas(h) {
      const v = voiture, c = Math.cos(v.th), s = Math.sin(v.th);
      let fx = 0, fy = GRAV, tq = 0, contact = 0;
      const accel = gaz || clavier.gaz, freine = frein || clavier.frein;
      for (let i = 0; i < 2; i++) {
        const lx = i === 0 ? -DEMI : DEMI;
        const rx = lx * c - ANCRE * s, ry = lx * s + ANCRE * c;
        const wx = v.x + rx, wy = v.y + ry;
        const gy = sol(wx), p = pente(wx);
        const pen = wy + RAYON - gy;
        v.roues[i].y = Math.min(wy, gy - RAYON);
        if (pen <= 0) continue;
        contact++;
        const nl = Math.hypot(p, 1), nx = p / nl, ny = -1 / nl, tx = 1 / nl, ty = p / nl;
        const vwx = v.vx - v.om * ry, vwy = v.vy + v.om * rx;
        const vn = vwx * nx + vwy * ny, vt = vwx * tx + vwy * ty;
        const fn = Math.min(2600, Math.max(0, RAIDEUR * Math.min(pen, RAYON * 2) / nl - AMORT * vn));
        let ft = -ROULE * vt;
        if (accel && essence > 0) ft += MOTEUR * bn.moteur * Math.max(0, 1 - Math.max(0, vt) / (VMAX * bn.vmax));
        if (freine) ft += vt > 25 ? -FREIN : -MOTEUR * 0.6 * Math.max(0, 1 - Math.max(0, -vt) / (VMAX * 0.35));
        const limite = fn * 1.35;
        ft = Math.max(-limite, Math.min(limite, ft));
        const Fx = fn * nx + ft * tx, Fy = fn * ny + ft * ty;
        fx += Fx; fy += Fy; tq += rx * Fy - ry * Fx;
      }
      v.contact = contact;
      if (!contact) {            // en l'air : le gaz bascule en arrière, le frein en avant
        v.om += ((freine ? 1 : 0) - (accel ? 1 : 0)) * AIR * h - v.om * 0.35 * h;
      }
      v.vx += fx * h; v.vy += fy * h; v.om += (tq / INERTIE) * h;
      v.x += v.vx * h; v.y += v.vy * h; v.th += v.om * h;
    }

    function poussiere(x, y, n) {
      for (let i = 0; i < n; i++) parts.push({ x: x, y: y, vx: -60 - Math.random() * 90, vy: -20 - Math.random() * 60, r: 3 + Math.random() * 4, life: 0.35 + Math.random() * 0.25, c: 'rgba(255,255,255,0.8)' });
    }

    function update(dt) {
      if (state === 'over') {
        overT += dt;
        for (const p of parts) { p.vy += 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        parts = parts.filter((p) => p.life > 0);
        return;
      }
      duree += dt;
      const v = voiture;
      for (let i = 0; i < 4; i++) pas(dt / 4);
      if (!isFinite(v.x + v.y + v.th)) { fin('PLANTÉ !'); return; }
      if (v.y > sol(v.x) + 90) { v.y = sol(v.x) - 60; v.vy = 0; }                  // ne jamais passer sous le sol
      // le premier vrai saut : on rappelle comment se redresser en l'air
      airT = v.contact ? 0 : airT + dt;
      if (airT > 0.35 && conseil === 0) conseil = 5;
      if (conseil > 0) conseil = Math.max(0, conseil - dt) || -1;
      if (v.contact && (gaz || clavier.gaz) && essence > 0 && Math.random() < dt * 22) poussiere(v.x - 56 * Math.cos(v.th), v.y + 30, 1);

      // essence : elle baisse avec le temps, et plus vite quand on accélère
      essence = Math.max(0, essence - dt * (0.0215 + ((gaz || clavier.gaz) ? 0.011 : 0)) * bn.conso);
      protege = Math.max(0, protege - dt);
      if (essence <= 0) {
        panne += dt;
        if (panne > 1.2 && Math.hypot(v.vx, v.vy) < 25 || panne > 7) { fin('PANNE SÈCHE !'); return; }
      }
      // la tête de l'oiseau ne doit pas toucher le sol
      const c = Math.cos(v.th), s = Math.sin(v.th);
      const hx = v.x + -6 * c + 44 * s, hy = v.y + -6 * s - 44 * c;
      if (hy + 9 > sol(hx) && protege <= 0) {
        if (casques > 0) {                                  // le casque : une seconde chance, on est remis sur ses roues
          casques--; protege = 1.6;
          v.th = Math.atan(pente(v.x)); v.om = 0; v.y = Math.min(v.y, sol(v.x) - 70); v.vy = Math.min(v.vy, 0); v.vx = Math.max(v.vx, 80);
          texts.push({ x: v.x, y: v.y - 70, s: 'CASQUE !', life: 1.3 });
        } else { fin('TÊTE CASSÉE !'); return; }
      }

      generer(v.x + api.W * 1.6);
      objets = objets.filter((o) => !o.pris && o.x > v.x - api.W);
      for (const o of objets) {
        if (Math.hypot(o.x - v.x, o.y - (v.y - 12)) < 44 + bn.aimant) {
          o.pris = true;
          if (o.type === 'piece') {
            const plus = 1 + (Math.random() < bn.tirelire ? 1 : 0);
            pieces += plus; texts.push({ x: o.x, y: o.y, s: '+' + plus, life: 0.6 });
          } else {
            essence = Math.min(1, essence + bn.bidon);
            texts.push({ x: o.x, y: o.y, s: 'ESSENCE !', life: 1 });
          }
        }
      }
      // la caméra suit la voiture, un peu en avance quand elle va vite
      const cibleX = v.x - api.W * 0.3 + Math.min(120, Math.max(0, v.vx) * 0.18);
      camX += (cibleX - camX) * Math.min(1, dt * 6);
      camY += ((v.y - api.H * 0.55) - camY) * Math.min(1, dt * 3);
      for (const p of parts) { p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
      parts = parts.filter((p) => p.life > 0);
      for (const q of texts) q.life -= dt;
      texts = texts.filter((q) => q.life > 0);
    }

    // ----- dessin -----

    function dessineTerrain(g, W, H, bg) {
      const pas = 8;
      g.beginPath();
      g.moveTo(-pas, H + 20);
      for (let sx = -pas; sx <= W + pas; sx += pas) g.lineTo(sx, sol(camX + sx) - camY);
      g.lineTo(W + pas, H + 20);
      g.closePath();
      g.fillStyle = bg.dirt || '#a9733f';
      g.fill();
      // l'herbe : une bande le long de la surface
      g.beginPath();
      for (let sx = -pas; sx <= W + pas; sx += pas) {
        const y = sol(camX + sx) - camY;
        if (sx === -pas) g.moveTo(sx, y); else g.lineTo(sx, y);
      }
      for (let sx = W + pas; sx >= -pas; sx -= pas) g.lineTo(sx, sol(camX + sx) - camY + 20);
      g.closePath();
      g.fillStyle = bg.ground || '#63c93e';
      g.fill();
      g.lineWidth = LW;
      g.strokeStyle = INK;
      g.beginPath();
      for (let sx = -pas; sx <= W + pas; sx += pas) {
        const y = sol(camX + sx) - camY;
        if (sx === -pas) g.moveTo(sx, y); else g.lineTo(sx, y);
      }
      g.stroke();
    }

    function dessineVoiture(g, time, ch) {
      const v = voiture;
      g.lineWidth = LW;
      g.strokeStyle = INK;
      g.lineJoin = 'round';
      const c = Math.cos(v.th), s = Math.sin(v.th);
      // les roues, posées sur le sol, avec leur ressort (dessinées après la caisse, donc devant elle)
      const dessineRoues = () => { for (let i = 0; i < 2; i++) {
        const lx = i === 0 ? -DEMI : DEMI;
        const ax = v.x + lx * c - ANCRE * s - camX, ay = v.y + lx * s + ANCRE * c - camY;
        const wy = v.roues[i].y - camY;
        g.beginPath();
        g.moveTo(ax, ay);
        g.lineTo(ax, wy);
        g.lineWidth = LW * 1.6;
        g.stroke();
        g.lineWidth = LW;
        g.save();
        g.translate(ax, wy);
        g.rotate(v.x / RAYON);
        g.beginPath();
        g.arc(0, 0, RAYON, 0, TAU);
        g.fillStyle = '#2d2a3e';
        g.fill();
        g.stroke();
        g.beginPath();
        g.arc(0, 0, RAYON * 0.5, 0, TAU);
        g.fillStyle = '#cbd5e1';
        g.fill();
        g.beginPath();
        g.moveTo(-RAYON * 0.5, 0); g.lineTo(RAYON * 0.5, 0);
        g.moveTo(0, -RAYON * 0.5); g.lineTo(0, RAYON * 0.5);
        g.lineWidth = 2;
        g.stroke();
        g.restore();
      } };
      // la caisse et l'oiseau assis dedans
      g.save();
      g.translate(v.x - camX, v.y - camY);
      g.rotate(v.th);
      g.translate(0, -10);                                   // la caisse est un peu relevée : on voit bien les roues dessous
      U.drawBird(g, { enJeu: true, x: -6, y: -30, r: 20, bird: ch.bird, acc: ch.acc.id, flap: Math.sin(time * 8), t: time, vy: 0 });
      g.lineWidth = LW;
      g.strokeStyle = INK;
      U.rr(g, -58, -12, 116, 30, 9);
      g.fillStyle = ch.bird.body || '#ff9f1c';
      g.fill();
      g.stroke();
      g.beginPath();                                         // le pare-brise
      g.moveTo(14, -12); g.lineTo(26, -30); g.lineTo(32, -30); g.lineTo(28, -12);
      g.fillStyle = 'rgba(186, 230, 253, 0.75)';
      g.fill();
      g.stroke();
      g.beginPath();                                         // le phare
      g.arc(54, -2, 5, 0, TAU);
      g.fillStyle = '#fde047';
      g.fill();
      g.stroke();
      g.beginPath();                                         // la bande de côté
      g.moveTo(-50, 4); g.lineTo(46, 4);
      g.strokeStyle = 'rgba(255,255,255,0.7)';
      g.lineWidth = 4;
      g.stroke();
      g.restore();
      dessineRoues();
    }

    function dessineBidon(g, x, y) {
      g.lineWidth = LW;
      g.strokeStyle = INK;
      U.rr(g, x - 13, y - 15, 26, 30, 5);
      g.fillStyle = '#ef4444';
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(x - 6, y - 15); g.lineTo(x - 6, y - 22); g.lineTo(x + 4, y - 22); g.lineTo(x + 4, y - 15);
      g.stroke();
      g.fillStyle = '#fde047';
      g.fillRect(x - 8, y - 6, 16, 6);
      g.fillStyle = '#ffffff';
      g.fillRect(x - 2, y + 3, 4, 8);
    }

    function dessinePedale(g, x, y, actif, texte, couleur) {
      g.globalAlpha = actif ? 0.95 : 0.5;
      g.beginPath();
      g.arc(x, y, actif ? 46 : 42, 0, TAU);
      g.fillStyle = couleur;
      g.fill();
      g.lineWidth = LW;
      g.strokeStyle = INK;
      g.stroke();
      U.label(g, texte, x, y, 20, '#ffffff');
      g.globalAlpha = 1;
    }

    function draw(g, time) {
      const W = api.W, H = api.H, ch = api.choice();
      const L = U.backdrop(W, H, ch.bg);
      U.drawLayer(g, L.far, 0, 0);
      const ox = -((camX * 0.2) % W + W) % W;                      // les collines du fond défilent doucement
      const oy = H - 250 - Math.max(-80, Math.min(80, camY * 0.1));
      U.drawLayer(g, L.hills, ox, oy);
      U.drawLayer(g, L.hills, ox + W, oy);
      dessineTerrain(g, W, H, ch.bg);

      for (const o of objets) {
        const sx = o.x - camX;
        if (sx < -40 || sx > W + 40) continue;
        const sy = o.y - camY + Math.sin(time * 4 + o.x) * 3;
        if (o.type === 'piece') U.drawCoin(g, sx, sy, 12); else dessineBidon(g, sx, sy);
      }
      dessineVoiture(g, time, ch);
      for (const p of parts) {
        g.globalAlpha = Math.min(1, p.life * 3);
        g.fillStyle = p.c;
        g.beginPath();
        g.arc(p.x - camX, p.y - camY, p.r, 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
      for (const q of texts) {
        g.globalAlpha = Math.min(1, q.life * 2);
        U.label(g, q.s, q.x - camX, q.y - camY - (1 - Math.min(1, q.life)) * 50, q.s.length > 3 ? 22 : 26, q.s.length > 3 ? '#ff9f9f' : '#ffe066');
      }
      g.globalAlpha = 1;

      if (state !== 'over') {
        U.label(g, metres() + ' m', W / 2, 84, 64, '#ffffff');
        // la jauge d'essence
        const bw = 190, bx = W / 2 - bw / 2, by = 126;
        U.rr(g, bx, by, bw, 18, 9);
        g.fillStyle = 'rgba(45,42,62,0.45)';
        g.fill();
        if (essence > 0.01) {
          U.rr(g, bx, by, Math.max(14, bw * essence), 18, 9);
          g.fillStyle = essence < 0.25 ? (Math.floor(time * 6) % 2 ? '#ff5d5d' : '#ffb3b3') : essence < 0.5 ? '#ffb84d' : '#6ddc8a';
          g.fill();
        }
        g.lineWidth = LW;
        g.strokeStyle = INK;
        U.rr(g, bx, by, bw, 18, 9);
        g.stroke();
        dessineBidon(g, bx - 22, by + 9 + 4);
        U.drawCoin(g, W / 2 - 28, 172, 12);
        U.label(g, String(pieces), W / 2 + 4, 172, 24, '#ffffff', 'left');
        if (casques > 0) U.label(g, 'CASQUE ×' + casques, W / 2 + 54, 172, 16, protege > 0 ? '#ffe066' : '#9be7ff', 'left');
        // les deux pédales : on voit tout de suite quoi toucher
        const pedales = !aTouche || duree < 12;
        const hp = H - 68;
        dessinePedale(g, 68, hp, frein || clavier.frein, 'FREIN', '#ef4444');
        dessinePedale(g, W - 68, hp, gaz || clavier.gaz, 'GAZ', '#22c55e');
        if (pedales && duree < 8) U.label(g, 'Tiens GAZ pour avancer', W / 2, H * 0.22 + 70, 22, '#ffffff');
        else if (conseil > 0) {
          U.label(g, 'En l’air : GAZ lève le nez', W / 2, H * 0.22 + 70, 21, '#ffffff');
          U.label(g, 'FREIN le baisse', W / 2, H * 0.22 + 98, 21, '#ffffff');
        }
      }
      U.endCard(g, W, H, overT, time, metres(), best, raison || 'PERDU !');
      if (state === 'over' && window.Garage) window.Garage.finDePartie(g, W, H, overT, time, gagnees);
    }

    // ----- commandes : moitié droite = gaz, moitié gauche = frein -----

    function cote(x) {
      const droite = x > api.W / 2;
      gaz = droite;
      frein = !droite;
    }
    function onDown(x, y) {
      if (state === 'over') {
        if (overT > 0.8) { if (window.Garage && window.Garage.toucheBouton(x, y, api.W, api.H)) window.FlappoOuvrir('garage', 'grimpe'); else reset(); }
        return;
      }
      tenu = true;
      aTouche = true;
      cote(x);
    }
    function onMove(x) { if (tenu && state === 'play') cote(x); }
    function onUp() { tenu = false; gaz = false; frein = false; }
    // clavier : Z (ou W, D, flèche droite, haut, espace) avance, S (ou Q, A, flèche gauche, bas) freine
    function onKey(k, bas) {
      const t = String(k).toLowerCase();
      if (t === 'arrowright' || t === 'arrowup' || t === ' ' || t === 'd' || t === 'z' || t === 'w') clavier.gaz = bas;
      else if (t === 'arrowleft' || t === 'arrowdown' || t === 'q' || t === 'a' || t === 's') clavier.frein = bas;
      if (bas) aTouche = true;
    }

    return { reset: reset, update: update, draw: draw, onDown: onDown, onMove: onMove, onUp: onUp, onKey: onKey };
  }

  A.register({ id: 'grimpe', name: 'Bird Climb', icon: 'voiture', desc: 'Conduis ta voiture sur les collines', hasBest: true, create: create });
})();
