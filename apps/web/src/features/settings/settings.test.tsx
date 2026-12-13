import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { uuid } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { API, server } from '@/test/server';
import { SettingsScreen } from './settings-screen';

const router = { replace: vi.fn(), refresh: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const user = {
  id: uuid(1),
  email: 'ana@example.com',
  name: 'Ana',
  timezone: 'America/Sao_Paulo',
};

let patches: unknown[] = [];
beforeEach(() => {
  patches = [];
  router.replace.mockClear();
  server.use(
    http.get(`${API}/auth/me`, () => HttpResponse.json(user)),
    http.get(`${API}/themes`, () => HttpResponse.json([])),
    http.patch(`${API}/users/me`, async ({ request }) => {
      const body = (await request.json()) as object;
      patches.push(body);
      return HttpResponse.json({ ...user, ...body });
    }),
  );
});

const save = () => screen.getByRole('button', { name: 'Salvar' });

describe('SettingsScreen', () => {
  it('loads the name and the timezone of the signed-in user', async () => {
    renderWithProviders(<SettingsScreen />);
    expect(await screen.findByLabelText('Nome')).toHaveValue('Ana');
    expect(screen.getByLabelText('Fuso horário')).toHaveValue('America/Sao_Paulo');
    expect(screen.getByRole('radiogroup', { name: 'Tema' })).toBeInTheDocument();
  });

  it('saves name and timezone with PATCH /users/me', async () => {
    renderWithProviders(<SettingsScreen />);
    const name = await screen.findByLabelText('Nome');
    await userEvent.clear(name);
    await userEvent.type(name, 'Ana Maria');
    await userEvent.selectOptions(screen.getByLabelText('Fuso horário'), 'America/Manaus');
    await userEvent.click(save());
    await waitFor(() =>
      expect(patches).toEqual([{ name: 'Ana Maria', timezone: 'America/Manaus' }]),
    );
    expect(await screen.findByText('Ajustes salvos')).toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it('accepts another IANA zone typed in the free field', async () => {
    renderWithProviders(<SettingsScreen />);
    await userEvent.selectOptions(await screen.findByLabelText('Fuso horário'), 'Outro fuso…');
    const zone = screen.getByLabelText('Nome do fuso');
    await userEvent.clear(zone);
    await userEvent.type(zone, 'Europe/Paris');
    await userEvent.click(save());
    await waitFor(() => expect(patches).toEqual([{ name: 'Ana', timezone: 'Europe/Paris' }]));
  });

  it('shows an error for an invalid timezone and sends nothing', async () => {
    renderWithProviders(<SettingsScreen />);
    await userEvent.selectOptions(await screen.findByLabelText('Fuso horário'), 'Outro fuso…');
    const zone = screen.getByLabelText('Nome do fuso');
    await userEvent.clear(zone);
    await userEvent.type(zone, 'Mars/Base');
    await userEvent.click(save());
    expect(await screen.findByRole('alert')).toHaveTextContent('Fuso horário inválido');
    expect(patches).toEqual([]);
  });

  describe('password', () => {
    const fill = async (current: string, next: string, again = next) => {
      await userEvent.type(await screen.findByLabelText('Senha atual'), current);
      await userEvent.type(screen.getByLabelText('Nova senha'), next);
      await userEvent.type(screen.getByLabelText('Repita a nova senha'), again);
      await userEvent.click(screen.getByRole('button', { name: 'Trocar senha' }));
    };

    it('changes it and clears the fields', async () => {
      const bodies: unknown[] = [];
      server.use(
        http.put(`${API}/auth/password`, async ({ request }) => {
          bodies.push(await request.json());
          return new HttpResponse(null, { status: 204 });
        }),
      );
      renderWithProviders(<SettingsScreen />);
      await fill('antiga-12345', 'nova-frase-67890');
      expect(await screen.findByText('Senha trocada')).toBeInTheDocument();
      expect(bodies).toEqual([
        { currentPassword: 'antiga-12345', newPassword: 'nova-frase-67890' },
      ]);
      expect(screen.getByLabelText('Senha atual')).toHaveValue('');
    });

    it('catches a typo before sending', async () => {
      renderWithProviders(<SettingsScreen />);
      await fill('antiga-12345', 'nova-frase-67890', 'nova-frase-67891');
      expect(await screen.findByText('As duas senhas estão diferentes')).toBeInTheDocument();
    });

    it('says when the current one is wrong', async () => {
      server.use(
        http.put(`${API}/auth/password`, () =>
          HttpResponse.json(
            { statusCode: 400, code: 'WRONG_PASSWORD', message: 'A senha atual não confere.' },
            { status: 400 },
          ),
        ),
      );
      renderWithProviders(<SettingsScreen />);
      await fill('errada-12345', 'nova-frase-67890');
      expect(await screen.findByText('A senha atual não confere.')).toBeInTheDocument();
      expect(screen.getByLabelText('Senha atual')).toHaveFocus();
    });
  });

  it('signs out with "Sair" and goes to the login', async () => {
    let loggedOut = false;
    server.use(
      http.post(`${API}/auth/logout`, () => {
        loggedOut = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderWithProviders(<SettingsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
    expect(loggedOut).toBe(true);
  });
});
