/* Giocatore misterioso: valore da 100 a scalare con gli indizi, fuoco/acqua sulla nazionalità. */
(function (root, factory) {
  var core = typeof module === 'object' && module.exports ? require('./core.js') : root.Q2B;
  var m = factory(core);
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.Q2B = Object.assign(root.Q2B || {}, { misterioso: m });
})(this, function (core) {
  var KINDS = ['partite', 'compagni', 'parole'];
  var FACTOR = { partite: 1 / 2, parole: 2 / 3, compagni: 3 / 4 };

  function clueValue(c) {
    var v = 100;
    KINDS.forEach(function (k) { v *= Math.pow(FACTOR[k], c[k] || 0); });
    return Math.max(3, Math.round(v));
  }

  function createManche(player) {
    return { player: player, revealed: { partite: 0, parole: 0, compagni: 0 }, guesses: [], status: 'playing', mustReveal: false };
  }

  function available(m) {
    var a = {};
    KINDS.forEach(function (k) { a[k] = m.revealed[k] < (m.player[k] || []).length; });
    return a;
  }

  function anyAvailable(m) {
    var a = available(m);
    return KINDS.some(function (k) { return a[k]; });
  }

  function reveal(m, kind) {
    if (!available(m)[kind]) throw new Error('Indizio non disponibile: ' + kind);
    m.revealed[kind]++;
    m.mustReveal = false;
  }

  function value(m) { return clueValue(m.revealed); }

  function guessSolo(m, name, nationality) {
    if (m.status !== 'playing') throw new Error('Manche finita');
    if (m.mustReveal) throw new Error('Prima scegli un indizio');
    if (!core.normalize(name)) throw new Error('Scrivi un nome');
    var out;
    if (core.matchAnswer(name, m.player.answer, { lastNameOk: true })) out = 'giusto';
    else out = core.normalize(nationality) === core.normalize(m.player.nationality) ? 'fuoco' : 'acqua';
    m.guesses.push({ name: name, nationality: nationality, outcome: out });
    if (out === 'giusto') m.status = 'won';
    else if (anyAvailable(m)) m.mustReveal = true;
    else m.status = 'lost';
    return out;
  }

  function hostMark(m, outcome) {
    if (m.status !== 'playing') return;
    if (outcome === 'giusto') m.status = 'won';
    else if (outcome === 'rivela') m.status = 'lost';
    else m.guesses.push({ outcome: outcome });
  }

  /* Pesca n giocatori con nomi diversi (alcuni sono stati giocati in più puntate). */
  function drawPlayers(players, n, rng) {
    var seen = {}, out = [];
    core.shuffle(players, rng).forEach(function (p) {
      var k = core.normalize(p.answer);
      if (!seen[k] && out.length < n) { seen[k] = true; out.push(p); }
    });
    return out;
  }

  /* Inizia lo sfidante (0), poi si alterna; l'ultima manche la inizia chi è in svantaggio. */
  function startingPlayer(index, total, scores) {
    var alt = index % 2;
    if (index === total - 1 && total > 1 && scores[0] !== scores[1]) return scores[0] < scores[1] ? 0 : 1;
    return alt;
  }

  return {
    KINDS: KINDS, clueValue: clueValue, createManche: createManche, available: available,
    anyAvailable: anyAvailable, reveal: reveal, value: value, guessSolo: guessSolo,
    hostMark: hostMark, startingPlayer: startingPlayer, drawPlayers: drawPlayers
  };
});
