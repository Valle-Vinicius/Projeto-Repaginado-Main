export interface OpcoesAtalhos {
  onBuscaGlobal?: () => void;
  onFecharModal?: () => void;
  onSubmitForm?: () => void;
}

export function configurarAtalhos(opcoes?: OpcoesAtalhos): () => void;
