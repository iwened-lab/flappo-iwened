/* Sons synthétisés avec le navigateur (aucun fichier audio) : tic-tac de la roue, pièces, fanfares.
 * Le son se coupe avec la case « Son » de l'accueil. Le contexte audio ne démarre qu'après un clic.
 */
(function () {
  'use strict';

  const KEY = 'flappo.sound';
  let on = true;
  let ctx = null, master = null, noise = null;

  try {
    const v = localStorage.getItem(KEY);
    on = v === null ? true : JSON.parse(v) !== false;
  } catch (e) { /* ignoré */ }

  // Crée le contexte audio à la première demande (après un clic, comme l'exige le navigateur)
  function ensure() {
    if (!on) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.6;
      master.connect(ctx.destination);
      // un petit bruit blanc, réutilisé pour les « whoosh »
      noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.5), ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => { /* le navigateur refuse : pas de son */ });
    return ctx;
  }

  // Une note courte : son sec, avec une enveloppe qui s'éteint vite
  function blip(freq, dur, type, vol, delay, slide) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
  }

  // Bruit filtré qui balaie les fréquences : le « whoosh » du départ de la roue
  function whoosh(dur, vol, fromHz, toHz) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noise;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(fromHz, t0);
    f.frequency.exponentialRampToValueAtTime(toHz, t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  // Notes de fanfare, du plus simple au plus rare
  const SCALE = [523, 659, 784, 1047, 1319, 1568];

  window.Sound = {
    isOn: () => on,
    setOn: function (v) {
      on = !!v;
      try { localStorage.setItem(KEY, JSON.stringify(on)); } catch (e) { /* ignoré */ }
      if (on) ensure();
    },
    // À appeler au premier clic utile (bouton TOURNER, par exemple)
    unlock: function () { ensure(); },
    // Clic de la roue : aigu et sec. strength de 0 (lent) à 1 (vite)
    tick: function (strength) {
      const s = Math.max(0.15, Math.min(1, strength || 1));
      blip(1500 + Math.random() * 300, 0.03, 'square', 0.09 * s, 0, 0.7);
      blip(260, 0.025, 'triangle', 0.08 * s, 0);
    },
    whoosh: function () { whoosh(1.3, 0.35, 280, 2600); },
    // Pièces qui tombent : plus le gain est gros, plus il y en a
    coin: function (level) {
      const n = 1 + (level || 0);
      for (let i = 0; i < n; i++) {
        blip(1320, 0.1, 'triangle', 0.2, i * 0.07);
        blip(1760, 0.16, 'triangle', 0.18, i * 0.07 + 0.06);
      }
    },
    // Fanfare, de plus en plus longue pour les raretés (level 0 à 6)
    fanfare: function (level) {
      const lv = Math.max(0, Math.min(6, level || 0));
      const n = 2 + lv;
      for (let i = 0; i < n; i++) {
        blip(SCALE[Math.min(i, SCALE.length - 1)], 0.26, 'triangle', 0.2, i * 0.1);
        blip(SCALE[Math.min(i, SCALE.length - 1)] * 2, 0.2, 'sine', 0.05, i * 0.1);
      }
      if (lv >= 5) whoosh(1.6, 0.25, 900, 4200);
    },
    // Petit son grave, quand on perd la mise
    thud: function () { blip(180, 0.22, 'sine', 0.25, 0, 0.6); }
  };
})();
