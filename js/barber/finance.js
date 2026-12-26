/* Painel · Faturamento, despesas e lucro líquido (dia ou mês). */
window.FinanceView = (function () {
  const CATEGORIES = ['Lâminas', 'Produtos', 'Aluguel', 'Contas', 'Outros'];
  let mode = 'month';
  let ref = U.today();
  let form = null;
  let section = 'summary';

  const sections = () => '<div class="tabs" role="tablist" style="margin-bottom:16px">' +
    [['summary', 'Resumo'], ['reports', 'Relatórios']].map(([key, label]) =>
      '<button role="tab" aria-selected="' + (key === section) + '" data-action="finance.section" data-value="' + key + '">' + label + '</button>').join('') +
    '</div>';

  const inPeriod = (date) => mode === 'day' ? date === ref : date.slice(0, 7) === ref.slice(0, 7);

  function move(n) {
    if (mode === 'day') { ref = U.addDays(ref, n); return; }
    const d = U.fromISO(ref);
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    ref = U.toISO(d);
  }

  function periodLabel() {
    if (mode === 'day') return ref === U.today() ? 'Hoje, ' + U.shortDate(ref) : U.longDate(ref);
    const d = U.fromISO(ref);
    const month = U.MONTHS[d.getMonth()];
    return month[0].toUpperCase() + month.slice(1) + ' de ' + d.getFullYear();
  }

  function render() {
    if (section === 'reports') {
      return { html: '<div class="page-head"><h1>Financeiro</h1></div>' + sections() + ReportsView.render(), dock: '' };
    }
    const entries = Store.revenueEntries().filter((e) => inPeriod(e.date));
    const expenses = Store.get().expenses.filter((e) => inPeriod(e.date)).sort((a, b) => b.date.localeCompare(a.date));
    const revenue = U.sum(entries, (e) => e.amount);
    const spent = U.sum(expenses, (e) => e.amount);
    const methods = Object.keys(AgendaView.PAYMENTS).map((k) => ({
      label: AgendaView.PAYMENTS[k], value: U.sum(entries.filter((e) => e.method === k), (e) => e.amount)
    }));

    return {
      html:
        '<div class="page-head"><h1>Financeiro</h1><div class="segmented">' +
          '<button aria-pressed="' + (mode === 'day') + '" data-action="finance.mode" data-mode="day">Dia</button>' +
          '<button aria-pressed="' + (mode === 'month') + '" data-action="finance.mode" data-mode="month">Mês</button></div></div>' +
        sections() +
        '<div class="row" style="margin-bottom:12px">' +
          '<button class="icon-btn" data-action="finance.move" data-n="-1" aria-label="Período anterior">' + icon('left') + '</button>' +
          '<strong class="grow" style="text-align:center">' + periodLabel() + '</strong>' +
          '<button class="icon-btn" data-action="finance.move" data-n="1" aria-label="Próximo período">' + icon('right') + '</button></div>' +
        '<div class="stats">' +
          '<div class="stat wide"><p>Lucro líquido</p><strong class="num">' + U.money(revenue - spent) + '</strong></div>' +
          '<div class="stat first"><p>Faturamento</p><strong class="num">' + U.money(revenue) + '</strong></div>' +
          '<div class="stat last"><p>Despesas</p><strong class="num">' + U.money(spent) + '</strong></div>' +
        '</div>' +
        '<div class="cols"><section><h2>Recebido por forma de pagamento</h2><div class="list">' + methods.map((m) =>
          '<div class="item" style="min-height:44px"><span class="grow">' + m.label + '</span><span class="num">' + U.money(m.value) + '</span></div>').join('') + '</div></section>' +
        '<section><h2>Despesas</h2>' +
        (expenses.length ? '<div class="list">' + expenses.map((e) =>
          '<div class="item"><div class="grow"><div class="title">' + U.esc(e.desc) + '</div><div class="muted small">' + U.shortDate(e.date) + ' · ' + U.esc(e.category) + '</div></div>' +
          '<span class="num">' + U.money(e.amount) + '</span>' +
          '<button class="icon-btn" data-action="finance.remove" data-id="' + e.id + '" aria-label="Excluir despesa">' + icon('trash') + '</button></div>').join('') + '</div>'
          : '<p class="empty">Nenhuma despesa lançada no período.</p>') + '</section></div>',
      dock: '<div class="fab-wrap"><button class="btn primary block" data-action="finance.add">' + icon('plus') + 'Lançar despesa</button></div>'
    };
  }

  function formBody() {
    return '<form class="stack" data-submit="finance.save" novalidate style="gap:16px">' +
      UI.field('Valor (R$)', 'amount', form.amount, 'inputmode="decimal" placeholder="0,00" data-input="finance.field"') +
      '<div class="field"><span class="label">Categoria</span><div class="chips">' + CATEGORIES.map((c) =>
        '<button type="button" class="chip" aria-pressed="' + (c === form.category) + '" data-action="finance.category" data-value="' + c + '">' + c + '</button>').join('') + '</div></div>' +
      UI.field('Descrição (opcional)', 'desc', form.desc, 'data-input="finance.field"') +
      UI.field('Data', 'date', form.date, 'type="date" data-input="finance.field"') +
      (form.error ? '<p class="error" role="alert">' + form.error + '</p>' : '') +
      '<button class="btn primary block">Salvar despesa</button></form>';
  }

  UI.on('finance.section', (el) => { section = el.dataset.value; App.render(); });
  UI.on('finance.mode', (el) => { mode = el.dataset.mode; ref = U.today(); App.render(); });
  UI.on('finance.move', (el) => { move(Number(el.dataset.n)); App.render(); });
  UI.on('finance.add', () => {
    form = { amount: '', category: CATEGORIES[0], desc: '', date: U.today(), error: '' };
    UI.openSheet('Nova despesa', formBody);
  });
  UI.on('finance.field', (el) => { form[el.name] = el.value; });
  UI.on('finance.category', (el) => { form.category = el.dataset.value; UI.refreshSheet(); });
  UI.on('finance.save', () => {
    // Aceita "1.234,56", "32,9" e "32.9".
    const raw = form.amount.trim();
    const amount = Number(raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw);
    if (!(amount > 0) || !form.date) {
      form.error = 'Informe um valor maior que zero e a data.';
      return UI.refreshSheet();
    }
    Store.addExpense({ amount: Math.round(amount * 100) / 100, category: form.category, desc: form.desc.trim() || form.category, date: form.date });
    UI.closeSheet();
    App.render();
    UI.toast('Despesa lançada');
  });
  UI.on('finance.remove', (el) => {
    if (!UI.confirmTap(el, icon('check'))) return UI.toast('Toque de novo para excluir');
    Store.removeExpense(el.dataset.id);
    App.render();
  });

  return { render };
})();
