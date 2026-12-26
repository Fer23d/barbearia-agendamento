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

  return { on, openSheet, refreshSheet, closeSheet, toast, confirmTap, field };
})();
