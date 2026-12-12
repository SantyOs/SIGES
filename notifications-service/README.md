# Simulador de notificaciones de SIGES

Microservicio HTTP local escrito en Hono. Tiene su propio manifiesto y archivo de bloqueo. Requiere Node.js 22.13 o posterior. Funciona con esta carpeta sola: no depende de Sails, Vite, SQLite ni del `.env` de SIGES.

Desde esta carpeta:

```powershell
npm ci
npm start
```

Escucha en `127.0.0.1:4100`. Para usar otro puerto, crea un archivo `.env` aquí con `NOTIFICATIONS_PORT=4100` y cambia el valor. Si lo conectas a SIGES, ajusta también `NOTIFICATIONS_URL` en el `.env` de SIGES. Para detenerlo, pulsa **Ctrl+C** en su terminal.

## Contrato HTTP

`POST /notificaciones` requiere `Content-Type: application/json`. Ejemplo:

```powershell
curl.exe -i --json '{"solicitud_id":"SOL-001","titulo":"Prueba de facturación","prioridad":"Alta"}' http://127.0.0.1:4100/notificaciones
```

| Entrada | Respuesta |
|---|---|
| Identificador y título no vacíos, con prioridad `Baja`, `Media` o `Alta`. | `201` y `{"id":"NOT-…","estado":"recibida"}`. Cada envío genera un ID. |
| JSON inválido, tipo de contenido incorrecto, cuerpo mayor de 8 KiB o campos inválidos. | `400` y `{"error":"datos_invalidos"}`. |

La respuesta simula la recepción del envío. El servicio no envía mensajes reales ni conserva datos. Ejecuta `npm test` dentro de esta carpeta para verificar el contrato.
