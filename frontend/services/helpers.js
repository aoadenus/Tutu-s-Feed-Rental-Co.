const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function positiveId(value) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value) && Number(value) <= 4294967295;
}

function money(value) {
  const number = Number(value);
  return Number.isFinite(number) ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(number) : 'Unavailable';
}

function dateLabel(value) {
  return typeof value === 'string' ? value.replace('T', ' ') : 'Unavailable';
}

module.exports = { wrap, positiveId, money, dateLabel };
