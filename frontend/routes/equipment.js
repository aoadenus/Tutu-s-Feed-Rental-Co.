const resourceRouter = require('./resource');
const { configs } = require('../services/resources');
module.exports = api => resourceRouter(api, 'equipment', configs.equipment);
