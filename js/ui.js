/* Pezzi di interfaccia comuni a tutte le pagine di gioco (solo browser). */
(function (root) {
  var Q2B = root.Q2B = root.Q2B || {};

  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'class') e.className = attrs[k];
      else if (k === 'text') e.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k]);
    });
    [].concat(children || []).forEach(function (c) {
      if (c == null) return;
      e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return e;
  }

  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); return node; }

  function chooseMode(container, onPick) {
    clear(container).appendChild(el('div', { class: 'mode-choice' }, [
      el('button', { class: 'btn big', onclick: function () { onPick('solo'); } }, [
        el('strong', { text: 'Da solo' }), el('span', { text: 'Rispondi tu, la pagina corregge.' })]),
      el('button', { class: 'btn big', onclick: function () { onPick('host'); } }, [
        el('strong', { text: 'Con conduttore' }), el('span', { text: 'Uno legge dallo schermo, gli altri giocano.' })])
    ]));
  }

  function setupPlayers(container, opts, onDone) {
    var keys = opts.defaultKeys || ['a', 'l', 'g', 'h'];
    var rows = [];
    var form = el('form', { class: 'players-form' });
    for (var i = 0; i < opts.count; i++) {
      var name = el('input', { type: 'text', value: opts.labels[i], 'aria-label': 'Nome ' + opts.labels[i], required: true });
      var key = opts.withKeys ? el('input', { type: 'text', maxlength: 1, value: keys[i], class: 'key-input', 'aria-label': 'Tasto per prenotarsi' }) : null;
      rows.push({ name: name, key: key });
      form.appendChild(el('label', { class: 'player-row magnet-' + i }, [
        el('span', { class: 'role', text: opts.labels[i] }), name,
        key ? el('span', { class: 'key-label', text: 'tasto' }) : null, key]));
    }
    form.appendChild(el('button', { class: 'btn primary', type: 'submit', text: opts.submitLabel || 'Inizia' }));
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      onDone(rows.map(function (r) {
        return { name: r.name.value.trim() || 'Giocatore', key: r.key ? r.key.value.toLowerCase() : null };
      }));
    });
    clear(container).appendChild(form);
    rows[0].name.focus();
  }

  /* Il punteggio vero sta nel gioco: il tabellone lo mostra e segnala le correzioni a mano. */
  function scoreboard(container, players, opts) {
    opts = opts || {};
    var step = opts.step || 1;
    var cells = players.map(function (p, i) {
      var pts = el('span', { class: 'pts', text: '0' });
      var row = el('div', { class: 'score magnet-' + i }, [
        el('span', { class: 'name', text: p.name }),
        p.key ? el('kbd', { text: p.key.toUpperCase() }) : null,
        pts,
        opts.onAdjust ? el('span', { class: 'adjust' }, [
          el('button', { class: 'btn tiny', 'aria-label': 'Togli punti a ' + p.name, text: '−', onclick: function () { opts.onAdjust(i, -step); } }),
          el('button', { class: 'btn tiny', 'aria-label': 'Aggiungi punti a ' + p.name, text: '+', onclick: function () { opts.onAdjust(i, step); } })
        ]) : null
      ]);
      return { row: row, pts: pts };
    });
    var box = el('div', { class: 'scoreboard' }, cells.map(function (c) { return c.row; }));
    container.appendChild(box);
    return {
      el: box,
      set: function (i, v) { cells[i].pts.textContent = String(v).replace('.', ','); },
      highlight: function (i) {
        cells.forEach(function (c, j) { c.row.classList.toggle('active', j === i); });
      },
      render: function (scores) { scores.forEach(function (v, i) { cells[i].pts.textContent = String(v).replace('.', ','); }); }
    };
  }

  function listenKeys(players, onPress) {
    function h(ev) {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat) return;
      var t = ev.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      var k = (ev.key || '').toLowerCase();
      for (var i = 0; i < players.length; i++) {
        if (players[i].key && players[i].key === k) { ev.preventDefault(); onPress(i); return; }
      }
    }
    document.addEventListener('keydown', h);
    return function () { document.removeEventListener('keydown', h); };
  }

  var audio = null;
  var TONES = {
    buzz: [[660, 0.12], [880, 0.18]],
    right: [[523, 0.1], [784, 0.2]],
    wrong: [[200, 0.35]],
    tick: [[1000, 0.05]],
    end: [[784, 0.15], [523, 0.15], [392, 0.4]]
  };
  function beep(kind) {
    try {
      audio = audio || new (root.AudioContext || root.webkitAudioContext)();
      var t = audio.currentTime;
      (TONES[kind] || TONES.tick).forEach(function (n) {
        var o = audio.createOscillator(), g = audio.createGain();
        o.type = kind === 'wrong' ? 'sawtooth' : 'square';
        o.frequency.value = n[0];
        g.gain.setValueAtTime(0.08, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + n[1]);
        o.connect(g); g.connect(audio.destination);
        o.start(t); o.stop(t + n[1]);
        t += n[1];
      });
    } catch (e) { /* audio non disponibile: si gioca in silenzio */ }
  }

  function formatDate(iso) {
    var p = String(iso || '').split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : (iso || '');
  }

  function episodeLabel(ep) {
    var m = /^ep0*(\d+)$/.exec(ep || '');
    if (m) return 'Puntata ' + m[1];
    if (/^special/.test(ep || '')) return 'Speciale';
    return ep || '';
  }

  function sourceLine(item) {
    var parts = [episodeLabel(item.episode) + ' del ' + formatDate(item.date)];
    if (item.author) parts.push('di ' + item.author);
    var w = Q2B.warningFor(item);
    return el('p', { class: 'source' }, [parts.join(', '), w ? el('span', { class: 'warning', text: w }) : null]);
  }

  function notesToggle(item) {
    if (!item.notes) return el('span');
    var body = el('p', { class: 'notes', hidden: true, text: item.notes });
    var btn = el('button', { class: 'btn tiny ghost', 'aria-expanded': 'false', text: 'Note sulla trascrizione', onclick: function () {
      body.hidden = !body.hidden; btn.setAttribute('aria-expanded', String(!body.hidden));
    } });
    return el('div', { class: 'notes-box' }, [btn, body]);
  }

  function rulesPanel(container, html) {
    var d = el('details', { class: 'rules' }, [el('summary', { text: 'Come si gioca' })]);
    var body = el('div', { class: 'rules-body' });
    body.innerHTML = html;
    d.appendChild(body);
    container.appendChild(d);
    return d;
  }

  function ticker(onTick) {
    return Q2B.createTicker(onTick, root.requestAnimationFrame.bind(root), root.cancelAnimationFrame.bind(root));
  }

  Q2B.ui = {
    el: el, clear: clear, chooseMode: chooseMode, setupPlayers: setupPlayers, scoreboard: scoreboard,
    listenKeys: listenKeys, beep: beep, sourceLine: sourceLine, notesToggle: notesToggle,
    rulesPanel: rulesPanel, ticker: ticker, formatDate: formatDate, episodeLabel: episodeLabel
  };
})(this);
