import { NavLink, Outlet } from 'react-router-dom';
import { useCaminho } from '../contexto';

/**
 * Rota de layout das telas do admin: navegação lateral (Painel, Produtos, Estoque, Pedidos) e a tela da vez no
 * <Outlet>. Quem barra quem não é admin é o shell (rota protegida) e, de verdade, o gateway.
 */
export function LayoutAdmin() {
  const caminho = useCaminho();
  const classe = ({ isActive }: { isActive: boolean }) => (isActive ? 'on' : undefined);
  return (
    <section className="wrap admin">
      <nav aria-label="Administração" className="side admin-nav">
        <NavLink to={caminho()} end className={classe}>
          Painel
        </NavLink>
        <NavLink to={caminho('produtos')} className={classe}>
          Produtos
        </NavLink>
        <NavLink to={caminho('estoque')} className={classe}>
          Estoque
        </NavLink>
        <NavLink to={caminho('pedidos')} className={classe}>
          Pedidos
        </NavLink>
      </nav>
      <div className="admin-conteudo">
        <Outlet />
      </div>
    </section>
  );
}
