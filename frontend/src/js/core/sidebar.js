import logoUrl from '../../assets/images/babycare-logo.png';
import { fetchAPI } from './api.js';

export function montarSidebar() {
  const sidebar = document.querySelector('#sidebar');
  if (!sidebar) {
    return;
  }

  const { lerUsuario, esc } = window.BabycareCore;
  const usuario = lerUsuario();
  const perfil = String(
    usuario.perfilCodigo || usuario.perfil || usuario.cargo || usuario.role || ''
  )
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[ -]+/g, '_');
  const podeGerenciarUsuarios = ['GERENTE', 'ADMINISTRADOR'].includes(perfil);
  const paginaAtual = (window.location.pathname.split('/').pop() || 'dashboard').replace(
    /\.html$/,
    ''
  );
  const links = [
    [
      'dashboard.html',
      'Dashboard',
      '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"></rect><rect x="13.5" y="3.5" width="7" height="4.5" rx="1.5"></rect><rect x="13.5" y="10.5" width="7" height="10" rx="1.5"></rect><rect x="3.5" y="12.5" width="7" height="8" rx="1.5"></rect>',
    ],
    [
      'produtos.html',
      'Produtos',
      '<path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z"></path><path d="m3.7 7.7 8.3 4.5 8.3-4.5M12 12.2V21m-4.2-15 8.4 4.5"></path>',
    ],
    [
      'estoque.html',
      'Estoque',
      '<path d="m3 10 9-6 9 6v10H3V10Z"></path><path d="M7 20v-6h10v6M7 10h.01M12 10h.01M17 10h.01"></path>',
      false,
      'estoque',
    ],
    [
      'recebimentos.html',
      'Recebimentos',
      '<path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z"></path><path d="m3.7 7.7 8.3 4.5 8.3-4.5M12 12.2V21m-3.1-9.9 2.2 1.2m3.3 2.2 1.4 1.4 3-3"></path>',
    ],
    [
      'expedicoes.html',
      'Expedições',
      '<path d="M3 6h11v11H3zM14 10h4l3 3v4h-7"></path><circle cx="7.5" cy="18" r="2"></circle><circle cx="17.5" cy="18" r="2"></circle>',
    ],
    [
      'validade.html',
      'Validade',
      '<rect x="3" y="5" width="13" height="15" rx="2"></rect><path d="M7 3v4m5-4v4M3 10h13m2 2v3l2 1"></path><circle cx="18" cy="15" r="4"></circle>',
      false,
      'validade',
    ],
    [
      'relatorios.html',
      'Relatórios',
      '<path d="M4 19V5m0 14h17"></path><path d="m7 15 4-4 3 2 6-7m-4 0h4v4"></path>',
    ],
    [
      'auditoria.html',
      'Auditoria',
      '<rect x="5" y="5" width="14" height="16" rx="2"></rect><path d="M9 5V3h6v4H9zm-1 8 2.2 2.2L15.5 10"></path>',
    ],
    [
      'usuarios.html',
      'Usuários',
      '<circle cx="9" cy="8" r="3"></circle><path d="M3.5 20a5.5 5.5 0 0 1 11 0M16 11h5M18.5 8.5v5"></path>',
      true,
    ],
  ];

  const nome = String(usuario.nome || 'Usuário Babycare');
  const perfilTexto = perfil
    ? perfil
        .replace(/_/g, ' ')
        .toLocaleLowerCase('pt-BR')
        .replace(/(^|\s)\S/g, (letra) => letra.toLocaleUpperCase('pt-BR'))
    : 'Perfil de acesso';
  const nomes = nome.split(/\s+/).filter(Boolean);
  const iniciais = (
    nomes.length > 1 ? nomes[0][0] + nomes.at(-1)[0] : nome.slice(0, 2)
  ).toUpperCase();

  sidebar.innerHTML = `
    <div class="sidebar-top">
      <a class="brand" href="./dashboard.html" aria-label="Babycare - Dashboard">
        <img src="${logoUrl}" alt="Babycare">
        <span class="brand-caption">GESTÃO COM CUIDADO</span>
      </a>
      <button id="collapseSidebarButton" class="icon-button sidebar-collapse" type="button" aria-label="Recolher menu" title="Recolher menu">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"></path></svg>
      </button>
      <button id="closeSidebarButton" class="icon-button sidebar-close" type="button" aria-label="Fechar menu">×</button>
    </div>
    <label class="sidebar-search" for="sidebarSearch">
      <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"></circle><path d="m16 16 4.5 4.5"></path></svg>
      <input id="sidebarSearch" type="search" placeholder="Pesquisar..." autocomplete="off">
      <span class="shortcut">Ctrl K</span>
    </label>
    <p class="nav-heading">OPERAÇÃO</p>
    <nav class="main-nav" aria-label="Navegação principal">
      ${links
        .map(([href, label, icon, somenteGestao, tipoBadge]) => {
          if (somenteGestao && !podeGerenciarUsuarios) {
            return '';
          }
          const ativo = href.replace(/\.html$/, '') === paginaAtual;
          const badge = tipoBadge
            ? `<span class="sidebar-badge sidebar-badge-${tipoBadge}" data-sidebar-badge="${tipoBadge}" hidden></span>`
            : '';
          return `<a class="nav-link${ativo ? ' active' : ''}" href="./${href}" title="${label}"${ativo ? ' aria-current="page"' : ''}><svg aria-hidden="true" viewBox="0 0 24 24">${icon}</svg><span>${label}</span>${badge}</a>`;
        })
        .join('')}
    </nav>
    <p class="nav-heading nav-heading-secondary">SISTEMA</p>
    <nav class="secondary-nav">
      <a class="nav-link" href="./configuracoes.html"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3v2m0 14v2M3 12h2m14 0h2m-15.4-6.4 1.4 1.4m10 10 1.4 1.4m0-12.8-1.4 1.4m-10 10L6.6 20"></path><circle cx="12" cy="12" r="4"></circle></svg><span>Configurações</span></a>
      <button class="nav-link nav-link-button" type="button" data-coming-soon="Ajuda e suporte"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"></circle><circle cx="12" cy="12" r="4"></circle><path d="m5.6 5.6 3.6 3.6m5.6 5.6 3.6 3.6m0-12.8-3.6 3.6m-5.6 5.6-3.6 3.6"></path></svg><span>Ajuda e suporte</span></button>
    </nav>
    <div class="sidebar-user">
      <div id="sidebarAvatar" class="avatar" aria-hidden="true">${esc(iniciais)}</div>
      <div class="user-copy"><strong id="sidebarUserName">${esc(nome)}</strong><span id="sidebarUserRole">${esc(perfilTexto)}</span></div>
      <button id="logoutButton" class="logout-button" type="button" aria-label="Sair da conta"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10 5H5v14h5M14 8l4 4-4 4M8 12h10"></path></svg></button>
    </div>`;

  atualizarBadgesSidebar(sidebar);

  const abrir = document.querySelector('#openSidebarButton');
  const fechar = document.querySelector('#closeSidebarButton');
  const recolher = document.querySelector('#collapseSidebarButton');
  const atualizarBotaoRecolher = () => {
    const recolhida = document.body.classList.contains('sidebar-collapsed');
    recolher?.setAttribute('aria-label', recolhida ? 'Expandir menu' : 'Recolher menu');
    recolher?.setAttribute('title', recolhida ? 'Expandir menu' : 'Recolher menu');
    recolher?.setAttribute('aria-pressed', String(recolhida));
  };
  document.body.classList.toggle('sidebar-collapsed', window.BabycareCore.lerSidebarRecolhida());
  atualizarBotaoRecolher();
  recolher?.addEventListener('click', () => {
    const recolhida = !document.body.classList.contains('sidebar-collapsed');
    document.body.classList.toggle('sidebar-collapsed', recolhida);
    window.BabycareCore.salvarSidebarRecolhida(recolhida);
    atualizarBotaoRecolher();
  });
  abrir?.addEventListener('click', () => document.body.classList.add('sidebar-open'));
  fechar?.addEventListener('click', () => document.body.classList.remove('sidebar-open'));
  sidebar
    .querySelectorAll('.nav-link')
    .forEach((link) =>
      link.addEventListener('click', () => document.body.classList.remove('sidebar-open'))
    );
  document.querySelector('#sidebarSearch')?.addEventListener('input', (evento) => {
    const termo = evento.target.value.toLocaleLowerCase('pt-BR');
    sidebar.querySelectorAll('.main-nav .nav-link').forEach((link) => {
      link.hidden = Boolean(termo) && !link.textContent.toLocaleLowerCase('pt-BR').includes(termo);
    });
  });
  document.querySelector('#logoutButton')?.addEventListener('click', async () => {
    if (window.BabycareUI?.fazerLogout) {
      await window.BabycareUI.fazerLogout();
      return;
    }
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {}
    ['babycareUsuario', 'babycareUser'].forEach((chave) => {
      localStorage.removeItem(chave);
      sessionStorage.removeItem(chave);
    });
    window.location.href = './login.html';
  });
  sidebar
    .querySelectorAll('[data-coming-soon]')
    .forEach((botao) =>
      botao.addEventListener('click', () =>
        window.BabycareUI?.mostrarToast(
          `O módulo ${botao.dataset.comingSoon} será desenvolvido na próxima etapa.`
        )
      )
    );
}

async function atualizarBadgesSidebar(sidebar) {
  const elementos = sidebar.querySelectorAll('[data-sidebar-badge]');
  if (!elementos.length) {
    return;
  }

  try {
    const resposta = await fetchAPI('/api/dashboard?periodo=30d', {
      credentials: 'include',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!resposta.ok) {
      return;
    }

    const dados = await resposta.json();
    const resumo = dados.resumo || {};
    const resumoValidades = dados.resumoValidades || {};
    const contagens = {
      estoque: Number(resumo.estoqueBaixo || 0) + Number(resumo.semEstoque || 0),
      validade: Number(resumoValidades.produtosPendentes || 0),
    };

    elementos.forEach((elemento) => {
      const quantidade = contagens[elemento.dataset.sidebarBadge] || 0;
      elemento.textContent = quantidade > 99 ? '99+' : String(quantidade);
      elemento.hidden = quantidade <= 0;
      elemento.setAttribute('aria-label', `${quantidade} pendência(s)`);
    });
  } catch (erro) {
    console.warn('[Sidebar] Não foi possível atualizar os contadores.');
  }
}

export default montarSidebar;
