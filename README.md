# SIGES

<img src="client/public/brand/siges.png" width="240" alt="Logo de SIGES">

**Sistema Inteligente de Gestión de Solicitudes**

Solicitudes simples. Soluciones inteligentes.

Aplicación web local para gestionar solicitudes internas ficticias. Incluye un análisis simulado al crear solicitudes y un simulador HTTP de notificaciones que se ejecuta de forma independiente.

## Arranque local

Se verificó con Node **22.19.0** y npm **11.10.1** en Windows. Se usa un solo `package-lock.json`. SQLite está incorporado en el proyecto mediante una dependencia de Node. Los únicos accesos de red requeridos para preparar el entorno son la instalación de dependencias y, para las pruebas, la descarga de Chromium.

```powershell
npm ci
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

Abre [http://127.0.0.1:1337](http://127.0.0.1:1337). En otra terminal ejecuta `npm run notifications` para escuchar en `127.0.0.1:4100`. Usa **Ctrl+C** en esa terminal para simular la caída y vuelve a ejecutar el mismo comando para reintentar. La vista de solicitudes está disponible con el simulador detenido.

La PWA se comprueba con la demo compilada. Usa la opción de instalación del navegador si está disponible. Para comprobar el modo sin conexión, abre la aplicación, deja que el service worker tome el control, activa el modo sin red del navegador y recarga. Cuando vuelva la red, SIGES retomará la vista si la sesión sigue activa. La caché solo almacena recursos públicos.

### Configuración

| Variable | Uso |
|---|---|
| `DATABASE_PATH` | Archivo SQLite, por defecto `./data/siges.sqlite`. |
| `DEMO_EMAIL`, `DEMO_PASSWORD` | Correo y contraseña de prueba que defines en `.env`. El seed crea o actualiza la cuenta. |
| `PORT`, `APP_ORIGIN` | Puerto de Sails y lista de orígenes permitidos para operaciones de escritura. |
| `NOTIFICATIONS_PORT`, `NOTIFICATIONS_URL` | Puerto del simulador y URL utilizada por Sails. |
| `COOKIE_SECURE` | `false` para loopback HTTP. Usar `true` al servir mediante HTTPS. |

Para preparar una base desde cero sin perder la anterior, detén SIGES, cambia `DATABASE_PATH` a un nombre nuevo y ejecuta las migraciones y el seed otra vez. Los archivos SQLite y `.env` quedan excluidos de Git.

## Arquitectura

```mermaid
flowchart LR
  W["React / Vite · PWA"] -->|"Axios · /api"| S["Sails.js"]
  S --> D["SQLite · datos y sesiones"]
  S --> A["Reglas · análisis simulado"]
  S -->|"HTTP POST /notificaciones"| N["Proceso local de notificaciones"]
```

- `client/` contiene la interfaz y la PWA. En desarrollo, Vite reenvía `/api` a Sails. Para una demo compilada, Sails sirve también la interfaz y sus recursos.
- `server/` contiene rutas explícitas, validación, lógica y repositorios SQLite. `users` se relaciona con sus `sessions` y `solicitudes`. Cada solicitud tiene un `analisis`, que se elimina junto con ella. Las migraciones y el seed pueden volver a ejecutarse.
- La contraseña de demostración se guarda como un hash bcrypt. La cookie de sesión es opaca y el servidor conserva su hash. Las sesiones duran ocho horas. Las operaciones de escritura comprueban el origen y, cuando requieren sesión, el token CSRF. El listado no distingue por propietario porque hay un solo rol interno.
- Al crear una solicitud, las reglas sugieren área, prioridad, categoría, impacto y acción. Editar conserva el análisis inicial. El proceso en `server/notifications/` es independiente y no envía mensajes reales.

## API local

[Abrir contratos y ejemplos](docs/api.md).

## Verificación

```powershell
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run demo:video -- ./test-results/demo
```

Playwright arranca la demo compilada con una base independiente y temporal. El comando de video graba el recorrido real en Chromium con subtítulos y deja un WebM en el directorio seleccionado. [Consultar pruebas, evidencias de IA y nota de cierre](docs/verificacion.md).

## Plan de despliegue en AWS

Servir la PWA y la API bajo un mismo dominio HTTPS con CloudFront, un certificado de ACM y un balanceador que enrute la API a Sails en ECS Fargate. Publicar el frontend estático en S3 y mantener el servicio de notificaciones en una subred privada. El código de demo escucha en loopback. Para producción se configurarán los hosts, los orígenes autorizados y las cookies seguras, además de autenticar la comunicación con el servicio privado.

Migrar los repositorios y las sesiones de SQLite a RDS PostgreSQL antes de ejecutar varias réplicas. Guardar secretos en AWS Secrets Manager, activar copias y recuperación a un punto en el tiempo, y probar restauración. En CloudWatch, recoger registros sin datos sensibles y alertar por errores, latencia de API y fallos de notificación. El procedimiento de soporte comenzará con el diagnóstico en registros y métricas, permitirá volver a la imagen anterior desde ECS y verificará el reintento de notificaciones después de la recuperación.
