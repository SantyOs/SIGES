import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, ClipboardList, Clock3, FileText,
  Inbox, Pencil, Plus, Send, SlidersHorizontal, Trash2 } from 'lucide-react';
import { api, message } from './api';
import { Loading, Notice, ResourceError, useResource } from './ui';

const labels = { titulo: 'Título', descripcion: 'Descripción', estado: 'Estado', prioridad: 'Prioridad', area: 'Área' };
const statuses = { Pendiente: 'pending', 'En curso': 'progress', Resuelta: 'resolved', Alta: 'high', Media: 'medium', Baja: 'low' };
const formatDate = new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });

function Badge({ value }) {
  return <span className={'badge badge-' + statuses[value]}><span className="badge-dot" aria-hidden="true" />{value}</span>;
}

function BackLink({ to = '/solicitudes', children = 'Volver a solicitudes' }) {
  return <Link className="back-link" to={to}><ArrowLeft size={17} aria-hidden="true" />{children}</Link>;
}

function Metric({ title, value, icon: Icon, tone }) {
  return <section className="panel metric" aria-label={title}>
    <div className={'metric-icon ' + tone}><Icon size={22} aria-hidden="true" /></div>
    <div><h2>{title}</h2><p>{value ?? '—'}</p></div>
  </section>;
}

