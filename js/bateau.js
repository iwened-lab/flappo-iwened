/* Bird Boat : ton oiseau pilote un bateau sur une mer dont les vagues grandissent de plus en plus.
   Maintiens le côté droit de l'écran pour accélérer, le côté gauche pour freiner (ou les flèches).
   Les vagues viennent à ta rencontre : monte dessus, saute les crêtes, surfe les descentes.
   En l'air, accélérer fait lever le nez du bateau, freiner le fait baisser.
   Ramasse les pièces et les bidons d'essence. Perdu si l'essence est finie ou si ta tête touche l'eau (chaviré). */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;
  const TAU = Math.PI * 2;

  // ----- la mer : une houle qui vient à ta rencontre, de plus en plus haute -----
  const COURANT = 70;                                   // vitesse des vagues vers la gauche (px/s)
  function houle(x, t) {
    const d = Math.max(0, x - 300);
    const k = Math.min(1, 0.25 + d / 500);              // au départ, juste des rides
    const amp = k * (40 + Math.min(120, d / 90));
    return -amp * (0.55 * Math.sin((x + COURANT * t) / 240 + 1.0) + 0.28 * Math.sin((x + COURANT * 1.5 * t) / 120 + 0.4) + 0.06 * Math.sin((x + COURANT * 2.2 * t) / 52));
  }
  function pente(x, t) { return (houle(x + 2, t) - houle(x - 2, t)) / 4; }
  function vitesseSurface(x, t) { return (houle(x, t + 0.03) - houle(x, t)) / 0.03; }

  // ----- le bateau (masse 1, tout est en pixels et en secondes) -----
  const GRAV = 700, DEMI = 46, ANCRE = 16, INERTIE = 2600;
  const FLOT = 38, AMORT = 4.6, MOTEUR = 580, FREIN = 420, TRAINEE = 0.8, ROT = 0.9, AIR = 6;

  function create(api) {
    let bateau, gaz, frein, clavier, tenu, essence, pieces, objets, parts, texts, best, state, overT, raison, camX, camY, prochain, panne, duree, aTouche, groupe, airT, conseil, tw, avantContact, bn, casques, protege, gagnees;

    function reset() {
      tw = 0;
      bateau = { x: 0, y: houle(0, 0) - 16, vx: 0, vy: 0, th: 0, om: 0, contact: 0 };
      gaz = false; frein = false; clavier = {}; tenu = false;
      essence = 1; pieces = 0; objets = []; parts = []; texts = [];
      prochain = 380; groupe = 0; panne = 0; duree = 0; aTouche = false; airT = 0; conseil = 0; avantContact = 2;
      // les améliorations du garage (voir garage.js)
      bn = window.Garage ? window.Garage.bonus('bateau') : { moteur: 1, vmax: 1, conso: 1, bidon: 0.55, aimant: 0, tirelire: 0, casque: 0 };
      casques = bn.casque; protege = 0; gagnees = 0;
      best = api.getBest('bateau');
      state = 'play'; overT = 0; raison = '';
      camX = bateau.x - api.W * 0.3; camY = bateau.y - api.H * 0.55;
      generer(camX + api.W * 1.6);
    }

    // pièces en arc et bidons d'essence : ils flottent sur la houle
    function generer(jusqu) {
      while (prochain < jusqu) {
        if (groupe % 4 === 3) {
          objets.push({ type: 'bidon', x: prochain, haut: 46, pris: false });
        } else {
          const n = 3 + (groupe % 2);
          for (let i = 0; i < n; i++) objets.push({ type: 'piece', x: prochain + i * 46, haut: 56 + Math.sin((i / (n - 1)) * Math.PI) * 26, pris: false });
        }
        prochain += 560 + (groupe % 3) * 140;
        groupe++;
      }
    }
    const yObjet = (o) => houle(o.x, tw) - o.haut;

    const metres = () => Math.max(0, Math.floor(bateau.x / 40));

    function fin(pourquoi) {
      if (state === 'over') return;
      state = 'over';
      overT = 0;
      raison = pourquoi;
      const score = metres();
      if (score > best) { best = score; api.setBest('bateau', best); }
      api.reward(Math.floor(score / 30) + Math.floor(pieces / 10));
      gagnees = window.Garage ? window.Garage.ajouter(pieces) : 0;
      window.Quetes.partie('bateau');
    }

    // un pas de physique : deux points de flottaison poussent la coque vers le haut, l'hélice pousse vers l'avant
    function pas(h, t) {
      const v = bateau, c = Math.cos(v.th), s = Math.sin(v.th);
      let fx = 0, fy = GRAV, tq = 0, contact = 0;
      const accel = gaz || clavier.gaz, freine = frein || clavier.frein;
      for (let i = 0; i < 2; i++) {
        const lx = i === 0 ? -DEMI : DEMI;
        const rx = lx * c - ANCRE * s, ry = lx * s + ANCRE * c;
        const wx = v.x + rx, wy = v.y + ry;
        const surf = houle(wx, t), prof = wy - surf;
        if (prof <= 0) continue;
        contact++;
        const p = pente(wx, t);
        const nl = Math.hypot(p, 1), nx = p / nl, ny = -1 / nl;                   // la normale de la vague, vers le haut
        const vwx = v.vx - v.om * ry, vwy = v.vy + v.om * rx;
        const vn = vwx * nx + (vwy - vitesseSurface(wx, t)) * ny;                 // vitesse par rapport à la surface
        const fn = Math.min(2400, Math.max(0, FLOT * Math.min(prof, 70) / nl - AMORT * vn));
        const mouille = Math.min(1, prof / 9);
        let Fx = fn * nx - (TRAINEE * (freine ? 2.2 : 1)) * vwx * mouille;
        let Fy = fn * ny;
        if (i === 0) {                                                            // l'hélice est à l'arrière
          if (accel && essence > 0) { Fx += MOTEUR * bn.moteur * c * mouille; Fy += MOTEUR * bn.moteur * s * mouille; }
          if (freine) { Fx -= FREIN * c * mouille * (vwx > -20 ? 1 : 0); Fy -= FREIN * s * mouille * (vwx > -20 ? 1 : 0); }
        }
        fx += Fx; fy += Fy; tq += rx * Fy - ry * Fx;
      }
      v.contact = contact;
      if (!contact) {            // en l'air : le gaz lève le nez, le frein le baisse
        v.om += ((freine ? 1 : 0) - (accel ? 1 : 0)) * AIR * h;
      }
      v.om -= v.om * (contact ? ROT : 0.35) * h * (contact ? 2 : 1);
      v.vx += fx * h; v.vy += fy * h; v.om += (tq / INERTIE) * h;
      v.x += v.vx * h; v.y += v.vy * h; v.th += v.om * h;
    }

    function ecume(x, y, n, fort) {
      for (let i = 0; i < n; i++) parts.push({ x: x, y: y, vx: (fort ? (Math.random() - 0.5) * 220 : -50 - Math.random() * 90), vy: -(fort ? 120 : 20) - Math.random() * (fort ? 220 : 60), r: 3 + Math.random() * 4, life: 0.4 + Math.random() * 0.3, c: 'rgba(255,255,255,0.9)' });
    }

    function update(dt) {
      if (state === 'over') {
        overT += dt;
        for (const p of parts) { p.vy += 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        parts = parts.filter((p) => p.life > 0);
        return;
      }
      duree += dt;
      const v = bateau, t0 = tw;
      for (let i = 1; i <= 4; i++) pas(dt / 4, t0 + (dt / 4) * i);
      tw += dt;
      if (!isFinite(v.x + v.y + v.th)) { fin('PLANTÉ !'); return; }
      const surfV = houle(v.x, tw);
      if (v.y > surfV + 150) { v.y = surfV - 50; v.vy = 0; }                       // ne jamais couler tout au fond
      // éclaboussure quand on retombe dans l'eau
      if (avantContact === 0 && v.contact > 0 && v.vy > 160) ecume(v.x, surfV, 10 + Math.min(14, Math.floor(v.vy / 40)), true);
      avantContact = v.contact;
      if (v.contact && (gaz || clavier.gaz) && essence > 0 && Math.random() < dt * 30) ecume(v.x - 60 * Math.cos(v.th), houle(v.x - 60, tw), 1, false);

      // le premier vrai saut : on rappelle comment se redresser en l'air
      airT = v.contact ? 0 : airT + dt;
      if (airT > 0.35 && conseil === 0) conseil = 5;
      if (conseil > 0) conseil = Math.max(0, conseil - dt) || -1;

      // essence : elle baisse avec le temps, et plus vite quand on accélère
      essence = Math.max(0, essence - dt * (0.0215 + ((gaz || clavier.gaz) ? 0.011 : 0)) * bn.conso);
      protege = Math.max(0, protege - dt);
      if (essence <= 0) {
        panne += dt;
        if (panne > 1.2 && Math.hypot(v.vx, v.vy) < 25 || panne > 7) { fin('PANNE SÈCHE !'); return; }
      }
      // la tête de l'oiseau ne doit pas toucher l'eau
      const c = Math.cos(v.th), s = Math.sin(v.th);
      const hx = v.x + -4 * c + 46 * s, hy = v.y + -4 * s - 46 * c;
      if (hy + 9 > houle(hx, tw) && protege <= 0) {
        if (casques > 0) {                                  // le casque : une seconde chance, le bateau est remis à l'endroit
          casques--; protege = 1.6;
          v.th = Math.atan(pente(v.x, tw)); v.om = 0; v.y = Math.min(v.y, houle(v.x, tw) - 34); v.vy = Math.min(v.vy, 0); v.vx = Math.max(v.vx, 80);
          texts.push({ x: v.x, y: v.y - 70, s: 'CASQUE !', life: 1.3 });
        } else { fin('CHAVIRÉ !'); return; }
      }

      generer(v.x + api.W * 1.6);
      objets = objets.filter((o) => !o.pris && o.x > v.x - api.W);
      for (const o of objets) {
        const oy = yObjet(o);
        if (Math.hypot(o.x - v.x, oy - (v.y - 12)) < 46 + bn.aimant) {
          o.pris = true;
          if (o.type === 'piece') {
            const plus = 1 + (Math.random() < bn.tirelire ? 1 : 0);
            pieces += plus; texts.push({ x: o.x, y: oy, s: '+' + plus, life: 0.6 });
          } else {
            essence = Math.min(1, essence + bn.bidon);
            texts.push({ x: o.x, y: oy, s: 'ESSENCE !', life: 1 });
          }
        }
      }
      // la caméra suit le bateau, un peu en avance quand il va vite
      const cibleX = v.x - api.W * 0.3 + Math.min(120, Math.max(0, v.vx) * 0.18);
      camX += (cibleX - camX) * Math.min(1, dt * 6);
      camY += ((v.y - api.H * 0.55) - camY) * Math.min(1, dt * 3);
      for (const p of parts) { p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
      parts = parts.filter((p) => p.life > 0);
      for (const q of texts) q.life -= dt;
      texts = texts.filter((q) => q.life > 0);
    }

    // ----- dessin -----

    // une couche d'eau : toute la largeur de l'écran, du dessus des vagues jusqu'en bas
    function dessineEau(g, W, H, dx, tt, haut, couleur, alpha, contour) {
      const pas = 8;
      g.beginPath();
      g.moveTo(-pas, H + 20);
      for (let sx = -pas; sx <= W + pas; sx += pas) g.lineTo(sx, houle(camX + sx + dx, tt) - camY + haut);
      g.lineTo(W + pas, H + 20);
      g.closePath();
      g.globalAlpha = alpha;
      g.fillStyle = couleur;
      g.fill();
      g.globalAlpha = 1;
      if (!contour) return;
      g.beginPath();
      for (let sx = -pas; sx <= W + pas; sx += pas) {
        const y = houle(camX + sx + dx, tt) - camY + haut;
        if (sx === -pas) g.moveTo(sx, y); else g.lineTo(sx, y);
      }
      g.lineJoin = 'round';
      g.lineWidth = LW + 4;                      // l'écume : un trait blanc large sous le trait d'encre
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      g.stroke();
      g.lineWidth = LW;
      g.strokeStyle = INK;
      g.stroke();
    }

    function dessineBateau(g, time, ch) {
      const v = bateau;
      const stB = window.Garage ? window.Garage.style('bateau') : null;        // les couleurs choisies au garage
      g.save();
      g.translate(v.x - camX, v.y - camY);
      g.rotate(v.th);
      g.lineWidth = LW;
      g.strokeStyle = INK;
      g.lineJoin = 'round';
      // le moteur hors-bord et son hélice, à l'arrière
      U.rr(g, -74, -16, 18, 30, 5);
      g.fillStyle = '#475569';
      g.fill();
      g.stroke();
      g.save();
      g.translate(-68, 18);
      g.rotate(time * (gaz || clavier.gaz ? 30 : 6));
      g.fillStyle = '#cbd5e1';
      for (let i = 0; i < 2; i++) {
        g.beginPath();
        g.ellipse(0, i ? 9 : -9, 3.4, 9, 0, 0, TAU);
        g.fill();
        g.stroke();
      }
      g.restore();
      // l'oiseau assis dans le bateau
      U.drawBird(g, { enJeu: true, x: -4, y: -34, r: 20, bird: ch.bird, acc: ch.acc.id, flap: Math.sin(time * 8), t: time, vy: 0 });
      // la coque
      g.beginPath();
      g.moveTo(-60, -10);
      g.lineTo(66, -18);
      g.quadraticCurveTo(60, 8, 32, 22);
      g.lineTo(-42, 22);
      g.quadraticCurveTo(-58, 14, -60, -10);
      g.closePath();
      g.fillStyle = (stB && stB.couleur) || ch.bird.body || '#ff5d5d';
      g.fill();
      g.stroke();
      g.beginPath();                                         // la bande blanche
      g.moveTo(-58, -2);
      g.lineTo(63, -9);
      g.strokeStyle = (stB && stB.bande) || 'rgba(255,255,255,0.85)';
      g.lineWidth = 5;
      g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = LW;
      g.beginPath();                                         // le pare-brise
      g.moveTo(14, -14); g.lineTo(26, -32); g.lineTo(33, -32); g.lineTo(31, -15);
      g.fillStyle = 'rgba(186, 230, 253, 0.8)';
      g.fill();
      g.stroke();
      g.beginPath();                                         // la bouée à l'avant
      g.arc(48, -20, 7, 0, TAU);
      g.fillStyle = '#ffffff';
      g.fill();
      g.stroke();
      g.beginPath();
      g.arc(48, -20, 3, 0, TAU);
      g.fillStyle = '#ff5d5d';
      g.fill();
      g.restore();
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
      const ox = -((camX * 0.2) % W + W) % W;                      // les collines du fond font des îles lointaines
      const oy = H - 270 - Math.max(-80, Math.min(80, camY * 0.1));
      U.drawLayer(g, L.hills, ox, oy);
      U.drawLayer(g, L.hills, ox + W, oy);
      dessineEau(g, W, H, 140, tw * 0.8 + 3, -26, '#8fe0f7', 0.9, false);      // la vague du fond

      for (const o of objets) {
        const sx = o.x - camX;
        if (sx < -40 || sx > W + 40) continue;
        const sy = yObjet(o) - camY;
        if (o.type === 'piece') U.drawCoin(g, sx, sy, 12); else dessineBidon(g, sx, sy);
      }
      dessineBateau(g, time, ch);
      const prof = g.createLinearGradient(0, H * 0.25, 0, H);                  // la mer devient plus foncée en profondeur
      prof.addColorStop(0, '#38bdf2');
      prof.addColorStop(1, '#1a6fb8');
      dessineEau(g, W, H, 0, tw, 0, prof, 0.82, true);                          // l'eau devant : la coque est à moitié dedans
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
        if (overT > 0.8) { if (window.Garage && window.Garage.toucheBouton(x, y, api.W, api.H)) window.FlappoOuvrir('garage', 'bateau'); else reset(); }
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

  A.register({ id: 'bateau', name: 'Bird Boat', icon: 'bateau', desc: 'Pilote ton bateau sur les vagues', hasBest: true, create: create });
})();
