/* Cálculos dos relatórios: períodos, comparação e totais. Sem DOM, para poder testar. */
window.Reports = (function () {
  const monthStart = (iso) => iso.slice(0, 7) + '-01';
  const monthEnd = (iso) => { const d = U.fromISO(iso); return U.toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)); };

  /* Soma meses sem estourar: 31/03 menos um mês vira o último dia de fevereiro. */
  function addMonths(iso, n) {
    const d = U.fromISO(iso);
    const first = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    first.setDate(Math.min(d.getDate(), last));
    return U.toISO(first);
  }

  function range(preset, today, custom) {
    if (preset === '7d') return { from: U.addDays(today, -6), to: today };
    if (preset === '30d') return { from: U.addDays(today, -29), to: today };
    if (preset === '90d') return { from: U.addDays(today, -89), to: today };
    if (preset === 'month') return { from: monthStart(today), to: today };
    if (preset === 'lastmonth') { const m = addMonths(monthStart(today), -1); return { from: m, to: monthEnd(m) }; }
    if (preset === 'year') return { from: today.slice(0, 4) + '-01-01', to: today };
    return ordered(custom);
  }

  const ordered = (r) => r.from <= r.to ? { from: r.from, to: r.to } : { from: r.to, to: r.from };

  function compareRange(current, mode, preset, custom) {
    if (mode === 'none') return null;
    if (mode === 'custom') return ordered(custom);
    if (mode === 'year') return { from: addMonths(current.from, -12), to: addMonths(current.to, -12) };
    // Período anterior: meses e anos comparam com o mesmo trecho do mês/ano anterior.
    if (preset === 'month') return { from: addMonths(current.from, -1), to: addMonths(current.to, -1) };
    if (preset === 'lastmonth') { const m = addMonths(current.from, -1); return { from: m, to: monthEnd(m) }; }
    if (preset === 'year') return { from: addMonths(current.from, -12), to: addMonths(current.to, -12) };
    const length = U.daysBetween(current.from, current.to) + 1;
    return { from: U.addDays(current.from, -length), to: U.addDays(current.from, -1) };
  }

  const within = (r) => (x) => x.date >= r.from && x.date <= r.to;

  /* data = { appointments, expenses, entries } (entries = dinheiro que entrou). */
  function metrics(data, r) {
    const appts = data.appointments.filter(within(r));
    const done = appts.filter((a) => a.status === 'concluido');
    const paid = done.filter((a) => a.payment);
    const missed = appts.filter((a) => a.status === 'faltou').length;
    const revenue = U.sum(data.entries.filter(within(r)), (e) => e.amount);
    const expenses = U.sum(data.expenses.filter(within(r)), (e) => e.amount);
    return {
      revenue, expenses, profit: revenue - expenses, visits: done.length, missed,
      products: U.sum((data.productSales || []).filter(within(r)), (s) => s.price * s.qty),
      ticket: paid.length ? U.sum(paid, (a) => a.total) / paid.length : 0,
      missRate: done.length + missed ? missed / (done.length + missed) * 100 : 0
    };
  }

  /* Até 31 dias: por dia. Até 4 meses: por semana. Acima disso: por mês. */
  const granularity = (r) => {
    const days = U.daysBetween(r.from, r.to) + 1;
    return days <= 31 ? 'day' : days <= 124 ? 'week' : 'month';
  };

  function buckets(r, unit) {
    const list = [];
    let from = r.from;
    while (from <= r.to) {
      let to = unit === 'day' ? from : unit === 'week' ? U.addDays(from, 6) : monthEnd(from);
      if (to > r.to) to = r.to;
      list.push({ from, to });
      from = U.addDays(to, 1);
    }
    return list;
  }

  /* Totais por serviço, categoria, forma de pagamento, dia da semana ou hora. */
  function breakdown(data, r, dim, lookup) {
    const out = new Map();
    const add = (key, amount, count) => {
      const row = out.get(key) || { revenue: 0, visits: 0 };
      row.revenue += amount;
      row.visits += count;
      out.set(key, row);
    };
    data.appointments.filter(within(r)).forEach((a) => {
      if (a.status !== 'concluido') return;
      const paid = Boolean(a.payment);
      if (dim === 'service' || dim === 'category') {
        a.services.forEach((s) => add(dim === 'service' ? s.name : lookup.category(s.id), paid ? s.price : 0, 1));
      } else if (dim === 'weekday') {
        add(String(U.fromISO(a.date).getDay()), paid ? a.total : 0, 1);
      } else if (dim === 'hour') {
        add(U.pad(Math.floor(a.start / 60)) + 'h', paid ? a.total : 0, 1);
      } else if (dim === 'method' && paid) {
        add(a.payment, a.total, 1);
      }
    });
    if (dim === 'method') {
      data.appointments.filter(within(r)).forEach((a) => {
        if (a.status === 'faltou' && a.depositPaid) add('pix', a.deposit, 0);
        if (a.status === 'concluido' && a.payment) add(a.payment, U.sum(a.products || [], (p) => p.price * p.qty), 0);
      });
      (data.sales || []).filter(within(r)).forEach((s) => add(s.method, s.price * s.qty, 0));
    }
    return out;
  }

  /* Unidades e valor vendidos por produto: Map nome → { qty, revenue } */
  function byProduct(sales, r) {
    const out = new Map();
    sales.filter(within(r)).forEach((s) => {
      const row = out.get(s.name) || { qty: 0, revenue: 0 };
      row.qty += s.qty;
      row.revenue += s.price * s.qty;
      out.set(s.name, row);
    });
    return out;
  }

  /* null quando não há base de comparação (anterior zerado). */
  const change = (now, before) => before ? (now - before) / Math.abs(before) * 100 : null;

  return { addMonths, range, compareRange, metrics, granularity, buckets, breakdown, byProduct, change };
})();
