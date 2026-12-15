/**
 * Produtos, no catalogo-service. A leitura é a vitrine pública (só produtos ativos); cadastrar, atualizar,
 * desativar e enviar imagem são `/admin/**` (papel admin). Produto nunca é apagado: pedidos antigos apontam
 * para ele, então "excluir" é desativar.
 */
import { chamar, comQuery, type ObterToken } from './http';
import type { Pagina } from './pedidos';

export interface ImagemProduto {
  url: string;
  textoAlternativo: string;
}

/** Medidas da embalagem, para o frete por peso e tamanho: de 1 a 200 cm por lado e até 100 kg. */
export interface Medidas {
  alturaCm: number;
  larguraCm: number;
  comprimentoCm: number;
  pesoGramas: number;
}

export interface Produto {
  id: string;
  sku: string;
  nome: string;
  slug: string;
  descricao: string;
  preco: number;
  imagens: ImagemProduto[];
  categoriaId: string;
  ativo: boolean;
  /** Nulo = sem medidas: o frete usa um volume padrão. */
  medidas: Medidas | null;
}

/** Corpo do POST e do PUT. `sku` e `slug` só valem no cadastro (não mudam depois); sem `slug`, ele sai do nome. */
export interface DadosDoProduto {
  sku?: string;
  nome: string;
  slug?: string;
  descricao: string;
  preco: number;
  imagens: ImagemProduto[];
  categoriaId: string;
  /** No PUT, ausente ou nulo apaga as medidas (o PUT substitui o produto inteiro). */
  medidas?: Medidas | null;
}

/**
 * Lista do admin: todos os produtos, inclusive desativados (`ativo: false`), por nome. A busca por texto acha no
 * nome, na descrição ou no SKU. Páginas começam em 0 (tamanho de 1 a 100, padrão 20).
 */
export const listarProdutos = (obterToken: ObterToken, busca?: string, pagina?: number, tamanho?: number, sinal?: AbortSignal) =>
  chamar<Pagina<Produto>>('GET', comQuery('/catalogo/admin/produtos', { busca, pagina, tamanho }), obterToken, { sinal });

/** SKU (ou slug) repetido responde 409 com o motivo em `detail` e o campo em `campo` ("sku" ou "slug"). */
export const cadastrarProduto = (obterToken: ObterToken, dados: DadosDoProduto) =>
  chamar<{ id: string }>('POST', '/catalogo/admin/produtos', obterToken, { corpo: dados });

export const atualizarProduto = (obterToken: ObterToken, id: string, dados: DadosDoProduto) =>
  chamar<void>('PUT', `/catalogo/admin/produtos/${encodeURIComponent(id)}`, obterToken, { corpo: dados });

export const desativarProduto = (obterToken: ObterToken, id: string) =>
  chamar<void>('DELETE', `/catalogo/admin/produtos/${encodeURIComponent(id)}`, obterToken);

/** Volta a mostrar na vitrine um produto desativado. Reativar um produto já ativo não muda nada (204). */
export const reativarProduto = (obterToken: ObterToken, id: string) =>
  chamar<void>('POST', `/catalogo/admin/produtos/${encodeURIComponent(id)}/reativar`, obterToken);

/** Quantos ids cabem numa consulta por ids (limite do catálogo e do estoque). */
export const MAXIMO_DE_IDS = 100;

/** Produtos pelos ids, inclusive desativados, por nome. Id que não existe fica fora da resposta. */
export async function produtosPorIds(obterToken: ObterToken, ids: readonly string[], sinal?: AbortSignal): Promise<Produto[]> {
  const lotes: string[][] = [];
  for (let i = 0; i < ids.length; i += MAXIMO_DE_IDS) lotes.push(ids.slice(i, i + MAXIMO_DE_IDS));
  const respostas = await Promise.all(
    lotes.map((lote) => chamar<Produto[]>('GET', `/catalogo/admin/produtos/por-ids?ids=${lote.join(',')}`, obterToken, { sinal })),
  );
  return respostas.flat();
}

/**
 * Envia uma imagem (JPEG, PNG ou WebP, até 2 MB); vai para o fim da galeria, que aceita até 5. O arquivo vai em
 * multipart (`arquivo`) e o texto alternativo na query: o endpoint lê `textoAlternativo` como @RequestParam, que o
 * Spring aceita nos dois lugares, e o Pact só consegue gravar a parte do arquivo no corpo multipart.
 */
export function enviarImagem(obterToken: ObterToken, id: string, arquivo: Blob, nomeDoArquivo: string, textoAlternativo: string) {
  const formulario = new FormData();
  formulario.append('arquivo', arquivo, nomeDoArquivo);
  return chamar<ImagemProduto>(
    'POST',
    comQuery(`/catalogo/admin/produtos/${encodeURIComponent(id)}/imagens`, { textoAlternativo }),
    obterToken,
    { formulario },
  );
}

export interface Categoria {
  id: string;
  nome: string;
  slug: string;
  /** Nulo = categoria raiz. */
  paiId: string | null;
}

/** Categorias em ordem alfabética (leitura pública da vitrine, para o seletor do formulário). */
export const listarCategorias = (obterToken: ObterToken, sinal?: AbortSignal) =>
  chamar<Categoria[]>('GET', '/catalogo/categorias', obterToken, { sinal });
