/* Visão do cliente: serviços → data e horário → nome e WhatsApp → comprovante. */
window.ClientView = (function () {
  const CATEGORIES = ['Cabelo', 'Barba', 'Combos', 'Estética'];
  const fresh = () => ({ step: 'services', category: 'Cabelo', selected: [], date: null, start: null, name: '', phone: '', error: '', doneId: null, loyaltyPhone: '' });
  let draft = fresh();

  const chosen = () => draft.selected.map(Store.service).filter((s) => s && s.active);
  const totals = () => ({ duration: U.sum(chosen(), (s) => s.duration), price: U.sum(chosen(), (s) => s.price) });
  const now = () => ({ date: U.today(), minutes: U.nowMinutes() });

  function slotsFor(date) {
    const state = Store.get();
    return Scheduling.freeSlots({ date, duration: totals().duration, settings: state.settings, appointments: state.appointments, now: now() });
  }

  function days() {
    return Array.from({ length: Store.get().settings.daysAhead }, (_, i) => U.addDays(U.today(), i));
  }

  /* ---------- Etapa 1: serviços ---------- */
  function servicesStep() {
    const list = Store.get().services.filter((s) => s.active && s.category === draft.category);
    return '<div class="page-head"><h1>Agendar horário</h1></div>' +
      '<div class="tabs" role="tablist">' + CATEGORIES.map((c) =>
        '<button role="tab" aria-selected="' + (c === draft.category) + '" data-action="client.category" data-value="' + c + '">' + c + '</button>').join('') +
      '</div>' +
      (list.length ? '<div class="list" style="margin-top:12px">' + list.map((s) =>
        '<button class="item" aria-pressed="' + draft.selected.includes(s.id) + '" data-action="client.toggle" data-id="' + s.id + '">' +
          '<span class="check">' + icon('check') + '</span>' +
          '<span class="grow"><span class="title" style="display:block">' + U.esc(s.name) + '</span>' +
          '<span class="muted small">' + U.duration(s.duration) + '</span></span>' +
          '<strong class="num">' + U.money(s.price) + '</strong>' +
        '</button>').join('') + '</div>'
        : '<p class="empty" style="margin-top:12px">Nenhum serviço nesta categoria.</p>') +
      portfolio() + loyalty();
  }

  function portfolio() {
    const photos = Store.get().photos;
    if (!photos.length) return '';
    return '<h2>Trabalhos recentes</h2><div class="grid-photos">' + photos.map((p) =>
      '<figure class="photo">' + (p.src
        ? '<img src="' + U.esc(p.src) + '" alt="' + U.esc(p.caption) + '">'
        : '<span>' + U.esc(p.caption) + '</span>') +
      '</figure>').join('') + '</div>';
  }

  function loyaltyResult() {
    if (!U.validPhone(draft.loyaltyPhone)) return '';
    const goal = Store.get().settings.loyaltyGoal;
    const c = Store.findClient('', draft.loyaltyPhone);
    const count = c ? Store.visits(c.id).length : 0;
    const filled = count > 0 && count % goal === 0 ? goal : count % goal;
    return '<div class="stamps">' + Array.from({ length: goal }, (_, i) =>
      '<div class="stamp' + (i < filled ? ' on' : '') + '">' + (i < filled ? icon('check') : i + 1) + '</div>').join('') + '</div>' +
      '<p class="small">' + (filled === goal
        ? '<strong>Cartão completo.</strong> Fale com o barbeiro para usar seu corte grátis.'
        : filled + ' de ' + goal + ' atendimentos. Faltam ' + (goal - filled) + ' para um corte grátis.') + '</p>';
  }

  function loyalty() {
    return '<h2>Cartão fidelidade</h2><div class="panel">' +
      '<div class="field"><label for="loyalty-phone">Consulte pelo seu WhatsApp</label>' +
      '<input id="loyalty-phone" type="tel" inputmode="numeric" placeholder="(11) 90000-0000" value="' + U.esc(draft.loyaltyPhone) + '" data-input="client.loyalty"></div>' +
      '<div id="loyalty-result">' + loyaltyResult() + '</div></div>';
  }

  /* ---------- Etapa 2: data e horário ---------- */
  function scheduleStep() {
    const t = totals();
    const slots = slotsFor(draft.date);
    return head('Data e horário', 'services') +
      '<p class="muted small">Mostrando horários com ' + U.duration(t.duration) + ' livres em sequência.</p>' +
      '<div class="schedule">' + calendar() +
      '<section><h2>' + U.longDate(draft.date) + '</h2>' +
      (slots.length ? '<div class="slots">' + slots.map((s) =>
        '<button class="chip num" aria-pressed="' + (s === draft.start) + '" data-action="client.slot" data-start="' + s + '">' + U.time(s) + '</button>').join('') + '</div>'
        : '<p class="empty">Sem horário livre neste dia. Escolha outra data.</p>') +
      '</section></div>';
  }

  /* Só são clicáveis os dias dentro do prazo e com vaga para a duração escolhida. */
  function calendar() {
    const list = days();
    return UI.calendar({
      month: draft.month, selected: draft.date, action: 'client', min: list[0], max: list[list.length - 1],
      day: (iso) => ({ disabled: !list.includes(iso) || !slotsFor(iso).length })
    });
  }

  /* ---------- Etapa 3: confirmação ---------- */
  function summary(services, date, start, duration, total) {
    return '<div class="panel soft">' +
      services.map((s) => '<div class="kv"><span>' + U.esc(s.name) + '</span><span class="num">' + U.money(s.price) + '</span></div>').join('') +
      '<div class="kv" style="border-top:1px solid var(--line);margin-top:6px;padding-top:12px"><strong>Total · ' + U.duration(duration) + '</strong><strong class="num">' + U.money(total) + '</strong></div>' +
      '<div class="kv muted"><span>' + U.longDate(date) + '</span><span class="num">' + U.time(start) + '</span></div></div>';
  }

  function confirmStep() {
    const t = totals();
    const deposit = Store.depositFor(t.price, t.duration);
    return head('Seus dados', 'schedule') +
      summary(chosen(), draft.date, draft.start, t.duration, t.price) +
      (deposit ? '<p class="small" style="margin-top:12px">Este horário pede um sinal de <strong>' + U.money(deposit) + '</strong> via Pix. A chave aparece após confirmar.</p>' : '') +
      '<form class="stack" style="margin-top:20px" data-submit="client.confirm" novalidate>' +
        UI.field('Nome completo', 'name', draft.name, 'autocomplete="name" data-input="client.field"') +
        UI.field('WhatsApp', 'phone', draft.phone, 'type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="(11) 90000-0000" data-input="client.field"') +
        (draft.error ? '<p class="error" role="alert">' + U.esc(draft.error) + '</p>' : '') +
        '<button class="btn primary block">Confirmar Agendamento</button>' +
      '</form>';
  }

  /* ---------- Etapa 4: comprovante ---------- */
  function message(a) {
    return 'Olá! Agendei um horário:\n' +
      a.services.map((s) => '- ' + s.name).join('\n') +
      '\nData: ' + U.longDate(a.date) + ' às ' + U.time(a.start) +
      '\nTotal: ' + U.money(a.total) + ' (' + U.duration(a.duration) + ')' +
      '\nNome: ' + a.name + '\nWhatsApp: ' + a.phone +
      (a.deposit ? '\nSinal via Pix: ' + U.money(a.deposit) : '');
  }

  function doneStep() {
    const a = Store.appointment(draft.doneId);
    if (!a) { draft = fresh(); return servicesStep(); }
    const s = Store.get().settings;
    return '<div class="page-head"><h1>Horário confirmado</h1><span class="badge active">' + icon('check') + 'Reservado</span></div>' +
      summary(a.services, a.date, a.start, a.duration, a.total) +
      (a.deposit ? '<h2>Sinal via Pix</h2><div class="panel stack">' +
        '<div class="kv"><span>Valor</span><strong class="num">' + U.money(a.deposit) + '</strong></div>' +
        (s.deposit.pixKey
          ? '<div class="kv"><span>Chave</span><strong>' + U.esc(s.deposit.pixKey) + '</strong></div>' +
            '<button class="btn block" data-action="client.copyPix">' + icon('copy') + 'Copiar chave Pix</button>'
          : '<p class="small muted">Peça a chave Pix ao barbeiro pelo WhatsApp.</p>') +
        '<p class="small muted">Envie o comprovante pelo WhatsApp.</p></div>' : '') +
      '<div class="stack" style="margin-top:20px">' +
        '<a class="btn primary block" target="_blank" rel="noopener" href="' + U.whatsapp(s.whatsapp, message(a)) + '">' + icon('message') + 'Enviar resumo no WhatsApp</a>' +
        '<button class="btn block" data-action="client.restart">Fazer outro agendamento</button>' +
      '</div>';
  }

  function head(title, back) {
    return '<div class="page-head" style="justify-content:flex-start">' +
      '<button class="icon-btn" data-action="client.go" data-step="' + back + '" aria-label="Voltar">' + icon('left') + '</button><h1>' + title + '</h1></div>';
  }

  /* ---------- Barra fixa com a soma ---------- */
  function dock() {
    if (draft.step !== 'services' && draft.step !== 'schedule') return '';
    const t = totals();
    const services = chosen();
    const count = services.length;
    // No celular a barra some sem seleção; no PC a coluna lateral continua visível.
    if (!count) return '<aside class="dockbar is-empty"><p class="dock-title">Seu horário</p><p class="muted">Selecione um ou mais serviços.</p></aside>';
    const onSchedule = draft.step === 'schedule';
    return '<aside class="dockbar"><p class="dock-title">Seu horário</p>' +
      '<ul class="dock-list">' + services.map((s) => '<li class="kv"><span>' + U.esc(s.name) + '</span><span class="num">' + U.money(s.price) + '</span></li>').join('') +
        (onSchedule && draft.start !== null ? '<li class="kv muted"><span>' + U.longDate(draft.date) + '</span><span class="num">' + U.time(draft.start) + '</span></li>' : '') + '</ul>' +
      '<div class="grow"><div class="total num">' + U.money(t.price) + '</div>' +
      '<div class="muted small">' + count + (count > 1 ? ' serviços' : ' serviço') + ' · ' + U.duration(t.duration) + '</div></div>' +
      '<button class="btn primary" data-action="client.go" data-step="' + (onSchedule ? 'confirm' : 'schedule') + '"' +
      (onSchedule && draft.start === null ? ' disabled' : '') + '>' + (onSchedule ? 'Continuar' : 'Escolher horário') + '</button></aside>';
  }

  function render() {
    // Os dados podem ter mudado desde a última tela (painel, outra aba).
    if (draft.step !== 'done' && !chosen().length) draft.step = 'services';
    if (draft.step === 'confirm' && !slotsFor(draft.date).includes(draft.start)) { draft.step = 'schedule'; draft.start = null; }
    const view = { services: servicesStep, schedule: scheduleStep, confirm: confirmStep, done: doneStep }[draft.step];
    const html = view(); // pode voltar o passo para 'services'
    document.body.dataset.step = draft.step;
    return { html, dock: dock() };
  }

  function go(step) {
    if (step === 'schedule') {
      const list = days();
      if (!list.includes(draft.date) || !slotsFor(draft.date).length) draft.date = list.find((d) => slotsFor(d).length) || list[0];
      if (!slotsFor(draft.date).includes(draft.start)) draft.start = null;
      draft.month = draft.date.slice(0, 7);
    }
    draft.step = step;
    draft.error = '';
    App.render();
    window.scrollTo(0, 0);
  }

  UI.on('client.category', (el) => { draft.category = el.dataset.value; App.render(); });
  UI.on('client.toggle', (el) => {
    const id = el.dataset.id;
    draft.selected = draft.selected.includes(id) ? draft.selected.filter((x) => x !== id) : draft.selected.concat(id);
    draft.start = null;
    App.render();
  });
  UI.on('client.go', (el) => go(el.dataset.step));
  UI.on('client.day', (el) => { draft.date = el.dataset.date; draft.start = null; App.render(); });
  UI.on('client.month', (el) => { draft.month = UI.shiftMonth(draft.month, Number(el.dataset.n)); App.render(); });
  UI.on('client.slot',(el) => { draft.start = Number(el.dataset.start); App.render(); });
  UI.on('client.field', (el) => {
    if (el.name === 'phone') el.value = U.maskPhone(el.value);
    draft[el.name] = el.value;
  });
  UI.on('client.loyalty', (el) => {
    el.value = U.maskPhone(el.value);
    draft.loyaltyPhone = el.value;
    document.getElementById('loyalty-result').innerHTML = loyaltyResult();
  });
  UI.on('client.confirm', () => {
    const name = draft.name.trim().replace(/\s+/g, ' ');
    if (name.split(' ').length < 2) draft.error = 'Informe nome e sobrenome.';
    else if (!U.validPhone(draft.phone)) draft.error = 'Informe o WhatsApp com DDD.';
    else if (!slotsFor(draft.date).includes(draft.start)) {
      UI.toast('Esse horário acabou de ser ocupado. Escolha outro.');
      draft.start = null;
      return go('schedule');
    } else {
      const appt = Store.addAppointment({ name, phone: draft.phone, serviceIds: chosen().map((s) => s.id), date: draft.date, start: draft.start, source: 'online' });
      draft.doneId = appt.id;
      return go('done');
    }
    App.render();
  });
  UI.on('client.copyPix', () => {
    const key = Store.get().settings.deposit.pixKey;
    Promise.resolve(navigator.clipboard && navigator.clipboard.writeText(key))
      .then(() => UI.toast(navigator.clipboard ? 'Chave copiada' : 'Copie a chave manualmente'))
      .catch(() => UI.toast('Copie a chave manualmente'));
  });
  UI.on('client.restart', () => { draft = fresh(); go('services'); });

  return { render, CATEGORIES };
})();
