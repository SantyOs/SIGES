const { randomBytes, createHash, timingSafeEqual } = require('node:crypto');
const bcrypt = require('bcrypt');
const {
  API_ERROR, CATALOGOS, credentials, validateRequest, validateFilters,
} = require('./domain');
const { requests } = require('./db');
const { notify } = require('./notification');
const { createRequestAnalyzer } = require('./gemini');

const COOKIE = 'siges_session';
const SESSION_MS = 8 * 60 * 60 * 1000;
const LOGIN_WINDOW = 15 * 60 * 1000;
const FALLBACK_HASH = bcrypt.hashSync('siges-fallback-for-validation', 12);
const token = () => randomBytes(32).toString('hex');
const digest = (value) => createHash('sha256').update(value).digest('hex');

function cookieToken(req) {
  const value = req.cookies?.[COOKIE];
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value) ? value : null;
}

function sameToken(a, b) {
  return typeof a === 'string' && /^[a-f0-9]{64}$/.test(a)
    && timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

function makeRoutes(db, config) {
  const data = requests(db);
  const analyzeRequest = createRequestAnalyzer(config.gemini);
  const accounts = db.prepare('SELECT id, email, password_hash FROM users WHERE email = ?');
  const getSession = db.prepare(`SELECT s.user_id, s.csrf_token, u.email FROM sessions s
    JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`);
  const addSession = db.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?)');
  const deleteSession = db.prepare('DELETE FROM sessions WHERE token_hash = ?');
  const expireSessions = db.prepare('DELETE FROM sessions WHERE expires_at <= ?');
  const loginAttempts = new Map();
  const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: config.secureCookie, path: '/' };

  function rateLimit(req) {
    const now = Date.now();
    const ip = req.socket.remoteAddress;
    for (const [key, value] of loginAttempts) {
      if (value.until <= now) loginAttempts.delete(key);
    }
    const state = loginAttempts.get(ip) || { count: 0, until: now + LOGIN_WINDOW };
    if (state.count >= 10) {
      throw new API_ERROR(429, 'INTENTOS_AGOTADOS', 'Demasiados intentos. Espera unos minutos antes de volver a intentar.');
    }
    state.count++;
    loginAttempts.set(ip, state);
    return ip;
  }

  function route(handler, { authenticated = true, write = false } = {}) {
    return async (req, res) => {
      res.set('Cache-Control', 'no-store');
      try {
        const rawToken = cookieToken(req);
        const session = rawToken ? getSession.get(digest(rawToken), Date.now()) : null;
        if (authenticated && !session) {
          throw new API_ERROR(401, 'SESION_REQUERIDA', 'Inicia sesión para continuar.');
        }
        if (write && (!config.origins.includes(req.get('Origin'))
          || (authenticated && !sameToken(req.get('X-CSRF-Token'), session.csrf_token)))) {
          throw new API_ERROR(403, 'ORIGEN_NO_VALIDO', 'No se pudo verificar la solicitud. Recarga e inténtalo de nuevo.');
        }
        await handler(req, res, session, rawToken);
      } catch (error) {
        if (error instanceof API_ERROR) {
          return res.status(error.status).json({ code: error.code, message: error.message, fields: error.fields });
        }
        console.error('Error interno de SIGES:', error.code || error.name);
        return res.status(500).json({ code: 'ERROR_INTERNO', message: 'No pudimos completar la operación.' });
      }
    };
  }

  function requireRequest(id) {
    const record = data.get(id);
    if (!record) throw new API_ERROR(404, 'SOLICITUD_NO_EXISTE', 'No encontramos esta solicitud.');
    return record;
  }

  return {
    'POST /api/auth/login': route(async (req, res, _session, previousToken) => {
      const ip = rateLimit(req);
      const { email, password } = credentials(req.body);
      const account = accounts.get(email);
      const matches = await bcrypt.compare(password, account?.password_hash || FALLBACK_HASH);
      if (!account || !matches) {
        throw new API_ERROR(401, 'CREDENCIALES_INVALIDAS', 'El correo o la contraseña no son correctos.');
      }
      loginAttempts.delete(ip);
      const rawToken = token();
      const csrfToken = token();
      db.transaction(() => {
        expireSessions.run(Date.now());
        if (previousToken) deleteSession.run(digest(previousToken));
        addSession.run(digest(rawToken), account.id, csrfToken, Date.now() + SESSION_MS);
      })();
      res.cookie(COOKIE, rawToken, { ...cookieOptions, maxAge: SESSION_MS });
      res.json({ user: { email: account.email }, csrfToken });
    }, { authenticated: false, write: true }),
    'GET /api/auth/session': route((req, res, session) => {
      res.json({ user: { email: session.email }, csrfToken: session.csrf_token, catalogos: CATALOGOS });
    }),
    'POST /api/auth/logout': route((req, res, _session, rawToken) => {
      deleteSession.run(digest(rawToken));
      res.clearCookie(COOKIE, cookieOptions);
      res.status(204).end();
    }, { write: true }),
    'GET /api/solicitudes': route((req, res) => res.json(data.list(validateFilters(req.query)))),
    'POST /api/solicitudes': route(async (req, res, session) => {
      const value = validateRequest(req.body);
      const analysis = await analyzeRequest(value);
      const record = data.create(value, session.user_id, { analysis });
      res.location('/api/solicitudes/' + encodeURIComponent(record.id)).status(201).json(record);
    }, { write: true }),
    'GET /api/solicitudes/:id': route((req, res) => res.json(requireRequest(req.params.id))),
    'PATCH /api/solicitudes/:id': route((req, res) => {
      requireRequest(req.params.id);
      res.json(data.update(req.params.id, validateRequest(req.body, true)));
    }, { write: true }),
    'DELETE /api/solicitudes/:id': route((req, res) => {
      requireRequest(req.params.id);
      data.remove(req.params.id);
      res.status(204).end();
    }, { write: true }),
    'POST /api/solicitudes/:id/notificaciones': route(async (req, res) => {
      const record = requireRequest(req.params.id);
      res.status(201).json(await notify(record, config.notificationUrl));
    }, { write: true }),
    'GET /api/*': { skipAssets: false, fn: route((req, res) => {
      res.status(404).json({ code: 'RUTA_NO_EXISTE', message: 'No encontramos esta ruta.' });
    }, { authenticated: false }) },
  };
}

module.exports = { makeRoutes };
