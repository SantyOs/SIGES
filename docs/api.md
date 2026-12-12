# API de SIGES

La API compilada está en `http://127.0.0.1:1337/api`. El cliente de Vite usa los mismos endpoints mediante su proxy. Para peticiones JSON, usar `Content-Type: application/json`. El login y las demás escrituras necesitan un encabezado `Origin` configurado en `APP_ORIGIN`. Tras el login, conservar la cookie `siges_session` y en escrituras autenticadas enviar el valor `csrfToken` en `X-CSRF-Token`.

| Método y ruta | Entrada | Éxito |
|---|---|---|
| `POST /api/auth/login` | `{ "email": "<correo configurado en DEMO_EMAIL>", "password": "<contraseña de .env>" }` | `200` con `user.email`, `csrfToken` y cookie de sesión. |
| `GET /api/auth/session` | Cookie | `200` con `user.email`, `csrfToken` y `catalogos`. |
| `POST /api/auth/logout` | Cookie y CSRF | `204`. Revoca la sesión y borra la cookie. |
| `GET /api/solicitudes` | Cookie. Query opcional `area`, `estado`, `prioridad`. | `200` con `solicitudes` e `indicadores: { total, pendientes }`. Los indicadores abarcan el conjunto completo. |
| `POST /api/solicitudes` | Cookie, CSRF y campos del ejemplo. | `201` y registro con análisis. El encabezado `Location` indica la URL del registro. |
| `GET /api/solicitudes/:id` | Cookie | `200` y registro con análisis. |
| `PATCH /api/solicitudes/:id` | Cookie, CSRF y al menos uno de los campos editables. | `200` y registro actualizado con el análisis inicial. |
| `DELETE /api/solicitudes/:id` | Cookie y CSRF | `204`. Borra la solicitud y su análisis. |
| `POST /api/solicitudes/:id/notificaciones` | Cookie y CSRF. Sin cuerpo requerido. | `201` con `{ "id": "NOT-…", "estado": "recibida" }`. |

Cuerpo de creación y ejemplo de registro devuelto:

```json
{
  "titulo": "Revisar un portal",
  "descripcion": "El portal ficticio no responde.",
  "area": "Tecnología",
  "estado": "Pendiente",
  "prioridad": "Alta"
}
```

```json
{
  "id": "SOL-93e4a90e-c42f-424e-b15f-7996730cea8c",
  "titulo": "Revisar un portal",
  "descripcion": "El portal ficticio no responde.",
  "area": "Tecnología",
  "estado": "Pendiente",
  "prioridad": "Alta",
  "creado_en": "2026-12-11T22:30:00.000Z",
  "actualizado_en": "2026-12-11T22:30:00.000Z",
  "creador": "<correo configurado en DEMO_EMAIL>",
  "analisis": {
    "categoria": "Incidente tecnológico",
    "area": "Tecnología",
    "prioridad": "Alta",
    "impacto": "Disponibilidad de sistemas internos",
    "accion_recomendada": "Revisa el servicio afectado y registra la causa.",
    "origen": "simulado",
    "modelo": null
  }
}
```

El análisis incluye `origen` (`gemini`, `simulado` o `respaldo`) y `modelo` (identificador remoto o `null`). Un fallo del proveedor conserva el `201` si se guarda la solicitud con el análisis de respaldo.

Título de 1 a 120 caracteres y descripción de 1 a 4000. Las áreas son Tecnología, Operaciones y Administración. Los estados son Pendiente, En curso y Resuelta. Las prioridades son Baja, Media y Alta.

Los errores devuelven `code`, `message` y `fields` si hay errores asociados a campos. Por ejemplo, ante un título inválido, `400` con `{"code":"DATOS_INVALIDOS","message":"Revisa los datos indicados.","fields":{"titulo":"Escribe entre 1 y 120 caracteres."}}`. Otros estados son `401` para credenciales inválidas o sesión ausente, `403` para origen o CSRF inválidos, `404` si el registro no existe, `429` tras exceder intentos y `500` para errores internos. La integración responde `502` si el servicio falla o incumple el contrato y `504` si se supera el tiempo de espera.

[Ver cómo el servidor MCP reutiliza el listado autenticado](mcp.md).

## Simulador independiente

El paquete [`notifications-service/`](../notifications-service/README.md) se inicia por separado. Sails se conecta a su URL mediante `NOTIFICATIONS_URL`. El puerto por defecto es 4100; para cambiarlo usa `NOTIFICATIONS_PORT` en el `.env` del microservicio.

`POST http://127.0.0.1:4100/notificaciones` recibe JSON con `solicitud_id`, `titulo` y `prioridad`. El identificador y el título son textos no vacíos. La prioridad admite los tres valores del catálogo. El servicio devuelve `201` con un identificador de notificación o `400` con `{"error":"datos_invalidos"}`.

Petición válida en PowerShell:

```powershell
curl.exe -i --json '{"solicitud_id":"SOL-001","titulo":"Prueba","prioridad":"Alta"}' http://127.0.0.1:4100/notificaciones
```

Prueba inválida en PowerShell:

```powershell
curl.exe -i --json '{"solicitud_id":"SOL-001","titulo":"Prueba","prioridad":"Urgente"}' http://127.0.0.1:4100/notificaciones
```

Para probar el fallo de integración, abre una solicitud en la demo, envía una notificación, detén el proceso del simulador y repite el envío. La solicitud debe seguir visible y la interfaz debe mostrar el error en un máximo de cinco segundos. Reinicia el simulador y pulsa nuevamente **Enviar notificación**.
