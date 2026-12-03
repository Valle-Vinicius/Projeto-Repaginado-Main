import { API_URL, fetchAPI } from '../../js/core/api.js';
import {
  esc,
  formatarData,
  salvarFiltros as salvarFiltrosCore,
  carregarFiltros as carregarFiltrosCore,
} from '../../js/core/index.js';
import {
  esconderCarregamento,
  conectarBuscaTopbar,
  atualizarUsuario,
} from '../../js/core/ui.js';

const VALIDADE_API_URL = `${API_URL}/validade`;

const filtrosPersistidos = carregarFiltrosCore('validade');
const estado = {
  itens: [],
  status: filtrosPersistidos.status || 'TODOS',
  busca: filtrosPersistidos.busca || '',
};
const $ = (seletor) => document.querySelector(seletor);

window.BabycareCore.tornarBreadcrumbClicavel();
window.BabycareCore.adicionarBotaoVoltar('.validade-header', 'Voltar ao dashboard');

function moedaNumero(valor) {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format(Number(valor) || 0);
}

function classeStatus(status) {
  return (
    {
      VENCIDO: 'expired',
      CRITICO: 'critical',
      ATENCAO: 'attention',
      NORMAL: 'normal',
    }[status] || 'normal'
  );
}

function textoStatus(status) {
  return (
    {
      VENCIDO: 'Vencido',
      CRITICO: 'Até 7 dias',
      ATENCAO: 'Atenção',
      NORMAL: 'Normal',
    }[status] || status
  );
}

async function requisitar() {
  const params = new URLSearchParams({
    status: estado.status,
    busca: estado.busca,
  });
  const resposta = await fetchAPI(`${VALIDADE_API_URL}?${params}`, {
    credentials: 'include',
    cache: 'no-store',
  });
  const corpo = await resposta.json().catch(() => ({}));
  if (!resposta.ok) {
    throw new Error(corpo.mensagem || 'Não foi possível carregar as validades.');
  }
  return corpo;
}

function renderizarResumo(resumo = {}) {
  $('#totalValidity').textContent = resumo.total ?? 0;
  $('#expiredValidity').textContent = resumo.vencidos ?? 0;
  $('#criticalValidity').textContent = resumo.criticos ?? 0;
  $('#attentionValidity').textContent = resumo.atencao ?? 0;
}

function renderizarTabela(itens) {
  const corpo = $('#validityBody');
  corpo.replaceChildren();
  $('#validityCount').textContent = `${itens.length} ${itens.length === 1 ? 'lote' : 'lotes'}`;
  $('#validityEmpty').hidden = itens.length > 0;

  itens.forEach((item) => {
    const dias = Number(item.diasRestantes);
    const sinal =
      dias < 0
        ? `${Math.abs(dias)} dia${Math.abs(dias) === 1 ? '' : 's'} atrás`
        : `${dias} dia${dias === 1 ? '' : 's'}`;
    const linha = document.createElement('tr');
    linha.innerHTML = `<td><strong>${esc(item.produto)}</strong><small>${esc(item.codigo)}</small></td><td>${esc(item.numeroLote)}</td><td>${formatarData(item.dataValidade)}</td><td class="days ${classeStatus(item.status)}">${sinal}</td><td>${moedaNumero(item.quantidadeAtual)} ${esc(item.unidade || '')}</td><td>${esc(item.localizacao || 'Não informada')}</td><td>${esc(item.fornecedor || 'Não informado')}</td><td><span class="validity-badge ${classeStatus(item.status)}">${textoStatus(item.status)}</span></td>`;
    corpo.appendChild(linha);
  });
}

async function carregar() {
  try {
    const dados = await requisitar();
    estado.itens = Array.isArray(dados.itens) ? dados.itens : [];
    renderizarResumo(dados.resumo);
    renderizarTabela(estado.itens);
    document.body.dataset.validityState = 'ready';
  } catch (erro) {
    $('#validityEmpty').hidden = false;
    $('#validityEmpty').textContent = erro.message;
    document.body.dataset.validityState = 'error';
  } finally {
    esconderCarregamento();
  }
}

function atualizarFiltros() {
  estado.status = $('#validityStatus').value;
  estado.busca = $('#validitySearch').value.trim();
  salvarFiltrosCore('validade', { status: estado.status, busca: estado.busca });
  carregar();
}

$('#validityStatus')?.addEventListener('change', atualizarFiltros);
$('#validitySearch')?.addEventListener(
  'input',
  (() => {
    let timer;
    return () => {
      clearTimeout(timer);
      timer = setTimeout(atualizarFiltros, 250);
    };
  })()
);
$('#refreshValidity')?.addEventListener('click', carregar);
window.addEventListener('load', esconderCarregamento);

async function inicializar() {
  await atualizarUsuario();
  const parametrosUrl = new URLSearchParams(window.location.search);
  const statusUrl = parametrosUrl.get('status');
  if (
    statusUrl &&
    [...$('#validityStatus').options].some((opcao) => opcao.value === statusUrl)
  ) {
    estado.status = statusUrl;
  }
  if (parametrosUrl.has('busca')) estado.busca = parametrosUrl.get('busca') || '';
  if (![...$('#validityStatus').options].some((opcao) => opcao.value === estado.status)) {
    estado.status = 'TODOS';
  }
  $('#validityStatus').value = estado.status;
  $('#validitySearch').value = estado.busca;
  conectarBuscaTopbar($('#validitySearch'));
  await carregar();
}

inicializar();
