/* Cálculo de horários livres. Sem DOM e sem armazenamento: fácil de testar e de levar para um servidor. */
window.Scheduling = (function () {
  const BLOCKING = ['confirmado', 'concluido']; // "faltou" libera o horário

  const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;

  const busyOn = (appointments, date) =>
    appointments.filter((a) => a.date === date && BLOCKING.includes(a.status));

  /* Agendamentos que colidem com [start, start+duration], considerando o intervalo de segurança. */
  function conflicts(appointments, date, start, duration, buffer) {
    return busyOn(appointments, date).filter((a) =>
      overlaps(start, start + duration + buffer, a.start, a.start + a.duration + buffer));
  }

  /**
   * @returns {number[]} inícios possíveis, em minutos desde 00:00.
   * now = { date: 'YYYY-MM-DD', minutes } permite esconder horários que já passaram.
   */
  function freeSlots({ date, duration, settings, appointments, now }) {
    if (!duration || (now && date < now.date)) return [];
    if ((settings.blockedDates || []).includes(date)) return [];

    const day = settings.hours[new Date(date + 'T12:00:00').getDay()];
    if (!day || !day.open) return [];

    const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
    const open = toMin(day.start);
    const close = toMin(day.end);
    const lunch = settings.lunch.enabled ? [toMin(settings.lunch.start), toMin(settings.lunch.end)] : null;
    const buffer = settings.buffer;
    const step = settings.slotStep || 15;
    const earliest = now && date === now.date ? now.minutes + (settings.leadMinutes || 0) : 0;

    // Grade fixa + o instante exato em que a cadeira fica livre, para não desperdiçar minutos.
    const candidates = new Set();
    for (let t = open; t < close; t += step) candidates.add(t);
    busyOn(appointments, date).forEach((a) => candidates.add(a.start + a.duration + buffer));
    if (lunch) candidates.add(lunch[1]);

    return [...candidates]
      .sort((a, b) => a - b)
      .filter((start) =>
        start >= open &&
        start >= earliest &&
        start + duration <= close &&
        !(lunch && overlaps(start, start + duration, lunch[0], lunch[1])) &&
        conflicts(appointments, date, start, duration, buffer).length === 0);
  }

  return { freeSlots, conflicts };
})();
