
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../api.js';
import { CONFIG } from '../config.js';

export default function RestablecerPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    setMensaje('');
    setError('');

    if (!token) {
      setError('El enlace de recuperación no contiene un token válido.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    setLoading(true);

    try {
      const response = await apiFetch(
        CONFIG.ENDPOINTS.resetPassword,
        {
          method: 'POST',
          body: {
            token,
            password,
          },
        }
      );

      setMensaje(response.message);
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.message || 'No se pudo cambiar la contraseña.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-container">
      <section className="auth-card">
        <h1>Restablecer contraseña</h1>

        <p>Escribe y confirma tu nueva contraseña.</p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="new-password">
            Nueva contraseña
          </label>

          <input
            id="new-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            maxLength={72}
            required
          />

          <label htmlFor="confirm-password">
            Confirmar contraseña
          </label>

          <input
            id="confirm-password"
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            minLength={8}
            maxLength={72}
            required
          />

          <button type="submit" disabled={loading}>
            {loading ? 'Actualizando...' : 'Cambiar contraseña'}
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
