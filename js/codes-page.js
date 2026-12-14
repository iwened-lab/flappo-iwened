/* La page codes.html : relie un compte puis échange des codes.
 * Si le jeu est déjà connecté sur ce navigateur, on se sert de cette connexion.
 * Sinon la connexion faite ici reste en mémoire et disparaît à la fermeture : on ne touche pas à la partie du jeu.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  let session = null;

  function lireSession() {
    try {
      const s = JSON.parse(localStorage.getItem('flappo.session') || 'null');
      return s && /^[0-9a-f]{64}$/.test(s.jeton) ? s : null;
    } catch (e) { return null; }
  }
  function base() {
    return ((localStorage.getItem('flappo.api') || '').trim() || window.FLAPPO_API || '').replace(/\/+$/, '');
  }
  // même numéro d'appareil que dans le jeu (voir compte.js)
  function appareil() {
    let a = localStorage.getItem('appareil.v1') || '';
    if (!/^[0-9a-f]{32}$/.test(a)) {
      a = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
      try { localStorage.setItem('appareil.v1', a); } catch (e) { /* stockage bloqué */ }
    }
    return a;
  }
  async function appel(methode, chemin, corps) {
    const entetes = {};
    if (corps !== undefined) entetes['Content-Type'] = 'application/json';
    if (session) entetes.Authorization = 'Bearer ' + session.jeton;
    try {
      const r = await fetch(base() + chemin, { method: methode, headers: entetes, cache: 'no-store', body: corps === undefined ? undefined : JSON.stringify(corps) });
      let data = {};
      try { data = await r.json(); } catch (e) { data = {}; }
      return { status: r.status, data: data };
    } catch (e) {
      return { status: 0, data: { erreur: 'Pas de réponse du serveur. Vérifie ta connexion.' } };
    }
  }

  function vueCodes() {
    $('connexion').classList.add('hidden');
    $('echange').classList.remove('hidden');
    $('qui').textContent = 'Compte relié : ' + session.pseudo;
    window.FlappoCodes.monter($('codes'), {
      envoyer: async (code) => {
        const r = await appel('POST', '/api/codes/utiliser', { code: code });
        if (r.status === 401) { vueConnexion('Session expirée : reconnecte-toi.'); }
        return r;
      },
      apres: (rep, sortie) => {
        const p = document.createElement('p');
        p.className = 'code-suite';
        p.textContent = rep.type === 'trophees' || rep.type === 'x2_trophees'
          ? 'C’est déjà sur ton compte. Ouvre le jeu pour le voir.'
          : 'Ouvre le jeu (connecté au même compte) pour le recevoir.';
        sortie.appendChild(p);
      }
    });
  }

  function vueConnexion(message) {
    session = null;
    $('echange').classList.add('hidden');
    $('connexion').classList.remove('hidden');
    $('message').textContent = message || '';
  }

  $('formulaire').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pseudo = $('pseudo').value.trim(), mdp = $('mdp').value;
    if (!pseudo || !mdp) { $('message').textContent = 'Écris ton pseudo et ton mot de passe.'; return; }
    $('relier').disabled = true;
    $('message').textContent = 'Connexion…';
    const r = await appel('POST', '/api/connexion', { pseudo: pseudo, motDePasse: mdp, appareil: appareil() });
    $('relier').disabled = false;
    if (r.status !== 200) { $('message').textContent = r.data.erreur || 'Connexion impossible.'; return; }
    session = { jeton: r.data.jeton, pseudo: r.data.pseudo };
    $('mdp').value = '';
    $('message').textContent = '';
    vueCodes();
  });
  $('changer').addEventListener('click', () => vueConnexion(''));

  session = lireSession();
  if (session) vueCodes(); else vueConnexion('');
})();
