/* Socle commun : registre des jeux, raretés, cosmétiques (oiseaux, accessoires, tuyaux, décors) et dessins partagés */
(function () {
  'use strict';

  const INK = '#2d2a3e';                  // contour : violet très sombre, plus doux que le noir pur
  const LW = 3;                           // épaisseur des contours (unités de jeu)
  const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

  // Raretés, de la plus courante à la plus rare. dup = Flappo Money donnés si on tombe sur un cosmétique déjà possédé.
  const RARITY = {
    commun: { id: 'commun', name: 'Commun', color: '#9aa3b2', dup: 20 },
    rare: { id: 'rare', name: 'Rare', color: '#3b82f6', dup: 60 },
    epique: { id: 'epique', name: 'Épique', color: '#a855f7', dup: 150 },
    atypique: { id: 'atypique', name: 'Atypique', color: '#10b981', dup: 300 },
    superrare: { id: 'superrare', name: 'Super rare', color: '#ec4899', dup: 800 },
    ultra: { id: 'ultra', name: 'Ultra rare', color: '#fbbf24', dup: 2500 },
    // Au-dessus de l'ultra : obtenue par fusion de deux oiseaux ultra, et par la Boutique (univers PC)
    intergalactique: { id: 'intergalactique', name: 'Intergalactique', color: '#22d3ee', dup: 6000 },
    // Tout en haut : la rareté « Admin », réservée aux skins des créateurs du jeu (rouge, avec des flammes ; elle ne s'obtient pas par fusion)
    impossible: { id: 'impossible', name: 'Admin', color: '#ef1a1a', dup: 20000 },
    // Aussi « Admin » à l'écran : la fusion des deux créateurs, avec des flammes encore plus hautes. Elle ne s'obtient jamais par fusion.
    ultramega: { id: 'ultramega', name: 'Admin', color: '#ff1744', dup: 60000 }
  };

  // Chaque cosmétique porte : r = rareté, need = meilleur score requis (ou 'secret', 'secret2' pour les codes,
  // 'none' pour boutique ou roue seulement, 'event' Admin Abuse, 'trophee' chemin des trophées), price = prix à la Boutique (0 = pas en vente).
  const BIRDS = [
    { id: 'jaune', name: 'Jaune', r: 'commun', need: 0, price: 0, body: '#ffd43b', belly: '#fff3b0', wing: '#ffffff', tail: '#f08c00' },
    { id: 'bleu', name: 'Bleu ciel', r: 'commun', need: 5, price: 60, body: '#4cc9f0', belly: '#e6f9ff', wing: '#ffffff', tail: '#2a8fc4' },
    { id: 'rouge', name: 'Rouge feu', r: 'rare', need: 10, price: 150, body: '#ff5d5d', belly: '#ffe0dc', wing: '#ffd166', tail: '#c92a2a' },
    { id: 'vert', name: 'Vert menthe', r: 'rare', need: 15, price: 300, body: '#6ddc8a', belly: '#e6ffee', wing: '#ffffff', tail: '#2b9e5e' },
    { id: 'rose', name: 'Rose bonbon', r: 'rare', need: 25, price: 600, body: '#ff8fd0', belly: '#ffe6f6', wing: '#ffffff', tail: '#d6479a' },
    { id: 'violet', name: 'Violet néon', r: 'epique', need: 40, price: 1200, body: '#b388ff', belly: '#f1e8ff', wing: '#ffffff', tail: '#6a3fd1' },
    { id: 'galaxie', name: 'Galaxie', r: 'superrare', need: 80, price: 5000, body: '#2e2a7a', belly: '#6f63ff', wing: '#8f85ff', tail: '#15133f', stars: true },
    { id: 'or', name: 'Or royal', r: 'ultra', need: 'secret', price: 0, body: '#f2a900', belly: '#fff6c9', wing: '#fff1a8', tail: '#b07800', metal: true },
    { id: 'furry', name: 'Furry', r: 'superrare', need: 'secret2', price: 0, body: '#ff8a3d', belly: '#ffb374', wing: '#ff7a1a', tail: '#d9531e', look: 'furry' },
    { id: 'asterion', name: 'Asterion', r: 'ultra', need: 'secret2', price: 0, body: '#f2c9a0', belly: '#f2c9a0', wing: '#e9b98f', tail: '#2a1d15', look: 'asterion', beak: '#e3a27c' },
    // Nouveaux oiseaux : motifs (pattern) et couleur du motif (dot)
    { id: 'corail', name: 'Corail', r: 'commun', need: 3, price: 60, body: '#ff7f73', belly: '#ffe3dd', wing: '#ffffff', tail: '#c2453a', pattern: 'spots', dot: '#ffb3a8' },
    { id: 'lilas', name: 'Lilas', r: 'commun', need: 8, price: 90, body: '#c9a7ff', belly: '#f3ebff', wing: '#ffffff', tail: '#7b56c7', pattern: 'stripes', dot: '#ffffff' },
    { id: 'turquoise', name: 'Turquoise', r: 'commun', need: 12, price: 120, body: '#2ec4b6', belly: '#d9fff9', wing: '#ffffff', tail: '#17807a', pattern: 'spots', dot: '#9ff0e8' },
    { id: 'sable', name: 'Sable', r: 'rare', need: 18, price: 250, body: '#e0b97a', belly: '#fff0d1', wing: '#fff7e6', tail: '#9a6b2f', pattern: 'stripes', dot: '#c08a3e' },
    { id: 'pompier', name: 'Pompier', r: 'rare', need: 22, price: 300, body: '#ff7a1a', belly: '#ffd6a0', wing: '#ffffff', tail: '#c2410c', pattern: 'gradient', dot: '#ffd23f' },
    { id: 'nuage', name: 'Nuage', r: 'rare', need: 28, price: 350, body: '#9fd8ff', belly: '#ffffff', wing: '#ffffff', tail: '#4a90c2', pattern: 'spots', dot: '#ffffff' },
    { id: 'chocolat', name: 'Chocolat', r: 'rare', need: 33, price: 400, body: '#7b4a2b', belly: '#c99a6b', wing: '#e7c9a4', tail: '#4a2a16', pattern: 'spots', dot: '#4a2a16' },
    { id: 'arcenciel', name: 'Arc-en-ciel', r: 'epique', need: 45, price: 900, body: '#ffffff', belly: '#fff8e8', wing: '#ffffff', tail: '#888888', pattern: 'rainbow' },
    { id: 'neon', name: 'Vert néon', r: 'epique', need: 50, price: 1000, body: '#39ff14', belly: '#d9ffd0', wing: '#ffffff', tail: '#0f9d0a', pattern: 'glow', dot: '#7dff5a' },
    { id: 'cristal', name: 'Cristal', r: 'atypique', need: 75, price: 2000, body: '#bfefff', belly: '#ffffff', wing: '#e1f7ff', tail: '#58b6d8', pattern: 'crystal', dot: '#ffffff' },
    { id: 'magma', name: 'Magma', r: 'atypique', need: 90, price: 2500, body: '#5b1a12', belly: '#ff7a3d', wing: '#ff4a1c', tail: '#ff4a1c', pattern: 'spots', dot: '#ffb020' },
    { id: 'zebre', name: 'Zèbre', r: 'superrare', need: 'none', price: 5000, body: '#f5f5f5', belly: '#ffffff', wing: '#ffffff', tail: '#222222', pattern: 'stripes', dot: '#222222' },
    { id: 'soleil', name: 'Soleil', r: 'ultra', need: 'none', price: 10000, body: '#fff27a', belly: '#fffbd1', wing: '#ffe066', tail: '#f59e0b', pattern: 'glow', dot: '#fff7a8' },
    // Nouveaux oiseaux (raretés provisoires, à ajuster) : lave, feu, New York, street, nerd, univers PC
    { id: 'obsidienne', name: 'Obsidienne', r: 'atypique', need: 'none', price: 2000, body: '#1f1b24', belly: '#3a2f3d', wing: '#2a2430', tail: '#120f16', pattern: 'crystal', dot: '#ff7a1a' },
    { id: 'feu', name: 'Feu', r: 'epique', need: 'none', price: 1100, body: '#ff3b1f', belly: '#ffd166', wing: '#ffb703', tail: '#ff6b00', pattern: 'glow', dot: '#ffb020' },
    { id: 'taxi', name: 'Taxi new-yorkais', r: 'rare', need: 'none', price: 450, body: '#ffd60a', belly: '#fff7c2', wing: '#1b1b1b', tail: '#1b1b1b', pattern: 'stripes', dot: '#1b1b1b' },
    { id: 'street', name: 'Street', r: 'atypique', need: 'none', price: 1800, body: '#5c677d', belly: '#aab4c8', wing: '#3d4456', tail: '#2c3140', look: 'street' },
    { id: 'nerd', name: 'Nerd', r: 'rare', need: 'none', price: 500, body: '#ffe066', belly: '#fff6c2', wing: '#ffd23f', tail: '#e0a800', look: 'nerd' },
    { id: 'gamer', name: 'Gamer', r: 'intergalactique', need: 'none', price: 25000, body: '#1e1b4b', belly: '#f2c9a0', wing: '#312e81', tail: '#0f0d2e', pattern: 'glow', dot: '#22d3ee', stars: true, look: 'headset' },
    // Dessins de Iwen (raretés et prix provisoires) : le diable (cornes), Myshoo l'ange (auréole), Guignolo (lunettes et cheveux noirs)
    { id: 'diable', name: 'Diable', r: 'superrare', need: 'none', price: 4000, body: '#ed1c24', belly: '#ffc2c2', wing: '#b5121b', tail: '#7a0a10', look: 'diable' },
    { id: 'ange', name: 'Myshoo', r: 'superrare', need: 'trophee', price: 0, body: '#ffa86a', belly: '#ffd2a6', wing: '#ffc08a', tail: '#e8905a', look: 'ange', beak: '#ffa86a' },
    { id: 'guignolo', name: 'Guignolo', r: 'epique', need: 'trophee', price: 0, body: '#ffa366', belly: '#ffd2a8', wing: '#ff9150', tail: '#c06a35', look: 'guignolo', beak: '#ffa366' },
    // Dessin de Iwen : Renan, peau claire, grandes boucles noires qui partent derrière et mèche blonde
    { id: 'renan', name: 'Renan', r: 'ultra', need: 'trophee', price: 0, body: '#dcae88', belly: '#edcaa9', wing: '#cc9873', tail: '#b0805a', look: 'renan', beak: '#ff9f1c' },
    // Têtes dessinées en image (assets/skin-*.png) : JEF et Jean Fils. need 'event' : roue Admin Abuse ;
    // need 'trophee' : chemin des trophées seulement (Myshoo, Guignolo, Renan)
    { id: 'jef', name: 'JEF', r: 'ultra', need: 'event', price: 0, body: '#f7a046', belly: '#ffd7a6', wing: '#c9c6d2', tail: '#8f8b9c', look: 'image', img: 'assets/skin-jef.png' },
    { id: 'jeanfils', name: 'Jean Fils', r: 'superrare', need: 'event', price: 0, body: '#ff9ed2', belly: '#ffe0f1', wing: '#4cc9f0', tail: '#2a8fc4', look: 'image', img: 'assets/skin-jeanfils.png' }
  ];

  const ACCESSORIES = [
    { id: 'aucun', name: 'Nu', r: 'commun', need: 0, price: 0 },
    { id: 'casquette', name: 'Casquette', r: 'commun', need: 3, price: 50 },
    { id: 'fleur', name: 'Fleur', r: 'commun', need: 4, price: 70 },
    { id: 'bandana', name: 'Bandana', r: 'commun', need: 6, price: 90 },
    { id: 'noeud', name: 'Nœud papillon', r: 'commun', need: 9, price: 90 },
    { id: 'bonnet', name: 'Bonnet', r: 'commun', need: 11, price: 110 },
    { id: 'lunettes', name: 'Lunettes', r: 'rare', need: 12, price: 200 },
    { id: 'hautdeforme', name: 'Haut-de-forme', r: 'rare', need: 18, price: 350 },
    { id: 'diademe', name: 'Diadème', r: 'rare', need: 20, price: 320 },
    { id: 'cornes', name: 'Cornes de diable', r: 'rare', need: 24, price: 360 },
    { id: 'monocle', name: 'Monocle', r: 'rare', need: 26, price: 380 },
    { id: 'couronne', name: 'Couronne', r: 'epique', need: 30, price: 700 },
    { id: 'solaires', name: 'Lunettes de soleil', r: 'rare', need: 34, price: 420 },
    { id: 'sombrero', name: 'Sombrero', r: 'epique', need: 42, price: 900 },
    { id: 'pirate', name: 'Tricorne pirate', r: 'epique', need: 48, price: 1000 },
    { id: 'ecouteurs', name: 'Casque audio', r: 'epique', need: 55, price: 1100 },
    { id: 'halo', name: 'Auréole', r: 'atypique', need: 60, price: 1500 },
    { id: 'coeur', name: 'Lunettes cœur', r: 'atypique', need: 66, price: 1600 },
    { id: 'flamme', name: 'Flamme', r: 'atypique', need: 80, price: 2000 },
    { id: 'viking', name: 'Casque viking', r: 'atypique', need: 88, price: 2200 },
    { id: 'couronne_cristal', name: 'Couronne de cristal', r: 'superrare', need: 'none', price: 5000 },
    { id: 'chapeau', name: 'Chapeau Israël', r: 'superrare', need: 'secret2', price: 0 },
    { id: 'coupe', name: 'Coupe de cheveux', r: 'ultra', need: 'secret2', price: 0 }
  ];

  const PIPES = [
    { id: 'vert', name: 'Vert', r: 'commun', need: 0, price: 0, main: '#63c93e', light: '#b8f08a', dark: '#2f7d1c' },
    { id: 'rose', name: 'Bonbon', r: 'commun', need: 5, price: 100, main: '#ff8fd0', light: '#ffe0f5', dark: '#c2407f' },
    { id: 'chocolat', name: 'Chocolat', r: 'commun', need: 8, price: 110, main: '#6f4e37', light: '#c8a27a', dark: '#3e2a1c' },
    { id: 'glace', name: 'Glace', r: 'rare', need: 10, price: 150, main: '#4fb3ff', light: '#c4ecff', dark: '#1d5fb0' },
    { id: 'violet', name: 'Violet', r: 'rare', need: 14, price: 180, main: '#a855f7', light: '#e9d5ff', dark: '#6b21a8' },
    { id: 'cuivre', name: 'Cuivre', r: 'rare', need: 28, price: 350, main: '#b87333', light: '#f2c7a0', dark: '#6b3e1e' },
    { id: 'lave', name: 'Lave', r: 'epique', need: 20, price: 400, main: '#ff6f3c', light: '#ffc2a3', dark: '#a8321a' },
    { id: 'nuit', name: 'Nuit', r: 'epique', need: 52, price: 1000, main: '#312e81', light: '#818cf8', dark: '#1e1b4b' },
    { id: 'neon', name: 'Néon', r: 'atypique', need: 70, price: 2000, main: '#39ff14', light: '#d9ffcc', dark: '#0f7a06' },
    { id: 'diamant', name: 'Diamant', r: 'superrare', need: 'none', price: 5000, main: '#e0f7ff', light: '#ffffff', dark: '#7dd3fc' },
    { id: 'or', name: 'Or', r: 'ultra', need: 'secret', price: 0, main: '#e89b00', light: '#ffe27a', dark: '#8a5a00' },
    { id: 'pc', name: 'Néon Gamer', r: 'intergalactique', need: 'none', price: 25000, main: '#22d3ee', light: '#e0fbff', dark: '#0e7490' }
  ];

  const BACKGROUNDS = [
    { id: 'jour', name: 'Jour', r: 'commun', need: 0, price: 0, top: '#4cc9f0', bottom: '#d9f6ff', hill: '#8ee36b', hill2: '#5cc24a',
      cloud: '#ffffff', ground: '#8be04e', groundDark: '#6cc13a', dirt: '#f3d27e', dirtDark: '#e0b35a', ui: '#4cc9f0', sun: '#ffe066' },
    { id: 'coucher', name: 'Coucher', r: 'commun', need: 8, price: 120, top: '#ff7a59', bottom: '#ffd29a', hill: '#f08a5d', hill2: '#c8553d',
      cloud: '#ffe9d6', ground: '#f4a259', groundDark: '#e08a3e', dirt: '#e9c46a', dirtDark: '#d4a84b', ui: '#ff7a59', sun: '#ffd166' },
    { id: 'desert', name: 'Désert', r: 'commun', need: 6, price: 110, theme: 'desert', top: '#ffb86b', bottom: '#fde68a', hill: '#e0a458', hill2: '#c98432',
      cloud: '#fff7e0', ground: '#e6b96a', groundDark: '#c99a4f', dirt: '#d4a25a', dirtDark: '#b8843d', ui: '#f59e0b', sun: '#fff3b0' },
    { id: 'neige', name: 'Neige', r: 'commun', need: 10, price: 140, theme: 'snow', top: '#a5d8ff', bottom: '#f1faff', hill: '#ffffff', hill2: '#dbeafe',
      cloud: '#ffffff', ground: '#e0f2fe', groundDark: '#bae6fd', dirt: '#cbd5e1', dirtDark: '#94a3b8', ui: '#60a5fa' },
    { id: 'nuit', name: 'Nuit', r: 'rare', need: 20, price: 400, top: '#1b1a4a', bottom: '#4b3d8f', hill: '#2d2b6b', hill2: '#211f55',
      cloud: '#7e78c9', ground: '#3e8e6a', groundDark: '#2f7356', dirt: '#5b4a7a', dirtDark: '#48396a', ui: '#a78bfa', moon: true, stars: true },
    { id: 'aurore', name: 'Aurore', r: 'rare', need: 16, price: 250, theme: 'aurora', stars: true, top: '#0b1d3a', bottom: '#1f4e5f', hill: '#1b6b6b', hill2: '#134e4a',
      cloud: '#2dd4bf', ground: '#134e4a', groundDark: '#0f3d3a', dirt: '#0b2b2b', dirtDark: '#082020', ui: '#2dd4bf' },
    { id: 'ocean', name: 'Océan', r: 'rare', need: 24, price: 300, theme: 'ocean', top: '#0077b6', bottom: '#90e0ef', hill: '#48cae4', hill2: '#0096c7',
      cloud: '#caf0f8', ground: '#f4e3b5', groundDark: '#e0c98a', dirt: '#d9b875', dirtDark: '#c49e55', ui: '#0096c7' },
    { id: 'foret', name: 'Forêt', r: 'rare', need: 30, price: 380, theme: 'forest', top: '#8fd3a8', bottom: '#e9ffe9', hill: '#3f9e5c', hill2: '#2b7a44',
      cloud: '#ffffff', ground: '#5bb85d', groundDark: '#3e8e41', dirt: '#8b5a2b', dirtDark: '#6b4220', ui: '#2b7a44' },
    { id: 'espace', name: 'Espace', r: 'epique', need: 50, price: 1100, theme: 'space', stars: true, top: '#05010f', bottom: '#2a1b5c', hill: '#2c2368', hill2: '#1d1748',
      cloud: '#3b2f7a', ground: '#6d5bd0', groundDark: '#4f3fb0', dirt: '#3d2f7a', dirtDark: '#2e2360', ui: '#a78bfa' },
    { id: 'braise', name: 'Braise', r: 'epique', need: 56, price: 1000, theme: 'embers', top: '#2a0a05', bottom: '#ff6a3d', hill: '#7a1f10', hill2: '#4a0f08',
      cloud: '#ff8c5a', ground: '#8a2e18', groundDark: '#5e1d0e', dirt: '#3a0f08', dirtDark: '#2a0a05', ui: '#ff6a3d' },
    { id: 'ville', name: 'Ville', r: 'atypique', need: 72, price: 2200, theme: 'city', stars: true, top: '#0f172a', bottom: '#334155', hill: '#1e293b', hill2: '#111827',
      cloud: '#64748b', ground: '#374151', groundDark: '#1f2937', dirt: '#4b5563', dirtDark: '#374151', ui: '#facc15' },
    { id: 'sakura', name: 'Cerisier', r: 'atypique', need: 85, price: 2600, theme: 'sakura', top: '#ffc8dd', bottom: '#fff0f6', hill: '#ffb3c6', hill2: '#ff8fab',
      cloud: '#ffffff', ground: '#b5e48c', groundDark: '#8ec65a', dirt: '#c9a27a', dirtDark: '#a98260', ui: '#ff8fab' },
    { id: 'israel', name: 'Israël', r: 'superrare', need: 'secret2', price: 0, theme: 'israel', top: '#1e90d6', bottom: '#eaf6ff', hill: '#bfe3f7', hill2: '#8fcbef',
      cloud: '#ffffff', ground: '#f2e2b0', groundDark: '#dcc88f', dirt: '#e8cf8f', dirtDark: '#d4b874', ui: '#1e90d6' },
    { id: 'asterion', name: 'Astérion', r: 'ultra', need: 'secret2', price: 0, theme: 'asterion', clouds: false, top: '#241812', bottom: '#5a2c22', hill: '#6b2e26', hill2: '#44201a',
      cloud: '#4a2a22', ground: '#8a5a3b', groundDark: '#6d4128', dirt: '#4a2c1a', dirtDark: '#3a2014', ui: '#e63946' },
    { id: 'furry', name: 'Furry', r: 'superrare', need: 'secret2', price: 0, theme: 'furry', top: '#b5246b', bottom: '#ff9a5c', hill: '#ff8a3d', hill2: '#d9531e',
      cloud: '#ffd7b0', ground: '#ff9f3d', groundDark: '#e27320', dirt: '#7a3a1a', dirtDark: '#5e2a10', ui: '#ff5a1f' },
    { id: 'or', name: 'Or', r: 'ultra', need: 'secret', price: 0, top: '#ffd84d', bottom: '#fff4c2', hill: '#f7c04a', hill2: '#e6a222',
      cloud: '#fffbe6', ground: '#ffc93c', groundDark: '#f0b020', dirt: '#f9dc7a', dirtDark: '#e9c25a', ui: '#f59e0b', sun: '#fff7d1' },
    { id: 'retro', name: 'Rétro', r: 'superrare', need: 'none', price: 5000, theme: 'retro', top: '#2d0a4e', bottom: '#ff5fa2', hill: '#2a1a5e', hill2: '#1b0f3d',
      cloud: '#ff8fb8', ground: '#ff3d8b', groundDark: '#c71f6a', dirt: '#4a1a5a', dirtDark: '#321040', ui: '#ff3d8b' },
    { id: 'arcenciel', name: 'Arc-en-ciel', r: 'ultra', need: 'none', price: 10000, theme: 'rainbow', top: '#dff6ff', bottom: '#ffffff', hill: '#bde0fe', hill2: '#a2d2ff',
      cloud: '#ffffff', ground: '#b8f2a1', groundDark: '#8fe27a', dirt: '#f2d18a', dirtDark: '#d9b66a', ui: '#4cc9f0' },
    { id: 'setup', name: 'Setup Gamer', r: 'intergalactique', need: 'none', price: 30000, theme: 'gamer', stars: true, top: '#07031a', bottom: '#1e1b4b', hill: '#1b1640', hill2: '#120e2e',
      cloud: '#312e81', ground: '#0b0a1f', groundDark: '#070616', dirt: '#14112e', dirtDark: '#0c0a20', ui: '#22d3ee' }
  ];

  const U = {};
  U.scale = 1;   // pixels d'écran par unité de jeu, réglé par app.js : tout est dessiné à cette résolution, donc net
  // dessins ajoutés par skins.js : corps d'oiseaux, accessoires et motifs de tuyaux
  U.looks = {};
  U.accs = {};
  U.deco = {};
  // Un pseudo écrit selon le rôle : admin en doré avec une couronne, modérateur en rouge, joueur en noir
  U.pseudo = function (nom, role) {
    const sorte = role === 'admin' || role === 'modo' ? role : 'joueur';
    const e = document.createElement('span');
    e.className = 'pseudo pseudo-' + sorte;
    if (sorte === 'admin') {
      const couronne = document.createElement('span');
      couronne.className = 'couronne';
      couronne.setAttribute('role', 'img');
      couronne.setAttribute('aria-label', 'Admin');
      couronne.innerHTML = '<svg viewBox="0 0 24 20" focusable="false" aria-hidden="true">' +
        '<path d="M3 16 L2 4 L8 9 L12 2 L16 9 L22 4 L21 16 Z" fill="#ffd43b" stroke="#2d2a3e" stroke-width="2" stroke-linejoin="round"/>' +
        '<rect x="3" y="16" width="18" height="3" rx="1" fill="#f59f00" stroke="#2d2a3e" stroke-width="1.6"/>' +
        '<circle cx="12" cy="12" r="2" fill="#ef4444"/></svg>';
      e.appendChild(couronne);
    }
    const texte = document.createElement('span');
    texte.className = 'pseudo-nom';
    texte.textContent = String(nom || '?');
    e.appendChild(texte);
    return e;
  };

  U.canvasOf = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };

  // Générateur pseudo-aléatoire à graine : les décors sont toujours identiques
  U.rng = function (seed) {
    return function () {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
  };

  U.rr = function (g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };

  // ---------- Icônes en couleur (dessinées à la main, dans le style du jeu : contour violet foncé).
  // Pas d'emoji : certains PC n'affichent pas les emojis. U.icon('bird') renvoie le balisage du SVG.
  const ICONS = {
    home: '<path d="M3 12.2 12 4l9 8.2Z" fill="#ff5d5d" stroke="#2d2a3e" stroke-width="1.6" stroke-linejoin="round"/><rect x="5.5" y="11" width="13" height="9.5" rx="1" fill="#fff7c2" stroke="#2d2a3e" stroke-width="1.6"/><rect x="10" y="14" width="4" height="6.5" rx="0.8" fill="#4cc9f0" stroke="#2d2a3e" stroke-width="1.4"/>',
    close: '<path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
    bird: '<path d="M4.6 13 1.8 10.4l.4 5.2Z" fill="#f08c00" stroke="#2d2a3e" stroke-width="1.4" stroke-linejoin="round"/><ellipse cx="11" cy="13" rx="7.5" ry="5.6" fill="#ffd43b" stroke="#2d2a3e" stroke-width="1.6"/><ellipse cx="11.5" cy="15.2" rx="4.3" ry="2.5" fill="#fff3b0"/><path d="M17.8 12 22 10.6l-3.4 4.2Z" fill="#ff9f1c" stroke="#2d2a3e" stroke-width="1.4" stroke-linejoin="round"/><circle cx="14.6" cy="10.4" r="2" fill="#ffffff" stroke="#2d2a3e" stroke-width="1.2"/><circle cx="15" cy="10.4" r="0.95" fill="#2d2a3e"/>',
    hat: '<rect x="7" y="3" width="10" height="11" rx="1.2" fill="#2d2a3e"/><rect x="7" y="10.8" width="10" height="2.8" fill="#e63946"/><ellipse cx="12" cy="15.6" rx="8" ry="2.3" fill="#2d2a3e"/>',
    pipe: '<rect x="2" y="9" width="20" height="6" rx="1" fill="#63c93e" stroke="#2d2a3e" stroke-width="1.6"/><rect x="0.8" y="7" width="4" height="10" rx="1" fill="#b8f08a" stroke="#2d2a3e" stroke-width="1.5"/><rect x="19.2" y="7" width="4" height="10" rx="1" fill="#2f7d1c" stroke="#2d2a3e" stroke-width="1.5"/><path d="M5 11.2h9" stroke="#e9ffd6" stroke-width="1.4" stroke-linecap="round"/>',
    sunset: '<circle cx="12" cy="12.5" r="5.5" fill="#ffd166" stroke="#2d2a3e" stroke-width="1.6"/><path d="M2.5 16.5Q12 9 21.5 16.5V20.5H2.5Z" fill="#8ee36b" stroke="#2d2a3e" stroke-width="1.6" stroke-linejoin="round"/>',
    dna: '<circle cx="9" cy="12" r="5.6" fill="#4cc9f0" stroke="#2d2a3e" stroke-width="1.6"/><circle cx="15" cy="12" r="5.6" fill="#ff8fd0" stroke="#2d2a3e" stroke-width="1.6"/>',
    lock: '<path d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3" fill="none" stroke="#2d2a3e" stroke-width="2.2"/><rect x="5" y="11" width="14" height="10" rx="2" fill="#ffc93c" stroke="#2d2a3e" stroke-width="1.6"/><circle cx="12" cy="15.4" r="1.5" fill="#2d2a3e"/><rect x="11.3" y="15.4" width="1.4" height="2.8" fill="#2d2a3e"/>',
    unlock: '<path d="M7.5 11V8a4.5 4.5 0 0 1 8.9-1" fill="none" stroke="#2d2a3e" stroke-width="2.2" stroke-linecap="round"/><rect x="5" y="11" width="14" height="10" rx="2" fill="#ffc93c" stroke="#2d2a3e" stroke-width="1.6"/><circle cx="12" cy="15.4" r="1.5" fill="#2d2a3e"/><rect x="11.3" y="15.4" width="1.4" height="2.8" fill="#2d2a3e"/>',
    wheel: '<path d="M12 12V3a9 9 0 0 1 9 9Z" fill="#ff5d5d"/><path d="M12 12h9a9 9 0 0 1-9 9Z" fill="#4cc9f0"/><path d="M12 12v9a9 9 0 0 1-9-9Z" fill="#ffd43b"/><path d="M12 12H3a9 9 0 0 1 9-9Z" fill="#6ddc8a"/><circle cx="12" cy="12" r="9" fill="none" stroke="#2d2a3e" stroke-width="1.6"/><circle cx="12" cy="12" r="2.4" fill="#ffffff" stroke="#2d2a3e" stroke-width="1.4"/>',
    check: '<circle cx="12" cy="12" r="9.5" fill="#6ddc8a" stroke="#2d2a3e" stroke-width="1.6"/><path d="M7.4 12.4 10.4 15.4 16.6 9" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    sparkle: '<path d="M12 2.5 14 10l7.5 2-7.5 2-2 7.5-2-7.5-7.5-2 7.5-2Z" fill="#fde047" stroke="#2d2a3e" stroke-width="1.4" stroke-linejoin="round"/>',
    box: '<rect x="3.5" y="9.5" width="17" height="11.5" rx="1.2" fill="#a855f7" stroke="#2d2a3e" stroke-width="1.6"/><rect x="2.3" y="6.2" width="19.4" height="4.4" rx="1" fill="#c084fc" stroke="#2d2a3e" stroke-width="1.6"/><rect x="10.3" y="6.2" width="3.4" height="14.8" fill="#fff1a8" stroke="#2d2a3e" stroke-width="1.1"/><path d="M12 6C8.6 6 7.2 3.4 8.8 2.6S12 4 12 6Zm0 0c3.4 0 4.8-2.6 3.2-3.4S12 4 12 6Z" fill="#ffd43b" stroke="#2d2a3e" stroke-width="1.2" stroke-linejoin="round"/>',
    calc: '<rect x="5" y="2.5" width="14" height="19" rx="2.2" fill="#c9d3e6" stroke="#2d2a3e" stroke-width="1.6"/><rect x="7.5" y="5" width="9" height="4.5" rx="0.8" fill="#b8f08a" stroke="#2d2a3e" stroke-width="1.3"/><rect x="7.4" y="11.6" width="2.8" height="2.6" rx="0.6" fill="#ff9f1c" stroke="#2d2a3e" stroke-width="1"/><rect x="10.6" y="11.6" width="2.8" height="2.6" rx="0.6" fill="#ffffff" stroke="#2d2a3e" stroke-width="1"/><rect x="13.8" y="11.6" width="2.8" height="2.6" rx="0.6" fill="#ffffff" stroke="#2d2a3e" stroke-width="1"/><rect x="7.4" y="15.6" width="2.8" height="2.6" rx="0.6" fill="#ffffff" stroke="#2d2a3e" stroke-width="1"/><rect x="10.6" y="15.6" width="2.8" height="2.6" rx="0.6" fill="#ffffff" stroke="#2d2a3e" stroke-width="1"/><rect x="13.8" y="15.6" width="2.8" height="2.6" rx="0.6" fill="#6ddc8a" stroke="#2d2a3e" stroke-width="1"/>',
    net: '<path d="M5 9h14l-2 9H7Z" fill="#7dd3fc" stroke="#2d2a3e" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 9l1 9M12 9v9M15 9l-1 9" stroke="#2d2a3e" stroke-width="1"/><path d="M4 9h16" stroke="#2d2a3e" stroke-width="2" stroke-linecap="round"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0Z" fill="#ffd43b" stroke="#2d2a3e" stroke-width="1.5" stroke-linejoin="round"/><path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 4.4M17 6h2.5a2.5 2.5 0 0 1-2.6 4.4" fill="none" stroke="#2d2a3e" stroke-width="1.5"/><rect x="10.5" y="14" width="3" height="4" fill="#ffd43b" stroke="#2d2a3e" stroke-width="1.3"/><rect x="7.5" y="18" width="9" height="2.6" rx="1" fill="#c98a4b" stroke="#2d2a3e" stroke-width="1.3"/>',
    drawer: '<rect x="3" y="3" width="18" height="18" rx="2.2" fill="#c98a4b" stroke="#2d2a3e" stroke-width="1.6"/><rect x="5.5" y="5.5" width="13" height="5" rx="1" fill="#e9b07a" stroke="#2d2a3e" stroke-width="1.2"/><rect x="5.5" y="13.5" width="13" height="5" rx="1" fill="#e9b07a" stroke="#2d2a3e" stroke-width="1.2"/><rect x="10.5" y="7.6" width="3" height="1.3" rx="0.6" fill="#2d2a3e"/><rect x="10.5" y="15.6" width="3" height="1.3" rx="0.6" fill="#2d2a3e"/>',
    cart: '<path d="M2.5 4h2.6l2.3 10.4h10.4l2.2-7.4H6.3" fill="none" stroke="#2d2a3e" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.6 8.5h13.6l-2.1 6.2H8.6Z" fill="#ff9f1c" stroke="#2d2a3e" stroke-width="1.5" stroke-linejoin="round"/><circle cx="9" cy="19.6" r="1.7" fill="#2d2a3e"/><circle cx="17" cy="19.6" r="1.7" fill="#2d2a3e"/>',
    bolt: '<path d="M13.5 2.5 4.5 13.5h6.2l-1.2 8 9-11.2h-6.2Z" fill="#fde047" stroke="#2d2a3e" stroke-width="1.6" stroke-linejoin="round"/>',
    medal: '<path d="M6.5 2.5h4l2.2 7H8.5Z" fill="#ff5d5d" stroke="#2d2a3e" stroke-width="1.4" stroke-linejoin="round"/><path d="M17.5 2.5h-4l-2.2 7h4.2Z" fill="#4cc9f0" stroke="#2d2a3e" stroke-width="1.4" stroke-linejoin="round"/><circle cx="12" cy="15" r="6.2" fill="#ffd43b" stroke="#2d2a3e" stroke-width="1.6"/><path d="M12 11.6l1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.2-2.3 1.2.5-2.5-1.8-1.7 2.5-.3Z" fill="#fff7c2" stroke="#2d2a3e" stroke-width="0.8" stroke-linejoin="round"/>',
    podium: '<rect x="2.5" y="12" width="6.5" height="9" fill="#c98a4b" stroke="#2d2a3e" stroke-width="1.5"/><rect x="8.8" y="6" width="6.5" height="15" fill="#ffd43b" stroke="#2d2a3e" stroke-width="1.5"/><rect x="15.1" y="14" width="6.4" height="7" fill="#c0c7d1" stroke="#2d2a3e" stroke-width="1.5"/><path d="M12 2.4l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3Z" fill="#ff5d5d" stroke="#2d2a3e" stroke-width="0.8" stroke-linejoin="round"/>',
    gift: '<rect x="3.5" y="9" width="17" height="12" rx="1.5" fill="#ff8fd0" stroke="#2d2a3e" stroke-width="1.6"/><rect x="2.5" y="7" width="19" height="4.2" rx="1" fill="#ff5d5d" stroke="#2d2a3e" stroke-width="1.6"/><rect x="10.4" y="7" width="3.2" height="14" fill="#ffd43b" stroke="#2d2a3e" stroke-width="1.2"/><path d="M12 7C9 7 6.8 5.8 7.3 4.1S11 3.2 12 7Zm0 0c3 0 5.2-1.2 4.7-2.9S13 3.2 12 7Z" fill="#ffd43b" stroke="#2d2a3e" stroke-width="1.4" stroke-linejoin="round"/>',
    potion: '<rect x="9" y="2.5" width="6" height="4" rx="1" fill="#c98a4b" stroke="#2d2a3e" stroke-width="1.4"/><path d="M9.5 6.5v3.2L5.2 16.5a4.5 4.5 0 0 0 3.9 5.5h5.8a4.5 4.5 0 0 0 3.9-5.5L14.5 9.7V6.5Z" fill="#e0fbff" stroke="#2d2a3e" stroke-width="1.6" stroke-linejoin="round"/><path d="M6.3 14.6h11.4l1.2 2.3-1.5 4.7H6.6l-1.5-4.7Z" fill="#22d3ee"/>',
    backspace: '<path d="M9.5 5H20.5v14H9.5L3.5 12Z" fill="#ff8fd0" stroke="#2d2a3e" stroke-width="1.6" stroke-linejoin="round"/><path d="M13 9.5l4.5 5M17.5 9.5l-4.5 5" stroke="#2d2a3e" stroke-width="2" stroke-linecap="round"/>',
    minus: '<circle cx="12" cy="12" r="9.5" fill="#ff5d5d" stroke="#2d2a3e" stroke-width="1.6"/><path d="M7.5 12h9" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round"/>',
    user: '<circle cx="12" cy="8.2" r="4.6" fill="#ffe0c2" stroke="#2d2a3e" stroke-width="1.5"/><path d="M4 21.5c.8-4.6 4-6.6 8-6.6s7.2 2 8 6.6Z" fill="#4cc9f0" stroke="#2d2a3e" stroke-width="1.5" stroke-linejoin="round"/>',
    sapin: '<path d="M12 2.8 6.6 10H9.4L4.6 16.4H10.2V20.6H13.8V16.4H19.4L14.6 10H17.4Z" fill="#2f9e44" stroke="#2d2a3e" stroke-width="1.5" stroke-linejoin="round"/><circle cx="12" cy="9.2" r="1" fill="#ffd43b"/><circle cx="9.6" cy="14.2" r="1" fill="#ef4444"/><circle cx="14.6" cy="14.6" r="1" fill="#ffd43b"/>',
    flocon: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5 4.2 16.5" fill="none" stroke="#4cc9f0" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="#ffffff" stroke="#2d2a3e" stroke-width="1.4"/>',
    cartes: '<rect x="3.5" y="6" width="11" height="14" rx="2" transform="rotate(-12 9 13)" fill="#3b82f6" stroke="#2d2a3e" stroke-width="1.5"/><rect x="9.5" y="4" width="11" height="14" rx="2" transform="rotate(10 15 11)" fill="#ffffff" stroke="#2d2a3e" stroke-width="1.5"/><path d="M15 8.4l1 2.1 2.300.3-1.700 1.600.4 2.300L15 13.600l-2 1.100.4-2.300-1.700-1.600 2.300-.3Z" fill="#ffd43b" stroke="#2d2a3e" stroke-width="1" stroke-linejoin="round"/>',
    cloche: '<path d="M12 3.2a1.6 1.6 0 0 1 1.6 1.6A6 6 0 0 1 18 10.6V15l2 2.4H4L6 15v-4.400a6 6 0 0 1 4.400-5.800A1.600 1.600 0 0 1 12 3.200Z" fill="#ffd43b" stroke="#2d2a3e" stroke-width="1.5" stroke-linejoin="round"/><circle cx="12" cy="20" r="1.600" fill="#2d2a3e"/>',
    chat: '<path d="M3 5.5A2.5 2.5 0 0 1 5.500 3h9A2.5 2.500 0 0 1 17 5.5v5a2.5 2.500 0 0 1-2.5 2.500H9l-4.500 3.500V13A2.5 2.500 0 0 1 3 10.500Z" fill="#4cc9f0" stroke="#2d2a3e" stroke-width="1.500" stroke-linejoin="round"/><path d="M19 9h0.500A1.800 1.800 0 0 1 21.300 10.800v5a1.800 1.800 0 0 1-1.800 1.800V21l-3.800-3.400h-4.200a1.800 1.800 0 0 1-1.600-1" fill="#ffd43b" stroke="#2d2a3e" stroke-width="1.500" stroke-linejoin="round"/><circle cx="6.800" cy="8" r="1.100" fill="#2d2a3e"/><circle cx="10" cy="8" r="1.100" fill="#2d2a3e"/><circle cx="13.200" cy="8" r="1.100" fill="#2d2a3e"/>',
    people: '<circle cx="8.4" cy="8.4" r="3.6" fill="#ffe0c2" stroke="#2d2a3e" stroke-width="1.4"/><circle cx="16.2" cy="9" r="3.2" fill="#ffd166" stroke="#2d2a3e" stroke-width="1.4"/><path d="M2.4 20.6c.6-3.8 3-5.6 6-5.6s5.4 1.8 6 5.6Z" fill="#4cc9f0" stroke="#2d2a3e" stroke-width="1.4" stroke-linejoin="round"/><path d="M12.6 20.6c.4-3 2.4-4.6 4.8-4.6 2.5 0 4.2 1.6 4.6 4.6Z" fill="#ff8fd0" stroke="#2d2a3e" stroke-width="1.4" stroke-linejoin="round"/>',
    brick: '<rect x="3" y="6" width="18" height="12" rx="1.5" fill="#ff8a3d" stroke="#2d2a3e" stroke-width="1.6"/><path d="M3 12h18M9 6v6M15 12v6" stroke="#2d2a3e" stroke-width="1.4"/>',
    ball: '<circle cx="12" cy="12" r="9" fill="#4cc9f0" stroke="#2d2a3e" stroke-width="1.6"/><ellipse cx="8.6" cy="8.4" rx="2.4" ry="1.6" fill="#ffffff" transform="rotate(-30 8.6 8.4)"/>',
    orange: '<circle cx="12" cy="13" r="8.3" fill="#ff9f1c" stroke="#2d2a3e" stroke-width="1.6"/><path d="M12 5c.4-2 2-3 4-3-.4 2-2 3-4 3Z" fill="#6ddc8a" stroke="#2d2a3e" stroke-width="1.2" stroke-linejoin="round"/>',
    snake: '<path d="M3.5 17.5C6.5 16 6 9.5 9.5 9.5s3 8 7.5 8 3-7 4.5-7.5" fill="none" stroke="#2d2a3e" stroke-width="6" stroke-linecap="round"/><path d="M3.5 17.5C6.5 16 6 9.5 9.5 9.5s3 8 7.5 8 3-7 4.5-7.5" fill="none" stroke="#63c93e" stroke-width="3.2" stroke-linecap="round"/>',
    tower: '<path d="M7 21V9l5-5 5 5v12Z" fill="#c9d3e6" stroke="#2d2a3e" stroke-width="1.6" stroke-linejoin="round"/><rect x="10" y="15" width="4" height="6" fill="#ffd166" stroke="#2d2a3e" stroke-width="1.2"/><rect x="10" y="10" width="4" height="2.4" fill="#2d2a3e"/>',
    bateau: '<g transform="rotate(-8 12 12)"><path d="M3.500 11.500H20.500L17.800 17H6.200Z" fill="#ff5d5d" stroke="#2d2a3e" stroke-width="1.400" stroke-linejoin="round"/><rect x="8.800" y="6.200" width="6.400" height="5.300" rx="1.200" fill="#ffffff" stroke="#2d2a3e" stroke-width="1.300"/><circle cx="12" cy="8.800" r="1.500" fill="#bae6fd" stroke="#2d2a3e" stroke-width="0.900"/></g><path d="M1.500 18.500Q5.500 14.500 10 17.800T18.500 17.200Q21 16.200 22.500 17.500V22H1.500Z" fill="#4cc9f0" stroke="#2d2a3e" stroke-width="1.500" stroke-linejoin="round"/><path d="M4 20.500Q6 19 8 20.500M13.500 20.500Q15.500 19 17.500 20.500" fill="none" stroke="#ffffff" stroke-width="1.100" stroke-linecap="round"/>',
    blast: '<circle cx="12" cy="15.5" r="6.8" fill="#ffd43b" stroke="#2d2a3e" stroke-width="1.6"/><path d="M7.4 11.6 9.4 3.8 11.2 10.2Z M16.6 11.6 14.6 3.8 12.8 10.2Z" fill="#ff9f1c" stroke="#2d2a3e" stroke-width="1.4" stroke-linejoin="round"/><ellipse cx="12" cy="10.2" rx="2.6" ry="2" fill="#8f1d2c" stroke="#2d2a3e" stroke-width="1.2"/><circle cx="9.4" cy="15" r="1.9" fill="#ffffff" stroke="#2d2a3e" stroke-width="1.1"/><circle cx="14.6" cy="15" r="1.9" fill="#ffffff" stroke="#2d2a3e" stroke-width="1.1"/><circle cx="9.8" cy="15.2" r="0.8" fill="#2d2a3e"/><circle cx="14.2" cy="15.2" r="0.8" fill="#2d2a3e"/><circle cx="12" cy="2.2" r="1.4" fill="#7dd3fc" stroke="#2d2a3e" stroke-width="1"/>',
    dash: '<rect x="2.5" y="9" width="10.5" height="10.5" rx="2.2" fill="#4cc9f0" stroke="#2d2a3e" stroke-width="1.6"/><rect x="5" y="11.5" width="5.500" height="5.500" rx="1.400" fill="#ffffff" opacity="0.5"/><path d="M14 19.500l3.700-9 3.700 9Z" fill="#2d2a3e" stroke="#2d2a3e" stroke-width="1.400" stroke-linejoin="round"/>',
    voiture: '<path d="M1.5 21Q7 14.500 12.500 17.500T22.500 12V21.500H1.500Z" fill="#8ee36b" stroke="#2d2a3e" stroke-width="1.500" stroke-linejoin="round"/><g transform="rotate(-14 12 12)"><rect x="5.500" y="9" width="13" height="5" rx="1.600" fill="#ff5d5d" stroke="#2d2a3e" stroke-width="1.400"/><path d="M8.800 9 10.300 5.800H14.200L15.800 9Z" fill="#bae6fd" stroke="#2d2a3e" stroke-width="1.300" stroke-linejoin="round"/><circle cx="8.800" cy="15" r="2.300" fill="#2d2a3e"/><circle cx="15.600" cy="15" r="2.300" fill="#2d2a3e"/><circle cx="8.800" cy="15" r="0.900" fill="#cbd5e1"/><circle cx="15.600" cy="15" r="0.900" fill="#cbd5e1"/></g>',
    circle: '<circle cx="8.5" cy="8.5" r="4.6" fill="none" stroke="#ff5d5d" stroke-width="2.8"/><path d="M13.5 13.5 19.5 19.5M19.5 13.5l-6 6" stroke="#4cc9f0" stroke-width="2.8" stroke-linecap="round"/>'
  };
  U.icon = function (name, cls) {
    return '<svg class="ico-svg' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONS[name] || '') + '</svg>';
  };

  // need 'secret' = premier code ; 'secret2' = second code ; 'none' = jamais par le score ; sinon le meilleur score
  U.unlocked = function (item, best, secret, secret2) {
    if (item.need === 'none' || item.need === 'event' || item.need === 'trophee' || item.need === 'admin') return false;
    if (item.need === 'secret') return !!secret;
    if (item.need === 'secret2') return !!secret2;
    return best >= item.need;
  };

  // La rareté d'un cosmétique (Commun si rien n'est indiqué)
  U.rarityOf = function (item) {
    return RARITY[item.r] || RARITY.commun;
  };

  // ---------- Effets des raretés : auras, étincelles, reflets ----------
  // Épique et plus : étincelles qui tournent ; plus la rareté monte, plus il y a d'étincelles et de halo.
  // U.motion = false (mode léger) : les effets restent visibles mais ne bougent plus.
  const AURA_LEVEL = { epique: 1, atypique: 2, superrare: 3, ultra: 4, intergalactique: 5, impossible: 6, ultramega: 7 };
  U.motion = true;
  // Dessins à rafraîchir en continu (aperçus de l'Atelier, de la Boutique et de la Roue)
  U.live = [];

  // Étoile à quatre branches
  U.star4 = function (g, x, y, s, color) {
    g.beginPath();
    g.moveTo(x, y - s);
    g.quadraticCurveTo(x, y, x + s, y);
    g.quadraticCurveTo(x, y, x, y + s);
    g.quadraticCurveTo(x, y, x - s, y);
    g.quadraticCurveTo(x, y, x, y - s);
    g.fillStyle = color;
    g.fill();
  };

  // Impossible : des flammes qui dansent tout autour, plus hautes vers le haut, et des braises qui montent
  function flammes(g, r, t, fort) {
    const n = fort ? 19 : 13;
    // Ultra Méga : une couche de plus (blanc brûlant) et des flammes bien plus hautes
    const couches = fort ? [['#7a0019', 1.28], ['#c1121f', 1], ['#ff5400', 0.7], ['#ffd60a', 0.42], ['#fff3b0', 0.2]] : [['#c1121f', 1], ['#ff5400', 0.66], ['#ffd60a', 0.32]];
    g.globalAlpha = 0.95;
    for (const [couleur, k] of couches) {
      const base = r * (1.02 + 0.16 * k);
      g.fillStyle = couleur;
      g.beginPath();
      g.moveTo(base, 0);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, a2 = ((i + 1) / n) * Math.PI * 2, am = (a + a2) / 2;
        const haut = 0.5 - 0.5 * Math.sin(am);                                    // 1 en haut, 0 en bas
        const battement = 0.5 + 0.5 * Math.sin(t * 11 + i * 2.4) * Math.sin(t * 7 + i * 1.1);
        const long = r * (0.18 + 0.4 * haut + 0.3 * battement) * k * (fort ? 1.25 : 1);
        const px = Math.cos(am) * (base + long) + Math.sin(t * 6 + i) * r * 0.1;
        const py = Math.sin(am) * (base + long) - r * 0.16 * haut * k;
        g.quadraticCurveTo(Math.cos(a) * base * 1.22, Math.sin(a) * base * 1.22, px, py);
        g.quadraticCurveTo(Math.cos(am) * base * 1.08, Math.sin(am) * base * 1.08, Math.cos(a2) * base, Math.sin(a2) * base);
      }
      g.closePath();
      g.fill();
    }
    for (let i = 0; i < (fort ? 18 : 9); i++) {
      const p = (t * (fort ? 1.1 : 0.8) + i * 0.137) % 1;                     // chaque braise monte puis recommence
      const x = Math.sin(i * 12.9) * r * 1.35 + Math.sin(t * 3 + i) * r * 0.15;
      g.globalAlpha = 1 - p;
      U.star4(g, x, r * 0.4 - p * r * 2.4, r * (0.2 * (1 - p) + 0.05), i % 2 ? '#ffd60a' : '#ff7a00');
    }
  }

  // Aura derrière le pigeon, selon sa rareté (t = temps en secondes)
  U.aura = function (g, r, rid, t) {
    const lvl = AURA_LEVEL[rid];
    if (!lvl) return;
    const col = RARITY[rid].color;
    const pulse = 0.5 + 0.5 * Math.sin(t * (lvl >= 3 ? 4 : 2.2));
    g.save();
    const halo = g.createRadialGradient(0, 0, r * 0.7, 0, 0, r * 2);
    halo.addColorStop(0, col);
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    g.globalAlpha = [0, 0.2, 0.28, 0.36, 0.44, 0.52, 0.66, 0.85][lvl] * (0.75 + 0.25 * pulse);
    g.fillStyle = halo;
    g.beginPath();
    g.arc(0, 0, r * 2, 0, Math.PI * 2);
    g.fill();
    if (lvl >= 6) { flammes(g, r, t, lvl === 7); g.restore(); return; }
    // ultra et intergalactique : anneau arc-en-ciel qui tourne
    if (lvl >= 4 && g.createConicGradient) {
      const ring = g.createConicGradient(t * 1.4, 0, 0);
      ring.addColorStop(0, '#ff6b6b');
      ring.addColorStop(0.2, '#ffd43b');
      ring.addColorStop(0.4, '#6ddc8a');
      ring.addColorStop(0.6, '#4cc9f0');
      ring.addColorStop(0.8, '#b388ff');
      ring.addColorStop(1, '#ff6b6b');
      g.globalAlpha = 0.9;
      g.strokeStyle = ring;
      g.lineWidth = r * 0.12;
      g.beginPath();
      g.arc(0, 0, r * 1.5, 0, Math.PI * 2);
      g.stroke();
    }
    // intergalactique : deux planètes sur une orbite inclinée, qui tournent autour de l'oiseau
    if (lvl === 5) {
      const d = r * 1.75;
      g.globalAlpha = 0.5;
      g.strokeStyle = '#ffffff';
      g.lineWidth = r * 0.04;
      g.beginPath();
      g.ellipse(0, 0, d, d * 0.42, -0.25, 0, Math.PI * 2);
      g.stroke();
      for (let i = 0; i < 2; i++) {
        const a = t * (0.7 + 0.25 * i) + i * Math.PI;
        const px = Math.cos(a) * d, py = Math.sin(a) * d * 0.42;
        g.globalAlpha = 1;
        g.fillStyle = i ? '#f0abfc' : '#67e8f9';
        g.beginPath();
        g.arc(px, py, r * (0.13 - 0.03 * i), 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = INK;
        g.lineWidth = r * 0.03;
        g.stroke();
      }
    }
    // étincelles en orbite autour de l'oiseau
    const n = lvl + 1;
    for (let i = 0; i < n; i++) {
      const a = t * (0.8 + 0.12 * i) + (i * Math.PI * 2) / n;
      const d = r * (1.5 + 0.1 * Math.sin(t * 1.7 + i * 2));
      const tw = 0.5 + 0.5 * Math.sin(t * 5 + i * 1.3);
      g.globalAlpha = 0.45 + 0.55 * tw;
      U.star4(g, Math.cos(a) * d, Math.sin(a) * d * 0.85, r * (0.1 + 0.06 * tw), i % 2 ? '#ffffff' : col);
    }
    g.restore();
  };

  // Étincelles qui scintillent sur l'accessoire porté (épique et plus)
  U.accGlow = function (g, r, accId, t) {
    const it = ACCESSORIES.find((a) => a.id === accId);
    const lvl = it ? AURA_LEVEL[it.r] : 0;
    if (!lvl) return;
    const col = RARITY[it.r].color;
    const spots = [[0.95, -1.15], [-0.95, -0.85], [0.2, -1.6], [-0.3, -1.35]];
    const n = Math.min(4, lvl + 1);
    g.save();
    for (let i = 0; i < n; i++) {
      const tw = 0.5 + 0.5 * Math.sin(t * (3 + i * 0.7) + i * 2.1);
      g.globalAlpha = 0.35 + 0.65 * tw;
      U.star4(g, spots[i][0] * r, spots[i][1] * r, r * (0.1 + 0.09 * tw), i % 2 ? '#ffffff' : col);
    }
    g.restore();
  };

  // Reflet qui glisse sur un tuyau (tuyaux superrare et ultra)
  U.shine = function (g, x, y, w, h, t) {
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    const p = ((t * 0.5) % 1.8) - 0.4;
    const cx = x + w * p;
    const gr = g.createLinearGradient(cx - w * 0.5, 0, cx + w * 0.5, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.5)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(x, y, w, h);
    g.restore();
  };

  // Titre avec contour
  U.label = function (g, s, x, y, size, fill, align) {
    g.font = '900 ' + size + 'px ' + FONT;
    g.textAlign = align || 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = Math.max(3, size * 0.13);
    g.strokeStyle = INK;
    g.strokeText(s, x, y);
    g.fillStyle = fill || '#ffffff';
    g.fillText(s, x, y);
  };

  // Texte simple, sans contour
  U.text = function (g, s, x, y, size, color, align) {
    g.font = '900 ' + size + 'px ' + FONT;
    g.textAlign = align || 'center';
    g.textBaseline = 'middle';
    g.fillStyle = color || INK;
    g.fillText(s, x, y);
  };

  // Carte crème, contour net
  U.card = function (g, cx, cy, w, h) {
    U.rr(g, cx - w / 2, cy - h / 2, w, h, 26);
    g.fillStyle = '#fffbef';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = INK;
    g.stroke();
  };

  // Gros bouton orange
  U.button = function (g, cx, cy, w, h, s) {
    U.rr(g, cx - w / 2, cy - h / 2, w, h, h / 2);
    g.fillStyle = '#ff9f1c';
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = INK;
    g.stroke();
    U.label(g, s, cx, cy + 1, Math.round(h * 0.46), '#ffffff');
  };

  // Carte de fin de partie, commune aux petits jeux
  U.endCard = function (g, W, H, overT, time, score, best, title) {
    if (overT < 0.4) return;
    const a = Math.min(1, (overT - 0.4) * 3), cy = H * 0.42;
    g.globalAlpha = a;
    U.card(g, W / 2, cy, 320, 300);
    U.label(g, title, W / 2, cy - 100, 46, '#ff5d5d');
    U.text(g, 'SCORE', W / 2, cy - 52, 20, INK);
    U.label(g, String(score), W / 2, cy - 6, 56, '#ffffff');
    U.text(g, 'Meilleur : ' + best, W / 2, cy + 44, 22, INK);
    if (overT > 0.8) {
      const pulse = 1 + Math.sin(time * 5) * 0.03;
      g.save();
      g.translate(W / 2, cy + 110);
      g.scale(pulse, pulse);
      U.button(g, 0, 0, 200, 52, 'REJOUER');
      g.restore();
    }
    g.globalAlpha = 1;
  };

  // ---------- Les cheveux de Renan ----------
  // Chaque boucle : [x, y, taille, souplesse] en rayons d'oiseau. La souplesse dit à quel point elle suit le saut.
  const BOUCLES_ARRIERE = [[-1.05, -0.55, 0.36, 0.7], [-1.34, -0.3, 0.28, 0.9], [-1.24, 0.02, 0.24, 0.9], [-1.48, -0.58, 0.22, 1], [-1.02, 0.22, 0.19, 0.7], [-1.57, -0.08, 0.17, 1]];
  const BOUCLES_TETE = [[-1.1, -0.76, 0.24, 0.85], [-0.66, -1.2, 0.22, 0.65], [-0.24, -1.36, 0.22, 0.55], [0.22, -1.38, 0.2, 0.45], [0.6, -1.24, 0.18, 0.5],
    [-0.92, -0.6, 0.3, 0.45], [-0.72, -0.94, 0.36, 0.45], [-0.38, -1.13, 0.37, 0.3], [0.02, -1.2, 0.36, 0.2], [0.42, -1.13, 0.34, 0.2], [0.77, -0.94, 0.28, 0.25],
    [0.97, -0.7, 0.19, 0.35], [-0.58, -0.84, 0.29, 0.25], [-0.18, -0.94, 0.29, 0.1], [0.2, -0.94, 0.23, 0.1], [-1.02, -0.34, 0.2, 0.6], [0.94, -0.52, 0.11, 0.55]];
  const MECHE_BLONDE = [[-0.15, -1.03, 0.14, 0.15], [0.0, -1.22, 0.17, 0.25], [0.22, -1.37, 0.15, 0.4], [0.46, -1.41, 0.12, 0.5]];
  // petites boucles détachées, dessinées en anneaux
  const ANNEAUX_ARRIERE = [[-1.74, -0.38, 0.11, 1], [-1.62, 0.2, 0.11, 1], [-1.27, 0.37, 0.1, 0.8], [-1.4, -0.86, 0.12, 1]];
  const ANNEAUX_TETE = [[-0.52, -1.52, 0.1, 0.7], [0.4, -1.57, 0.1, 0.6], [0.92, -1.12, 0.1, 0.5]];

  // Position d'une boucle : en montant, les cheveux restent en arrière et en bas ; en tombant, ils se soulèvent
  // gros : en pleine partie, les boucles sont plus grosses et vont plus loin (loin = écart, gros = taille)
  function placeBoucle(c, i, r, balance, t, g) {
    const f = c[3];
    const frisson = Math.sin(t * 11 + i * 1.7) * 0.024 * (0.35 + Math.abs(balance)) * f;
    const loin = g ? g.loin : 1, gros = g ? g.gros : 1;
    return [(c[0] * loin - Math.abs(balance) * 0.08 * f + frisson * 0.6) * r, (c[1] * loin - balance * 0.24 * f * gros + frisson * gros) * r, c[2] * r * gros];
  }
  // Un liseré doré autour de toute la chevelure (dessiné derrière tout) : les boucles noires ressortent sur tous les décors
  function lueur(g, listes, r, balance, t, lw, grands) {
    g.fillStyle = '#ffe27a';
    for (const [liste, decalage, grand] of listes) {
      liste.forEach((c, i) => {
        const p = placeBoucle(c, i + decalage, r, balance, t, grands[grand]);
        g.beginPath();
        g.arc(p[0], p[1], p[2] + lw * 1.7, 0, Math.PI * 2);
        g.fill();
      });
    }
  }
  // De longues mèches qui filent derrière, comme une traînée
  function filantes(g, r, balance, t, lw) {
    [[-0.95, -0.95, -2.55, -1.0, 0], [-1.2, -0.3, -2.9, -0.28, 2], [-1.05, 0.2, -2.45, 0.36, 4]].forEach(([x0, y0, x1, y1, phase]) => {
      const onde = Math.sin(t * 13 + phase) * 0.22, chute = -balance * 0.45;
      for (const [couleur, epais] of [['#ffe27a', lw * 2.3], ['#18141d', lw * 1.15]]) {
        g.strokeStyle = couleur;
        g.lineWidth = epais;
        g.beginPath();
        g.moveTo(x0 * r, y0 * r);
        g.bezierCurveTo((x0 - 0.5) * r, (y0 - 0.25 + onde) * r, (x1 + 0.6) * r, (y1 + 0.25 - onde + chute) * r, x1 * r, (y1 + onde * 0.6 + chute) * r);
        g.stroke();
      }
    });
  }
  function anneaux(g, liste, r, balance, t, lw, grand) {
    liste.forEach((c, i) => {
      const p = placeBoucle(c, i + 3, r, balance, t, grand);
      for (const trait of [[INK, lw * 1.7], ['#18141d', lw * 0.8]]) {
        g.strokeStyle = trait[0];
        g.lineWidth = trait[1];
        g.beginPath();
        g.arc(p[0], p[1], p[2], 0, Math.PI * 2);
        g.stroke();
      }
    });
  }
  // Une masse de boucles : le contour d'abord, puis le remplissage par-dessus, puis le dessin de chaque boucle
  function boucles(g, liste, r, balance, t, lw, couleur, reflet, grand) {
    const pts = liste.map((c, i) => placeBoucle(c, i, r, balance, t, grand));
    g.strokeStyle = INK;
    g.lineWidth = lw * 1.8;
    for (const p of pts) {
      g.beginPath();
      g.arc(p[0], p[1], p[2], 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = couleur;
    for (const p of pts) {
      g.beginPath();
      g.arc(p[0], p[1], p[2], 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = reflet;
    g.lineWidth = Math.max(1, lw * 0.55);
    pts.forEach((p, i) => {
      const a = i * 2.1;
      g.beginPath();
      g.arc(p[0], p[1], p[2] * 0.66, a, a + Math.PI * 1.25);
      g.stroke();
      g.beginPath();
      g.arc(p[0] + Math.cos(a) * p[2] * 0.08, p[1] + Math.sin(a) * p[2] * 0.08, p[2] * 0.32, a + 1.6, a + Math.PI * 1.9);
      g.stroke();
    });
  }

  // ---------- Têtes en image (JEF, Jean Fils) ----------
  const images = {};
  function image(src) {
    let im = images[src];
    if (!im) {
      im = images[src] = new Image();
      // les dessins déjà faits sans l'image sont refaits dès qu'elle arrive
      im.onload = () => { if (window.FlappoJeu && window.FlappoJeu.actualiser) window.FlappoJeu.actualiser(); };
      im.src = src;
    }
    return im.complete && im.naturalWidth ? im : null;
  }
  // Une petite queue derrière, la tête dessinée, et une aile qui bat devant. false : image pas encore là
  function teteImage(g, b, r, flap, lw, mort) {
    const im = image(b.img);
    if (!im) return false;
    g.fillStyle = b.tail;
    g.beginPath();
    g.moveTo(-r * 0.75, r * 0.05);
    g.lineTo(-r * 1.52, -r * 0.3);
    g.lineTo(-r * 1.3, r * 0.55);
    g.closePath();
    g.fill();
    g.stroke();
    const w = r * 2.62, h = w * im.naturalHeight / im.naturalWidth;
    g.save();
    if (mort) g.filter = 'grayscale(0.8)';
    g.drawImage(im, -w / 2, -h / 2 - r * 0.08, w, h);
    g.restore();
    g.save();
    g.translate(-r * 0.82, r * 0.7);
    g.rotate(-0.25 + flap * 0.65);
    g.fillStyle = b.wing;
    g.beginPath();
    g.ellipse(0, 0, r * 0.52, r * 0.3, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
    return true;
  }
  image('assets/skin-jef.png');
  image('assets/skin-jeanfils.png');
  U.image = image;

  // ---------- Visages des dessins Paint : Myshoo et Guignolo ----------
  // Petite queue derrière et petite aile devant, pour qu'ils restent des oiseaux sans cacher le visage
  function queuePetite(g, b, r) {
    g.fillStyle = b.tail;
    g.beginPath();
    g.moveTo(-r * 0.75, r * 0.1);
    g.lineTo(-r * 1.55, -r * 0.2);
    g.lineTo(-r * 1.3, r * 0.62);
    g.closePath();
    g.fill();
    g.stroke();
  }
  function ailePetite(g, b, r, flap) {
    g.save();
    g.translate(-r * 0.84, r * 0.58);
    g.rotate(-0.3 + flap * 0.65);
    g.fillStyle = b.wing;
    g.beginPath();
    g.ellipse(0, 0, r * 0.46, r * 0.27, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
  }
  function croix(g, x, y, s) {
    g.beginPath();
    g.moveTo(x - s, y - s);
    g.lineTo(x + s, y + s);
    g.moveTo(x + s, y - s);
    g.lineTo(x - s, y + s);
    g.stroke();
  }
  function ovale(g, x, y, rx, ry, couleur, contour) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (couleur) { g.fillStyle = couleur; g.fill(); }
    if (contour !== false) g.stroke();
  }

  // Guignolo : tête ronde, cheveux noirs, gros sourcils fâchés, lunettes rectangles, bouche ouverte à l'envers
  function visageGuignolo(g, b, r, flap, lw, mort) {
    queuePetite(g, b, r);
    for (const sx of [-1, 1]) ovale(g, sx * r * 1.02, -r * 0.06, r * 0.22, r * 0.28, b.body);
    ovale(g, 0, 0, r * 1.04, r * 1.0, b.body);
    // cheveux noirs sur le haut du crâne
    g.fillStyle = '#17121a';
    g.beginPath();
    g.moveTo(-r * 0.98, -r * 0.38);
    g.bezierCurveTo(-r * 0.95, -r * 1.3, r * 0.75, -r * 1.36, r * 0.98, -r * 0.4);
    g.quadraticCurveTo(r * 0.68, -r * 0.7, r * 0.3, -r * 0.7);
    g.quadraticCurveTo(-r * 0.3, -r * 0.84, -r * 0.98, -r * 0.38);
    g.closePath();
    g.fill();
    g.stroke();
    // sourcils épais, qui descendent vers le milieu
    g.lineWidth = lw * 1.7;
    g.beginPath();
    g.moveTo(-r * 0.6, -r * 0.58);
    g.lineTo(-r * 0.08, -r * 0.4);
    g.moveTo(r * 0.26, -r * 0.4);
    g.lineTo(r * 0.76, -r * 0.58);
    g.stroke();
    // lunettes rectangles, avec les branches jusqu'aux oreilles
    g.lineWidth = lw * 0.9;
    g.beginPath();
    g.moveTo(-r * 0.66, -r * 0.16);
    g.lineTo(-r * 1.0, -r * 0.2);
    g.moveTo(r * 0.82, -r * 0.16);
    g.lineTo(r * 1.0, -r * 0.2);
    g.moveTo(r * 0.02, -r * 0.16);
    g.lineTo(r * 0.14, -r * 0.16);
    g.stroke();
    for (const [x, dx] of [[-0.66, 0], [0.14, 0.02]]) {
      g.fillStyle = 'rgba(255, 255, 255, 0.75)';
      U.rr(g, r * x, -r * 0.3, r * 0.68, r * 0.38, r * 0.08);
      g.fill();
      g.stroke();
      const cx = r * (x + 0.36 + dx), cy = -r * 0.11;
      if (mort) croix(g, cx, cy, r * 0.11);
      else ovale(g, cx, cy, r * 0.075, r * 0.11, INK, false);
    }
    // le nez devient un bec
    g.lineWidth = lw * 0.8;
    g.fillStyle = '#ff9f1c';
    g.beginPath();
    g.moveTo(r * 0.02, r * 0.06);
    g.quadraticCurveTo(r * 0.4, r * 0.2, r * 0.44, r * 0.32);
    g.quadraticCurveTo(r * 0.16, r * 0.4, -r * 0.08, r * 0.3);
    g.closePath();
    g.fill();
    g.stroke();
    // la bouche ouverte, coins vers le bas : choqué et pas content
    g.fillStyle = '#2a1016';
    g.beginPath();
    g.moveTo(-r * 0.4, r * 0.76);
    g.bezierCurveTo(-r * 0.28, r * 0.42, r * 0.4, r * 0.4, r * 0.56, r * 0.72);
    g.quadraticCurveTo(r * 0.1, r * 0.64, -r * 0.4, r * 0.76);
    g.closePath();
    g.fill();
    g.stroke();
    g.lineWidth = lw;
    ailePetite(g, b, r, flap);
  }

  // Myshoo : visage carré au menton rond, mèche blonde, yeux plissés, grand sourire, grandes oreilles
  function visageMyshoo(g, b, r, flap, lw, mort) {
    queuePetite(g, b, r);
    for (const sx of [-1, 1]) {
      ovale(g, sx * r * 0.98, -r * 0.02, r * 0.28, r * 0.36, b.body);
      g.beginPath();
      g.arc(sx * r * 1.04, -r * 0.02, r * 0.13, -Math.PI * 0.5, Math.PI * 0.5, sx < 0);
      g.stroke();
    }
    g.fillStyle = b.body;
    g.beginPath();
    g.moveTo(-r * 0.86, -r * 0.76);
    g.quadraticCurveTo(0, -r * 1.02, r * 0.86, -r * 0.76);
    g.bezierCurveTo(r * 1.04, -r * 0.2, r * 0.94, r * 0.5, r * 0.66, r * 0.84);
    g.quadraticCurveTo(0, r * 1.18, -r * 0.66, r * 0.84);
    g.bezierCurveTo(-r * 0.94, r * 0.5, -r * 1.04, -r * 0.2, -r * 0.86, -r * 0.76);
    g.closePath();
    g.fill();
    g.stroke();
    // la mèche blonde posée sur le dessus, qui part en pointe vers la droite
    g.fillStyle = '#ffc61a';
    g.beginPath();
    g.moveTo(-r * 0.92, -r * 0.82);
    g.quadraticCurveTo(-r * 0.82, -r * 1.14, -r * 0.3, -r * 1.14);
    g.quadraticCurveTo(r * 0.35, -r * 1.18, r * 1.2, -r * 1.08);
    g.quadraticCurveTo(r * 0.9, -r * 0.92, r * 0.72, -r * 0.72);
    g.quadraticCurveTo(0, -r * 0.92, -r * 0.92, -r * 0.82);
    g.closePath();
    g.fill();
    g.stroke();
    // yeux plissés : une paupière plate, l'air malin
    g.lineWidth = lw * 0.65;
    for (const [x, sens] of [[-0.36, 1], [0.46, -1]]) {
      const cx = r * x, cy = -r * 0.2;
      if (mort) { croix(g, cx, cy, r * 0.13); continue; }
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(cx - r * 0.29, cy + (sens > 0 ? r * 0.08 : -r * 0.06));
      g.quadraticCurveTo(cx, cy - r * 0.52, cx + r * 0.29, cy + (sens > 0 ? -r * 0.06 : r * 0.08));
      g.closePath();
      g.fill();
      g.stroke();
      ovale(g, cx + r * 0.05, cy - r * 0.1, r * 0.09, r * 0.09, INK, false);
    }
    // le nez devient un bec
    g.fillStyle = '#ff9f1c';
    g.beginPath();
    g.moveTo(r * 0.06, -r * 0.16);
    g.bezierCurveTo(r * 0.2, r * 0.02, r * 0.42, r * 0.24, r * 0.26, r * 0.3);
    g.quadraticCurveTo(r * 0.06, r * 0.38, -r * 0.14, r * 0.28);
    g.quadraticCurveTo(-r * 0.04, r * 0.08, r * 0.06, -r * 0.16);
    g.closePath();
    g.fill();
    g.stroke();
    // grand sourire
    g.lineWidth = lw * 1.2;
    g.beginPath();
    g.moveTo(-r * 0.42, r * 0.48);
    g.quadraticCurveTo(r * 0.06, r * 0.96, r * 0.56, r * 0.46);
    g.stroke();
    g.lineWidth = lw;
    ailePetite(g, b, r, flap);
  }

  // ---------- L'oiseau ----------
  // Les skins secrets reprennent les dessins de l'utilisateur : Furry (chat orange en colère)
  // et Asterion (visage en dessin simplifié : cheveux bruns en bataille, barbe, yeux bruns, sweat rouge).
  // Motifs (pattern) : spots (taches), stripes (rayures), gradient, rainbow, glow (halo), crystal (facettes).
  U.drawBird = function (g, o) {
    const b = o.bird;
    const look = b.look || '';
    // les cheveux de Renan débordent : un peu plus petit dans les vignettes (pas pendant le jeu)
    const vignette = look === 'renan' && o.hair === undefined;
    const r = vignette ? o.r * 0.9 : o.r;
    const lw = Math.max(2, r * 0.15);
    const flap = o.flap || 0;
    const pat = b.pattern || '';
    const BROWN = '#2a1d15';
    // mouvement des cheveux : le ressort du jeu, sinon la vitesse, sinon un petit flottement
    const balance = o.hair !== undefined ? o.hair : (o.vy !== undefined ? o.vy / 420 : Math.sin((o.t || 0) * 3.2) * 0.25);

    const depart = b.ia ? g.getTransform() : null;      // pour refaire la vignette quand l'image IA arrive
    g.save();
    g.translate(o.x + (vignette ? r * 0.16 : 0), o.y + (vignette ? r * 0.12 : 0));
    g.rotate(o.rot || 0);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.lineWidth = lw;
    g.strokeStyle = INK;

    // auras et étincelles de la rareté (derrière l'oiseau)
    if (!o.sansAura && !(o.enJeu && (b.r === 'impossible' || b.r === 'ultramega'))) U.aura(g, look === 'logo' ? r * 1.15 : r, b.r, o.t || 0);   // pas de flammes pendant la partie   // les logos sont plus larges      // « Mon style » permet d'enlever l'aura

    // skins dessinés en image : la tête remplace tout le corps (les accessoires se posent ensuite, comme d'habitude)
    const ex = r * 0.42, ey = -r * 0.2, er = r * 0.36;     // l'oeil, repris par les lunettes
    corps: {
    if (b.ia && window.FusionIA) {                       // oiseau dessiné par l'IA (fusionia.js)
      if (window.FusionIA.dessiner(g, r, b.ia, flap)) break corps;
      window.FusionIA.redessiner(b.ia, g, o, depart);
    }
    if (U.looks[look]) { U.looks[look](g, b, r, flap, lw, o); break corps; }     // skins.js
    if (look === 'image' && teteImage(g, b, r, flap, lw, o.dead)) break corps;
    if (look === 'ange') { visageMyshoo(g, b, r, flap, lw, o.dead); break corps; }
    if (look === 'guignolo') { visageGuignolo(g, b, r, flap, lw, o.dead); break corps; }

    // en pleine partie (le jeu donne le ressort des cheveux), la chevelure de Renan est bien plus grosse
    const enVol = look === 'renan' && o.hair !== undefined;
    const dos = enVol ? { loin: 1.3, gros: 1.4 } : null, dessus = enVol ? { loin: 1.08, gros: 1.22 } : null;
    // cheveux de Renan qui partent derrière la tête (sous la queue et le corps)
    if (look === 'renan') {
      lueur(g, [[BOUCLES_ARRIERE, 0, 'dos'], [ANNEAUX_ARRIERE, 3, 'dos'], [BOUCLES_TETE, 0, 'dessus']], r, balance, o.t || 0, lw, { dos: dos, dessus: dessus });
      if (enVol) filantes(g, r, balance, o.t || 0, lw);
      anneaux(g, ANNEAUX_ARRIERE, r, balance, o.t || 0, lw, dos);
      boucles(g, BOUCLES_ARRIERE, r, balance, o.t || 0, lw, '#18141d', '#6b5d86', dos);
      g.strokeStyle = INK;
      g.lineWidth = lw;
    }

    // queue
    g.fillStyle = b.tail;
    g.beginPath();
    g.moveTo(-r * 0.62, -r * 0.12);
    g.lineTo(-r * 1.32, -r * 0.5);
    g.lineTo(-r * 1.12, r * 0.34);
    g.closePath();
    g.fill();
    g.stroke();

    // oreilles pointues du skin Furry (derrière le corps)
    if (look === 'furry') {
      g.fillStyle = b.body;
      const ears = [
        [[-0.9, -0.5], [-0.42, -0.72], [-0.7, -1.42]],
        [[0.0, -0.8], [0.6, -0.64], [0.44, -1.4]]
      ];
      for (const e of ears) {
        g.beginPath();
        g.moveTo(e[0][0] * r, e[0][1] * r);
        g.lineTo(e[2][0] * r, e[2][1] * r);
        g.lineTo(e[1][0] * r, e[1][1] * r);
        g.closePath();
        g.fill();
        g.stroke();
      }
    }

    // halo doux derrière le corps (skins « glow », ou halo hérité d'une fusion avec une galaxie)
    if (pat === 'glow' || b.halo) {
      g.save();
      g.globalAlpha = 0.4;
      g.fillStyle = pat === 'glow' ? b.dot : b.halo;
      g.beginPath();
      g.arc(0, 0, r * 1.42, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // corps : métal, dégradé, arc-en-ciel ou couleur unie
    if (b.metal) {
      const gr = g.createLinearGradient(0, -r, 0, r);
      gr.addColorStop(0, '#fffbe0');
      gr.addColorStop(0.45, b.body);
      gr.addColorStop(1, '#b57a00');
      g.fillStyle = gr;
    } else if (pat === 'gradient') {
      const gr = g.createLinearGradient(0, -r, 0, r);
      gr.addColorStop(0, b.dot);
      gr.addColorStop(1, b.body);
      g.fillStyle = gr;
    } else if (pat === 'rainbow') {
      const gr = g.createLinearGradient(-r, 0, r, 0);
      gr.addColorStop(0, '#ff6b6b');
      gr.addColorStop(0.25, '#ffd43b');
      gr.addColorStop(0.5, '#6ddc8a');
      gr.addColorStop(0.75, '#4cc9f0');
      gr.addColorStop(1, '#b388ff');
      g.fillStyle = gr;
    } else {
      g.fillStyle = b.body;
    }
    g.beginPath();
    g.ellipse(0, 0, r * 1.04, r * 0.92, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // motifs du corps (taches, rayures, facettes), découpés dans le corps
    if (pat === 'spots' || pat === 'stripes' || pat === 'crystal') {
      g.save();
      g.beginPath();
      g.ellipse(0, 0, r * 1.04, r * 0.92, 0, 0, Math.PI * 2);
      g.clip();
      if (pat === 'spots') {
        g.fillStyle = b.dot;
        for (const p of [[-0.55, -0.3], [-0.15, -0.6], [0.3, -0.45], [0.62, -0.02], [-0.45, 0.14], [0.02, 0.08], [0.36, 0.3], [-0.2, 0.5]]) {
          g.beginPath();
          g.arc(p[0] * r, p[1] * r, r * 0.11, 0, Math.PI * 2);
          g.fill();
        }
      } else if (pat === 'stripes') {
        g.strokeStyle = b.dot;
        g.lineWidth = r * 0.2;
        for (const k of [-0.9, -0.3, 0.3, 0.9]) {
          g.beginPath();
          g.moveTo(k * r - r, -r);
          g.lineTo(k * r + r, r);
          g.stroke();
        }
      } else {
        g.strokeStyle = b.dot;
        g.lineWidth = lw * 0.7;
        g.beginPath();
        g.moveTo(-r * 0.8, -r * 0.5);
        g.lineTo(r * 0.1, -r * 0.1);
        g.lineTo(-r * 0.2, r * 0.7);
        g.moveTo(r * 0.5, -r * 0.8);
        g.lineTo(r * 0.3, -r * 0.1);
        g.lineTo(r * 0.9, r * 0.2);
        g.stroke();
      }
      g.restore();
      // le contour repasse par-dessus les motifs
      g.strokeStyle = INK;
      g.lineWidth = lw;
      g.beginPath();
      g.ellipse(0, 0, r * 1.04, r * 0.92, 0, 0, Math.PI * 2);
      g.stroke();
    }

    if (b.stars) {
      g.fillStyle = '#ffffff';
      for (const p of [[-0.4, -0.35], [0.1, 0.42], [-0.05, -0.1], [0.55, -0.1]]) {
        g.beginPath();
        g.arc(p[0] * r, p[1] * r, r * 0.07, 0, Math.PI * 2);
        g.fill();
      }
    }

    // ventre clair
    g.fillStyle = b.belly;
    g.beginPath();
    g.ellipse(-r * 0.02, r * 0.3, r * 0.6, r * 0.4, 0, 0, Math.PI * 2);
    g.fill();

    // col du sweat à capuche rouge (Asterion), dessiné dans le corps
    if (look === 'asterion') {
      g.save();
      g.beginPath();
      g.ellipse(0, 0, r * 1.04, r * 0.92, 0, 0, Math.PI * 2);
      g.clip();
      g.fillStyle = '#d62828';
      g.beginPath();
      g.moveTo(-r * 1.2, r * 0.66);
      g.quadraticCurveTo(0, r * 0.84, r * 1.2, r * 0.64);
      g.lineTo(r * 1.2, r * 1.2);
      g.lineTo(-r * 1.2, r * 1.2);
      g.closePath();
      g.fill();
      g.restore();
      g.beginPath();
      g.moveTo(-r * 0.98, r * 0.68);
      g.quadraticCurveTo(0, r * 0.86, r * 0.98, r * 0.64);
      g.stroke();
    }

    // barbe de Asterion : une ombre sombre et quelques poils
    if (look === 'asterion') {
      g.fillStyle = BROWN;
      g.beginPath();
      g.ellipse(r * 0.14, r * 0.4, r * 0.56, r * 0.26, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#5a4131';
      for (const p of [[-0.3, 0.5], [-0.05, 0.6], [0.2, 0.58], [0.42, 0.48], [-0.18, 0.36], [0.12, 0.3], [0.36, 0.36], [0.0, 0.46], [0.5, 0.3]]) {
        g.beginPath();
        g.arc(p[0] * r, p[1] * r, r * 0.035, 0, Math.PI * 2);
        g.fill();
      }
    }

    // grand sourire aux dents du skin Furry, moustaches à la place du bec
    if (look === 'furry') {
      g.fillStyle = '#3d0a18';
      g.beginPath();
      g.moveTo(-r * 0.72, r * 0.02);
      g.quadraticCurveTo(-r * 0.02, r * 0.98, r * 0.7, r * 0.0);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#ffffff';
      g.lineWidth = lw * 0.6;
      for (const x of [-0.5, -0.2, 0.1, 0.4]) {
        g.beginPath();
        g.moveTo(x * r - r * 0.1, r * 0.02);
        g.lineTo(x * r + r * 0.1, r * 0.02);
        g.lineTo(x * r, r * 0.22);
        g.closePath();
        g.fill();
        g.stroke();
      }
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(r * 0.9, r * 0.1);
      g.lineTo(r * 1.5, -r * 0.06);
      g.moveTo(r * 0.92, r * 0.22);
      g.lineTo(r * 1.48, r * 0.3);
      g.moveTo(r * 0.8, r * 0.34);
      g.lineTo(r * 1.3, r * 0.5);
      g.lineWidth = lw * 0.8;
      g.stroke();
      g.lineWidth = lw;
    }

    // joue (pas pour le chat furry)
    if (look !== 'furry') {
      g.fillStyle = 'rgba(255, 90, 120, 0.55)';
      g.beginPath();
      g.ellipse(r * 0.26, r * 0.38, r * 0.17, r * 0.11, 0, 0, Math.PI * 2);
      g.fill();
    }

    // aile qui bat (le chat furry n'en a pas, comme sur le dessin)
    if (look !== 'furry') {
      g.save();
      g.translate(-r * (look === 'renan' ? 0.42 : 0.22), r * (look === 'renan' ? 0.25 : 0.08));
      g.rotate(-0.2 + flap * 0.65);
      g.fillStyle = b.wing;
      g.beginPath();
      g.ellipse(0, 0, r * (look === 'renan' ? 0.54 : 0.6), r * (look === 'renan' ? 0.33 : 0.34), 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
    }

    // le dessus des cheveux de Renan et sa mèche blonde (avant l'œil, qui reste bien visible)
    if (look === 'renan') {
      anneaux(g, ANNEAUX_TETE, r, balance, o.t || 0, lw, dessus);
      boucles(g, BOUCLES_TETE, r, balance, o.t || 0, lw, '#18141d', '#6b5d86', dessus);
      boucles(g, MECHE_BLONDE, r, balance, o.t || 0, lw * 0.6, '#ffc93c', '#fff3b0', enVol ? { loin: 1.1, gros: 1.45 } : null);
      g.strokeStyle = INK;
      g.lineWidth = lw;
    }

    // cheveux bruns en bataille de Asterion (sur la tête, avant l'œil)
    if (look === 'asterion') {
      g.fillStyle = BROWN;
      g.beginPath();
      g.moveTo(-r * 0.95, -r * 0.2);
      g.lineTo(-r * 0.92, -r * 0.78);
      g.lineTo(-r * 0.62, -r * 0.92);
      g.lineTo(-r * 0.5, -r * 1.2);
      g.lineTo(-r * 0.18, -r * 1.02);
      g.lineTo(r * 0.08, -r * 1.34);
      g.lineTo(r * 0.42, -r * 1.08);
      g.lineTo(r * 0.7, -r * 1.12);
      g.lineTo(r * 0.6, -r * 0.8);
      g.lineTo(r * 0.98, -r * 0.66);
      g.lineTo(r * 0.78, -r * 0.46);
      g.lineTo(r * 0.3, -r * 0.62);
      g.lineTo(-r * 0.3, -r * 0.6);
      g.closePath();
      g.fill();
      g.stroke();
    }

    // œil (en X quand on est mort)
    if (o.dead) {
      g.beginPath();
      g.moveTo(ex - er * 0.6, ey - er * 0.6);
      g.lineTo(ex + er * 0.6, ey + er * 0.6);
      g.moveTo(ex + er * 0.6, ey - er * 0.6);
      g.lineTo(ex - er * 0.6, ey + er * 0.6);
      g.stroke();
    } else if (look === 'furry') {
      // œil rouge, en colère, avec un sourcil qui descend vers l'avant
      g.fillStyle = '#ff2a3d';
      g.beginPath();
      g.ellipse(ex, ey + r * 0.04, er * 1.05, er * 0.62, -0.3, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = INK;
      g.beginPath();
      g.arc(ex + er * 0.35, ey + r * 0.06, er * 0.26, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = lw * 1.4;
      g.beginPath();
      g.moveTo(ex - er * 1.2, ey - er * 0.95);
      g.lineTo(ex + er * 1.0, ey - er * 0.35);
      g.stroke();
      g.lineWidth = lw;
    } else {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(ex, ey, er, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = look === 'asterion' ? '#6b3e1e' : INK;   // iris brun pour Asterion
      g.beginPath();
      g.arc(ex + er * 0.3, ey + er * 0.08, er * 0.55, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(ex + er * 0.08, ey - er * 0.22, er * 0.2, 0, Math.PI * 2);
      g.fill();
      if (look === 'asterion') {
        // sourcil brun épais, comme sur la photo
        g.strokeStyle = BROWN;
        g.lineWidth = lw * 1.3;
        g.beginPath();
        g.moveTo(ex - er * 1.0, ey - er * 1.08);
        g.lineTo(ex + er * 0.9, ey - er * 0.9);
        g.stroke();
        g.strokeStyle = INK;
        g.lineWidth = lw;
      }
    }

    // bec court (le skin Furry n'en a pas)
    if (look === 'renan') {
      // bec pointu, comme sur le dessin, avec la ligne de la bouche
      g.fillStyle = b.beak;
      g.beginPath();
      g.moveTo(r * 0.82, -r * 0.08);
      g.quadraticCurveTo(r * 1.2, -r * 0.06, r * 1.46, r * 0.14);
      g.quadraticCurveTo(r * 1.14, r * 0.32, r * 0.8, r * 0.28);
      g.closePath();
      g.fill();
      g.stroke();
      g.lineWidth = lw * 0.6;
      g.beginPath();
      g.moveTo(r * 0.84, r * 0.11);
      g.lineTo(r * 1.34, r * 0.15);
      g.stroke();
      // sourcil
      g.lineWidth = lw * 1.1;
      g.beginPath();
      g.moveTo(ex - er * 0.75, ey - er * 1.16);
      g.quadraticCurveTo(ex, ey - er * 1.42, ex + er * 0.8, ey - er * 1.0);
      g.stroke();
      g.lineWidth = lw;
    } else if (look !== 'furry') {
      g.fillStyle = b.beak || '#ff9f1c';
      g.beginPath();
      g.moveTo(r * 0.86, -r * 0.1);
      g.quadraticCurveTo(r * 1.2, -r * 0.08, r * 1.18, r * 0.12);
      g.quadraticCurveTo(r * 1.0, r * 0.26, r * 0.84, r * 0.2);
      g.closePath();
      g.fill();
      g.stroke();
    }

    // petit sourire en coin, comme sur la photo
    if (look === 'asterion') {
      g.beginPath();
      g.moveTo(r * 0.5, r * 0.36);
      g.quadraticCurveTo(r * 0.66, r * 0.5, r * 0.8, r * 0.34);
      g.lineWidth = lw * 0.8;
      g.stroke();
      g.lineWidth = lw;
    }

    // looks des nouveaux oiseaux : lunettes et dents du nerd, casquette à l'envers de Street, casque du gamer
    if (look === 'nerd') {
      g.fillStyle = 'rgba(255, 255, 255, 0.4)';
      g.lineWidth = lw * 1.3;
      g.beginPath();
      g.arc(ex, ey, er * 1.22, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(ex - er * 1.22, ey);
      g.lineTo(-r * 0.9, ey - r * 0.12);
      g.stroke();
      g.lineWidth = lw;
      g.fillStyle = '#ffffff';
      U.rr(g, r * 0.84, r * 0.2, r * 0.18, r * 0.24, r * 0.04);
      g.fill();
      g.stroke();
    }
    if (look === 'street' && (o.acc || 'aucun') === 'aucun') {
      g.fillStyle = '#1f2937';
      U.rr(g, -r * 0.7, -r * 1.02, r * 1.2, r * 0.5, r * 0.25);
      g.fill();
      g.stroke();
      g.fillStyle = '#374151';
      U.rr(g, -r * 1.02, -r * 0.6, r * 0.5, r * 0.16, r * 0.08);
      g.fill();
      g.stroke();
    }
    if (look === 'headset') {
      g.strokeStyle = '#22d3ee';
      g.lineWidth = lw * 1.6;
      g.beginPath();
      g.arc(0, 0, r * 0.98, Math.PI * 1.1, Math.PI * 1.95);
      g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = lw;
      g.fillStyle = '#0e7490';
      g.beginPath();
      g.ellipse(-r * 0.92, r * 0.1, r * 0.2, r * 0.28, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.strokeStyle = '#22d3ee';
      g.lineWidth = lw * 0.7;
      g.beginPath();
      g.moveTo(-r * 0.92, r * 0.38);
      g.quadraticCurveTo(-r * 0.6, r * 0.95, r * 0.25, r * 0.9);
      g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = lw;
    }

    // look de l'oiseau diable du dessin (Myshoo et Guignolo sont dessinés à part : visageMyshoo, visageGuignolo)
    if (look === 'diable') {
      // queue de diable : un trait qui se termine en pointe, en bas à gauche
      g.fillStyle = '#e63946';
      g.beginPath();
      g.moveTo(-r * 0.7, r * 0.2);
      g.quadraticCurveTo(-r * 1.5, r * 0.05, -r * 1.6, r * 0.9);
      g.quadraticCurveTo(-r * 1.2, r * 0.5, -r * 0.9, r * 0.6);
      g.closePath();
      g.fill();
      g.stroke();
      g.save();
      g.lineWidth = lw * 0.5;
      g.fillStyle = '#e63946';
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.moveTo(sx * r * 0.1, -r * 0.8);
        g.quadraticCurveTo(sx * r * 0.6, -r * 0.8, sx * r * 0.66, -r * 1.5);
        g.quadraticCurveTo(sx * r * 0.34, -r * 1.05, sx * r * 0.1, -r * 0.8);
        g.closePath();
        g.fill();
        g.stroke();
      }
      g.restore();
    }
    }   // fin du corps dessiné à la main

    // accessoires
    const acc = o.acc || 'aucun';
    if (acc === 'casquette') {
      g.fillStyle = '#e63946';
      U.rr(g, -r * 0.62, -r * 1.0, r * 1.05, r * 0.55, r * 0.25);
      g.fill();
      g.stroke();
      g.fillStyle = '#b52a35';
      U.rr(g, r * 0.05, -r * 0.5, r * 0.62, r * 0.16, r * 0.08);
      g.fill();
      g.stroke();
    } else if (acc === 'lunettes') {
      g.fillStyle = 'rgba(190, 240, 255, 0.6)';
      g.beginPath();
      g.arc(ex, ey, er * 1.2, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = lw * 1.3;
      g.stroke();
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(ex - er * 1.2, ey);
      g.lineTo(-r * 0.9, ey - r * 0.12);
      g.stroke();
    } else if (acc === 'couronne') {
      g.fillStyle = '#ffd43b';
      g.beginPath();
      g.moveTo(-r * 0.55, -r * 0.8);
      g.lineTo(-r * 0.62, -r * 1.36);
      g.lineTo(-r * 0.25, -r * 1.02);
      g.lineTo(0, -r * 1.46);
      g.lineTo(r * 0.25, -r * 1.02);
      g.lineTo(r * 0.62, -r * 1.36);
      g.lineTo(r * 0.55, -r * 0.8);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#ff4d6d';
      g.beginPath();
      g.arc(0, -r * 1.1, r * 0.08, 0, Math.PI * 2);
      g.fill();
    } else if (acc === 'halo') {
      g.strokeStyle = '#fff176';
      g.lineWidth = lw * 1.4;
      g.beginPath();
      g.ellipse(-r * 0.05, -r * 1.22, r * 0.5, r * 0.15, 0, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = lw;
    } else if (acc === 'chapeau') {
      // calotte en dôme (comme le dessin) : deux bandes bleues qui suivent la courbe, étoile de David au centre
      const dome = () => {
        g.beginPath();
        g.moveTo(-r * 0.8, -r * 0.56);
        g.bezierCurveTo(-r * 0.84, -r * 1.3, r * 0.84, -r * 1.3, r * 0.8, -r * 0.56);
        g.closePath();
      };
      dome();
      g.fillStyle = '#ffffff';
      g.fill();
      g.save();
      dome();
      g.clip();
      // ombre sur le côté droit : le dôme paraît rond, pas plat
      const dg = g.createLinearGradient(-r * 0.8, 0, r * 0.8, 0);
      dg.addColorStop(0, '#ffffff');
      dg.addColorStop(0.55, '#eef2f8');
      dg.addColorStop(1, '#aab6cc');
      g.fillStyle = dg;
      g.fillRect(-r * 1.2, -r * 1.5, r * 2.4, r * 1.5);
      // bande bleue du haut
      g.strokeStyle = '#1e90d6';
      g.lineWidth = r * 0.12;
      g.beginPath();
      g.moveTo(-r * 0.95, -r * 0.8);
      g.quadraticCurveTo(0, -r * 1.2, r * 0.95, -r * 0.8);
      g.stroke();
      // bande bleue du bas, près du bord
      g.lineWidth = r * 0.14;
      g.beginPath();
      g.moveTo(-r * 1.0, -r * 0.52);
      g.quadraticCurveTo(0, -r * 0.7, r * 1.0, -r * 0.52);
      g.stroke();
      g.restore();
      // contour du dôme
      dome();
      g.stroke();
      // étoile de David (contour bleu) entre les deux bandes
      g.strokeStyle = '#1e90d6';
      g.lineWidth = lw * 0.9;
      const sr = r * 0.12, sy = -r * 0.8;
      for (const dir of [-1, 1]) {
        g.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = (dir < 0 ? -Math.PI / 2 : Math.PI / 2) + i * Math.PI * 2 / 3;
          const px = Math.cos(a) * sr, py = sy + Math.sin(a) * sr;
          if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.closePath();
        g.stroke();
      }
      g.strokeStyle = INK;
      g.lineWidth = lw;
    } else if (acc === 'coupe') {
      // coupe de cheveux brune en balayage, avec des mèches sombres
      g.fillStyle = '#a8674a';
      g.beginPath();
      g.moveTo(-r * 0.74, -r * 0.72);
      g.quadraticCurveTo(-r * 0.7, -r * 1.36, -r * 0.05, -r * 1.34);
      g.quadraticCurveTo(r * 0.55, -r * 1.3, r * 1.02, -r * 0.66);
      g.quadraticCurveTo(r * 0.5, -r * 0.98, r * 0.02, -r * 0.94);
      g.quadraticCurveTo(-r * 0.4, -r * 0.86, -r * 0.74, -r * 0.72);
      g.closePath();
      g.fill();
      g.stroke();
      g.lineWidth = lw * 0.6;
      g.beginPath();
      g.moveTo(-r * 0.3, -r * 1.16);
      g.quadraticCurveTo(r * 0.1, -r * 1.12, r * 0.55, -r * 0.9);
      g.moveTo(-r * 0.46, -r * 1.0);
      g.quadraticCurveTo(-r * 0.1, -r * 0.98, r * 0.3, -r * 0.8);
      g.moveTo(r * 0.1, -r * 1.2);
      g.quadraticCurveTo(r * 0.4, -r * 1.1, r * 0.8, -r * 0.78);
      g.stroke();
      g.lineWidth = lw;
    } else if (acc === 'fleur') {
      // fleur rose à cinq pétales, posée sur le haut de la tête
      const fx = -r * 0.5, fy = -r * 0.98, pr = r * 0.2;
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
        g.fillStyle = '#ff8fd0';
        g.beginPath();
        g.arc(fx + Math.cos(a) * pr, fy + Math.sin(a) * pr, pr * 0.62, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      g.fillStyle = '#ffd43b';
      g.beginPath();
      g.arc(fx, fy, pr * 0.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    } else if (acc === 'bandana') {
      // bandana rouge sur le front, avec un pan qui flotte derrière
      g.save();
      g.lineWidth = lw * 0.5;   // bande étroite : contour plus fin pour qu'elle reste rouge
      g.fillStyle = '#e63946';
      g.beginPath();
      g.moveTo(-r * 0.9, -r * 0.8);
      g.quadraticCurveTo(0, -r * 0.98, r * 0.88, -r * 0.78);
      g.lineTo(r * 0.86, -r * 0.6);
      g.quadraticCurveTo(0, -r * 0.8, -r * 0.92, -r * 0.6);
      g.closePath();
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(-r * 0.9, -r * 0.74);
      g.lineTo(-r * 1.36, -r * 0.9);
      g.lineTo(-r * 1.22, -r * 0.66);
      g.lineTo(-r * 1.38, -r * 0.5);
      g.lineTo(-r * 0.92, -r * 0.6);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    } else if (acc === 'noeud') {
      // nœud papillon sous le bec
      g.save();
      g.lineWidth = lw * 0.5;   // petit nœud : contour plus fin
      g.fillStyle = '#e63946';
      g.beginPath();
      g.moveTo(r * 0.05, r * 0.7);
      g.lineTo(-r * 0.36, r * 0.5);
      g.lineTo(-r * 0.36, r * 0.9);
      g.closePath();
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(r * 0.05, r * 0.7);
      g.lineTo(r * 0.46, r * 0.5);
      g.lineTo(r * 0.46, r * 0.9);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#b52a35';
      g.beginPath();
      g.arc(r * 0.05, r * 0.7, r * 0.1, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
    } else if (acc === 'bonnet') {
      // bonnet en laine bleue, rebord blanc et pompon
      g.fillStyle = '#3b82f6';
      g.beginPath();
      g.moveTo(-r * 0.84, -r * 0.72);
      g.bezierCurveTo(-r * 0.9, -r * 1.45, r * 0.9, -r * 1.45, r * 0.84, -r * 0.72);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#ffffff';
      U.rr(g, -r * 0.92, -r * 0.9, r * 1.84, r * 0.2, r * 0.1);
      g.fill();
      g.stroke();
      g.beginPath();
      g.arc(0, -r * 1.5, r * 0.16, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    } else if (acc === 'hautdeforme') {
      // haut-de-forme noir avec un ruban rouge
      g.fillStyle = '#1f2937';
      U.rr(g, -r * 0.5, -r * 1.5, r * 1.0, r * 0.9, r * 0.1);
      g.fill();
      g.stroke();
      g.fillStyle = '#e63946';
      g.fillRect(-r * 0.5, -r * 0.86, r * 1.0, r * 0.14);
      g.fillStyle = '#1f2937';
      U.rr(g, -r * 0.86, -r * 0.72, r * 1.72, r * 0.16, r * 0.08);
      g.fill();
      g.stroke();
    } else if (acc === 'diademe') {
      // fin diadème doré avec une gemme bleue
      g.strokeStyle = '#ffd43b';
      g.lineWidth = lw * 1.3;
      g.beginPath();
      g.moveTo(-r * 0.8, -r * 0.7);
      g.quadraticCurveTo(0, -r * 0.92, r * 0.8, -r * 0.7);
      g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = lw;
      g.fillStyle = '#4cc9f0';
      g.beginPath();
      g.arc(0, -r * 0.81, r * 0.1, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    } else if (acc === 'cornes') {
      // deux cornes rouges de diable
      g.save();
      g.lineWidth = lw * 0.5;   // cornes fines : contour plus fin
      g.fillStyle = '#e63946';
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.moveTo(sx * r * 0.1, -r * 0.8);
        g.quadraticCurveTo(sx * r * 0.6, -r * 0.8, sx * r * 0.66, -r * 1.5);
        g.quadraticCurveTo(sx * r * 0.34, -r * 1.05, sx * r * 0.1, -r * 0.8);
        g.closePath();
        g.fill();
        g.stroke();
      }
      g.restore();
    } else if (acc === 'monocle') {
      // un seul verre cerclé d'or, sur l'œil
      g.fillStyle = 'rgba(190, 240, 255, 0.35)';
      g.beginPath();
      g.arc(ex, ey, er * 1.25, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#ffd43b';
      g.lineWidth = lw * 1.4;
      g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = lw;
    } else if (acc === 'solaires') {
      // lunettes de soleil : verre noir, reflet blanc
      g.fillStyle = '#1f2937';
      g.beginPath();
      g.arc(ex, ey, er * 1.2, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(ex - er * 1.2, ey);
      g.lineTo(-r * 0.9, ey - r * 0.12);
      g.stroke();
      g.fillStyle = 'rgba(255, 255, 255, 0.85)';
      g.beginPath();
      g.ellipse(ex - er * 0.4, ey - er * 0.4, er * 0.25, er * 0.12, -0.5, 0, Math.PI * 2);
      g.fill();
    } else if (acc === 'sombrero') {
      // sombrero jaune-brun à grand bord, ruban rouge
      g.fillStyle = '#d99a3e';
      g.beginPath();
      g.ellipse(0, -r * 0.72, r * 1.1, r * 0.2, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(-r * 0.5, -r * 0.72);
      g.quadraticCurveTo(-r * 0.52, -r * 1.36, 0, -r * 1.36);
      g.quadraticCurveTo(r * 0.52, -r * 1.36, r * 0.5, -r * 0.72);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#e63946';
      g.fillRect(-r * 0.5, -r * 0.84, r * 1.0, r * 0.12);
    } else if (acc === 'pirate') {
      // tricorne noir avec une tête de mort
      g.fillStyle = '#1f2937';
      g.beginPath();
      g.moveTo(-r * 0.95, -r * 0.6);
      g.quadraticCurveTo(0, -r * 0.8, r * 0.95, -r * 0.6);
      g.quadraticCurveTo(r * 0.5, -r * 1.2, 0, -r * 1.32);
      g.quadraticCurveTo(-r * 0.5, -r * 1.2, -r * 0.95, -r * 0.6);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(0, -r * 0.9, r * 0.13, 0, Math.PI * 2);
      g.fill();
    } else if (acc === 'ecouteurs') {
      // casque audio violet : arceau et deux écouteurs
      g.strokeStyle = '#7c3aed';
      g.lineWidth = lw * 2.2;
      g.beginPath();
      g.arc(0, 0, r * 0.92, Math.PI * 0.8, Math.PI * 2.2);
      g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = lw;
      for (const sx of [-1, 1]) {
        g.fillStyle = '#7c3aed';
        g.beginPath();
        g.ellipse(sx * r * 0.8, r * 0.55, r * 0.2, r * 0.26, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
    } else if (acc === 'coeur') {
      // lunettes en forme de cœur, teintées de rose
      const hs = er * 1.2;
      g.fillStyle = 'rgba(255, 111, 165, 0.6)';
      g.beginPath();
      g.moveTo(ex, ey + hs * 0.9);
      g.bezierCurveTo(ex - hs * 1.5, ey + hs * 0.1, ex - hs * 1.1, ey - hs * 1.2, ex, ey - hs * 0.5);
      g.bezierCurveTo(ex + hs * 1.1, ey - hs * 1.2, ex + hs * 1.5, ey + hs * 0.1, ex, ey + hs * 0.9);
      g.closePath();
      g.fill();
      g.stroke();
    } else if (acc === 'flamme') {
      // flammes orange et jaune sur le sommet de la tête
      for (const f of [[-0.42, 0.26, -1.22], [0, 0.3, -1.55], [0.42, 0.26, -1.22]]) {
        const fx = f[0], w = f[1], ty = f[2];
        g.fillStyle = '#ff7a1a';
        g.beginPath();
        g.moveTo(fx * r - w * r, -r * 0.8);
        g.quadraticCurveTo(fx * r - w * r * 0.4, -r * 1.1, fx * r, ty * r);
        g.quadraticCurveTo(fx * r + w * r * 0.4, -r * 1.1, fx * r + w * r, -r * 0.8);
        g.closePath();
        g.fill();
        g.stroke();
      }
      g.fillStyle = '#ffd43b';
      g.beginPath();
      g.moveTo(-r * 0.2, -r * 0.8);
      g.quadraticCurveTo(0, -r * 1.05, 0, -r * 1.3);
      g.quadraticCurveTo(r * 0.2, -r * 1.05, r * 0.2, -r * 0.8);
      g.closePath();
      g.fill();
    } else if (acc === 'viking') {
      // casque gris, rebord métallique et deux cornes blanches
      g.fillStyle = '#9aa3b2';
      g.beginPath();
      g.moveTo(-r * 0.82, -r * 0.6);
      g.bezierCurveTo(-r * 0.9, -r * 1.3, r * 0.9, -r * 1.3, r * 0.82, -r * 0.6);
      g.closePath();
      g.fill();
      g.stroke();
      for (const sx of [-1, 1]) {
        g.fillStyle = '#fff8e1';
        g.beginPath();
        g.moveTo(sx * r * 0.7, -r * 0.92);
        g.quadraticCurveTo(sx * r * 1.22, -r * 1.02, sx * r * 1.1, -r * 1.55);
        g.quadraticCurveTo(sx * r * 1.0, -r * 1.12, sx * r * 0.5, -r * 0.7);
        g.closePath();
        g.fill();
        g.stroke();
      }
      g.fillStyle = '#6b7280';
      U.rr(g, -r * 0.86, -r * 0.7, r * 1.72, r * 0.14, r * 0.06);
      g.fill();
      g.stroke();
    } else if (acc === 'couronne_cristal') {
      // couronne bleu cristal, avec trois gemmes blanches
      g.fillStyle = '#7dd3fc';
      g.beginPath();
      g.moveTo(-r * 0.55, -r * 0.8);
      g.lineTo(-r * 0.62, -r * 1.36);
      g.lineTo(-r * 0.25, -r * 1.02);
      g.lineTo(0, -r * 1.46);
      g.lineTo(r * 0.25, -r * 1.02);
      g.lineTo(r * 0.62, -r * 1.36);
      g.lineTo(r * 0.55, -r * 0.8);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#ffffff';
      for (const p of [[-0.62, -1.36], [0, -1.46], [0.62, -1.36]]) {
        g.beginPath();
        g.arc(p[0] * r, p[1] * r, r * 0.07, 0, Math.PI * 2);
        g.fill();
      }
    } else if (U.accs[acc]) {
      U.accs[acc](g, r, lw, o.t || 0);
    }
    // le mini bonnet de Noël, par-dessus ce que l'oiseau porte déjà (en jeu seulement, voir fete.js)
    if (o.fete && U.miniBonnet && !(o.bird && o.bird.coiffe)) U.miniBonnet(g, r, lw, acc);
    // étincelles de l'accessoire porté, selon sa rareté
    U.accGlow(g, r, acc, o.t || 0);
    g.restore();
  };

  // ---------- Tuyaux ----------
  U.drawTube = function (g, x, y, w, h, p, low) {
    g.fillStyle = p.main;
    g.fillRect(x, y, w, h);
    if (!low) {
      g.fillStyle = p.light;
      g.fillRect(x + w * 0.14, y, w * 0.14, h);
      g.fillStyle = p.dark;
      g.fillRect(x + w * 0.76, y, w * 0.12, h);
    }
    if (p.deco && U.decoTuyau) U.decoTuyau(g, x, y, w, h, p);
    g.lineWidth = LW;
    g.strokeStyle = INK;
    g.strokeRect(x, y, w, h);
  };

  U.drawCap = function (g, x, y, w, h, p, low) {
    g.fillStyle = p.main;
    U.rr(g, x, y, w, h, 8);
    g.fill();
    if (!low) {
      g.fillStyle = p.light;
      g.fillRect(x + w * 0.12, y + 6, w * 0.12, h - 12);
      g.fillStyle = p.dark;
      g.fillRect(x + w * 0.78, y + 6, w * 0.1, h - 12);
    }
    if (p.deco && U.decoTuyau) U.decoTuyau(g, x, y, w, h, p);
    g.lineWidth = LW;
    g.strokeStyle = INK;
    U.rr(g, x, y, w, h, 8);
    g.stroke();
  };

  // ---------- Décors : calques prérendus à la résolution de l'écran ----------
  // Chaque calque est dessiné en unités de jeu, mais stocké en pixels réels : il reste net en plein écran
  function layer(w, h, S, paint) {
    const c = U.canvasOf(w * S, h * S), g = c.getContext('2d');
    g.setTransform(S, 0, 0, S, 0, 0);
    paint(g);
    return { canvas: c, w: w, h: h };
  }

  // ---------- Dessins des décors à thème ----------
  // Étoile de David blanche, contour bleu : le soleil du décor Israël
  function starOfDavid(g, x, y, R) {
    g.lineWidth = LW * 0.9;
    for (const dir of [-1, 1]) {
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (dir < 0 ? -Math.PI / 2 : Math.PI / 2) + i * Math.PI * 2 / 3;
        const px = x + Math.cos(a) * R, py = y + Math.sin(a) * R;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath();
      g.fillStyle = '#ffffff';
      g.fill();
      g.strokeStyle = '#1e90d6';
      g.stroke();
    }
    g.strokeStyle = INK;
  }

  // Le visage du chat furry, en guise de soleil : oreilles, yeux rouges, grand sourire
  function furryFace(g, x, y, R) {
    g.lineWidth = LW;
    g.strokeStyle = INK;
    g.fillStyle = '#ff8a3d';
    const ears = [[[-0.9, -0.3], [-0.62, -1.25], [-0.12, -0.7]], [[0.12, -0.7], [0.62, -1.25], [0.9, -0.3]]];
    for (const e of ears) {
      g.beginPath();
      g.moveTo(x + e[0][0] * R, y + e[0][1] * R);
      g.lineTo(x + e[1][0] * R, y + e[1][1] * R);
      g.lineTo(x + e[2][0] * R, y + e[2][1] * R);
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.beginPath();
    g.arc(x, y, R, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#ff2a3d';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(x + s * R * 0.4, y - R * 0.12, R * 0.26, R * 0.16, -s * 0.35, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.fillStyle = '#3d0a18';
    g.beginPath();
    g.moveTo(x - R * 0.6, y + R * 0.2);
    g.quadraticCurveTo(x, y + R * 0.95, x + R * 0.6, y + R * 0.2);
    g.closePath();
    g.fill();
    g.stroke();
  }

  // Bibliothèque remplie de DVD (comme la pièce de la photo), avec une lumière rouge
  function shelves(g, W, H) {
    const rand = U.rng(53);
    const cols = ['#e63946', '#ffd43b', '#3a86ff', '#f1f1f1', '#1d1d2b', '#ff7b00', '#2a9d8f', '#8d5524', '#b5179e'];
    for (let row = 0; row < 4; row++) {
      const plank = H * (0.135 + row * 0.135);   // dessus de la planche du bas
      const rowH = H * 0.112;
      let x = 0;
      while (x < W) {
        const w = H * (0.014 + rand() * 0.01);
        if (rand() > 0.06) {
          const h = rowH * (0.8 + rand() * 0.18);
          g.fillStyle = cols[Math.floor(rand() * cols.length)];
          g.fillRect(x, plank - h, w - 1, h);
        }
        x += w;
      }
      g.fillStyle = '#6b3f24';
      g.fillRect(0, plank, W, H * 0.014);
    }
    const gx = W * 0.8, gy = H * 0.16;
    const glow = g.createRadialGradient(gx, gy, 0, gx, gy, H * 0.3);
    glow.addColorStop(0, 'rgba(230, 57, 70, 0.4)');
    glow.addColorStop(1, 'rgba(230, 57, 70, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H * 0.6);
  }

  // Arc-en-ciel large, dans le ciel
  function rainbowArc(g, W, H) {
    const cols = ['#ff5d5d', '#ff9f1c', '#ffd43b', '#6ddc8a', '#4cc9f0', '#b388ff'];
    const band = H * 0.032, cx = W * 0.5, cy = H * 0.7;
    cols.forEach((c, i) => {
      g.beginPath();
      g.arc(cx, cy, H * 0.5 - i * band, Math.PI, 0);
      g.lineWidth = band;
      g.strokeStyle = c;
      g.stroke();
    });
    g.strokeStyle = INK;
  }

  // Voiles d'aurore boréale, en bandes ondulées
  function aurora(g, W, H) {
    const bands = [['rgba(45, 212, 191, 0.5)', 0.1, 2], ['rgba(167, 139, 250, 0.45)', 0.2, 3], ['rgba(74, 222, 128, 0.4)', 0.3, 2.5]];
    for (const b of bands) {
      const y0 = H * b[1], f = b[2], amp = H * 0.035, th = H * 0.08;
      g.beginPath();
      for (let x = 0; x <= W + 8; x += 8) {
        const y = y0 + Math.sin((x / W) * Math.PI * f) * amp;
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      for (let x = W + 8; x >= 0; x -= 8) {
        g.lineTo(x, y0 + th + Math.sin((x / W) * Math.PI * f + 0.9) * amp);
      }
      g.closePath();
      g.fillStyle = b[0];
      g.fill();
    }
  }

  // Flocons qui tombent
  function snow(g, W, H) {
    const rand = U.rng(91);
    g.fillStyle = 'rgba(255, 255, 255, 0.92)';
    for (let i = 0; i < 70; i++) {
      const x = rand() * W, y = rand() * H * 0.75, r = 1.5 + rand() * 3.2;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Cactus vert à bras arrondis
  function cactus(g, x, base, s) {
    g.fillStyle = '#4a9d5b';
    g.strokeStyle = INK;
    g.lineWidth = LW;
    for (const p of [[-7, -70, 14, 70], [-21, -42, 14, 26], [7, -54, 14, 30]]) {
      U.rr(g, x + p[0] * s, base + p[1] * s, p[2] * s, p[3] * s, 7 * s);
      g.fill();
      g.stroke();
    }
  }

  function desertCacti(g, W, H, R) {
    const sc = R / 46, base = H * 0.58;
    cactus(g, W * 0.16, base, sc);
    cactus(g, W * 0.36, base, sc * 0.8);
  }

  // Sapin à deux étages
  function pine(g, x, base, h) {
    const w = h * 0.32;
    g.fillStyle = '#2f7d4a';
    g.strokeStyle = INK;
    g.lineWidth = LW;
    g.beginPath();
    g.moveTo(x, base - h * 0.75);
    g.lineTo(x + w, base - h * 0.15);
    g.lineTo(x - w, base - h * 0.15);
    g.closePath();
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(x, base - h);
    g.lineTo(x + w * 0.7, base - h * 0.45);
    g.lineTo(x - w * 0.7, base - h * 0.45);
    g.closePath();
    g.fill();
    g.stroke();
  }

  function forest(g, W, H) {
    const rand = U.rng(12);
    for (let i = 0; i < 9; i++) {
      const x = W * (0.02 + i * 0.12) + (rand() - 0.5) * W * 0.03;
      pine(g, x, H * 0.6, H * (0.22 + rand() * 0.12));
    }
  }

  // Bulles qui montent
  function ocean(g, W, H, R) {
    const rand = U.rng(19), sc = R / 46;
    g.lineWidth = 2.2;
    g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    for (let i = 0; i < 26; i++) {
      const x = rand() * W, y = rand() * H * 0.7, r = (3 + rand() * 9) * sc;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = INK;
  }

  // Deux planètes, dont une à anneau
  function space(g, W, H, R) {
    const sc = R / 46, px = W * 0.22, py = H * 0.26, pr = 30 * sc;
    g.strokeStyle = INK;
    g.lineWidth = LW * 0.8;
    g.beginPath();
    g.ellipse(px, py, pr * 1.9, pr * 0.5, -0.3, 0, Math.PI * 2);
    g.fillStyle = '#ffd6a5';
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(px, py, pr, 0, Math.PI * 2);
    g.fillStyle = '#f4a261';
    g.fill();
    g.lineWidth = LW;
    g.stroke();
    g.beginPath();
    g.arc(W * 0.45, H * 0.09, 12 * sc, 0, Math.PI * 2);
    g.fillStyle = '#7dd3fc';
    g.fill();
    g.lineWidth = LW * 0.8;
    g.stroke();
  }

  // Braise : lueur en bas, étincelles qui montent
  function embers(g, W, H) {
    const rand = U.rng(77);
    const glow = g.createRadialGradient(W * 0.5, H * 0.9, 0, W * 0.5, H * 0.9, H * 0.7);
    glow.addColorStop(0, 'rgba(255, 150, 60, 0.6)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 55; i++) {
      const x = rand() * W, y = rand() * H * 0.8, r = 1 + rand() * 2.6;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fillStyle = rand() < 0.5 ? '#ffd166' : '#ff8a3d';
      g.fill();
    }
  }

  // Skyline de nuit : immeubles avec des fenêtres allumées
  function city(g, W, H) {
    const rand = U.rng(23), base = H * 0.6;
    let x = -4;
    while (x < W) {
      const w = H * (0.07 + rand() * 0.05), h = H * (0.14 + rand() * 0.26);
      g.fillStyle = '#1e293b';
      g.fillRect(x, base - h, w, H);
      g.strokeStyle = INK;
      g.lineWidth = LW * 0.8;
      g.strokeRect(x, base - h, w, h);
      for (let wy = base - h + H * 0.03; wy < base - H * 0.03; wy += H * 0.045) {
        for (let wx = x + w * 0.18; wx < x + w * 0.7; wx += w * 0.3) {
          if (rand() < 0.45) {
            g.fillStyle = '#fde68a';
            g.fillRect(wx, wy, w * 0.14, H * 0.02);
          }
        }
      }
      x += w + 2;
    }
  }

  // Pétales de cerisier, éparpillés
  function sakura(g, W, H, R) {
    const rand = U.rng(45), sc = R / 46;
    for (let i = 0; i < 36; i++) {
      const x = rand() * W, y = rand() * H * 0.75, s = (4 + rand() * 5) * sc;
      g.save();
      g.translate(x, y);
      g.rotate(rand() * Math.PI);
      g.beginPath();
      g.ellipse(0, 0, s * 1.4, s * 0.8, 0, 0, Math.PI * 2);
      g.fillStyle = rand() < 0.5 ? '#ffffff' : '#ffb3c6';
      g.fill();
      g.restore();
    }
  }

  // Rétro : soleil dégradé coupé de bandes, couleur du ciel
  function retro(g, bg, W, H, R) {
    const x = W * 0.8, y = H * 0.16, r = R;
    const gr = g.createLinearGradient(0, y - r, 0, y + r);
    gr.addColorStop(0, '#ffd166');
    gr.addColorStop(1, '#ff3d8b');
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = gr;
    g.fill();
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = bg.top;
    for (let i = 0; i < 4; i++) g.fillRect(x - r, y + r * (0.1 + i * 0.22), r * 2, r * 0.08);
    g.restore();
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.lineWidth = LW;
    g.strokeStyle = INK;
    g.stroke();
  }

  // Chaque thème : une fonction (g, bg, W, H, R) qui dessine sur le ciel
  // Setup PC : grille néon en perspective sous l'horizon, bande RGB à la ligne d'horizon
  function gamerGrid(g, W, H) {
    const hy = H * 0.7, vx = W * 0.5;
    g.save();
    g.beginPath();
    g.rect(0, hy, W, H - hy);
    g.clip();
    g.strokeStyle = 'rgba(34, 211, 238, 0.45)';
    g.lineWidth = 2;
    for (let i = -12; i <= 12; i++) {
      g.beginPath();
      g.moveTo(vx, hy);
      g.lineTo(vx + i * W * 0.22, H);
      g.stroke();
    }
    for (let k = 1; k <= 9; k++) {
      const y = hy + (H - hy) * Math.pow(k / 9, 2);
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    g.restore();
    const gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, '#ff3d8b');
    gr.addColorStop(0.5, '#22d3ee');
    gr.addColorStop(1, '#a3e635');
    g.fillStyle = gr;
    g.fillRect(0, hy - 3, W, 6);
  }

  const THEMES = {
    gamer: function (g, bg, W, H) { gamerGrid(g, W, H); },
    israel: function (g, bg, W, H, R) { starOfDavid(g, W * 0.8, H * 0.16, R); },
    furry: function (g, bg, W, H, R) { furryFace(g, W * 0.8, H * 0.16, R); },
    asterion: function (g, bg, W, H) { shelves(g, W, H); },
    rainbow: function (g, bg, W, H) { rainbowArc(g, W, H); },
    aurora: function (g, bg, W, H) { aurora(g, W, H); },
    snow: function (g, bg, W, H) { snow(g, W, H); },
    desert: function (g, bg, W, H, R) { desertCacti(g, W, H, R); },
    forest: function (g, bg, W, H) { forest(g, W, H); },
    ocean: function (g, bg, W, H, R) { ocean(g, W, H, R); },
    space: function (g, bg, W, H, R) { space(g, W, H, R); },
    embers: function (g, bg, W, H) { embers(g, W, H); },
    city: function (g, bg, W, H) { city(g, W, H); },
    sakura: function (g, bg, W, H, R) { sakura(g, W, H, R); },
    retro: function (g, bg, W, H, R) { retro(g, bg, W, H, R); }
  };

  U.themes = THEMES;        // skins.js en ajoute
  // Dessin du thème d'un décor, sur le ciel (R = taille de référence du soleil, 46 en plein écran)
  U.paintTheme = function (g, bg, W, H, R) {
    const f = bg.theme && THEMES[bg.theme];
    if (f) f(g, bg, W, H, R);
  };

  function buildFar(W, H, bg, S) {
    return layer(W, H, S, function (g) {
      const grd = g.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, bg.top);
      grd.addColorStop(0.7, bg.bottom);
      grd.addColorStop(1, bg.bottom);
      g.fillStyle = grd;
      g.fillRect(0, 0, W, H);

      const rand = U.rng(7);
      if (bg.stars) {
        g.fillStyle = '#ffffff';
        const n = Math.round(W / 5);
        for (let i = 0; i < n; i++) {
          const x = rand() * W, y = rand() * H * 0.72, r = 0.7 + rand() * 1.9;
          g.beginPath();
          g.arc(x, y, r, 0, Math.PI * 2);
          g.fill();
        }
      }

      if (bg.theme) U.paintTheme(g, bg, W, H, 46);
      const sx = W * 0.8, sy = H * 0.16;
      if (bg.sun) {
        g.beginPath();
        g.arc(sx, sy, 46, 0, Math.PI * 2);
        g.fillStyle = bg.sun;
        g.fill();
        g.lineWidth = LW;
        g.strokeStyle = INK;
        g.stroke();
      }
      if (bg.moon) {
        g.beginPath();
        g.arc(sx, sy, 40, 0, Math.PI * 2);
        g.fillStyle = '#fef9c3';
        g.fill();
        g.lineWidth = LW;
        g.strokeStyle = INK;
        g.stroke();
        g.fillStyle = 'rgba(45, 42, 62, 0.16)';
        for (const p of [[-12, -8, 7], [10, 6, 5], [-4, 16, 4]]) {
          g.beginPath();
          g.arc(sx + p[0], sy + p[1], p[2], 0, Math.PI * 2);
          g.fill();
        }
      }
    });
  }

  function buildClouds(W, bg, S) {
    return layer(W, 300, S, function (g) {
      const rand = U.rng(31);
      const n = Math.max(3, Math.round(W / 280));
      const puffs = [[-36, 8, 24], [-6, -8, 34], [28, 4, 28], [56, 12, 19]];
      for (let i = 0; i < n; i++) {
        const cx = 110 + rand() * Math.max(10, W - 220);
        const cy = 50 + rand() * 170;
        const s = 0.8 + rand() * 0.5;
        g.strokeStyle = INK;
        g.lineWidth = LW * 2;
        for (const p of puffs) {
          g.beginPath();
          g.arc(cx + p[0] * s, cy + p[1] * s, p[2] * s, 0, Math.PI * 2);
          g.stroke();
        }
        g.fillStyle = bg.cloud;
        for (const p of puffs) {
          g.beginPath();
          g.arc(cx + p[0] * s, cy + p[1] * s, p[2] * s, 0, Math.PI * 2);
          g.fill();
        }
      }
    });
  }

  function buildHills(W, bg, S) {
    return layer(W, 260, S, function (g) {
      const ridge = (base, amp, color, ph) => {
        const top = [];
        for (let x = 0; x <= W; x += 3) {
          const p = (x / W) * Math.PI * 2;   // périodique : pas de couture quand ça défile
          top.push([x, base + Math.sin(p * 2 + ph) * amp + Math.sin(p * 3 + ph * 1.7) * amp * 0.4]);
        }
        g.beginPath();
        g.moveTo(0, 260);
        for (const q of top) g.lineTo(q[0], q[1]);
        g.lineTo(W, 260);
        g.closePath();
        g.fillStyle = color;
        g.fill();
        g.beginPath();
        top.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
        g.lineWidth = LW;
        g.strokeStyle = INK;
        g.stroke();
      };
      ridge(70, 34, bg.hill2, 0.4);
      ridge(130, 26, bg.hill, 2.0);
    });
  }

  // Motif du sol (40 unités, se répète) : herbe au-dessus, terre dessous
  function buildGround(bg, S) {
    return layer(40, 96, S, function (g) {
      g.fillStyle = bg.dirt;
      g.fillRect(0, 0, 40, 96);
      g.fillStyle = bg.dirtDark;
      for (const p of [[9, 48], [29, 70], [20, 30]]) {
        g.beginPath();
        g.arc(p[0], p[1], 3.2, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = bg.ground;
      g.fillRect(0, 0, 40, 22);
      g.fillStyle = bg.groundDark;
      g.fillRect(6, 0, 10, 22);
      g.fillRect(26, 0, 10, 22);
      g.strokeStyle = INK;
      g.lineWidth = LW;
      g.beginPath();
      g.moveTo(0, 22);
      g.lineTo(40, 22);
      g.stroke();
    });
  }

  let backdropKey = '', backdropVal = null;
  // Renvoie les calques du décor pour une taille, un thème et une résolution donnés (mis en cache)
  U.backdrop = function (W, H, bg) {
    const S = U.scale || 1;
    const key = [W, H, bg.id, S].join('|');
    if (key !== backdropKey) {
      backdropKey = key;
      backdropVal = {
        far: buildFar(W, H, bg, S),
        clouds: buildClouds(W, bg, S),
        hills: buildHills(W, bg, S),
        ground: buildGround(bg, S)
      };
    }
    return backdropVal;
  };

  // Colle un calque à la position (unités de jeu)
  U.drawLayer = function (g, L, x, y) {
    g.drawImage(L.canvas, x, y, L.w, L.h);
  };

  // Sol qui défile : le motif se répète jusqu'au bord, puis le trait du dessus
  U.drawGround = function (g, L, gy, W, scroll) {
    const P = L.ground.w;
    for (let x = -((scroll || 0) % P); x < W; x += P) U.drawLayer(g, L.ground, x, gy);
    g.strokeStyle = INK;
    g.lineWidth = LW;
    g.beginPath();
    g.moveTo(0, gy);
    g.lineTo(W, gy);
    g.stroke();
  };

  // ---------- Pièce Flappo Money : disque doré, oiseau gravé dans le métal (creusé, pas posé dessus) ----------
  U.drawCoin = function (g, x, y, r) {
    g.save();
    g.translate(x, y);
    const gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    gr.addColorStop(0, '#fff6c2');
    gr.addColorStop(0.5, '#ffc93c');
    gr.addColorStop(1, '#b97a00');
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fillStyle = gr;
    g.fill();
    g.lineWidth = Math.max(1, r * 0.12);
    g.strokeStyle = INK;
    g.stroke();
    // anneau en relief autour de l'oiseau
    g.beginPath();
    g.arc(0, 0, r * 0.8, 0, Math.PI * 2);
    g.lineWidth = Math.max(1, r * 0.06);
    g.strokeStyle = '#a86a00';
    g.stroke();
    // l'oiseau : un bord clair en bas à droite, puis le creux sombre de la gravure
    const bird = (dx, dy, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(dx - r * 0.04, dy + r * 0.05, r * 0.42, r * 0.28, 0, 0, Math.PI * 2);
      g.moveTo(dx + r * 0.32, dy - r * 0.04);
      g.lineTo(dx + r * 0.6, dy + r * 0.04);
      g.lineTo(dx + r * 0.32, dy + r * 0.14);
      g.closePath();
      g.moveTo(dx - r * 0.36, dy + r * 0.02);
      g.lineTo(dx - r * 0.66, dy - r * 0.16);
      g.lineTo(dx - r * 0.62, dy + r * 0.2);
      g.closePath();
      g.fill();
    };
    bird(r * 0.025, r * 0.025, '#fff1a8');
    bird(0, 0, '#9a6100');
    g.fillStyle = '#fff1a8';
    g.beginPath();
    g.arc(r * 0.18, -r * 0.06, r * 0.05, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };

  // Une pièce sur un petit canevas, à côté d'un prix
  U.coin = function (px) {
    const c = U.canvasOf(px * 2, px * 2), g = c.getContext('2d');
    g.scale(2, 2);
    U.drawCoin(g, px / 2, px / 2, px / 2 - 1);
    c.style.width = px + 'px';
    c.style.height = px + 'px';
    c.style.display = 'inline-block';
    c.style.verticalAlign = 'middle';
    c.style.margin = '0 3px 0 0';
    c.style.background = 'none';
    c.style.borderRadius = '0';
    return c;
  };

  // ---------- Fusion de deux oiseaux ----------
  // Pas de dessin à la main ni d'IA : le nouvel oiseau est calculé à partir de ses deux parents.
  // Pour une paire donnée, le résultat est toujours le même, et l'ordre des deux oiseaux ne compte pas.
  // Les deux parents peuvent être eux-mêmes des fusions : on peut donc refaire des fusions à l'infini.
  const RANKS = ['commun', 'rare', 'epique', 'atypique', 'superrare', 'ultra', 'intergalactique'];

  // Empreinte d'un texte, en nombre entier non nul (graine du tirage)
  U.hash = function (s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 2147483646) + 1;
  };

  const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const toHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  // Mélange deux couleurs : t = 0 donne la première, t = 1 la seconde
  const mixHex = (p, q, t) => {
    const a = toRgb(p), b = toRgb(q);
    return toHex(a.map((v, i) => v + (b[i] - v) * t));
  };

  // Le nouvel oiseau : couleurs mélangées, et au hasard (mais toujours pareil) motif, ventre, queue, traits
  U.fuse = function (a, b) {
    if (!a || !b || a.id === b.id) return null;
    const x = a.id < b.id ? a : b, y = a.id < b.id ? b : a;      // ordre fixe
    const rnd = U.rng(U.hash(x.id + '|' + y.id));
    const pick = (p, q) => (rnd() < 0.5 ? p : q);
    const rang = (r) => (r === 'impossible' || r === 'ultramega' ? RANKS.length - 1 : RANKS.indexOf(r));    // une fusion ne donne jamais « Impossible »
    const ra = rang(x.r), rb = rang(y.r);
    // deux raretés identiques montent d'un cran (ultra + ultra = intergalactique), sans dépasser la plus haute
    const rank = Math.min(RANKS.length - 1, Math.max(ra, rb) + (ra === rb ? 1 : 0));
    const looks = [x.look, y.look].filter((l) => l && l !== 'image' && l !== 'logo');   // une image ne se mélange pas
    const bird = {
      id: 'fus:' + x.id + '+' + y.id,
      name: x.name + ' × ' + y.name,
      r: RANKS[rank],
      need: 'none',
      price: 0,
      fused: true,
      body: mixHex(x.body, y.body, 0.35 + rnd() * 0.3),
      belly: pick(x.belly, y.belly),
      wing: mixHex(x.wing, y.wing, 0.5),
      tail: pick(x.tail, y.tail),
      dot: pick(x.dot, y.dot) || mixHex(x.body, y.body, 0.5)
    };
    // motif : celui d'un parent qui en a un (si les deux en ont, on en prend un au hasard)
    const pattern = x.pattern && y.pattern ? pick(x.pattern, y.pattern) : (x.pattern || y.pattern);
    if (pattern) bird.pattern = pattern;
    // étoiles et métal : si un parent les a, le nouvel oiseau les garde (une galaxie se voit toujours)
    if (x.stars || y.stars) bird.stars = true;
    if (x.metal || y.metal) bird.metal = true;
    // l'auréole du parent étoilé entoure le nouvel oiseau
    const star = x.stars ? x : (y.stars ? y : null);
    if (star) {
      bird.halo = star.dot || star.wing;
      // le corps garde surtout la couleur du parent étoilé (une furie en mode galaxie, pas une furie colorée)
      bird.body = mixHex(star.body, star === x ? y.body : x.body, 0.3);
    }
    if (looks.length && rnd() < 0.5) bird.look = looks[Math.floor(rnd() * looks.length)];
    const beak = pick(x.beak, y.beak);
    if (beak) bird.beak = beak;
    return bird;
  };

  window.ARCADE = {
    INK: INK,
    LW: LW,
    FONT: FONT,
    RARITY: RARITY,
    BIRDS: BIRDS,
    ACCESSORIES: ACCESSORIES,
    PIPES: PIPES,
    BACKGROUNDS: BACKGROUNDS,
    unlocked: U.unlocked,
    fuse: U.fuse,
    util: U,
    games: [],
    register: function (game) { this.games.push(game); }
  };
})();
