/* Dados iniciais. Serviços reais de barbearia + histórico fictício relativo à data de hoje. */
window.Seed = function () {
  const service = (id, name, category, duration, price) => ({ id, name, category, duration, price, active: true });
  const services = [
    service('degrade', 'Corte Degradê', 'Cabelo', 45, 50),
    service('social', 'Corte Social', 'Cabelo', 30, 40),
    service('platinado', 'Platinado / Luzes', 'Cabelo', 120, 180),
    service('toalha', 'Barba com Toalha Quente', 'Barba', 30, 35),
    service('terapia', 'Barboterapia', 'Barba', 45, 55),
    service('combo', 'Combo Corte + Barba', 'Combos', 70, 80),
    service('combo-s', 'Combo Corte + Barba + Sobrancelha', 'Combos', 85, 95),
    service('sobrancelha', 'Sobrancelha na Navalha', 'Estética', 15, 20),
    service('pele', 'Limpeza de Pele', 'Estética', 30, 60)
  ];

  const hours = {};
  for (let d = 0; d < 7; d++) hours[d] = { open: d !== 0, start: '09:00', end: d === 6 ? '18:00' : '20:00' };

  const settings = {
    shopName: 'Barbearia Gomes',
    whatsapp: '',
    hours,
    lunch: { enabled: true, start: '12:00', end: '13:00' },
    buffer: 10,
    slotStep: 15,
    leadMinutes: 15,
    daysAhead: 30,
    blockedDates: [],
    deposit: { enabled: false, percent: 30, pixKey: '' },
    loyaltyGoal: 10
  };

  const names = ['Rafael Moreira', 'Bruno Tavares', 'Diego Nunes', 'Lucas Andrade', 'Marcelo Pinto', 'André Sales', 'Thiago Ramos', 'Paulo Vieira'];
  const notes = ['Pente 1.5 na lateral', 'Alergia a navalha: usar só máquina', 'Redemoinho na coroa, não baixar demais', '', 'Barba desenhada, linha baixa', '', 'Prefere tesoura em cima', ''];
  const clients = names.map((name, i) => ({
    id: 'c' + i, name, phone: '(11) 90000-000' + (i + 1), notes: notes[i], createdAt: U.addDays(U.today(), -90)
  }));

  const appointments = [];
  const book = (clientIndex, dayOffset, start, serviceIds, status, payment) => {
    const chosen = serviceIds.map((id) => services.find((s) => s.id === id));
    const client = clients[clientIndex];
    appointments.push({
      id: 'a' + appointments.length,
      clientId: client.id, name: client.name, phone: client.phone,
      services: chosen.map((s) => ({ id: s.id, name: s.name, duration: s.duration, price: s.price })),
      date: U.addDays(U.today(), dayOffset),
      start: U.minutes(start),
      duration: U.sum(chosen, (s) => s.duration),
      total: U.sum(chosen, (s) => s.price),
      status, payment: payment || null, source: 'online', deposit: 0, depositPaid: false
    });
  };

  // Hoje
  book(0, 0, '09:00', ['degrade'], 'concluido', 'pix');
  book(1, 0, '10:00', ['combo'], 'concluido', 'cartao');
  book(2, 0, '11:15', ['social'], 'confirmado');
  book(3, 0, '14:00', ['combo-s'], 'confirmado');
  book(4, 0, '16:00', ['toalha', 'sobrancelha'], 'confirmado');
  // Próximos dias
  book(6, 1, '10:00', ['degrade'], 'confirmado');
  book(0, 2, '15:00', ['combo'], 'confirmado');
  // Histórico recente
  book(1, -14, '09:00', ['degrade'], 'concluido', 'dinheiro');
  book(2, -12, '10:00', ['combo'], 'concluido', 'pix');
  book(3, -9, '11:00', ['social'], 'concluido', 'pix');
  book(4, -7, '14:00', ['terapia'], 'concluido', 'cartao');
  book(6, -5, '16:00', ['degrade', 'sobrancelha'], 'concluido', 'pix');
  book(0, -3, '17:00', ['combo'], 'concluido', 'pix');
  book(3, -2, '09:00', ['pele'], 'concluido', 'cartao');
  // Sumidos
  book(5, -31, '10:00', ['degrade'], 'concluido', 'pix');
  book(5, -62, '10:00', ['degrade'], 'concluido', 'pix');
  book(7, -44, '15:00', ['combo'], 'concluido', 'dinheiro');
  // Fidelidade do primeiro cliente
  [-18, -33, -48, -63, -78].forEach((d) => book(0, d, '09:00', ['degrade'], 'concluido', 'pix'));

  const monthStart = U.today().slice(0, 8) + '01';
  const expenses = [
    { id: 'e1', date: monthStart, desc: 'Aluguel do ponto', category: 'Aluguel', amount: 900 },
    { id: 'e2', date: U.today(), desc: 'Caixa de lâminas', category: 'Lâminas', amount: 32.9 }
  ];

  const data = { version: 1, settings, services, clients, appointments, expenses, products: window.SeedProducts(), sales: [], orders: [] };
  window.SeedHistory(data);
  return data;
};

