/* Funções puras de formatação, data e telefone. */
window.U = (function () {
  const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const WEEKDAYS_LONG = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const pad = (n) => String(n).padStart(2, '0');

  const toISO = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  // Meio-dia evita que horário de verão empurre a data para o dia anterior.
  const fromISO = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const today = () => toISO(new Date());
  const addDays = (iso, n) => { const d = fromISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
  const daysBetween = (a, b) => Math.round((fromISO(b) - fromISO(a)) / 86400000);
  const nowMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

  const time = (min) => pad(Math.floor(min / 60)) + ':' + pad(min % 60);
  const minutes = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + (m || 0); };
  const duration = (min) => {
    if (min < 60) return min + ' min';
    const h = Math.floor(min / 60), m = min % 60;
    return m ? h + 'h ' + pad(m) : h + 'h';
  };
  const money = (v) => BRL.format(v || 0);
  const shortDate = (iso) => { const d = fromISO(iso); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); };
  const longDate = (iso) => {
    const d = fromISO(iso);
    return WEEKDAYS_LONG[d.getDay()] + ', ' + d.getDate() + ' de ' + MONTHS[d.getMonth()];
  };

  const digits = (s) => String(s || '').replace(/\D/g, '');
  /* (11) 98765-4321 — aplicada enquanto a pessoa digita. */
  const maskPhone = (value) => {
    let d = digits(value);
    if (d.length > 11 && d.startsWith('55')) d = d.slice(2); // colado com +55
    d = d.slice(0, 11);
    if (!d) return '';
    if (d.length <= 2) return '(' + d;
    if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    const split = d.length === 11 ? 7 : 6;
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, split) + '-' + d.slice(split);
  };
  const validPhone = (s) => { const n = digits(s).length; return n === 10 || n === 11; };
  /* Sem telefone, o wa.me abre a lista de contatos para escolher o destinatário. */
  const whatsapp = (phone, text) => {
    const d = digits(phone);
    return 'https://wa.me/' + (d ? '55' + d : '') + '?text=' + encodeURIComponent(text);
  };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const sum = (list, fn) => list.reduce((acc, x) => acc + fn(x), 0);
  const normalize = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

  return {
    WEEKDAYS, WEEKDAYS_LONG, MONTHS, pad, toISO, fromISO, today, addDays, daysBetween, nowMinutes,
    time, minutes, duration, money, shortDate, longDate, digits, maskPhone, validPhone, whatsapp,
    esc, uid, sum, normalize
  };
})();
