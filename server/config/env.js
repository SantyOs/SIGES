const path = require('node:path');

const root = path.resolve(__dirname, '../..');
try {
  process.loadEnvFile(path.join(root, '.env'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const port = Number(process.env.PORT || 1337);
const defaultOrigins = [
  'http://127.0.0.1:5173', 'http://localhost:5173',
  'http://127.0.0.1:' + port, 'http://localhost:' + port,
];
module.exports = {
  root,
  port,
  host: process.env.SIGES_HOST || '127.0.0.1',
  databasePath: path.resolve(root, process.env.DATABASE_PATH || './data/siges.sqlite'),
  origins: (process.env.APP_ORIGIN || defaultOrigins.join(','))
    .split(',').map((origin) => origin.trim()),
  secureCookie: process.env.COOKIE_SECURE === 'true',
  notificationUrl: process.env.NOTIFICATIONS_URL || 'http://127.0.0.1:4100',
  demoEmail: process.env.DEMO_EMAIL,
  demoPassword: process.env.DEMO_PASSWORD,
  gemini: {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL,
    timeoutMs: process.env.GEMINI_TIMEOUT_MS,
  },
};

