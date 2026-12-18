import { useState, type FormEvent } from 'react';
import { Button, Chip, Input, Modal, Pill } from '@ruan-diego/mini-design-system';
import { listarProdutos, produtosPorIds } from '../api/catalogo';
import { ajustarEstoque, ajustesDoProduto, consultarSaldos, indicadoresDeEstoque, listarEstoque, type TipoDeAjuste } from '../api/estoque';
import { useAdmin } from '../contexto';
import { formatarDataHora } from '../formato';
import {
  ROTULO_AJUSTE,
  aplicarItem,
  descreverAjuste,
  filtrarLinhas,
  linhasDosProdutos,
  linhasDosSaldos,
  saldoDepois,
  validarAjuste,
  type LinhaDeEstoque,
} from '../estoque';
import { useRecurso } from '../useRecurso';
import { Proibido } from './Proibido';

const POR_PAGINA = 20;
const AJUSTES_NO_HISTORICO = 10;

/**
 * Estoque: o saldo disponível e o reservado de cada produto (o reservado é de pedidos ainda não pagos e não pode ser
 * mexido aqui). São dois modos, porque nome e saldo moram em serviços diferentes:
 * - "Todos": a página vem do catálogo (com busca no servidor) e o saldo dela, numa consulta só, do estoque-service;
 * - "Abaixo de N": a lista vem do estoque-service, que é dono da regra, e os nomes, numa consulta só, do catálogo.
 * O ajuste tem motivo: entrada e perda são relativas ao saldo de agora (o servidor soma ou subtrai com o item
 * travado, então não atropela pedidos que reservam ao mesmo tempo) e correção define o saldo depois de uma contagem.
 */
