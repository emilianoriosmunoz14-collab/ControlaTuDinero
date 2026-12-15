
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import Cuentas from '../pages/Cuentas.jsx';
import Subcategorias from '../pages/Subcategorias.jsx';
import RecuperarPassword from '../pages/RecuperarPassword.jsx';
import RestablecerPassword from '../pages/RestablecerPassword.jsx';
import { apiFetch } from '../api.js';

vi.mock('../api.js', () => ({
  apiFetch: vi.fn()
}));

function mount(Component, path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Component />
    </MemoryRouter>
  );
}

function change(id, value) {
  fireEvent.change(document.getElementById(id), {
    target: { value }
  });
}

function submit() {
  fireEvent.submit(document.querySelector('form'));
}

beforeEach(() => {
  apiFetch.mockReset();
});

describe('Ramas adicionales de cuentas', () => {
  it('muestra el mensaje predeterminado al fallar la consulta', async () => {
    apiFetch.mockRejectedValueOnce({});

    mount(Cuentas);

    expect(
      await screen.findByText('No fue posible cargar las cuentas.')
    ).toBeInTheDocument();
  });

  it('muestra tipos desconocidos y saldos alternativos', async () => {
    apiFetch.mockResolvedValueOnce({
      accounts: [
        {
          id: 1,
          name: 'Cuenta alternativa',
          accountType: 'personal',
          openingBalance: '250'
        },
        {
          id: 2,
          name: 'Cuenta sin saldo',
          accountType: 'cash'
        }
      ]
    });

    mount(Cuentas);

    expect(
      await screen.findByText('Cuenta alternativa')
    ).toBeInTheDocument();

    expect(screen.getByText('personal')).toBeInTheDocument();
    expect(screen.getByText('Cuenta sin saldo')).toBeInTheDocument();
    expect(screen.getByText('$250.00')).toBeInTheDocument();
    expect(screen.getByText('$0.00')).toBeInTheDocument();
  });

  it('muestra el error predeterminado al guardar una cuenta', async () => {
    apiFetch
      .mockResolvedValueOnce({ accounts: [] })
      .mockRejectedValueOnce({});

    mount(Cuentas);

    await screen.findByText('Todavía no tienes cuentas registradas.');

    change('nombreCuenta', 'Cuenta nueva');
    submit();

    expect(
      await screen.findByText('No fue posible guardar la cuenta.')
    ).toBeInTheDocument();
  });
});

describe('Ramas adicionales de subcategorías', () => {
  it('maneja respuestas sin listas', async () => {
    apiFetch.mockResolvedValue({});

    mount(Subcategorias);

    expect(
      await screen.findByText(
        'Todavía no tienes subcategorías registradas.'
      )
    ).toBeInTheDocument();

    expect(document.getElementById('categoriaSubcategoria').options)
      .toHaveLength(1);
  });

  it('muestra un error predeterminado de carga', async () => {
    apiFetch.mockRejectedValue({});

    mount(Subcategorias);

    expect(
      await screen.findByText('No fue posible cargar la información.')
    ).toBeInTheDocument();
  });

  it('muestra un error predeterminado al guardar', async () => {
    apiFetch
      .mockResolvedValueOnce({
        categories: [{ id: 1, name: 'Comida' }]
      })
      .mockResolvedValueOnce({ subcategories: [] })
      .mockRejectedValueOnce({});

    mount(Subcategorias);

    await screen.findByText('Comida');

    change('categoriaSubcategoria', '1');
    change('nombreSubcategoria', 'Supermercado');
    submit();

    expect(
      await screen.findByText(
        'No fue posible guardar la subcategoría.'
      )
    ).toBeInTheDocument();
  });
});

describe('Ramas adicionales de recuperación', () => {
  it('muestra un error genérico de recuperación', async () => {
    apiFetch.mockRejectedValueOnce({});

    mount(RecuperarPassword);

    change('recovery-email', 'prueba@example.com');
    submit();

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('No se pudo procesar la solicitud.');
  });

  it('muestra un error genérico al restablecer', async () => {
    apiFetch.mockRejectedValueOnce({});

    mount(RestablecerPassword, '/restablecer-password?token=abc');

    change('new-password', 'Clave1234');
    change('confirm-password', 'Clave1234');
    submit();

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('No se pudo cambiar la contraseña.');
  });
});
