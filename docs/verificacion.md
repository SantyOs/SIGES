# Verificación y evidencias

## Casos verificados

| Comprobación | Evidencia |
|---|---|
| Validación de campos y catálogos, seed repetible, validación de bcrypt, reapertura de SQLite y transacción que revierte si falla el análisis | `npm test` |
| Login, sesión protegida, escritura bloqueada sin CSRF y logout que revoca la sesión | `npm test` |
| CRUD, filtros, indicadores, análisis simulado, estados vacíos y contenido de usuario mostrado como texto | Playwright en Chromium de escritorio y emulación móvil |
| Paginación al crear una sexta solicitud, URL de la segunda página, recarga y reinicio de página al filtrar | Playwright en Chromium de escritorio y emulación móvil |
| Contraste y comprobaciones automáticas de accesibilidad en login, listado, editor y detalle, con revisión por teclado de login, navegación y cierre del diálogo | Playwright con axe |
| HTTP 201 y 400, caída de un proceso real, error en interfaz y reintento con el servicio reiniciado | `npm run test:notifications` y Playwright |
| Respuesta de integración inválida y timeout | Prueba del adaptador y verificación de cinco segundos con un servidor HTTP que no responde |
| Manifiesto, service worker, navegación offline y retorno con sesión activa o ausente | Playwright sobre la demo compilada |

La reconstrucción en una copia limpia completó `npm ci`, migraciones y seed en una verificación anterior. En el checkout actual, la compilación y las 12 pruebas de Playwright pasaron en escritorio y móvil; también pasaron 10 pruebas de servidor, 2 del simulador y 2 de MCP. La auditoría de dependencias de producción anterior reportó cero avisos altos o críticos y tres moderados asociados a la cadena de `glob` bajo Sails.

## Uso de IA durante el desarrollo

La herramienta fue Codex. Estos extractos corresponden a interacciones del proyecto.

1. **«Analiza este PDF y dime los requisitos principales».** Se usó la extracción para inventariar requisitos y distinguir el análisis simulado de la integración HTTP. Se verificó el contrato de notificaciones contra el enunciado visible.
2. **«Usemos Sqlite», «usa bcrypt» y «Mostrar una pantalla sin conexión».** Se ajustó la propuesta inicial y se comprobó que el código aplicara esas decisiones con reapertura de la base, verificación del hash y pruebas offline.
3. **«PLEASE IMPLEMENT THIS PLAN».** Se generó la primera versión, después se corrigió la configuración de puerto de la prueba de Sails y se repitieron las pruebas del flujo. El guion de video ejecuta el sistema contra un proceso de notificaciones real y separado.
4. **«Añade paginación al haber más de 5 solicitudes en pantalla».** Se implementó la navegación por páginas de cinco registros en React. La primera prueba detectó que el caso dejaba un registro en la base compartida entre escritorio y móvil; se añadió limpieza y se repitió la suite de Playwright.

Ejemplo adicional para comprobarlo manualmente: inicia con los cinco datos ficticios, crea una sexta solicitud y vuelve al listado. La primera página debe mostrar cinco filas y el control «Página 1 de 2». Pulsa «Siguiente»: debe quedar una fila, la URL debe incluir `pagina=2` y la recarga debe conservar la página. Al cambiar un filtro, debe volver a la primera página.

## Nota de cierre

- Inicio de implementación local aproximado: **11 de diciembre de 2026, 5:29 p. m. (America/Bogota)**. Corresponde a la creación del entorno local.
- Primera versión cerrada aproximadamente el **11 de diciembre de 2026 a las 17:44 (America/Bogota)**, tras unos **16 minutos** de implementación local. Hubo cambios posteriores. Queda pendiente registrar el tiempo total real y la hora de cierre definitiva antes de la entrega.
- Funciones completas: acceso, solicitudes, análisis simulado, notificaciones, datos iniciales, SQLite y PWA.
- El alcance es local, de un solo rol y con datos ficticios. El análisis puede usar Gemini o reglas locales y la PWA muestra una pantalla sin conexión. La prueba con una clave real de Gemini queda pendiente. Las pruebas móviles usan emulación en Chromium. La instalación en dispositivos físicos y la infraestructura en nube quedan pendientes de validación.
- No se reutilizó código de otro repositorio ni una plantilla de terceros. El logo original generado para SIGES está en `client/branding/`. Para regenerar las variantes web y los iconos PNG, ejecuta `python client/scripts/icons.py` con Pillow instalado. Los assets ya están incluidos para la compilación normal. Los manifiestos y archivos de bloqueo están versionados. El microservicio tiene su propio paquete independiente en `notifications-service/`.
- El reto MCP se implementó después de la primera entrega. [Ver la configuración y la evidencia de invocación](mcp.md).
