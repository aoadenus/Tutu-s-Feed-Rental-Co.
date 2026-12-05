const crypto = require('node:crypto');

function csrf(secret) {
  if (!secret || secret.length < 32) throw new Error('CSRF_SECRET must contain at least 32 characters');
  const sign = value => crypto.createHmac('sha256', secret).update(value).digest('hex');
  const valid = token => {
    if (typeof token !== 'string' || !/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(token)) return false;
    const [value, signature] = token.split('.');
    return crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(sign(value), 'hex'));
  };

  return (req, res, next) => {
    let token = req.cookies.csrf;
    if (!valid(token)) {
      const value = crypto.randomBytes(32).toString('hex');
      token = `${value}.${sign(value)}`;
      res.cookie('csrf', token, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/' });
    }
    res.locals.csrfToken = token;
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const submitted = req.body && req.body._csrf;
      if (!valid(req.cookies.csrf) || !valid(submitted) ||
          submitted.length !== req.cookies.csrf.length ||
          !crypto.timingSafeEqual(Buffer.from(submitted), Buffer.from(req.cookies.csrf))) {
        return res.status(403).render('error', { title: 'Request expired', message: 'Please reload the page and try again.' });
      }
    }
    next();
  };
}

module.exports = csrf;
