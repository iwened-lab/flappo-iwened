/* Annonces : « IWENED vous a donné ceci ». Une fenêtre s'ouvre quand l'admin (ou un code, ou le chemin
 * des trophées) donne quelque chose. Jamais en pleine partie : elle attend la fin du jeu.
 */
(function () {
  'use strict';

  const A = window.ARCADE, U = A.util;
  const GROUPES = { bird: A.BIRDS, acc: A.ACCESSORIES, pipe: A.PIPES, bg: A.BACKGROUNDS };
  const SORTES = { bird: 'Oiseau', acc: 'Accessoire', pipe: 'Tuyau', bg: 'Décor' };
  const nombre = (n) => Number(n || 0).toLocaleString('fr-FR');

  const attente = [];          // { titre, lignes: [{ kind, item, texte }] } pas encore montrées
  let fenetre = null;

  const enJeu = () => !!(window.FlappoJeu && window.FlappoJeu.enPartie && window.FlappoJeu.enPartie());

  function el(tag, classe, texte) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    return e;
  }

  // Ce que dit une récompense : { kind, item, texte }, ou null s'il n'y a rien à annoncer
  function lire(rec) {
    const v = String(rec.valeur || '');
    if (rec.type === 'argent') {
      const n = Number(v) || 0;
      if (!n) return null;
      return n > 0 ? { kind: 'argent', texte: '+' + nombre(n) + ' Flappo Money' } : { kind: 'argent', texte: '−' + nombre(-n) + ' Flappo Money' };
    }
    if (rec.type === 'pieces_garage') {
      const n = Number(v) || 0;
      if (!n) return null;
      return { kind: 'garage', texte: (n > 0 ? '+' : '−') + nombre(Math.abs(n)) + ' pièce' + (Math.abs(n) > 1 ? 's' : '') + ' de garage' };
    }
    if (rec.type === 'solde') return { kind: 'argent', texte: 'Ton solde : ' + nombre(v) + ' Flappo Money' };
    if (rec.type === 'trophees') return { kind: 'trophees', texte: '+' + nombre(v) + ' trophée' + (Number(v) > 1 ? 's' : '') };
    if (rec.type === 'gemmes') return { kind: 'gemmes', texte: '+' + nombre(v) + ' gemme' + (Number(v) > 1 ? 's' : '') };
    if (rec.type === 'boites') return { kind: 'boites', texte: '+' + nombre(v) + ' boîte' + (Number(v) > 1 ? 's' : '') + ' à ouvrir' };
    if (rec.type === 'boites_admin') return { kind: 'boitesAdmin', texte: '+' + nombre(v) + ' boîte' + (Number(v) > 1 ? 's' : '') + ' Admin à ouvrir' };
    if (rec.type === 'boost') return { kind: 'boost', texte: 'Argent × 2 pendant ' + nombre(v) + ' minutes' };
    if (rec.type === 'boost_trophees') return { kind: 'boost', texte: 'Trophées × 2 pendant ' + nombre(v) + ' minutes' };
    if (rec.type === 'cosmetique') {
      const i = v.indexOf(':');
      const kind = v.slice(0, i);
      const item = GROUPES[kind] && GROUPES[kind].find((x) => x.id === v.slice(i + 1));
      return item ? { kind: kind, item: item, texte: SORTES[kind] + ' ' + item.name } : null;
    }
    return null;              // retraits et réglages internes : pas d'annonce
  }

  // D'où ça vient : l'admin, un code, ou le chemin des trophées
  function titreDe(par) {
    if (par === 'Code') return 'Ton code t’a donné ceci';
    if (par === 'Correction') return 'Correction de ton solde';
    if (par === 'Trophées') return 'Récompense du chemin des trophées';
    if (par === 'Nouvel An') return 'Bonne année ! Voici ton skin exclusif';
    return String(par || 'L’admin').toUpperCase() + ' vous a donné ceci';
  }

  function annoncer(recompenses, monPseudo) {
    const lots = new Map();
    for (const rec of recompenses) {
      // un message privé de l'admin : une grande bannière, visible même pendant une partie
      if (rec.type === 'message') { banniere(String(rec.valeur || '').slice(0, 120), 'message', 9000); continue; }
      if (rec.type === 'succes') {
        const i = window.Succes && window.Succes.infos(String(rec.valeur));
        if (i) banniere('Badge reçu : ' + i.ico + ' ' + i.nom + ' (visible sur ton profil)', 'message', 8000);
        continue;
      }
      const ligne = lire(rec);
      if (!ligne) continue;
      // ce que l'admin s'envoie à lui-même : un simple message suffit
      if (rec.par === monPseudo) { dire('Reçu : ' + ligne.texte); continue; }
      // les codes, les paliers et les boîtes ont déjà leur propre message à l'écran
      if (rec.par === 'Code' || rec.par === 'Trophées' || rec.par === 'Boîte' || rec.par === 'Boîte Admin') continue;
      const titre = titreDe(rec.par);
      if (!lots.has(titre)) lots.set(titre, []);
      lots.get(titre).push(ligne);
    }
    // en pleine partie, la fenêtre attend : un bandeau prévient tout de suite, sans gêner le jeu
    if (lots.size && enJeu()) banniere('Cadeau reçu ! Il s’ouvre à la fin de ta partie', 'cadeau-vite', 4000);
    lots.forEach((lignes, titre) => attente.push({ titre: titre, lignes: lignes }));
    montrer();
  }

  // L'Admin Abuse vient de commencer pendant que le site est ouvert
  // plus : { nom, trophees, gemmes, phase } — phase vrai = l'événement était déjà en cours (nouveau palier, par exemple minuit)
  function evenement(chance, argent, plus) {
    plus = plus || {};
    const trophees = plus.trophees || 1, gemmes = plus.gemmes || 1;
    const tous = chance === argent && argent === trophees && trophees === gemmes;
    banniere(tous ? 'TOUT × ' + chance + ' !' : 'ADMIN ABUSE !', 'evenement', 6000);
    const texte = tous
      ? 'Tout est multiplié par ' + chance + ' : la chance à la roue et dans les boîtes, l’argent, les trophées et les gemmes.'
      : 'Chances × ' + chance + ' à la roue et dans les boîtes' + (argent > 1 ? ', argent × ' + argent : '') + (trophees > 1 ? ', trophées × ' + trophees : '') + (gemmes > 1 ? ', gemmes × ' + gemmes : '') + '.';
    attente.push({ titre: plus.phase ? 'Nouveau palier !' : (plus.nom || 'Admin Abuse') + ' en cours !', lignes: [{ kind: 'boost', texte: texte + ' Les oiseaux Admin Abuse peuvent sortir.' }] });
    montrer();
  }

  // Un texte en grand en haut de l'écran, visible même pendant une partie (il ne bloque rien)
  let bandeau = null, bandeauTimer = 0;
  function banniere(texte, sorte, duree) {
    if (bandeau) bandeau.remove();
    clearTimeout(bandeauTimer);
    // « ! » et « ? » restent collés au dernier mot (jamais seuls à la ligne)
    bandeau = el('div', 'annonce' + (sorte ? ' ' + sorte : ''), String(texte).replace(/ ([!?:;])/g, String.fromCharCode(160) + '$1'));
    // le message écrit par un admin pendant l'Admin Abuse porte sa couronne
    if (sorte === 'message') bandeau.prepend(U.pseudo('Admin', 'admin'));
    bandeau.setAttribute('role', 'status');
    document.body.appendChild(bandeau);
    bandeauTimer = setTimeout(() => { if (bandeau) bandeau.remove(); bandeau = null; }, duree || 7000);
  }

  function dire(texte) {
    if (window.FlappoJeu && window.FlappoJeu.toast) window.FlappoJeu.toast(texte);
  }

  function image(ligne) {
    const cv = el('canvas', 'cadeau-image');
    cv.width = 144;
    cv.height = 128;
    const g = cv.getContext('2d');
    if (ligne.kind === 'bird' || ligne.kind === 'acc') {
      U.drawBird(g, {
        x: 72, y: 72, r: 32, flap: 0.3, t: 0,
        bird: ligne.kind === 'bird' ? ligne.item : A.BIRDS[0],
        acc: ligne.kind === 'acc' ? ligne.item.id : 'aucun'
      });
    } else if (ligne.kind === 'gemmes') {
      window.Effets.gemme(g, 46, 80, 22);
      window.Effets.gemme(g, 102, 84, 20);
      window.Effets.gemme(g, 72, 52, 34);
    } else if (ligne.kind === 'boitesAdmin') {
      const im = new Image();
      const peindre = () => g.drawImage(im, 72 - 62 * im.naturalWidth / im.naturalHeight, 4, 124 * im.naturalWidth / im.naturalHeight, 124);
      im.onload = peindre;
      im.src = 'assets/boite-admin.png';
      if (im.complete && im.naturalWidth) peindre();
    } else if (ligne.kind === 'boites') {
      window.Effets.boite(g, 72, 70, 46, '#a855f7', 0);
    } else if (ligne.kind === 'argent') {
      U.drawCoin(g, 46, 80, 24);
      U.drawCoin(g, 100, 82, 24);
      U.drawCoin(g, 72, 58, 34);
    } else if (ligne.kind === 'pipe') {
      U.drawTube(g, 46, 0, 52, 128, ligne.item, false);
      U.drawCap(g, 38, 52, 68, 24, ligne.item, false);
    } else if (ligne.kind === 'bg') {
      const fond = g.createLinearGradient(0, 0, 0, 128);
      fond.addColorStop(0, ligne.item.top);
      fond.addColorStop(1, ligne.item.bottom);
      g.fillStyle = fond;
      g.fillRect(0, 0, 144, 128);
      g.fillStyle = ligne.item.ground;
      g.fillRect(0, 100, 144, 28);
    } else {
      g.font = '80px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(ligne.kind === 'trophees' ? '🏆' : ligne.kind === 'garage' ? '🔧' : '⚡', 72, 68);
    }
    return cv;
  }

  function fermer() {
    if (!fenetre) return;
    fenetre.remove();
    fenetre = null;
    montrer();
  }

  function montrer() {
    if (fenetre || !attente.length || enJeu()) return;
    const lot = attente.shift();
    fenetre = el('div', 'cadeau-fond');
    const boite = el('section', 'cadeau');
    boite.setAttribute('role', 'dialog');
    boite.setAttribute('aria-modal', 'true');
    boite.setAttribute('aria-label', lot.titre);
    boite.appendChild(el('div', 'cadeau-ruban', '🎁'));
    const titre = el('h2', '', lot.titre);
    // un cadeau d'une personne de l'équipe : son pseudo en doré, avec la couronne
    if (lot.titre.endsWith(' vous a donné ceci')) {
      titre.textContent = '';
      titre.append(U.pseudo(lot.titre.slice(0, -' vous a donné ceci'.length), 'admin'), ' vous a donné ceci');
    }
    boite.appendChild(titre);
    const liste = el('div', 'cadeau-liste');
    for (const ligne of lot.lignes.slice(0, 12)) {
      const bloc = el('div', 'cadeau-ligne');
      bloc.appendChild(image(ligne));
      bloc.appendChild(el('b', '', ligne.texte));
      liste.appendChild(bloc);
    }
    boite.appendChild(liste);
    const ok = el('button', 'cadeau-ok', 'Merci !');
    ok.type = 'button';
    ok.addEventListener('click', fermer);
    boite.appendChild(ok);
    fenetre.appendChild(boite);
    document.body.appendChild(fenetre);
    // le bouton ne prend pas la main tout de suite : un appui sur Espace du jeu ne ferme pas la fenêtre
    setTimeout(() => { if (fenetre) ok.focus(); }, 600);
  }

  // Une annonce gardée pendant une partie sort dès que la partie est finie
  setInterval(montrer, 1000);

  window.Cadeaux = { annoncer: annoncer, evenement: evenement, banniere: banniere };
})();
