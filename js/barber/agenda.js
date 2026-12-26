/* Painel · Agenda do dia, pagamento, falta e encaixe rápido. */
window.AgendaView = (function () {
  const PAYMENTS = { pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro' };
  let date = U.today();
  let quick = null; // rascunho do encaixe

  const ofDay = () => Store.get().appointments.filter((a) => a.date === date).sort((a, b) => a.start - b.start);

  const occupies = (a) => a.status !== 'faltou' && a.status !== 'cancelado';

  function badge(a) {
    if (a.status === 'concluido') return '<span class="badge">' + (a.payment ? 'Concluído · ' + PAYMENTS[a.payment] : 'Concluído') + '</span>';
    if (a.status === 'cancelado') return '<span class="badge missed">Cancelado pelo cliente</span>';
    if (a.status === 'faltou') return '<span class="badge missed">Faltou</span>';
    return '<span class="badge active">Confirmado</span>';
  }

  const productNames = (a) => (a.products || []).map((p) => U.esc(p.name)).join(', ');
  const fullTotal = (a) => a.total + Store.productsTotal(a);

  function card(a, next) {
    const client = a.clientId && Store.client(a.clientId);
    const cls = a.status === 'concluido' ? ' is-done' : a.status === 'faltou' || a.status === 'cancelado' ? ' is-missed' : next && a.id === next.id ? ' is-next' : '';
    return '<article class="appt' + cls + '">' +
      '<button class="appt-head" data-action="agenda.details" data-id="' + a.id + '">' +
        '<span class="appt-time num"><strong>' + U.time(a.start) + '</strong><span class="muted">' + U.time(a.start + a.duration) + '</span></span>' +
        '<span class="appt-body">' +
          '<span class="appt-who"><span class="title">' + U.esc(a.name) + '</span>' +
            '<span class="muted small block-text">' + a.services.map((s) => U.esc(s.name)).join(' + ') + ' · ' + U.duration(a.duration) + '</span>' +
            (a.products && a.products.length ? '<span class="note extra">' + productNames(a) + '</span>' : '') +
            (a.obs ? '<span class="note request">' + U.esc(a.obs) + '</span>' : '') +
            (client && client.notes ? '<span class="note">' + U.esc(client.notes) + '</span>' : '') +
          '</span>' +
          '<span class="appt-tags">' + badge(a) +
            (a.deposit ? '<span class="badge' + (a.depositPaid ? '' : ' missed') + '">Sinal ' + U.money(a.deposit) + (a.depositPaid ? ' recebido' : ' pendente') + '</span>' : '') +
          '</span>' +
          '<span class="appt-price num">' + U.money(fullTotal(a)) + '</span>' +
        '</span>' +
      '</button>' +
      (a.status === 'confirmado'
        ? '<div class="appt-actions">' +
            '<button class="btn" data-action="agenda.pay" data-id="' + a.id + '">Pago</button>' +
            '<button class="btn" data-action="agenda.miss" data-id="' + a.id + '">Faltou</button>' +
          '</div>'
        : '<div class="appt-actions is-empty" hidden></div>') +
    '</article>';
  }

  function render() {
    const list = ofDay();
    const active = list.filter(occupies);
    const isToday = date === U.today();
    // Destaca quem é o próximo da cadeira.
    const next = isToday && list.find((a) => a.status === 'confirmado' && a.start + a.duration > U.nowMinutes());
    return {
      html:
        '<div class="page-head"><div><h1>' + (isToday ? 'Hoje' : U.WEEKDAYS_LONG[U.fromISO(date).getDay()]) + ', ' + U.shortDate(date) + '</h1>' +
          '<p class="muted small">' + active.length + (active.length === 1 ? ' atendimento' : ' atendimentos') +
          ' · ' + U.money(U.sum(active, fullTotal)) + ' previstos</p></div>' +
          '<div class="row">' + (isToday ? '' : '<button class="btn compact" data-action="agenda.today">Hoje</button>') +
          '<button class="btn compact" data-action="agenda.calendar" aria-label="Calendário">' + icon('calendar') + '<span class="wide-only">Calendário</span></button>' +
          '<button class="icon-btn" data-action="agenda.move" data-n="-1" aria-label="Dia anterior">' + icon('left') + '</button>' +
          '<button class="icon-btn" data-action="agenda.move" data-n="1" aria-label="Próximo dia">' + icon('right') + '</button></div></div>' +
        (Store.get().orders.length ? '<a class="btn block orders-alert" href="#/painel/financeiro">Pedidos de produtos aguardando pagamento: ' + Store.get().orders.length + '</a>' : '') +
        (list.length ? '<div class="list">' + list.map((a) => card(a, next)).join('') + '</div>' : '<p class="empty">Nenhum horário marcado neste dia.</p>'),
      dock: '<div class="fab-wrap"><button class="btn primary block" data-action="agenda.quick">' + icon('plus') + 'Encaixe Rápido</button></div>'
    };
  }

  /* ---------- Encaixe rápido ---------- */
  function quickSlots() {
    const s = Store.service(quick.serviceId);
    if (!s) return [];
    const state = Store.get();
    // No balcão o cliente já está ali: sem antecedência mínima, apenas não mostra o que passou.
    return Scheduling.freeSlots({
      date, duration: s.duration, appointments: state.appointments,
      settings: Object.assign({}, state.settings, { leadMinutes: -10, slotStep: 15 }),
      now: { date: U.today(), minutes: U.nowMinutes() }
    });
  }

  function quickBody() {
    const service = Store.service(quick.serviceId);
    const slots = quickSlots();
    const start = quick.time ? U.minutes(quick.time) : null;
    const clash = service && start !== null ? Scheduling.conflicts(Store.get().appointments, date, start, service.duration, Store.get().settings.buffer) : [];
    return '<form class="stack" data-submit="agenda.saveQuick" novalidate style="gap:16px">' +
      UI.field('Nome (opcional)', 'name', quick.name, 'autocomplete="off" list="known-clients" placeholder="Cliente no balcão" data-input="agenda.quickName"') +
      '<datalist id="known-clients">' + Store.get().clients.map((c) => '<option value="' + U.esc(c.name) + '">').join('') + '</datalist>' +
      '<div class="field"><span class="label">Serviço</span><div class="chips">' + Store.get().services.filter((s) => s.active).map((s) =>
        '<button type="button" class="chip" aria-pressed="' + (s.id === quick.serviceId) + '" data-action="agenda.quickService" data-id="' + s.id + '">' + U.esc(s.name) + '</button>').join('') + '</div></div>' +
      (service ? '<div class="field"><span class="label">Horário</span>' +
          (slots.length ? '<div class="slots">' + slots.slice(0, 8).map((s) =>
            '<button type="button" class="chip num" aria-pressed="' + (s === start) + '" data-action="agenda.quickSlot" data-start="' + s + '">' + U.time(s) + '</button>').join('') + '</div>'
            : '<p class="muted small">Sem horário livre na grade. Informe um abaixo.</p>') +
          '<label class="small muted" for="f-time">Outro horário</label>' +
          '<input id="f-time" type="time" value="' + quick.time + '" data-change="agenda.quickTime"></div>' : '') +
      (clash.length ? '<p class="error" role="alert">Conflita com ' + clash.map((a) => U.esc(a.name) + ' (' + U.time(a.start) + ')').join(', ') + '.</p>' : '') +
      '<button class="btn primary block"' + (service && start !== null ? '' : ' disabled') + '>' +
        (clash.length ? 'Encaixar mesmo assim' : 'Bloquear horário' + (service && start !== null ? ' · ' + quick.time : '')) + '</button>' +
    '</form>';
  }

  UI.on('agenda.quick', () => {
    quick = { name: '', serviceId: null, time: '' };
    UI.openSheet('Encaixe rápido · ' + U.shortDate(date), quickBody);
  });
  UI.on('agenda.quickName', (el) => { quick.name = el.value; });
  UI.on('agenda.quickService', (el) => {
    quick.serviceId = el.dataset.id;
    const first = quickSlots()[0];
    quick.time = first === undefined ? '' : U.time(first);
    UI.refreshSheet();
  });
  UI.on('agenda.quickSlot', (el) => { quick.time = U.time(Number(el.dataset.start)); UI.refreshSheet(); });
  UI.on('agenda.quickTime', (el) => { quick.time = el.value; UI.refreshSheet(); });
  UI.on('agenda.saveQuick', () => {
    if (!quick.serviceId || !quick.time) return;
    Store.addAppointment({ name: quick.name.trim(), phone: '', serviceIds: [quick.serviceId], date, start: U.minutes(quick.time), source: 'encaixe' });
    UI.closeSheet();
    UI.toast('Horário bloqueado às ' + quick.time);
    App.render();
  });

  /* ---------- Pagamento, falta e detalhes ---------- */
  function paySheet(id) {
    UI.openSheet('Registrar pagamento', () => {
      const a = Store.appointment(id);
      const products = a.products || [];
      return '<div><div class="kv"><span>' + U.esc(a.name) + '</span><span class="num">' + U.money(a.total) + '</span></div>' +
        products.map((p, i) => '<div class="row"><span class="grow">' + U.esc(p.name) + '</span><span class="num">' + U.money(p.price) + '</span>' +
          '<button class="icon-btn" data-action="agenda.dropProduct" data-id="' + id + '" data-index="' + i + '" aria-label="Não levou ' + U.esc(p.name) + '">' + icon('x') + '</button></div>').join('') +
        '<div class="kv"><strong>Total</strong><strong class="num">' + U.money(fullTotal(a)) + '</strong></div></div>' +
        Store.shortages(products).map((s) => '<p class="error" role="alert">Vai faltar ' + s.missing + ' de ' + U.esc(s.name) + ' (estoque ' + s.have + '). Ajuste o estoque ou tire o produto.</p>').join('') +
        Object.keys(PAYMENTS).map((key) =>
          '<button class="btn block" data-action="agenda.setPayment" data-id="' + id + '" data-method="' + key + '"' + (Store.shortages(products).length ? ' disabled' : '') + '>' + PAYMENTS[key] + '</button>').join('');
    });
  }

  function detailsBody(id) {
    const a = Store.appointment(id);
    const action = (name, label, extra) => '<button class="btn block" data-action="' + name + '" data-id="' + id + '" ' + (extra || '') + '>' + label + '</button>';
    return '<div>' +
        '<div class="kv"><span class="muted">Cliente</span><strong>' + U.esc(a.name) + '</strong></div>' +
        (a.phone ? '<div class="kv"><span class="muted">WhatsApp</span><span class="num">' + U.esc(a.phone) + '</span></div>' : '') +
        '<div class="kv"><span class="muted">Quando</span><span>' + U.shortDate(a.date) + ' às ' + U.time(a.start) + '</span></div>' +
        '<div class="kv"><span class="muted">Serviços</span><span>' + a.services.map((s) => U.esc(s.name)).join(' + ') + '</span></div>' +
        (productNames(a) ? '<div class="kv"><span class="muted">Produtos</span><span>' + productNames(a) + '</span></div>' : '') +
        '<div class="kv"><span class="muted">Valor</span><strong class="num">' + U.money(fullTotal(a)) + '</strong></div>' +
        '<div class="kv"><span class="muted">Origem</span><span>' + (a.source === 'encaixe' ? 'Encaixe' : 'Link de agendamento') + '</span></div>' +
      '</div><div class="stack">' +
        (a.phone ? '<a class="btn block" target="_blank" rel="noopener" href="' +
          U.whatsapp(a.phone, 'Olá, ' + a.name.split(' ')[0] + '! Passando para confirmar seu horário em ' + U.shortDate(a.date) + ' às ' + U.time(a.start) + '.') + '">' + icon('message') + 'Chamar no WhatsApp</a>' : '') +
        (a.deposit && !a.depositPaid ? action('agenda.deposit', icon('check') + 'Marcar sinal como recebido') : '') +
        (a.status !== 'confirmado' ? action('agenda.reopen', icon('undo') + 'Desfazer e voltar para Confirmado') : '') +
        action('agenda.remove', icon('trash') + 'Excluir agendamento') +
      '</div>';
  }

  const done = (message) => { UI.closeSheet(); App.render(); UI.toast(message); };

  UI.on('agenda.move', (el) => { date = U.addDays(date, Number(el.dataset.n)); App.render(); });
  let month = null; // mês aberto no calendário

  function calendarBody() {
    const booked = new Set(Store.get().appointments.filter(occupies).map((a) => a.date));
    return UI.calendar({ month, selected: date, action: 'agenda', day: (iso) => ({ dot: booked.has(iso) }) }) +
      '<p class="small muted">O ponto marca os dias com horário agendado.</p>';
  }

  UI.on('agenda.calendar', () => { month = date.slice(0, 7); UI.openSheet('Calendário', calendarBody); });
  UI.on('agenda.month', (el) => { month = UI.shiftMonth(month, Number(el.dataset.n)); UI.refreshSheet(); });
  UI.on('agenda.day', (el) => { date = el.dataset.date; UI.closeSheet(); App.render(); });
  UI.on('agenda.today',() => { date = U.today(); App.render(); });
  UI.on('agenda.pay', (el) => paySheet(el.dataset.id));
  UI.on('agenda.dropProduct', (el) => {
    const a = Store.appointment(el.dataset.id);
    Store.updateAppointment(a.id, { products: a.products.filter((_, i) => i !== Number(el.dataset.index)) });
    UI.refreshSheet();
    App.render();
  });
  UI.on('agenda.setPayment', (el) => {
    Store.updateAppointment(el.dataset.id, { status: 'concluido', payment: el.dataset.method });
    done('Pago em ' + PAYMENTS[el.dataset.method]);
  });
  UI.on('agenda.miss', (el) => {
    if (!UI.confirmTap(el, 'Confirmar falta')) return;
    Store.updateAppointment(el.dataset.id, { status: 'faltou', payment: null });
    done('Marcado como falta');
  });
  UI.on('agenda.details', (el) => { const id = el.dataset.id; UI.openSheet('Agendamento', () => detailsBody(id)); });
  UI.on('agenda.deposit', (el) => { Store.updateAppointment(el.dataset.id, { depositPaid: true }); done('Sinal recebido'); });
  UI.on('agenda.reopen', (el) => {
    const a = Store.appointment(el.dataset.id);
    const clash = Scheduling.conflicts(Store.get().appointments.filter((x) => x.id !== a.id), a.date, a.start, a.duration, Store.get().settings.buffer);
    if (!occupies(a) && clash.length) return UI.toast('Horário já ocupado por ' + clash[0].name);
    Store.updateAppointment(a.id, { status: 'confirmado', payment: null });
    done('Voltou para Confirmado');
  });
  UI.on('agenda.remove', (el) => {
    if (!UI.confirmTap(el, 'Toque de novo para excluir')) return;
    Store.removeAppointment(el.dataset.id);
    done('Agendamento excluído');
  });

  return { render, PAYMENTS };
})();
