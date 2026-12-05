const express = require('express');
const { wrap } = require('../services/helpers');
module.exports = api => {
  const router = express.Router();
  router.get('/', wrap(async (req, res) => {
    const [customers, inventory, rentals, returns] = await Promise.all([
      api.get('/customers'), api.get('/inventory'), api.get('/rentals'), api.get('/returns')
    ]);
    const total = records => records.reduce((sum, record) => sum + Number(record.quantity), 0);
    const available = inventory.data.reduce((sum, item) => sum + Number(item.quantityavailable), 0);
    res.render('dashboard', {
      title: 'Dashboard', customers: customers.data.length, items: inventory.data.length,
      available, outstanding: total(rentals.data) - total(returns.data),
      lowStock: inventory.data.filter(item => Number(item.quantityavailable) <= 2).slice(0, 5)
    });
  }));
  return router;
};
