export const API_URL = import.meta.env.VITE_API_URL || '/api';

export interface Usuario {
  id?: number | string;
  nome?: string;
  email?: string;
  perfil?: string;
  perfilCodigo?: string;
  cargo?: string;
  cargoCodigo?: string;
  role?: string;
}

export interface RespostaApi {
  usuario?: Usuario;
  mensagem?: string;
}

export async function lerRespostaApi(resposta: Response): Promise<RespostaApi> {
  try {
    return (await resposta.json()) as RespostaApi;
  } catch {
    throw new Error('O servidor retornou uma resposta inválida.');
  }
}