/* Produtos de exemplo: nomes e preços são editados em Ajustes → Produtos. */
window.SeedProducts = function () {
  const product = (id, name, category, price, text) => ({ id, name, category, price, text, active: true });
  return [
    product('pomada', 'Pomada modeladora', 'Cabelo', 35, 'Para pentear e fixar o penteado.'),
    product('cera', 'Cera', 'Cabelo', 35, 'Fixação com acabamento seco.'),
    product('shampoo', 'Shampoo', 'Cabelo', 30, 'Para a limpeza do dia a dia.'),
    product('oleo', 'Óleo de barba', 'Barba', 40, 'Hidrata os fios e a pele.'),
    product('balm', 'Balm', 'Barba', 38, 'Alinha a barba e reduz o volume.'),
    product('shampoo-barba', 'Shampoo de barba', 'Barba', 32, 'Limpa sem ressecar.')
  ];
};

/*
 * Dois anos de movimento fictício (até ontem) para os relatórios terem o que comparar.
 * Não mexe no que já existe nem cria clientes: são atendimentos de balcão.
 */
window.SeedHistory = function (data) {
  if (data.history) return;
  let seed = 7; // sorteio repetível: a mesma data gera o mesmo movimento
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const services = data.services.filter((s) => s.active);
  const weight = { degrade: 6, social: 4, combo: 4, 'combo-s': 2, toalha: 2, sobrancelha: 2, terapia: 1, pele: 1, platinado: 0.5 };
  const totalWeight = U.sum(services, (s) => weight[s.id] || 1);
  const pick = () => {
    let left = random() * totalWeight;
    return services.find((s) => (left -= weight[s.id] || 1) <= 0) || services[0];
  };
  const thisMonth = U.today().slice(0, 7);
  let n = 0;

  for (let offset = -730; offset < 0 && services.length; offset++) {
    const date = U.addDays(U.today(), offset);
    const day = U.fromISO(date);

    if (day.getDate() === 1 && date.slice(0, 7) !== thisMonth) {
      const cost = (desc, category, amount) => data.expenses.push({ id: 'he' + n++, date, desc, category, amount });
      cost('Aluguel do ponto', 'Aluguel', offset < -365 ? 850 : 900);
      cost('Energia e água', 'Contas', 140 + Math.round(random() * 90));
      cost('Reposição de produtos', 'Produtos', 180 + Math.round(random() * 160));
    }
    if (day.getDay() === 0) continue;

    // Movimento cresce aos poucos, enche no fim de semana e em dezembro.
    let count = 2 + (offset + 730) / 450 + (day.getDay() >= 5 ? 2 : 0) + (day.getMonth() === 11 ? 1 : 0);
    count = Math.round(count + random() * 2 - 1);
    let start = 9 * 60;
    const taken = data.appointments.filter((a) => a.date === date);
    for (let i = 0; i < count; i++) {
      const s = pick();
      start += Math.floor(random() * 5) * 15;
      const clash = taken.find((a) => start < a.start + a.duration && a.start < start + s.duration);
      if (clash) start = clash.start + clash.duration;
      if (start < 13 * 60 && start + s.duration > 12 * 60) start = 13 * 60;
      if (start + s.duration > (day.getDay() === 6 ? 18 : 20) * 60) break;
      const missed = random() < 0.06;
      const r = random();
      data.appointments.push({
        id: 'h' + n++, clientId: null, name: 'Cliente no balcão', phone: '',
        services: [{ id: s.id, name: s.name, duration: s.duration, price: s.price }],
        date, start, duration: s.duration, total: s.price,
        status: missed ? 'faltou' : 'concluido',
        payment: missed ? null : r < 0.6 ? 'pix' : r < 0.85 ? 'cartao' : 'dinheiro',
        source: 'online', deposit: 0, depositPaid: false
      });
      start += s.duration + 15;
    }
  }
  data.history = true;
};
