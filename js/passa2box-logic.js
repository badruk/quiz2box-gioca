/* Passa2Box: ruota di 21 lettere, 3 minuti, passaparola, stop alla Z una sola volta. */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.Q2B = Object.assign(root.Q2B || {}, { passa2box: m });
})(this, function () {
  var LETTERS = 'ABCDEFGHILMNOPQRSTUVZ'.split('');

  function createRound(wheel, opts) {
    var limit = opts && opts.timeLimitMs !== undefined ? opts.timeLimitMs : 180000;
    var byLetter = {}, status = {};
    wheel.letters.forEach(function (l) { byLetter[l.letter] = l; });
    LETTERS.forEach(function (l) { status[l] = byLetter[l] ? 'pending' : 'void'; });
    var r = {
      wheel: wheel, byLetter: byLetter, status: status,
      queue: LETTERS.filter(function (l) { return status[l] === 'pending'; }),
      pos: 0, lap: 1, stoppedOnce: false, paused: false,
      elapsedMs: 0, timeLimitMs: limit, finished: false
    };
    if (!r.queue.length) r.finished = true;
    return r;
  }

  function current(r) {
    if (r.finished) return null;
    var l = r.queue[r.pos];
    return l ? r.byLetter[l] : null;
  }

  function advance(r) {
    r.pos++;
    if (r.pos < r.queue.length) return;
    var left = LETTERS.filter(function (l) { return r.status[l] === 'pending'; });
    if (!left.length) { r.finished = true; return; }
    r.queue = left;
    r.pos = 0;
    r.lap++;
    if (!r.stoppedOnce) { r.stoppedOnce = true; r.paused = true; }
  }

  function mark(r, outcome) {
    var l = current(r);
    if (!l || r.paused) return;
    if (outcome === 'right' || outcome === 'wrong') r.status[l.letter] = outcome;
    advance(r);
  }

  function voidCurrent(r) {
    var l = current(r);
    if (!l || r.paused) return;
    r.status[l.letter] = 'void';
    advance(r);
  }

  function resume(r) { r.paused = false; }

  function tick(r, deltaMs) {
    if (r.paused || r.finished) return;
    r.elapsedMs += deltaMs;
    if (r.elapsedMs >= r.timeLimitMs) { r.elapsedMs = r.timeLimitMs; r.finished = true; }
  }

  function result(r) {
    var right = 0, wrong = 0;
    LETTERS.forEach(function (l) {
      if (r.status[l] === 'right') right++;
      if (r.status[l] === 'wrong') wrong++;
    });
    return { right: right, wrong: wrong, remainingMs: Math.max(0, r.timeLimitMs - r.elapsedMs) };
  }

  /* Secondi interi, arrotondati come li mostra il timer. */
  function seconds(ms) { return ms === Infinity ? Infinity : Math.ceil(ms / 1000); }

  function decideWinner(a, b) {
    if (a.right !== b.right) return a.right > b.right ? 0 : 1;
    var sa = seconds(a.remainingMs), sb = seconds(b.remainingMs);
    if (sa !== sb) return sa > sb ? 0 : 1;
    return null;
  }

  /* Rigori: tira prima a; si decide solo a tiri pari, primo a 3 con diritto di replica. */
  function shootoutWinner(a, b) {
    if (a.shots !== b.shots) return null;
    var aDone = a.right >= 3, bDone = b.right >= 3;
    if (aDone && !bDone) return 0;
    if (bDone && !aDone) return 1;
    if (aDone && bDone && a.right !== b.right) return a.right > b.right ? 0 : 1;
    return null;
  }

  return {
    LETTERS: LETTERS, createRound: createRound, current: current, mark: mark, voidCurrent: voidCurrent,
    resume: resume, tick: tick, result: result, decideWinner: decideWinner, shootoutWinner: shootoutWinner
  };
});
