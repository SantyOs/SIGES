const { openDb, migrate } = require('../lib/db');
const { seed } = require('../lib/seed');
const config = require('../config/env');

async function main() {
  const shouldSeed = process.argv[2] === 'seed';
  if (shouldSeed && (!config.demoEmail?.trim() || !config.demoPassword?.trim())) {
    throw new Error('Completa DEMO_EMAIL y DEMO_PASSWORD en el archivo .env de la raíz.');
  }
  const db = openDb(config.databasePath);
  try {
    migrate(db);
    if (shouldSeed) {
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
  if (error.fields?.email) console.error('DEMO_EMAIL:', error.fields.email);
  if (error.fields?.password) console.error('DEMO_PASSWORD:', error.fields.password);
  process.exitCode = 1;
});
