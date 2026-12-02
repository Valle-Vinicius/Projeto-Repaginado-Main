import { API_URL } from '../api';
import type {
  CatalogoProdutos,
  CategoriaProduto,
  Produto,
  ProdutoEdicaoPayload,
  ProdutoPayload,
  StatusEstoque,
  StatusProduto,
} from './types';

type JsonRecord = Record<string, unknown>;

const PAGE_SIZE = 100;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asRecord(value: unknown, field: string): JsonRecord {
  if (!isRecord(value)) {
    throw new Error(`A API retornou uma estrutura inválida em ${field}.`);
  }
  return value;
}

function asNumber(record: JsonRecord, key: string, field: string): number {
  const value = Number(record[key]);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`A API retornou um valor inválido em ${field}.`);
  }
  return value;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function parseProduto(value: unknown): Produto {
  const record = asRecord(value, 'produto');
  const statusProduto = asString(record.statusProduto);
  const status = asString(record.status);

  if (statusProduto !== 'ATIVO' && statusProduto !== 'INATIVO') {
    throw new Error('A API retornou um status de produto inválido.');
  }
  if (status !== 'NORMAL' && status !== 'BAIXO' && status !== 'SEM_ESTOQUE') {
    throw new Error('A API retornou um status de estoque inválido.');
  }

  const categoriaId =
    record.categoriaId === null || record.categoriaId === undefined
      ? null
      : asNumber(record, 'categoriaId', 'produto.categoriaId');
  const nullableString = (key: string): string | null =>
    typeof record[key] === 'string' ? (record[key] as string) : null;

  return {
    id: asNumber(record, 'id', 'produto.id'),
    sku: asString(record.sku),
    nome: asString(record.nome, 'Produto sem nome'),
    descricao: nullableString('descricao'),
    categoriaId,
    categoria: asString(record.categoria, 'Sem categoria'),
    unidade: asString(record.unidade, 'UN'),
    possuiValidade: Boolean(record.possuiValidade),
    estoque: asNumber(record, 'estoque', 'produto.estoque'),
    estoqueMinimo: asNumber(record, 'estoqueMinimo', 'produto.estoqueMinimo'),
    status,
    statusProduto,
    criadoEm: nullableString('criadoEm'),
    atualizadoEm: nullableString('atualizadoEm'),
    ultimaMovimentacao: nullableString('ultimaMovimentacao'),
  };
}

function parseCategoria(value: unknown): CategoriaProduto {
  const record = asRecord(value, 'categoria');
  return {
    id: asNumber(record, 'id', 'categoria.id'),
    nome: asString(record.nome, 'Categoria sem nome'),
  };
}

function apiPath(path: string): string {
  return `${API_URL.replace(/\/$/u, '')}${path}`;
}

async function requestJson(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(apiPath(path), {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
    credentials: 'include',
    cache: 'no-store',
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('A API retornou uma resposta inválida.');
  }

  if (response.status === 401 || response.status === 403) {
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
    throw new Error('Sua sessão expirou. Entre novamente para continuar.');
  }

  if (!response.ok) {
    const body = isRecord(payload) ? payload : {};
    throw new Error(
      typeof body.mensagem === 'string'
        ? body.mensagem
        : `A API retornou HTTP ${response.status}.`
    );
  }

  if (isRecord(payload) && payload.sucesso === false) {
    throw new Error(
      typeof payload.mensagem === 'string'
        ? payload.mensagem
        : 'A API não concluiu a operação.'
    );
  }

  return payload;
}

async function fetchProductPage(
  page: number,
  signal: AbortSignal
): Promise<{ products: Produto[]; totalPages: number }> {
  const params = new URLSearchParams({
    statusProduto: 'TODOS',
    pagina: String(page),
    limite: String(PAGE_SIZE),
  });
  const payload = asRecord(
    await requestJson(`/produtos?${params.toString()}`, { signal }),
    'produtos'
  );
  if (!Array.isArray(payload.dados)) {
    throw new Error('A API retornou uma lista inválida de produtos.');
  }

  const totalPages = asNumber(payload, 'totalPaginas', 'produtos.totalPaginas');
  return {
    products: payload.dados.map(parseProduto),
    totalPages,
  };
}

export async function carregarCatalogo(signal: AbortSignal): Promise<CatalogoProdutos> {
  const [categoriesPayload, firstPage] = await Promise.all([
    requestJson('/produtos/categorias', { signal }),
    fetchProductPage(1, signal),
  ]);
  const categoryRecord = asRecord(categoriesPayload, 'categorias');
  if (!Array.isArray(categoryRecord.categorias)) {
    throw new Error('A API retornou uma lista inválida de categorias.');
  }

  const remainingPages = await Promise.all(
    Array.from({ length: Math.max(0, firstPage.totalPages - 1) }, (_, index) =>
      fetchProductPage(index + 2, signal)
    )
  );

  return {
    categorias: categoryRecord.categorias.map(parseCategoria),
    produtos: [...firstPage.products, ...remainingPages.flatMap((page) => page.products)],
  };
}

export async function editarProduto(
  id: number,
  payload: ProdutoEdicaoPayload
): Promise<void> {
  await requestJson(`/produtos/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function criarProduto(payload: ProdutoPayload): Promise<void> {
  await requestJson('/produtos', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function desativarProduto(id: number): Promise<void> {
  await requestJson(`/produtos/${encodeURIComponent(id)}/desativar`, {
    method: 'PATCH',
  });
}

export async function ajustarEstoque(payload: {
  produtoId: number;
  quantidadeNova: number;
  observacao: string;
  numeroLote?: string;
  dataValidade?: string;
}): Promise<void> {
  await requestJson('/estoque/ajuste', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
