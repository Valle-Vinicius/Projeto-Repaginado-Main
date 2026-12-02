export type PeriodoDashboard = 'hoje' | '7d' | '30d' | 'mes';

export interface ResumoDashboard {
  totalProdutos: number;
  estoqueTotal: number;
  estoqueBaixo: number;
  semEstoque: number;
  movimentacoesPeriodo: number;
  entradasPeriodo: number;
  saidasPeriodo: number;
  movimentacoesPeriodoAnterior: number;
  variacaoMovimentacoesPercentual: number | null;
}

export interface ResumoValidades {
  ate7Dias: number;
  ate30Dias: number;
  de8a30Dias: number;
  acima30Dias: number;
  vencidos: number;
  produtosPendentes: number;
}

export interface MovimentacaoPorDia {
  data: string;
  entradas: number;
  saidas: number;
}

export interface ProdutoAlerta {
  id: number;
  codigo: string;
  nome: string;
  estoqueMinimo: number;
  estoqueAtual: number;
  status: string;
}

export interface LoteAlerta {
  loteId: number;
  produtoId: number;
  codigo: string;
  nome: string;
  numeroLote: string;
  quantidadeAtual: number;
  dataValidade: string;
  diasParaVencer: number;
  status: string;
}

export interface CategoriaDashboard {
  nome: string;
  total: number;
}

export interface AtividadeDashboard {
  id: number;
  tipo: string;
  atividade: string;
  produto: string;
  produtoId: number;
  quantidade: number;
  observacao: string | null;
  usuario: string;
  usuarioId: number | null;
  criadoEm: string;
  status: string;
}

export interface ProdutoMovimentado {
  id: number;
  nome: string;
  totalMovimentado: number;
  entradas: number;
  saidas: number;
  ajustes: number;
}

export interface DadosDashboard {
  periodo: PeriodoDashboard;
  resumo: ResumoDashboard;
  resumoValidades: ResumoValidades;
  grafico: MovimentacaoPorDia[];
  alertas: {
    estoqueBaixo: ProdutoAlerta[];
    semEstoque: ProdutoAlerta[];
    produtosProximosDaValidade: LoteAlerta[];
    produtosVencidos: LoteAlerta[];
  };
  categorias: CategoriaDashboard[];
  atividadesRecentes: AtividadeDashboard[];
  produtosMaisMovimentados: ProdutoMovimentado[];
}
