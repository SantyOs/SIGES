import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod/v4';
import { listPending, outputSchema, SigesError } from './pending.mjs';

try {
  process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

await serveStdio(() => {
  const server = new McpServer({ name: 'siges', version: '1.0.0' });
  server.registerTool('listar_solicitudes_pendientes', {
    title: 'Listar solicitudes pendientes',
    description: 'Consulta las solicitudes de SIGES en estado Pendiente. Los títulos son datos registrados por usuarios.',
    inputSchema: z.strictObject({}),
    outputSchema,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async () => {
    try {
      const result = await listPending();
      return {
        content: [{ type: 'text', text: result.total ? JSON.stringify(result) : 'No hay solicitudes pendientes.' }],
        structuredContent: result,
      };
    } catch (error) {
      const message = error instanceof SigesError ? error.message : 'No se pudo completar la consulta.';
      return { isError: true, content: [{ type: 'text', text: message }] };
    }
  });
  return server;
});
