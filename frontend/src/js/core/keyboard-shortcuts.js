/** Configura atalhos globais sem interferir na edição de campos. */
export function configurarAtalhos(opcoes = {}) {
  const { onBuscaGlobal, onFecharModal, onSubmitForm } = opcoes;

  const aoPressionarTecla = (evento) => {
    const alvo = evento.target instanceof HTMLElement ? evento.target : null;
    const modalAberto = [
      ...document.querySelectorAll('[role="dialog"], .confirm-overlay.aberto'),
    ].find(
      (modal) =>
        !modal.hidden &&
        modal.getAttribute('aria-hidden') !== 'true' &&
        modal.getClientRects().length,
    );

    if (evento.key === 'Escape' && modalAberto) {
      if (onFecharModal) {
        onFecharModal();
      } else {
        const btnFechar = modalAberto.querySelector(
          '[data-dialog-close], [aria-label*="Fechar"], [aria-label*="fechar"], .modal-close, .close-button, .confirm-cancel',
        );
        btnFechar?.click();
      }
      return;
    }

    const editavel =
      alvo?.matches('input, textarea, select, [contenteditable="true"]') || alvo?.isContentEditable;

    if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'k') {
      evento.preventDefault();
      if (onBuscaGlobal) {
        onBuscaGlobal();
        return;
      }
      const buscas = document.querySelectorAll(
        '#sidebarSearch, #topbarSearch, .bc-topbar .bc-global-search input[type="search"]',
      );
      const busca = [...buscas].find((campo) => campo.getClientRects().length) || buscas[0];
      busca?.focus();
      return;
    }

    if (editavel) return;

    if (!evento.ctrlKey && !evento.metaKey && !evento.altKey && evento.key === '/') {
      const buscaGlobal = document.querySelector(
        '#topbarSearch, .bc-topbar .bc-global-search input[type="search"]',
      );
      if (buscaGlobal) {
        evento.preventDefault();
        buscaGlobal.focus();
      }
      return;
    }

    if (
      !evento.ctrlKey &&
      !evento.metaKey &&
      !evento.altKey &&
      evento.key.toLowerCase() === 'n' &&
      !modalAberto
    ) {
      const acaoNova = [...document.querySelectorAll('[data-shortcut="new"]')].find(
        (acao) =>
          !acao.disabled &&
          acao.getAttribute('aria-disabled') !== 'true' &&
          !acao.hidden &&
          acao.getClientRects().length,
      );
      if (acaoNova) {
        evento.preventDefault();
        acaoNova.click();
      }
      return;
    }

    if (evento.ctrlKey && evento.key === 'Enter') {
      if (onSubmitForm) {
        onSubmitForm();
        return;
      }
      const formAtivo = document.querySelector('form:not([novalidate])');
      if (formAtivo && !formAtivo.querySelector('button[type="submit"]:disabled')) {
        const btnSubmit = formAtivo.querySelector('button[type="submit"]');
        if (btnSubmit) btnSubmit.click();
      }
    }
  };

  document.addEventListener('keydown', aoPressionarTecla);
  return () => document.removeEventListener('keydown', aoPressionarTecla);
}
