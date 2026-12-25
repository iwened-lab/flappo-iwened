/* Calculatrice. Trois vrais codes (SECRET, SECRET2, SECRET3 ci-dessous : ils finissent par « × 1 = »)
 * et des petits secrets (OEUFS : 1 + 1, 0,1 + 0,2, 42, 3,14…) qui donnent un message et un succès. */
(function () {
  'use strict';

  const LAYOUT = [
    'C', '⌫', '÷', '×',
    '7', '8', '9', '−',
    '4', '5', '6', '+',
    '1', '2', '3', '=',
    '0', '.'
  ];
  const OPS = ['+', '−', '×', '÷'];
  // Les petits secrets : un calcul (a op b = r) ou un nombre tapé, et le message qui s'affiche.
  // Le nombre de secrets doit rester celui de Succes.nbOeufs (succes.js).
  const proche = (x, y) => Math.abs(x - y) < 1e-9;
  const OEUFS = [
    { id: 'un_plus_un', test: (c) => c.op === '+' && c.a === 1 && c.b === 1, msg: '1 + 1 = 2 : tu as trouvé ton premier secret !' },
    { id: 'flottants', test: (c) => c.op === '+' && c.a !== null && proche(c.a, 0.1) && proche(c.b, 0.2), msg: 'Pour un ordinateur, 0,1 + 0,2 = 0,30000000000000004 !' },
    { id: 'reponse', test: (c) => c.r === 42, msg: '42 : la réponse à la grande question sur la vie, l’univers et le reste.' },
    { id: 'pi', test: (c) => proche(c.r, 3.14), msg: '3,14… presque π !' },
    { id: 'leet', test: (c) => c.r === 1337, msg: '1337 : 133t, comme les vrais hackers.' },
    { id: 'introuvable', test: (c) => c.r === 404, msg: 'Erreur 404 : secret introuvable… ah non, le voilà !' },
    { id: 'noel', test: (c) => c.r === 1225, msg: '1225 : le 25 décembre ! Joyeux Noël !' },
    { id: 'neuf_uns', test: (c) => c.op === '×' && c.a === 12345679 && c.b === 9, msg: '12345679 × 9 = 111111111 : joli, non ?' }
  ];
  function trouver(id, msg) {
    expr = msg;
    if (onOeuf) onOeuf(id, msg);
  }
  // Codes : nombre × 1 (ils étaient en × 0 avant). SECRET ouvre la Boutique, SECRET2 le casier secret, SECRET3 l'admin.
  const SECRET = ['1', '2', '6', '4', '×', '1', '='];
  const SECRET2 = ['3', '1', '0', '1', '1', '3', '×', '1', '='];
  const SECRET3 = ['2', '2', '2', '9', '2', '2', '×', '1', '='];   // panneau admin

  let el = null;
  let onSecret = null;
  let onSecret2 = null;
  let onSecret3 = null;
  let onOeuf = null;
  let acc = null;      // premier nombre
  let op = null;       // opération en attente
  let cur = '0';       // nombre affiché (avec un point)
  let fresh = true;    // la prochaine touche chiffre remplace l'affichage
  let expr = '';       // ligne du haut
  let err = false;
  let log = [];        // dernières touches, pour l'easter egg

  // Affichage : virgule française, pas de notation scientifique pour les petits nombres
  function fmt(n) {
    if (!isFinite(n)) return 'Erreur';
    const r = Math.round(n * 1e10) / 1e10;
    if (r !== 0 && (Math.abs(r) >= 1e11 || Math.abs(r) < 1e-6)) return r.toExponential(6);
    return String(r);
  }
  const disp = (s) => s.replace('.', ',');
  const num = () => parseFloat(cur);

  function calc(a, o, b) {
    switch (o) {
      case '+': return a + b;
      case '−': return a - b;
      case '×': return a * b;
      case '÷': return b === 0 ? NaN : a / b;
    }
    return b;
  }

  function fail(message) {
    err = true;
    acc = null;
    op = null;
    cur = 'Erreur';
    fresh = true;
    expr = message;
  }

  function press(k) {
    if (err && k !== 'C') { press('C'); }

    if (k === 'C') {
      acc = null; op = null; cur = '0'; fresh = true; expr = ''; err = false; log = [];
      return;
    }

    if (k === '⌫') {
      if (!fresh && !err) {
        cur = cur.length > 1 ? cur.slice(0, -1) : '0';
        if (cur === '-') cur = '0';
      }
      return;
    }

    log.push(k);
    if (log.length > 12) log.shift();

    if (/^[0-9]$/.test(k)) {
      if (fresh) { cur = k; fresh = false; }
      else if (cur === '0') cur = k;
      else if (cur.replace(/[-.]/g, '').length < 12) cur += k;
      return;
    }

    if (k === '.') {
      if (fresh) { cur = '0.'; fresh = false; }
      else if (!cur.includes('.')) cur += '.';
      return;
    }

    if (OPS.includes(k)) {
      if (op && !fresh) {
        acc = calc(acc, op, num());
        if (!isFinite(acc)) { fail('Division par zéro'); if (onOeuf) onOeuf('zero', 'Tu as cassé la calculatrice !'); return; }
      } else if (acc === null) {
        acc = num();
      }
      op = k;
      fresh = true;
      cur = fmt(acc);
      expr = disp(fmt(acc)) + ' ' + k;
      return;
    }

    if (k === '=') {
      if (!op) {
        // un nombre tapé tout seul peut aussi cacher un secret (404, 1337…)
        const n = num();
        fresh = true;
        if (log.length >= 2 && isFinite(n)) {
          const o = OEUFS.find((x) => x.test({ a: null, op: null, b: n, r: n }));
          if (o) trouver(o.id, o.msg);
        }
        return;
      }
      const a = acc, b = num();
      const r = calc(a, op, b);
      expr = disp(fmt(a)) + ' ' + op + ' ' + disp(fmt(b)) + ' =';
      if (!isFinite(r)) { fail(expr + ' … division par zéro'); if (onOeuf) onOeuf('zero', 'Tu as cassé la calculatrice !'); return; }
      cur = fmt(r);
      const op0 = op;
      acc = null;
      op = null;
      fresh = true;

      if (log.length >= SECRET.length && log.slice(-SECRET.length).join('') === SECRET.join('')) {
        log = [];
        if (onSecret) onSecret();
      }
      if (log.length >= SECRET2.length && log.slice(-SECRET2.length).join('') === SECRET2.join('')) {
        log = [];
        if (onSecret2) onSecret2();
      }
      if (log.length >= SECRET3.length && log.slice(-SECRET3.length).join('') === SECRET3.join('')) {
        log = [];
        if (onSecret3) onSecret3();
      }
      const o = OEUFS.find((x) => x.test({ a: a, op: op0, b: b, r: r }));
      if (o) trouver(o.id, o.msg);
    }
  }

  function render() {
    el.expr.textContent = expr;
    el.out.textContent = err ? 'Erreur' : disp(cur);
  }

  function buildKeys() {
    el.keys.innerHTML = '';
    for (const k of LAYOUT) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'key';
      if (k === '⌫') b.innerHTML = window.ARCADE.util.icon('backspace');   // icône, pas d'emoji ni de symbole rare
      else b.textContent = k;
      if (OPS.includes(k)) b.classList.add('op');
      if (k === 'C' || k === '⌫') b.classList.add('fn');
      if (k === '=') b.classList.add('eq');
      if (k === '0') b.classList.add('wide');
      b.addEventListener('click', () => { press(k); render(); });
      el.keys.appendChild(b);
    }
  }

  // Clavier : chiffres, + - * / , Entrée, Retour arrière, Suppr
  function handleKey(e) {
    const k = e.key;
    let t = null;
    if (/^[0-9]$/.test(k)) t = k;
    else if (k === ',' || k === '.') t = '.';
    else if (k === '+') t = '+';
    else if (k === '-' || k === '−') t = '−';
    else if (k === '*' || k === 'x' || k === 'X' || k === '×') t = '×';
    else if (k === '/' || k === '÷') t = '÷';
    else if (k === 'Enter' || k === '=') t = '=';
    else if (k === 'Backspace') t = '⌫';
    else if (k === 'Delete') t = 'C';
    else return false;
    press(t);
    render();
    return true;
  }

  function init(opts) {
    el = { expr: opts.expr, out: opts.out, keys: opts.keys };
    onSecret = opts.onSecret;
    onSecret2 = opts.onSecret2;
    onSecret3 = opts.onSecret3;
    onOeuf = opts.onOeuf;
    buildKeys();
    render();
  }

  window.Calculator = { init: init, handleKey: handleKey };
})();
