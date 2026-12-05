const express = require('express');
const { wrap, positiveId } = require('../services/helpers');
const { safeError } = require('../services/api');
const { imageFor, imageTypeFor, removeEquipmentImages, saveEquipmentImage } = require('../services/resources');

module.exports = function resourceRouter(api, resource, config) {
  const router = express.Router();
  const endpoint = `/${resource}`;
  const options = async () => resource === 'equipment' ? (await api.get('/categories')).data : [];
  const renderForm = async (res, record, editing, error = null, status = 200) =>
    res.status(status).render('resource-form', {
      title: `${editing ? 'Edit' : 'Add'} ${config.singular}`,
      config, resource, record, editing, error, categories: await options()
    });

  router.get('/', wrap(async (req, res) => {
    const records = (await api.get(endpoint)).data;
    res.render('resource-list', { title: config.title, config, resource, records, imageFor });
  }));
  router.get('/new', wrap(async (req, res) => renderForm(res, {}, false)));
  router.post('/', wrap(async (req, res) => {
    const data = Object.fromEntries(config.fields.map(field => [field.key, typeof req.body[field.key] === 'string' ? req.body[field.key].trim() : '']));
    if (resource === 'categories' && data.description === '') data.description = null;
    if (req.file && !imageTypeFor(req.file)) return renderForm(res, data, false, 'Upload a valid JPEG, PNG, or WebP image.', 400);
    try {
      const response = await api.post(endpoint, data);
      if (resource === 'equipment' && req.file) {
        if (!response.data || !positiveId(String(response.data.id))) {
          return renderForm(res, data, false, 'Equipment was created, but the image could not be associated with its record.', 502);
        }
        try {
          await saveEquipmentImage(response.data.id, req.file);
        } catch (error) {
          console.error('Equipment was created but its image could not be saved:', error.message);
          return renderForm(res, data, false, 'Equipment was created, but its image could not be saved. Edit the equipment and try the upload again.', 500);
        }
      }
      res.redirect(303, `${endpoint}?notice=created`);
    } catch (error) {
      const failure = safeError(error);
      await renderForm(res, data, false, failure.message, failure.status);
    }
  }));
  router.use('/:id', (req, res, next) => {
    if (!positiveId(req.params.id)) return res.status(404).render('error', { title: 'Not found', message: 'This record could not be found.' });
    next();
  });
  router.get('/:id', wrap(async (req, res) => {
    const record = (await api.get(`${endpoint}/${req.params.id}`)).data;
    res.render('resource-detail', { title: `${config.singular} Details`, config, resource, record, imageFor, error: null });
  }));
  router.get('/:id/edit', wrap(async (req, res) => {
    const record = (await api.get(`${endpoint}/${req.params.id}`)).data;
    await renderForm(res, record, true);
  }));
  router.post('/:id/update', wrap(async (req, res) => {
    const record = Object.fromEntries(config.fields.map(field => [field.key, typeof req.body[field.key] === 'string' ? req.body[field.key].trim() : '']));
    record.id = req.params.id;
    if (resource === 'categories' && record.description === '') record.description = null;
    const data = { ...record };
    delete data.id;
    if (resource === 'equipment') {
      if (!/^\d+$/.test(req.body.expectedquantityavailable || '') || Number(req.body.expectedquantityavailable) > 4294967295) {
        return renderForm(res, record, true, 'Reload the equipment record before saving.', 400);
      }
      data.expectedquantityavailable = req.body.expectedquantityavailable;
      record.expectedquantityavailable = req.body.expectedquantityavailable;
    }
    if (req.file && !imageTypeFor(req.file)) return renderForm(res, record, true, 'Upload a valid JPEG, PNG, or WebP image.', 400);
    try {
      await api.put(`${endpoint}/${req.params.id}`, data);
      if (resource === 'equipment' && req.file) {
        try {
          await saveEquipmentImage(req.params.id, req.file);
        } catch (error) {
          console.error('Equipment was updated but its image could not be saved:', error.message);
          return renderForm(res, record, true, 'Equipment was updated, but its image could not be saved. Check the current image before trying the upload again.', 500);
        }
      }
      res.redirect(303, `${endpoint}/${req.params.id}?notice=updated`);
    } catch (error) {
      const failure = safeError(error);
      if (resource === 'equipment' && failure.status === 409) {
        const latest = (await api.get(`${endpoint}/${req.params.id}`)).data;
        record.expectedquantityavailable = latest.quantityavailable;
        return renderForm(res, record, true, `Stock changed since this form was opened. Current available stock is ${latest.quantityavailable}. Review your changes before saving.`, 409);
      }
      await renderForm(res, record, true, failure.message, failure.status);
    }
  }));
  router.post('/:id/delete', wrap(async (req, res) => {
    try {
      await api.delete(`${endpoint}/${req.params.id}`);
      if (resource === 'equipment') {
        try {
          await removeEquipmentImages(req.params.id);
        } catch (error) {
          console.error('Equipment was deleted but its local image could not be removed:', error.message);
        }
      }
      res.redirect(303, `${endpoint}?notice=deleted`);
    } catch (error) {
      const failure = safeError(error);
      const record = (await api.get(`${endpoint}/${req.params.id}`)).data;
      res.status(failure.status).render('resource-detail', { title: `${config.singular} Details`, config, resource, record, imageFor, error: failure.message });
    }
  }));
  return router;
};
