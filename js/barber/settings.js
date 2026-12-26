/* Painel · Serviços, horários, folgas, sinal, dados da barbearia e portfólio. */
window.SettingsView = (function () {
  let tab = 'services';
  let form = null; // serviço em edição

  const TABS = { services: 'Serviços', hours: 'Horários', shop: 'Barbearia' };
  const settings = () => Store.get().settings;

  function toggle(label, path, checked) {
    return '<label class="toggle"><span>' + label + '</span><input type="checkbox" data-change="settings.set" data-path="' + path + '"' + (checked ? ' checked' : '') + '></label>';
  }
  function input(label, path, value, attrs) {
    const id = 's-' + path.replace(/\./g, '-');
    return '<div class="field"><label for="' + id + '">' + label + '</label><input id="' + id + '" data-change="settings.set" data-path="' + path + '" value="' + U.esc(value) + '" ' + (attrs || '') + '></div>';
  }

  function servicesTab() {
    const services = Store.get().services;
    return '<button class="btn primary block" data-action="settings.editService">' + icon('plus') + 'Novo serviço</button>' +
      ClientView.CATEGORIES.map((cat) => {
        const list = services.filter((s) => s.category === cat);
        if (!list.length) return '';
        return '<h2>' + cat + '</h2><div class="list">' + list.map((s) =>
          '<button class="item" data-action="settings.editService" data-id="' + s.id + '">' +
          '<span class="grow"><span class="title" style="display:block">' + U.esc(s.name) + '</span><span class="muted small">' + U.duration(s.duration) + (s.active ? '' : ' · Oculto') + '</span></span>' +
          '<span class="num">' + U.money(s.price) + '</span><span class="muted">' + icon('right') + '</span></button>').join('') + '</div>';
      }).join('');
  }

  function hoursTab() {
    const s = settings();
    return '<h2>Funcionamento</h2><p class="muted small" style="margin-bottom:8px">Dia desligado vira folga semanal.</p><div class="list">' +
      [1, 2, 3, 4, 5, 6, 0].map((d) => {
        const h = s.hours[d];
        return '<div class="hour-row">' + toggle(U.WEEKDAYS_LONG[d], 'hours.' + d + '.open', h.open) +
          (h.open ? '<div class="split">' +
            input('Abre', 'hours.' + d + '.start', h.start, 'type="time"') +
            input('Fecha', 'hours.' + d + '.end', h.end, 'type="time"') + '</div>' : '') + '</div>';
      }).join('') + '</div>' +
      '<h2>Almoço</h2><div class="panel stack">' + toggle('Intervalo de almoço', 'lunch.enabled', s.lunch.enabled) +
        (s.lunch.enabled ? '<div class="split">' + input('Início', 'lunch.start', s.lunch.start, 'type="time"') + input('Fim', 'lunch.end', s.lunch.end, 'type="time"') + '</div>' : '') + '</div>' +
      '<h2>Intervalo entre cortes</h2><div class="panel">' + input('Minutos de segurança', 'buffer', s.buffer, 'type="number" min="0" max="60" inputmode="numeric"') + '</div>' +
      '<h2>Folgas avulsas</h2><div class="panel stack">' +
        '<div class="field"><label for="blocked">Fechar uma data específica</label><input id="blocked" type="date" min="' + U.today() + '" data-change="settings.block"></div>' +
        s.blockedDates.slice().sort().map((d) =>
          '<div class="row"><span class="grow">' + U.longDate(d) + '</span><button class="icon-btn" data-action="settings.unblock" data-date="' + d + '" aria-label="Remover folga">' + icon('x') + '</button></div>').join('') +
      '</div>';
  }

  function shopTab() {
    const s = settings();
    const photos = Store.get().photos;
    return '<h2>Dados</h2><div class="panel stack">' +
        input('Nome da barbearia', 'shopName', s.shopName) +
        input('WhatsApp que recebe os resumos', 'whatsapp', s.whatsapp, 'type="tel" inputmode="numeric" placeholder="(11) 90000-0000"') +
        input('Atendimentos para ganhar um corte', 'loyaltyGoal', s.loyaltyGoal, 'type="number" min="2" max="20" inputmode="numeric"') +
      '</div>' +
      '<h2>Sinal via Pix</h2><div class="panel stack">' +
        toggle('Cobrar sinal em horários acima de 60 min', 'deposit.enabled', s.deposit.enabled) +
        (s.deposit.enabled
          ? input('Percentual do sinal (%)', 'deposit.percent', s.deposit.percent, 'type="number" min="1" max="100" inputmode="numeric"') +
            input('Chave Pix', 'deposit.pixKey', s.deposit.pixKey) +
            '<p class="small muted">O recebimento é conferido por você e marcado no card da agenda.</p>'
          : '') +
      '</div>' +
      '<h2>Portfólio</h2>' +
      '<div class="grid-photos admin">' + photos.map((p) =>
        '<figure class="photo">' + (p.src ? '<img src="' + U.esc(p.src) + '" alt="' + U.esc(p.caption) + '">' : '<span>' + U.esc(p.caption) + '</span>') +
        '<button class="icon-btn" data-action="settings.removePhoto" data-id="' + p.id + '" aria-label="Remover foto">' + icon('trash') + '</button></figure>').join('') + '</div>' +
      '<label class="btn block" style="margin-top:8px;cursor:pointer">' + icon('upload') + 'Adicionar foto<input type="file" accept="image/*" class="sr-only" data-change="settings.addPhoto"></label>' +
      '<h2>Teste</h2><button class="btn block" data-action="settings.reset">' + icon('undo') + 'Restaurar dados de exemplo</button>';
  }

  function render() {
    return {
      html: '<div class="page-head"><h1>Configurações</h1></div>' +
        '<div class="tabs" role="tablist" style="margin-bottom:16px">' + Object.keys(TABS).map((k) =>
          '<button role="tab" aria-selected="' + (k === tab) + '" data-action="settings.tab" data-value="' + k + '">' + TABS[k] + '</button>').join('') + '</div>' +
        '<div' + (tab === 'shop' || tab === 'services' ? ' class="narrow"' : '') + '>' + ({ services: servicesTab, hours: hoursTab, shop: shopTab })[tab]() + '</div>',
      dock: ''
    };
  }

  function serviceBody() {
    return '<form class="stack" data-submit="settings.saveService" novalidate style="gap:16px">' +
      UI.field('Nome', 'name', form.name, 'data-input="settings.field"') +
      '<div class="field"><span class="label">Categoria</span><div class="chips">' + ClientView.CATEGORIES.map((c) =>
        '<button type="button" class="chip" aria-pressed="' + (c === form.category) + '" data-action="settings.category" data-value="' + c + '">' + c + '</button>').join('') + '</div></div>' +
      '<div class="split">' +
        UI.field('Duração (min)', 'duration', form.duration, 'type="number" min="5" step="5" inputmode="numeric" data-input="settings.field"') +
        UI.field('Preço (R$)', 'price', form.price, 'type="number" min="0" step="0.01" inputmode="decimal" data-input="settings.field"') + '</div>' +
      '<label class="toggle"><span>Visível para clientes</span><input type="checkbox" data-change="settings.active"' + (form.active ? ' checked' : '') + '></label>' +
      (form.error ? '<p class="error" role="alert">' + form.error + '</p>' : '') +
      '<button class="btn primary block">Salvar serviço</button>' +
      (form.id ? '<button type="button" class="btn block" data-action="settings.removeService">' + icon('trash') + 'Excluir serviço</button>' : '') +
    '</form>';
  }

  UI.on('settings.tab', (el) => { tab = el.dataset.value; App.render(); });

  UI.on('settings.set', (el) => {
    const keys = el.dataset.path.split('.');
    const last = keys.pop();
    const target = keys.reduce((obj, k) => obj[k], settings());
    let value = el.type === 'checkbox' ? el.checked : el.value;
    if (el.type === 'number') {
      const min = Number(el.min || 0), max = Number(el.max || Infinity);
      value = Math.min(max, Math.max(min, Math.round(Number(value) || 0)));
    }
    if (last === 'whatsapp') value = U.maskPhone(value);
    if (el.type === 'time' && !value) return App.render();

    const previous = target[last];
    target[last] = value;
    const invalid = Object.values(settings().hours).some((h) => h.open && h.start >= h.end) ||
      (settings().lunch.enabled && settings().lunch.start >= settings().lunch.end);
    if (invalid) {
      target[last] = previous;
      UI.toast('O início precisa ser antes do fim');
    } else {
      UI.toast(Store.save() ? 'Salvo' : 'Não foi possível salvar neste navegador');
    }
    App.render();
  });

  UI.on('settings.block', (el) => {
    const list = settings().blockedDates;
    if (!el.value || list.includes(el.value)) return;
    list.push(el.value);
    Store.save();
    const booked = Store.get().appointments.filter((a) => a.date === el.value && a.status === 'confirmado').length;
    App.render();
    UI.toast(booked ? 'Data fechada. Há ' + booked + ' horário(s) já marcado(s) nela.' : 'Data fechada');
  });
  UI.on('settings.unblock', (el) => {
    settings().blockedDates = settings().blockedDates.filter((d) => d !== el.dataset.date);
    Store.save();
    App.render();
  });

  UI.on('settings.editService', (el) => {
    const s = el.dataset.id && Store.service(el.dataset.id);
    form = s ? Object.assign({ error: '' }, s) : { name: '', category: 'Cabelo', duration: 30, price: '', active: true, error: '' };
    UI.openSheet(s ? 'Editar serviço' : 'Novo serviço', serviceBody);
  });
  UI.on('settings.field', (el) => { form[el.name] = el.value; });
  UI.on('settings.active', (el) => { form.active = el.checked; });
  UI.on('settings.category', (el) => { form.category = el.dataset.value; UI.refreshSheet(); });
  UI.on('settings.saveService', () => {
    const name = String(form.name).trim();
    const duration = Math.round(Number(form.duration));
    const price = Number(form.price);
    if (!name || !(duration >= 5) || form.price === '' || !(price >= 0)) {
      form.error = 'Preencha nome, duração (mínimo 5 min) e preço.';
      return UI.refreshSheet();
    }
    const data = { name, category: form.category, duration, price, active: form.active };
    if (form.id) data.id = form.id;
    Store.saveService(data);
    UI.closeSheet();
    App.render();
    UI.toast('Serviço salvo');
  });
  UI.on('settings.removeService', (el) => {
    if (!UI.confirmTap(el, 'Toque de novo para excluir')) return;
    Store.removeService(form.id);
    UI.closeSheet();
    App.render();
  });

  /* Reduz a foto antes de guardar: o localStorage tem poucos megabytes. */
  UI.on('settings.addPhoto', (el) => {
    const file = el.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 600;
      canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 600, 600);
      URL.revokeObjectURL(url);
      const photos = Store.get().photos;
      const photo = { id: U.uid(), caption: 'Corte', src: canvas.toDataURL('image/jpeg', 0.8) };
      photos.unshift(photo);
      if (!Store.save()) {
        photos.shift();
        UI.toast('Sem espaço. Remova alguma foto.');
      }
      App.render();
    };
    img.onerror = () => { URL.revokeObjectURL(url); UI.toast('Arquivo de imagem inválido'); };
    img.src = url;
  });
  UI.on('settings.removePhoto', (el) => {
    if (!UI.confirmTap(el, icon('check'))) return UI.toast('Toque de novo para remover');
    Store.get().photos = Store.get().photos.filter((p) => p.id !== el.dataset.id);
    Store.save();
    App.render();
  });
  UI.on('settings.reset', (el) => {
    if (!UI.confirmTap(el, 'Toque de novo: apaga todos os dados')) return;
    Store.reset();
    App.render();
    UI.toast('Dados de exemplo restaurados');
  });

  return { render };
})();
