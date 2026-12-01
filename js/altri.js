/* Altri giochi: pagina di gioco per tutti i formati senza una pagina propria. */
(function () {
  var Q = window.Q2B, ui = Q.ui, A = Q.altri, el = ui.el;
  var DATA = window.Q2B_DATA.altri;
  var app = document.getElementById('app');
  var rules = document.getElementById('rules');
  var match = null;

  function num(v) { return String(v).replace('.', ','); }

  function pickFormat() {
    match = null;
    document.body.classList.remove('host');
    ui.clear(rules);
    ui.clear(app).appendChild(el('div', {}, [
      el('h2', { text: 'Scegli il gioco' }),
      el('p', { class: 'muted', text: DATA.formats.length + ' giochi fatti in puntata, ognuno con le sue domande.' }),
      el('ul', { class: 'plain list-pick format-pick' }, DATA.formats.map(function (f) {
        var n = f.questions.length;
        return el('li', {}, [el('button', { class: 'btn ghost', onclick: function () { chooseMode(f); } }, [
          el('strong', { text: f.name }), el('span', { class: 'muted', text: n === 1 ? '1 domanda' : n + ' domande' })])]);
      }))
    ]));
  }

  function rulesPanel(f) {
    ui.clear(rules);
    var body = el('div', { class: 'rules-body' }, [
      f.format ? el('p', { text: f.format }) : null,
      f.rules.length ? el('p', { class: 'muted', text: 'Le regole in puntata:' }) : null,
      f.rules.length ? el('ul', {}, f.rules.map(function (r) { return el('li', { text: r }); })) : null,
      el('p', { class: 'muted', text: 'Qui il punteggio è uguale per tutti i giochi: da soli fino a 1 punto a domanda; con il conduttore i punti li assegna lui.' })
    ]);
    rules.appendChild(el('details', { class: 'rules' }, [el('summary', { text: 'Come si gioca' }), body]));
  }

  function bar(f) {
    return el('div', { class: 'game-bar' }, [
      el('h2', { text: f.name }),
      el('button', { class: 'btn tiny ghost', text: 'Altro gioco', onclick: pickFormat })
    ]);
  }

  function chooseMode(f) {
    rulesPanel(f);
    ui.clear(app).appendChild(bar(f));
    var box = el('div');
    app.appendChild(box);
    ui.chooseMode(box, function (mode) { if (mode === 'solo') soloStart(f); else hostCount(f); });
  }

  function answerBlock(q, withItems) {
    var long = q.answer.length > 70;
    return el('div', {}, [
      el('p', { class: long ? 'answer-long' : 'answer', text: q.answer }),
      withItems && q.answer_items && q.answer_items.length > 1
        ? el('ol', { class: 'item-list' }, q.answer_items.map(function (a) { return el('li', { text: a }); })) : null,
      q.hints && q.hints.length ? el('p', { class: 'muted', text: 'Detto in puntata: ' + q.hints.join('; ') }) : null
    ]);
  }

  function progress(m) {
    return el('p', { class: 'muted', text: 'Domanda ' + (m.qIndex + 1) + ' di ' + m.format.questions.length });
  }

  /* ---------- Da solo ---------- */
  function soloStart(f) {
    document.body.classList.remove('host');
    match = A.createMatch(f, 1);
    soloQuestion();
  }

  function soloQuestion() {
    var m = match, f = m.format;
    if (m.finished) return soloEnd();
    var q = A.current(m), kind = A.kindOf(q);
    var area = el('div'), result = el('div');
    var nextBtn = el('button', { class: 'btn primary', text: m.qIndex + 1 < f.questions.length ? 'Avanti' : 'Vedi il risultato',
      onclick: function () { A.next(m); soloQuestion(); } });

    function done(extra) {
      ui.clear(result).appendChild(el('div', {}, [].concat(extra || [], [el('div', { class: 'btn-row' }, [nextBtn])])));
      nextBtn.focus();
    }

    if (kind === 'choice') {
      var buttons = q.options.map(function (o, i) {
        return el('button', { class: 'btn', text: o, onclick: function () {
          var pts = A.choicePoints(q, i);
          A.award(m, 0, pts);
          buttons.forEach(function (b, j) {
            b.disabled = true;
            if (j === q.correct) b.classList.add('right');
            else if (j === i) b.classList.add('wrong');
          });
          done([el('p', { class: 'verdict ' + (pts ? 'ok' : 'ko'), text: pts ? 'Giusto!' : 'Sbagliato' }), answerBlock(q, true)]);
        } });
      });
      area.appendChild(el('div', { class: 'btn-row options' }, buttons));
    } else if (kind === 'text') {
      var input = el('input', { type: 'text', 'aria-label': 'La tua risposta', autocomplete: 'off' });
      var form = el('form', { class: 'answer-form' }, [input,
        el('button', { class: 'btn primary', type: 'submit', text: 'Rispondi' })]);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var guess = input.value.trim();
        var auto = guess && Q.matchAnswer(guess, q.answer, { lastNameOk: true });
        ui.clear(area).appendChild(el('div', {}, [
          guess ? el('p', { class: 'muted', text: 'Hai risposto: ' + guess + (auto ? ' (sembra giusta)' : '') }) : null,
          answerBlock(q, true),
          el('p', { text: 'Quanti punti ti dai?' }),
          el('div', { class: 'btn-row' }, [[1, '1 punto', 'right'], [0.5, 'Mezzo punto', 'pass'], [0, 'Zero', 'wrong']].map(function (b) {
            return el('button', { class: 'btn ' + b[2], text: b[1], onclick: function () { A.award(m, 0, b[0]); A.next(m); soloQuestion(); } });
          }))
        ]));
      });
      area.appendChild(form);
      setTimeout(function () { input.focus(); }, 0);
    } else if (kind === 'list') {
      var ta = el('textarea', { rows: 3, 'aria-label': 'Quello che ricordi (facoltativo)', placeholder: 'Scrivi quello che ricordi (facoltativo)' });
      area.appendChild(el('div', { class: 'answer-form' }, [ta,
        el('button', { class: 'btn primary', text: 'Vedi la risposta', onclick: function () {
          var guess = ta.value.trim();
          var boxes = q.answer_items.map(function (a) { return el('input', { type: 'checkbox' }); });
          ui.clear(area).appendChild(el('div', {}, [
            guess ? el('p', { class: 'muted guess', text: 'Hai scritto: ' + guess }) : null,
            el('p', { text: 'Spunta le voci che avevi indovinato:' }),
            el('ul', { class: 'plain check-list' }, q.answer_items.map(function (a, i) {
              return el('li', {}, [el('label', {}, [boxes[i], ' ', a])]);
            })),
            q.answer.length > 70 || q.hints ? el('details', { class: 'more' }, [el('summary', { text: 'Risposta completa' }), answerBlock(q, false)]) : null,
            el('div', { class: 'btn-row' }, [el('button', { class: 'btn primary', text: 'Conferma', onclick: function () {
              var checked = boxes.filter(function (b) { return b.checked; }).length;
              var pts = A.listPoints(checked, boxes.length);
              A.award(m, 0, pts);
              boxes.forEach(function (b) { b.disabled = true; });
              this.remove();
              done([el('p', { class: 'verdict ' + (pts ? 'ok' : 'ko'), text: checked + ' su ' + boxes.length + ': ' + num(pts) + (pts === 1 ? ' punto' : ' punti') })]);
            } })])
          ]));
        } })]));
    } else {
      area.appendChild(el('div', { class: 'btn-row' }, [el('button', { class: 'btn primary', text: 'Mostra la risposta', onclick: function () {
        A.close(m);
        this.remove();
        done([el('p', { class: 'muted', text: 'Qui non c\'è una risposta giusta da controllare.' }), answerBlock(q, true)]);
      } })]));
    }

    ui.clear(app).appendChild(el('div', {}, [
      bar(f),
      el('p', { class: 'muted', text: 'Domanda ' + (m.qIndex + 1) + ' di ' + f.questions.length + ', punti ' + num(m.scores[0]) }),
      el('div', { class: 'card' }, [
        q.category ? el('p', { class: 'magnet-title', text: q.category }) : null,
        el('p', { class: 'question', text: q.question }),
        area,
        result,
        ui.sourceLine(q)
      ])
    ]));
  }

  function soloEnd() {
    var m = match;
    ui.clear(app).appendChild(el('div', {}, [
      bar(m.format),
      el('div', { class: 'card' }, [
        m.maxSolo ? el('p', { class: 'verdict ok', text: num(m.scores[0]) + ' su ' + m.maxSolo }) : el('p', { class: 'verdict', text: 'Fine del gioco' }),
        m.maxSolo && m.maxSolo < m.format.questions.length ? el('p', { class: 'muted', text: 'Le domande senza una risposta da controllare non contano.' }) : null,
        el('div', { class: 'btn-row' }, [
          el('button', { class: 'btn primary', text: 'Rigioca', onclick: function () { soloStart(m.format); } }),
          el('button', { class: 'btn', text: 'Altro gioco', onclick: pickFormat })
        ])
      ])
    ]));
  }

  /* ---------- Con conduttore ---------- */
  function hostCount(f) {
    ui.clear(app).appendChild(el('div', {}, [
      bar(f),
      el('p', { text: 'Quanti giocatori?' }),
      el('div', { class: 'btn-row' }, [1, 2, 3, 4].map(function (n) {
        return el('button', { class: 'btn', text: String(n), onclick: function () { hostSetup(f, n); } });
      }))
    ]));
  }

  function hostSetup(f, n) {
    var labels = [];
    for (var i = 0; i < n; i++) labels.push('Giocatore ' + (i + 1));
    ui.clear(app).appendChild(bar(f));
    var box = el('div');
    app.appendChild(box);
    ui.setupPlayers(box, { count: n, labels: labels, withKeys: false }, function (players) {
      document.body.classList.add('host');
      match = A.createMatch(f, players.length);
      match.players = players;
      hostQuestion();
    });
  }

  function hostQuestion() {
    var m = match, f = m.format;
    if (m.finished) return hostEnd();
    var q = A.current(m);
    ui.clear(app).appendChild(bar(f));
    app.appendChild(progress(m));
    var sb = ui.scoreboard(app, m.players, {
      step: 0.5,
      onAdjust: function (i, d) { A.adjust(m, i, d); sb.render(m.scores); }
    });
    sb.render(m.scores);
    var correct = typeof q.correct === 'number' ? q.options[q.correct] : null;
    app.appendChild(el('div', { class: 'card' }, [
      q.category ? el('p', { class: 'magnet-title', text: q.category }) : null,
      el('p', { class: 'question', text: q.question }),
      q.options && q.options.length ? el('ul', { class: 'host-options' }, q.options.map(function (o) { return el('li', { text: o }); })) : null,
      el('div', { class: 'host-only' }, [
        el('div', { class: 'label', text: 'Risposta (solo conduttore)' }),
        correct ? el('p', { class: 'muted', text: 'Opzione giusta: ' + correct }) : null,
        answerBlock(q, true)
      ]),
      ui.sourceLine(q),
      el('div', { class: 'btn-row' }, [el('button', { class: 'btn primary',
        text: m.qIndex + 1 < f.questions.length ? 'Prossima domanda' : 'Classifica finale',
        onclick: function () { A.next(m); hostQuestion(); } })])
    ]));
  }

  function hostEnd() {
    var m = match;
    ui.clear(app).appendChild(el('div', {}, [
      bar(m.format),
      el('h3', { text: 'Classifica' }),
      el('ol', { class: 'ranking' }, A.ranking(m).map(function (r) {
        return el('li', { text: m.players[r.player].name + ': ' + num(r.score) });
      })),
      el('div', { class: 'btn-row' }, [
        el('button', { class: 'btn primary', text: 'Rigioca', onclick: function () { hostSetup(m.format, m.players.length); } }),
        el('button', { class: 'btn', text: 'Altro gioco', onclick: pickFormat })
      ])
    ]));
  }

  pickFormat();
})();
