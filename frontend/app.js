require('dotenv').config({ path: require('node:path').join(__dirname, '.env') });
const express = require('express');
const path = require('node:path');
const cookieParser = require('cookie-parser');
const { createApi, safeError } = require('./services/api');
const csrf = require('./services/csrf');
const access = require('./services/access');
const { money, dateLabel } = require('./services/helpers');
const { uploadEquipmentImage, imageDirectory } = require('./services/resources');

function createApp(options = {}) {
  const app = express();
  const apiKey = options.apiKey || process.env.FLASK_API_KEY;
  if (process.env.NODE_ENV === 'production' && !apiKey) {
    throw new Error('FLASK_API_KEY is required in production');
  }
  const api = options.api || createApi(process.env.API_BASE_URL, apiKey);
  const secret = options.csrfSecret || process.env.CSRF_SECRET;
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));
  app.disable('x-powered-by');
  app.get('/healthz', (req, res) => res.json({ status: 'running' }));
  app.use(access());
  app.use('/images/equipment', express.static(imageDirectory));
  app.use(express.urlencoded({ extended: false, limit: '32kb' }));
  app.use(cookieParser());
  app.use(express.static(path.join(__dirname, 'public')));
  app.use((req, res, next) => {
    res.locals.path = req.path;
    res.locals.money = money;
    res.locals.dateLabel = dateLabel;
    res.locals.notice = ({ created: 'Record created.', updated: 'Changes saved.', deleted: 'Record deleted.' })[req.query.notice] || '';
    next();
  });
  app.post('/equipment', uploadEquipmentImage);
  app.post('/equipment/:id/update', uploadEquipmentImage);
  app.use(csrf(secret));
  app.use('/', require('./routes/dashboard')(api));
  for (const resource of ['customers', 'categories', 'equipment', 'rentals', 'returns']) {
    app.use(`/${resource}`, require(`./routes/${resource}`)(api));
  }
  app.use('/inventory', require('./routes/inventory')(api));
  app.use((req, res) => res.status(404).render('error', { title: 'Page not found', message: 'The page you requested could not be found.' }));
  app.use((error, req, res, next) => {
    const failure = safeError(error);
    console.error('Request failed:', req.method, req.route ? req.route.path : 'unmatched route', failure.status);
    res.status(failure.status).render('error', { title: failure.status === 404 ? 'Not found' : 'Unable to load page', message: failure.message });
  });
  return app;
}

if (require.main === module) {
  const app = createApp();
  app.listen(process.env.PORT || 3000, process.env.HOST || '0.0.0.0', () => console.log('Frontend started'));
}

module.exports = { createApp };
