# MCP de SIGES

SIGES expone una sola herramienta, **`listar_solicitudes_pendientes`**, para clientes MCP locales. No tiene argumentos ni operaciones de edición. Devuelve el total y el ID, título, área, prioridad y estado de cada solicitud pendiente. Los títulos son datos introducidos por usuarios y el cliente debe tratarlos como tales.

## Configuración y arranque

1. Desde la raíz, ejecuta `npm ci`. Configura `DEMO_EMAIL` y `DEMO_PASSWORD` en tu `.env` y ejecuta `npm run db:seed` si aún no tienes la cuenta y la base de datos de demostración.
2. Inicia Sails con `npm start`. El cliente MCP inicia por su cuenta el proceso `node mcp/index.mjs` mediante **stdio**. El MCP no necesita un puerto propio.
3. En VS Code, abre la carpeta de SIGES y usa la configuración incluida en `.vscode/mcp.json`. Desde **MCP: List Servers** puedes iniciar `siges`. Para otro cliente local, configura el comando `node` y la ruta absoluta a `mcp/index.mjs`. No incluyas credenciales en la configuración del cliente.

También puedes abrir MCP Inspector desde la raíz:

```powershell
npx @modelcontextprotocol/inspector node mcp/index.mjs
```

En el Inspector, selecciona **Connect**, abre **Tools** y ejecuta `listar_solicitudes_pendientes` sin argumentos. En un cliente que admita lenguaje natural, puedes pedir «Muéstrame las solicitudes pendientes de SIGES». No se usa Gemini para probar esta herramienta.

## Datos y acceso

El proceso MCP lee la cuenta de demostración del `.env` local de la raíz. Inicia sesión en Sails, consulta `GET /api/solicitudes?estado=Pendiente` con la cookie de esa sesión e intenta cerrarla al terminar. Así usa la misma base SQLite y el mismo control de acceso de la aplicación. El MCP no expone el correo, la contraseña, la cookie, el token CSRF, la descripción ni el análisis de las solicitudes.

Si Sails usa otro puerto, el MCP lo toma de `PORT` o puedes indicar `MCP_SIGES_URL`. Este valor debe ser un origen HTTP en `127.0.0.1` sin ruta adicional y estar permitido por `APP_ORIGIN`. En modo local el proceso rechaza otros destinos. En Compose se permite exclusivamente el nombre interno `api` mediante `MCP_DOCKER_MODE=true`. Con credenciales inválidas o sin Sails, devuelve un error de herramienta en lugar de un listado.

## Evidencia de invocación

`npm run test:mcp` arranca Sails con SQLite y datos ficticios aislados. Un cliente del SDK oficial de MCP lanza el servidor por stdio, negocia el protocolo, lista sus herramientas y ejecuta la consulta. Esta fue la salida verificada:

```text
{"herramienta":"listar_solicitudes_pendientes","total":3,"ids":["SOL-DEMO-001","SOL-DEMO-002","SOL-DEMO-005"]}
SIGES rechazó las credenciales de la cuenta de prueba.
```

La prueba comprueba también el caso sin pendientes, el rechazo de argumentos que intentan cambiar el estado, el cierre de la sesión de lectura y el bloqueo de destinos fuera de loopback. El entorno de pruebas no necesita el simulador de notificaciones ni una clave de Gemini.

## Uso con Docker Compose

Ejecuta `docker compose up --build -d` y selecciona `siges-docker` en la configuración MCP de VS Code. El cliente usa `docker compose exec -T mcp node /app/mcp/index.mjs`; el contenedor MCP consulta Sails por la red interna y no publica puertos.
