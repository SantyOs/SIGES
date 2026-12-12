const { Sails } = require('sails');
const { openDb, migrate } = require('./lib/db');
const { makeRoutes } = require('./lib/routes');
const config = require('./config/env');

function start(settings = config) {
  const db = openDb(settings.databasePath);
  migrate(db);
  const sails = new Sails();
  const routes = makeRoutes(db, settings);

  return new Promise((resolve, reject) => {
    sails.lift({
      appPath: __dirname,
      host: settings.host || '127.0.0.1',
      explicitHost: settings.host || '127.0.0.1',
      port: settings.port,
      hooks: { grunt: false, orm: false, sockets: false, pubsub: false, session: false, views: false },
      blueprints: { actions: false, rest: false, shortcuts: false },
      routes,
      http: {
        middleware: {
          responseHeaders(_req, res, next) {
            res.set('X-Content-Type-Options', 'nosniff');
            res.set('X-Frame-Options', 'DENY');
            res.set('Referrer-Policy', 'same-origin');
            next();
          },
          parseFailures(error, _req, res, next) {
            if (error.status !== 400 && error.status !== 413) return next(error);
            return res.status(error.status).json({
              code: 'CUERPO_INVALIDO', message: 'El cuerpo de la petición no es válido.',
            });
          },
          order: ['responseHeaders', 'cookieParser', 'bodyParser', 'parseFailures', 'router'],
        },
      },
      log: { level: 'warn' },
    }, (error) => {
      if (error) {
        db.close();
        return reject(error);
      }
      resolve({
        sails, db,
        close: () => new Promise((done) => sails.lower(() => { db.close(); done(); })),
      });
    });
  });
}

if (require.main === module) {
  start().then((app) => {
    console.log('SIGES disponible en http://127.0.0.1:' + config.port);
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => app.close());
  }).catch((error) => { console.error(error.message); process.exitCode = 1; });
}

module.exports = { start };
