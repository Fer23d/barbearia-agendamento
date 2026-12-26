/* Visão do cliente: serviços → data e horário → nome e WhatsApp → comprovante. */
window.ClientView = (function () {
  const CATEGORIES = ['Cabelo', 'Barba', 'Combos', 'Estética'];
  const fresh = () => ({ step: 'services', category: 'Cabelo', selected: [], date: null, start: null, name: '', phone: '', obs: '', products: [], showProducts: false, error: '', doneId: null, loyaltyPhone: '', moveId: null, notice: null });
  let draft = fresh();

  const chosen = () => draft.selected.map(Store.service).filter((s) => s && s.active);
  const totals = () => ({ duration: U.sum(chosen(), (s) => s.duration), price: U.sum(chosen(), (s) => s.price) });
  const now = () => ({ date: U.today(), minutes: U.nowMinutes() });

  const moving = () => draft.moveId && Store.appointment(draft.moveId);

  function slotsFor(date) {
    const state = Store.get();
    const old = moving();
    // Ao remarcar, o próprio horário não conta como ocupado.
    return Scheduling.freeSlots({ date, duration: old ? old.duration : totals().duration, settings: state.settings,
      appointments: state.appointments.filter((a) => a !== old), now: now() });
  }

  /* ---------- Meus horários ---------- */
  // Só os horários marcados neste aparelho: sem login, não dá para mostrar os de um telefone qualquer.
  const MINE = 'barbearia.meus';
  const myIds = () => {
    try { return JSON.parse(localStorage.getItem(MINE)) || []; } catch (e) { return []; }
  };
  const remember = (id) => {
    try { localStorage.setItem(MINE, JSON.stringify(myIds().concat(id))); } catch (e) { /* sem armazenamento */ }
  };
  const upcoming = () => {
    const mine = myIds();
    return Store.get().appointments
      .filter((a) => mine.includes(a.id) && a.status === 'confirmado' && (a.date > U.today() || (a.date === U.today() && a.start > U.nowMinutes())))
      .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  };
  const when = (date, start) => U.longDate(date) + ' às ' + U.time(start);

  function myAppointments() {
    const list = upcoming();
    const n = draft.notice;
    if (!list.length && !n) return '';
    return '<section class="band alt" id="meus"><div class="wrap narrow-wrap">' + title('Já marcou?', 'Meus horários') +
      (n ? '<div class="panel stack mine-notice" role="status"><p><strong>' + n.title + '</strong></p>' +
        '<p class="small">Avise a barbearia pelo WhatsApp: ela não recebe a mudança sozinha.</p>' +
        '<a class="btn primary block" target="_blank" rel="noopener" href="' + U.whatsapp(Store.get().settings.whatsapp, n.message) + '">' + icon('message') + 'Avisar a barbearia</a></div>' : '') +
      list.map((a) => '<div class="panel stack mine"><div><p class="title">' + when(a.date, a.start) + '</p>' +
        '<p class="muted small">' + a.services.map((s) => U.esc(s.name)).join(' + ') + ' · ' + U.money(a.total + Store.productsTotal(a)) + '</p></div>' +
        '<div class="mine-actions"><button class="btn" data-action="client.move" data-id="' + a.id + '">Remarcar</button>' +
        '<button class="btn" data-action="client.cancel" data-id="' + a.id + '">Cancelar horário</button></div></div>').join('') +
    '</div></section>';
  }

  function moveStep() {
    const a = moving();
    const slots = slotsFor(draft.date);
    const same = draft.date === a.date && draft.start === a.start;
    return head('Remarcar', 'services') +
      '<p class="muted small">Horário atual: ' + when(a.date, a.start) + '. Escolha o novo.</p>' +
      '<div class="schedule">' + calendar() +
      '<section><h2>' + U.longDate(draft.date) + '</h2>' +
      (slots.length ? '<div class="slots">' + slots.map((s) =>
        '<button class="chip num" aria-pressed="' + (s === draft.start) + '" data-action="client.slot" data-start="' + s + '">' + U.time(s) + '</button>').join('') + '</div>'
        : '<p class="empty">Sem horário livre neste dia. Escolha outra data.</p>') +
      '<button class="btn primary block move-confirm" data-action="client.saveMove"' + (draft.start === null || same ? ' disabled' : '') + '>Confirmar novo horário</button>' +
      '</section></div>';
  }

  UI.on('client.cancel', (el) => {
    if (!UI.confirmTap(el, 'Toque de novo para cancelar')) return;
    const a = Store.appointment(el.dataset.id);
    Store.updateAppointment(a.id, { status: 'cancelado' });
    draft.notice = { title: 'Horário cancelado.', message: 'Olá! Preciso cancelar meu horário de ' + when(a.date, a.start) + '.\nNome: ' + a.name };
    App.render();
  });
  UI.on('client.move', (el) => {
    const a = Store.appointment(el.dataset.id);
    Object.assign(draft, { moveId: a.id, step: 'move', date: a.date, start: null, notice: null });
    const list = days();
    if (!list.includes(draft.date) || !slotsFor(draft.date).length) draft.date = list.find((d) => slotsFor(d).length) || list[0];
    draft.month = draft.date.slice(0, 7);
    App.render();
    window.scrollTo(0, 0);
  });
  UI.on('client.saveMove', () => {
    const a = moving();
    if (!slotsFor(draft.date).includes(draft.start)) {
      UI.toast('Esse horário acabou de ser ocupado. Escolha outro.');
      draft.start = null;
      return App.render();
    }
    const before = when(a.date, a.start);
    Store.updateAppointment(a.id, { date: draft.date, start: draft.start });
    draft.notice = { title: 'Horário remarcado.', message: 'Olá! Remarquei meu horário.\nAntes: ' + before + '\nAgora: ' + when(a.date, a.start) + '\nNome: ' + a.name };
    draft.start = null;
    go('services');
    const el = document.getElementById('meus');
    if (el) el.scrollIntoView();
  });
  UI.on('client.mine', () => document.getElementById('meus').scrollIntoView({ behavior: 'smooth' }));

  function days() {
    return Array.from({ length: Store.get().settings.daysAhead }, (_, i) => U.addDays(U.today(), i));
  }

  /* ---------- Etapa 1: serviços ---------- */
  function servicesStep() {
    const list = Store.get().services.filter((s) => s.active && s.category === draft.category);
    return hero() + myAppointments() + about() + categories() +
      '<section class="band" id="agendar"><div class="wrap narrow-wrap">' + title('Reserve seu horário', 'Agendar horário') +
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
      '</div></section>' +
      '<section class="band alt"><div class="wrap narrow-wrap">' + loyalty() + '</div></section>' +
      footer();
  }

  /* ---------- Página de apresentação (acompanha a etapa 1) ---------- */
  const photo = (key) => window.PHOTOS[key] ? ' style="background-image:url(\'' + U.esc(window.PHOTOS[key]) + '\')"' : '';
  const title = (kicker, text) => '<p class="kicker">' + kicker + '</p><h2 class="title-lg">' + text + '</h2>';
  const bookButton = '<button class="btn primary" data-action="client.book">Agendar horário</button>';

  function hero() {
    return '<section class="hero"' + photo('capa') + '><div class="hero-text">' +
      '<h1><span class="hero-over">Barbearia</span> ' + U.esc((Store.get().settings.shopName || '').replace(/^barbearia\s*/i, '') || 'Gomes') + '</h1>' +
      bookButton + (upcoming().length ? ' <button class="btn" data-action="client.mine">Meus horários</button>' : '') + '</div></section>';
  }

  function hoursList() {
    const hours = Store.get().settings.hours;
    const todayIndex = U.fromISO(U.today()).getDay();
    return '<ul class="hours">' + [1, 2, 3, 4, 5, 6, 0].map((d) =>
      '<li' + (d === todayIndex ? ' class="is-today"' : '') + '><span>' + U.WEEKDAYS_LONG[d] + '</span>' +
      '<span class="num">' + (hours[d].open ? hours[d].start + ' – ' + hours[d].end : 'Fechado') + '</span></li>').join('') + '</ul>';
  }

  function about() {
    return '<section class="band alt" id="sobre"><div class="wrap about">' +
      '<div>' + title('Vem pra cadeira', 'Seu próximo corte é aqui') +
        '<p class="muted">Nada de esperar na fila. Escolha o serviço, marque o horário que cabe no seu dia e venha cuidar do visual com a gente.</p>' + bookButton + '</div>' +
      '<div class="about-photo photo-box"' + photo('sobre') + '>' + (window.PHOTOS.sobre ? '' : icon('scissors')) + '</div>' +
      '<div>' + title('Quando abrimos', 'Horários') + hoursList() + '</div>' +
    '</div></section>';
  }

  function categories() {
    const services = Store.get().services.filter((s) => s.active);
    return '<section class="band"><div class="wrap centered">' + title('O que fazemos', 'Serviços') + '<div class="circles">' +
      CATEGORIES.map((c) => {
        const list = services.filter((s) => s.category === c);
        if (!list.length) return '';
        return '<button class="circle" data-action="client.pick" data-value="' + c + '">' +
          '<span class="circle-photo photo-box"' + photo(c) + '><strong>' + c + '</strong></span>' +
          '<span class="muted small">' + list.length + (list.length > 1 ? ' serviços' : ' serviço') + ' · a partir de ' + U.money(Math.min(...list.map((s) => s.price))) + '</span></button>';
      }).join('') +
      '<a class="circle" href="#/produtos"><span class="circle-photo photo-box"' + photo('Produtos') + '><strong>Produtos</strong></span>' +
      '<span class="muted small">Para cabelo e barba</span></a>' +
      '</div></div></section>';
  }

  function footer() {
    const link = (page, label) => '<li><a href="#/' + page + '">' + label + '</a></li>';
    return '<footer class="footer"><div class="wrap footer-grid">' +
      '<strong class="footer-brand">' + U.esc(Store.get().settings.shopName || 'Barbearia Gomes') + '</strong>' +
      '<nav aria-label="Institucional"><p>Institucional</p><ul>' + link('sobre', 'Sobre nós') + link('contato', 'Contato') + '</ul></nav>' +
      '<nav aria-label="Legal"><p>Legal</p><ul>' + link('termos', 'Termos de uso') + link('privacidade', 'Política de privacidade') + '</ul></nav>' +
    '</div></footer>';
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
  const chosenProducts = () => draft.products.map(Store.product).filter((p) => p && p.active && Store.stockOf(p.id) > 0).map((p) => ({ name: p.name, price: p.price, qty: 1 }));

  function offer() {
    const list = Store.get().products.filter((p) => p.active);
    if (!list.length) return '';
    const open = draft.showProducts || draft.products.length > 0;
    return '<section class="offer"><p class="kicker">Leve para casa</p><h2>Cuide do cabelo e da barba depois do corte</h2>' +
      '<p class="muted small">Reserve agora, retire no seu horário e pague na barbearia.</p>' +
      '<div class="offer-actions"><button type="button" class="btn" aria-expanded="' + open + '" data-action="client.offer">' + icon('plus') + 'Adicionar produtos</button>' +
        '<a class="btn" href="#/produtos">Conhecer nossos produtos</a></div>' +
      (open ? '<div class="list">' + list.map((p) =>
        '<button type="button" class="item" aria-pressed="' + draft.products.includes(p.id) + '" data-action="client.product" data-id="' + p.id + '"' + (Store.stockOf(p.id) > 0 ? '' : ' disabled') + '>' +
          '<span class="check">' + icon('check') + '</span><span class="grow"><span class="title" style="display:block">' + U.esc(p.name) + '</span><span class="muted small">' + (Store.stockOf(p.id) > 0 ? U.esc(p.text) : 'Esgotado') + '</span></span>' +
          '<strong class="num">' + U.money(p.price) + '</strong></button>').join('') + '</div>' : '') +
    '</section>';
  }

  function summary(services, date, start, duration, total, products) {
    return '<div class="panel soft">' +
      services.concat(products || []).map((s) => '<div class="kv"><span>' + U.esc(s.name) + '</span><span class="num">' + U.money(s.price) + '</span></div>').join('') +
      '<div class="kv" style="border-top:1px solid var(--line);margin-top:6px;padding-top:12px"><strong>Total · ' + U.duration(duration) + '</strong><strong class="num">' + U.money(total + U.sum(products || [], (p) => p.price)) + '</strong></div>' +
      '<div class="kv muted"><span>' + U.longDate(date) + '</span><span class="num">' + U.time(start) + '</span></div></div>';
  }

  function confirmStep() {
    const t = totals();
    const deposit = Store.depositFor(t.price, t.duration);
    return head('Seus dados', 'schedule') +
      summary(chosen(), draft.date, draft.start, t.duration, t.price, chosenProducts()) +
      (deposit ? '<p class="small" style="margin-top:12px">Este horário pede um sinal de <strong>' + U.money(deposit) + '</strong> via Pix. A chave aparece após confirmar.</p>' : '') +
      offer() +
      '<form class="stack" style="margin-top:20px" data-submit="client.confirm" novalidate>' +
        UI.field('Nome completo', 'name', draft.name, 'autocomplete="name" data-input="client.field"') +
        UI.field('WhatsApp', 'phone', draft.phone, 'type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="(11) 90000-0000" data-input="client.field"') +
        '<div class="field"><label for="f-obs">Observação <span class="muted">(opcional)</span></label>' +
        '<textarea id="f-obs" name="obs" maxlength="200" placeholder="Ex.: máquina 2 na lateral, tenho alergia a um produto" data-input="client.field">' + U.esc(draft.obs) + '</textarea></div>' +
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
      (a.products && a.products.length ? '\nProdutos: ' + a.products.map((p) => p.name).join(', ') + ' (' + U.money(Store.productsTotal(a)) + ')' : '') +
      (a.obs ? '\nObservação: ' + a.obs : '') +
      (a.deposit ? '\nSinal via Pix: ' + U.money(a.deposit) : '');
  }

  function doneStep() {
    const a = Store.appointment(draft.doneId);
    if (!a) { draft = fresh(); return servicesStep(); }
    const s = Store.get().settings;
    return '<div class="page-head"><h1>Horário confirmado</h1><span class="badge active">' + icon('check') + 'Reservado</span></div>' +
      summary(a.services, a.date, a.start, a.duration, a.total, a.products) +
      (a.obs ? '<p class="small muted obs-text">Observação: ' + U.esc(a.obs) + '</p>' : '') +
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
      '<button class="icon-btn" data-action="client.go" data-step="' + back + '" aria-label="Voltar">' + icon('left') + '</button><h1>' + title + '</h1>' +
      '<button class="btn compact home-btn" data-action="client.home">' + icon('home') + 'Início</button></div>';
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
    if (draft.step === 'move' && !upcoming().some((a) => a.id === draft.moveId)) { draft.step = 'services'; draft.moveId = null; }
    if (draft.step !== 'done' && draft.step !== 'move' && !chosen().length) draft.step = 'services';
    if (draft.step === 'confirm' && !slotsFor(draft.date).includes(draft.start)) { draft.step = 'schedule'; draft.start = null; }
    const view = { services: servicesStep, schedule: scheduleStep, confirm: confirmStep, done: doneStep, move: moveStep }[draft.step];
    const html = view(); // pode voltar o passo para 'services'
    document.body.dataset.step = draft.step;
    return { html, dock: dock() };
  }

  function go(step) {
    if (draft.moveId) { draft.moveId = null; draft.start = null; }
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

  const toBooking = () => { const el = document.getElementById('agendar'); if (el) el.scrollIntoView({ behavior: 'smooth' }); };
  // Volta à página inicial; o que já foi escolhido continua marcado, menos depois de confirmar.
  UI.on('client.home', () => { if (draft.step === 'done') draft = fresh(); go('services'); });
  UI.on('client.offer', () => { draft.showProducts = !draft.showProducts; App.render(); });
  UI.on('client.product', (el) => {
    const id = el.dataset.id;
    draft.products = draft.products.includes(id) ? draft.products.filter((x) => x !== id) : draft.products.concat(id);
    draft.showProducts = true;
    App.render();
  });
  UI.on('client.book', toBooking);
  UI.on('client.pick', (el) => { draft.category = el.dataset.value; App.render(); toBooking(); });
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
      const appt = Store.addAppointment({ name, phone: draft.phone, serviceIds: chosen().map((s) => s.id), date: draft.date, start: draft.start, source: 'online', obs: draft.obs.trim(), productIds: draft.products.filter((id) => Store.stockOf(id) > 0) });
      draft.doneId = appt.id;
      draft.notice = null;
      remember(appt.id);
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

  return { render, CATEGORIES, footer, hoursList, toBooking, isConfirming: () => draft.step === 'confirm' };
})();
