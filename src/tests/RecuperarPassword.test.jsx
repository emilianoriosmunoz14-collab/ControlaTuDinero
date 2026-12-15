import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RecuperarPassword from '../pages/RecuperarPassword.jsx';
import { apiFetch } from '../api.js';

vi.mock('../api.js', () => ({
  apiFetch: vi.fn(),
}));

describe('RecuperarPassword', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('muestra el formulario de recuperación', () => {
    render(
      <MemoryRouter>
        <RecuperarPassword />
      </MemoryRouter>
    );

    expect(screen.getByPlaceholderText('correo@ejemplo.com')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /enviar instrucciones/i })).toBeInTheDocument();
  });

  it('envía el correo y muestra el mensaje de éxito', async () => {
    const user = userEvent.setup();
    apiFetch.mockResolvedValue({ message: 'Revisa tu correo electrónico.' });

    render(
      <MemoryRouter>
        <RecuperarPassword />
      </MemoryRouter>
    );

    await user.type(
      screen.getByPlaceholderText('correo@ejemplo.com'),
      'prueba@correo.com'
    );

    await user.click(screen.getByRole('button', { name: /enviar instrucciones/i }));

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        '/api/auth/forgot-password',
        {
          method: 'POST',
          body: { email: 'prueba@correo.com' },
        }
      );
    });

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Revisa tu correo electrónico.'
    );
  });

  it('muestra un error cuando falla la solicitud', async () => {
    const user = userEvent.setup();
    apiFetch.mockRejectedValue(new Error('No se encontró el correo.'));

    render(
      <MemoryRouter>
        <RecuperarPassword />
      </MemoryRouter>
    );

    await user.type(
      screen.getByPlaceholderText('correo@ejemplo.com'),
      'prueba@correo.com'
    );

    await user.click(screen.getByRole('button', { name: /enviar instrucciones/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se encontró el correo.'
    );
  });
});