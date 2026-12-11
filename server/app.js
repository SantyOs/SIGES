const path = require('node:path');
const fs = require('node:fs');
const { Sails } = require('sails');
const { openDb, migrate } = require('./lib/db');
const { makeRoutes } = require('./lib/routes');
const config = require('./config/env');

function start(settings = config) {
  const db = openDb(settings.databasePath);
  migrate(db);
  const sails = new Sails();
  const dist = path.join(config.root, 'client', 'dist');
  const index = path.join(dist, 'index.html');
  const routes = makeRoutes(db, settings);
  for (const url of ['/', '/login', '/solicitudes', '/solicitudes/nueva', '/solicitudes/:id', '/solicitudes/:id/editar']) {
    routes['GET ' + url] = (_req, res) => {
      if (!fs.existsSync(index)) return res.status(404).send('Compila el cliente con npm run build o usa Vite.');
      res.sendFile(index);
    };
  }

  return new Promise((resolve, reject) => {
    sails.lift({
      appPath: __dirname,
      host: '127.0.0.1',
      explicitHost: '127.0.0.1',
      port: settings.port,
      hooks: { grunt: false, orm: false, sockets: false, pubsub: false, session: false, views: false },
      blueprints: { actions: false, rest: false, shortcuts: false },
      paths: { public: dist },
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
          order: ['responseHeaders', 'cookieParser', 'bodyParser', 'parseFailures', 'poweredBy', 'router', 'www'],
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
