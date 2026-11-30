/* Quiz2Box classico: 5 domande, 1 punto, mezzo punto per le risposte parziali. */
(function (root, factory) {
  var core = typeof module === 'object' && module.exports ? require('./core.js') : root.Q2B;
  var m = factory(core);
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.Q2B = Object.assign(root.Q2B || {}, { quiz2box: m });
})(this, function (core) {
  function drawCategories(categories, n, rng) {
    return core.pick(categories, n || 3, rng);
  }

  function createMatch(category, nPlayers) {
    var scores = [];
    for (var i = 0; i < nPlayers; i++) scores.push(0);
    return {
      category: category, nPlayers: nPlayers, qIndex: 0, scores: scores,
      attempted: [], partialBy: null, closed: false, finished: false
    };
  }

  function current(m) { return m.finished ? null : m.category.questions[m.qIndex]; }

  function answer(m, player, outcome) {
    if (m.closed || m.finished || m.attempted.indexOf(player) >= 0) return;
    m.attempted.push(player);
    if (m.partialBy !== null) {
      if (outcome === 'right' || outcome === 'partial') m.scores[player] += 0.5;
      m.closed = true;
      return;
    }
    if (outcome === 'right') { m.scores[player] += 1; m.closed = true; return; }
    if (outcome === 'partial') { m.scores[player] += 0.5; m.partialBy = player; }
    if (m.attempted.length >= m.nPlayers) m.closed = true;
  }

  /* Da solo: ci si assegna direttamente 1, 0,5 o 0. */
  function award(m, player, points) {
    if (m.closed || m.finished) return;
    m.scores[player] += points;
    m.closed = true;
  }

  function skip(m) { m.closed = true; }

  function next(m) {
    m.qIndex++;
    m.attempted = [];
    m.partialBy = null;
    m.closed = false;
    if (m.qIndex >= m.category.questions.length) m.finished = true;
  }

  function winner(m) {
    var best = Math.max.apply(null, m.scores);
    var who = [];
    m.scores.forEach(function (s, i) { if (s === best) who.push(i); });
    return who.length === 1 ? who[0] : null;
  }

  return {
    drawCategories: drawCategories, createMatch: createMatch, current: current, answer: answer,
    award: award, skip: skip, next: next, winner: winner
  };
});
