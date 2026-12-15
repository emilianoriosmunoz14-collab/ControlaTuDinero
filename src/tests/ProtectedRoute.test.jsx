import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import { useAuth } from '../context/AuthContext.jsx';

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}));

function renderProtectedRoute() {
  return render(
    <MemoryRouter initialEntries={['/privado']}>
      <Routes>
        <Route
          path="/privado"
          element={
            <ProtectedRoute>
              <h1>Panel privado</h1>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<h1>Inicio de sesión</h1>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('muestra un mensaje mientras verifica la sesión', () => {
    useAuth.mockReturnValue({
      isAuthenticated: false,
      loading: true,
    });

    renderProtectedRoute();

    expect(screen.getByText(/verificando/i)).toBeInTheDocument();
  });

  it('redirige al inicio de sesión si el usuario no está autenticado', () => {
    useAuth.mockReturnValue({
      isAuthenticated: false,
      loading: false,
    });

    renderProtectedRoute();

    expect(
      screen.getByRole('heading', { name: /inicio de sesión/i })
    ).toBeInTheDocument();
  });

  it('permite acceder si el usuario está autenticado', () => {
    useAuth.mockReturnValue({
      isAuthenticated: true,
      loading: false,
    });

    renderProtectedRoute();

    expect(
      screen.getByRole('heading', { name: /panel privado/i })
    ).toBeInTheDocument();
  });
});