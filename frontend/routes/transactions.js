const express = require('express');
const { wrap, positiveId } = require('../services/helpers');
const { safeError } = require('../services/api');

module.exports = function transactionRouter(api, resource) {
  const router = express.Router();
  const singular = resource === 'rentals' ? 'Rental' : 'Return';
  const endpoint = `/${resource}`;

  async function renderForm(res, record, editing, original, error = null, status = 200) {
    const customers = (await api.get('/customers')).data;
    let equipment = [];
    if (resource === 'rentals') {
      equipment = (await api.get('/equipment')).data;
    } else if (positiveId(String(record.customerid || ''))) {
      const summary = (await api.get(`/customers/${record.customerid}/rentals`)).data;
      equipment = summary.active_rentals.map(row => ({
        id: row.equipmentid, equipmentname: row.equipmentname, outstanding: Number(row.currently_rented)
      }));
      if (editing && String(original.customerid) === String(record.customerid)) {
        const existing = equipment.find(item => String(item.id) === String(original.equipmentid));
        if (existing) existing.outstanding += Number(original.quantity);
        else equipment.push({ id: original.equipmentid, equipmentname: original.equipmentname, outstanding: Number(original.quantity) });
      }
    }
    res.status(status).render('transaction-form', {
      title: `${editing ? 'Edit' : 'New'} ${singular}`,
      resource, singular, record, editing, customers, equipment, error
    });
  }

  router.get('/', wrap(async (req, res) => {
    const records = (await api.get(endpoint)).data;
    res.render('transaction-list', { title: resource === 'rentals' ? 'Rentals' : 'Returns', resource, singular, records });
  }));
  router.get('/new', wrap(async (req, res) => {
    await renderForm(res, { customerid: req.query.customerid || '' }, false, null);
  }));
  router.post('/', wrap(async (req, res) => {
    const record = Object.fromEntries(['customerid', 'equipmentid', 'quantity'].map(key => [key, typeof req.body[key] === 'string' ? req.body[key].trim() : '']));
    try {
      await api.post(endpoint, record);
      res.redirect(303, `${endpoint}?notice=created`);
    } catch (error) {
      const failure = safeError(error);
      await renderForm(res, record, false, null, failure.message, failure.status);
    }
  }));
  router.use('/:id', (req, res, next) => {
    if (!positiveId(req.params.id)) return res.status(404).render('error', { title: 'Not found', message: 'This transaction could not be found.' });
    next();
  });
  router.get('/:id', wrap(async (req, res) => {
    const record = (await api.get(`${endpoint}/${req.params.id}`)).data;
    res.render('transaction-detail', { title: `${singular} Details`, resource, singular, record, error: null });
  }));
  router.get('/:id/edit', wrap(async (req, res) => {
    const original = (await api.get(`${endpoint}/${req.params.id}`)).data;
    const record = { ...original, customerid: req.query.customerid || original.customerid };
    if (String(record.customerid) !== String(original.customerid)) record.equipmentid = '';
    await renderForm(res, record, true, original);
  }));
  router.post('/:id/update', wrap(async (req, res) => {
    const record = Object.fromEntries(['customerid', 'equipmentid', 'quantity'].map(key => [key, typeof req.body[key] === 'string' ? req.body[key].trim() : '']));
    record.id = req.params.id;
    try {
      const { id, ...payload } = record;
      await api.put(`${endpoint}/${id}`, payload);
      res.redirect(303, `${endpoint}/${id}?notice=updated`);
    } catch (error) {
      const failure = safeError(error);
      const original = (await api.get(`${endpoint}/${req.params.id}`)).data;
      await renderForm(res, record, true, original, failure.message, failure.status);
    }
  }));
  router.post('/:id/delete', wrap(async (req, res) => {
    try {
      await api.delete(`${endpoint}/${req.params.id}`);
      res.redirect(303, `${endpoint}?notice=deleted`);
    } catch (error) {
      const failure = safeError(error);
      const record = (await api.get(`${endpoint}/${req.params.id}`)).data;
      res.status(failure.status).render('transaction-detail', { title: `${singular} Details`, resource, singular, record, error: failure.message });
    }
  }));
  return router;
};
