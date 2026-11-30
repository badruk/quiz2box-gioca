/* Quiz2Box classico: pagina di gioco. */
(function () {
  var Q = window.Q2B, ui = Q.ui, Z = Q.quiz2box, el = ui.el;
  var DATA = window.Q2B_DATA.quiz2box;
  var app = document.getElementById('app');
  var cleanup = [];

  ui.rulesPanel(document.getElementById('rules'),
    '<ul>' +
    '<li>Si pescano tre categorie: lo sfidante sceglie quella su cui si gioca.</li>' +
    '<li>Cinque domande. Risposta giusta: 1 punto. Risposta parziale (negli elenchi o nelle domande in due parti): mezzo punto, e l\'avversario può completare per l\'altro mezzo.</li>' +
    '<li>Ci si prenota con il proprio tasto solo dopo che il conduttore ha finito di leggere; poi si hanno 3 secondi per rispondere. Se si sbaglia, può rispondere l\'altro.</li>' +
    '<li>Non vale cercare le risposte su internet.</li>' +
    '<li>In caso di parità si va allo spareggio: vince chi risponde giusto per primo.</li>' +
    '</ul>');

  function reset() {
    cleanup.forEach(function (f) { f(); });
    cleanup = [];
  }

  function start() {
    reset();
    document.body.classList.remove('host');
    ui.chooseMode(app, function (mode) { if (mode === 'solo') soloPick(); else hostSetup(); });
  }

  function catSource(c) {
    return ui.episodeLabel(c.episode) + ' del ' + ui.formatDate(c.date);
  }

  function categoryChoice(title, hint, cats, onPick) {
    ui.clear(app).appendChild(el('div', {}, [
      el('h2', { text: title }),
      hint ? el('p', { class: 'muted', text: hint }) : null,
      el('div', { class: 'mode-choice' }, cats.map(function (c) {
        return el('button', { class: 'btn big', onclick: function () { onPick(c); } }, [
          el('strong', { text: c.name }), el('span', { text: catSource(c) })]);
      }))
    ]));
  }

  function answerBlock(q) {
    if (q.answer == null) return el('p', { class: 'answer hidden-answer', text: 'Risposta non detta in puntata' });
    var parts = [el('p', { class: 'answer', text: q.answer })];
    if (q.answer_items && q.answer_items.length > 1) {
      parts.push(el('ul', {}, q.answer_items.map(function (a) { return el('li', { text: a }); })));
    }
    if (q.hints && q.hints.length) parts.push(el('p', { class: 'muted', text: 'Aiuti dati in puntata: ' + q.hints.join('; ') }));
    return el('div', {}, parts);
  }

  /* ---------- Da solo ---------- */
  function soloPick() {
    reset();
    categoryChoice('Scegli la categoria', 'Tre categorie pescate a caso fra le ' + DATA.categories.length + '.',
      Z.drawCategories(DATA.categories, 3), soloPlay);
  }

  function soloPlay(category) {
    var playable = category.questions.filter(function (q) { return q.answer != null; });
    var m = Z.createMatch({ id: category.id, name: category.name, questions: playable }, 1);
    function render() {
      if (m.finished) return soloEnd();
      var q = Z.current(m);
      var reveal = el('div', {});
      var input = el('input', { type: 'text', autocomplete: 'off', 'aria-label': 'La tua risposta (facoltativa)', placeholder: 'La tua risposta (facoltativa)' });
      var form = el('form', { class: 'answer-form' }, [input, el('button', { class: 'btn primary', type: 'submit', text: 'Mostra risposta' })]);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        form.remove();
        var guessed = input.value.trim();
        var auto = guessed && Q.matchAnswer(guessed, q.answer);
        ui.clear(reveal).appendChild(el('div', {}, [
          guessed ? el('p', { class: 'muted', text: 'Hai risposto: ' + guessed + (auto ? ' (sembra giusta)' : '') }) : null,
          answerBlock(q),
          ui.notesToggle(q),
          el('p', { text: 'Quanti punti ti dai?' }),
          el('div', { class: 'btn-row' }, [
            el('button', { class: 'btn right', text: '1 punto', onclick: function () { give(1); } }),
            el('button', { class: 'btn pass', text: 'Mezzo punto', onclick: function () { give(0.5); } }),
            el('button', { class: 'btn wrong', text: 'Zero', onclick: function () { give(0); } })
          ])
        ]));
      });
      ui.clear(app).appendChild(el('div', {}, [
        el('h2', { text: category.name }),
        el('p', { class: 'muted', text: 'Domanda ' + (m.qIndex + 1) + ' di ' + playable.length + ', punti ' + String(m.scores[0]).replace('.', ',') }),
        el('div', { class: 'card' }, [el('p', { class: 'question', text: q.question }), ui.sourceLine(q), form, reveal])
      ]));
      input.focus();
    }
    function give(p) {
      Z.award(m, 0, p);
      ui.beep(p > 0 ? 'right' : 'wrong');
      Z.next(m);
      render();
    }
    function soloEnd() {
      ui.beep('end');
      ui.clear(app).appendChild(el('div', {}, [
        el('h2', { text: String(m.scores[0]).replace('.', ',') + ' punti su ' + playable.length }),
        el('p', { class: 'muted', text: category.name + ', ' + catSource(category).toLowerCase() }),
        el('div', { class: 'btn-row' }, [
          el('button', { class: 'btn primary', text: 'Altre categorie', onclick: soloPick }),
          el('button', { class: 'btn ghost', text: 'Cambia modalità', onclick: start })
        ])
      ]));
    }
    render();
  }

  /* ---------- Con conduttore ---------- */
  function hostSetup() {
    reset();
    document.body.classList.add('host');
    ui.setupPlayers(app, { count: 2, labels: ['Sfidante', 'Campione'], withKeys: true, defaultKeys: ['a', 'l'], submitLabel: 'Pesca le categorie' }, function (players) {
      var three = Z.drawCategories(DATA.categories, 3);
      categoryChoice(players[0].name + ', scegli la categoria', 'Le altre due restano fuori.', three, function (c) {
        hostMatch(players, c, three);
      });
    });
  }

  /* Una domanda con prenotazione; opts.partial abilita il mezzo punto. Restituisce quando la domanda si chiude. */
  function hostQuestion(players, m, opts, onClosed) {
    reset();
    var q = Z.current(m);
    var buzzer = Q.createBuzzer(players.length);
    var countdownId = null;
    var status = el('div', { class: 'buzz-status', 'aria-live': 'assertive' });
    var actions = el('div', { class: 'btn-row' });
    var sb;

    function stopCountdown() { if (countdownId) clearInterval(countdownId); countdownId = null; }
    cleanup.push(stopCountdown);

    function waiting() {
      stopCountdown();
      sb.highlight(null);
      if (buzzer.armed) {
        status.textContent = 'Prenotazioni aperte';
        ui.clear(actions).appendChild(el('span', {}, players.map(function (p, i) {
          return buzzer.isExcluded(i) ? null : el('button', { class: 'btn ghost', text: 'Risponde ' + p.name + ' (a voce)', onclick: function () { if (buzzer.press(i)) booked(i); } });
        }).concat([el('button', { class: 'btn ghost', text: 'Nessuno risponde', onclick: close.bind(null, true) })])));
      } else {
        status.textContent = 'Leggi la domanda, poi apri le prenotazioni';
        ui.clear(actions).appendChild(el('button', { class: 'btn primary', text: 'Domanda letta (spazio)', onclick: openBuzz }));
      }
    }

    function openBuzz() { if (!buzzer.armed && buzzer.winner === null) { buzzer.arm(); waiting(); } }

    function booked(i) {
      ui.beep('buzz');
      sb.highlight(i);
      var left = 3;
      status.textContent = players[i].name + ' risponde: ' + left;
      countdownId = setInterval(function () {
        left--;
        if (left > 0) { status.textContent = players[i].name + ' risponde: ' + left; ui.beep('tick'); }
        else { stopCountdown(); status.textContent = players[i].name + ': tempo scaduto'; }
      }, 1000);
      ui.clear(actions).appendChild(el('span', {}, [
        el('button', { class: 'btn right', text: 'Giusta', onclick: function () { judge(i, 'right'); } }),
        opts.partial ? el('button', { class: 'btn pass', text: 'Parziale', onclick: function () { judge(i, 'partial'); } }) : null,
        el('button', { class: 'btn wrong', text: 'Sbagliata', onclick: function () { judge(i, 'wrong'); } })
      ]));
    }

    function judge(i, outcome) {
      stopCountdown();
      Z.answer(m, i, outcome);
      ui.beep(outcome === 'wrong' ? 'wrong' : 'right');
      sb.render(m.scores);
      if (m.closed) return close(false);
      buzzer.exclude(i);
      buzzer.arm();
      waiting();
    }

    function close(skipped) {
      if (skipped) Z.skip(m);
      stopCountdown();
      buzzer.disarm();
      sb.highlight(null);
      status.textContent = 'Domanda chiusa';
      ui.clear(actions).appendChild(el('button', { class: 'btn primary', text: opts.nextLabel || 'Prossima domanda', onclick: onClosed }));
      reveal.hidden = false;
    }

    var reveal = el('div', { hidden: true }, [ui.notesToggle(q)]);
    ui.clear(app);
    app.appendChild(el('p', { class: 'muted', text: opts.title }));
    sb = ui.scoreboard(app, players, {
      step: 0.5,
      onAdjust: function (i, d) { m.scores[i] = Math.max(0, m.scores[i] + d); sb.render(m.scores); }
    });
    sb.render(m.scores);
    app.appendChild(el('div', { class: 'card' }, [
      el('p', { class: 'question', text: q.question }),
      ui.sourceLine(q),
      el('div', { class: 'host-only' }, [el('div', { class: 'label', text: 'Risposta (solo conduttore)' }), answerBlock(q)]),
      reveal,
      status,
      actions
    ]));
    cleanup.push(ui.listenKeys(players, function (i) { if (buzzer.press(i)) booked(i); }));
    function space(ev) {
      /* Lo spazio apre le prenotazioni anche se il focus è su un pulsante (es. il + del tabellone). */
      var t = ev.target;
      if (ev.key === ' ' && (t === document.body || t.tagName === 'BUTTON')) { ev.preventDefault(); openBuzz(); }
    }
    document.addEventListener('keydown', space);
    cleanup.push(function () { document.removeEventListener('keydown', space); });
    waiting();
  }

  function hostMatch(players, category, drawn) {
    var m = Z.createMatch(category, 2);
    function step() {
      if (m.finished) return verdict();
      hostQuestion(players, m, { partial: true, title: category.name + ', domanda ' + (m.qIndex + 1) + ' di 5' }, function () { Z.next(m); step(); });
    }
    function verdict() {
      reset();
      var w = Z.winner(m);
      ui.beep('end');
      ui.clear(app).appendChild(el('div', {}, [
        el('h2', { text: w === null ? 'Parità: si va allo spareggio' : 'Vince ' + players[w].name }),
        el('p', { text: players.map(function (p, i) { return p.name + ' ' + String(m.scores[i]).replace('.', ','); }).join(', ') }),
        el('div', { class: 'btn-row' }, [
          w === null ? el('button', { class: 'btn primary', text: 'Spareggio', onclick: function () { tiebreak(players, drawn); } }) : null,
          el('button', { class: w === null ? 'btn ghost' : 'btn primary', text: 'Nuova sfida', onclick: hostSetup }),
          el('button', { class: 'btn ghost', text: 'Cambia modalità', onclick: start })
        ])
      ]));
    }
    step();
  }

  function tiebreak(players, drawn) {
    var played = drawn.map(function (c) { return c.id; });
    var pool = Q.shuffle(DATA.reserve).concat(Q.shuffle([].concat.apply([], DATA.categories
      .filter(function (c) { return played.indexOf(c.id) < 0; })
      .map(function (c) { return c.questions; }))))
      .filter(function (q) { return q.answer != null; });
    var m = Z.createMatch({ id: 'spareggio', name: 'Spareggio', questions: pool }, 2);
    function step() {
      var w = m.scores[0] !== m.scores[1] ? Z.winner(m) : null;
      if (w !== null || m.finished) {
        reset();
        ui.beep('end');
        ui.clear(app).appendChild(el('div', {}, [
          el('h2', { text: w !== null ? 'Vince lo spareggio ' + players[w].name : 'Domande finite: decidete voi' }),
          el('div', { class: 'btn-row' }, [el('button', { class: 'btn primary', text: 'Nuova sfida', onclick: hostSetup })])
        ]));
        return;
      }
      hostQuestion(players, m, { partial: false, title: 'Spareggio: chi risponde giusto per primo vince', nextLabel: 'Avanti' }, function () { Z.next(m); step(); });
    }
    step();
  }

  start();
})();
