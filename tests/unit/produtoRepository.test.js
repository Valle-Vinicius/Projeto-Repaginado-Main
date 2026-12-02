"use strict";

const mockConexao = { execute: jest.fn() };
const mockExecutarQuery = jest.fn();

jest.mock("../../backend/config/database", () => ({
  executarQuery: mockExecutarQuery,
  executarTransacao: (callback) => callback(mockConexao),
}));
jest.mock("../../backend/repositories/auditoriaRepository", () => ({
  registrarNaConexao: jest.fn().mockResolvedValue({ id: 12 }),
}));

const produtoRepository = require("../../backend/repositories/produtoRepository");
const auditoriaRepository = require("../../backend/repositories/auditoriaRepository");

function linhas(rows) {
  return [rows];
}

beforeEach(() => {
  mockExecutarQuery.mockReset();
  mockConexao.execute.mockReset();
  auditoriaRepository.registrarNaConexao.mockClear();
});

describe("Listagem de produtos por status", () => {
  test("mantém produtos ativos como padrão", async () => {
    mockExecutarQuery.mockResolvedValueOnce([{ total: 0 }]).mockResolvedValueOnce([]);

    await produtoRepository.buscarProdutos();

    expect(mockExecutarQuery.mock.calls[0][0]).toContain("WHERE p.ativo = TRUE");
    expect(mockExecutarQuery.mock.calls[1][0]).toContain("WHERE p.ativo = TRUE");
  });

  test("lista status ativo e inativo sem restringir o resultado a ativos", async () => {
    mockExecutarQuery
      .mockResolvedValueOnce([{ total: 1 }])
      .mockResolvedValueOnce([{ id: 8, statusProduto: "INATIVO" }]);

    const resultado = await produtoRepository.buscarProdutos({ statusProduto: "TODOS" });

    expect(resultado.dados[0].statusProduto).toBe("INATIVO");
    expect(mockExecutarQuery.mock.calls[0][0]).not.toContain("WHERE p.ativo = TRUE");
    expect(mockExecutarQuery.mock.calls[0][0]).not.toContain("WHERE p.ativo = FALSE");
    expect(mockExecutarQuery.mock.calls[1][0]).toContain(
      "CASE WHEN p.ativo = TRUE THEN 'ATIVO' ELSE 'INATIVO' END",
    );
  });
});

describe("Desativação segura de produto", () => {
  test("bloqueia produto com saldo em lote ativo dentro da transação", async () => {
    mockConexao.execute
      .mockResolvedValueOnce(linhas([{ id: 1 }]))
      .mockResolvedValueOnce(linhas([{ id: 7 }]));

    await expect(produtoRepository.desativarProduto(1)).rejects.toMatchObject({
      statusCode: 409,
      codigo: "PRODUTO_COM_ESTOQUE",
    });

    expect(mockConexao.execute.mock.calls[0][0]).toContain("FOR UPDATE");
    expect(mockConexao.execute.mock.calls[1][0]).toContain(
      "quantidade_atual > 0",
    );
    expect(mockConexao.execute).toHaveBeenCalledTimes(2);
  });

  test("desativa produto sem saldo depois de bloquear sua linha", async () => {
    mockConexao.execute
      .mockResolvedValueOnce(linhas([{ id: 1, codigo: "SKU-1", nome: "Produto" }]))
      .mockResolvedValueOnce(linhas([]))
      .mockResolvedValueOnce(linhas([{ id: 1 }]));

    await expect(produtoRepository.desativarProduto(1, 5)).resolves.toBe(true);

    expect(mockConexao.execute.mock.calls[2][0]).toContain(
      "UPDATE produtos SET ativo = FALSE",
    );
    expect(auditoriaRepository.registrarNaConexao).toHaveBeenCalledWith(
      mockConexao,
      expect.objectContaining({
        usuarioId: 5,
        acao: "PRODUTO_INATIVADO",
        entidade: "PRODUTO",
        entidadeId: 1,
        detalhes: { codigo: "SKU-1", nome: "Produto" },
      }),
    );
  });
});
