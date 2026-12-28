import { Pill } from '@ruan-diego/mini-design-system';
import type { StatusPedido } from '../api/pedidos';
import { ROTULO_STATUS } from '../formato';

/** O que pede atenção leva etiqueta colorida; o andamento normal (pago, em separação, enviado, entregue) é texto. */
const EXCECOES: Partial<Record<StatusPedido, 'aviso' | 'erro'>> = { AGUARDANDO_PAGAMENTO: 'aviso', CANCELADO: 'erro' };

export function Status({ status }: { status: StatusPedido }) {
  const tom = EXCECOES[status];
  return tom ? <Pill tom={tom}>{ROTULO_STATUS[status]}</Pill> : <span>{ROTULO_STATUS[status]}</span>;
}
