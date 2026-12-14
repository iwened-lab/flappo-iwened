/* L'arrivée façon « hacker » : pluie de code, terminal qui s'écrit, barre de chargement, titre qui grésille.
 * Une fois par visite, passable d'un clic ou d'une touche. Coupée en mode léger ou si l'appareil demande
 * moins d'animations. Purement décorative : si quelque chose échoue, le jeu s'affiche normalement.
 */
(function () {
  'use strict';

  try {
    if (sessionStorage.getItem('intro.vue')) return;
    sessionStorage.setItem('intro.vue', '1');
    if (JSON.parse(localStorage.getItem('flappo.lowPower') || 'false')) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  } catch (e) { return; }

  const DUREE = 3600;                 // durée totale, en millisecondes
  const LIGNES = [
    [150, '> connexion au serveur Flappo', 'OK'],
    [600, '> chiffrement de la liaison', 'OK'],
    [1050, '> bouclier anti-VPN', 'ACTIF'],
    [1450, '> anti multi-comptes', 'ACTIF'],
    [1850, '> chargement des boucles de Renan', 'OK']
  ];
  const SIGNES = '01ABCDEF<>/\\{}[]#$%&*+=?FLAPPO';

  const fond = document.createElement('div');
  fond.className = 'intro';
  fond.setAttribute('role', 'presentation');
  const pluie = document.createElement('canvas');
  const boite = document.createElement('div');
  boite.className = 'intro-boite';
  const terminal = document.createElement('div');
  terminal.className = 'intro-terminal';
  const barre = document.createElement('div');
  barre.className = 'intro-barre';
  const plein = document.createElement('i');
  barre.appendChild(plein);
  const pourcent = document.createElement('div');
  pourcent.className = 'intro-pourcent';
  const titre = document.createElement('div');
  titre.className = 'intro-titre';
  titre.textContent = 'FLAPPO IWENED';
  titre.dataset.texte = 'FLAPPO IWENED';
  const passer = document.createElement('div');
  passer.className = 'intro-passer';
  passer.textContent = 'Touche l’écran pour passer';
  boite.appendChild(terminal);
  boite.appendChild(barre);
  boite.appendChild(pourcent);
  boite.appendChild(titre);
  fond.appendChild(pluie);
  fond.appendChild(boite);
  fond.appendChild(passer);
  document.body.appendChild(fond);

  const g = pluie.getContext('2d');
  const CASE = 16;
  let colonnes = [], fini = false;
  function taille() {
    pluie.width = window.innerWidth;
    pluie.height = window.innerHeight;
    colonnes = Array.from({ length: Math.ceil(pluie.width / CASE) }, () => Math.floor(Math.random() * (pluie.height / CASE + 20)) - 20);
    g.fillStyle = '#020806';
    g.fillRect(0, 0, pluie.width, pluie.height);
    for (let i = 0; i < 22; i++) pleuvoir();      // l'écran est déjà plein de code à la première image
  }
  function pleuvoir() {
    g.fillStyle = 'rgba(2, 8, 6, 0.11)';
    g.fillRect(0, 0, pluie.width, pluie.height);
    g.font = '15px ui-monospace, Consolas, monospace';
    colonnes.forEach((y, i) => {
      g.fillStyle = Math.random() < 0.06 ? '#d6ffe6' : '#1fdc6f';
      g.fillText(SIGNES[Math.floor(Math.random() * SIGNES.length)], i * CASE, y * CASE);
      colonnes[i] = y * CASE > pluie.height && Math.random() > 0.9 ? 0 : y + 1;
    });
  }
  taille();

  const lignes = LIGNES.map(([quand, texte, etat]) => {
    const l = document.createElement('div');
    const t = document.createElement('span');
    const b = document.createElement('b');
    l.appendChild(t);
    l.appendChild(b);
    terminal.appendChild(l);
    return { quand: quand, texte: texte, etat: etat, t: t, b: b };
  });

  function fermer() {
    if (fini) return;
    fini = true;
    fond.classList.add('sort');
    window.removeEventListener('keydown', fermer);
    setTimeout(() => fond.remove(), 420);
  }
  fond.addEventListener('pointerdown', fermer);
  window.addEventListener('keydown', fermer);

  const debut = performance.now();
  let dernierePluie = 0;
  function image(ms) {
    if (fini) return;
    const t = ms - debut;
    // la pluie de signes, à environ 25 images par seconde
    if (ms - dernierePluie > 40) {
      dernierePluie = ms;
      pleuvoir();
    }
    lignes.forEach((l) => {
      const n = Math.max(0, Math.min(l.texte.length, Math.floor((t - l.quand) / 9)));
      l.t.textContent = l.texte.slice(0, n);
      l.b.textContent = n >= l.texte.length && t > l.quand + l.texte.length * 9 + 80 ? ' [' + l.etat + ']' : '';
    });
    const part = Math.min(1, t / 2400);
    plein.style.width = Math.round(part * 100) + '%';
    pourcent.textContent = part < 1 ? 'Chargement ' + Math.round(part * 100) + ' %' : 'ACCÈS AUTORISÉ';
    if (t > 2450) fond.classList.add('titre');
    if (t > DUREE) { fermer(); return; }
    requestAnimationFrame(image);
  }
  requestAnimationFrame(image);
  // filet de sécurité : l'onglet en arrière-plan ne dessine pas, mais l'écran doit quand même se libérer
  setTimeout(fermer, DUREE + 800);
})();
