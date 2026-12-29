/* Carrinho: compra só de produtos, paga na retirada (#/carrinho). */
window.CartView = (function () {
  let cart = {}; // id do produto → quantidade
  const form = { name: '', phone: '', error: '', sentId: null, message: '' };

  const lines = () => Object.keys(cart).map(Store.product).filter((p) => p && p.active)
    .map((p) => ({ id: p.id, name: p.name, price: p.price, qty: cart[p.id] }));
  const count = () => U.sum(lines(), (l) => l.qty);
  const total = (items) => U.sum(items, (i) => i.price * i.qty);

  function setQty(id, qty) {
    const n = Math.min(999, Math.floor(Number(qty)));
    if (n >= 1) cart[id] = n;
    else delete cart[id];
    form.sentId = null;
    form.error = '';
    App.render();
  }

  /* Menos, quantidade e mais, usado nos cartões da página de produtos. */
  function stepper(p) {
    if (!(Store.stockOf(p.id) > 0)) return '<button class="btn compact add-cart" disabled>Esgotado</button>';
    const n = cart[p.id] || 0;
    const missing = n - Store.stockOf(p.id);
    return '<div class="add-cart"><div class="stepper">' +
      '<button type="button" class="icon-btn" data-action="cart.step" data-id="' + p.id + '" data-n="-1" aria-label="Tirar um ' + U.esc(p.name) + '"' + (n ? '' : ' disabled') + '>−</button>' +
      '<input type="number" class="num" min="0" max="999" value="' + n + '" data-id="' + p.id + '" data-change="cart.qty" aria-label="Quantidade de ' + U.esc(p.name) + '">' +
      '<button type="button" class="icon-btn" data-action="cart.step" data-id="' + p.id + '" data-n="1" aria-label="Colocar um ' + U.esc(p.name) + '">+</button></div>' +
      (missing > 0 ? '<p class="small missing" role="alert">Temos ' + Store.stockOf(p.id) + '. Faltam ' + missing + '.</p>' : '') + '</div>';
  }

  function sent() {
    const s = Store.get().settings;
    return '<div class="panel soft"><h2 class="title-lg">Pedido anotado</h2>' +
      '<p>Envie o pedido pelo WhatsApp para a barbearia separar os produtos. O pagamento é feito na retirada.</p>' +
      '<a class="btn primary block" target="_blank" rel="noopener" href="' + U.whatsapp(s.whatsapp, form.message) + '">' + icon('message') + 'Enviar pedido no WhatsApp</a>' +
      '<a class="btn block" href="#/produtos">Voltar aos produtos</a></div>';
  }

  function body() {
    if (form.sentId) return sent();
    const items = lines();
    if (!items.length) return '<p class="lead">Seu carrinho está vazio.</p><a class="btn primary" href="#/produtos">Ver produtos</a>';
    const short = Store.shortages(items);
    return '<div class="list cart">' + items.map((i) => {
        const missing = short.find((x) => x.id === i.id);
        return '<div class="cart-line"><div class="grow"><div class="title">' + U.esc(i.name) + '</div>' +
          '<div class="muted small num">' + U.money(i.price) + ' cada</div></div>' +
          '<div class="stepper"><button type="button" class="icon-btn" data-action="cart.step" data-id="' + i.id + '" data-n="-1" aria-label="Menos um">−</button>' +
          '<input type="number" class="num" min="1" max="999" value="' + i.qty + '" data-id="' + i.id + '" data-change="cart.qty" aria-label="Quantidade de ' + U.esc(i.name) + '">' +
          '<button type="button" class="icon-btn" data-action="cart.step" data-id="' + i.id + '" data-n="1" aria-label="Mais um">+</button></div>' +
          '<strong class="num">' + U.money(i.price * i.qty) + '</strong>' +
          '<button type="button" class="icon-btn" data-action="cart.remove" data-id="' + i.id + '" aria-label="Tirar ' + U.esc(i.name) + '">' + icon('trash') + '</button>' +
          (missing ? '<div class="shortage" role="alert"><span>' + (missing.have
              ? 'Você quer ' + missing.want + ' e temos ' + missing.have + ' em estoque. Faltam ' + missing.missing + '.'
              : 'Produto esgotado.') + '</span>' +
            '<button type="button" class="btn compact" data-action="cart.fit" data-id="' + i.id + '">' + (missing.have ? 'Levar ' + missing.have : 'Tirar') + '</button></div>' : '') +
        '</div>';
      }).join('') + '</div>' +
      '<div class="kv cart-total"><strong>Total</strong><strong class="num">' + U.money(total(items)) + '</strong></div>' +
      '<form class="stack cart-form" data-submit="cart.send" novalidate>' +
        UI.field('Nome completo', 'name', form.name, 'autocomplete="name" data-input="cart.field"') +
        UI.field('WhatsApp', 'phone', form.phone, 'type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="(31) 90000-0000" data-input="cart.field"') +
        (form.error ? '<p class="error" role="alert">' + form.error + '</p>' : '') +
        '<button class="btn primary block"' + (short.length ? ' disabled' : '') + '>Finalizar pedido</button>' +
      '</form>';
  }

  UI.on('cart.step', (el) => setQty(el.dataset.id, (cart[el.dataset.id] || 0) + Number(el.dataset.n)));
  UI.on('cart.qty', (el) => setQty(el.dataset.id, el.value));
  UI.on('cart.remove', (el) => setQty(el.dataset.id, 0));
  UI.on('cart.fit', (el) => setQty(el.dataset.id, Store.stockOf(el.dataset.id)));
  UI.on('cart.field', (el) => {
    if (el.name === 'phone') el.value = U.maskPhone(el.value);
    form[el.name] = el.value;
  });
  UI.on('cart.send', () => {
    const items = lines();
    const name = form.name.trim();
    if (name.split(/\s+/).length < 2) form.error = 'Informe nome e sobrenome.';
    else if (!U.validPhone(form.phone)) form.error = 'Informe o WhatsApp com DDD.';
    else if (!items.length || Store.shortages(items).length) form.error = 'Confira as quantidades.';
    else {
      const order = Store.addOrder({ name, phone: form.phone, items });
      form.message = 'Olá! Quero comprar:\n' + items.map((i) => i.qty + 'x ' + i.name + ' (' + U.money(i.price * i.qty) + ')').join('\n') +
        '\nTotal: ' + U.money(total(items)) + '\nNome: ' + name + '\nWhatsApp: ' + form.phone;
      form.sentId = order.id;
      form.error = '';
      cart = {};
      App.render();
      return window.scrollTo(0, 0);
    }
    App.render();
  });

  return { body, count, stepper };
})();