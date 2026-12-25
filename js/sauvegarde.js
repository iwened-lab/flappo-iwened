/* Code de sauvegarde : pour garder sa progression quand on n'a pas de compte (nouveau téléphone, nouvelle adresse du site…).
 * « Copier mon code » met toute la progression dans un texte ; « J'ai un code » la remet sur un autre appareil.
 * Rien ne passe par le serveur. Le code ne contient ni mot de passe ni jeton de connexion (flappo.session est exclu).
 * Avec un compte, ce n'est pas utile : la progression est déjà sauvée en ligne, il suffit de se reconnecter.
 */
(function () {
  'use strict';

  const PREFIXE = 'FLAPPO1.';
  const CLE_OK = /^(flappo|best)\.[A-Za-z0-9_.-]{1,60}$/;      // les mêmes clés que la sauvegarde en ligne
  const EXCLUES = ['flappo.session', 'flappo.api'];
  const MAX_CLES = 400, MAX_VALEUR = 20000, MAX_TOTAL = 200 * 1024;

  const enCompte = () => !!(window.FlappoCompte && window.FlappoCompte.connecte && window.FlappoCompte.connecte());

  function collecter() {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (CLE_OK.test(k) && EXCLUES.indexOf(k) < 0) out[k] = localStorage.getItem(k);
    }
    return out;
  }

  // ----- texte <-> octets (base64 sans signes gênants) -----
  function versB64(octets) {
    let s = '';
    for (let i = 0; i < octets.length; i += 0x8000) s += String.fromCharCode.apply(null, octets.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function deB64(t) {
    const s = atob(t.replace(/-/g, '+').replace(/_/g, '/'));
    const o = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
    return o;
  }
  async function passer(octets, flux) {
    const w = flux.writable.getWriter();
    w.write(octets);
    w.close();
    return new Uint8Array(await new Response(flux.readable).arrayBuffer());
  }

  async function fabriquer() {
    const brut = new TextEncoder().encode(JSON.stringify(collecter()));
    if (window.CompressionStream) return PREFIXE + 'z' + versB64(await passer(brut, new CompressionStream('gzip')));
    return PREFIXE + 'p' + versB64(brut);
  }
  async function lireCode(code) {
    const t = String(code || '').replace(/\s+/g, '');
    if (t.indexOf(PREFIXE) !== 0 || t.length < PREFIXE.length + 3) throw new Error('Ce code n’est pas un code de sauvegarde Flappo.');
    const type = t.charAt(PREFIXE.length), charge = t.slice(PREFIXE.length + 1);
    if (type === 'z' && !window.DecompressionStream) throw new Error('Ton navigateur est trop ancien pour lire ce code.');
    if (type !== 'z' && type !== 'p') throw new Error('Code illisible.');
    let d;
    try {
      let octets = deB64(charge);
      if (type === 'z') octets = await passer(octets, new DecompressionStream('gzip'));
      d = JSON.parse(new TextDecoder().decode(octets));
    } catch (e) { throw new Error('Code abîmé : copie-le en entier.'); }
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('Code illisible.');
    const propre = {};
    let nb = 0, total = 0;
    for (const k of Object.keys(d)) {
      if (!CLE_OK.test(k) || EXCLUES.indexOf(k) >= 0 || typeof d[k] !== 'string' || d[k].length > MAX_VALEUR) continue;
      if (++nb > MAX_CLES) break;
      total += k.length + d[k].length;
      if (total > MAX_TOTAL) throw new Error('Ce code est trop gros.');
      propre[k] = d[k];
    }
    if (!nb) throw new Error('Ce code ne contient aucune progression.');
    return propre;
  }

  // ----- l'écran (dans « À propos ») -----
  const el = (tag, classe, texte) => {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    return e;
  };

  function dessiner(zone) {
    zone.textContent = '';
    zone.appendChild(el('b', 'sauv-titre', 'Sauvegarde sans compte'));
    zone.appendChild(el('p', 'sauv-aide', enCompte()
      ? 'Tu as un compte : ta progression est déjà gardée en ligne. Pour la retrouver ailleurs, connecte-toi simplement.'
      : 'Pas de compte ? Copie ton code pour garder tes oiseaux et ton argent en changeant de téléphone ou d’adresse du site.'));
    const msg = el('p', 'sauv-msg');
    msg.setAttribute('role', 'status');
    const ligne = el('div', 'sauv-btns');
    const copier = el('button', 'fete-btn', 'Copier mon code');
    copier.type = 'button';
    const zoneCode = el('textarea', 'sauv-code hidden');
    zoneCode.rows = 3;
    zoneCode.readOnly = true;
    copier.addEventListener('click', async () => {
      msg.textContent = '';
      try {
        const code = await fabriquer();
        zoneCode.value = code;
        zoneCode.classList.remove('hidden');
        zoneCode.focus();
        zoneCode.select();
        let copie = false;
        try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(code); copie = true; } } catch (e) { copie = false; }
        msg.textContent = copie ? 'Code copié ! Garde-le dans un endroit sûr (message à toi-même, notes…).' : 'Copie ce texte en entier et garde-le.';
      } catch (e) { msg.textContent = 'Impossible de fabriquer le code.'; }
    });
    ligne.appendChild(copier);

    if (!enCompte()) {
      const ouvrir = el('button', 'fete-btn', 'J’ai un code');
      ouvrir.type = 'button';
      ligne.appendChild(ouvrir);
      const boite = el('div', 'sauv-import hidden');
      const champ = el('textarea', 'sauv-code');
      champ.rows = 3;
      champ.placeholder = 'Colle ton code ici (il commence par FLAPPO1.)';
      champ.setAttribute('aria-label', 'Code de sauvegarde');
      const charger = el('button', 'fete-btn', 'Charger ce code');
      charger.type = 'button';
      let pret = null;
      champ.addEventListener('input', () => { pret = null; charger.textContent = 'Charger ce code'; msg.textContent = ''; });
      charger.addEventListener('click', async () => {
        try {
          if (!pret) {
            pret = await lireCode(champ.value);
            msg.textContent = 'Code valide : ' + Object.keys(pret).length + ' données. Ça REMPLACE la progression de cet appareil. Appuie encore pour confirmer.';
            charger.textContent = 'Oui, remplacer';
            return;
          }
          const cles = [];
          for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (CLE_OK.test(k) && EXCLUES.indexOf(k) < 0) cles.push(k); }
          cles.forEach((k) => localStorage.removeItem(k));
          Object.keys(pret).forEach((k) => localStorage.setItem(k, pret[k]));
          msg.textContent = 'Progression chargée ! Le jeu redémarre…';
          setTimeout(() => location.reload(), 700);
        } catch (e) { pret = null; charger.textContent = 'Charger ce code'; msg.textContent = e.message || 'Code illisible.'; }
      });
      ouvrir.addEventListener('click', () => { boite.classList.toggle('hidden'); if (!boite.classList.contains('hidden')) champ.focus(); });
      boite.append(champ, charger);
      zone.append(ligne, zoneCode, boite, msg);
    } else {
      zone.append(ligne, zoneCode, msg);
    }
  }

  function init() {
    const zone = document.getElementById('sauvegardeZone');
    if (!zone) return;
    dessiner(zone);
    const details = zone.closest('details');
    if (details) details.addEventListener('toggle', () => { if (details.open) dessiner(zone); });
  }
  window.Sauvegarde = { fabriquer: fabriquer, lireCode: lireCode };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
