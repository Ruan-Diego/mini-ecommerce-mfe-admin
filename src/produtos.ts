import { ErroDeApi } from './api/http';
import type { DadosDoProduto, ImagemProduto, Medidas, Produto } from './api/catalogo';

/** Limites do backend (domínio): a tela confere antes de enviar, o backend continua sendo a palavra final. */
export const MAXIMO_IMAGENS = 5;
export const TAMANHO_MAXIMO_IMAGEM = 2 * 1024 * 1024;
export const TIPOS_DE_IMAGEM = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type CampoDoProduto = 'sku' | 'nome' | 'descricao' | 'preco' | 'categoriaId' | 'imagens' | 'medidas';
export type ErrosDoProduto = Partial<Record<CampoDoProduto, string>>;

/** O formulário guarda tudo como texto (o preço é digitado). */
export interface FormularioDeProduto {
  sku: string;
  nome: string;
  descricao: string;
  preco: string;
  categoriaId: string;
  imagens: ImagemProduto[];
  medidas: Record<keyof Medidas, string>;
}

/** Limites do frete: até 200 cm por lado e 100 kg. */
export const LIMITE_DA_MEDIDA: Record<keyof Medidas, number> = { alturaCm: 200, larguraCm: 200, comprimentoCm: 200, pesoGramas: 100_000 };
const SEM_MEDIDAS = { alturaCm: '', larguraCm: '', comprimentoCm: '', pesoGramas: '' };

export const FORMULARIO_VAZIO: FormularioDeProduto = {
  sku: '',
  nome: '',
  descricao: '',
  preco: '',
  categoriaId: '',
  imagens: [],
  medidas: SEM_MEDIDAS,
};

export function formularioDe(produto: Produto): FormularioDeProduto {
  return {
    sku: produto.sku,
    nome: produto.nome,
    descricao: produto.descricao,
    preco: String(produto.preco).replace('.', ','),
    categoriaId: produto.categoriaId,
    imagens: produto.imagens,
    medidas: produto.medidas
      ? {
          alturaCm: String(produto.medidas.alturaCm),
          larguraCm: String(produto.medidas.larguraCm),
          comprimentoCm: String(produto.medidas.comprimentoCm),
          pesoGramas: String(produto.medidas.pesoGramas),
        }
      : SEM_MEDIDAS,
  };
}

const CAMPOS_DA_MEDIDA = Object.keys(LIMITE_DA_MEDIDA) as (keyof Medidas)[];

/** As quatro medidas ou nenhuma: com uma faltando não dá para calcular o frete. */
function validarMedidas(medidas: FormularioDeProduto['medidas']): string | undefined {
  const preenchidas = CAMPOS_DA_MEDIDA.filter((c) => medidas[c].trim() !== '');
  if (preenchidas.length === 0) return undefined;
  if (preenchidas.length < CAMPOS_DA_MEDIDA.length) return 'Preencha as quatro medidas ou deixe todas em branco.';
  const fora = CAMPOS_DA_MEDIDA.some((c) => {
    const valor = Number(medidas[c]);
    return !Number.isInteger(valor) || valor < 1 || valor > LIMITE_DA_MEDIDA[c];
  });
  return fora ? 'Use números inteiros: cada lado de 1 a 200 cm e o peso de 1 a 100.000 g.' : undefined;
}

function lerMedidas(medidas: FormularioDeProduto['medidas']): Medidas | null {
  if (medidas.alturaCm.trim() === '') return null;
  return {
    alturaCm: Number(medidas.alturaCm),
    larguraCm: Number(medidas.larguraCm),
    comprimentoCm: Number(medidas.comprimentoCm),
    pesoGramas: Number(medidas.pesoGramas),
  };
}

/** "289,90" ou "289.90" → 289.9; texto que não é número positivo → NaN. */
export function lerPreco(texto: string): number {
  const digitado = texto.trim();
  // Com vírgula, o ponto é separador de milhar ("1.289,90"); sem vírgula, o ponto é o decimal ("289.90").
  const normal = digitado.includes(',') ? digitado.replace(/\./g, '').replace(',', '.') : digitado;
  return normal === '' ? Number.NaN : Number(normal);
}

/** Confere o que dá para conferir sem o servidor. SKU só vale no cadastro (não muda depois). */
export function validar(dados: FormularioDeProduto, cadastro: boolean): ErrosDoProduto {
  const erros: ErrosDoProduto = {};
  if (cadastro) {
    const sku = dados.sku.trim();
    if (!sku) erros.sku = 'Informe o SKU.';
    else if (sku.length < 3 || sku.length > 32) erros.sku = 'O SKU deve ter de 3 a 32 caracteres.';
    else if (!/^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/.test(sku)) erros.sku = 'Use só letras, números e hífens entre blocos.';
  }
  if (!dados.nome.trim()) erros.nome = 'Informe o nome.';
  const preco = lerPreco(dados.preco);
  if (!(preco > 0)) erros.preco = 'Informe um preço maior que zero.';
  if (!dados.categoriaId) erros.categoriaId = 'Escolha a categoria.';
  if (dados.imagens.length > MAXIMO_IMAGENS) erros.imagens = `Até ${MAXIMO_IMAGENS} imagens por produto.`;
  if (dados.imagens.some((i) => !i.textoAlternativo.trim())) erros.imagens = 'Toda imagem precisa de texto alternativo.';
  const medidas = validarMedidas(dados.medidas);
  if (medidas) erros.medidas = medidas;
  return erros;
}

export function paraDados(dados: FormularioDeProduto, cadastro: boolean): DadosDoProduto {
  return {
    ...(cadastro ? { sku: dados.sku.trim() } : {}),
    nome: dados.nome.trim(),
    descricao: dados.descricao.trim(),
    preco: lerPreco(dados.preco),
    imagens: dados.imagens,
    categoriaId: dados.categoriaId,
    medidas: lerMedidas(dados.medidas),
  };
}

/** Nome do campo no backend → onde o erro aparece no formulário. O slug sai do nome, então o erro aparece no Nome. */
const CAMPO_NA_TELA: Record<string, CampoDoProduto> = {
  sku: 'sku',
  nome: 'nome',
  slug: 'nome',
  descricao: 'descricao',
  preco: 'preco',
  categoriaId: 'categoriaId',
  imagens: 'imagens',
  medidas: 'medidas',
};

/**
 * Os erros do backend, cada um no próprio campo. Quem diz o campo é o backend (`erros` e `campo` do problem+json), e
 * não o texto da mensagem. Sem campo conhecido devolve vazio e a tela mostra o erro acima do formulário.
 */
export function errosDoServidor(erro: unknown): ErrosDoProduto {
  const erros: ErrosDoProduto = {};
  if (!(erro instanceof ErroDeApi)) return erros;
  for (const { campo, mensagem } of erro.erros) {
    const onde = CAMPO_NA_TELA[campo];
    if (onde) erros[onde] ??= mensagem;
  }
  return erros;
}

/** Confere o arquivo escolhido antes do upload; devolve a mensagem de erro ou null se pode enviar. */
export function validarArquivo(arquivo: { type: string; size: number }, imagensAtuais: number): string | null {
  if (imagensAtuais >= MAXIMO_IMAGENS) return `O produto já tem ${MAXIMO_IMAGENS} imagens.`;
  if (!(TIPOS_DE_IMAGEM as readonly string[]).includes(arquivo.type)) return 'A imagem deve ser JPEG, PNG ou WebP.';
  if (arquivo.size > TAMANHO_MAXIMO_IMAGEM) return 'A imagem deve ter até 2 MB.';
  return null;
}
