/** Salva filtros/preferências de uma página no localStorage. */
export function salvarFiltros(chave, dados) {
  try {
    const atual = JSON.parse(localStorage.getItem(`babycare:filtros:${chave}`) || '{}');
    localStorage.setItem(`babycare:filtros:${chave}`, JSON.stringify({ ...atual, ...dados }));
  } catch {
    // A persistência é opcional quando o armazenamento não está disponível.
  }
}

/** Carrega filtros/preferências de uma página do localStorage. */
export function carregarFiltros(chave) {
  try {
    const bruto = localStorage.getItem(`babycare:filtros:${chave}`);
    return bruto ? JSON.parse(bruto) : {};
  } catch {
    return {};
  }
}

export function lerSidebarRecolhida() {
  try {
    return localStorage.getItem('babycare:sidebar-collapsed') === '1';
  } catch {
    return false;
  }
}

export function salvarSidebarRecolhida(recolhida) {
  try {
    localStorage.setItem('babycare:sidebar-collapsed', recolhida ? '1' : '0');
  } catch {
    // A preferência é opcional quando o armazenamento não está disponível.
  }
}
