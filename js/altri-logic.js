/* Altri giochi: un motore unico che si adatta al tipo di domanda. Punteggio uniforme: max 1 a domanda. */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.Q2B = Object.assign(root.Q2B || {}, { altri: m });
})(this, function () {
  var LIST_TYPES = ['elenco', 'piu_parti', 'ordinamento'];

  function kindOf(q) {
    if (typeof q.correct === 'number') return 'choice';
    if (q.type === 'altro') return 'show';
    if (LIST_TYPES.indexOf(q.type) >= 0 && q.answer_items && q.answer_items.length > 1) return 'list';
    return 'text';
  }

  function createMatch(format, nPlayers) {
    var scores = [];
    for (var i = 0; i < nPlayers; i++) scores.push(0);
    var maxSolo = format.questions.filter(function (q) { return kindOf(q) !== 'show'; }).length;
    return { format: format, qIndex: 0, scores: scores, closed: false, finished: format.questions.length === 0, maxSolo: maxSolo };
  }

  function current(m) { return m.finished ? null : m.format.questions[m.qIndex]; }

  function award(m, player, points) {
    if (m.closed || m.finished) return;
    m.scores[player] += points;
    m.closed = true;
  }

  function adjust(m, player, delta) { m.scores[player] = Math.max(0, m.scores[player] + delta); }

  function close(m) { m.closed = true; }

  function next(m) {
    m.qIndex++;
    m.closed = false;
    if (m.qIndex >= m.format.questions.length) m.finished = true;
  }

  function choicePoints(q, idx) { return idx === q.correct ? 1 : 0; }

  function listPoints(checked, total) { return total > 0 ? Math.round(checked / total * 2) / 2 : 0; }

  function ranking(m) {
    return m.scores.map(function (s, i) { return { player: i, score: s }; })
      .sort(function (a, b) { return b.score - a.score || a.player - b.player; });
  }

  return {
    kindOf: kindOf, createMatch: createMatch, current: current, award: award, adjust: adjust, close: close,
    next: next, choicePoints: choicePoints, listPoints: listPoints, ranking: ranking
  };
});
