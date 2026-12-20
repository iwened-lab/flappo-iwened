/* Discussion entre joueurs : une seule conversation, pour les comptes connectés.
 * Le serveur vérifie tout (longueur, liens, numéros, gros mots) et garde les messages 7 jours.
 * Admins et modérateurs : toucher un message permet de le supprimer ou de faire taire son auteur.
 * Tout ce que les joueurs écrivent est posé en texte brut (textContent), jamais en HTML. */
(function () {
  'use strict';

  const U = window.ARCADE.util;
  const $ = (id) => document.getElementById(id);
  const PAS_MS = 4000;                  // relecture tant que la discussion est affichée
  const GARDE = 120;                    // messages gardés à l'écran
  const VU_CLE = 'chat.vu';             // dernier message lu sur ce PC (pour la pastille)

  const messages = new Map();           // id -> message
  let jusqu = 0;                        // heure serveur de la dernière lecture
  let vue = null;                       // les éléments de l'écran
  let minuteur = null;
  let lecture = false;
  let choisi = 0;                       // message dont on montre les boutons
  let ouverte = true;
  let muetJusqu = 0;
  let tuile = null;
  let derniereVerif = 0;
  let pseudoConnu = '';

  const compte = () => window.FlappoCompte;
  const connecte = () => !!compte() && compte().connecte();
  const role = () => (compte() ? compte().role() : 'joueur');
  const moderateur = () => role() === 'admin' || role() === 'modo';
  const affiche = () => !$('discussion').classList.contains('hidden');

  function el(tag, classe, texte) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    return e;
  }
  function bouton(texte, action, classe) {
    const b = el('button', 'chat-btn' + (classe ? ' ' + classe : ''), texte);
    b.type = 'button';
    b.addEventListener('click', (e) => { e.stopPropagation(); action(); });
    return b;
  }
  const heure = (ms) => {
    const d = new Date(ms);
    const h = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === new Date().toDateString() ? h : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }) + ' ' + h;
  };
  const dernierId = () => messages.size ? Math.max.apply(null, Array.from(messages.keys())) : 0;
  const vu = () => { try { return Number(localStorage.getItem(VU_CLE)) || 0; } catch (e) { return 0; } };
  const marquerVu = (id) => { try { localStorage.setItem(VU_CLE, String(id)); } catch (e) { /* stockage bloqué */ } };

  function dire(texte, erreur) {
    if (!vue) return;
    vue.etat.textContent = texte || '';
    vue.etat.classList.toggle('erreur', !!erreur);
  }

  async function agir(chemin, corps, reussi) {
    const r = await compte().api('POST', chemin, corps);
    if (r.status !== 200) { dire(r.data.erreur || 'Impossible pour l’instant.', true); return; }
    choisi = 0;
    dire(reussi);
    await lire();
  }

  // Les boutons sous le message touché
  function actions(m) {
    const zone = el('div', 'chat-actions');
    if (m.moi) zone.appendChild(bouton('Supprimer', () => agir('/api/discussion/supprimer', { id: m.id }, 'Message supprimé.')));
    else {
      zone.appendChild(bouton('Signaler', () => agir('/api/discussion/signaler', { id: m.id }, 'Merci, le message est signalé.')));
      if (moderateur()) {
        zone.appendChild(bouton('Supprimer', () => agir('/api/discussion/supprimer', { id: m.id }, 'Message supprimé.'), 'rouge'));
        for (const [titre, min] of [['Muet 10 min', 10], ['Muet 1 h', 60], ['Muet 1 jour', 1440]]) {
          zone.appendChild(bouton(titre, () => agir('/api/discussion/muet', { pseudo: m.pseudo, minutes: min }, m.pseudo + ' ne peut plus écrire : ' + titre.slice(5) + '.'), 'rouge'));
        }
        zone.appendChild(bouton('Rendre la parole', () => agir('/api/discussion/muet', { pseudo: m.pseudo, minutes: 0 }, m.pseudo + ' peut écrire de nouveau.')));
      }
    }
    return zone;
  }

  function ligne(m) {
    const li = el('li', 'chat-msg' + (m.moi ? ' moi' : ''));
    const tete = el('div', 'chat-tete');
    tete.append(U.pseudo(m.pseudo, m.role), el('time', '', heure(m.date)));
    const texte = el('div', 'chat-texte', m.texte);
    li.append(tete, texte);
    if (choisi === m.id) li.appendChild(actions(m));
    li.tabIndex = 0;
    const basculer = () => { choisi = choisi === m.id ? 0 : m.id; dessiner(); };
    li.addEventListener('click', basculer);
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === li) basculer(); });
    return li;
  }

  function dessiner() {
    if (!vue) return;
    const liste = vue.liste;
    const enBas = liste.scrollHeight - liste.scrollTop - liste.clientHeight < 40;
    liste.textContent = '';
    const tous = Array.from(messages.values()).sort((a, b) => a.id - b.id);
    if (!tous.length) liste.appendChild(el('li', 'chat-vide', 'Aucun message pour l’instant. Dis bonjour !'));
    tous.forEach((m) => liste.appendChild(ligne(m)));
    if (enBas && !choisi) liste.scrollTop = liste.scrollHeight;
    // zone d'écriture : fermée, ou joueur qu'on a fait taire
    const bloque = muetJusqu > Date.now() || (!ouverte && !moderateur());
    vue.champ.disabled = vue.envoyer.disabled = bloque;
    vue.champ.placeholder = muetJusqu > Date.now() ? 'Tu ne peux pas écrire pour le moment'
      : (!ouverte && !moderateur() ? 'La discussion est fermée' : 'Écris ton message…');
    if (vue.fermer) vue.fermer.textContent = ouverte ? 'Fermer la discussion' : 'Rouvrir la discussion';
  }

  async function lire() {
    if (lecture || !connecte()) return;
    lecture = true;
    const r = await compte().api('GET', '/api/discussion' + (jusqu ? '?depuis=' + jusqu : ''));
    lecture = false;
    if (r.status !== 200) { dire(r.data.erreur || 'La discussion ne répond pas.', true); return; }
    let change = !jusqu;
    for (const m of r.data.messages || []) {
      if (m.masque) change = messages.delete(m.id) || change;
      else if (!messages.has(m.id)) { messages.set(m.id, m); change = true; }
    }
    jusqu = r.data.jusqu || jusqu;
    while (messages.size > GARDE) messages.delete(Math.min.apply(null, Array.from(messages.keys())));
    const muet = r.data.muetJusqu || 0;
    if (ouverte !== r.data.ouverte || muetJusqu !== muet) change = true;
    ouverte = r.data.ouverte !== false;
    muetJusqu = muet;
    if (change) dessiner();
    if (affiche()) {
      marquerVu(dernierId());
      pastille(false);
    }
  }

  function arreter() {
    if (minuteur) clearInterval(minuteur);
    minuteur = null;
  }

  async function envoyer() {
    const texte = vue.champ.value.trim();
    if (!texte) return;
    vue.envoyer.disabled = true;
    const r = await compte().api('POST', '/api/discussion', { texte: texte });
    vue.envoyer.disabled = false;
    if (r.status !== 201) { dire(r.data.erreur || 'Message non envoyé.', true); return; }
    vue.champ.value = '';
    dire('');
    choisi = 0;
    await lire();
    vue.liste.scrollTop = vue.liste.scrollHeight;
  }

  function construire(zone) {
    zone.textContent = '';
    if (!connecte()) {
      zone.appendChild(el('p', 'chat-regles', 'Connecte-toi à ton compte pour discuter avec les autres joueurs.'));
      vue = null;
      return;
    }
    zone.appendChild(el('p', 'chat-regles', 'Reste gentil. Ne donne jamais ton adresse, ton numéro, ton école ni ton mot de passe. Touche un message pour le signaler.'));
    let fermer = null;
    if (role() === 'admin') {
      fermer = bouton('', () => agir('/api/moderation/reglages', { cle: 'discussion', valeur: ouverte ? 'fermee' : 'ouverte' },
        ouverte ? 'Discussion fermée aux joueurs.' : 'Discussion rouverte.'), 'fermer');
      zone.appendChild(fermer);
    }
    const liste = el('ul', 'chat-liste');
    liste.setAttribute('aria-live', 'polite');
    const form = el('form', 'chat-form');
    const champ = el('input');
    champ.type = 'text';
    champ.maxLength = 200;
    champ.autocomplete = 'off';
    champ.setAttribute('aria-label', 'Ton message');
    const go = el('button', 'chat-go', 'Envoyer');
    go.type = 'submit';
    form.append(champ, go);
    form.addEventListener('submit', (e) => { e.preventDefault(); envoyer(); });
    const etat = el('p', 'chat-etat');
    etat.setAttribute('role', 'status');
    zone.append(liste, form, etat);
    vue = { liste: liste, champ: champ, envoyer: go, etat: etat, fermer: fermer };
    dessiner();
  }

  function ouvrir() {
    arreter();
    choisi = 0;
    construire($('discussionBody'));
    if (!vue) return;
    jusqu = 0;                          // une lecture complète à chaque ouverture
    messages.clear();
    lire().then(() => { if (vue) vue.liste.scrollTop = vue.liste.scrollHeight; });
    minuteur = setInterval(() => {
      if (!affiche()) { arreter(); return; }
      if (!document.hidden) lire();
    }, PAS_MS);
  }

  // La pastille rouge sur le bouton de l'accueil : un message d'un autre joueur pas encore lu
  function pastille(oui) {
    if (tuile) tuile.classList.toggle('a-lire', oui);
  }
  async function verifier() {
    if (!connecte() || affiche() || document.hidden || Date.now() - derniereVerif < 45000) return;
    derniereVerif = Date.now();
    const r = await compte().api('GET', '/api/discussion');
    if (r.status !== 200) return;
    const lu = vu();
    pastille((r.data.messages || []).some((m) => !m.moi && m.id > lu));
  }

  function brancher(bouton) {
    tuile = bouton;
    setTimeout(verifier, 3000);
    setInterval(verifier, 60000);
  }

  window.addEventListener('flappo-session', () => {
    const qui = connecte() ? compte().pseudo() : '';
    if (qui === pseudoConnu) return;
    pseudoConnu = qui;                  // autre compte : rien de l'ancien ne reste à l'écran
    messages.clear();
    jusqu = 0;
    derniereVerif = 0;
    pastille(false);
    setTimeout(verifier, 1500);
  });

  window.Discussion = { ouvrir: ouvrir, brancher: brancher };
})();
