# Verificación y evidencias

## Casos verificados

| Comprobación | Evidencia |
|---|---|
| Validación de campos y catálogos, seed repetible, validación de bcrypt, reapertura de SQLite y transacción que revierte si falla el análisis | `npm test` |
| Login, sesión protegida, escritura bloqueada sin CSRF y logout que revoca la sesión | `npm test` |
| CRUD, filtros, indicadores, análisis simulado, estados vacíos y contenido de usuario mostrado como texto | Playwright en Chromium de escritorio y emulación móvil |
| Contraste y comprobaciones automáticas de accesibilidad en login, listado, editor y detalle, con revisión por teclado de login, navegación y cierre del diálogo | Playwright con axe |
| HTTP 201 y 400, caída de un proceso real, error en interfaz y reintento con el servicio reiniciado | `npm test`, Playwright y video |
| Respuesta de integración inválida y timeout | Prueba del adaptador y verificación de cinco segundos con un servidor HTTP que no responde |
| Manifiesto, service worker, navegación offline y retorno con sesión activa o ausente | Playwright sobre la demo compilada |

La reconstrucción en una copia limpia completó `npm ci`, migraciones, seed, compilación y seis pruebas de Playwright. Los cuatro grupos de pruebas de servidor pasaron también en el checkout de desarrollo, incluido el timeout real de cinco segundos. La auditoría de dependencias de producción reportó cero avisos altos o críticos y tres moderados asociados a la cadena de `glob` bajo Sails.

## Uso de IA durante el desarrollo

La herramienta fue Codex. Estos extractos corresponden a interacciones del proyecto.

1. **«Analiza este PDF y dime los requisitos principales».** Se usó la extracción para inventariar requisitos y distinguir el análisis simulado de la integración HTTP. Se verificó el contrato de notificaciones contra el enunciado visible.
2. **«Usemos Sqlite», «usa bcrypt» y «Mostrar una pantalla sin conexión».** Se ajustó la propuesta inicial y se comprobó que el código aplicara esas decisiones con reapertura de la base, verificación del hash y pruebas offline.
3. **«PLEASE IMPLEMENT THIS PLAN».** Se generó la primera versión, después se corrigió la configuración de puerto de la prueba de Sails y se repitieron las pruebas del flujo. El video muestra el sistema ejecutándose contra un proceso de notificaciones real y separado.

## Nota de cierre

- Inicio de implementación local aproximado: **11 de diciembre de 2026, 5:29 p. m. (America/Bogota)**. Corresponde a la creación del entorno local.
- Cierre aproximado: **11 de diciembre de 2026, 17:44 (America/Bogota)**. Tiempo de implementación local y verificación: aproximadamente **16 minutos**.
- Funciones completas: acceso, solicitudes, análisis simulado, notificaciones, datos iniciales, SQLite y PWA.
- El alcance de la primera versión es local, de un solo rol y con datos ficticios. El análisis se genera por reglas y la PWA muestra una pantalla sin conexión. Las pruebas móviles usan emulación en Chromium. La instalación en dispositivos físicos y la infraestructura en nube quedan pendientes de validación.
- No se reutilizó código de otro repositorio ni una plantilla de terceros. El logo original generado para SIGES está en `client/branding/`. Para regenerar las variantes web y los iconos PNG, ejecuta `python client/scripts/icons.py` con Pillow instalado. Los assets ya están incluidos para la compilación normal. Las bibliotecas están declaradas en los dos manifiestos y el archivo de bloqueo.
- MCP y otros retos avanzados quedan fuera de esta versión.
