const resourceRouter = require('./resource');
const { configs } = require('../services/resources');
module.exports = api => resourceRouter(api, 'categories', configs.categories);
