/*
 * Única camada que lê e grava dados. Hoje usa localStorage (um navegador só);
 * para produção, troque load/save por chamadas a um backend e o resto do app continua igual.
 */
window.Store = (function () {
  const KEY = 'barbearia.v1';
  let state = load();

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (saved && saved.version === 1) {
        if (saved.settings.shopName === 'Barbearia') saved.settings.shopName = 'Barbearia Gomes'; // nome de exemplo antigo
        saved.products = saved.products || window.SeedProducts();
        saved.sales = saved.sales || [];
        saved.orders = saved.orders || [];
        const oldSample = /^\(11\) (90000-00(0\d|1\d))$/; // contatos de exemplo com o DDD antigo
        saved.clients.concat(saved.appointments).forEach((x) => { x.phone = (x.phone || '').replace(oldSample, '(31) $1'); });
        return saved;
      }
    } catch (e) { /* armazenamento indisponível ou corrompido: recomeça do exemplo */ }
    const fresh = window.Seed();
    persist(fresh);
    return fresh;
  }

  function persist(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (e) { return false; }
  }

  const save = () => persist(state);
  const reload = () => { state = load(); };
  const reset = () => { state = window.Seed(); save(); };

  const get = () => state;
  const service = (id) => state.services.find((s) => s.id === id);
  const client = (id) => state.clients.find((c) => c.id === id);
  const appointment = (id) => state.appointments.find((a) => a.id === id);

  /* Telefone identifica o cliente; sem telefone, vale o nome exato. */
  function findClient(name, phone) {
    const d = U.digits(phone);
    if (d) return state.clients.find((c) => U.digits(c.phone) === d);
    const n = U.normalize(name);
    return n ? state.clients.find((c) => U.normalize(c.name) === n) : undefined;
  }

  function upsertClient(name, phone) {
    let found = findClient(name, phone);
    if (!found && name) {
      found = { id: U.uid(), name, phone: phone || '', notes: '', createdAt: U.today() };
      state.clients.push(found);
    }
    return found;
  }

  function depositFor(total, duration) {
    const d = state.settings.deposit;
    return d.enabled && duration > 60 ? Math.round(total * d.percent) / 100 : 0;
  }

  function addAppointment({ name, phone, serviceIds, date, start, source, obs, productIds }) {
    const chosen = serviceIds.map(service).filter(Boolean);
    const duration = U.sum(chosen, (s) => s.duration);
    const total = U.sum(chosen, (s) => s.price);
    const c = upsertClient(name, phone);
    const appt = {
      id: U.uid(),
      clientId: c ? c.id : null,
      name: name || 'Cliente no balcão',
      phone: phone || (c ? c.phone : ''),
      services: chosen.map((s) => ({ id: s.id, name: s.name, duration: s.duration, price: s.price })),
      date, start, duration, total,
      obs: obs || '', // pedido do cliente para este horário
      // Cópia de nome e preço: mudar o cadastro depois não altera o que já foi reservado.
      products: (productIds || []).map(product).filter(Boolean).map((p) => ({ id: p.id, name: p.name, price: p.price, qty: 1 })),
      status: 'confirmado', payment: null, source,
      deposit: source === 'online' ? depositFor(total, duration) : 0,
      depositPaid: false
    };
    state.appointments.push(appt);
    save();
    return appt;
  }

  function updateAppointment(id, patch) {
    const a = Object.assign(appointment(id), patch);
    // O estoque só baixa com o pagamento confirmado; desfazer o pagamento devolve.
    const paid = a.status === 'concluido' && a.payment;
    if (paid && !a.stockTaken) a.stockTaken = takeStock(a.products || []);
    if (!paid && a.stockTaken) { giveStock(a.stockTaken); delete a.stockTaken; }
    save();
  }

  function removeAppointment(id) {
    const gone = appointment(id);
    if (gone && gone.stockTaken) giveStock(gone.stockTaken);
    state.appointments = state.appointments.filter((a) => a.id !== id);
    save();
  }

  function saveService(data) {
    if (data.id) Object.assign(service(data.id), data);
    else state.services.push(Object.assign({}, data, { id: U.uid() }));
    save();
  }

  function removeService(id) {
    state.services = state.services.filter((s) => s.id !== id);
    save(); // agendamentos guardam cópia do serviço, então o histórico não se perde
  }

  function addExpense(data) {
    state.expenses.push(Object.assign({ id: U.uid() }, data));
    save();
  }

  function removeExpense(id) {
    state.expenses = state.expenses.filter((e) => e.id !== id);
    save();
  }

  const product = (id) => state.products.find((p) => p.id === id);
  const productsTotal = (a) => U.sum(a.products || [], (p) => p.price * p.qty);

  function saveProduct(data) {
    if (data.id) Object.assign(product(data.id), data);
    else state.products.push(Object.assign({}, data, { id: U.uid() }));
    save();
  }

  function removeProduct(id) {
    state.products = state.products.filter((p) => p.id !== id);
    save(); // vendas guardam cópia do nome e do preço
  }

  /* Estoque vazio (null) quer dizer "não informado": não limita nem baixa nada. */
  const stockOf = (id) => {
    const p = product(id);
    return p && p.stock != null ? p.stock : Infinity;
  };

  /* O que não dá para entregar: [{ name, want, have, missing }] */
  function shortages(items) {
    const want = {};
    (items || []).forEach((i) => { want[i.id] = (want[i.id] || 0) + i.qty; });
    return Object.keys(want).filter((id) => want[id] > stockOf(id))
      .map((id) => ({ id, name: product(id).name, want: want[id], have: stockOf(id), missing: want[id] - stockOf(id) }));
  }

  function takeStock(items) {
    return items.filter((i) => stockOf(i.id) !== Infinity).map((i) => {
      const qty = Math.min(i.qty, product(i.id).stock);
      product(i.id).stock -= qty;
      return { id: i.id, qty };
    });
  }

  const giveStock = (taken) => taken.forEach((t) => {
    if (stockOf(t.id) !== Infinity) product(t.id).stock += t.qty;
  });

  /* Quantidade já pedida e ainda não paga (carrinho + horários marcados). */
  const reserved = (id) => U.sum(
    state.orders.concat(state.appointments.filter((a) => a.status === 'confirmado'))
      .flatMap((x) => x.items || x.products || []).filter((i) => i.id === id),
    (i) => i.qty);

  function addSale(data) {
    state.sales.push(Object.assign({ id: U.uid(), stockTaken: takeStock([{ id: data.productId, qty: data.qty }]) }, data));
    save();
  }

  function removeSale(id) {
    const gone = state.sales.find((s) => s.id === id);
    if (gone && gone.stockTaken) giveStock(gone.stockTaken);
    state.sales = state.sales.filter((s) => s.id !== id);
    save();
  }

  /* Pedidos feitos pelo carrinho, esperando o barbeiro confirmar o pagamento. */
  function addOrder({ name, phone, items }) {
    const order = { id: U.uid(), date: U.today(), name, phone, items };
    state.orders.push(order);
    save();
    return order;
  }

  function removeOrder(id) {
    state.orders = state.orders.filter((o) => o.id !== id);
    save();
  }

  function payOrder(id, method) {
    const order = state.orders.find((o) => o.id === id);
    if (!order || shortages(order.items).length) return false;
    order.items.forEach((i) => addSale({ date: U.today(), productId: i.id, name: i.name, price: i.price, qty: i.qty, method, client: order.name }));
    removeOrder(id);
    return true;
  }

  /* Produtos vendidos: os levados em atendimentos pagos e os do balcão. */
  function productSales() {
    const fromAppointments = state.appointments
      .filter((a) => a.status === 'concluido' && a.payment)
      .flatMap((a) => (a.products || []).map((p) => ({ date: a.date, name: p.name, price: p.price, qty: p.qty, method: a.payment, client: a.name })));
    return fromAppointments.concat(state.sales);
  }

  /* Só para demonstração: completa o passado sem apagar o que já existe. */
  function loadHistory() {
    window.SeedHistory(state);
    return save();
  }

  /* Dinheiro que entrou: atendimentos pagos + sinais retidos de quem faltou. */
  function revenueEntries() {
    return state.appointments.reduce((list, a) => {
      if (a.status === 'concluido' && a.payment) list.push({ date: a.date, amount: a.total + productsTotal(a), method: a.payment });
      else if (a.status === 'faltou' && a.depositPaid) list.push({ date: a.date, amount: a.deposit, method: 'pix' });
      return list;
    }, state.sales.map((s) => ({ date: s.date, amount: s.price * s.qty, method: s.method })));
  }

  const visits = (clientId) => state.appointments
    .filter((a) => a.clientId === clientId && a.status === 'concluido')
    .sort((a, b) => b.date.localeCompare(a.date) || b.start - a.start);

  function clientSummary(c) {
    const done = visits(c.id);
    const last = done.length ? done[0].date : null;
    const next = state.appointments.some((a) => a.clientId === c.id && a.status === 'confirmado' && a.date >= U.today());
    const idle = last ? U.daysBetween(last, U.today()) : null;
    return { client: c, visits: done, last, idle, missing: idle !== null && idle > 25 && !next };
  }

  return {
    KEY, get, save, reload, reset, service, client, appointment, findClient, upsertClient, depositFor,
    addAppointment, updateAppointment, removeAppointment, saveService, removeService,
    addExpense, removeExpense, loadHistory,
    product, productsTotal, saveProduct, removeProduct, addSale, removeSale, productSales,
    stockOf, shortages, reserved, addOrder, removeOrder, payOrder, revenueEntries, visits, clientSummary
  };
})();
