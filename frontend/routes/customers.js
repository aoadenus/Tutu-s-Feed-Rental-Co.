const resourceRouter = require('./resource');
const { configs } = require('../services/resources');
const { wrap, positiveId } = require('../services/helpers');

module.exports = api => {
  const router = resourceRouter(api, 'customers', configs.customers);
  router.get('/:id/rentals', wrap(async (req, res) => {
    if (!positiveId(req.params.id)) return res.status(404).render('error', { title: 'Not found', message: 'This customer could not be found.' });
    const summary = (await api.get(`/customers/${req.params.id}/rentals`)).data;
    res.render('customer-rentals', { title: 'Customer rentals', summary });
  }));
  return router;
};
