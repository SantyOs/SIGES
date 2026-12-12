import { spawn } from 'node:child_process';
import { once } from 'node:events';

export async function startNotifications(port) {
  const child = spawn(process.execPath, ['notifications-service/index.mjs'], {
    env: { ...process.env, NOTIFICATIONS_PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const exited = once(child, 'exit');
  await new Promise((resolve, reject) => {
    let stderr = '';
    child.stderr.on('data', (data) => { stderr += data; });
    child.stdout.once('data', resolve);
    child.once('error', reject);
    child.once('exit', () => reject(new Error('El simulador cerró antes de iniciar. ' + stderr)));
  });
  return async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await exited;
  };
}
