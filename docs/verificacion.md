# Verificación y evidencia de trabajo

## Comandos

Desde la raíz, con Node 22 y las dependencias instaladas:

```powershell
npm test
npm run test:notifications
npm run test:mcp
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright usa una base SQLite temporal y arranca Sails y el frontend compilado en puertos separados. No necesita una clave de Gemini.

## Comprobaciones y resultados

| Caso | Pasos o prueba | Resultado esperado y verificado |
|---|---|---|
| Acceso protegido | Abrir `/solicitudes` sin sesión; probar credenciales incorrectas y después las configuradas en `.env`. | Se muestra el login; el error es legible; la sesión válida abre el listado. |
| Creación y persistencia | Crear una solicitud, abrir su detalle y recargar. | Conserva los campos y el análisis local en SQLite. |
| Edición y eliminación | Editar estado, área y prioridad; comprobar el detalle; cancelar y confirmar el borrado. | Los cambios persisten, el análisis inicial se conserva y el borrado solo ocurre tras confirmación. |
| Filtros e indicadores | Combinar área, estado y prioridad; crear una sexta solicitud y cambiar de página. | El listado respeta los filtros, muestra cinco filas por página y los indicadores mantienen los totales globales. |
| Análisis local | Crear sin `GEMINI_API_KEY`. | Se guarda un análisis identificado como «Simulado». |
| API simulada: 201 | Iniciar el simulador y enviar una notificación desde el detalle. | El servicio responde `201` con `id` y `estado: recibida`; la interfaz confirma la recepción. |
| API simulada: 400 | Enviar directamente una prioridad inválida a `POST /notificaciones`. | Responde `400` con `error: datos_invalidos`. |
| Servicio detenido y reintento | Detener el simulador, intentar el envío, iniciarlo de nuevo y reintentar. | Se muestra el fallo sin borrar la solicitud; el reintento recibe `201`. |

La última ejecución local completó la compilación, 10 pruebas del servidor, 2 del simulador, 2 de MCP y 12 pruebas Playwright en escritorio y móvil. Gemini con una clave real es opcional y **no se ha comprobado**; sus rutas de éxito y respaldo se prueban con respuestas controladas.

## Evidencias de uso de IA

Estos tres enunciados del proyecto se mejoraron para hacer explícitos el alcance y los criterios de aceptación. Se usaron como guía; las comprobaciones indicadas permiten revisar el resultado sin depender de la respuesta de la herramienta.

1. **Stack y estructura.** «Organiza SIGES como un monorepo. Desarrolla el frontend en `client/` con React, Vite, Tailwind CSS, Lucide React y Axios. Desarrolla la API en `server/` con Sails.js y SQLite. Mantén una instalación y comandos reproducibles desde la raíz». Se contrastó con los paquetes, el archivo de bloqueo y los comandos del README.
2. **Frontend.** «Construye una interfaz empresarial sencilla, en azul oscuro y blanco, adaptable a escritorio y móvil e instalable como PWA. Haz accesibles el inicio de sesión, la navegación, las solicitudes y el cierre de sesión; incluye estados de carga y error. Comprueba estos flujos con Playwright y axe». Se corrigió la navegación móvil y se verificaron los flujos en ambos tamaños de pantalla, la accesibilidad automatizada y el modo sin conexión.
3. **Backend.** «Implementa consultas preparadas e indexadas, validación de entradas y persistencia en el servidor, errores comprensibles, sesiones protegidas y un seed cuya cuenta de prueba se configure en `.env`. Cubre las reglas y los flujos con pruebas unitarias y E2E». La petición inicial mencionaba SHA-256 directo para contraseñas; se corrigió a bcrypt por la decisión posterior del proyecto y se comprobó el hash en las pruebas del servidor.
