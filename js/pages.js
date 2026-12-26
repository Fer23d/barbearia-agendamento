/* Páginas do rodapé: sobre, contato, termos e privacidade (#/sobre, #/contato, ...). */
window.PagesView = (function () {
  const ABOUT = [
    ['Barbearia Gomes', 'Aqui o cuidado é com o corte, a barba e o seu tempo. Trabalhamos com hora marcada para você chegar, sentar na cadeira e ser atendido com atenção, sem pressa e sem fila.'],
    ['O que fazemos', 'Degradê, corte social, platinado e luzes, barba com toalha quente, barboterapia, combos, sobrancelha na navalha e limpeza de pele. Também vendemos produtos para cabelo e barba. Preços e duração aparecem antes de você confirmar.'],
    ['Nosso jeito', 'Ouvir o que você quer, explicar o que combina com o seu cabelo e a sua barba e caprichar no acabamento.'],
    ['Venha conhecer', 'Escolha o serviço, marque o horário que cabe no seu dia e venha. Vai ser um prazer atender você.']
  ];
  const UPDATED = ['Atualização', 'Texto atualizado em 26/12/2026.'];
  const TERMS = [
    ['1. Sobre estes termos', 'Estes termos valem para o uso do site de agendamento da Barbearia Gomes. Ao confirmar um horário, você concorda com eles.'],
    ['2. Agendamento', 'Escolha os serviços, a data e o horário e informe seu nome completo e um WhatsApp válido. Você é responsável por informar dados corretos.'],
    ['3. Fase de demonstração', 'O site ainda está em testes e o agendamento fica salvo apenas no seu aparelho. O horário só está garantido depois que a barbearia responder ao resumo enviado pelo WhatsApp.'],
    ['4. Preços e duração', 'Valem os preços mostrados no momento do agendamento. A duração é uma estimativa e pode variar conforme o atendimento. Se você quiser um serviço diferente do reservado, o valor e o horário podem mudar. Produtos reservados junto com o horário ou pedidos pelo carrinho são pagos na barbearia e dependem do estoque.'],
    ['5. Sinal via Pix', 'Alguns horários podem pedir um sinal. Quando houver, o valor aparece antes da confirmação. As condições de devolução devem ser combinadas com a barbearia antes do pagamento, respeitados os direitos previstos no Código de Defesa do Consumidor.'],
    ['6. Atrasos, remarcação e cancelamento', 'Se não puder vir ou for se atrasar, avise pelo WhatsApp o quanto antes. Com atraso, o atendimento pode precisar ser ajustado ou remarcado para não prejudicar o próximo cliente.'],
    ['7. Saúde e cuidados', 'Antes do atendimento, informe alergias, sensibilidades ou problemas na pele e no couro cabeludo, principalmente em caso de química, como platinado e luzes.'],
    ['8. Cartão fidelidade', 'Cada atendimento concluído conta como um selo. Ao completar o cartão, o cliente ganha um corte, a combinar com a barbearia.'],
    ['9. Imagens', 'As fotos do site são ilustrativas e não mostram necessariamente o local, os profissionais ou os clientes da barbearia.'],
    ['10. Mudanças e lei aplicável', 'Estes termos podem ser atualizados, e a versão do site é a que está em vigor. Aplica-se a lei brasileira.'],
    UPDATED
  ];
  const PRIVACY = [
    ['1. Quem cuida dos dados', 'A Barbearia Gomes é a responsável pelos dados que você enviar para agendar um horário, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).'],
    ['2. Quais dados', 'Nome completo, número de WhatsApp, serviços, data e horário escolhidos, produtos pedidos, histórico de atendimentos (usado no cartão fidelidade) e observações sobre o atendimento, como preferências de corte ou alergias informadas por você.'],
    ['3. Para que usamos', 'Para reservar e confirmar seu horário, falar com você sobre o atendimento, controlar o cartão fidelidade e, se você for cliente, convidar você a voltar. Você pode pedir para não receber esses convites.'],
    ['4. Onde ficam', 'Nesta fase, os dados ficam no navegador do seu aparelho, e o site não os envia a um servidor. A escolha de tema claro ou escuro também fica salva no aparelho. O site não usa cookies de publicidade nem ferramentas de análise.'],
    ['5. Compartilhamento', 'A barbearia recebe o resumo quando você o envia pelo WhatsApp. Não vendemos seus dados. O site é hospedado no GitHub Pages e usa fontes do Google, e essas empresas podem registrar dados técnicos do acesso, como o endereço IP. O WhatsApp tem a própria política.'],
    ['6. Por quanto tempo', 'No seu aparelho, até você apagar os dados do site. O que você enviar à barbearia é guardado enquanto for útil para o atendimento ou exigido por lei.'],
    ['7. Seus direitos', 'Você pode pedir acesso, correção ou exclusão dos seus dados, saber com quem foram compartilhados e retirar seu consentimento. Fale com a barbearia pelo WhatsApp ou pessoalmente. Também é possível reclamar à Autoridade Nacional de Proteção de Dados (ANPD).'],
    ['8. Como apagar neste aparelho', 'Nas configurações do navegador, limpe os dados deste site.'],
    UPDATED
  ];

  /* Cadastro feito pelo barbeiro em Ajustes → Produtos. */
  function products() {
    const s = Store.get().settings;
    const list = Store.get().products.filter((p) => p.active);
    const n = CartView.count();
    return (n ? '<a class="btn primary back-booking" href="#/carrinho">Ver carrinho (' + n + (n === 1 ? ' item)' : ' itens)') + '</a> ' : '') +
      (ClientView.isConfirming() ? '<a class="btn primary back-booking" href="#/cliente">' + icon('left') + 'Voltar ao meu agendamento</a>' : '') +
      '<p class="lead">Vendemos na barbearia. Compre pelo carrinho e retire na barbearia, ou reserve junto com o seu horário.</p>' +
      ['Cabelo', 'Barba'].map((group) => {
        const items = list.filter((p) => p.category === group);
        if (!items.length) return '';
        return '<h2 class="title-lg group">Para ' + group.toLowerCase() + '</h2><div class="cards products">' +
          items.map((p) => '<section class="card"><h3>' + U.esc(p.name) + '</h3><p>' + U.esc(p.text) + '</p>' +
            '<p class="price num">' + U.money(p.price) + '</p>' +
            (Store.stockOf(p.id) > 0
              ? '<button class="btn compact add-cart" data-action="cart.add" data-id="' + p.id + '">' + icon('plus') + 'Adicionar ao carrinho</button>'
              : '<button class="btn compact add-cart" disabled>Esgotado</button>') + '</section>').join('') + '</div>';
      }).join('') +
      (s.whatsapp ? '<a class="btn primary" target="_blank" rel="noopener" href="' + U.whatsapp(s.whatsapp, 'Olá! Quero saber sobre os produtos.') + '">' + icon('message') + 'Perguntar no WhatsApp</a>' : '');
  }

  const PAGES = {
    produtos: { title: 'Produtos', lead: 'Para cuidar do cabelo e da barba em casa.', photo: 'Produtos' },
    carrinho: { title: 'Carrinho', lead: 'Compre só os produtos e retire na barbearia.', photo: 'Produtos' },
    sobre: { title: 'Sobre nós', lead: 'Quem atende você e como a gente trabalha.', photo: 'capa' },
    contato: { title: 'Contato', lead: 'Fale com a barbearia e veja quando abrimos.', photo: 'sobre' },
    termos: { title: 'Termos de uso', lead: 'As regras para agendar pelo site.', photo: 'combos', doc: TERMS },
    privacidade: { title: 'Política de privacidade', lead: 'O que acontece com os seus dados.', photo: 'capa', doc: PRIVACY }
  };

  const bg = (key) => window.PHOTOS[key] ? ' style="background-image:url(\'' + U.esc(window.PHOTOS[key]) + '\')"' : '';
  const book = '<button class="btn primary" data-action="page.book">Agendar horário</button>';

  function about() {
    const [intro, ...rest] = ABOUT;
    return '<div class="split-media"><div><h2 class="title-lg">' + intro[0] + '</h2><p class="lead">' + intro[1] + '</p>' + book + '</div>' +
      '<div class="media photo-box"' + bg('sobre') + '></div></div>' +
      '<div class="cards">' + rest.map(([h, t]) => '<section class="card"><h3>' + h + '</h3><p>' + t + '</p></section>').join('') + '</div>';
  }

  function contact() {
    const s = Store.get().settings;
    return '<div class="cards two">' +
      '<section class="card"><h3>WhatsApp</h3>' + (s.whatsapp
        ? '<p class="big num">' + U.esc(s.whatsapp) + '</p><p>Tire dúvidas, remarque ou avise um atraso.</p>' +
          '<a class="btn primary" target="_blank" rel="noopener" href="' + U.whatsapp(s.whatsapp, 'Olá!') + '">' + icon('message') + 'Falar no WhatsApp</a>'
        : '<p>O número da barbearia ainda não foi cadastrado.</p>') + '</section>' +
      '<section class="card"><h3>Horários</h3>' + ClientView.hoursList() + '</section>' +
      '<section class="card wide"><h3>Quer marcar um horário?</h3><p>Escolha o serviço, o dia e a hora aqui mesmo.</p>' + book + '</section></div>';
  }

  const article = (sections) => '<article class="doc">' + sections.map(([h, t], i) =>
    h === 'Atualização' ? '<p class="updated">' + t + '</p>' : '<section id="s' + i + '"><h2>' + h + '</h2><p>' + t + '</p></section>').join('') + '</article>';

  function render(key) {
    const page = PAGES[key];
    const menu = Object.keys(PAGES).map((k) =>
      '<a href="#/' + k + '"' + (k === key ? ' aria-current="page"' : '') + '>' + PAGES[k].title + '</a>').join('');
    const index = page.doc ? '<div class="toc"><p>Nesta página</p>' + page.doc.filter((x) => x[0] !== 'Atualização').map(([h], i) =>
      '<button data-action="page.section" data-id="s' + i + '">' + h + '</button>').join('') + '</div>' : '';

    return {
      html: '<header class="page-hero"' + bg(page.photo) + '><div class="wrap">' +
          '<nav class="crumbs" aria-label="Você está em"><a href="#/cliente">Início</a><span>/</span><span>' + page.title + '</span></nav>' +
          '<h1>' + page.title + '</h1><p>' + page.lead + '</p></div></header>' +
        '<div class="page-body"><div class="wrap page-grid">' +
          '<aside><nav class="page-menu" aria-label="Páginas">' + menu + '</nav>' + index + '</aside>' +
          '<div class="page-content">' + (page.doc ? article(page.doc) : key === 'sobre' ? about() : key === 'produtos' ? products() : key === 'carrinho' ? CartView.body() : contact()) + '</div>' +
        '</div></div>' + ClientView.footer(),
      dock: ''
    };
  }

  UI.on('page.section', (el) => document.getElementById(el.dataset.id).scrollIntoView({ behavior: 'smooth' }));
  // A rota muda primeiro; a rolagem espera a página inicial ser desenhada.
  UI.on('page.book', () => {
    window.addEventListener('hashchange', () => setTimeout(ClientView.toBooking, 0), { once: true });
    location.hash = '#/cliente';
  });

  return { render, has: (key) => Boolean(PAGES[key]) };
})();
