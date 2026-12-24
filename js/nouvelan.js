/* Minuit du Nouvel An : un compte à rebours, puis « BONNE ANNÉE » en grand avec des confettis.
 * Ceux qui étaient connectés juste avant minuit reçoivent le skin exclusif du Fêtard (le serveur vérifie tout).
 * Le moment est donné par le serveur (evenement.moment) ; l'heure vient de l'horloge du serveur, pas de celle du PC.
 */
(function () {
  'use strict';

  let present = false, envoi = 0, vuAvant = false, fait = false, compteur = null;

  const connecte = () => !!(window.FlappoCompte && window.FlappoCompte.connecte());
  function el(tag, classe, texte) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    return e;
  }

  // Le serveur note qu'on est là, dans les dernières minutes avant minuit
  async function signalerPresence() {
    envoi = Date.now();
    try {
      const r = await window.FlappoCompte.api('POST', '/api/nouvelan/present', {});
      if (r.status === 200) present = true;
    } catch (e) { /* on réessaie dans quelques secondes */ }
  }
  async function reclamer() {
    try {
      const r = await window.FlappoCompte.api('POST', '/api/nouvelan/reclamer', {});
      if (r.status === 200 && window.FlappoCompte.recompenses) await window.FlappoCompte.recompenses();
    } catch (e) { /* le skin pourra être redemandé dans les minutes qui suivent */ }
  }

  function afficherCompteur(n) {
    if (!compteur) {
      compteur = el('div', 'na-compteur');
      compteur.setAttribute('aria-live', 'polite');
      document.body.appendChild(compteur);
    }
    if (compteur.dataset.n !== String(n)) {
      compteur.dataset.n = String(n);
      compteur.textContent = String(n);
      compteur.classList.remove('bat');
      void compteur.offsetWidth;
      compteur.classList.add('bat');
    }
  }
  function effacerCompteur() {
    if (compteur) { compteur.remove(); compteur = null; }
  }

  const COULEURS = ['#ff5cc8', '#ffd23f', '#22d3ee', '#7c3aed', '#34d399', '#ff9f1c', '#ffffff'];
  function confettis(fond) {
    if (window.ARCADE && window.ARCADE.util && window.ARCADE.util.motion === false) return;
    const cv = el('canvas', 'na-confettis');
    cv.width = window.innerWidth;
    cv.height = window.innerHeight;
    fond.appendChild(cv);
    const g = cv.getContext('2d');
    const bouts = [];
    for (let i = 0; i < 180; i++) {
      bouts.push({ x: Math.random() * cv.width, y: -Math.random() * cv.height, vy: 120 + Math.random() * 260, vx: (Math.random() - 0.5) * 90,
        w: 6 + Math.random() * 8, h: 3 + Math.random() * 5, a: Math.random() * 6.3, va: (Math.random() - 0.5) * 9, c: COULEURS[i % COULEURS.length] });
    }
    let avant = performance.now();
    const peindre = (ms) => {
      if (!fond.isConnected) return;
      const dt = Math.min(0.05, (ms - avant) / 1000);
      avant = ms;
      g.clearRect(0, 0, cv.width, cv.height);
      for (const b of bouts) {
        b.y += b.vy * dt;
        b.x += b.vx * dt + Math.sin(b.a) * 0.6;
        b.a += b.va * dt;
        if (b.y > cv.height + 20) { b.y = -20; b.x = Math.random() * cv.width; }
        g.save();
        g.translate(b.x, b.y);
        g.rotate(b.a);
        g.fillStyle = b.c;
        g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        g.restore();
      }
      requestAnimationFrame(peindre);
    };
    requestAnimationFrame(peindre);
  }

  function celebrer(m) {
    const fond = el('div', 'na-fond');
    fond.setAttribute('role', 'status');
    confettis(fond);
    const boite = el('div', 'na-boite');
    boite.appendChild(el('div', 'na-titre', m.texte));
    let phrase = 'Bonne année à toute la communauté !';
    if (!connecte()) phrase = 'Connecte-toi juste avant minuit l’an prochain pour gagner le skin du Fêtard !';
    else if (present) phrase = 'Tu étais là à minuit : le skin exclusif du ' + (m.nom || 'Fêtard') + ' est pour toi !';
    boite.appendChild(el('p', 'na-sous', phrase));
    fond.appendChild(boite);
    document.body.appendChild(fond);
    const fermer = () => fond.remove();
    fond.addEventListener('click', fermer);
    setTimeout(fermer, 10000);
    // le skin arrive quelques secondes plus tard, pour laisser le temps de lire « Bonne année »
    if (connecte() && present) setTimeout(reclamer, 4500);
  }

  function tick() {
    const E = window.Evenement;
    const m = E && E.moment && E.moment();
    if (!m || !E.maintenant) { effacerCompteur(); return; }
    const reste = m.minuit - E.maintenant();
    if (reste > 0) {
      vuAvant = true;
      // dans les 4 dernières minutes : le serveur note qu'on est là (on réessaie toutes les 5 s si besoin)
      if (connecte() && !present && reste <= 240000 && Date.now() - envoi > 5000) signalerPresence();
      if (reste <= 10000) afficherCompteur(Math.ceil(reste / 1000)); else effacerCompteur();
    } else {
      effacerCompteur();
      // seulement pour ceux qui ont vu arriver minuit sur cette page
      if (!fait && vuAvant && reste > -20000) { fait = true; celebrer(m); }
    }
  }
  setInterval(tick, 250);
  window.NouvelAn = { tick: tick };
})();
