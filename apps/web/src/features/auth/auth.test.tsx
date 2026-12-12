import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { uuid } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { API, server } from '@/test/server';
import { safeNext } from './api';
import { LoginScreen } from './login-screen';
import { RegisterScreen } from './register-screen';
import { UserMenu } from './user-menu';

const router = { replace: vi.fn(), refresh: vi.fn(), push: vi.fn() };
let search = '';
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(search),
  usePathname: () => '/',
}));

const authUser = { id: uuid(1), email: 'ana@example.com', name: 'Ana' };
const user = { ...authUser, timezone: 'America/Manaus' };
const config = (registrationEnabled: boolean) =>
  http.get(`${API}/auth/config`, () => HttpResponse.json({ registrationEnabled }));
const apiError = (status: number, code: string, message: string) =>
  HttpResponse.json({ statusCode: status, code, message }, { status });

beforeEach(() => {
  search = '';
  router.replace.mockClear();
  router.refresh.mockClear();
});

describe('safeNext', () => {
  it('only accepts same-site paths', () => {
    expect(safeNext('/jardim?x=1')).toBe('/jardim?x=1');
    for (const evil of ['//evil.com', 'https://evil.com', '/\\evil.com', '', null, undefined]) {
      expect(safeNext(evil)).toBe('/');
    }
  });
});

describe('LoginScreen', () => {
  it('validates inline, in Portuguese, before calling the API', async () => {
    server.use(config(false));
    renderWithProviders(<LoginScreen />);
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('Informe um e-mail válido')).toBeInTheDocument();
    expect(screen.getByText('Informe a senha')).toBeInTheDocument();
  });

  it('signs in, keeps no partial user cached and goes where the visitor was heading', async () => {
    search = '?next=/jardim';
    let body: unknown;
    server.use(
      config(false),
      http.post(`${API}/auth/login`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(authUser);
      }),
    );
    const { queryClient } = renderWithProviders(<LoginScreen />);
    await userEvent.type(screen.getByLabelText('E-mail'), ' Ana@Example.com ');
    await userEvent.type(screen.getByLabelText('Senha'), 'cavalo-azul-42');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/jardim'));
    expect(body).toEqual({ email: 'ana@example.com', password: 'cavalo-azul-42' });
    expect(router.refresh).toHaveBeenCalled();
    // the login answer has no timezone: Ajustes must fetch the full user, not reuse it
    expect(queryClient.getQueryData(['auth', 'me'])).toBeUndefined();
  });

  it('never redirects off-site, whatever ?next= says', async () => {
    search = '?next=//evil.example';
    server.use(
      config(false),
      http.post(`${API}/auth/login`, () => HttpResponse.json(authUser)),
    );
    renderWithProviders(<LoginScreen />);
    await userEvent.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'cavalo-azul-42');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
  });

  it('shows the generic server message on a wrong password and stays put', async () => {
    server.use(
      config(false),
      http.post(`${API}/auth/login`, () =>
        apiError(401, 'UNAUTHENTICATED', 'E-mail ou senha incorretos.'),
      ),
    );
    renderWithProviders(<LoginScreen />);
    await userEvent.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'errada');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('offers signup only when the API says it is open', async () => {
    server.use(config(false));
    const first = renderWithProviders(<LoginScreen />);
    await waitFor(() => expect(first.queryClient.getQueryData(['auth', 'config'])).toBeDefined());
    expect(screen.queryByRole('link', { name: 'Criar conta' })).not.toBeInTheDocument();
    first.unmount();

    server.use(config(true));
    renderWithProviders(<LoginScreen />);
    expect(await screen.findByRole('link', { name: 'Criar conta' })).toHaveAttribute(
      'href',
      '/cadastro',
    );
  });
});

describe('RegisterScreen', () => {
  it('shows the password rules', async () => {
    server.use(config(true));
    renderWithProviders(<RegisterScreen />);
    expect(await screen.findByText(/Pelo menos 10 caracteres/)).toBeInTheDocument();
  });

  it('rejects a weak password inline and creates the account with a strong one', async () => {
    let body: unknown;
    server.use(
      config(true),
      http.post(`${API}/auth/register`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(authUser, { status: 201 });
      }),
    );
    renderWithProviders(<RegisterScreen />);
    await userEvent.type(await screen.findByLabelText('E-mail'), 'ana@example.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'curta');
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(await screen.findByText(/Use pelo menos 10 caracteres/)).toBeInTheDocument();
    expect(body).toBeUndefined();

    await userEvent.clear(screen.getByLabelText('Senha'));
    await userEvent.type(screen.getByLabelText('Senha'), 'cavalo-azul-42');
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(body).toMatchObject({ email: 'ana@example.com', password: 'cavalo-azul-42' });
  });

  it('is not there when signup is closed: it sends the visitor to the login', async () => {
    server.use(config(false));
    renderWithProviders(<RegisterScreen />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
    expect(screen.queryByLabelText('E-mail')).not.toBeInTheDocument();
  });
});

describe('UserMenu', () => {
  it('shows who is signed in and signs out', async () => {
    let loggedOut = false;
    server.use(
      http.get(`${API}/auth/me`, () => HttpResponse.json(user)),
      http.post(`${API}/auth/logout`, () => {
        loggedOut = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { queryClient, store } = renderWithProviders(<UserMenu />, {
      preloadedState: {
        ui: {
          panel: null,
          gardenFilters: {},
          drafts: { 'learning-form:new': { idea: 'Cache' } },
          learningFilters: {},
        },
      },
    });
    const clear = vi.spyOn(queryClient, 'clear');
    expect(await screen.findByText('Ana')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Sair da conta' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
    expect(loggedOut).toBe(true);
    // the cache is wiped: nothing of this user stays in the browser
    expect(clear).toHaveBeenCalled();
    expect(store.getState().ui.drafts).toEqual({});
  });

  it('signs out locally even if the server call fails', async () => {
    server.use(
      http.get(`${API}/auth/me`, () => HttpResponse.json(user)),
      http.post(`${API}/auth/logout`, () => HttpResponse.error()),
    );
    renderWithProviders(<UserMenu />);
    await userEvent.click(await screen.findByRole('button', { name: 'Sair da conta' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
    expect(within(document.body).queryByText('Ana')).toBeInTheDocument();
  });
});
