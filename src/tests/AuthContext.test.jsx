
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../api.js';

vi.mock('../api.js', () => ({
  apiFetch: vi.fn(),
}));

function AuthConsumer() {
  const { user, loading, isAuthenticated, login, logout } = useAuth();

  return (
    <section>
      <p>Estado: {loading ? 'Cargando' : 'Listo'}</p>
      <p>Autenticado: {isAuthenticated ? 'Sí' : 'No'}</p>
      <p>Usuario: {user?.email || 'Ninguno'}</p>

      <button onClick={() => login('prueba@correo.com', 'Clave1234')}>
        Iniciar sesión
      </button>

      <button onClick={() => logout().catch(() => {})}>
        Cerrar sesión
      </button>
    </section>
  );
}

function renderAuth() {
  return render(
    <AuthProvider>
      <AuthConsumer />
    </AuthProvider>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    apiFetch.mockReset();
  });

  it('recupera una sesión activa al iniciar', async () => {
    apiFetch.mockResolvedValue({
      user: { id: 1, email: 'prueba@correo.com' },
    });

    renderAuth();

    expect(
      await screen.findByText('Usuario: prueba@correo.com')
    ).toBeInTheDocument();

    expect(screen.getByText('Autenticado: Sí')).toBeInTheDocument();
    expect(apiFetch).toHaveBeenCalledWith('/api/auth/me');
  });

  it('mantiene al usuario sin autenticar si no existe una sesión', async () => {
    apiFetch.mockRejectedValue(new Error('No hay sesión'));

    renderAuth();

    expect(await screen.findByText('Estado: Listo')).toBeInTheDocument();
    expect(screen.getByText('Autenticado: No')).toBeInTheDocument();
    expect(screen.getByText('Usuario: Ninguno')).toBeInTheDocument();
  });

  it('inicia sesión y guarda los datos del usuario', async () => {
    const user = userEvent.setup();

    apiFetch
      .mockResolvedValueOnce({ user: null })
      .mockResolvedValueOnce({
        user: { id: 2, email: 'prueba@correo.com' },
      });

    renderAuth();

    await screen.findByText('Estado: Listo');

    await user.click(
      screen.getByRole('button', { name: 'Iniciar sesión' })
    );

    expect(
      await screen.findByText('Usuario: prueba@correo.com')
    ).toBeInTheDocument();

    expect(screen.getByText('Autenticado: Sí')).toBeInTheDocument();

    expect(apiFetch).toHaveBeenLastCalledWith('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'prueba@correo.com',
        password: 'Clave1234',
      },
    });
  });

  it('cierra sesión y elimina los datos del usuario', async () => {
    const user = userEvent.setup();

    apiFetch
      .mockResolvedValueOnce({
        user: { id: 1, email: 'prueba@correo.com' },
      })
      .mockResolvedValueOnce({});

    renderAuth();

    expect(
      await screen.findByText('Autenticado: Sí')
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Cerrar sesión' })
    );

    await waitFor(() => {
      expect(screen.getByText('Autenticado: No')).toBeInTheDocument();
    });

    expect(screen.getByText('Usuario: Ninguno')).toBeInTheDocument();

    expect(apiFetch).toHaveBeenLastCalledWith('/api/auth/logout', {
      method: 'POST',
    });
  });

  it('elimina la sesión local aunque falle la petición de cierre', async () => {
    const user = userEvent.setup();

    apiFetch
      .mockResolvedValueOnce({
        user: { id: 1, email: 'prueba@correo.com' },
      })
      .mockRejectedValueOnce(new Error('Error del servidor'));

    renderAuth();

    expect(
      await screen.findByText('Autenticado: Sí')
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Cerrar sesión' })
    );

    await waitFor(() => {
      expect(screen.getByText('Autenticado: No')).toBeInTheDocument();
    });
  });

  it('ignora una sesión exitosa después de desmontar el componente', async () => {
    let resolveSession;

    apiFetch.mockReturnValueOnce(
      new Promise(resolve => {
        resolveSession = resolve;
      })
    );

    const { unmount } = renderAuth();

    expect(apiFetch).toHaveBeenCalledWith('/api/auth/me');

    unmount();

    await act(async () => {
      resolveSession({
        user: { id: 1, email: 'prueba@correo.com' },
      });
    });
  });

  it('ignora una sesión rechazada después de desmontar el componente', async () => {
    let rejectSession;

    apiFetch.mockReturnValueOnce(
      new Promise((_, reject) => {
        rejectSession = reject;
      })
    );

    const { unmount } = renderAuth();

    expect(apiFetch).toHaveBeenCalledWith('/api/auth/me');

    unmount();

    await act(async () => {
      rejectSession(new Error('Sesión cancelada'));
    });
  });
});
