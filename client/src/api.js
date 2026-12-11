import axios from 'axios';

export const api = axios.create({ baseURL: '/api', timeout: 12000 });
let csrfToken;
export function updateToken(token) { csrfToken = token; }
api.interceptors.request.use((config) => {
  if (csrfToken && ['post', 'patch', 'delete'].includes(config.method)) {
    config.headers.set('X-CSRF-Token', csrfToken);
  }
  return config;
});
api.interceptors.response.use((result) => result, (error) => {
  if (error.response?.status === 401 && error.response.data?.code === 'SESION_REQUERIDA'
    && error.config?.url !== '/auth/session') {
    window.dispatchEvent(new Event('siges:session-expired'));
  }
  return Promise.reject(error);
});

export function message(error) {
  return error.response?.data?.message || 'No pudimos conectar con SIGES. Inténtalo de nuevo.';
}
