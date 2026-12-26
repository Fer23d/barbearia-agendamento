/* Roteamento por hash: #/cliente (link da bio) e #/painel/<aba>. */
window.App = (function () {
  const TABS = [
    { key: 'agenda', label: 'Agenda', icon: 'calendar', view: AgendaView },
    { key: 'financeiro', label: 'Financeiro', icon: 'wallet', view: FinanceView },
    { key: 'clientes', label: 'Clientes', icon: 'users', view: ClientsView },
    { key: 'config', label: 'Ajustes', icon: 'sliders', view: SettingsView }
  ];
  const THEME_KEY = 'barbearia.theme';

  function route() {
    const [area, tab] = location.hash.replace(/^#\/?/, '').split('/');
    if (area !== 'painel') return { panel: false, page: PagesView.has(area) ? area : null };
    return { panel: true, tab: TABS.find((t) => t.key === tab) || TABS[0] };
  }

  let theme = 'dark'; // preferência do painel; a página do cliente é sempre escura
  const isDark = () => theme === 'dark';

  function setTheme(next) {
    theme = next;
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* preferência só não persiste */ }
  }

  function render() {
    const r = route();
    const shop = Store.get().settings.shopName || 'Barbearia';
    document.title = shop + (r.panel ? ' · Painel' : ' · Agendamento');
    document.body.dataset.area = r.panel ? 'panel' : 'client';
    document.documentElement.dataset.theme = r.panel ? theme : 'dark';

    document.getElementById('topbar').innerHTML =
      '<a class="brand" href="#/cliente" data-action="client.home">' + U.esc(shop) + '</a>' +
      '<nav class="segmented" aria-label="Alternar visão">' +
        '<a href="#/cliente" aria-pressed="' + !r.panel + '">Cliente</a>' +
        '<a href="#/painel/agenda" aria-pressed="' + r.panel + '">Barbeiro</a></nav>' +
      (!r.panel && CartView.count() ? '<a class="btn compact cart-link" href="#/carrinho" aria-label="Carrinho">' + icon('cart') + '<span class="wide-only">Carrinho</span> ' + CartView.count() + '</a>' : '') +
      (r.panel ? '<button class="icon-btn" data-action="app.theme" aria-label="' + (isDark() ? 'Usar tema claro' : 'Usar tema escuro') + '">' + icon(isDark() ? 'sun' : 'moon') + '</button>' : '');

    const page = r.panel ? r.tab.view.render() : r.page ? PagesView.render(r.page) : ClientView.render();
    if (r.page) document.body.dataset.step = 'page';
    document.getElementById('view').innerHTML = page.html;
    document.getElementById('dock').innerHTML = (page.dock || '') + (r.panel
      ? '<nav class="bottomnav" aria-label="Painel">' + TABS.map((t) =>
          '<a href="#/painel/' + t.key + '"' + (t === r.tab ? ' aria-current="page"' : '') + '>' + icon(t.icon) + '<span>' + t.label + '</span></a>').join('') + '</nav>'
      : '');
  }

  UI.on('app.theme', () => { setTheme(isDark() ? 'light' : 'dark'); render(); });

  window.addEventListener('hashchange', () => { UI.closeSheet(); render(); window.scrollTo(0, 0); });

  // Outra aba gravou dados (ex.: cliente agendou enquanto o painel estava aberto).
  window.addEventListener('storage', (e) => {
    if (e.key !== Store.KEY) return;
    Store.reload();
    UI.closeSheet(); // o que o modal mostrava pode não existir mais
    render();
  });

  let saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch (e) { /* sem armazenamento */ }
  setTheme(saved || 'dark');

  return { render };
})();

App.render();
