const { createServer } = require('node:http');
const { randomUUID } = require('node:crypto');
const { PRIORIDADES } = require('../lib/domain');
const config = require('../config/env');

function simulator() {
  return createServer(async (req, res) => {
    const respond = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    };
    if (req.method !== 'POST' || req.url !== '/notificaciones') {
      req.resume();
      return respond(404, { error: 'ruta_no_encontrada' });
    }
    if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      req.resume();
      return respond(400, { error: 'datos_invalidos' });
    }
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        size += chunk.length;
        if (size > 8192) {
          req.resume();
          return respond(400, { error: 'datos_invalidos' });
        }
        chunks.push(chunk);
      }
      const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (typeof data?.solicitud_id !== 'string' || !data.solicitud_id.trim()
        || typeof data.titulo !== 'string' || !data.titulo.trim() || !PRIORIDADES.includes(data.prioridad)) {
        return respond(400, { error: 'datos_invalidos' });
      }
      return respond(201, { id: 'NOT-' + randomUUID(), estado: 'recibida' });
    } catch {
      if (!res.destroyed) respond(400, { error: 'datos_invalidos' });
    }
  });
}

if (require.main === module) {
  const server = simulator();
  server.listen(config.notificationPort, '127.0.0.1', () => {
    console.log('Simulador disponible en http://127.0.0.1:' + config.notificationPort);
  });
}

module.exports = { simulator };
