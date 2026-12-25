/* Flappo Iwened : le Flappy Bird d'IWENED, en version dessin animé */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util, INK = A.INK, LW = A.LW;

  const GRAV = 980;          // gravité (unités/s²)
  const FLAP = 340;          // impulsion du saut (unités/s)
  const MAX_FALL = 720;      // vitesse de chute maximale
  const BODY_R = 17;         // rayon affiché de l'oiseau
  const HIT_R = 11;          // rayon de collision (plus petit que l'image : plus juste)
  const PIPE_W = 76;
  const CAP_H = 32;          // hauteur du bouchon
  const CAP_E = 9;           // débord du bouchon
  // Niveaux de difficulté (jauge de l'accueil) : ouverture, distance entre les tuyaux, vitesse
  const LEVELS = [
    { id: 'facile', name: 'Facile', gap: 240, spacing: 420, base: 130, ramp: 2 },
    { id: 'moyen', name: 'Moyen', gap: 210, spacing: 380, base: 160, ramp: 2.5 },
    { id: 'dur', name: 'Dur', gap: 186, spacing: 350, base: 180, ramp: 3 },
    { id: 'extreme', name: 'Extrêmement dur', gap: 166, spacing: 330, base: 200, ramp: 3.5 }
  ];
  const GROUND_H = 96;
  const READY = 0, PLAY = 1, DEAD = 2;

  function rectHit(cx, cy, r, x0, y0, x1, y1) {
    const nx = Math.max(x0, Math.min(cx, x1));
    const ny = Math.max(y0, Math.min(cy, y1));
    const dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy < r * r;
  }

  // Défilement sans couture : l'image est collée deux fois côte à côte
  function tile(g, L, scroll, y) {
    const w = L.w;
    const ox = -(scroll % w);
    U.drawLayer(g, L, ox, y);
    U.drawLayer(g, L, ox + w, y);
  }

  // ---------- La grande fête des 100 et des 1000 points ----------
  const PALIERS = {
    100: { duree: 3.4, texte: '100 !', dessous: 'INCROYABLE !', teintes: ['#ffd43b', '#ff9f1c', '#ffffff'], feux: 0.3, son: 4 },
    1000: { duree: 6, texte: '1000 !!!', dessous: 'LÉGENDE ABSOLUE !', teintes: ['#ff5d5d', '#ff9f1c', '#ffd43b', '#6ddc8a', '#4cc9f0', '#b388ff'], feux: 0.14, son: 6 }
  };

  // Un générateur « au hasard » qui redonne toujours la même suite pour la même graine (défi du jour)
  function graineRng(s) {
    let a = s >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Les médailles de fin de partie
  const MEDAILLES = [[100, '💎 Médaille de platine'], [50, '🥇 Médaille d’or'], [25, '🥈 Médaille d’argent'], [10, '🥉 Médaille de bronze']];

  // defi : le défi du jour (mêmes tuyaux pour tous, toujours en Dur, son propre score)
  function create(api, opts) {
    const defi = !!(opts && opts.defi);
    let rng = Math.random;
    let gagne = 0, objectif = '';                         // pièces gagnées pendant la partie, et le prochain achat (fin de partie)
    let state, bird, pipes, score, best, dist, particles, shake, pop, deadT, t, sparkT, newRecord;
    let palier = null;                                    // { p, t, feu, bouts } pendant la célébration
    let scrollC, scrollH, scrollG;
    let cfg = LEVELS[2];                                  // réglages du niveau choisi (Dur par défaut)

    const birdX = () => Math.max(96, api.W * 0.22);
    const groundY = () => api.H - GROUND_H;
    const speed = () => cfg.base + Math.min(score, 40) * cfg.ramp;   // un peu plus rapide à mesure du score

    let debutPartie = Date.now();
    function reset() {
      cfg = defi ? LEVELS[2] : (LEVELS[api.difficulty()] || LEVELS[2]);
      rng = defi ? graineRng((window.Defi.graine() * 2654435761) >>> 0) : Math.random;
      gagne = 0;
      objectif = '';
      if (defi) window.Defi.effacer();
      state = READY;
      bird = { y: api.H * 0.42, vy: 0 };
      pipes = [];
      score = 0;
      dist = 0;
      particles = [];
      shake = 0;
      pop = 0;
      deadT = 0;
      t = 0;
      sparkT = 0;
      newRecord = false;
      palier = null;
      scrollC = 0;
      scrollH = 0;
      scrollG = 0;
      best = defi ? window.Defi.meilleur() : api.getBest('flappo');
      style = api.anim();
      effets.vider();
    }

    // Cheveux (skin Renan) : un ressort qui suit la vitesse de l'oiseau avec un peu de retard, et rebondit à chaque saut
    let cheveux = 0, cheveuxV = 0;
    function bougerCheveux(dt) {
      const vise = Math.max(-1.2, Math.min(1.2, (state === PLAY || state === DEAD ? bird.vy : Math.cos(t * 3.5) * 110) / 420));
      cheveuxV += ((vise - cheveux) * 170 - cheveuxV * 11) * Math.min(dt, 0.033);
      cheveux += cheveuxV * Math.min(dt, 0.033);
    }
    // Animations achetées avec des gemmes (« Mon style ») : traînée, saut, chute. Rien en mode léger.
    const effets = window.Effets.creer();
    let style = { trainee: '', saut: '', chute: '', aura: true, secousse: true };
    function flap() {
      bird.vy = -FLAP;
      cheveuxV -= 5;
      if (!api.lowPower()) effets.saut(birdX(), bird.y, style.saut, api.choice().bird.body);
    }

    function tap() {
      if (state === READY) { state = PLAY; debutPartie = Date.now(); flap(); }
      else if (state === PLAY) { flap(); }
      else if (state === DEAD && deadT > 0.8) { reset(); state = PLAY; debutPartie = Date.now(); flap(); }
    }

    function spawn() {
      const minTop = 100, maxTop = groundY() - cfg.gap - 100;
      pipes.push({ x: api.W + 40, gy: minTop + rng() * (maxTop - minTop), passed: false });
    }

    function burst(x, y, n, color) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 90 + Math.random() * 240;
        particles.push({
          x: x, y: y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 140,
          r: 3 + Math.random() * 3,
          life: 0.55 + Math.random() * 0.45,
          c: Math.random() < 0.6 ? color : '#ffffff'
        });
      }
    }

    function pipeHit(p) {
      const bx = birdX(), gy = groundY();
      const x0 = p.x, x1 = p.x + PIPE_W;
      const c0 = p.x - CAP_E, c1 = p.x + PIPE_W + CAP_E;
      const top = p.gy, bot = p.gy + cfg.gap;
      return rectHit(bx, bird.y, HIT_R, x0, 0, x1, top - CAP_H) ||
             rectHit(bx, bird.y, HIT_R, c0, top - CAP_H, c1, top) ||
             rectHit(bx, bird.y, HIT_R, c0, bot, c1, bot + CAP_H) ||
             rectHit(bx, bird.y, HIT_R, x0, bot + CAP_H, x1, gy);
    }

    function die() {
      if (state === DEAD) return;
      // le score et la durée partent avec la partie : le serveur s'en sert pour le concours de l'Admin Abuse
      const dureeS = Math.round((Date.now() - debutPartie) / 1000);
      if (defi) {
        window.Quetes.partie('defi');
      } else {
        window.Quetes.partie('flappo', { score: score, duree: dureeS });
        if (window.Evenement && window.Evenement.score) window.Evenement.score(score);
      }
      window.Quetes.compteur('tuyaux', score);
      state = DEAD;
      deadT = 0;
      shake = 1;
      bird.vy = -230;
      if (score > best) {
        best = score;
        if (!defi) api.setBest('flappo', best);
        newRecord = score > 0;
      }
      if (defi) window.Defi.fin(score, dureeS);
      objectif = api.objectif ? api.objectif() : '';
      burst(birdX(), bird.y, api.lowPower() ? 6 : 20, api.choice().bird.body);
      if (!api.lowPower()) effets.chute(birdX(), bird.y, style.chute);
    }

    function celebrer(p) {
      palier = { p: p, t: 0, feu: 0, bouts: [] };
      pop = 1;
      Sound.fanfare(p.son);
      // une pluie de confettis dès le départ
      const n = api.lowPower() ? 0 : p.son * 20;
      for (let i = 0; i < n; i++) {
        palier.bouts.push({ x: Math.random() * api.W, y: -Math.random() * api.H * 0.7, vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 190,
          g: 0, r: 4 + Math.random() * 4, vie: p.duree, c: p.teintes[i % p.teintes.length], confetti: true });
      }
    }
    // un feu d'artifice en haut de l'écran, loin de l'oiseau
    function artifice() {
      const x = api.W * (0.12 + Math.random() * 0.76), y = api.H * (0.1 + Math.random() * 0.3);
      const c = palier.p.teintes[Math.floor(Math.random() * palier.p.teintes.length)];
      for (let i = 0; i < 26; i++) {
        const a = i * Math.PI * 2 / 26, s = 90 + Math.random() * 150;
        palier.bouts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 170, r: 2.5 + Math.random() * 2.5, vie: 0.8 + Math.random() * 0.5, c: c });
      }
    }
    function avancerPalier(dt) {
      if (!palier) return;
      palier.t += dt;
      palier.feu -= dt;
      if (palier.feu <= 0 && palier.t < palier.p.duree - 1 && !api.lowPower()) { palier.feu = palier.p.feux; artifice(); }
      for (const q of palier.bouts) {
        q.vy += q.g * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.vie -= dt;
      }
      palier.bouts = palier.bouts.filter((q) => q.vie > 0 && q.y < api.H);
      if (palier.t >= palier.p.duree) palier = null;
    }
    // Derrière les tuyaux : de grands rayons de fête
    function fondPalier(g, W) {
      if (!palier || api.lowPower()) return;
      const force = Math.min(1, palier.t * 3, (palier.p.duree - palier.t) * 1.5);
      g.save();
      g.translate(W / 2, 110);
      g.rotate(palier.t * 0.6);
      g.globalAlpha = 0.28 * Math.max(0, force);
      const rayon = Math.hypot(W, api.H), n = 16;
      for (let i = 0; i < n; i++) {
        g.fillStyle = palier.p.teintes[i % palier.p.teintes.length];
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, rayon, i * Math.PI * 2 / n, (i + 0.5) * Math.PI * 2 / n);
        g.fill();
      }
      g.restore();
    }
    // Devant : feux d'artifice, confettis et le grand nombre (en transparence, on voit toujours les tuyaux)
    function dessusPalier(g, W) {
      if (!palier) return;
      for (const q of palier.bouts) {
        g.globalAlpha = Math.max(0, Math.min(0.9, q.vie * 1.6));
        g.fillStyle = q.c;
        if (q.confetti) g.fillRect(q.x, q.y, q.r * 1.3, q.r * (0.4 + Math.abs(Math.sin(palier.t * 6 + q.r * 5))));
        else {
          g.beginPath();
          g.arc(q.x, q.y, q.r, 0, Math.PI * 2);
          g.fill();
        }
      }
      const force = Math.max(0, Math.min(1, palier.t * 5, (palier.p.duree - palier.t) * 1.5));
      const zoom = palier.t < 0.45 ? 0.3 + 0.7 * (palier.t / 0.45) + Math.sin(palier.t / 0.45 * Math.PI) * 0.45 : 1 + Math.sin(palier.t * 7) * 0.04;
      // en grand une seconde, puis plus petit et transparent pour laisser voir les tuyaux
      const range = Math.max(0, Math.min(1, (palier.t - 1.1) * 3));
      const taille = Math.min(1, W / 420) * (1 - 0.45 * range);
      g.save();
      g.globalAlpha = (0.9 - 0.3 * range) * force;
      g.translate(W / 2, 214 - 34 * range);
      g.scale(zoom * taille, zoom * taille);
      U.label(g, palier.p.texte, 0, 0, 104, palier.p.teintes[Math.floor(palier.t * 8) % palier.p.teintes.length]);
      U.label(g, palier.p.dessous, 0, 72, 34, '#ffffff');
      g.restore();
      g.globalAlpha = 1;
    }

    function update(dt) {
      t += dt;
      bougerCheveux(dt);
      avancerPalier(dt);
      if (shake > 0) shake = Math.max(0, shake - dt * 3);
      if (pop > 0) pop = Math.max(0, pop - dt * 4);
      const gy = groundY();

      if (state === READY) {
        bird.y = api.H * 0.42 + Math.sin(t * 3.5) * 12;
        scrollG += 60 * dt;
        scrollH += 12 * dt;
        scrollC += 12 * dt;
      } else if (state === PLAY) {
        const v = speed();
        scrollG += v * dt;
        scrollH += v * 0.3 * dt;
        scrollC += v * 0.12 * dt;

        bird.vy = Math.min(bird.vy + GRAV * dt, MAX_FALL);
        bird.y += bird.vy * dt;
        if (bird.y < BODY_R) { bird.y = BODY_R; if (bird.vy < 0) bird.vy = 0; }

        dist += v * dt;
        if (dist >= cfg.spacing) { dist -= cfg.spacing; spawn(); }

        const bx = birdX();
        for (const p of pipes) {
          p.x -= v * dt;
          if (!p.passed && p.x + PIPE_W < bx) {
            p.passed = true;
            score++;
            pop = 1;
            gagne += api.earn(1);          // 1 point = 1 Flappo Money
            if (PALIERS[score]) celebrer(PALIERS[score]);
            if (window.Succes && (score === 10 || score === 25 || score === 50 || score === 100 || score === 200)) window.Succes.score(score);
          }
        }
        while (pipes.length && pipes[0].x + PIPE_W + CAP_E < -4) pipes.shift();

        // Traînée d'étincelles pour le pigeon doré
        if (api.choice().bird.metal && !api.lowPower()) {
          sparkT -= dt;
          if (sparkT <= 0) {
            sparkT = 0.05;
            particles.push({
              x: bx - 14, y: bird.y + (Math.random() - 0.5) * 14,
              vx: -80 - Math.random() * 50, vy: (Math.random() - 0.5) * 40,
              r: 2.5 + Math.random() * 2, life: 0.45, c: '#fff1a8'
            });
          }
        }

        for (const p of pipes) {
          if (pipeHit(p)) { die(); break; }
        }
        if (state === PLAY && bird.y + BODY_R >= gy) die();
      } else {
        // Mort : l'oiseau tombe jusqu'au sol
        bird.vy = Math.min(bird.vy + GRAV * dt, MAX_FALL);
        bird.y += bird.vy * dt;
        if (bird.y + BODY_R >= gy) { bird.y = gy - BODY_R; bird.vy = 0; }
        deadT += dt;
      }

      if (state === PLAY && !api.lowPower()) effets.trainee(birdX() - 14, bird.y, dt, style.trainee);
      effets.update(dt);

      for (const q of particles) {
        q.vy += 1000 * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.life -= dt;
      }
      particles = particles.filter((q) => q.life > 0);
    }

    function drawPipes(g, ch, low, time) {
      const gy = groundY(), p = ch.pipe;
      const shiny = !low && (p.r === 'superrare' || p.r === 'ultra' || p.r === 'intergalactique');
      for (const q of pipes) {
        const x = q.x, top = q.gy, bot = q.gy + cfg.gap;
        U.drawTube(g, x, 0, PIPE_W, top - CAP_H, p, low);
        U.drawCap(g, x - CAP_E, top - CAP_H, PIPE_W + CAP_E * 2, CAP_H, p, low);
        U.drawCap(g, x - CAP_E, bot, PIPE_W + CAP_E * 2, CAP_H, p, low);
        U.drawTube(g, x, bot + CAP_H, PIPE_W, gy - (bot + CAP_H), p, low);
        // les tuyaux superrare et ultra ont un reflet qui glisse
        if (shiny) {
          U.shine(g, x, 0, PIPE_W, top - CAP_H, time);
          U.shine(g, x, bot + CAP_H, PIPE_W, gy - (bot + CAP_H), time);
        }
      }
    }

    function drawGround(g, L) {
      U.drawGround(g, L, groundY(), api.W, scrollG);
    }

    function drawParticles(g) {
      for (const q of particles) {
        g.globalAlpha = Math.min(1, q.life * 2);
        g.fillStyle = q.c;
        g.beginPath();
        g.arc(q.x, q.y, q.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }

    function draw(g, time) {
      const W = api.W, H = api.H, gy = groundY();
      const ch = api.choice(), low = api.lowPower();
      const L = U.backdrop(W, H, ch.bg);

      g.save();
      if (shake > 0 && style.secousse) {
        const k = shake * 10;
        g.translate((Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
      }
      U.drawLayer(g, L.far, 0, 0);
      if (!low && ch.bg.clouds !== false) tile(g, L.clouds, scrollC, 0);
      tile(g, L.hills, scrollH, gy - 220);
      // Noël ou Halloween : ce qui tombe du ciel reste derrière les tuyaux et l'oiseau
      if (!low) window.Fete.dessiner(g, W, gy, time);
      fondPalier(g, W);
      drawPipes(g, ch, low, time);
      drawGround(g, L);
      // la fête des 100 et des 1000 points : devant les tuyaux, mais derrière l'oiseau (on le voit toujours)
      if (state !== DEAD) dessusPalier(g, W);

      // la traînée passe derrière l'oiseau
      if (!low) effets.derriere(g);

      // Le pigeon
      const dead = state === DEAD;
      U.drawBird(g, {
        sansAura: !style.aura,
        enJeu: true,
        x: birdX(),
        y: bird.y,
        r: BODY_R,
        rot: state === READY ? 0 : Math.max(-0.5, Math.min(1.25, bird.vy / 520)),
        bird: ch.bird,
        acc: ch.acc.id,
        flap: dead ? 0 : Math.sin(time * 24),
        hair: cheveux,
        dead: dead,
        fete: true,                // le tout petit chapeau de fête par-dessus l'accessoire
        t: low ? 0 : time          // le temps fait tourner les étincelles des raretés
      });
      // les étoiles de niveau de l'oiseau, puis les effets de la chute
      if (!dead) window.Effets.niveau(g, birdX(), bird.y, BODY_R, api.niveau(ch.bird.id), low ? 0 : time);
      if (!low) effets.devant(g);
      drawParticles(g);
      g.restore();

      drawUI(g, time, W, H);
    }

    function drawUI(g, time, W, H) {
      // Le solde et le boost ×2 sont dans la pastille du haut, commune à tous les jeux (app.js)

      if (state === PLAY) {
        const k = 1 + pop * 0.22;
        g.save();
        g.translate(W / 2, 110);
        g.scale(k, k);
        U.label(g, String(score), 0, 0, 84, '#ffffff');
        g.restore();
      }

      if (state === READY) {
        // Le logo est déjà en haut de l'écran : ici, seulement l'invitation
        g.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(time * 3));
        U.label(g, 'Touche pour voler', W / 2, H * 0.42 + 92, 26, '#ffffff');
        g.globalAlpha = 1;
      }

      if (state === DEAD && deadT > 0.3) {
        const a = Math.min(1, (deadT - 0.3) * 4);
        const slide = (1 - a) * 40;
        const cy = H * 0.42 + 10 + slide;
        g.globalAlpha = a;
        U.card(g, W / 2, cy, 330, 392);
        const res = defi ? window.Defi.dernier() : null;
        if (defi) U.label(g, 'DÉFI DU JOUR', W / 2, cy - 142, 34, '#ff9f1c');
        else U.label(g, 'PERDU !', W / 2, cy - 142, 46, '#ff5d5d');
        U.text(g, 'SCORE', W / 2, cy - 98, 20, INK);
        U.label(g, String(score), W / 2, cy - 52, 56, '#ffffff');
        U.text(g, (defi ? 'Meilleur du jour : ' : 'Meilleur : ') + best, W / 2, cy - 4, 22, INK);
        // ce que cette partie a donné : le record, la médaille, les pièces, et le prochain achat
        let ligne = cy + 28;
        if (newRecord) { U.label(g, 'NOUVEAU RECORD !', W / 2, ligne, 20, '#ff9f1c'); ligne += 28; }
        if (defi && res) {
          if (!res.connecte) U.text(g, 'Connecte-toi pour le classement', W / 2, ligne, 15, INK);
          else if (res.attente) U.text(g, 'Envoi du score…', W / 2, ligne, 16, INK);
          else if (res.erreur) U.text(g, res.erreur, W / 2, ligne, 14, INK);
          else if (res.rang) U.label(g, 'Classement : n° ' + res.rang, W / 2, ligne, 20, '#ffffff');
          else U.text(g, 'Score envoyé', W / 2, ligne, 16, INK);
          ligne += 28;
          if (res.prime) { U.label(g, '+' + res.prime + ' Flappo Money de prime', W / 2, ligne, 17, '#ffd43b'); ligne += 26; }
        } else {
          const med = MEDAILLES.find((m) => score >= m[0]);
          if (med) { U.text(g, med[1], W / 2, ligne, 17, INK); ligne += 26; }
        }
        if (gagne > 0) { U.label(g, '+' + gagne + ' Flappo Money', W / 2, ligne, 18, '#ffd43b'); ligne += 26; }
        if (objectif) U.text(g, objectif, W / 2, ligne, 14, INK);
        if (deadT > 0.8) {
          const pulse = 1 + Math.sin(time * 5) * 0.03;
          g.save();
          g.translate(W / 2, cy + 158);
          g.scale(pulse, pulse);
          U.button(g, 0, 0, 200, 52, 'REJOUER');
          g.restore();
        }
        g.globalAlpha = 1;
      }
    }

    function onDown() { tap(); }

    function onKey(key, isDown) {
      if (!isDown) return;
      if (key === ' ' || key === 'Enter' || key === 'ArrowUp' || key === 'w' || key === 'W' || key === 'z' || key === 'Z') tap();
    }

    return { reset: reset, update: update, draw: draw, onDown: onDown, onKey: onKey, joue: () => state === PLAY };
  }

  // Les niveaux de difficulté, lus par l'accueil (jauge)
  A.difficulties = LEVELS;

  A.register({
    id: 'flappo',
    name: 'Flappo',
    icon: 'bird',
    desc: 'Le jeu principal',
    hasBest: true,
    create: (api) => create(api)
  });
  // Le défi du jour : lancé depuis sa carte de l'accueil (pas dans la liste des jeux)
  A.register({
    id: 'defi',
    name: 'Défi du jour',
    icon: 'trophy',
    desc: 'Les mêmes tuyaux pour tout le monde, une fois par jour',
    hasBest: false,
    create: (api) => create(api, { defi: true })
  });
})();
