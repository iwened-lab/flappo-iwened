// Admin Abuse : l'événement du samedi soir (18 h à 22 h, heure de Paris), ou lancé à la main par l'équipe.
// Pendant l'événement : chance (roue et boîtes) et argent multipliés selon les réglages de l'admin, qui peut
// aussi afficher un message chez tout le monde. Le serveur donne les dates (il est la référence) ;
// le navigateur compare seulement à l'heure de l'appareil, corrigée par l'heure du serveur.
(function () {
  'use strict';

  let info = null;        // { nom, debut, fin, chance, force } : la fenêtre en cours, ou la prochaine
  let charge = false;     // un chargement est déjà en cours
  let dernier = 0;        // heure (ms, serveur) du dernier chargement réussi
  let decalage = 0;       // écart entre l'heure du serveur et celle de cet appareil (ms)

  // L'heure du serveur, et non celle du PC : changer l'horloge du PC ne change pas l'événement
  function maintenant() { return Date.now() + decalage; }

  function actif() {
    return !!info && maintenant() >= info.debut && maintenant() < info.fin;
  }

  // La chance de la roue pendant l'événement (réglée par l'admin), × 1 sinon
  function facteur() {
    return actif() ? (info.chance || 1) : 1;
  }
  // L'argent gagné en jouant est multiplié pendant l'événement, si l'admin l'a réglé
  function argent() {
    return actif() ? (info.argent || 1) : 1;
  }

  // Le message de l'admin : en grand à l'écran, une seule fois par message
  function annonce(message) {
    if (!message || !message.texte || !window.Cadeaux) return;
    let vu = null;
    try { vu = localStorage.getItem('annonce.vue'); } catch (e) { /* stockage bloqué */ }
    if (vu === String(message.numero)) return;
    try { localStorage.setItem('annonce.vue', String(message.numero)); } catch (e) { /* stockage bloqué */ }
    window.Cadeaux.banniere(message.texte, 'message', 8000);
  }

  // Le temps qui reste à l'événement en cours, en ms (0 si rien en cours)
  function restant() {
    return actif() ? Math.max(0, info.fin - maintenant()) : 0;
  }

  function duree(ms) {
    const min = Math.max(0, Math.round(ms / 60000));
    const j = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
    if (j > 0) return j + ' j ' + h + ' h';
    if (h > 0) return h + ' h ' + String(m).padStart(2, '0');
    return m + ' min';
  }

  function jourEtHeure(ms) {
    return new Date(ms).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
  }

  function heure(ms) {
    return new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
  }

  function afficher() {
    const el = document.getElementById('evenement');
    if (!el) return;
    if (!info) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.classList.toggle('on', actif());
    if (actif()) {
      const lance = info.force === 'lancer' ? ' (lancé par l’équipe)' : '';
      el.textContent = 'Admin Abuse en cours' + lance + ' ! Chances × ' + info.chance + ' à la roue et dans les boîtes' +
        (info.argent > 1 ? ', argent × ' + info.argent : '') + ', jusqu’à ' + heure(info.fin) + ' · encore ' + duree(restant()) + '.';
    } else {
      el.textContent = 'Prochain Admin Abuse : ' + jourEtHeure(info.debut) + ' (heure de Paris), dans ' +
        duree(info.debut - maintenant()) + '. Chances × ' + info.chance + ' à la roue et dans les boîtes.';
    }
  }

  // Les joueurs sans compte : on redemande souvent, pour voir vite les messages et les lancements.
  // (Les joueurs connectés reçoivent tout avec la lecture des cadeaux, toutes les quelques secondes.)
  function intervalle() {
    if (!info) return 60000;
    const proche = actif() || info.debut - maintenant() < 15 * 60000;
    return proche ? 20000 : 90000;
  }

  // Les dates envoyées par le serveur (ici, ou avec la lecture en direct des cadeaux)
  function recevoir(donnees) {
    if (!donnees || typeof donnees.debut !== 'number') return;
    const avant = info ? actif() : null;
    const reglages = facteur() + '/' + argent();
    info = donnees;
    if (typeof donnees.serveur === 'number') decalage = donnees.serveur - Date.now();
    dernier = maintenant();
    afficher();
    annonce(donnees.message);
    if (window.Fete && donnees.fete !== undefined) window.Fete.recevoir(donnees.fete);
    if (avant === null || (avant === actif() && reglages === facteur() + '/' + argent())) return;
    // il vient de commencer, de finir ou de changer : on le dit, et l'écran ouvert se met à jour
    if (actif() && !avant && window.Cadeaux) window.Cadeaux.evenement(info.chance || 1, info.argent || 1);
    if (window.FlappoJeu && window.FlappoJeu.actualiser) window.FlappoJeu.actualiser();
    if (window.Tresor) window.Tresor.rafraichir();
  }

  async function charger() {
    if (charge || !window.FlappoCompte || !window.FlappoCompte.publique) return;
    charge = true;
    try {
      const r = await window.FlappoCompte.publique('/api/evenement');
      if (r.status === 200) recevoir(r.data);
    } catch (e) {
      // pas de réseau : on garde ce qu'on a
    } finally {
      charge = false;
      afficher();
    }
  }

  // Toutes les 10 secondes : le texte se met à jour, et les dates sont redemandées au serveur selon l'intervalle
  setInterval(() => {
    if (document.hidden) return;
    if (!info || maintenant() >= info.fin || maintenant() - dernier >= intervalle()) charger();
    afficher();
  }, 10000);

  // Quand l'onglet redevient visible, on se remet à l'heure tout de suite
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) charger();
  });

  window.Evenement = { actif: actif, facteur: facteur, argent: argent, restant: restant, info: () => info, rafraichir: charger, recevoir: recevoir };
  charger();
})();
