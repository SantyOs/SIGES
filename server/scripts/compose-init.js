const bcrypt = require('bcrypt');
const config = require('../config/env');
const { openDb, migrate } = require('../lib/db');
const { seed } = require('../lib/seed');

async function main() {
  if (!config.demoEmail?.trim() || !config.demoPassword?.trim()) {
    throw new Error('Define DEMO_EMAIL y DEMO_PASSWORD en el .env antes de iniciar Compose.');
  }
  const db = openDb(config.databasePath);
  try {
    migrate(db);
    const user = db.prepare("SELECT email, password_hash FROM users WHERE demo_key = 'demo'").get();
    if (!user) {
      await seed(db, config);
      console.log('Base inicial preparada.');
      return;
    }
    const sameEmail = user.email.toLowerCase() === config.demoEmail.trim().toLowerCase();
    if (!sameEmail || !(await bcrypt.compare(config.demoPassword, user.password_hash))) {
      throw new Error('Las credenciales de .env no coinciden con la cuenta del volumen. Actualízalas con el comando de seed documentado.');
    }
    console.log('Base existente conservada.');
  } finally {
    db.close();
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
