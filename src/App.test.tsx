import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import App from './App';
import { criarEventBus } from '@ruan-diego/mini-event-contracts';

afterEach(() => vi.unstubAllGlobals());

describe('mfe-admin', () => {
  it('o menu lateral funciona em todas as telas, montado pelo shell em /admin', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 500 })));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <MemoryRouter initialEntries={['/admin/produtos']}>
        <Routes>
          <Route path="/admin/*" element={<App basePath="/admin" getToken={async () => 'token'} eventBus={criarEventBus(new EventTarget())} />} />
        </Routes>
      </MemoryRouter>,
    );
    const menu = within(screen.getByRole('navigation', { name: 'Administração' }));
    const destinos = () => menu.getAllByRole('link').map((l) => l.getAttribute('href'));
    const esperados = ['/admin', '/admin/produtos', '/admin/estoque', '/admin/pedidos'];
    expect(destinos()).toEqual(esperados);
    expect(menu.getByRole('link', { current: 'page' })).toHaveTextContent('Produtos');

    await userEvent.click(menu.getByRole('link', { name: 'Estoque' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Estoque');
    expect(destinos()).toEqual(esperados);
    expect(menu.getByRole('link', { current: 'page' })).toHaveTextContent('Estoque');
  });

  it('renderiza a primeira tela a partir do basePath', async () => {
    // O painel busca na montagem; um 500 basta aqui (o comportamento do painel é testado em Painel.test.tsx).
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 500 })));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <MemoryRouter initialEntries={['/']}>
        <App basePath="/" getToken={async () => null} eventBus={criarEventBus(new EventTarget())} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Painel');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
