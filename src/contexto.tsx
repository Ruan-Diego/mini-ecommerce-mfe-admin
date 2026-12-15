import { createContext, useContext, type ReactNode } from 'react';
import { criarEventBus, type EventBus } from '@ruan-diego/mini-event-contracts';
import type { ObterToken } from './api/http';

interface Admin {
  /** Onde o shell montou este MFE ("/admin"; "/" no modo standalone). */
  basePath: string;
  /** Token do shell (props.getToken): null enquanto não há login. */
  getToken: ObterToken;
  eventBus: EventBus;
}

const Contexto = createContext<Admin>({ basePath: '/', getToken: async () => null, eventBus: criarEventBus() });

/** Entrega às telas o que o shell passou ao ./App, sem repassar props tela a tela. */
export function AdminProvider({ basePath, getToken, eventBus, children }: Admin & { children: ReactNode }) {
  return <Contexto.Provider value={{ basePath, getToken, eventBus }}>{children}</Contexto.Provider>;
}

export const useAdmin = () => useContext(Contexto);

/**
 * Monta o endereço de uma tela deste MFE: caminho() é o painel e caminho('estoque') o estoque. É absoluto de
 * propósito: o shell monta o MFE numa rota "/admin/*", e ali um link relativo numa rota de layout parte da URL atual
 * ("estoque" dentro de /admin/produtos viraria /admin/produtos/estoque).
 */
export function useCaminho() {
  const base = useAdmin().basePath.replace(/\/+$/, '');
  return (tela = '') => (tela ? `${base}/${tela}` : base || '/');
}
