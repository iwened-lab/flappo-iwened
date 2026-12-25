/* Cadeau du jour et série : un petit cadeau à prendre chaque jour (pas besoin de compte), de plus en plus beau
 * quand on revient plusieurs jours de suite. Le septième jour : un objet rare gratuit. Si on rate un jour,
 * un bouclier (gagné chaque semaine terminée) sauve la série. L'état est gardé dans flappo.serie (sauvegardé avec le compte).
 * Le jour est celui de Paris, avec l'heure du serveur quand on l'a (changer l'heure du téléphone ne sert à rien).
 */
(function () {
  'use strict';

  const U = window.ARCADE.util;

  // Les 7 cadeaux d'une semaine (fm : Flappo Money, chance et boost : minutes, objet : une rareté)
  const SEMAINE = [
    { fm: 100, txt: '100 Flappo Money' },
    { fm: 60, txt: '60 Flappo Money' },
    { fm: 80, chance: 10, txt: '80 Flappo Money + potion de chance (10 min)' },
    { fm: 120, txt: '120 Flappo Money' },
    { fm: 150, boost: 10, txt: '150 Flappo Money + boost ×2 (10 min)' },
    { fm: 200, txt: '200 Flappo Money' },
    { fm: 300, objet: 'rare', txt: '300 Flappo Money + un objet rare gratuit' }
  ];

  let host = null, zone = null, timer = 0;

  const lire = () => {
    try {
      const s = JSON.parse(localStorage.getItem('flappo.serie') || '{}');
      return s && typeof s === 'object' && !Array.isArray(s) ? s : {};
    } catch (e) { return {}; }
  };
  const ecrire = (s) => { try { localStorage.setItem('flappo.serie', JSON.stringify(s)); } catch (e) { /* stockage bloqué */ } };

  const maintenant = () => (window.Evenement && window.Evenement.maintenant ? window.Evenement.maintenant() : Date.now());
  // « 2026-12-25 » : le jour à Paris
  const jourDe = (ms) => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
  const numJour = (j) => {
    const p = String(j || '').split('-').map(Number);
    return p.length === 3 && p.every(Number.isFinite) ? Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000) : NaN;
  };
  // Combien de temps avant minuit à Paris
  function avantMinuit() {
    const p = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(maintenant());
    const v = (t) => Number((p.find((x) => x.type === t) || {}).value) || 0;
    return Math.max(60, 86400 - (v('hour') * 3600 + v('minute') * 60 + v('second')));
  }
  const duree = (sec) => {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h > 0 ? h + ' h ' + String(m).padStart(2, '0') : m + ' min';
  };

  // Où en est la série aujourd'hui : prête à être prise, et sa longueur si on la prend maintenant
  function etat() {
    const s = lire();
    const auj = jourDe(maintenant());
    const ecart = numJour(auj) - numJour(s.jour);
    const dispo = s.jour !== auj;
    const n = Number(s.n) || 0;
    let apres = 1, bouclier = false;
    if (Number.isFinite(ecart) && ecart === 1) apres = n + 1;
    else if (Number.isFinite(ecart) && ecart === 2 && (Number(s.bouclier) || 0) > 0) { apres = n + 1; bouclier = true; }
    // série en cours telle qu'elle s'affiche : cassée si on a laissé passer plus d'un jour
    const vivante = !Number.isFinite(ecart) ? 0 : ecart <= 1 || (ecart === 2 && (Number(s.bouclier) || 0) > 0) ? n : 0;
    return { s: s, auj: auj, dispo: dispo, n: vivante, apres: apres, bouclier: bouclier, total: Number(s.total) || 0 };
  }
  const cadeauDu = (n) => SEMAINE[(Math.max(1, n) - 1) % 7];
  // Chaque semaine terminée rapporte 25 % de plus (jusqu'à le double)
  const facteur = (n) => 1 + 0.25 * Math.min(4, Math.floor((Math.max(1, n) - 1) / 7));

  function prendre() {
    const e = etat();
    if (!e.dispo || !host) return null;
    const c = cadeauDu(e.apres);
    const fm = Math.round(c.fm * facteur(e.apres));
    const s = e.s;
    s.jour = e.auj;
    s.n = e.apres;
    s.max = Math.max(Number(s.max) || 0, s.n);
    s.total = (Number(s.total) || 0) + 1;
    if (e.bouclier) s.bouclier = Math.max(0, (Number(s.bouclier) || 0) - 1);
    const finSemaine = s.n % 7 === 0;
    if (finSemaine) s.bouclier = Math.min(2, (Number(s.bouclier) || 0) + 1);
    ecrire(s);
    host.credit(fm);
    const lignes = [fm + ' Flappo Money'];
    if (c.chance) { host.chance(c.chance); lignes.push('potion de chance ' + c.chance + ' min'); }
    if (c.boost) { host.boost(c.boost); lignes.push('boost ×2 ' + c.boost + ' min'); }
    let objet = null;
    if (c.objet) {
      objet = host.objet(c.objet);
      if (objet) lignes.push(objet.item.name + ' (' + c.objet + ')');
      else { host.credit(200); lignes.push('200 de plus (tu as déjà tout !)'); }
    }
    if (window.Succes) { window.Succes.compteur('cadeau', 1); window.Succes.verifier(); }
    return { fm: fm, jour: ((s.n - 1) % 7) + 1, serie: s.n, lignes: lignes, objet: objet, bouclier: e.bouclier, nouveauBouclier: finSemaine };
  }

  // ---------- L'affichage sur l'accueil ----------
  function pastilles(jourDeSemaine, dispo) {
    const l = document.createElement('div');
    l.className = 'serie-jours';
    for (let i = 1; i <= 7; i++) {
      const p = document.createElement('span');
      const fait = i < jourDeSemaine || (i === jourDeSemaine && !dispo);
      p.className = 'serie-jour' + (fait ? ' fait' : '') + (i === jourDeSemaine && dispo ? ' ici' : '') + (i === 7 ? ' gros' : '');
      p.textContent = i === 7 ? '🎁' : fait ? '✓' : String(i);
      l.appendChild(p);
    }
    return l;
  }

  let dernierGain = null;     // le cadeau qu'on vient de prendre : montré un moment, puis la carte devient calme
  function dessiner() {
    if (!zone || !host) return;
    const e = etat();
    zone.textContent = '';
    zone.classList.remove('hidden');
    const c = e.dispo ? cadeauDu(e.apres) : cadeauDu(e.n + 1);
    const jour = ((e.dispo ? e.apres : e.n) - 1) % 7 + 1;

    if (e.dispo) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'serie-carte pret';
      const t = document.createElement('div');
      t.className = 'serie-txt';
      const t1 = document.createElement('b');
      t1.textContent = e.total === 0 ? '🎁 Cadeau de bienvenue' : '🎁 Cadeau du jour';
      const t2 = document.createElement('span');
      t2.textContent = (e.apres > 1 ? 'Jour ' + jour + ' de ta série · ' : '') + (e.total === 0 ? 'Touche pour le prendre !' : c.txt);
      t.append(t1, t2);
      b.append(t, pastilles(jour, true));
      b.addEventListener('click', () => {
        const r = prendre();
        if (!r) return;
        dernierGain = r;
        if (host.sonner) host.sonner();
        dessiner();
      });
      zone.appendChild(b);
      return;
    }

    const d = document.createElement('div');
    d.className = 'serie-carte calme' + (dernierGain ? ' gagne' : '');
    const t = document.createElement('div');
    t.className = 'serie-txt';
    const t1 = document.createElement('b');
    const t2 = document.createElement('span');
    if (dernierGain) {
      t1.textContent = '🎉 Tu as gagné ' + dernierGain.lignes.join(' + ');
      t2.textContent = dernierGain.nouveauBouclier ? 'Semaine terminée : un bouclier protège ta série d’un jour raté.' : 'Série : ' + dernierGain.serie + ' jour' + (dernierGain.serie > 1 ? 's' : '');
    } else {
      t1.textContent = '🔥 Série : ' + e.n + ' jour' + (e.n > 1 ? 's' : '');
      const bouc = Number(e.s.bouclier) || 0;
      t2.textContent = 'Demain : ' + cadeauDu(e.n + 1).txt + (bouc ? ' · 🛡️ ' + bouc : '') + ' · dans ' + duree(avantMinuit());
    }
    t.append(t1, t2);
    d.append(t, pastilles(jour, false));
    if (dernierGain && host.depenser) {
      const go = document.createElement('button');
      go.type = 'button';
      go.className = 'serie-go';
      go.textContent = 'Dépenser dans la Collection';
      go.addEventListener('click', host.depenser);
      d.appendChild(go);
    }
    zone.appendChild(d);
  }

  function init(opts) {
    host = opts;
    zone = opts.zone;
    dessiner();
    // le compte à rebours, et le passage à minuit (seulement quand l'accueil est affiché)
    clearInterval(timer);
    timer = setInterval(() => {
      if (document.hidden || !zone || !zone.offsetParent) return;
      dessiner();
    }, 30000);
  }
  // Retour sur l'accueil : la carte du gain devient calme
  function reafficher() {
    dernierGain = null;
    dessiner();
  }

  window.Serie = {
    init: init,
    dessiner: dessiner,
    reafficher: reafficher,
    etat: etat,
    serie: () => etat().n
  };
})();
