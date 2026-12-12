import { z } from 'zod/v4';

const REQUEST_TIMEOUT_MS = 5000;
const LOGOUT_TIMEOUT_MS = 1000;

const pendingRequest = z.object({
  id: z.string(),
  titulo: z.string(),
  area: z.string(),
  prioridad: z.enum(['Baja', 'Media', 'Alta']),
  estado: z.literal('Pendiente'),
});
const pendingList = z.object({ solicitudes: z.array(pendingRequest) });
export const outputSchema = pendingList.extend({ total: z.number().int().nonnegative() });

export class SigesError extends Error {}

function localOrigin(env) {
  let url;
  try {
    url = new URL(env.MCP_SIGES_URL?.trim() || 'http://127.0.0.1:' + (env.PORT || 1337));
  } catch {
    throw new SigesError('MCP_SIGES_URL no contiene una URL local válida.');
  }
  const allowedHost = url.hostname === '127.0.0.1' || (env.MCP_DOCKER_MODE === 'true' && url.hostname === 'api');
  if (url.protocol !== 'http:' || !allowedHost
      || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new SigesError('MCP_SIGES_URL debe ser el origen HTTP local de SIGES.');
  }
  return url.origin;
}

export async function listPending(env = process.env) {
  const email = env.DEMO_EMAIL?.trim();
  const password = env.DEMO_PASSWORD;
  if (!email || !password?.trim()) {
    throw new SigesError('Configura DEMO_EMAIL y DEMO_PASSWORD en el .env local.');
  }

  const origin = localOrigin(env);
  const requestSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  let session;
  try {
    const login = await fetch(origin + '/api/auth/login', {
      method: 'POST', redirect: 'error', signal: requestSignal,
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!login.ok) {
      await login.body?.cancel();
      if (login.status === 401) {
        throw new SigesError('SIGES rechazó las credenciales de la cuenta de prueba.');
      }
      if (login.status === 403) {
        throw new SigesError('SIGES no permite el origen local del MCP. Revisa APP_ORIGIN.');
      }
      if (login.status === 429) {
        throw new SigesError('SIGES limitó los intentos de inicio de sesión. Espera antes de reintentar.');
      }
      throw new SigesError('No se pudo iniciar sesión en SIGES.');
    }

    const cookie = login.headers.getSetCookie()
      .map((value) => value.split(';', 1)[0])
      .find((value) => value.startsWith('siges_session='));
    const { csrfToken } = await login.json();
    if (!cookie || typeof csrfToken !== 'string' || !csrfToken) {
      throw new SigesError('SIGES devolvió una sesión incompleta.');
    }
    session = { cookie, csrfToken };

    const response = await fetch(origin + '/api/solicitudes?estado=Pendiente', {
      redirect: 'error', signal: requestSignal, headers: { Cookie: session.cookie },
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new SigesError('No se pudo consultar las solicitudes pendientes.');
    }

    const result = pendingList.safeParse(await response.json());
    if (!result.success) {
      throw new SigesError('SIGES devolvió una lista de pendientes inválida.');
    }
    const { solicitudes } = result.data;
    return { total: solicitudes.length, solicitudes };
  } catch (error) {
    if (error instanceof SigesError) throw error;
    if (requestSignal.aborted) throw new SigesError('SIGES tardó en responder. Reintenta la consulta.');
    throw new SigesError('No se pudo conectar con SIGES. Comprueba que Sails esté en ejecución.');
  } finally {
    if (session) {
      try {
        const logout = await fetch(origin + '/api/auth/logout', {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(LOGOUT_TIMEOUT_MS),
          headers: { Origin: origin, Cookie: session.cookie, 'X-CSRF-Token': session.csrfToken },
        });
        await logout.body?.cancel();
      } catch {
        // No sustituye el resultado de la consulta por un fallo al cerrar la sesión.
      }
    }
  }
}
