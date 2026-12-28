import { Link } from 'react-router-dom';
import { Button } from '@ruan-diego/mini-design-system';
import { indicadoresDeEstoque } from '../api/estoque';
import { indicadoresDePedidos, listarPedidos } from '../api/pedidos';
import { useAdmin, useCaminho } from '../contexto';
import { formatarDataHora, formatarMoeda, numeroDoPedido } from '../formato';
import { useRecurso } from '../useRecurso';
import { EsqueletoTabela } from './EsqueletoTabela';
import { Proibido } from './Proibido';
import { Status } from './Status';

/** Quantos pedidos a lista de "últimos pedidos" mostra. */
const ULTIMOS = 10;

/**
 * Painel: quatro indicadores (pedidos de hoje, faturamento do dia e aguardando pagamento vêm do pedido-service;
 * estoque abaixo do limite vem do estoque-service, que é dono da regra) e os 10 últimos pedidos. As três chamadas
 * andam juntas: se qualquer uma responde 403 a tela inteira vira "Acesso negado"; outra falha vira erro com
 * "Tentar de novo" (um painel pela metade enganaria).
 */
export function Painel() {
  const { getToken } = useAdmin();
  const caminho = useCaminho();
  const painel = useRecurso(async (sinal) => {
    const [pedidos, estoque, ultimos] = await Promise.all([
      indicadoresDePedidos(getToken, sinal),
      indicadoresDeEstoque(getToken, sinal),
      listarPedidos(getToken, { pagina: 0, tamanho: ULTIMOS }, sinal),
    ]);
    return { pedidos, estoque, ultimos: ultimos.itens };
  }, getToken);

  if (painel.estado === 'erro' && painel.status === 403) return <Proibido />;

  return (
    <>
      <h1 className="h2 admin-titulo">Painel</h1>

      {painel.estado === 'carregando' && (
        <div className="painel-esqueleto" aria-busy="true">
          <div className="grade-indicadores" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="card indicador">
                <div className="esqueleto" />
              </div>
            ))}
          </div>
          <EsqueletoTabela rotulo="Carregando painel" linhas={ULTIMOS} />
        </div>
      )}

      {painel.estado === 'erro' && (
        <div className="card estado" role="alert">
          <p className="h4">Não foi possível carregar o painel.</p>
          <p className="muted">{painel.mensagem}</p>
          <Button onClick={painel.tentarDeNovo}>Tentar de novo</Button>
        </div>
      )}

      {painel.estado === 'pronto' && (
        <>
          <section aria-label="Indicadores" className="grade-indicadores">
            <Indicador rotulo="Pedidos hoje" valor={String(painel.dados.pedidos.pedidosHoje)} />
            <Indicador rotulo="Faturamento do dia" valor={formatarMoeda(painel.dados.pedidos.faturamentoDoDia)} nota="Pedidos pagos criados hoje" />
            <Indicador
              rotulo="Aguardando pagamento"
              valor={String(painel.dados.pedidos.aguardandoPagamento)}
              nota="Expiram em 30 min"
            />
            <Indicador
              rotulo={`Estoque abaixo de ${painel.dados.estoque.limite}`}
              valor={String(painel.dados.estoque.estoqueBaixo)}
              link={{ para: caminho('estoque'), texto: 'Ver estoque' }}
            />
          </section>

          <section className="card ultimos" aria-labelledby="ultimos-titulo">
            <div className="ultimos-topo">
              <h2 id="ultimos-titulo" className="h3">
                Últimos pedidos
              </h2>
              <Link to={caminho('pedidos')}>Ver todos os pedidos</Link>
            </div>
            {painel.dados.ultimos.length === 0 ? (
              <p className="muted">Nenhum pedido ainda.</p>
            ) : (
              <div className="tabela-rolavel">
                <table className="tabela">
                  <caption className="sr">Os {ULTIMOS} pedidos mais recentes</caption>
                  <thead>
                    <tr>
                      <th scope="col">Pedido</th>
                      <th scope="col">Cliente</th>
                      <th scope="col">Data</th>
                      <th scope="col">Status</th>
                      <th scope="col" className="num">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {painel.dados.ultimos.map((pedido) => (
                      <tr key={pedido.id}>
                        <th scope="row">{numeroDoPedido(pedido)}</th>
                        <td>{pedido.endereco.destinatario}</td>
                        <td>{formatarDataHora(pedido.criadoEm)}</td>
                        <td>
                          <Status status={pedido.status} />
                        </td>
                        <td className="num">{formatarMoeda(pedido.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}

interface PropsIndicador {
  rotulo: string;
  valor: string;
  /** Só quando o rótulo não basta: como o número é calculado ou o que acontece com ele. */
  nota?: string;
  link?: { para: string; texto: string };
}

function Indicador({ rotulo, valor, nota, link }: PropsIndicador) {
  return (
    <div className="card indicador">
      <span className="muted">{rotulo}</span>
      <span className="indicador-valor">{valor}</span>
      {nota && <span className="muted indicador-nota">{nota}</span>}
      {link && <Link to={link.para}>{link.texto}</Link>}
    </div>
  );
}
