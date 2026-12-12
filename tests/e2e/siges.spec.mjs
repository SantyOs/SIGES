import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readTestAccount } from '../support/demo-account.mjs';
import { startNotifications } from '../support/start-notifications.mjs';

const demo = readTestAccount();

async function login(page, password = demo.password) {
  await page.getByLabel('Correo electrónico').fill(demo.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
}

test('login, acceso protegido, CRUD, filtros y accesibilidad', async ({ page, request }, info) => {
  const title = 'Solicitud Playwright ' + info.project.name;
  expect((await request.get('/api/solicitudes')).status()).toBe(401);
  await page.goto('/solicitudes');
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Correo electrónico')).toBeFocused();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await login(page, 'contraseña-incorrecta');
  await expect(page.getByRole('alert')).toContainText('no son correctos');
  await login(page);
  await expect(page.getByRole('heading', { name: 'Solicitudes', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Total de solicitudes' })).toContainText('5');
  await expect(page.getByRole('region', { name: 'Solicitudes pendientes' })).toContainText('3');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('link', { name: 'Nueva solicitud' }).click();
  await page.getByLabel('Título').fill(title);
  await page.getByLabel('Descripción').fill('<strong>Texto ficticio</strong>');
  await page.getByLabel('Área').selectOption('Tecnología');
  await page.getByLabel('Prioridad').selectOption('Alta');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: 'Crear solicitud' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByText('Simulado', { exact: true })).toBeVisible();
  await expect(page.getByText('<strong>Texto ficticio</strong>', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByLabel('Estado').selectOption('Resuelta');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Cambios guardados.')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('link', { name: 'Volver a solicitudes' }).click();
  await page.getByLabel('Estado', { exact: false }).selectOption('Resuelta');
  await page.getByLabel('Prioridad', { exact: false }).selectOption('Alta');
  await page.getByLabel('Área', { exact: false }).selectOption('Tecnología');
  await expect(page.getByRole('link', { name: title, exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Total de solicitudes' })).toContainText('6');
  await page.getByLabel('Área', { exact: false }).selectOption('Operaciones');
  await expect(page.getByRole('heading', { name: 'No hay solicitudes' })).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await page.getByRole('link', { name: title, exact: true }).click();
  await page.getByRole('button', { name: 'Eliminar', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.getByRole('button', { name: 'Eliminar', exact: true }).click();
  await page.getByRole('button', { name: 'Sí, eliminar' }).click();
  await expect(page.getByText('Solicitud eliminada.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Total de solicitudes' })).toContainText('5');
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
});

test('notificación HTTP, simulador detenido y reintento', async ({ page, request }) => {
  let stop = await startNotifications(17410);
  try {
    await page.goto('/login');
    await login(page);
    await page.getByRole('link', { name: 'Error al generar facturas', exact: true }).click();
    const invalid = await request.post('http://127.0.0.1:17410/notificaciones', { data: { prioridad: 'Urgente' } });
    expect(invalid.status()).toBe(400);
    expect(await invalid.json()).toEqual({ error: 'datos_invalidos' });
    const send = page.getByRole('button', { name: 'Enviar notificación' });
    await send.click();
    await expect(page.getByText('Notificación recibida.', { exact: false })).toBeVisible();
    await stop(); stop = null;
    await send.click();
    await expect(page.getByRole('alert')).toContainText('No pudimos enviar la notificación');
    await expect(page.getByRole('heading', { name: 'Error al generar facturas' })).toBeVisible();
    stop = await startNotifications(17410);
    await send.click();
    await expect(page.getByText('Notificación recibida.', { exact: false })).toBeVisible();
  } finally { await stop?.(); }
});

test('PWA instalada en el origen, navegación offline y sesión al reconectar', async ({ page, context, request }) => {
  const manifest = await request.get('/manifest.webmanifest');
  expect(manifest.ok()).toBeTruthy();
  expect(await manifest.json()).toMatchObject({
    name: 'Sistema Inteligente de Gestión de Solicitudes', short_name: 'SIGES', display: 'standalone',
  });
  await page.goto('/login');
  await login(page);
  await page.getByRole('link', { name: 'Error al generar facturas', exact: true }).click();
  const detailUrl = page.url();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await expect(page.getByRole('heading', { name: 'Sin conexión' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sin conexión' })).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByRole('heading', { name: 'Error al generar facturas' })).toBeVisible();
  await expect(page).toHaveURL(detailUrl);
  await context.setOffline(true);
  await expect(page.getByRole('heading', { name: 'Sin conexión' })).toBeVisible();
  await context.clearCookies();
  await context.setOffline(false);
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
});

test('API no disponible lleva al login y permite recuperar el acceso', async ({ page }) => {
  const sessionUrl = '**/api/auth/session';
  const unavailable = (route) => route.fulfill({ status: 500, body: 'Vite proxy error' });
  await page.route(sessionUrl, unavailable);
  await page.goto('/solicitudes');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('No pudimos conectar con SIGES');
  await expect(page.getByRole('heading', { name: 'Solicitudes', exact: true })).not.toBeVisible();

  await page.unroute(sessionUrl, unavailable);
  await page.getByRole('button', { name: 'Reintentar conexión' }).click();
  await expect(page.getByRole('alert')).not.toBeVisible();
  await login(page);
  await expect(page).toHaveURL(/\/solicitudes$/);
});
