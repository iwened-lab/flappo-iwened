// Admin Abuse : l'événement du samedi soir (18 h à 22 h, heure de Paris), ou lancé à la main par l'équipe.
// Chances × 4 à la roue pendant l'événement. Le serveur donne les dates (il est la référence) ;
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

  // Le facteur de chance de la roue : × 4 pendant l'événement, × 1 sinon
  function facteur() {
    return actif() ? (info.chance || 1) : 1;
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
      el.textContent = 'Admin Abuse en cours' + lance + ' ! Chances × ' + info.chance +
        ' à la roue, jusqu’à ' + heure(info.fin) + ' · encore ' + duree(restant()) + '.';
    } else {
      el.textContent = 'Prochain Admin Abuse : ' + jourEtHeure(info.debut) + ' (heure de Paris), dans ' +
        duree(info.debut - maintenant()) + '. Chances × ' + info.chance + ' à la roue.';
    }
  }

  // Pendant un événement, ou juste avant : toutes les minutes ; sinon toutes les cinq minutes
  function intervalle() {
    if (!info) return 60000;
    const proche = actif() || info.debut - maintenant() < 15 * 60000;
    return proche ? 60000 : 300000;
  }

  // Les dates envoyées par le serveur (ici, ou avec la lecture en direct des cadeaux)
  function recevoir(donnees) {
    if (!donnees || typeof donnees.debut !== 'number') return;
    const avant = info ? actif() : null;
    info = donnees;
    if (typeof donnees.serveur === 'number') decalage = donnees.serveur - Date.now();
    dernier = maintenant();
    afficher();
    if (avant === null || avant === actif()) return;
    // il vient de commencer ou de finir : on le dit, et l'écran ouvert se met à jour
    if (actif() && window.Cadeaux) window.Cadeaux.evenement(info.chance || 1);
    if (window.FlappoJeu && window.FlappoJeu.actualiser) window.FlappoJeu.actualiser();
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

  // Toutes les 30 secondes : le texte se met à jour, et les dates sont redemandées au serveur selon l'intervalle
  setInterval(() => {
    if (info && maintenant() >= info.fin) charger();
    else if (info && maintenant() - dernier >= intervalle()) charger();
    afficher();
  }, 30000);

  // Quand l'onglet redevient visible, on se remet à l'heure tout de suite
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) charger();
  });

  window.Evenement = { actif: actif, facteur: facteur, restant: restant, info: () => info, rafraichir: charger, recevoir: recevoir };
  charger();
})();
