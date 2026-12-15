
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../api.js';
import { CONFIG } from '../config.js';

export default function RestablecerPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!token || token.length < 40 || token.length > 200) {
      setError('El enlace de recuperación no es válido.');
      return;
    }

    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (new TextEncoder().encode(password).length > 72) {
      setError('La contraseña no puede superar los 72 bytes.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);

    try {
      const data = await apiFetch(CONFIG.ENDPOINTS.resetPassword, {
        method: 'POST',
        body: {
          token,
          password,
        },
      });

      setSuccess(
        data?.message ||
        'Contraseña actualizada. Inicia sesión nuevamente.'
      );

    } catch (err) {
      setError(
        err.message ||
        'El enlace es inválido, expiró o ya fue utilizado.'
      );
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <main className="password-page">
        <section className="password-card">
          <div className="password-icon">!</div>

          <h1>Enlace no válido</h1>

          <p className="password-description">
            No encontramos un token de recuperación.
            Solicita un nuevo enlace para continuar.
          </p>

          <Link className="password-button password-button-link"
            to="/recuperar-password">
            Solicitar nuevo enlace
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="password-page">
      <section className="password-card">
        <div className="password-icon">🔒</div>

        <p className="password-eyebrow">CONTROLATUDINERO</p>

        <h1>Crea una nueva contraseña</h1>

        <p className="password-description">
          Elige una contraseña segura para volver a acceder
          a tu cuenta.
        </p>

        {error && (
          <div className="password-alert password-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="password-alert password-success" role="status">
            {success}
          </div>
        )}

        {!success && (
          <form onSubmit={handleSubmit}>
            <div className="password-field">
              <label htmlFor="new-password">
                Nueva contraseña
              </label>

              <input
                id="new-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                autoComplete="new-password"
                required
                disabled={loading}
              />
            </div>

            <div className="password-field">
              <label htmlFor="confirm-password">
                Confirmar contraseña
              </label>

              <input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repite tu contraseña"
                autoComplete="new-password"
                required
                disabled={loading}
              />
            </div>

            <button
              className="password-button"
              type="submit"
              disabled={loading}
            >
              {loading ? 'Actualizando...' : 'Cambiar contraseña'}
            </button>
          </form>
        )}

        {success && (
          <Link className="password-button password-button-link" to="/login">
            Ir a iniciar sesión
          </Link>
        )}

        {!success && (
          <Link className="password-back" to="/login">
            ← Volver a iniciar sesión
          </Link>
        )}
      </section>
    </main>
  );
}