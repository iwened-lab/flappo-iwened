/* Statistiques anonymes : pour savoir si les joueurs reviennent et quels jeux plaisent.
 * Ce qui part : un identifiant tiré au hasard (gardé sur cet appareil, jamais relié à un compte), le nombre de parties par jeu,
 * si on a déjà un compte (oui ou non) et si le jeu est ouvert depuis l'écran d'accueil du téléphone. Jamais de pseudo, jamais d'adresse.
 * Le joueur peut tout couper avec la case « Statistiques anonymes » de l'accueil.
 */
(function () {
  'use strict';

  const CLE = 'stats.vid', OFF = 'stats.off';
  let parties = {};
  let attente = false;
  let envoye = false;

  const actif = () => {
    try { return localStorage.getItem(OFF) !== '1'; } catch (e) { return true; }
  };
  function aleatoire(n) {
    const o = new Uint8Array(n);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(o);
    else for (let i = 0; i < n; i++) o[i] = Math.floor(Math.random() * 256);
    return Array.from(o).map((x) => (x % 36).toString(36)).join('');
  }
  function vid() {
    let v = '';
    try { v = localStorage.getItem(CLE) || ''; } catch (e) { return ''; }
    if (!/^[a-z0-9]{16,40}$/.test(v)) {
      v = aleatoire(24);
      try { localStorage.setItem(CLE, v); } catch (e) { return ''; }
    }
    return v;
  }
  const base = () => (window.FlappoCompte && window.FlappoCompte.adresse ? window.FlappoCompte.adresse() : (window.FLAPPO_API || '')).replace(/\/+$/, '');

  function envoyer() {
    if (!actif() || (!attente && envoye)) return;
    const v = vid();
    const url = base();
    if (!v || !url) return;
    const corps = {
      vid: v,
      parties: parties,
      compte: !!(window.FlappoCompte && window.FlappoCompte.connecte()),
      ecran: !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true
    };
    parties = {};
    attente = false;
    envoye = true;
    // texte simple : pas de demande préalable au serveur, et la requête part même si la page se ferme
    try {
      fetch(url + '/api/stats', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(corps), keepalive: true, credentials: 'omit' }).catch(() => {});
    } catch (e) { /* ignoré */ }
  }

  function partie(jeu) {
    if (!actif()) return;
    parties[jeu] = (parties[jeu] || 0) + 1;
    attente = true;
  }

  // Un premier envoi peu après l'ouverture, puis quand la page se cache et toutes les 2 minutes s'il y a du nouveau
  setTimeout(envoyer, 4000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') envoyer(); });
  window.addEventListener('pagehide', envoyer);
  setInterval(() => { if (attente && !document.hidden) envoyer(); }, 120000);

  window.Stats = {
    partie: partie,
    actif: actif,
    regler: (oui) => {
      try {
        if (oui) localStorage.removeItem(OFF); else localStorage.setItem(OFF, '1');
      } catch (e) { /* stockage bloqué */ }
    }
  };
})();
