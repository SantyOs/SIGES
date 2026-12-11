import { useEffect, useState } from 'react';
import { CheckCircle2, CircleAlert, LoaderCircle } from 'lucide-react';
import { api, message } from './api';

export function Loading({ children = 'Cargando…' }) {
  return <div className="panel feedback" role="status"><LoaderCircle className="spinner" size={22} aria-hidden="true" />{children}</div>;
}

export function Notice({ tone = 'error', children }) {
  const Icon = tone === 'success' ? CheckCircle2 : CircleAlert;
  return <div className={'notice notice-' + tone} role={tone === 'error' ? 'alert' : 'status'}>
    <Icon size={20} aria-hidden="true" /><div>{children}</div>
  </div>;
}

export function useResource(url) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({});
  const retry = () => setAttempt((current) => current + 1);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    api.get(url, { signal: controller.signal })
      .then(({ data }) => setState({ url, attempt, data }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ url, attempt, error: message(error) });
      });
    return () => controller.abort();
  }, [url, attempt]);
  if (!url || state.url !== url || state.attempt !== attempt) return { retry };
  return { ...state, retry };
}

export function ResourceError({ error, retry }) {
  return <div className="panel feedback"><Notice>{error}</Notice>
    <button type="button" className="button secondary" onClick={retry}>Reintentar</button>
  </div>;
}
