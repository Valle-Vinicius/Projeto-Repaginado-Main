import { API_URL } from '../api';
import type {
  AtividadeDashboard,
  CategoriaDashboard,
  DadosDashboard,
  LoteAlerta,
  MovimentacaoPorDia,
  PeriodoDashboard,
  ProdutoAlerta,
  ProdutoMovimentado,
  ResumoDashboard,
  ResumoValidades,
} from './types';

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asRecord(value: unknown, field: string): JsonRecord {
  if (!isRecord(value)) {
    throw new Error(`A API retornou uma estrutura inválida em ${field}.`);
  }
  return value;
}

function asNumber(
  record: JsonRecord,
  key: string,
  field: string,
  options: { nullable?: boolean; allowNegative?: boolean } = {}
): number | null {
  const value = record[key];
  if (options.nullable && (value === null || value === undefined)) {
    return null;
  }

  const number = Number(value);
  if (!Number.isFinite(number) || (!options.allowNegative && number < 0)) {
    throw new Error(`A API retornou um valor inválido em ${field}.`);
  }
  return number;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

function asArray(value: unknown, field: string): unknown[] {
  if (value === null || value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error(`A API retornou uma lista inválida em ${field}.`);
  }
  return value;
}

function mapResumo(value: unknown): ResumoDashboard {
  const record = asRecord(value, 'resumo');
  return {
    totalProdutos: asNumber(record, 'totalProdutos', 'resumo.totalProdutos') ?? 0,
    estoqueTotal: asNumber(record, 'estoqueTotal', 'resumo.estoqueTotal') ?? 0,
    estoqueBaixo: asNumber(record, 'estoqueBaixo', 'resumo.estoqueBaixo') ?? 0,
    semEstoque: asNumber(record, 'semEstoque', 'resumo.semEstoque') ?? 0,
    movimentacoesPeriodo:
      asNumber(record, 'movimentacoesPeriodo', 'resumo.movimentacoesPeriodo') ?? 0,
    entradasPeriodo: asNumber(record, 'entradasPeriodo', 'resumo.entradasPeriodo') ?? 0,
    saidasPeriodo: asNumber(record, 'saidasPeriodo', 'resumo.saidasPeriodo') ?? 0,
    movimentacoesPeriodoAnterior:
      asNumber(
        record,
        'movimentacoesPeriodoAnterior',
        'resumo.movimentacoesPeriodoAnterior'
      ) ?? 0,
    variacaoMovimentacoesPercentual: asNumber(
      record,
      'variacaoMovimentacoesPercentual',
      'resumo.variacaoMovimentacoesPercentual',
      { nullable: true, allowNegative: true }
    ),
  };
}

function mapResumoValidades(value: unknown): ResumoValidades {
  const record = asRecord(value, 'resumoValidades');
  return {
    ate7Dias: asNumber(record, 'ate7Dias', 'resumoValidades.ate7Dias') ?? 0,
    ate30Dias: asNumber(record, 'ate30Dias', 'resumoValidades.ate30Dias') ?? 0,
    de8a30Dias: asNumber(record, 'de8a30Dias', 'resumoValidades.de8a30Dias') ?? 0,
    acima30Dias: asNumber(record, 'acima30Dias', 'resumoValidades.acima30Dias') ?? 0,
    vencidos: asNumber(record, 'vencidos', 'resumoValidades.vencidos') ?? 0,
    produtosPendentes:
      asNumber(record, 'produtosPendentes', 'resumoValidades.produtosPendentes') ?? 0,
  };
}

function mapMovimentacao(value: unknown): MovimentacaoPorDia {
  const record = asRecord(value, 'grafico');
  return {
    data: asString(record.data),
    entradas: asNumber(record, 'entradas', 'grafico.entradas') ?? 0,
    saidas: asNumber(record, 'saidas', 'grafico.saidas') ?? 0,
  };
}

function mapProdutoAlerta(value: unknown): ProdutoAlerta {
  const record = asRecord(value, 'alertas.produto');
  return {
    id: asNumber(record, 'id', 'alertas.produto.id') ?? 0,
    codigo: asString(record.codigo),
    nome: asString(record.nome, 'Produto sem nome'),
    estoqueMinimo: asNumber(record, 'estoqueMinimo', 'alertas.estoqueMinimo') ?? 0,
    estoqueAtual: asNumber(record, 'estoqueAtual', 'alertas.estoqueAtual') ?? 0,
    status: asString(record.status),
  };
}

function mapLoteAlerta(value: unknown): LoteAlerta {
  const record = asRecord(value, 'alertas.validade');
  return {
    loteId: asNumber(record, 'loteId', 'alertas.validade.loteId') ?? 0,
    produtoId: asNumber(record, 'produtoId', 'alertas.validade.produtoId') ?? 0,
    codigo: asString(record.codigo),
    nome: asString(record.nome, 'Produto sem nome'),
    numeroLote: asString(record.numeroLote),
    quantidadeAtual: asNumber(record, 'quantidadeAtual', 'alertas.validade.quantidadeAtual') ?? 0,
    dataValidade: asString(record.dataValidade),
    diasParaVencer: asNumber(record, 'diasParaVencer', 'alertas.validade.diasParaVencer', {
      allowNegative: true,
    }) ?? 0,
    status: asString(record.status),
  };
}

function mapCategoria(value: unknown): CategoriaDashboard {
  const record = asRecord(value, 'categorias');
  return {
    nome: asString(record.nome, 'Sem categoria'),
    total: asNumber(record, 'total', 'categorias.total') ?? 0,
  };
}

function mapAtividade(value: unknown): AtividadeDashboard {
  const record = asRecord(value, 'atividadesRecentes');
  return {
    id: asNumber(record, 'id', 'atividadesRecentes.id') ?? 0,
    tipo: asString(record.tipo, 'MOVIMENTACAO'),
    atividade: asString(record.atividade, 'Movimentação'),
    produto: asString(record.produto, 'Produto não informado'),
    produtoId: asNumber(record, 'produtoId', 'atividadesRecentes.produtoId') ?? 0,
    quantidade: asNumber(record, 'quantidade', 'atividadesRecentes.quantidade', {
      allowNegative: true,
    }) ?? 0,
    observacao: typeof record.observacao === 'string' ? record.observacao : null,
    usuario: asString(record.usuario, 'Usuário removido'),
    usuarioId:
      record.usuarioId === null
        ? null
        : asNumber(record, 'usuarioId', 'atividadesRecentes.usuarioId'),
    criadoEm: asString(record.criadoEm),
    status: asString(record.status, 'CONFIRMADA'),
  };
}

function mapProdutoMovimentado(value: unknown): ProdutoMovimentado {
  const record = asRecord(value, 'produtosMaisMovimentados');
  return {
    id: asNumber(record, 'id', 'produtosMaisMovimentados.id') ?? 0,
    nome: asString(record.nome, 'Produto sem nome'),
    totalMovimentado:
      asNumber(record, 'totalMovimentado', 'produtosMaisMovimentados.totalMovimentado') ?? 0,
    entradas: asNumber(record, 'entradas', 'produtosMaisMovimentados.entradas') ?? 0,
    saidas: asNumber(record, 'saidas', 'produtosMaisMovimentados.saidas') ?? 0,
    ajustes: asNumber(record, 'ajustes', 'produtosMaisMovimentados.ajustes') ?? 0,
  };
}

function parseDashboard(payload: unknown): DadosDashboard {
  const envelope = asRecord(payload, 'resposta');
  const data = isRecord(envelope.data) ? envelope.data : envelope;
  const alerts = isRecord(data.alertas) ? data.alertas : {};
  const period = data.periodo;
  const validPeriods: PeriodoDashboard[] = ['hoje', '7d', '30d', 'mes'];

  return {
    periodo:
      typeof period === 'string' && validPeriods.includes(period as PeriodoDashboard)
        ? (period as PeriodoDashboard)
        : '30d',
    resumo: mapResumo(data.resumo ?? data.summary),
    resumoValidades: mapResumoValidades(data.resumoValidades),
    grafico: asArray(data.grafico ?? data.movimentacoesGrafico, 'grafico').map(mapMovimentacao),
    alertas: {
      estoqueBaixo: asArray(alerts.estoqueBaixo, 'alertas.estoqueBaixo').map(mapProdutoAlerta),
      semEstoque: asArray(alerts.semEstoque, 'alertas.semEstoque').map(mapProdutoAlerta),
      produtosProximosDaValidade: asArray(
        alerts.produtosProximosDaValidade,
        'alertas.produtosProximosDaValidade'
      ).map(mapLoteAlerta),
      produtosVencidos: asArray(alerts.produtosVencidos, 'alertas.produtosVencidos').map(
        mapLoteAlerta
      ),
    },
    categorias: asArray(data.categorias ?? data.produtosPorCategoria, 'categorias').map(
      mapCategoria
    ),
    atividadesRecentes: asArray(
      data.atividadesRecentes ?? data.atividades,
      'atividadesRecentes'
    ).map(mapAtividade),
    produtosMaisMovimentados: asArray(
      data.produtosMaisMovimentados,
      'produtosMaisMovimentados'
    ).map(mapProdutoMovimentado),
  };
}

function redirecionarParaLogin(): void {
  sessionStorage.setItem(
    'babycare:returnAfterLogin',
    `${window.location.pathname}${window.location.search}${window.location.hash}`
  );
  sessionStorage.setItem('babycare:sessionExpired', '1');
  ['babycareUsuario', 'babycareUser'].forEach((key) => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  });
  window.location.replace('/login');
}

export async function carregarDashboard(
  periodo: PeriodoDashboard,
  signal: AbortSignal
): Promise<DadosDashboard | null> {
  const url = new URL(`${API_URL}/dashboard`, window.location.origin);
  url.searchParams.set('periodo', periodo);

  const response = await fetch(url, {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
    credentials: 'include',
    signal,
  });

  if (response.status === 401 || response.status === 403) {
    redirecionarParaLogin();
    return null;
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('A API retornou uma resposta inválida para o dashboard.');
  }

  if (!response.ok) {
    const body = isRecord(payload) ? payload : {};
    throw new Error(
      typeof body.mensagem === 'string'
        ? body.mensagem
        : `A API retornou HTTP ${response.status}.`
    );
  }

  return parseDashboard(payload);
}
