const { API_ERROR } = require('./domain');

async function notify(request, baseUrl, { timeoutMs = 5000, fetchImpl = fetch } = {}) {
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    const response = await fetchImpl(new URL('/notificaciones', baseUrl), {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        solicitud_id: request.id, titulo: request.titulo, prioridad: request.prioridad,
      }),
      signal,
    });
    if (response.status !== 201) {
      await response.body?.cancel();
      throw new Error('Respuesta inesperada.');
    }
    const result = await response.json();
    if (typeof result?.id !== 'string' || !/^NOT-[A-Za-z0-9-]+$/.test(result.id) || result.id.length > 80
        || result.estado !== 'recibida') throw new Error('Respuesta inválida.');
    return { id: result.id, estado: result.estado };
  } catch {
    if (signal.aborted) {
      throw new API_ERROR(504, 'NOTIFICACION_AGOTADA', 'El servicio tardó en responder. Puedes reintentar.');
    }
    throw new API_ERROR(502, 'NOTIFICACION_NO_DISPONIBLE', 'No pudimos enviar la notificación. Puedes reintentar.');
  }
}

module.exports = { notify };
