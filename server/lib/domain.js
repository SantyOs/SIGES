const AREAS = ['Tecnología', 'Operaciones', 'Administración'];
const ESTADOS = ['Pendiente', 'En curso', 'Resuelta'];
const PRIORIDADES = ['Baja', 'Media', 'Alta'];
const CATALOGOS = { area: AREAS, estado: ESTADOS, prioridad: PRIORIDADES };

class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    Object.assign(this, { status, code, fields });
  }
}

function invalid(fields) {
  return new ApiError(400, 'DATOS_INVALIDOS', 'Revisa los datos indicados.', fields);
}

function validateRequest(input, partial = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid({});
  const errors = {};
  const result = {};
  for (const [field, max] of [['titulo', 120], ['descripcion', 4000]]) {
    if (partial && !Object.hasOwn(input, field)) continue;
    const value = typeof input[field] === 'string' ? input[field].trim() : '';
    if (!value || value.length > max) {
      errors[field] = 'Escribe entre 1 y ' + max + ' caracteres.';
    } else {
      result[field] = value;
    }
  }
  for (const [field, values] of Object.entries(CATALOGOS)) {
    if (partial && !Object.hasOwn(input, field)) continue;
    if (!values.includes(input[field])) errors[field] = 'Selecciona una opción válida.';
    else result[field] = input[field];
  }
  if (Object.keys(errors).length || !Object.keys(result).length) throw invalid(errors);
  return result;
}

function validateFilters(query) {
  const filters = {};
  const errors = {};
  for (const [key, values] of Object.entries(CATALOGOS)) {
    if (query[key] === undefined || query[key] === '') continue;
    if (!values.includes(query[key])) errors[key] = 'El filtro no es válido.';
    else filters[key] = query[key];
  }
  if (Object.keys(errors).length) throw invalid(errors);
  return filters;
}

const guidance = {
  Tecnología: {
    categoria: 'Incidente tecnológico',
    impacto: 'Disponibilidad de sistemas internos',
    accion_recomendada: 'Revisa el servicio afectado y registra la causa.',
  },
  Operaciones: {
    categoria: 'Solicitud operativa',
    impacto: 'Continuidad del proceso operativo',
    accion_recomendada: 'Confirma el alcance y coordina con el equipo responsable.',
  },
  Administración: {
    categoria: 'Gestión administrativa',
    impacto: 'Tramitación de documentación interna',
    accion_recomendada: 'Verifica la documentación y confirma el siguiente paso.',
  },
};

function simulateAnalysis(request) {
  return { ...guidance[request.area], area: request.area, prioridad: request.prioridad };
}

function validateAnalysis(value) {
  if (!value || !AREAS.includes(value.area) || !PRIORIDADES.includes(value.prioridad)
      || !['categoria', 'impacto', 'accion_recomendada'].every((key) =>
        typeof value[key] === 'string' && value[key].trim() && value[key].length <= 300)) {
    throw new Error('El análisis interno no tiene la estructura esperada.');
  }
  return value;
}

function credentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  const errors = {};
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Escribe un correo electrónico válido.';
  }
  if (!password || Buffer.byteLength(password, 'utf8') > 72 || password.includes('\0')) {
    errors.password = 'Escribe una contraseña de hasta 72 bytes.';
  }
  if (Object.keys(errors).length) throw invalid(errors);
  return { email, password };
}

module.exports = {
  API_ERROR: ApiError, CATALOGOS, PRIORIDADES, validateRequest, validateFilters,
  simulateAnalysis, validateAnalysis, credentials,
};
