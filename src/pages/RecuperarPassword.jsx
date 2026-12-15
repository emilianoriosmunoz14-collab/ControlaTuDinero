
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api.js';
import { CONFIG } from '../config.js';

export default function RecuperarPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    const correo = email.trim();

    if (!correo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      setError('Escribe un correo electrónico válido.');
      return;
    }

    setLoading(true);

    try {
      const data = await apiFetch(CONFIG.ENDPOINTS.forgotPassword, {
        method: 'POST',
        body: { email: correo },
      });

      setSuccess(
        data?.message ||
        'Si el correo está registrado, recibirás instrucciones para recuperar tu contraseña.'
      );

    } catch (err) {
      setError(err.message || 'No fue posible enviar la solicitud.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="password-page">
      <section className="password-card">
        <div className="password-icon">✉</div>

        <p className="password-eyebrow">CONTROLATUDINERO</p>

        <h1>¿Olvidaste tu contraseña?</h1>

        <p className="password-description">
          No te preocupes. Escribe el correo electrónico
          asociado a tu cuenta y te enviaremos instrucciones
          para restablecer tu contraseña.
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

        <form onSubmit={handleSubmit}>
          <div className="password-field">
            <label htmlFor="recovery-email">
              Correo electrónico
            </label>

            <input
              id="recovery-email"
              type="email"
              placeholder="ejemplo@correo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              maxLength={190}
              required
              disabled={loading || !!success}
            />
          </div>

          <button
            className="password-button"
            type="submit"
            disabled={loading || !!success}
          >
            {loading ? 'Enviando...' : 'Enviar instrucciones'}
          </button>
        </form>

        <Link className="password-back" to="/login">
          ← Volver a iniciar sesión
        </Link>
      </section>
    </main>
  );
}