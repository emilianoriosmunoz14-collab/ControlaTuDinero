
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api.js';
import { CONFIG } from '../config.js';

const money = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
});

function fechaBonita(fecha) {
  if (!fecha) return 'Sin fecha límite';
  const [year, month, day] = fecha.split('-');
  return `${day}/${month}/${year}`;
}

export default function Metas() {
  const [metas, setMetas] = useState([]);
  const [cuentas, setCuentas] = useState([]);

  const [nombre, setNombre] = useState('');
  const [objetivo, setObjetivo] = useState('');
  const [fecha, setFecha] = useState('');
  const [cuentaId, setCuentaId] = useState('');

  const [aportes, setAportes] = useState({});
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [aporteActivo, setAporteActivo] = useState(null);

  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  async function cargarInformacion() {
    setError('');

    try {
      const [metasData, cuentasData] = await Promise.all([
        apiFetch(CONFIG.ENDPOINTS.goals),
        apiFetch(CONFIG.ENDPOINTS.accounts),
      ]);

      setMetas(metasData.goals || []);
      setCuentas(cuentasData.accounts || []);
    } catch (err) {
      setError(err.message || 'No fue posible cargar la información.');
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarInformacion();
  }, []);

  async function crearMeta(event) {
    event.preventDefault();
    setError('');
    setMensaje('');

    if (!nombre.trim()) {
      setError('Escribe el nombre de tu meta.');
      return;
    }

    if (!Number.isFinite(Number(objetivo)) || Number(objetivo) <= 0) {
      setError('El objetivo debe ser mayor que cero.');
      return;
    }

    if (!cuentaId) {
      setError('Selecciona la cuenta relacionada con tu meta.');
      return;
    }

    setGuardando(true);

    try {
      const data = await apiFetch(CONFIG.ENDPOINTS.goals, {
        method: 'POST',
        body: {
          name: nombre.trim(),
          targetAmount: Number(objetivo),
          targetDate: fecha || null,
          accountId: Number(cuentaId),
        },
      });

      if (data.goal) {
        setMetas(actuales => [data.goal, ...actuales]);
      } else {
        await cargarInformacion();
      }

      setNombre('');
      setObjetivo('');
      setFecha('');
      setCuentaId('');
      setMensaje('¡Tu meta se creó correctamente!');
    } catch (err) {
      setError(err.message || 'No fue posible crear la meta.');
    } finally {
      setGuardando(false);
    }
  }

  async function registrarAporte(metaId) {
    setError('');
    setMensaje('');

    const cantidad = Number(aportes[metaId]);

    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      setError('Escribe una cantidad válida para aportar.');
      return;
    }

    setAporteActivo(metaId);

    try {
      const data = await apiFetch(
        `${CONFIG.ENDPOINTS.goals}/${metaId}/contributions`,
        {
          method: 'POST',
          body: { amount: cantidad },
        }
      );

      if (data.goal) {
        setMetas(actuales =>
          actuales.map(meta =>
            meta.id === metaId ? data.goal : meta
          )
        );
      }

      setAportes(actuales => ({ ...actuales, [metaId]: '' }));
      setMensaje('¡Aportación registrada correctamente!');
    } catch (err) {
      setError(err.message || 'No fue posible registrar la aportación.');
    } finally {
      setAporteActivo(null);
    }
  }

  const totalObjetivos = metas.reduce(
    (total, meta) => total + Number(meta.targetAmount || 0), 0
  );

  const totalAhorrado = metas.reduce(
    (total, meta) => total + Number(meta.savedAmount || 0), 0
  );

  const metasCompletadas = metas.filter(meta => meta.completed).length;

  return (
    <main className="management-page">
      <header className="management-header">
        <div>
          <p className="management-eyebrow">ControlaTuDinero</p>
          <h1>Mis metas de ahorro</h1>
          <p>Convierte tus planes en objetivos y sigue tu progreso.</p>
        </div>

        <Link to="/gasto" className="management-back">
          Volver al inicio
        </Link>
      </header>

      <section className="goal-summary">
        <article className="goal-summary-card">
          <span>Dinero ahorrado</span>
          <strong>{money.format(totalAhorrado)}</strong>
        </article>

        <article className="goal-summary-card">
          <span>Objetivo total</span>
          <strong>{money.format(totalObjetivos)}</strong>
        </article>

        <article className="goal-summary-card">
          <span>Metas completadas</span>
          <strong>{metasCompletadas} de {metas.length}</strong>
        </article>
      </section>

      {error && <p className="management-error">{error}</p>}
      {mensaje && <p className="management-success">{mensaje}</p>}

      <section className="management-grid">
        <form className="management-card" onSubmit={crearMeta}>
          <h2>Crear una meta</h2>
          <p className="management-description">
            Define cuánto quieres ahorrar y la cuenta a la que estará vinculada.
          </p>

          <label htmlFor="nombreMeta">Nombre de la meta</label>
          <input
            id="nombreMeta"
            value={nombre}
            onChange={e => setNombre(e.target.value)}
            placeholder="Ej. Comprar una laptop"
            maxLength={100}
          />

          <label htmlFor="objetivoMeta">Cantidad objetivo</label>
          <input
            id="objetivoMeta"
            type="number"
            min="0.01"
            step="0.01"
            value={objetivo}
            onChange={e => setObjetivo(e.target.value)}
            placeholder="Ej. 15000"
          />

          <label htmlFor="fechaMeta">Fecha límite (opcional)</label>
          <input
            id="fechaMeta"
            type="date"
            value={fecha}
            onChange={e => setFecha(e.target.value)}
          />

          <label htmlFor="cuentaMeta">Cuenta relacionada</label>
          <select
            id="cuentaMeta"
            value={cuentaId}
            onChange={e => setCuentaId(e.target.value)}
          >
            <option value="">Selecciona una cuenta</option>
            {cuentas.map(cuenta => (
              <option key={cuenta.id} value={cuenta.id}>
                {cuenta.name}
              </option>
            ))}
          </select>

          {cuentas.length === 0 && !cargando && (
            <p className="management-description">
              Primero necesitas registrar una cuenta.
              <Link to="/cuentas"> Ir a mis cuentas</Link>
            </p>
          )}

          <button type="submit" disabled={guardando || cargando || cuentas.length === 0}>
            {guardando ? 'Guardando...' : 'Crear meta'}
          </button>
        </form>

        <section className="management-card">
          <h2>Mis objetivos</h2>
          <p className="management-description">
            Consulta cuánto llevas ahorrado y cuánto te falta.
          </p>

          {cargando ? (
            <p>Cargando metas...</p>
          ) : metas.length === 0 ? (
            <p className="management-empty">
              Todavía no tienes metas. ¡Crea la primera!
            </p>
          ) : (
            <div className="goal-list">
              {metas.map(meta => {
                const progreso = Math.min(
                  100,
                  Math.max(0, Number(meta.progressPercent) || 0)
                );

                return (
                  <article className="goal-item" key={meta.id}>
                    <div className="goal-item-header">
                      <div>
                        <h3>{meta.name}</h3>
                        <p>{meta.accountName || 'Cuenta no disponible'}</p>
                      </div>

                      {meta.completed && (
                        <span className="goal-completed">Completada</span>
                      )}
                    </div>

                    <div className="goal-progress-label">
                      <strong>{money.format(Number(meta.savedAmount))}</strong>
                      <span>{progreso.toFixed(1)}%</span>
                    </div>

                    <div
                      className="goal-progress-track"
                      role="progressbar"
                      aria-valuenow={progreso}
                      aria-valuemin="0"
                      aria-valuemax="100"
                      aria-label={`Progreso de ${meta.name}`}
                    >
                      <div
                        className="goal-progress-fill"
                        style={{ width: `${progreso}%` }}
                      />
                    </div>

                    <div className="goal-details">
                      <span>
                        Objetivo: {money.format(Number(meta.targetAmount))}
                      </span>
                      <span>
                        Falta: {money.format(Number(meta.remainingAmount))}
                      </span>
                    </div>

                    <p className="goal-date">
                      Fecha límite: {fechaBonita(meta.targetDate)}
                    </p>

                    {!meta.completed && (
                      <div className="goal-contribution">
                        <label htmlFor={`aporte-${meta.id}`}>
                          Agregar aportación
                        </label>

                        <div className="goal-contribution-form">
                          <input
                            id={`aporte-${meta.id}`}
                            type="number"
                            min="0.01"
                            step="0.01"
                            placeholder="Cantidad"
                            value={aportes[meta.id] || ''}
                            onChange={e =>
                              setAportes(actuales => ({
                                ...actuales,
                                [meta.id]: e.target.value,
                              }))
                            }
                          />

                          <button
                            type="button"
                            disabled={aporteActivo === meta.id}
                            onClick={() => registrarAporte(meta.id)}
                          >
                            {aporteActivo === meta.id ? 'Guardando...' : 'Aportar'}
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}