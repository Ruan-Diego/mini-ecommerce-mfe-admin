import type { PedidoAdmin, StatusPedido } from './api/pedidos';

export const ROTULO_STATUS: Record<StatusPedido, string> = {
  AGUARDANDO_PAGAMENTO: 'Aguardando pagamento',
  PAGO: 'Pago',
  EM_SEPARACAO: 'Em separação',
  ENVIADO: 'Enviado',
  ENTREGUE: 'Entregue',
  CANCELADO: 'Cancelado',
};

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const formatarMoeda = (valor: number) => moeda.format(valor);

export const formatarDataHora = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(
    new Date(iso),
  );

export const numeroDoPedido = (pedido: Pick<PedidoAdmin, 'numero'>) => `#${pedido.numero}`;

/** "Pix", "Cartão final 1112 · 3×" ou "Ainda não pago". */
export function descreverPagamento({ pagamento }: Pick<PedidoAdmin, 'pagamento'>): string {
  if (!pagamento) return 'Ainda não pago';
  if (pagamento.metodo === 'PIX') return 'Pix';
  const cartao = pagamento.finalCartao ? `Cartão final ${pagamento.finalCartao}` : 'Cartão';
  return pagamento.parcelas > 1 ? `${cartao} · ${pagamento.parcelas}×` : `${cartao} · à vista`;
}
