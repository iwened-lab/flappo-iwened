/* Effets du panneau admin : pluie de caractères, texte qui se tape, glitch.
 * Tout s'arrête quand le panneau se ferme (pas de calcul inutile en dehors).
 */
(function () {
  'use strict';

  const canvas = document.getElementById('admRain');
  const boot = document.getElementById('admBoot');
  const ctx = canvas ? canvas.getContext('2d') : null;
  const CARACTERES = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789ABCDEF<>/\\|=+*:.';
  const TAILLE = 16;                 // taille d'un caractère de la pluie, en pixels
  let colonnes = [];
  let actif = false;
  let image = 0;
  let dernier = 0;
  let frappe = 0;

  function dimensionner() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    colonnes = [];
    const n = Math.ceil(canvas.width / TAILLE);
    for (let i = 0; i < n; i++) colonnes.push(-Math.random() * (canvas.height / TAILLE));
  }

  function dessiner(t) {
    if (!actif) return;
    // environ 22 images par seconde : fluide, sans charger le téléphone
    if (t - dernier > 45) {
      dernier = t;
      ctx.fillStyle = 'rgba(2, 10, 6, 0.16)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = TAILLE + 'px Consolas, "Courier New", monospace';
      for (let i = 0; i < colonnes.length; i++) {
        const c = CARACTERES[Math.floor(Math.random() * CARACTERES.length)];
        const y = colonnes[i] * TAILLE;
        ctx.fillStyle = Math.random() < 0.06 ? '#e6fff1' : '#2dff7a';
        ctx.fillText(c, i * TAILLE, y);
        if (y > canvas.height && Math.random() > 0.975) colonnes[i] = 0;
        colonnes[i] += 1;
      }
    }
    image = requestAnimationFrame(dessiner);
  }

  function demarrerPluie() {
    if (!ctx || actif) return;
    actif = true;
    dimensionner();
    ctx.fillStyle = '#020a06';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    image = requestAnimationFrame(dessiner);
  }

  function arreterPluie() {
    actif = false;
    cancelAnimationFrame(image);
  }

  // Le texte d'accueil du panneau se tape lettre par lettre
  function taper(lignes) {
    if (!boot) return;
    clearTimeout(frappe);
    boot.classList.remove('fini');
    let l = 0;
    let c = 0;
    const suivant = () => {
      if (l >= lignes.length) {
        boot.textContent = lignes.join('\n');
        boot.classList.add('fini');
        return;
      }
      const texte = lignes[l];
      const avant = lignes.slice(0, l).join('\n') + (l ? '\n' : '');
      if (c <= texte.length) {
        boot.textContent = avant + texte.slice(0, c) + '█';
        c++;
        frappe = setTimeout(suivant, 14 + Math.random() * 20);
      } else {
        l++;
        c = 0;
        frappe = setTimeout(suivant, 140);
      }
    };
    suivant();
  }

  // Petit effet de bug à l'écran (changement d'onglet)
  function glitch(element) {
    if (!element) return;
    element.classList.remove('hk-glitch');
    void element.offsetWidth;          // relance l'animation CSS
    element.classList.add('hk-glitch');
  }

  window.addEventListener('resize', () => { if (actif) dimensionner(); });

  window.AdminFx = {
    // lignes : le texte d'accueil (tapé à l'ouverture)
    ouvrir: function (lignes) {
      demarrerPluie();
      taper(lignes || []);
    },
    fermer: function () {
      arreterPluie();
      clearTimeout(frappe);
    },
    glitch: glitch
  };
})();
