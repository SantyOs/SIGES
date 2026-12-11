const { openDb, migrate } = require('../lib/db');
const { seed } = require('../lib/seed');
const config = require('../config/env');

async function main() {
  const db = openDb(config.databasePath);
  try {
    migrate(db);
    if (process.argv[2] === 'seed') {
      if (!config.demoEmail || !config.demoPassword) {
        throw new Error('Completa DEMO_EMAIL y DEMO_PASSWORD en el archivo .env de la raíz.');
      }
      await seed(db, config);
      console.log('Datos de demostración preparados.');
    } else {
      console.log('Migraciones aplicadas.');
    }
  } finally {
    db.close();
  }
}
main().catch((error) => {
  console.error('No se pudo preparar SQLite:', error.message);
  process.exitCode = 1;
});
