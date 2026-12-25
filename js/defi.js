/* Défi du jour et classements.
 * Défi du jour : une partie de Flappo avec exactement les mêmes tuyaux pour tout le monde (la graine est le numéro du jour,
 * à Paris), toujours en difficulté Dur. On peut recommencer ; le meilleur score du jour compte. La première partie de la journée
 * rapporte une prime, et le lendemain les 3 premiers gagnent des Flappo Money. Il faut un compte pour entrer au classement.
 * Classements : le défi du jour, les records et les trophées (jamais les admins ni les modérateurs), et les objectifs de la semaine
 * que toute la communauté remplit ensemble.
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util;
  const $ = (id) => document.getElementById(id);
  const connecte = () => !!window.FlappoCompte && window.FlappoCompte.connecte();
  const appel = (m, c, b) => {
    if (!window.FlappoCompte) return Promise.resolve({ status: 0, data: {} });
    return m === 'GET' && !connecte() ? window.FlappoCompte.publique(c) : window.FlappoCompte.api(m, c, b);
  };
  const fmt = (n) => Math.floor(n).toLocaleString('fr-FR');

  let host = null;
  let etat = null;               // la réponse de /api/defi
  let charge = 0;
  let communaute = null;         // la réponse de /api/communaute
  let onglet = 'defi';
  let dernier = null;            // le résultat de la dernière partie du défi (pour l'écran de fin)

  // ---------- Le jour (celui de Paris, avec l'heure du serveur) ----------
  const maintenant = () => (window.Evenement && window.Evenement.maintenant ? window.Evenement.maintenant() : Date.now());
  const jourDe = (ms) => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
  function graine() {
    const p = jourDe(maintenant()).split('-').map(Number);
    return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000);
  }
  function avantMinuit() {
    const p = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(maintenant());
    const v = (t) => Number((p.find((x) => x.type === t) || {}).value) || 0;
    return Math.max(60, 86400 - (v('hour') * 3600 + v('minute') * 60 + v('second')));
  }
  const duree = (sec) => {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h > 0 ? h + ' h ' + String(m).padStart(2, '0') : m + ' min';
  };

  // ---------- Ce qui est gardé sur l'appareil : le meilleur score du jour ----------
  const lire = (cle, defaut) => {
    try {
      const v = localStorage.getItem(cle);
      return v === null ? defaut : JSON.parse(v);
    } catch (e) { return defaut; }
  };
  const ecrire = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch (e) { /* stockage bloqué */ } };
  function local() {
    const l = lire('flappo.defi', {});
    return l && l.jour === graine() ? l : { jour: graine(), best: 0, essais: 0 };
  }

  // ---------- Le serveur ----------
  async function charger(force) {
    if (!force && etat && Date.now() - charge < 20000) return etat;
    const r = await appel('GET', '/api/defi');
    if (r.status === 200) {
      etat = r.data;
      charge = Date.now();
      if (etat.podium) {
        // le podium d'hier : la prime arrive par la file des récompenses
        if (host) host.toast('🥇 Podium du défi d’hier : n° ' + etat.podium.rang + ', +' + etat.podium.fm + ' Flappo Money !');
        if (window.FlappoCompte) window.FlappoCompte.recompenses();
        if (window.Succes) window.Succes.compteur('podium', 1);
        etat.podium = null;
      }
    }
    majCarte();
    return etat;
  }

  // La partie du défi est finie : on garde le score, on l'envoie, et on dit où l'on en est
  function fin(score, dureeS) {
    const l = local();
    const premier = l.essais === 0;
    l.essais += 1;
    l.best = Math.max(l.best, score);
    ecrire('flappo.defi', l);
    if (premier && window.Succes) window.Succes.compteur('defi', 1);
    dernier = { score: score, best: l.best, essais: l.essais, attente: connecte(), rang: null, prime: 0, connecte: connecte() };
    const mien = dernier;
    if (connecte()) {
      appel('POST', '/api/defi/score', { score: score, duree: dureeS }).then((r) => {
        mien.attente = false;
        if (r.status === 200) {
          mien.rang = r.data.rang;
          mien.prime = r.data.prime || 0;
          mien.best = Math.max(mien.best, r.data.score || 0);
          if (mien.prime && window.FlappoCompte) window.FlappoCompte.recompenses();
          charger(true);
        } else {
          mien.erreur = (r.data && r.data.erreur) || 'Score non envoyé.';
        }
      });
    }
    majCarte();
    return dernier;
  }

  // ---------- La carte de l'accueil ----------
  function majCarte() {
    const z = $('defiCard');
    if (!z) return;
    z.textContent = '';
    const l = local();
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'defi-carte' + (l.essais ? ' fait' : ' pret');
    const ico = document.createElement('span');
    ico.className = 'defi-ico';
    ico.textContent = '⚡';
    const t = document.createElement('div');
    t.className = 'defi-txt';
    const t1 = document.createElement('b');
    t1.textContent = 'Défi du jour';
    const t2 = document.createElement('span');
    if (l.essais) {
      const m = etat && etat.moi;
      t2.textContent = 'Ton score : ' + l.best + (m && m.rang ? ' · n° ' + m.rang + (etat.participants ? ' sur ' + etat.participants : '') : '') + ' · fin dans ' + duree(avantMinuit());
    } else {
      t2.textContent = 'Même parcours pour tout le monde · +' + ((etat && etat.prime) || 60) + ' FM la 1re fois';
    }
    t.append(t1, t2);
    b.append(ico, t);
    b.addEventListener('click', () => { if (host) host.lancer(); });
    const c = document.createElement('button');
    c.type = 'button';
    c.className = 'defi-classement';
    c.textContent = 'Classements';
    c.addEventListener('click', () => { if (host) host.classement('defi'); });
    z.append(b, c);
  }

  // ---------- L'écran des classements ----------
  const el = (tag, classe, texte) => {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    return e;
  };
  const TABS = [['defi', 'Défi du jour'], ['record', 'Records'], ['trophees', 'Trophées'], ['commun', 'Communauté']];
  const MEDAILLES = ['🥇', '🥈', '🥉'];

  function oiseau(id) {
    const b = A.BIRDS.find((x) => x.id === id);
    if (!b || !window.Atelier || !window.Atelier.birdIcon) return null;
    const c = window.Atelier.birdIcon(b);
    c.className = 'cl-oiseau';
    return c;
  }
  function ligne(i, pseudo, valeur, oiseauId, unite) {
    const l = el('div', 'cl-ligne' + (window.FlappoCompte && pseudo === window.FlappoCompte.pseudo() ? ' moi' : ''));
    l.appendChild(el('span', 'cl-rang', i < 3 ? MEDAILLES[i] : String(i + 1)));
    const o = oiseau(oiseauId);
    if (o) l.appendChild(o);
    l.appendChild(el('span', 'cl-nom', pseudo));
    l.appendChild(el('b', 'cl-val', fmt(valeur) + (unite || '')));
    return l;
  }

  function ouvrir(quel) {
    if (quel) onglet = quel;
    dessiner();
    charger(true).then(() => { if (onglet === 'defi') dessiner(); });
    chargerCommunaute();
  }
  async function chargerCommunaute() {
    const r = await appel('GET', '/api/communaute');
    if (r.status === 200) { communaute = r.data; majAccueil(); if (onglet === 'commun') dessiner(); }
  }

  function dessiner() {
    const corps = $('classementBody');
    if (!corps) return;
    corps.textContent = '';
    const tabs = el('div', 'tabs');
    for (const [id, nom] of TABS) {
      const b = el('button', 'tab' + (id === onglet ? ' on' : ''), nom);
      b.type = 'button';
      b.addEventListener('click', () => { onglet = id; dessiner(); if (id === 'record' || id === 'trophees') chargerClassement(); });
      tabs.appendChild(b);
    }
    corps.appendChild(tabs);
    const zone = el('div', 'cl-zone');
    corps.appendChild(zone);
    if (onglet === 'defi') vueDefi(zone);
    else if (onglet === 'record' || onglet === 'trophees') { vueClassement(zone); if (!classement) chargerClassement(); }
    else vueCommunaute(zone);
  }

  function vueDefi(z) {
    const l = local();
    const tete = el('div', 'cl-tete');
    tete.appendChild(el('b', '', '⚡ Défi du jour'));
    tete.appendChild(el('span', '', 'Les mêmes tuyaux pour tout le monde, en difficulté Dur. Le meilleur score de la journée compte. Fin dans ' + duree(avantMinuit()) + '.'));
    z.appendChild(tete);
    const jouer = el('button', 'play cl-jouer', l.essais ? 'REJOUER LE DÉFI' : 'JOUER LE DÉFI');
    jouer.type = 'button';
    jouer.addEventListener('click', () => { if (host) host.lancer(); });
    z.appendChild(jouer);
    if (!connecte()) {
      z.appendChild(el('p', 'cl-note', 'Connecte-toi à un compte pour entrer au classement et gagner la prime du jour.'));
      const c = el('button', 'cl-lien', 'Créer un compte ou me connecter');
      c.type = 'button';
      c.addEventListener('click', () => { if (window.FlappoOuvrir) window.FlappoOuvrir('compte'); });
      z.appendChild(c);
    }
    if (l.essais) z.appendChild(el('p', 'cl-note', 'Ton meilleur score aujourd’hui : ' + l.best + ' (' + l.essais + ' essai' + (l.essais > 1 ? 's' : '') + ')' + (etat && etat.moi && etat.moi.rang ? ' · n° ' + etat.moi.rang : '')));
    if (!etat) { z.appendChild(el('p', 'cl-note', 'Chargement du classement…')); return; }
    z.appendChild(el('h3', 'cl-titre', 'Classement du jour · ' + (etat.participants || 0) + ' joueur' + ((etat.participants || 0) > 1 ? 's' : '')));
    if (!etat.top.length) z.appendChild(el('p', 'cl-note', 'Personne n’a encore joué aujourd’hui : sois le premier !'));
    etat.top.forEach((x, i) => z.appendChild(ligne(i, x.pseudo, x.v, x.oiseau)));
    if (etat.hier && etat.hier.length) {
      z.appendChild(el('h3', 'cl-titre', 'Podium d’hier'));
      etat.hier.forEach((x, i) => z.appendChild(ligne(i, x.pseudo, x.v)));
      z.appendChild(el('p', 'cl-note', 'Les 3 premiers du jour gagnent 500, 300 et 150 Flappo Money le lendemain.'));
    }
  }

  let classement = null;
  async function chargerClassement() {
    const r = await appel('GET', '/api/classement');
    if (r.status === 200) { classement = r.data; if (onglet === 'record' || onglet === 'trophees') dessiner(); }
  }
  function vueClassement(z) {
    const rec = onglet === 'record';
    z.appendChild(el('p', 'cl-note', rec ? 'Les meilleurs scores à Flappo. Les admins et les modérateurs n’y figurent pas.' : 'Les joueurs qui ont le plus de trophées (quêtes du jour et de la semaine).'));
    if (!classement) { z.appendChild(el('p', 'cl-note', 'Chargement…')); return; }
    const liste = rec ? classement.record : classement.trophees;
    if (!liste.length) z.appendChild(el('p', 'cl-note', 'Pas encore de joueur ici.'));
    liste.forEach((x, i) => z.appendChild(ligne(i, x.pseudo, x.v, x.oiseau, rec ? '' : ' 🏆')));
  }

  // ---------- Les objectifs de la semaine (toute la communauté ensemble) ----------
  const objPris = () => {
    const o = lire('flappo.objectifs', {});
    return o && o.semaine === (communaute && communaute.semaine) && Array.isArray(o.pris) ? o.pris : [];
  };
  function recuperer(i) {
    if (!communaute || !host) return;
    const p = communaute.paliers[i];
    const pris = objPris();
    if (!p || communaute.parties < p.objectif || pris.includes(i)) return;
    pris.push(i);
    ecrire('flappo.objectifs', { semaine: communaute.semaine, pris: pris });
    host.credit(p.fm);
    if (p.boost) host.boost(p.boost);
    host.toast('🌍 Objectif atteint ensemble : +' + fmt(p.fm) + ' Flappo Money' + (p.boost ? ' et boost ×2 ' + p.boost + ' min' : '') + ' !');
    dessiner();
    majAccueil();
  }
  function vueCommunaute(z) {
    const tete = el('div', 'cl-tete');
    tete.appendChild(el('b', '', '🌍 Objectifs de la semaine'));
    tete.appendChild(el('span', '', 'Chaque partie jouée par n’importe qui fait avancer la barre. Quand un palier est atteint, tout le monde peut prendre sa récompense.'));
    z.appendChild(tete);
    if (!communaute) { z.appendChild(el('p', 'cl-note', 'Chargement…')); }
    else {
      const max = communaute.paliers[communaute.paliers.length - 1].objectif;
      z.appendChild(el('p', 'cl-grand', fmt(communaute.parties) + ' partie' + (communaute.parties > 1 ? 's' : '') + ' cette semaine · ' + communaute.joueurs + ' joueur' + (communaute.joueurs > 1 ? 's' : '')));
      const barre = el('div', 'coll-barre gros');
      const plein = el('i');
      plein.style.width = Math.max(2, Math.min(100, Math.round((100 * communaute.parties) / max))) + '%';
      barre.appendChild(plein);
      z.appendChild(barre);
      const pris = objPris();
      communaute.paliers.forEach((p, i) => {
        const atteint = communaute.parties >= p.objectif;
        const r = el('div', 'cl-palier' + (atteint ? ' atteint' : ''));
        r.appendChild(el('span', 'cl-rang', atteint ? '✓' : String(i + 1)));
        r.appendChild(el('span', 'cl-nom', fmt(p.objectif) + ' parties'));
        r.appendChild(el('small', '', '+' + fmt(p.fm) + ' FM' + (p.boost ? ' + boost ×2 ' + p.boost + ' min' : '')));
        if (atteint) {
          const b = el('button', 'quete-btn', pris.includes(i) ? 'Pris' : 'Prendre');
          b.type = 'button';
          b.disabled = pris.includes(i);
          b.addEventListener('click', () => recuperer(i));
          r.appendChild(b);
        }
        z.appendChild(r);
      });
      z.appendChild(el('p', 'cl-note', 'La barre se vide chaque lundi. Plus il y a de joueurs, plus les paliers montent.'));
    }
    // les prochains événements
    const info = window.Evenement && window.Evenement.info ? window.Evenement.info() : null;
    const suite = info && Array.isArray(info.prochains) ? info.prochains : [];
    z.appendChild(el('h3', 'cl-titre', 'À venir'));
    if (!suite.length) z.appendChild(el('p', 'cl-note', 'Pas d’événement annoncé pour l’instant. Reviens vite !'));
    for (const e of suite) {
      const r = el('div', 'cl-palier');
      r.appendChild(el('span', 'cl-rang', '⚡'));
      r.appendChild(el('span', 'cl-nom', e.nom));
      const dans = e.debut - maintenant();
      r.appendChild(el('small', '', dans <= 0 ? 'en ce moment' : dans < 3600000 ? 'dans ' + Math.max(1, Math.round(dans / 60000)) + ' min' : dans < 86400000 * 2 ? 'dans ' + Math.round(dans / 3600000) + ' h' : 'dans ' + Math.round(dans / 86400000) + ' jours'));
      z.appendChild(r);
    }
  }

  // La ligne de l'accueil : où en est la communauté, et le prochain événement
  function majAccueil() {
    const z = $('communauteCard');
    if (!z) return;
    z.textContent = '';
    if (!communaute) { z.classList.add('hidden'); return; }
    z.classList.remove('hidden');
    const suivant = communaute.paliers.find((p) => communaute.parties < p.objectif);
    const prets = communaute.paliers.filter((p, i) => communaute.parties >= p.objectif && !objPris().includes(i)).length;
    const b = el('button', 'comm-carte' + (prets ? ' pret' : ''));
    b.type = 'button';
    b.appendChild(el('span', 'comm-ico', '🌍'));
    const t = el('div', 'comm-txt');
    t.appendChild(el('b', '', prets ? 'Objectif atteint ! Prends ta récompense' : 'Objectif de la communauté'));
    t.appendChild(el('span', '', suivant ? fmt(communaute.parties) + ' / ' + fmt(suivant.objectif) + ' parties cette semaine · +' + fmt(suivant.fm) + ' FM pour tous' : fmt(communaute.parties) + ' parties : tous les paliers sont atteints !'));
    b.appendChild(t);
    b.addEventListener('click', () => { if (host) host.classement('commun'); });
    z.appendChild(b);
  }

  function init(opts) {
    host = opts;
    majCarte();
    charger(false);
    chargerCommunaute();
    setInterval(() => { if (!document.hidden && $('defiCard') && $('defiCard').offsetParent) majCarte(); }, 30000);
  }

  window.Defi = {
    init: init,
    ouvrir: ouvrir,
    graine: graine,
    fin: fin,
    dernier: () => dernier,
    effacer: () => { dernier = null; },
    meilleur: () => local().best,
    essais: () => local().essais,
    majCarte: majCarte,
    rafraichir: () => { charger(false); chargerCommunaute(); majCarte(); }
  };
})();