export function List({ catalogos }) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const pageSize = 5;
  const filterQuery = new URLSearchParams();
  for (const key of ['estado', 'prioridad', 'area']) {
    if (params.get(key)) filterQuery.set(key, params.get(key));
  }
  const query = filterQuery.toString();
  const { data, error, retry } = useResource('/solicitudes' + (query ? '?' + query : ''));
  const totalResults = data?.solicitudes.length ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalResults / pageSize));
  const requestedPage = Number(params.get('pagina'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0
    ? Math.min(requestedPage, totalPages) : 1;
  const visibleRequests = data?.solicitudes.slice((page - 1) * pageSize, page * pageSize) ?? [];

  function setFilter(key, value) {
    const next = new URLSearchParams(filterQuery);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }

  function setPage(nextPage) {
    const next = new URLSearchParams(filterQuery);
    if (nextPage > 1) next.set('pagina', String(nextPage));
    setParams(next);
  }

  return <>
    <div className="page-heading">
      <div><h1>Solicitudes</h1><p>Consulta y gestiona las solicitudes internas de tu equipo.</p></div>
      <Link className="button primary" to="/solicitudes/nueva"><Plus size={20} aria-hidden="true" />Nueva solicitud</Link>
    </div>
    {location.state?.status && <Notice tone="success">{location.state.status}</Notice>}
    <div className="metrics">
      <Metric icon={ClipboardList} tone="blue" title="Total de solicitudes" value={data?.indicadores.total} />
      <Metric icon={Clock3} tone="amber" title="Solicitudes pendientes" value={data?.indicadores.pendientes} />
    </div>
    <section className="panel request-list" aria-labelledby="list-title">
      <div className="list-heading">
        <div><h2 id="list-title">Listado de solicitudes</h2>
          {data && <p aria-live="polite">{totalResults} {totalResults === 1 ? 'resultado' : 'resultados'}</p>}
        </div>
        {query && <button className="button secondary" onClick={() => setParams({})}>Limpiar filtros</button>}
      </div>
      <div className="filters">
        <span className="filter-label"><SlidersHorizontal size={17} aria-hidden="true" /> Filtros</span>
        {['estado', 'prioridad', 'area'].map((key) =>
          <label key={key} className="filter-field">{labels[key]}
            <select value={filterQuery.get(key) || ''} onChange={(event) => setFilter(key, event.target.value)}>
              <option value="">{key === 'estado' ? 'Todos' : 'Todas'}</option>
              {catalogos[key].map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
        )}
      </div>
      {error ? <ResourceError error={error} retry={retry} /> : !data ? <Loading /> : data.solicitudes.length === 0
        ? <div className="empty"><Inbox size={32} aria-hidden="true" /><h3>No hay solicitudes</h3>
          <p>{query ? 'Prueba con otros filtros.' : 'Crea una solicitud para empezar.'}</p></div>
        : <ul className="records" aria-label="Resultados de solicitudes">
          <li className="record record-head" aria-hidden="true"><span>Solicitud</span><span>Área</span><span>Estado</span><span>Prioridad</span><span>Creada</span><span /></li>
          {visibleRequests.map((item) =>
            <li className="record" key={item.id}>
              <div className="record-title">
                <FileText size={19} aria-hidden="true" />
                <div><Link to={'/solicitudes/' + item.id}>{item.titulo}</Link><span>{item.id.startsWith('SOL-DEMO') ? item.id : item.id.slice(0, 12)}</span></div>
              </div>
              <span className="record-area">{item.area}</span><span><Badge value={item.estado} /></span>
              <span><Badge value={item.prioridad} /></span>
              <span className="record-date">{formatDate.format(new Date(item.creado_en))}</span>
              <Link className="row-link" to={'/solicitudes/' + item.id} aria-label={'Abrir solicitud: ' + item.titulo}>
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </li>
          )}
        </ul>}
      {data && totalPages > 1 && <nav className="pagination" aria-label="Páginas de solicitudes">
        <button type="button" className="button secondary" onClick={() => setPage(page - 1)} disabled={page === 1}>Anterior</button>
        <span aria-live="polite">Página {page} de {totalPages}</span>
        <button type="button" className="button secondary" onClick={() => setPage(page + 1)} disabled={page === totalPages}>Siguiente</button>
      </nav>}
    </section>
  </>;
}

export function Detail() {
  const { id } = useParams();
  return <DetailView key={id} id={id} />;
}

const legacySeverityOnlyImpacts = new Set(['Atención prioritaria', 'Afectación parcial', 'Afectación limitada']);
const analysisSources = { gemini: 'Gemini', respaldo: 'Respaldo local', simulado: 'Simulado' };

function AnalysisPanel({ data }) {
  const analysis = data.analisis;
  const showImpact = analysis && !legacySeverityOnlyImpacts.has(analysis.impacto);

  return <section className="panel section-card analysis" aria-labelledby="analysis-title">
    <div className="analysis-title">
      <h2 id="analysis-title">Análisis de IA</h2>
      {analysis && <span className="simulation">{analysisSources[analysis.origen] ?? 'Simulado'}</span>}
    </div>
    {analysis ? <>
      <dl className="data-pairs">
        <div><dt>Categoría</dt><dd>{analysis.categoria}</dd></div>
        {showImpact && <div><dt>Impacto posible</dt><dd>{analysis.impacto}</dd></div>}
        {analysis.area !== data.area && <div>
          <dt>Área sugerida al crear</dt><dd>{analysis.area}</dd>
        </div>}
        {analysis.prioridad !== data.prioridad && <div>
          <dt>Prioridad sugerida al crear</dt><dd><Badge value={analysis.prioridad} /></dd>
        </div>}
      </dl>
      <div className="recommendation">
        <h3>Acción recomendada</h3>
        <p>{analysis.accion_recomendada}</p>
      </div>
    </> : <p className="muted">Este registro no tiene análisis.</p>}
  </section>;
}

function DetailView({ id }) {
  const { data, error, retry } = useResource('/solicitudes/' + id);
  const navigate = useNavigate();
  const location = useLocation();
  const dialog = useRef(null);
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const createdDate = data && formatDate.format(new Date(data.creado_en));
  const updatedDate = data && formatDate.format(new Date(data.actualizado_en));

  async function send() {
    setSending(true); setSendResult(null);
    try {
      const { data: result } = await api.post('/solicitudes/' + id + '/notificaciones');
      setSendResult({ tone: 'success', text: 'Notificación recibida. Referencia: ' + result.id });
    } catch (problem) { setSendResult({ tone: 'error', text: message(problem) }); }
    finally { setSending(false); }
  }

  async function remove(event) {
    event.preventDefault();
    setDeleting(true); setDeleteError('');
    try {
      await api.delete('/solicitudes/' + id);
      dialog.current.close();
      navigate('/solicitudes', { replace: true, state: { status: 'Solicitud eliminada.' } });
    } catch (problem) { setDeleteError(message(problem)); }
    finally { setDeleting(false); }
  }

  return <>
    <BackLink />
    {error ? <ResourceError error={error} retry={retry} /> : !data ? <Loading /> : <>
      <div className="page-heading detail-heading">
        <div><p className="record-id">{data.id}</p><h1>{data.titulo}</h1></div>
        <div className="actions">
          <Link className="button secondary" to={'/solicitudes/' + id + '/editar'}><Pencil size={17} aria-hidden="true" />Editar</Link>
          <button type="button" className="button danger-outline" onClick={() => { setDeleteError(''); dialog.current.showModal(); }}>
            <Trash2 size={17} aria-hidden="true" />Eliminar
          </button>
        </div>
      </div>
      {location.state?.status && <Notice tone="success">{location.state.status}</Notice>}
      <div className="detail-grid">
        <section className="panel section-card" aria-labelledby="detail-title">
          <h2 id="detail-title">Datos de la solicitud</h2>
          <dl className="data-pairs">
            <div><dt>Área</dt><dd>{data.area}</dd></div>
            <div><dt>Estado</dt><dd><Badge value={data.estado} /></dd></div>
            <div><dt>Prioridad</dt><dd><Badge value={data.prioridad} /></dd></div>
            <div><dt>Creada por</dt><dd>{data.creador}</dd></div>
          </dl>
          <h3>Descripción</h3><p className="description">{data.descripcion}</p>
          <div className="date-info">
            <time dateTime={data.creado_en}>Creada el {createdDate}</time>
            {updatedDate !== createdDate && <time dateTime={data.actualizado_en}>Actualizada el {updatedDate}</time>}
          </div>
        </section>
        <AnalysisPanel data={data} />
      </div>
      <section className="panel notification" aria-label="Notificación">
        <p className="muted">El envío es simulado</p>
        <button className="button primary" type="button" onClick={send} disabled={sending}>
          <Send size={18} aria-hidden="true" />{sending ? 'Enviando…' : 'Enviar notificación'}
        </button>
        {sendResult && <Notice tone={sendResult.tone}>{sendResult.text}</Notice>}
      </section>
      <dialog ref={dialog} className="dialog" aria-labelledby="delete-title" aria-describedby="delete-copy"
        onCancel={(event) => { if (deleting) event.preventDefault(); }}>
        <form onSubmit={remove}>
          <h2 id="delete-title">¿Eliminar solicitud?</h2>
          <p id="delete-copy">Se eliminará «{data.titulo}» y su análisis. Esta acción es permanente.</p>
          {deleteError && <Notice>{deleteError}</Notice>}
          <div className="actions">
            <button className="button secondary" type="button" autoFocus disabled={deleting} onClick={() => dialog.current.close()}>Cancelar</button>
            <button className="button danger" disabled={deleting}>{deleting ? 'Eliminando…' : 'Sí, eliminar'}</button>
          </div>
        </form>
      </dialog>
    </>}
  </>;
}

const blank = { titulo: '', descripcion: '', area: '', estado: 'Pendiente', prioridad: 'Media' };

export function Editor({ catalogos, edit = false }) {
  const { id } = useParams();
  const { data, error, retry } = useResource(edit ? '/solicitudes/' + id : null);
  return <>
    <BackLink to={edit ? '/solicitudes/' + id : '/solicitudes'}>{edit ? 'Volver al detalle' : 'Volver a solicitudes'}</BackLink>
    <div className="page-heading"><div><h1>{edit ? 'Editar solicitud' : 'Nueva solicitud'}</h1>
      <p>Completa los datos de la solicitud.</p></div></div>
    {edit && error ? <ResourceError error={error} retry={retry} /> : edit && !data ? <Loading />
      : <EditorForm key={id || 'new'} id={id} data={data || blank} catalogos={catalogos} />}
  </>;
}

function EditorForm({ id, data, catalogos }) {
  const [values, setValues] = useState(data);
  const [fields, setFields] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();
  const errorBox = useRef(null);
  useEffect(() => { if (error) errorBox.current?.focus(); }, [error]);

  async function save(event) {
    event.preventDefault();
    setSaving(true); setError(''); setFields({});
    const payload = Object.fromEntries(Object.keys(blank).map((key) => [key, values[key]]));
    try {
      const result = id ? await api.patch('/solicitudes/' + id, payload) : await api.post('/solicitudes', payload);
      navigate('/solicitudes/' + result.data.id, { replace: true, state: { status: id ? 'Cambios guardados.' : 'Solicitud creada.' } });
    } catch (problem) {
      setError(message(problem)); setFields(problem.response?.data?.fields || {});
    } finally { setSaving(false); }
  }

  function field(key) {
    return {
      id: key, name: key, value: values[key], required: true, 'aria-invalid': Boolean(fields[key]),
      'aria-describedby': fields[key] ? key + '-error' : undefined,
      onChange: (event) => setValues((current) => ({ ...current, [key]: event.target.value })),
    };
  }

  function fieldError(key) {
    return fields[key] && <span className="field-error" id={key + '-error'}>{fields[key]}</span>;
  }

  return <form className="panel section-card editor" onSubmit={save}>
    {error && <div tabIndex={-1} ref={errorBox}><Notice>{error}</Notice></div>}
    <div className="field"><label htmlFor="titulo">Título</label><input {...field('titulo')} maxLength={120} />{fieldError('titulo')}</div>
    <div className="field"><label htmlFor="descripcion">Descripción</label><textarea {...field('descripcion')} rows={5} maxLength={4000} />{fieldError('descripcion')}</div>
    <div className="field-grid">
      {['area', 'estado', 'prioridad'].map((key) => <div className="field" key={key}>
        <label htmlFor={key}>{labels[key]}</label>
        <select {...field(key)}>{key === 'area' && <option value="">Selecciona un área</option>}
          {catalogos[key].map((value) => <option key={value}>{value}</option>)}</select>{fieldError(key)}
      </div>)}
    </div>
    <div className="actions form-actions">
      <Link className="button secondary" to={id ? '/solicitudes/' + id : '/solicitudes'}>Cancelar</Link>
      <button className="button primary" disabled={saving}>{saving ? 'Guardando…' : id ? 'Guardar cambios' : 'Crear solicitud'}<ArrowRight size={17} aria-hidden="true" /></button>
    </div>
  </form>;
}
