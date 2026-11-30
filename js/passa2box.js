/* Passa2Box: pagina di gioco. */
(function () {
  var Q = window.Q2B, ui = Q.ui, P = Q.passa2box, el = ui.el;
  var DATA = window.Q2B_DATA.passa2box;
  var app = document.getElementById('app');
  var stopKeys = null;

  ui.rulesPanel(document.getElementById('rules'),
    '<ul>' +
    '<li>Ogni ruota ha 21 lettere (dalla A alla Z senza J, K, W, X, Y): per ogni lettera una definizione, la risposta comincia con quella lettera.</li>' +
    '<li>Hai 3 minuti. Per ogni lettera rispondi oppure dici <strong>passaparola</strong>: la lettera torna al giro successivo.</li>' +
    '<li>Arrivati alla Z il tempo si ferma una volta sola; poi si continua a girare sulle lettere rimaste finché c\'è tempo.</li>' +
    '<li>Ogni risposta esatta vale 1 punto, gli errori 0. Vale la risposta prevista da chi ha scritto la ruota.</li>' +
    '<li>Con conduttore: lo sfidante sceglie fra Ruota 1 e Ruota 2 e gioca per primo. Vince chi fa più esatte; a parità chi ha avanzato più secondi; se ancora pari, rigori.</li>' +
    '<li>Rigori: senza tempo, una lettera a testa alternati; vince il primo che arriva a 3, con diritto di replica per chi tira per secondo.</li>' +
    '<li>Le lettere perse nelle trascrizioni compaiono già annullate.</li>' +
    '</ul>');

  function setKeys(handler) {
    if (stopKeys) stopKeys();
    stopKeys = null;
    if (!handler) return;
    function h(ev) {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat) return;
      var t = ev.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT')) return;
      if (handler((ev.key || '').toLowerCase())) ev.preventDefault();
    }
    document.addEventListener('keydown', h);
    stopKeys = function () { document.removeEventListener('keydown', h); };
  }

  function start() {
    setKeys(null);
    document.body.classList.remove('host');
    ui.chooseMode(app, function (mode) { if (mode === 'solo') soloPick(); else hostSetup(); });
  }

  function wheelLabel(w) {
    return w.name + ', ' + ui.episodeLabel(w.episode).toLowerCase() + ' del ' + ui.formatDate(w.date);
  }

  /* ---------- Da solo ---------- */
  function soloPick() {
    var noTime = el('input', { type: 'checkbox', id: 'notime' });
    var list = el('ul', { class: 'plain list-pick' }, DATA.wheels.map(function (w) {
      return el('li', {}, [el('button', { class: 'btn ghost', onclick: function () { go(w); } }, [
        wheelLabel(w) + (w.letters.length < 21 ? ' (' + w.letters.length + ' lettere)' : '')])]);
    }));
    function go(w) {
      play(w, { timeLimitMs: noTime.checked ? Infinity : 180000, mode: 'solo' }, function (round) {
        showSummary(round, null, function () { soloPick(); });
      });
    }
    ui.clear(app).appendChild(el('div', {}, [
      el('div', { class: 'btn-row' }, [
        el('button', { class: 'btn primary', text: 'Ruota a caso', onclick: function () { go(Q.pick(DATA.wheels, 1)[0]); } }),
        el('label', { class: 'muted' }, [noTime, ' Senza tempo'])
      ]),
      el('h3', { text: 'Oppure scegli una ruota' }),
      list
    ]));
  }

  /* ---------- Ruota (comune alle due modalità) ---------- */
  function ring(round) {
    var box = el('div', { class: 'ring', role: 'list', 'aria-label': 'Lettere della ruota' });
    P.LETTERS.forEach(function (l, i) {
      var a = (i / P.LETTERS.length) * 360;
      box.appendChild(el('span', {
        class: 'ring-letter', 'data-l': l, role: 'listitem',
        style: 'transform: rotate(' + a + 'deg) translateY(calc(var(--ring) / -2)) rotate(' + -a + 'deg)'
      }, [l]));
    });
    box.appendChild(el('div', { class: 'ring-center' }, [
      el('div', { class: 'timer', id: 'timer' }), el('div', { class: 'ring-current', id: 'ringcur' })]));
    return box;
  }

  function paintRing(round) {
    var cur = P.current(round);
    P.LETTERS.forEach(function (l) {
      var n = app.querySelector('.ring-letter[data-l="' + l + '"]');
      if (!n) return;
      n.className = 'ring-letter s-' + round.status[l] + (cur && cur.letter === l && !round.paused ? ' current' : '');
      n.setAttribute('aria-label', l + ': ' + ({ pending: 'da giocare', right: 'giusta', wrong: 'sbagliata', void: 'annullata' })[round.status[l]]);
    });
    var t = document.getElementById('timer');
    var rem = P.result(round).remainingMs;
    t.textContent = Q.formatTime(rem);
    t.classList.toggle('low', rem <= 20000);
    var rc = document.getElementById('ringcur');
    rc.textContent = 'Esatte ' + P.result(round).right;
  }

  /* opts: {timeLimitMs, mode: 'solo'|'host', player} ; onEnd(round) */
  function play(wheel, opts, onEnd) {
    var round = P.createRound(wheel, { timeLimitMs: opts.timeLimitMs });
    var host = opts.mode === 'host';
    var lastSec = null, started = false, ended = false, lastWrong = null;
    var timer = ui.ticker(function (d) {
      P.tick(round, d);
      var s = Math.ceil(P.result(round).remainingMs / 1000);
      if (s !== lastSec && s <= 5 && s > 0) ui.beep('tick');
      lastSec = s;
      paintRing(round);
      if (round.finished) finish();
    });
    var panel = el('div', { class: 'card', id: 'panel' });
    var feedback = el('div', { 'aria-live': 'polite' });
    ui.clear(app).appendChild(el('div', { class: 'p2b' }, [
      opts.player ? el('h2', { class: 'magnet-title', text: 'Gioca ' + opts.player }) : null,
      el('p', { class: 'muted', text: wheelLabel(wheel) }),
      el('div', { class: 'p2b-layout' }, [ring(round), el('div', { class: 'p2b-side' }, [panel, feedback])])
    ]));
    paintRing(round);

    function finish() {
      if (ended) return;
      ended = true;
      timer.stop();
      setKeys(null);
      ui.beep('end');
      onEnd(round);
    }

    function act(outcome) {
      if (round.paused || round.finished || !started) return;
      var l = P.current(round);
      if (outcome === 'void') P.voidCurrent(round); else P.mark(round, outcome);
      if (outcome === 'right') ui.beep('right');
      if (outcome === 'wrong') ui.beep('wrong');
      lastWrong = outcome === 'wrong' ? l : null;
      showFeedback(outcome, l);
      after();
    }

    function after() {
      paintRing(round);
      if (round.finished) return finish();
      if (round.paused) { timer.stop(); return renderPause(); }
      renderLetter();
    }

    function showFeedback(outcome, l) {
      ui.clear(feedback);
      if (host || outcome === 'pass' || outcome === 'void') return;
      if (outcome === 'right') {
        feedback.appendChild(el('p', { class: 'verdict ok', text: 'Giusta: ' + l.answer }));
      } else {
        feedback.appendChild(el('p', { class: 'verdict ko', text: 'Sbagliata: era ' + l.answer }));
        feedback.appendChild(el('button', { class: 'btn tiny ghost', text: 'L\'avevo detta giusta', onclick: function () {
          if (lastWrong && round.status[lastWrong.letter] === 'wrong') {
            round.status[lastWrong.letter] = 'right';
            lastWrong = null;
            ui.clear(feedback).appendChild(el('p', { class: 'verdict ok', text: 'Corretta: conta come giusta' }));
            paintRing(round);
          }
        } }));
      }
    }

    function renderStart() {
      ui.clear(panel).appendChild(el('div', {}, [
        el('p', { text: round.timeLimitMs === Infinity ? 'Si gioca senza tempo.' : 'Hai 3 minuti. Il tempo parte quando premi il pulsante.' }),
        el('button', { class: 'btn primary', text: 'Via!', onclick: function () { started = true; timer.start(); renderLetter(); } })
      ]));
    }

    function renderPause() {
      ui.clear(panel).appendChild(el('div', {}, [
        el('h3', { text: 'Fine del primo giro' }),
        el('p', { text: 'Tempo rimasto ' + Q.formatTime(P.result(round).remainingMs) + '. Si riparte dalle lettere passate, e il tempo non si ferma più.' }),
        el('button', { class: 'btn primary', text: 'Riprendi', onclick: function () { P.resume(round); timer.start(); after(); } })
      ]));
    }

    function renderLetter() {
      var l = P.current(round);
      var parts = [
        el('div', { class: 'letter-head' }, [el('span', { class: 'big-letter', text: l.letter }), el('span', { class: 'muted', text: 'Comincia con ' + l.letter })]),
        el('p', { class: 'question', text: l.question }),
        ui.sourceLine(l)
      ];
      if (host) {
        parts.push(el('div', { class: 'host-only' }, [el('div', { class: 'label', text: 'Risposta (solo conduttore)' }), el('div', { class: 'answer', text: l.answer })]));
        parts.push(el('div', { class: 'btn-row' }, [
          el('button', { class: 'btn right', text: 'Giusta (G)', onclick: function () { act('right'); } }),
          el('button', { class: 'btn wrong', text: 'Sbagliata (S)', onclick: function () { act('wrong'); } }),
          el('button', { class: 'btn pass', text: 'Passo (P)', onclick: function () { act('pass'); } }),
          el('button', { class: 'btn ghost', text: 'Annulla lettera', onclick: function () { act('void'); } })
        ]));
      } else {
        var input = el('input', { type: 'text', autocomplete: 'off', 'aria-label': 'Risposta', placeholder: 'Risposta (invio vuoto = passaparola)' });
        var form = el('form', { class: 'answer-form' }, [
          input,
          el('button', { class: 'btn primary', type: 'submit', text: 'Rispondi' }),
          el('button', { class: 'btn pass', type: 'button', text: 'Passaparola', onclick: function () { act('pass'); } })
        ]);
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          var g = input.value;
          if (!g.trim()) return act('pass');
          act(Q.matchAnswer(g, l.answer) ? 'right' : 'wrong');
        });
        parts.push(form);
      }
      ui.clear(panel).appendChild(el('div', {}, parts));
      var inp = panel.querySelector('input');
      if (inp) inp.focus();
    }

    if (host) setKeys(function (k) {
      if (k === 'g') { act('right'); return true; }
      if (k === 's') { act('wrong'); return true; }
      if (k === 'p') { act('pass'); return true; }
      return false;
    });
    renderStart();
  }

  function missedList(round) {
    var missed = P.LETTERS.filter(function (l) { return round.byLetter[l] && round.status[l] !== 'right'; });
    if (!missed.length) return el('p', { text: 'Tutte giuste!' });
    return el('ul', { class: 'plain missed' }, missed.map(function (l) {
      var it = round.byLetter[l];
      return el('li', { class: 'card' }, [
        el('div', { class: 'letter-head' }, [el('span', { class: 'big-letter s-' + round.status[l], text: l }),
          el('span', { class: 'muted', text: round.status[l] === 'wrong' ? 'sbagliata' : round.status[l] === 'void' ? 'annullata' : 'non data' })]),
        el('p', { text: it.question }),
        el('p', { class: 'answer', text: it.answer }),
        ui.sourceLine(it), ui.notesToggle(it)
      ]);
    }));
  }

  function showSummary(round, title, onAgain) {
    var r = P.result(round);
    ui.clear(app).appendChild(el('div', {}, [
      el('h2', { text: title || ('Esatte: ' + r.right + ' su ' + round.wheel.letters.length) }),
      el('p', { text: 'Sbagliate ' + r.wrong + (r.remainingMs === Infinity ? '' : ', tempo avanzato ' + Q.formatTime(r.remainingMs)) + '.' }),
      el('div', { class: 'btn-row' }, [
        el('button', { class: 'btn primary', text: 'Un\'altra ruota', onclick: onAgain }),
        el('button', { class: 'btn ghost', text: 'Cambia modalità', onclick: start })
      ]),
      el('h3', { text: 'Le risposte che sono mancate' }),
      missedList(round)
    ]));
  }

  /* ---------- Con conduttore ---------- */
  function hostSetup() {
    document.body.classList.add('host');
    ui.setupPlayers(app, { count: 2, labels: ['Sfidante', 'Campione'], submitLabel: 'Pesca le ruote' }, function (players) {
      var two = Q.pick(DATA.wheels, 2);
      ui.clear(app).appendChild(el('div', {}, [
        el('h2', { text: players[0].name + ', scegli la ruota' }),
        el('p', { class: 'muted', text: 'Lo sfidante sceglie e gioca per primo; il campione gioca l\'altra.' }),
        el('div', { class: 'btn-row' }, [0, 1].map(function (i) {
          return el('button', { class: 'btn big', onclick: function () { hostMatch(players, [two[i], two[1 - i]], two); } }, [
            el('strong', { text: 'Ruota ' + (i + 1) })]);
        }))
      ]));
    });
  }

  function hostMatch(players, wheels, used) {
    var results = [], rounds = [];
    function turn(i) {
      play(wheels[i], { timeLimitMs: 180000, mode: 'host', player: players[i].name }, function (round) {
        rounds[i] = round;
        results[i] = P.result(round);
        if (i === 0) {
          ui.clear(app).appendChild(el('div', {}, [
            el('h2', { text: players[0].name + ': ' + results[0].right + ' esatte' }),
            el('p', { text: 'Tempo avanzato ' + Q.formatTime(results[0].remainingMs) + '.' }),
            el('button', { class: 'btn primary', text: 'Tocca a ' + players[1].name, onclick: function () { turn(1); } })
          ]));
        } else {
          verdict();
        }
      });
    }
    function verdict() {
      var w = P.decideWinner(results[0], results[1]);
      var rows = [0, 1].map(function (i) {
        return el('li', {}, [players[i].name + ': ' + results[i].right + ' esatte, ' + results[i].wrong + ' sbagliate, ' + Q.formatTime(results[i].remainingMs) + ' avanzati']);
      });
      var box = el('div', {}, [
        el('h2', { text: w === null ? 'Parità perfetta: si va ai rigori' : 'Vince ' + players[w].name }),
        el('ul', {}, rows),
        el('div', { class: 'btn-row' }, [
          w === null ? el('button', { class: 'btn primary', text: 'Rigori', onclick: function () { shootout(players, used); } }) : null,
          el('button', { class: w === null ? 'btn ghost' : 'btn primary', text: 'Nuova sfida', onclick: hostSetup }),
          el('button', { class: 'btn ghost', text: 'Cambia modalità', onclick: start })
        ]),
        el('h3', { text: 'Ruota di ' + players[0].name + ': risposte mancate' }), missedList(rounds[0]),
        el('h3', { text: 'Ruota di ' + players[1].name + ': risposte mancate' }), missedList(rounds[1])
      ]);
      ui.clear(app).appendChild(box);
    }
    turn(0);
  }

  function shootout(players, used) {
    var usedIds = used.map(function (w) { return w.id; });
    var pool = Q.shuffle(DATA.shootout).concat(Q.shuffle([].concat.apply([], DATA.wheels
      .filter(function (w) { return usedIds.indexOf(w.id) < 0; })
      .map(function (w) { return w.letters; }))));
    var st = [{ right: 0, shots: 0 }, { right: 0, shots: 0 }];
    var k = 0;
    var sb;
    function next() {
      var winner = P.shootoutWinner(st[0], st[1]);
      if (winner !== null) {
        setKeys(null);
        ui.beep('end');
        ui.clear(app).appendChild(el('div', {}, [
          el('h2', { text: 'Vince ai rigori ' + players[winner].name }),
          el('p', { text: st[0].right + ' a ' + st[1].right }),
          el('div', { class: 'btn-row' }, [el('button', { class: 'btn primary', text: 'Nuova sfida', onclick: hostSetup })])
        ]));
        return;
      }
      if (k >= pool.length) {
        ui.clear(app).appendChild(el('p', { text: 'Definizioni finite: decidete voi (anche con il bambino bendato).' }));
        return;
      }
      var who = st[0].shots === st[1].shots ? 0 : 1;
      var l = pool[k++];
      ui.clear(app);
      sb = ui.scoreboard(app, players);
      sb.render([st[0].right, st[1].right]);
      sb.highlight(who);
      app.appendChild(el('div', { class: 'card' }, [
        el('h3', { text: 'Rigore per ' + players[who].name }),
        el('div', { class: 'letter-head' }, [el('span', { class: 'big-letter', text: l.letter }), el('span', { class: 'muted', text: 'Comincia con ' + l.letter })]),
        el('p', { class: 'question', text: l.question }),
        ui.sourceLine(l),
        el('div', { class: 'host-only' }, [el('div', { class: 'label', text: 'Risposta (solo conduttore)' }), el('div', { class: 'answer', text: l.answer })]),
        el('div', { class: 'btn-row' }, [
          el('button', { class: 'btn right', text: 'Giusta (G)', onclick: function () { shot(who, true); } }),
          el('button', { class: 'btn wrong', text: 'Sbagliata (S)', onclick: function () { shot(who, false); } })
        ])
      ]));
      setKeys(function (key) {
        if (key === 'g') { shot(who, true); return true; }
        if (key === 's') { shot(who, false); return true; }
        return false;
      });
    }
    function shot(who, ok) {
      st[who].shots++;
      if (ok) { st[who].right++; ui.beep('right'); } else ui.beep('wrong');
      next();
    }
    next();
  }

  start();
})();
