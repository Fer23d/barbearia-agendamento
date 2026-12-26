/* Painel · Relatórios: indicadores, evolução e detalhamento, com comparação entre períodos. */
window.ReportsView = (function () {
  const PRESETS = { '7d': '7 dias', '30d': '30 dias', month: 'Este mês', lastmonth: 'Mês passado', '90d': '90 dias', year: 'Este ano', custom: 'Personalizado' };
  const COMPARE = { prev: 'Período anterior', year: 'Um ano antes', custom: 'Outras datas', none: 'Não comparar' };
  const METRICS = {
    revenue: { label: 'Faturamento', format: U.money },
    profit: { label: 'Lucro', format: U.money },
    expenses: { label: 'Despesas', format: U.money },
    visits: { label: 'Atendimentos', format: (v) => String(v) },
    ticket: { label: 'Ticket médio', format: U.money },
    missRate: { label: 'Faltas', format: (v) => v.toFixed(1).replace('.', ',') + '%' },
    products: { label: 'Venda de produtos', format: U.money } // só na visão Produtos
  };
  const DIMS = { service: 'Serviço', category: 'Categoria', method: 'Pagamento', weekday: 'Dia da semana', hour: 'Horário' };

  const VIEWS = { general: 'Geral', products: 'Produtos' };

  const state = {
    view: 'general', unit: 'revenue',
    preset: '30d', compare: 'prev', metric: 'revenue', dim: 'service', point: null, table: false,
    custom: { from: U.addDays(U.today(), -29), to: U.today() },
    against: { from: U.addDays(U.today(), -59), to: U.addDays(U.today(), -30) }
  };
  let points = []; // colunas do gráfico desenhado por último

  const metricKey = () => state.view === 'products' ? 'products' : state.metric;
  const fullDate = (iso) => U.shortDate(iso) + '/' + iso.slice(2, 4);
  const rangeLabel = (r) => r.from === r.to ? fullDate(r.from) : fullDate(r.from) + ' a ' + fullDate(r.to);

  function bucketLabel(b, unit) {
    if (unit === 'day') return U.shortDate(b.from);
    if (unit === 'week') return U.shortDate(b.from) + '–' + U.shortDate(b.to);
    return U.MONTHS[U.fromISO(b.from).getMonth()].slice(0, 3) + '/' + b.from.slice(2, 4);
  }

  function delta(key, now, before) {
    if (key === 'missRate') {
      const diff = now - before;
      return (diff > 0 ? '+' : diff < 0 ? '−' : '') + Math.abs(diff).toFixed(1).replace('.', ',') + ' p.p.';
    }
    const pct = Reports.change(now, before);
    if (pct === null) return now ? 'sem base' : '0%';
    return (pct > 0 ? '+' : pct < 0 ? '−' : '') + Math.abs(pct).toFixed(Math.abs(pct) < 10 ? 1 : 0).replace('.', ',') + '%';
  }

  function chips(map, selected, action) {
    return Object.keys(map).map((k) =>
      '<button class="chip" aria-pressed="' + (k === selected) + '" data-action="reports.' + action + '" data-value="' + k + '">' + map[k] + '</button>').join('');
  }

  function dates(name, value) {
    const input = (edge, label) => '<div class="field"><label for="r-' + name + edge + '">' + label + '</label>' +
      '<input type="date" id="r-' + name + edge + '" value="' + value[edge] + '" data-change="reports.date" data-name="' + name + '" data-edge="' + edge + '"></div>';
    return '<div class="split report-dates">' + input('from', 'De') + input('to', 'Até') + '</div>';
  }

  function filters(current, previous) {
    return '<div class="report-filters">' +
      '<div class="chips" role="group" aria-label="Período">' + chips(PRESETS, state.preset, 'preset') + '</div>' +
      (state.preset === 'custom' ? dates('custom', state.custom) : '') +
      '<div class="field report-compare"><label for="r-compare">Comparar com</label><select id="r-compare" data-change="reports.compare">' +
        Object.keys(COMPARE).map((k) => '<option value="' + k + '"' + (k === state.compare ? ' selected' : '') + '>' + COMPARE[k] + '</option>').join('') +
      '</select></div>' +
      (state.compare === 'custom' ? dates('against', state.against) : '') +
      '<div class="legend small"><span><i class="key"></i>' + rangeLabel(current) + '</span>' +
        (previous ? '<span><i class="key cmp"></i>' + rangeLabel(previous) + '</span>' : '') + '</div>' +
    '</div>';
  }

  function tiles(now, before) {
    return '<div class="kpis">' + Object.keys(METRICS).filter((k) => k !== 'products').map((k) => {
      const m = METRICS[k];
      return '<button class="kpi" aria-pressed="' + (k === state.metric) + '" data-action="reports.metric" data-value="' + k + '">' +
        '<span class="muted small">' + m.label + '</span>' +
        '<strong class="num">' + m.format(now[k]) + '</strong>' +
        (before ? '<span class="small num"><b>' + delta(k, now[k], before[k]) + '</b> <span class="muted">antes ' + m.format(before[k]) + '</span></span>' : '') +
      '</button>';
    }).join('') + '</div>';
  }

  function readout(index) {
    const p = points[index];
    const m = METRICS[metricKey()];
    if (!p) return '';
    return '<span><i class="key"></i>' + p.label + ' <strong class="num">' + (p.now === null ? '—' : m.format(p.now)) + '</strong></span>' +
      (p.before === null ? '' : '<span><i class="key cmp"></i>' + p.beforeLabel + ' <strong class="num">' + m.format(p.before) + '</strong></span>') +
      (p.now !== null && p.before !== null ? '<span class="num">' + delta(metricKey(), p.now, p.before) + '</span>' : '');
  }

  function chart(data, current, previous) {
    const unit = Reports.granularity(current);
    const now = Reports.buckets(current, unit);
    const before = previous ? Reports.buckets(previous, unit) : [];
    const value = (b) => Reports.metrics(data, b)[metricKey()];
    points = Array.from({ length: Math.max(now.length, before.length) }, (_, i) => ({
      label: now[i] ? bucketLabel(now[i], unit) : '—',
      axis: now[i] ? bucketLabel(now[i], unit).split('–')[0] : '',
      now: now[i] ? value(now[i]) : null,
      before: before[i] ? value(before[i]) : null,
      // Um ano antes cai no mesmo dia e mês: o ano evita duas colunas com o mesmo nome.
      beforeLabel: before[i] ? bucketLabel(before[i], unit) + (unit !== 'month' && before[i].from.slice(0, 4) !== current.to.slice(0, 4) ? '/' + before[i].from.slice(2, 4) : '') : ''
    }));
    if (state.point === null || state.point >= points.length) state.point = now.length - 1;

    const values = points.reduce((list, p) => list.concat(p.now || 0, p.before || 0), []);
    const top = Math.max(0, ...values);
    const bottom = Math.min(0, ...values);
    const span = top - bottom || 1;
    const zero = -bottom / span * 100;
    const bar = (v, cls) => {
      if (v === null) return '<i class="bar ' + cls + '" style="height:0"></i>';
      const height = Math.abs(v) / span * 100;
      return '<i class="bar ' + cls + (v < 0 ? ' neg' : '') + '" style="height:' + height + '%;bottom:' + (v < 0 ? zero - height : zero) + '%"></i>';
    };
    const step = Math.ceil(points.length / 6);
    const m = METRICS[metricKey()];
    const unitName = { day: 'por dia', week: 'por semana', month: 'por mês' }[unit];

    return '<div class="section-head"><h2>' + m.label + ' ' + unitName + '</h2>' +
        '<button class="btn compact" data-action="reports.table" aria-pressed="' + state.table + '">' + (state.table ? 'Ver gráfico' : 'Ver tabela') + '</button></div>' +
      (state.table ? table() :
        '<div class="readout small" id="r-readout" aria-live="polite">' + readout(state.point) + '</div>' +
        '<div class="chart"><div class="chart-max muted num">' + m.format(top) + '</div>' +
          '<div class="plot"><span class="zero" style="bottom:' + zero + '%"></span>' + points.map((p, i) =>
            '<button class="col" data-action="reports.point" data-index="' + i + '" aria-pressed="' + (i === state.point) + '" aria-label="' +
              p.label + ': ' + (p.now === null ? 'sem dado' : m.format(p.now)) + (p.before === null ? '' : ', antes ' + m.format(p.before)) + '">' +
              (previous ? bar(p.before, 'cmp') : '') + bar(p.now, '') + '</button>').join('') + '</div>' +
          '<div class="axis muted">' + points.map((p, i) => '<span>' + (i % step === 0 ? '<em>' + p.axis + '</em>' : '') + '</span>').join('') + '</div></div>');
  }

  function table() {
    const m = METRICS[metricKey()];
    const compared = state.compare !== 'none';
    return '<div class="table-wrap"><table><thead><tr><th>Período</th><th>' + m.label + '</th>' +
      (compared ? '<th>Comparado</th><th>Antes</th><th>Variação</th>' : '') + '</tr></thead><tbody>' +
      points.map((p) => '<tr><td>' + p.label + '</td><td class="num">' + (p.now === null ? '—' : m.format(p.now)) + '</td>' +
        (compared ? '<td>' + (p.beforeLabel || '—') + '</td><td class="num">' + (p.before === null ? '—' : m.format(p.before)) + '</td>' +
          '<td class="num">' + (p.now === null || p.before === null ? '—' : delta(metricKey(), p.now, p.before)) + '</td>' : '') +
      '</tr>').join('') + '</tbody></table></div>';
  }

  function ranking(data, current, previous) {
    const lookup = { category: (id) => (Store.service(id) || {}).category || 'Outros' };
    const field = state.metric === 'visits' ? 'visits' : 'revenue';
    const format = field === 'visits' ? String : U.money;
    const now = Reports.breakdown(data, current, state.dim, lookup);
    const before = previous ? Reports.breakdown(data, previous, state.dim, lookup) : new Map();
    const get = (map, key) => (map.get(key) || {})[field] || 0;
    const keys = Array.from(new Set([...now.keys(), ...before.keys()]));
    if (state.dim === 'weekday') keys.sort((a, b) => (Number(a) || 7) - (Number(b) || 7));
    else if (state.dim === 'hour') keys.sort();
    else keys.sort((a, b) => get(now, b) - get(now, a) || get(before, b) - get(before, a));
    const max = Math.max(1, ...keys.map((k) => Math.max(get(now, k), get(before, k))));
    const name = (k) => state.dim === 'weekday' ? U.WEEKDAYS_LONG[k] : state.dim === 'method' ? AgendaView.PAYMENTS[k] : k;

    return '<div class="section-head"><h2>' + (field === 'visits' ? 'Atendimentos' : 'Faturamento') + ' por ' + DIMS[state.dim].toLowerCase() + '</h2></div>' +
      '<div class="chips" role="group" aria-label="Detalhar por" style="margin-bottom:12px">' + chips(DIMS, state.dim, 'dim') + '</div>' +
      (keys.length ? '<div class="list">' + keys.map((k) =>
        '<div class="rank"><span class="rank-name">' + U.esc(name(k)) + '</span>' +
          '<span class="rank-value num"><strong>' + format(get(now, k)) + '</strong>' +
            (previous ? ' <span class="muted">antes ' + format(get(before, k)) + ' · ' + delta(state.metric, get(now, k), get(before, k)) + '</span>' : '') + '</span>' +
          '<span class="rank-bars"><i style="width:' + get(now, k) / max * 100 + '%"></i>' +
            (previous ? '<i class="cmp" style="width:' + get(before, k) / max * 100 + '%"></i>' : '') + '</span>' +
        '</div>').join('') + '</div>'
        : '<p class="empty">Nenhum atendimento concluído nesses períodos.</p>');
  }

  /* ---------- Visão Produtos ---------- */
  function productTiles(data, current, previous) {
    const totals = (r) => {
      const rows = Array.from(Reports.byProduct(data.productSales, r).values());
      const m = Reports.metrics(data, r);
      return { products: m.products, units: U.sum(rows, (x) => x.qty), share: m.revenue ? m.products / m.revenue * 100 : 0 };
    };
    const percent = (v) => v.toFixed(1).replace('.', ',') + '%';
    const now = totals(current);
    const before = previous && totals(previous);
    // A participação é um percentual: a variação sai em pontos, como as faltas.
    return '<div class="kpis">' + [['products', 'Venda de produtos', U.money, 'products'], ['units', 'Unidades vendidas', String, 'visits'], ['share', 'Parte do faturamento', percent, 'missRate']]
      .map(([k, label, format, kind]) => '<div class="kpi"><span class="muted small">' + label + '</span><strong class="num">' + format(now[k]) + '</strong>' +
        (before ? '<span class="small num"><b>' + delta(kind, now[k], before[k]) + '</b> <span class="muted">antes ' + format(before[k]) + '</span></span>' : '') + '</div>').join('') + '</div>';
  }

  function productRanking(data, current, previous) {
    const now = Reports.byProduct(data.productSales, current);
    const before = previous ? Reports.byProduct(data.productSales, previous) : new Map();
    const field = state.unit;
    const format = field === 'qty' ? (v) => v + ' un.' : U.money;
    const get = (map, key) => (map.get(key) || {})[field] || 0;
    const keys = Array.from(new Set([...now.keys(), ...before.keys()])).sort((a, b) => get(now, b) - get(now, a) || get(before, b) - get(before, a));
    const max = Math.max(1, ...keys.map((k) => Math.max(get(now, k), get(before, k))));
    return '<div class="section-head"><h2>Mais vendidos</h2></div>' +
      '<div class="chips" role="group" aria-label="Ordenar por" style="margin-bottom:12px">' + chips({ revenue: 'Em reais', qty: 'Em unidades' }, field, 'unit') + '</div>' +
      (keys.length ? '<div class="list">' + keys.map((k) =>
        '<div class="rank"><span class="rank-name">' + U.esc(k) + '</span>' +
          '<span class="rank-value num"><strong>' + format(get(now, k)) + '</strong>' +
            (previous ? ' <span class="muted">antes ' + format(get(before, k)) + ' · ' + delta('products', get(now, k), get(before, k)) + '</span>' : '') + '</span>' +
          '<span class="rank-bars"><i style="width:' + get(now, k) / max * 100 + '%"></i>' +
            (previous ? '<i class="cmp" style="width:' + get(before, k) / max * 100 + '%"></i>' : '') + '</span>' +
        '</div>').join('') + '</div>'
        : '<p class="empty">Nenhum produto vendido nesses períodos.</p>');
  }

  function stockReport(data, current) {
    const sold = Reports.byProduct(data.productSales, current);
    return '<div class="section-head"><h2>Estoque hoje</h2></div><div class="table-wrap"><table><thead><tr>' +
      '<th>Produto</th><th>Estoque</th><th>Situação</th><th>Vendidos no período</th><th>Reservados</th></tr></thead><tbody>' +
      Store.get().products.map((p) => {
        const reserved = Store.reserved(p.id);
        const status = p.stock == null ? 'Não informado' : reserved > p.stock ? 'Faltam ' + (reserved - p.stock) : !p.stock ? 'Esgotado' : 'Disponível';
        return '<tr><td>' + U.esc(p.name) + '</td><td class="num">' + (p.stock == null ? '—' : p.stock) + '</td>' +
          '<td' + (status === 'Disponível' || p.stock == null ? '' : ' class="small missing"') + '>' + status + '</td>' +
          '<td class="num">' + ((sold.get(p.name) || {}).qty || 0) + '</td><td class="num">' + reserved + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function render() {
    const store = Store.get();
    const data = { appointments: store.appointments, expenses: store.expenses, sales: store.sales, productSales: Store.productSales(), entries: Store.revenueEntries() };
    const current = Reports.range(state.preset, U.today(), state.custom);
    const previous = Reports.compareRange(current, state.compare, state.preset, state.against);
    const switcher = '<div class="chips report-view" role="group" aria-label="Tipo de relatório">' + chips(VIEWS, state.view, 'view') + '</div>';
    if (state.view === 'products') {
      return switcher + filters(current, previous) + productTiles(data, current, previous) + chart(data, current, previous) +
        productRanking(data, current, previous) + stockReport(data, current);
    }
    return switcher + (store.history ? '' :
        '<div class="panel soft history-note"><span class="small">Há poucos dados antigos para comparar.</span>' +
        '<button class="btn compact" data-action="reports.history">Adicionar histórico de exemplo</button></div>') +
      filters(current, previous) +
      tiles(Reports.metrics(data, current), previous && Reports.metrics(data, previous)) +
      chart(data, current, previous) +
      ranking(data, current, previous);
  }

  /* Trocar o período ou a métrica volta o destaque para a coluna mais recente. */
  const update = (patch) => { Object.assign(state, patch); App.render(); };
  UI.on('reports.view', (el) => update({ view: el.dataset.value, point: null }));
  UI.on('reports.unit', (el) => update({ unit: el.dataset.value }));
  UI.on('reports.preset', (el) => update({ preset: el.dataset.value, point: null }));
  UI.on('reports.compare', (el) => update({ compare: el.value, point: null }));
  UI.on('reports.metric', (el) => update({ metric: el.dataset.value }));
  UI.on('reports.dim', (el) => update({ dim: el.dataset.value }));
  UI.on('reports.table', () => update({ table: !state.table }));
  UI.on('reports.date', (el) => {
    if (!el.value) return App.render();
    state[el.dataset.name][el.dataset.edge] = el.value;
    update({ point: null });
  });
  UI.on('reports.history', () => {
    UI.toast(Store.loadHistory() ? 'Histórico de exemplo adicionado' : 'Não foi possível salvar neste navegador');
    App.render();
  });

  /* Destaca a coluna sem redesenhar a tela: serve para mouse, toque e teclado. */
  function select(col) {
    state.point = Number(col.dataset.index);
    col.parentElement.querySelectorAll('.col').forEach((c) => c.setAttribute('aria-pressed', c === col));
    document.getElementById('r-readout').innerHTML = readout(state.point);
  }
  UI.on('reports.point', select);
  ['pointerover', 'focusin'].forEach((type) => document.addEventListener(type, (event) => {
    const col = event.target.closest('.plot .col');
    if (col) select(col);
  }));

  return { render };
})();
