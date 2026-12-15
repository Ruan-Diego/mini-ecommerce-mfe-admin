import type { Produto } from './api/catalogo';
import type { AjusteFeito, ItemEstoque, TipoDeAjuste } from './api/estoque';

/** Uma linha da tela: o produto do catálogo com o saldo do estoque-service (0 e "sem cadastro" se ele não tem saldo). */
export interface LinhaDeEstoque {
  produtoId: string;
  sku: string;
  nome: string;
  ativo: boolean;
  /** O estoque-service tem saldo registrado para o produto. */
  cadastrado: boolean;
  disponivel: number;
  reservado: number;
  /** Abaixo do limite, pela regra do estoque-service. Sem saldo cadastrado não conta: lá esse produto não existe. */
  baixo: boolean;
}

export const ROTULO_AJUSTE: Record<TipoDeAjuste, string> = {
  ENTRADA: 'Entrada (chegou mercadoria)',
  PERDA: 'Perda (avaria ou extravio)',
  CORRECAO: 'Correção (contagem do estoque)',
};

const linha = (produto: Pick<Produto, 'id' | 'sku' | 'nome' | 'ativo'>, item?: ItemEstoque): LinhaDeEstoque => ({
  produtoId: produto.id,
  sku: produto.sku,
  nome: produto.nome,
  ativo: produto.ativo,
  cadastrado: item !== undefined,
  disponivel: item?.disponivel ?? 0,
  reservado: item?.reservado ?? 0,
  baixo: item?.estoqueBaixo ?? false,
});

/** "Todos": quem manda é a página do catálogo (por nome); o saldo entra em cada produto, ou "sem cadastro". */
export function linhasDosProdutos(produtos: Produto[], itens: ItemEstoque[]): LinhaDeEstoque[] {
  const saldos = new Map(itens.map((i) => [i.produtoId, i]));
  return produtos.map((p) => linha(p, saldos.get(p.id)));
}

/**
 * "Abaixo de N": quem manda é o estoque, do menor saldo para o maior, como o servidor devolve. Saldo sem produto no
 * catálogo ainda aparece, pelo id, para o admin não perdê-lo de vista.
 */
export function linhasDosSaldos(itens: ItemEstoque[], produtos: Produto[]): LinhaDeEstoque[] {
  const porId = new Map(produtos.map((p) => [p.id, p]));
  return itens.map((i) =>
    linha(porId.get(i.produtoId) ?? { id: i.produtoId, sku: '—', nome: `Produto ${i.produtoId.slice(0, 8)}`, ativo: true }, i),
  );
}

/** "Entrada de 5", "Perda de 2" ou "Correção". */
export const descreverAjuste = ({ tipo, quantidade }: AjusteFeito) =>
  tipo === 'ENTRADA' ? `Entrada de ${quantidade}` : tipo === 'PERDA' ? `Perda de ${quantidade}` : 'Correção';

const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Busca por nome ou SKU, sem diferenciar acento e maiúscula (no filtro "Abaixo de N", que não passa pela busca do catálogo). */
export function filtrarLinhas(linhas: LinhaDeEstoque[], busca: string): LinhaDeEstoque[] {
  const procurado = normalizar(busca.trim());
  return procurado === '' ? linhas : linhas.filter((l) => normalizar(`${l.nome} ${l.sku}`).includes(procurado));
}

/** Troca o saldo de uma linha pelo que o servidor devolveu depois do ajuste. */
export function aplicarItem(linhas: LinhaDeEstoque[], item: ItemEstoque): LinhaDeEstoque[] {
  return linhas.map((l) =>
    l.produtoId === item.produtoId
      ? { ...l, cadastrado: true, disponivel: item.disponivel, reservado: item.reservado, baixo: item.estoqueBaixo }
      : l,
  );
}

/** Quanto sobra no disponível depois do ajuste, só para a prévia na tela; o servidor é quem calcula de verdade. */
export function saldoDepois(disponivel: number, tipo: TipoDeAjuste, quantidade: number): number {
  if (tipo === 'ENTRADA') return disponivel + quantidade;
  if (tipo === 'PERDA') return disponivel - quantidade;
  return quantidade;
}

/** Confere o ajuste antes de enviar; devolve a mensagem de erro ou null. `texto` é o que foi digitado. */
export function validarAjuste(tipo: TipoDeAjuste, texto: string, disponivel: number): string | null {
  const digitado = texto.trim();
  if (digitado === '') return 'Informe a quantidade.';
  const quantidade = Number(digitado);
  if (!Number.isInteger(quantidade)) return 'Use um número inteiro.';
  if (tipo === 'CORRECAO') return quantidade < 0 ? 'O saldo não pode ser negativo.' : null;
  if (quantidade < 1) return 'A quantidade deve ser de 1 em diante.';
  if (tipo === 'PERDA' && quantidade > disponivel) return `A perda não pode passar do disponível (${disponivel}).`;
  return null;
}