export function Estoque() {
  const { getToken } = useAdmin();
  const [digitado, setDigitado] = useState('');
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(0);
  const [somenteBaixo, setSomenteBaixo] = useState(false);
  const [alvo, setAlvo] = useState<LinhaDeEstoque | null>(null);
  const [aviso, setAviso] = useState('');
  /** Linhas ajustadas desde a última consulta, e quanto isso mudou a contagem do chip. */
  const [ajustes, setAjustes] = useState<Map<string, LinhaDeEstoque>>(new Map());
  const [diferenca, setDiferenca] = useState(0);

  const indicadores = useRecurso((sinal) => indicadoresDeEstoque(getToken, sinal), getToken);
  const limite = indicadores.estado === 'pronto' ? indicadores.dados.limite : null;

  const chave = somenteBaixo ? `baixo|${limite}` : `todos|${busca}|${pagina}`;
  const lista = useRecurso(async (sinal): Promise<{ linhas: LinhaDeEstoque[]; totalPaginas: number }> => {
    if (somenteBaixo) {
      const itens = await listarEstoque(getToken, limite ?? undefined, sinal);
      const produtos = await produtosPorIds(getToken, itens.map((i) => i.produtoId), sinal);
      return { linhas: linhasDosSaldos(itens, produtos), totalPaginas: 1 };
    }
    const produtos = await listarProdutos(getToken, busca, pagina, POR_PAGINA, sinal);
    const itens = await consultarSaldos(getToken, produtos.itens.map((p) => p.id), sinal);
    return { linhas: linhasDosProdutos(produtos.itens, itens), totalPaginas: produtos.totalPaginas };
  }, chave);

  const falha = indicadores.estado === 'erro' ? indicadores : lista.estado === 'erro' ? lista : null;
  if (falha?.status === 403) return <Proibido />;

  /** Toda consulta nova traz o saldo do servidor: os ajustes guardados na tela deixam de valer. */
  function consultar(proxima: { busca?: string; pagina?: number; somenteBaixo?: boolean }) {
    setAjustes(new Map());
    setBusca(proxima.busca ?? busca);
    setPagina(proxima.pagina ?? 0);
    setSomenteBaixo(proxima.somenteBaixo ?? somenteBaixo);
  }

  const todas = lista.estado === 'pronto' ? lista.dados.linhas.map((l) => ajustes.get(l.produtoId) ?? l) : [];
  const visiveis = somenteBaixo ? filtrarLinhas(todas, busca) : todas;
  const totalPaginas = lista.estado === 'pronto' ? lista.dados.totalPaginas : 1;

  return (
    <>
      <h1 className="h2 admin-titulo">Estoque</h1>
      <p className="sr" role="status" aria-live="polite">
        {aviso}
      </p>

      {falha ? (
        <div className="card estado" role="alert">
          <p className="h4">Não foi possível carregar o estoque.</p>
          <p className="muted">{falha.mensagem}</p>
          <Button onClick={falha.tentarDeNovo}>Tentar de novo</Button>
        </div>
      ) : (
        <>
          <p className="muted nota-estoque">Reservado = itens presos em pedidos aguardando pagamento. A reserva expira junto com o pedido.</p>

          <div className="filtros-estoque">
            <form
              className="busca-produtos busca-estoque"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                consultar({ busca: digitado.trim() });
              }}
            >
              <div className="field">
                <label htmlFor="busca-estoque">Buscar por nome ou SKU</label>
                <input id="busca-estoque" type="search" className="input" value={digitado} onChange={(e) => setDigitado(e.target.value)} />
              </div>
              <Button type="submit" variante="secundario">
                Buscar
              </Button>
            </form>
            {indicadores.estado === 'pronto' && (
              <div role="group" aria-label="Filtrar por saldo" className="chips-estoque">
                <Chip ativo={!somenteBaixo} onClick={() => consultar({ somenteBaixo: false })}>
                  Todos
                </Chip>
                <Chip ativo={somenteBaixo} onClick={() => consultar({ somenteBaixo: true })}>
                  Abaixo de {limite} ({indicadores.dados.estoqueBaixo + diferenca})
                </Chip>
              </div>
            )}
          </div>

          {lista.estado === 'carregando' ? (
            <div role="status" aria-label="Carregando estoque" className="card esqueleto" style={{ height: 280 }} />
          ) : visiveis.length === 0 ? (
            <div className="card estado">
              <p className="h4">
                {busca !== '' ? `Nenhum produto para “${busca}”.` : somenteBaixo ? `Nenhum produto abaixo de ${limite}.` : 'Nenhum produto cadastrado ainda.'}
              </p>
            </div>
          ) : (
            <div className="card tabela-rolavel">
              <table className="tabela">
                <caption className="sr">Estoque por produto</caption>
                <thead>
                  <tr>
                    <th scope="col">SKU</th>
                    <th scope="col">Produto</th>
                    <th scope="col" className="num">
                      Disponível
                    </th>
                    <th scope="col" className="num">
                      Reservado
                    </th>
                    <th scope="col">Situação</th>
                    <th scope="col">
                      <span className="sr">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visiveis.map((linha) => (
                    <tr key={linha.produtoId} className={linha.ativo ? undefined : 'linha-desativada'}>
                      <th scope="row" className="mono">
                        {linha.sku}
                      </th>
                      <td>
                        {linha.nome}
                        {!linha.ativo && <span className="muted"> (desativado)</span>}
                      </td>
                      <td className="num">{linha.disponivel}</td>
                      <td className="num">{linha.reservado}</td>
                      <td>
                        {!linha.cadastrado ? (
                          <Pill tom="erro">Sem estoque cadastrado</Pill>
                        ) : linha.disponivel === 0 ? (
                          <Pill tom="erro">Esgotado</Pill>
                        ) : linha.baixo ? (
                          <Pill tom="aviso">Estoque baixo</Pill>
                        ) : (
                          <Pill tom="sucesso">Ok</Pill>
                        )}
                      </td>
                      <td>
                        <Button pequeno variante="secundario" onClick={() => setAlvo(linha)}>
                          Ajustar{' '}
                          <span className="sr">{linha.nome}</span>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalPaginas > 1 && (
            <nav className="paginacao" aria-label="Paginação">
              <Button variante="secundario" pequeno disabled={pagina === 0} onClick={() => consultar({ pagina: pagina - 1 })}>
                Anterior
              </Button>
              <span aria-live="polite">
                Página {pagina + 1} de {totalPaginas}
              </span>
              <Button variante="secundario" pequeno disabled={pagina + 1 >= totalPaginas} onClick={() => consultar({ pagina: pagina + 1 })}>
                Próxima
              </Button>
            </nav>
          )}
        </>
      )}

      {alvo && (
        <FormAjuste
          key={alvo.produtoId}
          linha={alvo}
          onFechar={() => setAlvo(null)}
          onAjustado={(atualizada, mensagem) => {
            setAjustes((anteriores) => new Map(anteriores).set(atualizada.produtoId, atualizada));
            setDiferenca((d) => d + Number(atualizada.baixo) - Number(alvo.baixo));
            setAviso(mensagem);
            setAlvo(null);
          }}
        />
      )}
    </>
  );
}

interface PropsAjuste {
  linha: LinhaDeEstoque;
  onFechar: () => void;
  onAjustado: (linha: LinhaDeEstoque, mensagem: string) => void;
}

/** Modal de ajuste com motivo. A prévia ("3 → 8") é só uma conta de tela; o saldo final vem do servidor. */
function FormAjuste({ linha, onFechar, onAjustado }: PropsAjuste) {
  const { getToken } = useAdmin();
  const [tipo, setTipo] = useState<TipoDeAjuste>('ENTRADA');
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const quantidade = Number(texto.trim());
  const previa = texto.trim() !== '' && Number.isInteger(quantidade) ? saldoDepois(linha.disponivel, tipo, quantidade) : null;

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    const problema = validarAjuste(tipo, texto, linha.disponivel);
    setErro(problema ?? '');
    if (problema) return;

    setEnviando(true);
    try {
      const item = await ajustarEstoque(getToken, linha.produtoId, tipo, quantidade);
      onAjustado(aplicarItem([linha], item)[0], `Estoque de ${linha.nome} ajustado: ${item.disponivel} disponíveis.`);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível ajustar o estoque.');
      setEnviando(false);
    }
  }

  return (
    <Modal aberto titulo={`Ajustar estoque de ${linha.nome}`} aoFechar={() => !enviando && onFechar()}>
      <form className="form-ajuste" onSubmit={enviar} noValidate>
        <p className="muted">
          Disponível agora: <strong>{linha.disponivel}</strong> · Reservado: <strong>{linha.reservado}</strong>
        </p>
        <div className="field">
          <label htmlFor="ajuste-motivo">Motivo</label>
          <select id="ajuste-motivo" className="input" value={tipo} onChange={(e) => setTipo(e.target.value as TipoDeAjuste)}>
            {(Object.keys(ROTULO_AJUSTE) as TipoDeAjuste[]).map((t) => (
              <option key={t} value={t}>
                {ROTULO_AJUSTE[t]}
              </option>
            ))}
          </select>
        </div>
        <Input
          label={tipo === 'CORRECAO' ? 'Saldo correto' : 'Quantidade'}
          inputMode="numeric"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          erro={erro && !enviando ? erro : undefined}
        />
        {previa !== null && previa >= 0 && (
          <p aria-live="polite">
            Disponível: {linha.disponivel} → <strong>{previa}</strong>
          </p>
        )}
        <Historico produtoId={linha.produtoId} />
        <div className="form-acoes">
          <Button type="button" variante="secundario" onClick={onFechar} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="submit" disabled={enviando}>
            {enviando ? 'Salvando…' : 'Salvar ajuste'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Os últimos ajustes do produto, para conferir o que já foi lançado. Se falhar, o ajuste continua possível. */
function Historico({ produtoId }: { produtoId: string }) {
  const { getToken } = useAdmin();
  const historico = useRecurso((sinal) => ajustesDoProduto(getToken, produtoId, AJUSTES_NO_HISTORICO, sinal), produtoId);

  return (
    <section aria-labelledby="historico-titulo">
      <h3 id="historico-titulo" className="h4">
        Últimos ajustes
      </h3>
      {historico.estado === 'carregando' && <p className="muted">Carregando…</p>}
      {historico.estado === 'erro' && <p className="muted">Não foi possível carregar o histórico.</p>}
      {historico.estado === 'pronto' &&
        (historico.dados.length === 0 ? (
          <p className="muted">Nenhum ajuste registrado.</p>
        ) : (
          <ol className="historico-ajustes" aria-labelledby="historico-titulo">
            {historico.dados.map((a, i) => (
              <li key={`${a.em}-${i}`}>
                <span>
                  {descreverAjuste(a)}: {a.disponivelAntes} → {a.disponivelDepois}
                </span>
                <time dateTime={a.em} className="muted">
                  {formatarDataHora(a.em)}
                </time>
              </li>
            ))}
          </ol>
        ))}
    </section>
  );
}
