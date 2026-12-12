import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, LayoutList, LogOut, Menu, ShieldCheck, WifiOff, X } from 'lucide-react';
import { api, message, updateToken } from './api';
import { Detail, Editor, List } from './requests';
import { Loading, Notice } from './ui';
import './style.css';

function Brand({ onNavy = false }) {
  const logo = onNavy ? 'siges-on-navy.png' : 'siges.png';
  return <img className="brand" src={'/brand/' + logo} width="1000" height="231" alt="SIGES" />;
}

function Login({ onLogin, connectionError }) {
  const [action, setAction] = useState(null);
  const [error, setError] = useState(null);
  const [fields, setFields] = useState({});
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setAction('login'); setError(null); setFields({});
    try {
      const { data } = await api.post('/auth/login', Object.fromEntries(form));
      updateToken(data.csrfToken);
      await onLogin();
    } catch (problem) {
      setError(message(problem));
      setFields(problem.response?.data?.fields || {});
    } finally { setAction(null); }
  }

  async function retrySession() {
    setAction('retry'); setError(null); setFields({});
    try { await onLogin(); }
    finally { setAction(null); }
  }

  return <main className="login-layout">
    <section className="login-branding" aria-labelledby="siges-name">
      <Brand onNavy />
      <div className="login-brand-content">
        <h1 id="siges-name">Sistema Inteligente de Gestión de Solicitudes</h1>
        <p>Solicitudes simples. Soluciones inteligentes.</p>
      </div>
    </section>
    <section className="login-main" aria-labelledby="login-title">
      <form onSubmit={submit} className="login-form">
        <div className="login-icon"><ShieldCheck size={23} aria-hidden="true" /></div>
        <h2 id="login-title">Iniciar sesión</h2>
        <p className="muted">Accede al espacio de trabajo de SIGES.</p>
        {(error || connectionError) && <Notice>{error || connectionError}
          {connectionError && <div><button type="button" className="text-button" onClick={retrySession} disabled={Boolean(action)}>
            {action === 'retry' ? 'Verificando…' : 'Reintentar conexión'}
          </button></div>}
        </Notice>}
        <div className="field">
          <label htmlFor="email">Correo electrónico</label>
          <input id="email" name="email" type="email" autoComplete="username" required
            aria-invalid={Boolean(fields.email)} aria-describedby={fields.email ? 'email-error' : undefined} />
          {fields.email && <span className="field-error" id="email-error">{fields.email}</span>}
        </div>
        <div className="field">
          <label htmlFor="password">Contraseña</label>
          <div className="password-wrap">
            <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password"
              aria-invalid={Boolean(fields.password)} aria-describedby={fields.password ? 'password-error' : undefined} required />
            <button type="button" className="text-button" onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? 'Ocultar' : 'Mostrar'}
            </button>
          </div>
          {fields.password && <span className="field-error" id="password-error">{fields.password}</span>}
        </div>
        <button className="button primary wide" disabled={Boolean(action)}>{action === 'login' ? 'Ingresando…' : 'Ingresar'}<ArrowRight size={18} aria-hidden="true" /></button>
      </form>
    </section>
  </main>;
}

function Workspace({ session, onLogout }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [logoutError, setLogoutError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggle = useRef(null);
  useEffect(() => {
    document.getElementById('contenido')?.focus();
  }, [location.pathname]);

  function closeMobileMenu() {
    if (!menuOpen) return;
    setMenuOpen(false);
    menuToggle.current?.focus();
  }

  async function logout() {
    setLoggingOut(true); setLogoutError('');
    try {
      await api.post('/auth/logout');
      onLogout();
      navigate('/login', { replace: true });
    } catch (error) { setLogoutError(message(error)); }
    finally { setLoggingOut(false); }
  }

  return <div className="shell">
    <a className="skip-link" href="#contenido">Saltar al contenido</a>
    <aside className="sidebar" onKeyDown={(event) => {
      if (event.key === 'Escape' && menuOpen && menuToggle.current?.offsetWidth) {
        event.preventDefault();
        closeMobileMenu();
      }
    }}>
      <Link to="/solicitudes" className="home-link" aria-label="SIGES, inicio" onClick={closeMobileMenu}><Brand onNavy /></Link>
      <button ref={menuToggle} className="button sidebar-toggle" type="button" aria-label="Menú principal"
        aria-controls="sidebar-menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
        {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
      </button>
      <div id="sidebar-menu" className="sidebar-menu" data-open={menuOpen}>
        <nav aria-label="Menú principal">
          <NavLink to="/solicitudes" className="nav-item" onClick={closeMobileMenu}><LayoutList size={20} aria-hidden="true" /> Solicitudes</NavLink>
        </nav>
        <div className="sidebar-account">
          <div className="account">
            <span className="avatar" aria-hidden="true">{session.user.email[0].toUpperCase()}</span>
            <span className="account-email" title={session.user.email}>{session.user.email}</span>
          </div>
          <button type="button" className="button sidebar-logout" onClick={logout} disabled={loggingOut}>
            <LogOut size={17} aria-hidden="true" /><span>Cerrar sesión</span>
          </button>
        </div>
      </div>
    </aside>
    <div className="workspace">
      <main id="contenido" tabIndex={-1} className="content">
        {logoutError && <Notice>{logoutError}</Notice>}
        <Routes>
          <Route path="/solicitudes" element={<List catalogos={session.catalogos} />} />
          <Route path="/solicitudes/nueva" element={<Editor key="new" catalogos={session.catalogos} />} />
          <Route path="/solicitudes/:id" element={<Detail />} />
          <Route path="/solicitudes/:id/editar" element={<Editor key="edit" catalogos={session.catalogos} edit />} />
          <Route path="*" element={<Navigate to="/solicitudes" replace />} />
        </Routes>
      </main>
    </div>
  </div>;
}

function App() {
  const [network, setNetwork] = useState(navigator.onLine);
  const [session, setSession] = useState(undefined);
  const [connectionError, setConnectionError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  async function checkSession() {
    try {
      const { data } = await api.get('/auth/session');
      updateToken(data.csrfToken);
      setConnectionError('');
      setSession(data);
    } catch (problem) {
      updateToken(undefined);
      setConnectionError(problem.response?.status === 401 ? '' : message(problem));
      setSession(null);
    }
  }

  useEffect(() => {
    const offline = () => setNetwork(false);
    const online = () => {
      setSession(undefined);
      setNetwork(true);
      checkSession();
    };
    const expire = () => { updateToken(undefined); setSession(null); };
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    window.addEventListener('siges:session-expired', expire);
    if (navigator.onLine) checkSession();
    return () => {
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', online);
      window.removeEventListener('siges:session-expired', expire);
    };
  }, []);

  useEffect(() => {
    if (network && session === null && location.pathname !== '/login') navigate('/login', { replace: true });
    if (network && session && location.pathname === '/login') navigate('/solicitudes', { replace: true });
  }, [network, session, location.pathname, navigate]);

  if (!network) return <main className="standalone">
    <div className="panel standalone-card"><Brand />
      <h1 className="offline-title"><WifiOff size={24} aria-hidden="true" />Sin conexión</h1><p>Vuelve a conectarte para continuar en SIGES.</p>
      <button className="button primary" onClick={() => window.location.reload()}>Reintentar</button>
    </div>
  </main>;
  if (session === undefined) return <main className="standalone"><Loading>Verificando sesión…</Loading></main>;
  if (!session) return <Login onLogin={checkSession} connectionError={connectionError} />;
  return <Workspace session={session} onLogout={() => { updateToken(undefined); setSession(null); }} />;
}

createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>);
