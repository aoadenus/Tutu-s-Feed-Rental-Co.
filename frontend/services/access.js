const crypto = require('node:crypto');

module.exports = function access(env = process.env) {
  const { DEMO_USER: user, DEMO_PASSWORD: password } = env;
  if (env.NODE_ENV === 'production' && (!user || !password || password.length < 16)) {
    throw new Error('Production requires DEMO_USER and DEMO_PASSWORD (at least 16 characters)');
  }
  if (!user && !password) return (req, res, next) => next();
  if (!user || !password || user.includes(':')) throw new Error('Invalid demo access configuration');
  const digest = value => crypto.createHash('sha256').update(value).digest();
  const expected = digest(`${user}:${password}`);
  return (req, res, next) => {
    const match = /^Basic ([A-Za-z0-9+/]+=*)$/i.exec(req.get('authorization') || '');
    if (match && crypto.timingSafeEqual(digest(Buffer.from(match[1], 'base64').toString('utf8')), expected)) return next();
    res.set('WWW-Authenticate', 'Basic realm="Tutu Rental", charset="UTF-8"');
    res.set('Cache-Control', 'no-store');
    return res.status(401).send('Sign in to continue.');
  };
};
