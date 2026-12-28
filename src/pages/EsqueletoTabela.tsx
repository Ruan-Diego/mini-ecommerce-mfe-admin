/** Lugar de uma tabela que está carregando: cabeçalho e linhas com a altura das linhas prontas. */
export function EsqueletoTabela({ rotulo, linhas = 8 }: { rotulo: string; linhas?: number }) {
  return (
    <div role="status" aria-label={rotulo} className="card esqueleto-tabela">
      {Array.from({ length: linhas + 1 }, (_, i) => (
        <div key={i} className="esqueleto-linha">
          <div className="esqueleto" />
        </div>
      ))}
    </div>
  );
}
