const express = require('express');
const { wrap } = require('../services/helpers');
const { imageFor } = require('../services/resources');

module.exports = api => {
  const router = express.Router();
  router.get('/', wrap(async (req, res) => {
    const equipment = (await api.get('/inventory')).data;
    res.render('inventory', { title: 'Inventory', equipment, imageFor });
  }));
  return router;
};
