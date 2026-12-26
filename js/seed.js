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
    shopName: 'Barbearia',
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

  const photos = ['Degradê médio', 'Social clássico', 'Barba desenhada', 'Platinado', 'Freestyle', 'Corte na tesoura']
    .map((caption, i) => ({ id: 'p' + i, caption, src: '' }));

  return { version: 1, settings, services, clients, appointments, expenses, photos };
};
