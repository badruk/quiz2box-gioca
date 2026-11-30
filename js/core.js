/* Logica comune, senza DOM: usabile nel browser (window.Q2B) e in Node (require). */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.Q2B = Object.assign(root.Q2B || {}, m);
})(this, function () {
  function normalize(s) {
    return String(s == null ? '' : s)
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }

  function close(g, target) {
    if (!target) return false;
    return levenshtein(g, target) <= Math.floor(target.length / 5);
  }

  /* Varianti accettate: alternative separate da "/", testo prima delle parentesi, contenuto
     delle parentesi (diviso sulle virgole) e testo completo senza parentesi. */
  function variants(answer) {
    var out = [];
    String(answer).split('/').forEach(function (alt) {
      var m = /^([^()]*)\(([^)]*)\)?(.*)$/.exec(alt);
      if (!m) { out.push(alt); return; }
      out.push(m[1] + ' ' + m[3]);
      m[2].split(',').forEach(function (p) { out.push(p); });
      out.push(alt.replace(/[()]/g, ' '));
    });
    return out.map(normalize).filter(Boolean);
  }

  /* Per i cognomi: ogni coda di parole ("van nistelrooy", "nistelrooy") e nome + cognome. */
  function surnameForms(a) {
    var w = a.split(' '), forms = [];
    for (var i = 1; i < w.length; i++) forms.push(w.slice(i).join(' '));
    if (w.length > 2) forms.push(w[0] + ' ' + w[w.length - 1]);
    return forms;
  }

  function matchAnswer(guess, answer, opts) {
    var g = normalize(guess);
    if (!g || answer == null) return false;
    return variants(answer).some(function (a) {
      if (close(g, a)) return true;
      return !!(opts && opts.lastNameOk) && surnameForms(a).some(function (f) { return close(g, f); });
    });
  }

  function shuffle(arr, rng) {
    rng = rng || Math.random;
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function pick(arr, n, rng) {
    return shuffle(arr, rng).slice(0, n);
  }

  function createBuzzer(nPlayers) {
    var excluded = {};
    var b = {
      armed: false,
      winner: null,
      arm: function () { b.winner = null; b.armed = true; },
      disarm: function () { b.armed = false; },
      press: function (i) {
        if (!b.armed || b.winner !== null || excluded[i] || i < 0 || i >= nPlayers) return false;
        b.winner = i;
        b.armed = false;
        return true;
      },
      exclude: function (i) { excluded[i] = true; },
      isExcluded: function (i) { return !!excluded[i]; },
      reset: function () { excluded = {}; b.winner = null; b.armed = false; }
    };
    return b;
  }

  /* Chiama onTick(delta) a ogni frame; stop() funziona anche se chiamato dentro onTick. */
  function createTicker(onTick, raf, caf) {
    var last = null, id = null;
    function loop(now) {
      var running = id;
      if (last !== null) onTick(now - last);
      if (id !== running) return;
      last = now;
      id = raf(loop);
    }
    return {
      start: function () { if (id === null) { last = null; id = raf(loop); } },
      stop: function () { if (id !== null) caf(id); id = null; }
    };
  }

  function formatTime(ms) {
    if (ms === Infinity) return '∞';
    var s = Math.max(0, Math.ceil(ms / 1000));
    var m = Math.floor(s / 60);
    s = s % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function warningFor(item) {
    if (item.answer_stated === false) return 'Risposta dedotta, non detta in puntata';
    if (item.confidence === 'bassa') return 'Trascrizione incerta';
    if (item.confidence === 'media') return 'Trascrizione da verificare';
    return null;
  }

  return {
    normalize: normalize, levenshtein: levenshtein, matchAnswer: matchAnswer,
    shuffle: shuffle, pick: pick, createBuzzer: createBuzzer, createTicker: createTicker,
    formatTime: formatTime, warningFor: warningFor
  };
});
