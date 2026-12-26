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
          : '<p class="empty">Nenhuma despesa lançada no período.</p>') + '</section></div>' +
        ordersSection() + salesSection(),
      dock: '<div class="fab-wrap"><button class="btn primary block" data-action="finance.add">' + icon('plus') + 'Lançar despesa</button></div>'
    };
  }

  const orderTotal = (o) => U.sum(o.items, (i) => i.price * i.qty);
  const shortText = (items) => Store.shortages(items).map((s) => 'Vai faltar ' + s.missing + ' de ' + U.esc(s.name) + ' (pedido ' + s.want + ', estoque ' + s.have + ')').join('. ');

  function ordersSection() {
    const orders = Store.get().orders;
    if (!orders.length) return '';
    return '<div class="section-head"><h2>Pedidos aguardando pagamento · ' + orders.length + '</h2></div><div class="list">' + orders.map((o) => {
      const short = shortText(o.items);
      return '<div class="order"><div class="row"><div class="grow"><div class="title">' + U.esc(o.name) + '</div>' +
        '<div class="muted small">' + U.shortDate(o.date) + ' · ' + U.esc(o.phone) + '</div>' +
        '<div class="small">' + o.items.map((i) => i.qty + 'x ' + U.esc(i.name)).join(', ') + '</div></div>' +
        '<strong class="num">' + U.money(orderTotal(o)) + '</strong></div>' +
        (short ? '<p class="error">' + short + '.</p>' : '') +
        '<div class="row"><button class="btn compact" data-action="finance.payOrder" data-id="' + o.id + '"' + (short ? ' disabled' : '') + '>Confirmar pagamento</button>' +
        '<button class="btn compact" data-action="finance.cancelOrder" data-id="' + o.id + '">Cancelar pedido</button></div></div>';
    }).join('') + '</div>';
  }

  UI.on('finance.payOrder', (el) => {
    const id = el.dataset.id;
    UI.openSheet('Como foi pago?', () => Object.keys(AgendaView.PAYMENTS).map((k) =>
      '<button class="btn block" data-action="finance.confirmOrder" data-id="' + id + '" data-method="' + k + '">' + AgendaView.PAYMENTS[k] + '</button>').join(''));
  });
  UI.on('finance.confirmOrder', (el) => {
    const ok = Store.payOrder(el.dataset.id, el.dataset.method);
    UI.closeSheet();
    App.render();
    UI.toast(ok ? 'Pago. Estoque atualizado.' : 'Não há estoque suficiente.');
  });
  UI.on('finance.cancelOrder', (el) => {
    if (!UI.confirmTap(el, 'Toque de novo para cancelar')) return;
    Store.removeOrder(el.dataset.id);
    App.render();
  });

  function salesSection() {
    const sales = Store.productSales().filter((s) => inPeriod(s.date)).sort((a, b) => b.date.localeCompare(a.date));
    return '<div class="section-head"><h2>Vendas de produtos · <span class="num">' + U.money(U.sum(sales, (s) => s.price * s.qty)) + '</span></h2>' +
      '<button class="btn compact" data-action="finance.sell">' + icon('plus') + 'Registrar venda</button></div>' +
      (sales.length ? '<div class="list">' + sales.map((s) =>
        '<div class="item"><div class="grow"><div class="title">' + (s.qty > 1 ? s.qty + 'x ' : '') + U.esc(s.name) + '</div>' +
        '<div class="muted small">' + U.shortDate(s.date) + ' · ' + AgendaView.PAYMENTS[s.method] + ' · ' + U.esc(s.client || 'Balcão') + '</div></div>' +
        '<span class="num">' + U.money(s.price * s.qty) + '</span>' +
        (s.id ? '<button class="icon-btn" data-action="finance.removeSale" data-id="' + s.id + '" aria-label="Excluir venda">' + icon('trash') + '</button>' : '') + '</div>').join('') + '</div>'
        : '<p class="empty">Nenhum produto vendido no período.</p>');
  }

  let sale = null; // venda de balcão sendo registrada
  function saleBody() {
    const chosen = Store.product(sale.productId);
    return '<form class="stack" data-submit="finance.saveSale" novalidate style="gap:16px">' +
      '<div class="field"><span class="label">Produto</span><div class="chips">' + Store.get().products.filter((p) => p.active).map((p) =>
        '<button type="button" class="chip" aria-pressed="' + (p.id === sale.productId) + '" data-action="finance.saleProduct" data-id="' + p.id + '">' + U.esc(p.name) + '</button>').join('') + '</div></div>' +
      UI.field('Quantidade', 'qty', sale.qty, 'type="number" min="1" step="1" inputmode="numeric" data-input="finance.saleField"') +
      '<div class="field"><span class="label">Pagamento</span><div class="chips">' + Object.keys(AgendaView.PAYMENTS).map((k) =>
        '<button type="button" class="chip" aria-pressed="' + (k === sale.method) + '" data-action="finance.saleMethod" data-value="' + k + '">' + AgendaView.PAYMENTS[k] + '</button>').join('') + '</div></div>' +
      (sale.error ? '<p class="error" role="alert">' + sale.error + '</p>' : '') +
      '<button class="btn primary block">Salvar venda' + (chosen ? ' · ' + U.money(chosen.price) + ' cada' : '') + '</button></form>';
  }
  UI.on('finance.sell', () => { sale = { productId: null, qty: 1, method: 'pix', error: '' }; UI.openSheet('Venda de produto', saleBody); });
  UI.on('finance.saleProduct', (el) => { sale.productId = el.dataset.id; UI.refreshSheet(); });
  UI.on('finance.saleMethod', (el) => { sale.method = el.dataset.value; UI.refreshSheet(); });
  UI.on('finance.saleField', (el) => { sale[el.name] = el.value; });
  UI.on('finance.saveSale', () => {
    const p = Store.product(sale.productId);
    const qty = Math.floor(Number(sale.qty));
    if (!p || !(qty >= 1)) { sale.error = 'Escolha o produto e a quantidade.'; return UI.refreshSheet(); }
    const short = Store.shortages([{ id: p.id, qty }])[0];
    if (short) { sale.error = 'Temos ' + short.have + ' em estoque. Faltam ' + short.missing + '.'; return UI.refreshSheet(); }
    Store.addSale({ date: U.today(), productId: p.id, name: p.name, price: p.price, qty, method: sale.method });
    UI.closeSheet();
    App.render();
    UI.toast('Venda registrada');
  });
  UI.on('finance.removeSale', (el) => {
    if (!UI.confirmTap(el, icon('check'))) return UI.toast('Toque de novo para excluir');
    Store.removeSale(el.dataset.id);
    App.render();
  });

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
