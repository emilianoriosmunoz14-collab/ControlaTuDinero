
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api.js';
import { CONFIG } from '../config.js';

export default function RecuperarPassword() {
  const [email, setEmail] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    setMensaje('');
    setError('');
    setLoading(true);

    try {
      const response = await apiFetch(
        CONFIG.ENDPOINTS.forgotPassword,
        {
          method: 'POST',
          body: { email },
        }
      );

      setMensaje(response.message);
    } catch (err) {
      setError(err.message || 'No se pudo procesar la solicitud.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-container">
      <section className="auth-card">
        <h1>Recuperar contraseña</h1>

        <p>
          Escribe el correo asociado a tu cuenta.
          Te enviaremos instrucciones para recuperar
          tu contraseña.
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="recovery-email">
            Correo electrónico
          </label>

          <input
            id="recovery-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="correo@ejemplo.com"
            required
            maxLength={190}
          />

          <button type="submit" disabled={loading}>
            {loading ? 'Enviando...' : 'Enviar instrucciones'}
          </button>
        </form>

        {mensaje && (
          <p role="status">{mensaje}</p>
        )}

        {error && (
          <p role="alert">{error}</p>
        )}

        <p>
          <Link to={CONFIG.ROUTES.login}>
            Volver al inicio de sesión
          </Link>
        </p>
      </section>
    </main>
  );
}
