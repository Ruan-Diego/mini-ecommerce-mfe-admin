/**
 * Cliente HTTP do mfe-admin, sempre pelo gateway: `VITE_API_URL` é a base (ex.: http://localhost:8080/api) e o
 * caminho leva o prefixo do serviço (`/pedidos`, `/estoque`, `/catalogo`). O token vem do shell (`props.getToken`);
 * toda rota `/admin/**` exige o papel admin (sem ele o gateway e o serviço respondem 403).
 */

/** Erro de HTTP com a explicação que o backend mandou (problem+json: detalhe). */
export class ErroDeApi extends Error {
  constructor(
    readonly status: number,
    mensagem: string,
    /** Cada campo recusado, quando o backend diz (ex.: "sku" no 409 de SKU repetido, ou vários num 400). */
    readonly erros: ErroDeCampo[] = [],
  ) {
    super(mensagem);
  }
}

export interface ErroDeCampo {
  campo: string;
  mensagem: string;
}

/** Fonte do token do shell (`props.getToken`): null enquanto não há login. */
export type ObterToken = () => Promise<string | null>;

export type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface Opcoes {
  /** Corpo JSON (PUT, POST, PATCH). */
  corpo?: unknown;
  /** Corpo multipart (upload): o navegador põe o Content-Type com o boundary. */
  formulario?: FormData;
  sinal?: AbortSignal;
}

const baseUrl = () => (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

/**
 * O que mostrar ao admin: o `detail` do problem+json ou uma frase genérica. O catálogo diz também o campo: `erros`
 * traz todos (400 de validação do corpo) e `campo`, o único (409 e 422, regra do domínio).
 */
async function lerErro(resposta: Response): Promise<ErroDeApi> {
  try {
    const problema = (await resposta.json()) as { detail?: string; campo?: string; erros?: ErroDeCampo[] };
    if (problema.detail) {
      const unico = problema.campo ? [{ campo: problema.campo, mensagem: problema.detail }] : [];
      return new ErroDeApi(resposta.status, problema.detail, problema.erros?.length ? problema.erros : unico);
    }
  } catch {
    // corpo vazio ou que não é JSON: cai na frase genérica
  }
  if (resposta.status === 403) return new ErroDeApi(403, 'você não tem permissão de administrador');
  return new ErroDeApi(resposta.status, `o servidor respondeu HTTP ${resposta.status}`);
}

/** Monta a query string sem os valores vazios; `status` repetível vira `status=A&status=B`. */
export function comQuery(caminho: string, params: Record<string, string | number | readonly string[] | undefined | null>) {
  const query = new URLSearchParams();
  for (const [chave, valor] of Object.entries(params)) {
    if (valor === undefined || valor === null || valor === '') continue;
    for (const v of Array.isArray(valor) ? valor : [valor]) query.append(chave, String(v));
  }
  const texto = query.toString();
  return texto ? `${caminho}?${texto}` : caminho;
}

/** Devolve o JSON da resposta; 204 (sem corpo) devolve `undefined`. */
export async function chamar<T>(metodo: Metodo, caminho: string, obterToken: ObterToken, opcoes: Opcoes = {}): Promise<T> {
  const cabecalhos: Record<string, string> = { Accept: 'application/json' };
  const token = await obterToken();
  if (token) cabecalhos.Authorization = `Bearer ${token}`;

  let corpo: BodyInit | undefined;
  if (opcoes.formulario) {
    corpo = opcoes.formulario;
  } else if (opcoes.corpo !== undefined) {
    cabecalhos['Content-Type'] = 'application/json';
    corpo = JSON.stringify(opcoes.corpo);
  }

  const resposta = await fetch(`${baseUrl()}${caminho}`, { method: metodo, headers: cabecalhos, body: corpo, signal: opcoes.sinal });
  if (!resposta.ok) throw await lerErro(resposta);
  if (resposta.status === 204) return undefined as T;
  return (await resposta.json()) as T;
}
