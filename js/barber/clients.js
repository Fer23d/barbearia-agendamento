/* Painel · Clientes: histórico, anotações e reativação de sumidos. */
window.ClientsView = (function () {
  let filter = 'all';
  let query = '';
  let form = null; // novo cliente

  const summaries = () => Store.get().clients.map(Store.clientSummary);

  function reactivationLink(s) {
    const shop = Store.get().settings.shopName;
    return U.whatsapp(s.client.phone, 'Olá, ' + s.client.name.split(' ')[0] + '! Aqui é da ' + shop +
      '. Faz ' + s.idle + ' dias desde o seu último corte. Quer marcar um horário esta semana?');
  }

  function rows() {
    const q = U.normalize(query);
    const qDigits = U.digits(query);
    let list = summaries().filter((s) =>
      (filter === 'all' || s.missing) &&
      (!q || U.normalize(s.client.name).includes(q) || (qDigits && U.digits(s.client.phone).includes(qDigits))));
    list.sort(filter === 'missing'
      ? (a, b) => b.idle - a.idle
      : (a, b) => a.client.name.localeCompare(b.client.name, 'pt-BR'));
    if (!list.length) return '<p class="empty">' + (filter === 'missing' ? 'Nenhum cliente sumido.' : 'Nenhum cliente encontrado.') + '</p>';
    return '<div class="list">' + list.map((s) =>
      '<div class="item hover"><button class="grow" style="text-align:left;min-height:40px" data-action="clients.open" data-id="' + s.client.id + '">' +
        '<span class="title block-text">' + U.esc(s.client.name) + '</span>' +
        '<span class="muted small">' + (s.last ? 'Último corte há ' + s.idle + (s.idle === 1 ? ' dia' : ' dias') : 'Sem atendimento concluído') + '</span></button>' +
        '<span class="col-phone muted num">' + U.esc(s.client.phone) + '</span>' +
        (s.missing && s.client.phone
          ? '<a class="btn compact" style="min-height:44px" target="_blank" rel="noopener" href="' + reactivationLink(s) + '">' + icon('message') + 'Chamar</a>'
          : '<span class="muted">' + icon('right') + '</span>') +
      '</div>').join('') + '</div>';
  }

  function render() {
    const missing = summaries().filter((s) => s.missing).length;
    return {
      html:
        '<div class="page-head"><h1>Clientes</h1><button class="btn compact" data-action="clients.new">' + icon('plus') + 'Novo</button></div>' +
        '<div class="toolbar"><label class="sr-only" for="search">Buscar cliente</label>' +
        '<input id="search" type="search" placeholder="Buscar por nome ou telefone" value="' + U.esc(query) + '" data-input="clients.search">' +
        '<div class="segmented">' +
          '<button aria-pressed="' + (filter === 'all') + '" data-action="clients.filter" data-value="all">Todos (' + Store.get().clients.length + ')</button>' +
          '<button aria-pressed="' + (filter === 'missing') + '" data-action="clients.filter" data-value="missing">Sumidos +25 dias (' + missing + ')</button></div></div>' +
        '<div id="client-rows">' + rows() + '</div>',
      dock: ''
    };
  }

  function detailBody(id) {
    const c = Store.client(id);
    const s = Store.clientSummary(c);
    return '<div class="row"><div class="grow num">' + (U.esc(c.phone) || '<span class="muted">Sem telefone</span>') + '</div>' +
        (c.phone ? '<a class="btn compact" target="_blank" rel="noopener" href="' +
          (s.missing ? reactivationLink(s) : U.whatsapp(c.phone, 'Olá, ' + c.name.split(' ')[0] + '!')) + '">' + icon('message') + 'WhatsApp</a>' : '') +
      '</div>' +
      '<div class="field"><label for="c-phone">Telefone</label><input id="c-phone" type="tel" inputmode="numeric" value="' + U.esc(c.phone) + '" data-input="clients.phone" data-id="' + id + '"></div>' +
      '<div class="field"><label for="c-notes">Anotações</label><textarea id="c-notes" placeholder="Ex.: pente 1.5 na lateral, alergia a navalha" data-input="clients.notes" data-id="' + id + '">' + U.esc(c.notes) + '</textarea>' +
        '<span class="small muted">Salvo automaticamente. Aparece no card da agenda.</span></div>' +
      '<div><h2>Histórico (' + s.visits.length + ')</h2>' +
        (s.visits.length ? '<div class="list">' + s.visits.map((a) =>
          '<div class="item"><div class="grow"><div class="title">' + a.services.map((x) => U.esc(x.name)).join(' + ') + '</div>' +
          '<div class="muted small">' + U.shortDate(a.date) + '/' + a.date.slice(0, 4) + '</div></div><span class="num">' + U.money(a.total) + '</span></div>').join('') + '</div>'
          : '<p class="empty">Nenhum atendimento concluído.</p>') + '</div>';
  }

  function formBody() {
    return '<form class="stack" data-submit="clients.save" novalidate style="gap:16px">' +
      UI.field('Nome', 'name', form.name, 'data-input="clients.field"') +
      UI.field('WhatsApp', 'phone', form.phone, 'type="tel" inputmode="numeric" data-input="clients.field"') +
      (form.error ? '<p class="error" role="alert">' + form.error + '</p>' : '') +
      '<button class="btn primary block">Salvar cliente</button></form>';
  }

  UI.on('clients.search', (el) => { query = el.value; document.getElementById('client-rows').innerHTML = rows(); });
  UI.on('clients.filter', (el) => { filter = el.dataset.value; App.render(); });
  UI.on('clients.open', (el) => {
    const id = el.dataset.id;
    UI.openSheet(Store.client(id).name, () => detailBody(id));
  });
  UI.on('clients.notes', (el) => { Store.client(el.dataset.id).notes = el.value; Store.save(); });
  UI.on('clients.phone', (el) => {
    el.value = U.maskPhone(el.value);
    Store.client(el.dataset.id).phone = el.value;
    Store.save();
  });
  UI.on('clients.new', () => { form = { name: '', phone: '', error: '' }; UI.openSheet('Novo cliente', formBody); });
  UI.on('clients.field', (el) => {
    if (el.name === 'phone') el.value = U.maskPhone(el.value);
    form[el.name] = el.value;
  });
  UI.on('clients.save', () => {
    const name = form.name.trim();
    if (!name) form.error = 'Informe o nome.';
    else if (form.phone && !U.validPhone(form.phone)) form.error = 'Telefone incompleto.';
    else if (Store.findClient(name, form.phone)) form.error = 'Esse cliente já está cadastrado.';
    else {
      Store.upsertClient(name, form.phone);
      Store.save();
      UI.closeSheet();
      App.render();
      return UI.toast('Cliente salvo');
    }
    UI.refreshSheet();
  });

  return { render };
})();
