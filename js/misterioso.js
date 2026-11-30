/* Giocatore misterioso: pagina di gioco. */
(function () {
  var Q = window.Q2B, ui = Q.ui, M = Q.misterioso, el = ui.el;
  var DATA = window.Q2B_DATA.misterioso;
  var app = document.getElementById('app');
  var N_MANCHE = 3;
  var CLUE = {
    partite: { button: 'Una partita', cut: 'dimezza', title: 'Partite' },
    compagni: { button: 'Due compagni', cut: 'toglie un quarto', title: 'Compagni' },
    parole: { button: 'Una parola', cut: 'toglie un terzo', title: 'Parole' }
  };
  var timers = [];

  ui.rulesPanel(document.getElementById('rules'),
    '<ul>' +
    '<li>Bisogna indovinare un calciatore. All\'inizio si sanno solo la zona (il continente della sua nazionale) e il decennio in cui ha dato il meglio.</li>' +
    '<li>Si dice un nome. Se è sbagliato: <strong>fuoco</strong> se la nazionalità è giusta, <strong>acqua</strong> se è sbagliata.</li>' +
    '<li>Indizi: le partite, le coppie di compagni di squadra, le parole che Google associa al giocatore.</li>' +
    '<li>Indovinarlo vale 100 punti. Ogni partita dimezza il valore, ogni parola toglie un terzo, ogni coppia di compagni un quarto; non si scende sotto 3.</li>' +
    '<li>Da solo: per ogni nome scegli anche la nazionalità di quel giocatore. Ogni nome sbagliato ti fa scoprire un indizio a scelta; finiti gli indizi resta un ultimo tentativo.</li>' +
    '<li>Con conduttore: tre giocatori misteriosi. Inizia lo sfidante, poi ci si alterna con 5 secondi per dire un nome; l\'ultima manche la inizia chi è in svantaggio. Gli indizi scoperti valgono per tutti e due.</li>' +
    '</ul>');

  function stopTimers() { timers.forEach(clearInterval); timers = []; }

  function start() {
    stopTimers();
    document.body.classList.remove('host');
    ui.chooseMode(app, function (mode) { if (mode === 'solo') solo(); else hostSetup(); });
  }

  function compagniText(c) { return c.join(' e '); }
  function clueText(kind, item) { return kind === 'compagni' ? compagniText(item) : item; }

  function board(manche) {
    var p = manche.player;
    var cols = M.KINDS.map(function (k) {
      var shown = p[k].slice(0, manche.revealed[k]);
      return el('div', { class: 'clue-col' }, [
        el('h3', { text: CLUE[k].title }),
        shown.length ? el('ul', { class: 'plain' }, shown.map(function (it) { return el('li', { text: clueText(k, it) }); }))
          : el('p', { class: 'muted', text: p[k].length ? 'Nessuna scoperta (' + p[k].length + ' disponibili)' : 'Nessuna in questa manche' })
      ]);
    });
    return el('div', {}, [
      el('div', { class: 'mystery-head' }, [
        el('div', {}, [
          el('p', { class: 'mystery-zone', text: p.zona + ', ' + p.decennio }),
          p.zona_note ? el('p', { class: 'warning-line' }, [el('span', { class: 'warning', text: 'Zona: ' + p.zona_note })]) : null
        ]),
        el('div', { class: 'mystery-value' }, [el('span', { class: 'muted', text: 'vale' }), el('strong', { text: String(M.value(manche)) })])
      ]),
      el('div', { class: 'clue-board' }, cols)
    ]);
  }

  function clueButtons(manche, onReveal) {
    var a = M.available(manche);
    return el('div', { class: 'btn-row' }, M.KINDS.map(function (k) {
      return el('button', { class: 'btn', disabled: !a[k], title: 'Il valore ' + CLUE[k].cut, onclick: function () { onReveal(k); } }, [
        CLUE[k].button + ' (' + CLUE[k].cut + ')']);
    }));
  }

  function revealAll(manche, outcomeText) {
    var p = manche.player;
    var rest = M.KINDS.map(function (k) {
      var hidden = p[k].slice(manche.revealed[k]);
      return hidden.length ? el('p', {}, [el('strong', { text: CLUE[k].title + ' non scoperte: ' }), hidden.map(function (it) { return clueText(k, it); }).join('; ')]) : null;
    });
    return el('div', { class: 'card' }, [
      el('p', { class: 'verdict ' + (manche.status === 'won' ? 'ok' : 'ko'), text: outcomeText }),
      el('p', { class: 'answer', text: p.answer }),
      el('p', { class: 'muted', text: 'Nazionale: ' + p.nationality }),
      el('div', {}, rest),
      p.hints && p.hints.length ? el('p', { class: 'muted', text: 'Detto in puntata: ' + p.hints.join('; ') }) : null,
      ui.sourceLine(p),
      ui.notesToggle(p)
    ]);
  }

  /* ---------- Da solo ---------- */
  function solo() {
    var players = M.drawPlayers(DATA.players, N_MANCHE);
    var total = 0, idx = 0;
    function manche() {
      if (idx >= players.length) return end();
      var m = M.createManche(players[idx]);
      var feedback = el('div', { 'aria-live': 'polite' });
      var lastVerdict = null;
      function render() {
        if (m.status !== 'playing') return closeManche();
        var name = el('input', { type: 'text', autocomplete: 'off', 'aria-label': 'Nome del giocatore', placeholder: 'Nome del giocatore' });
        var nat = el('select', { 'aria-label': 'Nazionalità del giocatore che dici' }, [el('option', { value: '', text: 'Nazionalità di chi dici…' })]
          .concat(DATA.countries.map(function (c) { return el('option', { value: c, text: c }); })));
        var form = el('form', { class: 'answer-form' }, [name, nat, el('button', { class: 'btn primary', type: 'submit', text: 'Prova' })]);
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          if (!name.value.trim()) { name.focus(); return; }
          if (!nat.value) { nat.focus(); return; }
          var out = M.guessSolo(m, name.value, nat.value);
          lastVerdict = { name: name.value.trim(), out: out };
          ui.beep(out === 'giusto' ? 'right' : out === 'fuoco' ? 'buzz' : 'wrong');
          render();
        });
        ui.clear(feedback);
        if (lastVerdict && lastVerdict.out !== 'giusto') {
          feedback.appendChild(el('p', { class: 'verdict ' + (lastVerdict.out === 'fuoco' ? 'fuoco' : 'ko'),
            text: lastVerdict.name + ': ' + (lastVerdict.out === 'fuoco' ? 'fuoco! La nazionalità è giusta.' : 'acqua.') }));
        }
        var tried = m.guesses.length ? el('p', { class: 'muted', text: 'Già provati: ' + m.guesses.map(function (g) { return g.name + ' (' + g.outcome + ')'; }).join(', ') }) : null;
        var lastTry = !M.anyAvailable(m) ? el('p', { class: 'muted', text: 'Indizi finiti: questo è l\'ultimo tentativo.' }) : null;
        ui.clear(app).appendChild(el('div', {}, [
          el('p', { class: 'muted', text: 'Giocatore ' + (idx + 1) + ' di ' + players.length + ', punti ' + total }),
          board(m),
          feedback,
          m.mustReveal ? el('div', {}, [el('p', { text: 'Sbagliato: scegli un indizio per continuare.' }), clueButtons(m, function (k) { M.reveal(m, k); render(); })])
            : el('div', {}, [form, lastTry, el('div', { class: 'btn-row' }, [el('button', { class: 'btn ghost', text: 'Mi arrendo', onclick: function () { m.status = 'lost'; render(); } })])]),
          tried
        ]));
        if (!m.mustReveal) name.focus();
      }
      function closeManche() {
        var pts = m.status === 'won' ? M.value(m) : 0;
        total += pts;
        ui.beep(m.status === 'won' ? 'right' : 'end');
        ui.clear(app).appendChild(el('div', {}, [
          revealAll(m, m.status === 'won' ? 'Giusto! +' + pts + ' punti' : 'Non indovinato'),
          el('div', { class: 'btn-row' }, [el('button', { class: 'btn primary', text: idx + 1 < players.length ? 'Prossimo giocatore' : 'Vedi il totale', onclick: function () { idx++; manche(); } })])
        ]));
      }
      render();
    }
    function end() {
      ui.beep('end');
      ui.clear(app).appendChild(el('div', {}, [
        el('h2', { text: total + ' punti' }),
        el('p', { class: 'muted', text: 'Su ' + players.length + ' giocatori misteriosi (massimo ' + players.length * 100 + ').' }),
        el('div', { class: 'btn-row' }, [
          el('button', { class: 'btn primary', text: 'Altri tre giocatori', onclick: solo }),
          el('button', { class: 'btn ghost', text: 'Cambia modalità', onclick: start })
        ])
      ]));
    }
    manche();
  }

  /* ---------- Con conduttore ---------- */
  function hostSetup() {
    stopTimers();
    document.body.classList.add('host');
    ui.setupPlayers(app, { count: 2, labels: ['Sfidante', 'Campione'], submitLabel: 'Pesca i giocatori' }, function (players) {
      hostGame(players, M.drawPlayers(DATA.players, N_MANCHE));
    });
  }

  function hostGame(players, mysteries) {
    var scores = [0, 0], idx = 0;
    function manche() {
      stopTimers();
      if (idx >= mysteries.length) return end();
      var m = M.createManche(mysteries[idx]);
      var turn = M.startingPlayer(idx, mysteries.length, scores);
      var secret = true;
      function render() {
        stopTimers();
        if (m.status !== 'playing') return closeManche();
        var count = el('span', { class: 'countdown', 'aria-live': 'polite', text: '5' });
        var left = 5;
        timers.push(setInterval(function () {
          left--;
          if (left > 0) { count.textContent = String(left); ui.beep('tick'); }
          else { count.textContent = 'Tempo!'; ui.beep('wrong'); stopTimers(); }
        }, 1000));
        ui.clear(app);
        app.appendChild(el('p', { class: 'muted', text: 'Giocatore misterioso ' + (idx + 1) + ' di ' + mysteries.length }));
        var sb = ui.scoreboard(app, players, { step: 1, onAdjust: function (i, d) { scores[i] = Math.max(0, scores[i] + d); sb.render(scores); } });
        sb.render(scores);
        sb.highlight(turn);
        var secretBox = el('div', { class: 'host-only' }, [
          el('div', { class: 'label' }, ['Solo conduttore ', el('button', { class: 'btn tiny ghost', text: secret ? 'Nascondi' : 'Mostra', onclick: function () { secret = !secret; render(); } })]),
          secret ? el('div', {}, [el('div', { class: 'answer', text: m.player.answer }), el('div', { class: 'muted', text: 'Nazionale: ' + m.player.nationality })]) : null
        ]);
        app.appendChild(el('div', {}, [
          board(m),
          el('div', { class: 'card' }, [
            el('div', { class: 'turn-line' }, [el('h3', { text: 'Tocca a ' + players[turn].name }), count]),
            secretBox,
            el('div', { class: 'btn-row' }, [
              el('button', { class: 'btn right', text: 'Giusto', onclick: function () { M.hostMark(m, 'giusto'); scores[turn] += M.value(m); render(); } }),
              el('button', { class: 'btn pass', text: 'Fuoco', onclick: function () { M.hostMark(m, 'fuoco'); ui.beep('buzz'); turn = 1 - turn; render(); } }),
              el('button', { class: 'btn wrong', text: 'Acqua', onclick: function () { M.hostMark(m, 'acqua'); ui.beep('wrong'); turn = 1 - turn; render(); } }),
              el('button', { class: 'btn ghost', text: 'Rivela', onclick: function () { M.hostMark(m, 'rivela'); render(); } })
            ]),
            el('p', { class: 'muted', text: 'Indizio chiesto da chi ha appena tentato:' }),
            clueButtons(m, function (k) { M.reveal(m, k); render(); }),
            ui.sourceLine(m.player)
          ])
        ]));
      }
      function closeManche() {
        stopTimers();
        var winner = m.status === 'won' ? turn : null;
        ui.beep(winner !== null ? 'right' : 'end');
        ui.clear(app);
        var sb = ui.scoreboard(app, players);
        sb.render(scores);
        app.appendChild(revealAll(m, winner !== null ? players[winner].name + ' indovina: +' + M.value(m) + ' punti' : 'Nessuno l\'ha indovinato'));
        app.appendChild(el('div', { class: 'btn-row' }, [el('button', { class: 'btn primary', text: idx + 1 < mysteries.length ? 'Prossimo giocatore misterioso' : 'Classifica finale', onclick: function () { idx++; manche(); } })]));
      }
      render();
    }
    function end() {
      ui.beep('end');
      var w = scores[0] === scores[1] ? null : (scores[0] > scores[1] ? 0 : 1);
      ui.clear(app).appendChild(el('div', {}, [
        el('h2', { text: w === null ? 'Parità' : 'Vince ' + players[w].name }),
        el('p', { text: players[0].name + ' ' + scores[0] + ', ' + players[1].name + ' ' + scores[1] }),
        el('div', { class: 'btn-row' }, [
          el('button', { class: 'btn primary', text: 'Nuova sfida', onclick: hostSetup }),
          el('button', { class: 'btn ghost', text: 'Cambia modalità', onclick: start })
        ])
      ]));
    }
    manche();
  }

  start();
})();
