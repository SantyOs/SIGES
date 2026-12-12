import { randomBytes } from 'node:crypto';

export function createTestAccount() {
  return {
    SIGES_TEST_EMAIL: 'prueba-' + randomBytes(4).toString('hex') + '@siges.test',
    SIGES_TEST_PASSWORD: randomBytes(24).toString('base64url'),
  };
}

export function readTestAccount() {
  const { SIGES_TEST_EMAIL: email, SIGES_TEST_PASSWORD: password } = process.env;
  if (!email || !password) throw new Error('El entorno de pruebas requiere una cuenta temporal.');
  return { email, password };
}
