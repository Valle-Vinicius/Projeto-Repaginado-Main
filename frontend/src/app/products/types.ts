export type StatusProduto = 'ATIVO' | 'INATIVO';
export type StatusEstoque = 'NORMAL' | 'BAIXO' | 'SEM_ESTOQUE';

export interface Produto {
  id: number;
  sku: string;
  nome: string;
  descricao: string | null;
  categoriaId: number | null;
  categoria: string;
  unidade: string;
  possuiValidade: boolean;
  estoque: number;
  estoqueMinimo: number;
  status: StatusEstoque;
  statusProduto: StatusProduto;
  criadoEm: string | null;
  atualizadoEm: string | null;
  ultimaMovimentacao: string | null;
}

export interface CategoriaProduto {
  id: number;
  nome: string;
}

export interface CatalogoProdutos {
  produtos: Produto[];
  categorias: CategoriaProduto[];
}

export interface ProdutoPayload {
  nome: string;
  codigo: string;
  descricao: string | null;
  categoriaId: number;
  estoqueMinimo: number;
  unidade: string;
  possuiValidade: boolean;
}

export interface ProdutoEdicaoPayload
  extends Omit<ProdutoPayload, 'codigo' | 'categoriaId'> {
  categoriaId: number;
}
