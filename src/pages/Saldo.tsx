import type { ItemEstoque } from '../api/estoque';

/** Saldo disponível com a cor do alerta; "—" se o produto não tem estoque cadastrado ou o serviço não respondeu. */
export function Saldo({ item }: { item?: Pick<ItemEstoque, 'disponivel' | 'estoqueBaixo'> }) {
  if (!item) return <>—</>;
  const cor = item.disponivel === 0 ? 'saldo-zero' : item.estoqueBaixo ? 'saldo-baixo' : undefined;
  return <span className={cor}>{item.disponivel}</span>;
}
