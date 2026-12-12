# SIGES

<img src="client/public/brand/siges.png" width="240" alt="Logo de SIGES">

**Sistema Inteligente de Gestión de Solicitudes**

Solicitudes simples. Soluciones inteligentes.

Aplicación web local para gestionar solicitudes internas ficticias. Incluye análisis local simulado o con Gemini al crear solicitudes y un simulador HTTP de notificaciones que se ejecuta de forma independiente.

## Arranque local

Se verificó con Node **22.19.0** y npm **11.10.1** en Windows. El frontend, Sails y MCP comparten el `package-lock.json` de la raíz. El servicio de notificaciones tiene sus propias dependencias y archivo de bloqueo. SQLite está incorporado en el proyecto mediante una dependencia de Node. Los únicos accesos de red requeridos para preparar el entorno son la instalación de dependencias y, para las pruebas, la descarga de Chromium.

```powershell
npm ci
npm ci --prefix notifications-service
Copy-Item .env.example .env
notepad .env
```

En el `.env` de la raíz, escribe un correo ficticio de tu elección en `DEMO_EMAIL` y una contraseña que elijas en `DEMO_PASSWORD`. Ambas variables vienen vacías en la plantilla. Si tu contraseña contiene espacios o `#`, escríbela entre comillas en el archivo. Guarda los cambios y ejecuta:

```powershell
npm run db:migrate
npm run db:seed
npm run dev
```

