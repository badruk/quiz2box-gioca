/* Archivio: consultazione di tutto il database di domande e risposte. */
(function () {
  var Q = window.Q2B, ui = Q.ui, el = ui.el;
  var DATA = window.Q2B_DATA.archivio;
  var PAGE = 40;
  var $ = function (id) { return document.getElementById(id); };
  var input = $('q'), gameSel = $('game'), orderSel = $('order'), show = $('show');
  var list = $('list'), count = $('count'), more = $('more');
  var shown = 0, current = [];

  /* Testo su cui cercare, calcolato una volta sola. */
  DATA.items.forEach(function (it) {
    it._text = Q.normalize([it.question, it.answer, it.category, (it.answer_items || []).join(' '),
      (it.options || []).join(' '), (it.hints || []).join(' '), it.clues ? JSON.stringify(it.clues) : '',
      DATA.games[it.game]].join(' '));
  });

  var counts = {};
  DATA.items.forEach(function (it) { counts[it.game] = (counts[it.game] || 0) + 1; });
  var games = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
  gameSel.appendChild(el('option', { value: '', text: 'Tutti (' + DATA.items.length + ')' }));
  games.forEach(function (g) { gameSel.appendChild(el('option', { value: g, text: DATA.games[g] + ' (' + counts[g] + ')' })); });

  var params = new URLSearchParams(location.search);
  if (params.get('gioco') && counts[params.get('gioco')]) gameSel.value = params.get('gioco');
  if (params.get('q')) input.value = params.get('q');

  function compagni(c) { return c.map(function (p) { return [].concat(p).join(' e '); }); }

  function cluesBlock(c) {
    var rows = [['Partite', c.partite], ['Compagni', c.compagni && compagni(c.compagni)], ['Parole', c.parole]];
    return el('dl', { class: 'arch-clues' }, rows.filter(function (r) { return r[1] && r[1].length; }).map(function (r) {
      return el('div', {}, [el('dt', { text: r[0] }), el('dd', { text: r[1].join(' · ') })]);
    }));
  }

  function card(it) {
    var meta = [DATA.games[it.game]];
    if (it.category && it.game !== 'giocatore_misterioso') meta.push(it.category);
    var answerParts = [
      el('p', { class: 'arch-answer-text', text: it.answer == null ? 'Risposta non detta in puntata' : it.answer }),
      it.answer_items && it.answer_items.length > 1 ? el('ul', { class: 'arch-items' }, it.answer_items.map(function (a) { return el('li', { text: a }); })) : null,
      it.nationality ? el('p', { class: 'muted', text: 'Nazionale: ' + it.nationality }) : null,
      it.hints && it.hints.length ? el('p', { class: 'muted', text: 'Detto in puntata: ' + it.hints.join('; ') }) : null
    ];
    var answer = el('div', { class: 'arch-answer' }, answerParts);
    var c = el('article', { class: 'card arch-card' }, [
      el('p', { class: 'arch-meta' }, [
        it.letter ? el('span', { class: 'arch-letter', text: it.letter }) : null,
        el('span', { text: meta.join(' · ') })]),
      el('p', { class: 'arch-question', text: it.question }),
      it.options && it.options.length ? el('p', { class: 'muted', text: 'Opzioni: ' + it.options.join(' / ') }) : null,
      it.clues ? cluesBlock(it.clues) : null,
      el('button', { class: 'btn tiny ghost arch-reveal', type: 'button', text: 'Risposta', onclick: function () { c.classList.toggle('open'); } }),
      answer,
      ui.sourceLine(it)
    ]);
    return c;
  }

  function apply() {
    var words = Q.normalize(input.value).split(' ').filter(Boolean);
    var g = gameSel.value;
    current = DATA.items.filter(function (it) {
      if (g && it.game !== g) return false;
      return words.every(function (w) { return it._text.indexOf(w) !== -1; });
    });
    if (orderSel.value === 'new') current = current.slice().reverse();
    count.textContent = current.length === 1 ? '1 domanda' : current.length + ' domande';
    ui.clear(list);
    shown = 0;
    page();
    var p = new URLSearchParams();
    if (g) p.set('gioco', g);
    if (input.value.trim()) p.set('q', input.value.trim());
    history.replaceState(null, '', p.toString() ? '?' + p : location.pathname);
  }

  function page() {
    current.slice(shown, shown + PAGE).forEach(function (it) { list.appendChild(card(it)); });
    shown = Math.min(shown + PAGE, current.length);
    more.hidden = shown >= current.length;
  }

  var timer = null;
  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(apply, 150); });
  gameSel.addEventListener('change', apply);
  orderSel.addEventListener('change', apply);
  show.addEventListener('change', function () { document.body.classList.toggle('hide-answers', !show.checked); });
  $('filters').addEventListener('submit', function (ev) { ev.preventDefault(); apply(); });
  more.addEventListener('click', page);

  document.body.classList.toggle('hide-answers', !show.checked);
  apply();
})();
