/*
 * Peças de interface compartilhadas e o despacho de eventos.
 * No HTML: data-action (clique), data-input, data-change e data-submit apontam para UI.on(nome, fn).
 */
window.UI = (function () {
  const handlers = {};
  const sheet = () => document.getElementById('sheet');
  let current = null; // modal aberto: { title, body }
  let toastTimer;

  const on = (name, fn) => { handlers[name] = fn; };

  ['click', 'input', 'change', 'submit'].forEach((type) => {
    const attr = type === 'click' ? 'action' : type;
    document.addEventListener(type, (event) => {
      const el = event.target.closest('[data-' + attr + ']');
      if (!el) return;
      if (type === 'submit') event.preventDefault();
      const fn = handlers[el.dataset[attr]];
      if (fn) fn(el, event);
    });
  });

  function paintSheet() {
    const el = sheet();
    const scroll = el.scrollTop;
    el.innerHTML =
      '<div class="sheet-head"><h1 id="sheet-title">' + U.esc(current.title) + '</h1>' +
      '<button type="button" class="icon-btn" data-action="sheet.close" aria-label="Fechar">' + icon('x') + '</button></div>' +
      '<div class="sheet-body">' + current.body() + '</div>';
    el.scrollTop = scroll;
  }

  function openSheet(title, body) {
    current = { title, body };
    paintSheet();
    if (!sheet().open) sheet().showModal();
    sheet().scrollTop = 0;
  }
  const refreshSheet = () => { if (current) paintSheet(); };
  function closeSheet() {
    current = null;
    if (sheet().open) sheet().close();
  }

  on('sheet.close', closeSheet);
  document.addEventListener('DOMContentLoaded', () => {
    sheet().addEventListener('close', () => { current = null; });
    sheet().addEventListener('click', (e) => { if (e.target === sheet()) closeSheet(); });
  });

  function toast(message) {
    const el = document.getElementById('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  /* Ação destrutiva pede um segundo toque no mesmo botão. */
  function confirmTap(el, label) {
    if (el.dataset.armed) return true;
    el.dataset.armed = '1';
    el.innerHTML = label;
    setTimeout(() => { if (el.isConnected) { delete el.dataset.armed; window.App.render(); refreshSheet(); } }, 4000);
    return false;
  }

  function field(label, name, value, attrs) {
    return '<div class="field"><label for="f-' + name + '">' + label + '</label>' +
      '<input id="f-' + name + '" name="' + name + '" value="' + U.esc(value) + '" ' + (attrs || '') + '></div>';
  }

  /**
   * Calendário mensal. month = 'YYYY-MM'; day(iso) devolve { disabled, dot }.
   * Os cliques disparam `${action}.day` (data-date) e `${action}.month` (data-n).
   */
  function calendar({ month, selected, action, day, min, max }) {
    const [year, m] = month.split('-').map(Number);
    const first = new Date(year, m - 1, 1, 12);
    const total = new Date(year, m, 0).getDate();
    const nav = (n, name, label, blocked) =>
      '<button type="button" class="icon-btn" data-action="' + action + '.month" data-n="' + n + '" aria-label="' + label + '"' + (blocked ? ' disabled' : '') + '>' + icon(name) + '</button>';
    let cells = '<span></span>'.repeat(first.getDay());
    for (let d = 1; d <= total; d++) {
      const iso = month + '-' + U.pad(d);
      const state = day(iso);
      cells += '<button type="button" class="cal-day num' + (iso === U.today() ? ' is-today' : '') + (state.dot ? ' has-dot' : '') + '"' +
        ' data-action="' + action + '.day" data-date="' + iso + '" aria-pressed="' + (iso === selected) + '"' +
        ' aria-label="' + U.longDate(iso) + '"' + (state.disabled ? ' disabled' : '') + '>' + d + '</button>';
    }
    const name = U.MONTHS[m - 1];
    return '<div class="cal"><div class="cal-head">' +
        nav(-1, 'left', 'Mês anterior', min && month <= min.slice(0, 7)) +
        '<strong>' + name[0].toUpperCase() + name.slice(1) + ' ' + year + '</strong>' +
        nav(1, 'right', 'Próximo mês', max && month >= max.slice(0, 7)) +
      '</div><div class="cal-grid">' + U.WEEKDAYS.map((w) => '<span class="cal-week">' + w + '</span>').join('') + cells + '</div></div>';
  }

  const shiftMonth = (month, n) => {
    const [y, m] = month.split('-').map(Number);
    return U.toISO(new Date(y, m - 1 + n, 1, 12)).slice(0, 7);
  };

  return { on, openSheet, refreshSheet, closeSheet, toast, confirmTap, field, calendar, shiftMonth };
})();