Abre [http://127.0.0.1:5173](http://127.0.0.1:5173) e ingresa con el correo y la contraseña de tu `.env`. Para cambiar cualquiera de los dos, edita el archivo y ejecuta otra vez `npm run db:seed`. El seed actualiza la cuenta de demostración, invalida sus sesiones anteriores y conserva las solicitudes existentes. Si falta alguna solicitud de ejemplo, la repone. El archivo `.env` se mantiene fuera de Git.

Para la demo compilada, detén `npm run dev` y ejecuta:

```powershell
npm run build
npm start
```

Abre [http://127.0.0.1:1337](http://127.0.0.1:1337).

## Servicio de notificaciones

El simulador vive en [`notifications-service/`](notifications-service/README.md) y se arranca en otra terminal. Desde la raíz, funciona con cualquiera de estos comandos:

```powershell
npm run notifications
# Equivalente al arranque directo del paquete independiente:
npm --prefix notifications-service start
```

Escucha en `127.0.0.1:4100` y puede iniciarse aunque SIGES esté detenido. `npm run dev` levanta Vite y Sails. Para simular una caída, pulsa **Ctrl+C** en la terminal del microservicio, intenta el envío en SIGES, vuélvelo a iniciar y reintenta desde el detalle. La solicitud se conserva.

La PWA se comprueba con la demo compilada. Usa la opción de instalación del navegador si está disponible. Para comprobar el modo sin conexión, abre la aplicación, deja que el service worker tome el control, activa el modo sin red del navegador y recarga. Cuando vuelva la red, SIGES retomará la vista si la sesión sigue activa. La caché solo almacena recursos públicos.

### Configuración

| Variable | Uso |
|---|---|
| `DATABASE_PATH` | Archivo SQLite, por defecto `./data/siges.sqlite`. |
| `DEMO_EMAIL`, `DEMO_PASSWORD` | Correo y contraseña de prueba que defines en `.env`. El seed crea o actualiza la cuenta. |
| `PORT`, `APP_ORIGIN` | Puerto de Sails y lista de orígenes permitidos para operaciones de escritura. |
| `NOTIFICATIONS_URL` | URL del simulador que utiliza Sails. Para cambiar el puerto del simulador, configura `NOTIFICATIONS_PORT` en `notifications-service/.env`. |
| `COOKIE_SECURE` | `false` para loopback HTTP. Usar `true` al servir mediante HTTPS. |

Para preparar una base desde cero sin perder la anterior, detén SIGES, cambia `DATABASE_PATH` a un nombre nuevo y ejecuta las migraciones y el seed otra vez. Los archivos SQLite y `.env` quedan excluidos de Git.

## Análisis con Gemini (opcional)

Crea una clave en [Google AI Studio](https://aistudio.google.com/apikey) y ponla en el `.env` de la raíz. La evaluación local puede ejecutarse dejando la clave vacía.

```dotenv
GEMINI_API_KEY=
GEMINI_MODEL=
GEMINI_TIMEOUT_MS=5000
```

- `GEMINI_API_KEY` es la única credencial del proveedor. Se utiliza únicamente en Sails, mediante una cabecera de la API de Google.
- `GEMINI_MODEL` vacío consulta los modelos de esa clave y prioriza Gemini Flash-Lite o Flash estables con soporte para `generateContent`. Si indicas un identificador, se usa ese modelo. Al elegir automáticamente, si un modelo reporta que no está disponible, se intenta un segundo modelo dentro de la misma espera.
- `GEMINI_TIMEOUT_MS` limita la espera total a 5000 ms por defecto. Acepta un entero entre 1 y 9000 ms. Reinicia Sails al modificar estas variables.
- **Gemini** identifica una respuesta real validada. **Respaldo local** identifica un análisis generado por reglas si Gemini falla, agota su cuota, excede la espera o devuelve datos inválidos. **Simulado** se usa cuando no hay clave y en el seed. El origen se guarda con el análisis.
- Al activar Gemini se envían a Google el título, la descripción, el área, el estado y la prioridad de la nueva solicitud. Mantén datos ficticios para esta prueba.

## Arquitectura

```mermaid
flowchart LR
  W["React / Vite · PWA"] -->|"Axios · /api"| S["Sails.js"]
  S --> D["SQLite · datos y sesiones"]
  S --> A["Reglas · análisis local"]
  S -.-> G["Gemini · opcional"]
  M["Cliente MCP local"] -->|"stdio"| K["MCP · listar pendientes"]
  K -->|"Consulta autenticada"| S
  S -->|"HTTP POST /notificaciones"| N["Proceso local de notificaciones"]
```

- `client/` contiene la interfaz y la PWA. En desarrollo, Vite reenvía `/api` a Sails. Para una demo compilada, Sails sirve también la interfaz y sus recursos.
- `server/` contiene rutas explícitas, validación, lógica y repositorios SQLite. `users` se relaciona con sus `sessions` y `solicitudes`. Cada solicitud tiene un `analisis`, que se elimina junto con ella. Las migraciones y el seed pueden volver a ejecutarse.
- La contraseña de demostración se guarda como un hash bcrypt. La cookie de sesión es opaca y el servidor conserva su hash. Las sesiones duran ocho horas. Las operaciones de escritura comprueban el origen y, cuando requieren sesión, el token CSRF. El listado no distingue por propietario porque hay un solo rol interno.
- Al crear una solicitud, el análisis sugiere área, prioridad, categoría, impacto y acción. Editar conserva el análisis inicial. El paquete `notifications-service/` usa Hono con su adaptador de Node y expone el contrato HTTP en otro proceso. No envía mensajes reales.

## API local

[Abrir contratos y ejemplos](docs/api.md).

## MCP local (opcional)

La herramienta `listar_solicitudes_pendientes` consulta la misma base de SIGES mediante Sails y exige la cuenta de demostración. El cliente la arranca por stdio. [Ver configuración de VS Code, ejecución y evidencia de la prueba](docs/mcp.md).

## Verificación

El flujo local completo funciona sin clave de Gemini. Las pruebas de integración real con Gemini requieren una clave y un modelo disponibles.


```powershell
npm test
npm run test:notifications
npm run test:mcp
npm run build
npx playwright install chromium
npm run test:e2e
npm run demo:video -- ./test-results/demo
```

Playwright arranca la demo compilada con una base independiente y temporal. El comando de video graba el recorrido real en Chromium con subtítulos y deja un WebM en el directorio seleccionado. [Consultar pruebas, evidencias de IA y nota de cierre](docs/verificacion.md).

## Plan de despliegue en AWS

Servir la PWA y la API bajo un mismo dominio HTTPS con CloudFront, un certificado de ACM y un balanceador que enrute la API a Sails en ECS Fargate. Publicar el frontend estático en S3 y mantener el servicio de notificaciones en una subred privada. El código de demo escucha en loopback. Para producción se configurarán los hosts, los orígenes autorizados y las cookies seguras, además de autenticar la comunicación con el servicio privado.

Migrar los repositorios y las sesiones de SQLite a RDS PostgreSQL antes de ejecutar varias réplicas. Guardar secretos en AWS Secrets Manager, activar copias y recuperación a un punto en el tiempo, y probar restauración. En CloudWatch, recoger registros sin datos sensibles y alertar por errores, latencia de API y fallos de notificación. El procedimiento de soporte comenzará con el diagnóstico en registros y métricas, permitirá volver a la imagen anterior desde ECS y verificará el reintento de notificaciones después de la recuperación.
