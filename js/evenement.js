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
  let momentCourant = null;   // minuit du Nouvel An (donné par le serveur)
  let monScore = null;    // mon meilleur score à Flappo pendant le concours (donné par le serveur)

  // L'heure du serveur, et non celle du PC : changer l'horloge du PC ne change pas l'événement
  function maintenant() { return Date.now() + decalage; }

  function actif() {
    return !!info && maintenant() >= info.debut && maintenant() < info.fin;
  }

  // La phase en cours : un programme de l'admin (Noël…) change de multiplicateurs à des heures précises, comme minuit.
  // Le navigateur la choisit selon l'heure du serveur, pour passer à × 20 pile à l'heure même entre deux lectures.
  function phase() {
    if (!actif()) return null;
    const ps = info.phases;
    if (!ps || !ps.length) return info;
    const t = maintenant();
    let p = ps[0];
    for (const x of ps) if (x.debut <= t) p = x;
    return p;
  }
  // La chance de la roue et des boîtes pendant l'événement (réglée par l'admin), × 1 sinon
  function facteur() {
    const p = phase();
    return p ? (p.chance || 1) : 1;
  }
  // L'argent gagné en jouant est multiplié pendant l'événement, si l'admin l'a réglé
  function argent() {
    const p = phase();
    return p ? (p.argent || 1) : 1;
  }
  function trophees() {
    const p = phase();
    return p ? (p.trophees || 1) : 1;
  }
  function gemmes() {
    const p = phase();
    return p ? (p.gemmes || 1) : 1;
  }
  // « Tout × 20 » quand les quatre sont pareils, sinon chacun
  function resume(p) {
    const v = [p.chance || 1, p.argent || 1, p.trophees || 1, p.gemmes || 1];
    if (v.every((x) => x === v[0])) return 'tout × ' + v[0];
    return 'chance × ' + v[0] + ', argent × ' + v[1] + ', trophées × ' + v[2] + ', gemmes × ' + v[3];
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

  // Le concours au score : plus le meilleur score à Flappo est haut, plus la chance de gagner les skins à la fin est grande
  function phraseConcours() {
    const c = info && info.concours;
    if (!c || !c.skins || !actif()) return '';
    const noms = c.skins.map((k) => k.nom).join(' et ');
    if (monScore === null) return ' 🏆 Concours : gagne ' + noms + ' avec ton score à Flappo (tirage à la fin, connecte-toi pour jouer).';
    const pct = (k) => Math.min(k.max, Math.round(monScore * k.parPoint * 10) / 10);
    return ' 🏆 Ton meilleur score : ' + monScore + ' → ' + c.skins.map((k) => k.nom + ' ' + pct(k) + ' %').join(', ') + ' (tirage à la fin).';
  }
  // Minuit du Nouvel An : on prévient qu'il y a un skin exclusif pour ceux qui seront là
  function phraseMoment() {
    const m = momentCourant;
    if (!m || maintenant() >= m.minuit) return '';
    return ' 🎆 À minuit : sois connecté pour gagner le skin exclusif du ' + (m.nom || 'Fêtard') + ' !';
  }
  function nouveauScore(n) {
    if (monScore === null || !(info && info.concours)) return;
    if (n > monScore) { monScore = n; afficher(); }
  }
  const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  // Le bandeau : une ligne, et le détail qui s'ouvre quand on le touche
  function ligne(el, court, detail) {
    el.textContent = '';
    const a = document.createElement('b');
    a.className = 'evt-court';
    a.textContent = court;
    const b = document.createElement('span');
    b.className = 'evt-detail';
    b.textContent = detail;
    el.append(a, b);
    if (!el.dataset.pret) {
      el.dataset.pret = '1';
      el.addEventListener('click', () => el.classList.toggle('ouvert'));
    }
  }

  function afficher() {
    const el = document.getElementById('evenement');
    if (!el) return;
    if (!info || info.aucun) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.classList.toggle('on', actif());
    const nom = info.nom || 'Admin Abuse';
    if (actif()) {
      const lance = info.force === 'lancer' ? ' (lancé par l’équipe)' : '';
      const p = phase();
      const suivante = (info.phases || []).find((x) => x.debut > maintenant());
      const fin = restant() > 20 * 3600000 ? jourEtHeure(info.fin) : heure(info.fin);
      // une ligne courte, et le détail au toucher
      ligne(el, '⚡ ' + nom + ' : ' + resume(p) + ' · encore ' + duree(restant()) + (info.concours ? ' · 🏆 concours' : ''),
        majuscule(resume(p)) + (resume(p).indexOf('tout') === 0 ? ' (roue, boîtes, argent, trophées, gemmes)' : '') + ', jusqu’à ' + fin + lance + '.' +
        phraseConcours() + phraseMoment() + (suivante ? ' À ' + heure(suivante.debut) + ' : ' + resume(suivante) + ' !' : ''));
    } else {
      const p = (info.phases && info.phases[0]) || info;
      ligne(el, '⚡ Prochain Admin Abuse : ' + nom + ' · dans ' + duree(info.debut - maintenant()),
        jourEtHeure(info.debut) + ' (heure de Paris). ' + resume(p).charAt(0).toUpperCase() + resume(p).slice(1) + '.');
    }
  }

  // Les joueurs sans compte : on redemande souvent, pour voir vite les messages et les lancements.
  // (Les joueurs connectés reçoivent tout avec la lecture des cadeaux, toutes les quelques secondes.)
  function intervalle() {
    if (!info) return 60000;
    const proche = actif() || info.debut - maintenant() < 15 * 60000;
    return proche ? 20000 : 90000;
  }

  const signature = () => facteur() + '/' + argent() + '/' + trophees() + '/' + gemmes();
  // Ce que l'écran a déjà annoncé : on prévient quand l'événement commence, finit ou change de phase (minuit…)
  let annonce0 = null;
  function verifierChangement() {
    if (!info) return;
    const maintenantActif = actif(), sig = signature();
    if (annonce0 === null) { annonce0 = [maintenantActif, sig]; return; }
    if (annonce0[0] === maintenantActif && annonce0[1] === sig) return;
    const etaitActif = annonce0[0];
    annonce0 = [maintenantActif, sig];
    if (maintenantActif && window.Cadeaux) window.Cadeaux.evenement(facteur(), argent(), { nom: info.nom, trophees: trophees(), gemmes: gemmes(), phase: etaitActif });
    if (window.FlappoJeu && window.FlappoJeu.actualiser) window.FlappoJeu.actualiser();
    if (window.Tresor) window.Tresor.rafraichir();
  }

  // Les dates envoyées par le serveur (ici, ou avec la lecture en direct des cadeaux)
  function recevoir(donnees) {
    if (!donnees) return;
    // l'heure du serveur et le moment de minuit comptent même quand aucun événement n'est en cours
    if (typeof donnees.serveur === 'number') decalage = donnees.serveur - Date.now();
    if (donnees.moment !== undefined) momentCourant = donnees.moment;
    if (typeof donnees.debut !== 'number') return;
    info = donnees;
    if (donnees.concours && typeof donnees.concours.score === 'number') monScore = donnees.concours.score;
    dernier = maintenant();
    afficher();
    annonce(donnees.message);
    if (window.Fete && donnees.fete !== undefined) window.Fete.recevoir(donnees.fete);
    verifierChangement();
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
    verifierChangement();
  }, 10000);

  // Quand l'onglet redevient visible, on se remet à l'heure tout de suite
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) charger();
  });

  window.Evenement = { actif: actif, facteur: facteur, argent: argent, trophees: trophees, gemmes: gemmes, score: nouveauScore, maintenant: maintenant, moment: () => momentCourant, restant: restant, info: () => info, rafraichir: charger, recevoir: recevoir };
  charger();
})();
