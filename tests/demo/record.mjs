import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { createTestAccount } from '../support/demo-account.mjs';
import { startNotifications } from '../support/start-notifications.mjs';

const account = createTestAccount();
const demo = { email: account.SIGES_TEST_EMAIL, password: account.SIGES_TEST_PASSWORD };
const output = path.resolve(process.argv[2] || 'test-results/demo');
mkdirSync(output, { recursive: true });
const app = spawn(process.execPath, ['tests/support/run-server.mjs'], {
  env: { ...process.env, ...account, SIGES_TEST_PORT: '17339', SIGES_TEST_NOTIFICATION_PORT: '17411' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
const exited = once(app, 'exit');
let browser;
let stopNotifications;
try {
  await new Promise((resolve, reject) => {
    app.stdout.on('data', (chunk) => {
      if (String(chunk).includes('Entorno de pruebas disponible')) resolve();
    });
    app.once('error', reject);
    app.once('exit', () => reject(new Error('El servidor de demostración cerró al iniciar.')));
  });
  stopNotifications = await startNotifications(17411);
  browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    recordVideo: { dir: output, size: { width: 1280, height: 800 } },
  });
  const page = await context.newPage();
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const caption = (text) => page.evaluate((value) => {
    let box = document.getElementById('demo-caption');
    if (!box) {
      box = document.createElement('aside');
      box.id = 'demo-caption';
      box.style.cssText = 'position:fixed;top:9px;left:50%;transform:translateX(-50%);' +
        'z-index:9999;max-width:85vw;padding:14px 24px;background:#10213c;color:white;' +
        'border:1px solid #6195e8;border-radius:10px;box-shadow:0 8px 28px #15274b55;' +
        'font:600 18px Segoe UI,system-ui,sans-serif;pointer-events:none;text-align:center';
      document.body.append(box);
    }
    box.textContent = value;
  }, text);

  await page.goto('http://127.0.0.1:17339/login');
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
  await page.screenshot({ path: path.join(output, 'login.png') });
  await caption('SIGES · Sistema Inteligente de Gestión de Solicitudes');
  await delay(3000);
  await page.getByLabel('Correo electrónico').fill(demo.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(demo.password);
  await caption('Acceso local con el usuario ficticio de demostración.');
  await delay(1900);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page.getByRole('region', { name: 'Total de solicitudes' })).toContainText('5');
  await page.screenshot({ path: path.join(output, 'solicitudes.png') });
  await caption('El panel muestra el total de solicitudes y cuántas están pendientes.');
  await delay(3000);
  await page.getByLabel('Prioridad', { exact: false }).selectOption('Alta');
  await expect(page.getByText('2 resultados')).toBeVisible();
  await caption('El filtro de prioridad muestra las dos solicitudes con prioridad alta.');
  await delay(2700);
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await page.getByRole('link', { name: 'Nueva solicitud' }).click();
  await page.getByLabel('Título').fill('Revisar el portal de facturación');
  await page.getByLabel('Descripción').fill('La oficina de prueba informa un error al emitir una factura ficticia.');
  await page.getByLabel('Área').selectOption('Tecnología');
  await page.getByLabel('Prioridad').selectOption('Alta');
  await caption('Se registra una solicitud interna con prioridad alta.');
  await delay(3100);
  await page.getByRole('button', { name: 'Crear solicitud' }).click();
  await expect(page.getByText('Análisis de IA')).toBeVisible();
  await caption('SIGES guarda la solicitud y un análisis de IA simulado. Sus campos son sugerencias.');
  await delay(3800);
  const send = page.getByRole('button', { name: 'Enviar notificación' });
  await send.click();
  const received = page.getByText('Notificación recibida.', { exact: false });
  await expect(received).toBeVisible();
  await received.scrollIntoViewIfNeeded();
  await caption('Sails envió un POST al simulador local en el puerto 17411. El servicio respondió 201.');
  await delay(4300);
  await stopNotifications();
  stopNotifications = null;
  await caption('Ahora detenemos el proceso del simulador para comprobar el fallo.');
  await delay(2800);
  await send.click();
  const failure = page.getByRole('alert');
  await expect(failure).toContainText('No pudimos enviar');
  await failure.scrollIntoViewIfNeeded();
  await caption('El servicio está detenido. SIGES advierte el fallo y conserva la solicitud.');
  await delay(4400);
  stopNotifications = await startNotifications(17411);
  await send.click();
  await expect(received).toBeVisible();
  await received.scrollIntoViewIfNeeded();
  await caption('Tras reiniciar el simulador, el reintento manual vuelve a funcionar.');
  await delay(3800);
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByLabel('Estado').selectOption('En curso');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Cambios guardados.')).toBeVisible();
  await caption('El cambio a En curso queda guardado en SQLite.');
  await delay(3000);
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
  await caption('Sesión cerrada · SIGES');
  await delay(2300);
  const video = page.video();
  await context.close();
  const filename = path.join(output, 'SIGES-demo.webm');
  await video.saveAs(filename);
  await video.delete();
  console.log(filename);
} finally {
  await stopNotifications?.();
  await browser?.close();
  if (app.exitCode === null && app.signalCode === null) app.kill();
  await exited;
}
