const transactionRouter = require('./transactions');
module.exports = api => transactionRouter(api, 'returns');
