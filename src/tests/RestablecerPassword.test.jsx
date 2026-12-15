import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RestablecerPassword from '../pages/RestablecerPassword.jsx';
import { apiFetch } from '../api.js';

vi.mock('../api.js', () => ({
  apiFetch: vi.fn(),
}));

function renderPage(url = '/restablecer-password?token=token-prueba') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <RestablecerPassword />
    </MemoryRouter>
  );
}

describe('RestablecerPassword', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('muestra los campos de nueva contraseña y confirmación', () => {
    renderPage();

    expect(screen.getByLabelText(/nueva/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/confirmar/i)).toBeInTheDocument();
  });

  it('impide enviar el formulario si no hay token', async () => {
    const user = userEvent.setup();
    renderPage('/restablecer-password');

    await user.type(screen.getByLabelText(/nueva/i), 'Clave1234');
    await user.type(screen.getByLabelText(/confirmar/i), 'Clave1234');
    await user.click(screen.getByRole('button', { name: /cambiar/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/token/i);
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('muestra un error si las contraseñas no coinciden', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText(/nueva/i), 'Clave1234');
    await user.type(screen.getByLabelText(/confirmar/i), 'Clave5678');
    await user.click(screen.getByRole('button', { name: /cambiar/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/no coinciden/i);
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('restablece la contraseña correctamente', async () => {
    const user = userEvent.setup();
    apiFetch.mockResolvedValue({ message: 'Contraseña actualizada correctamente.' });

    renderPage();

    await user.type(screen.getByLabelText(/nueva/i), 'Clave1234');
    await user.type(screen.getByLabelText(/confirmar/i), 'Clave1234');
    await user.click(screen.getByRole('button', { name: /cambiar/i }));

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        '/api/auth/reset-password',
        {
          method: 'POST',
          body: {
            token: 'token-prueba',
            password: 'Clave1234',
          },
        }
      );
    });

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Contraseña actualizada correctamente.'
    );

    expect(screen.getByLabelText(/nueva/i)).toHaveValue('');
    expect(screen.getByLabelText(/confirmar/i)).toHaveValue('');
  });

  it('muestra un error si falla el restablecimiento', async () => {
    const user = userEvent.setup();
    apiFetch.mockRejectedValue(new Error('El enlace ha expirado.'));

    renderPage();

    await user.type(screen.getByLabelText(/nueva/i), 'Clave1234');
    await user.type(screen.getByLabelText(/confirmar/i), 'Clave1234');
    await user.click(screen.getByRole('button', { name: /cambiar/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El enlace ha expirado.'
    );
  });
});