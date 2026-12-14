/* Codes cadeaux : le formulaire « entre ton code », utilisé par la page codes.html et par le jeu.
 * Le serveur vérifie tout (compte, code, nombre d'utilisations) : ici on envoie et on affiche.
 */
(function () {
  'use strict';

  const A = window.ARCADE;

  function el(tag, cls, texte) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texte !== undefined) e.textContent = texte;
    return e;
  }

  // Met le code en forme pendant la frappe : FLAP-XXXX-XXXX
  function miseEnForme(v) {
    const brut = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    if (brut.indexOf('FLAP') !== 0) return brut;
    return [brut.slice(0, 4), brut.slice(4, 8), brut.slice(8, 12)].filter(Boolean).join('-');
  }

  // L'image de la récompense : le skin dessiné, sinon un gros symbole
  function apercu(r) {
    const cadre = el('div', 'code-apercu');
    const parts = String(r.valeur || '').split(':');
    if (r.type === 'cosmetique' && parts[0] === 'bird' && A && A.util) {
      const oiseau = A.BIRDS.find((b) => b.id === parts[1]);
      if (oiseau) {
        const cv = el('canvas');
        cv.width = 280;
        cv.height = 220;
        const g = cv.getContext('2d');
        const debut = performance.now();
        const dessiner = (ms) => {
          if (ms - debut > 500 && !cv.isConnected) return;      // la fenêtre est fermée : on arrête
          const t = (ms - debut) / 1000;
          const saut = Math.sin(t * 4);
          g.clearRect(0, 0, cv.width, cv.height);
          A.util.drawBird(g, {
            x: 140, y: 122 + saut * 8, r: 48, bird: oiseau, acc: 'aucun', flap: Math.sin(t * 14), t: t, vy: Math.cos(t * 4) * 320
          });
          requestAnimationFrame(dessiner);
        };
        requestAnimationFrame(dessiner);
        cadre.appendChild(cv);
        cadre.appendChild(el('b', '', oiseau.name));
        return cadre;
      }
    }
    const symboles = { argent: '💰', trophees: '🏆', x2_argent: '⚡', x2_trophees: '🏆', cosmetique: '🎁' };
    cadre.appendChild(el('div', 'code-symbole', symboles[r.type] || '🎁'));
    return cadre;
  }

  // zone : où dessiner. envoyer(code) : renvoie { status, data }. apres(reponse) : après un code accepté.
  function monter(zone, o) {
    zone.textContent = '';
    const boite = el('div', 'code-boite');
    boite.appendChild(el('p', 'code-aide', 'Entre un code cadeau : argent, skins, trophées ou boosts × 2.'));
    const champ = el('input', 'code-champ');
    champ.type = 'text';
    champ.setAttribute('placeholder', 'FLAP-XXXX-XXXX');
    champ.setAttribute('autocomplete', 'off');
    champ.setAttribute('autocapitalize', 'characters');
    champ.setAttribute('spellcheck', 'false');
    champ.setAttribute('maxlength', '20');
    champ.setAttribute('aria-label', 'Code cadeau');
    const go = el('button', 'code-go', 'DÉBLOQUER');
    go.type = 'button';
    const sortie = el('div', 'code-sortie');
    sortie.setAttribute('aria-live', 'polite');

    champ.addEventListener('input', () => { champ.value = miseEnForme(champ.value); });
    const valider = async () => {
      const code = champ.value.trim();
      sortie.textContent = '';
      if (code.length < 8) { sortie.appendChild(el('p', 'code-msg bad', 'Écris le code en entier.')); return; }
      go.disabled = true;
      go.textContent = 'VÉRIFICATION…';
      const r = await o.envoyer(code);
      go.disabled = false;
      go.textContent = 'DÉBLOQUER';
      if (r.status !== 200) {
        sortie.appendChild(el('p', 'code-msg bad', (r.data && r.data.erreur) || 'Impossible pour l’instant.'));
        champ.classList.remove('secoue');
        void champ.offsetWidth;
        champ.classList.add('secoue');
        return;
      }
      champ.value = '';
      sortie.appendChild(apercu(r.data));
      sortie.appendChild(el('p', 'code-msg', r.data.message));
      if (o.apres) await o.apres(r.data, sortie);
    };
    go.addEventListener('click', valider);
    champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') valider(); });

    boite.appendChild(champ);
    boite.appendChild(go);
    boite.appendChild(sortie);
    zone.appendChild(boite);
  }

  window.FlappoCodes = { monter: monter };
})();
