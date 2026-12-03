export function confirmar(
  mensagem: string,
  titulo?: string,
  botaoConfirmar?: string,
  botaoCancelar?: string
): Promise<boolean>;

export function solicitarTexto(
  mensagem: string,
  titulo?: string,
  opcoes?: {
    label?: string;
    placeholder?: string;
    tipo?: 'text' | 'email';
    autocomplete?: string;
    valor?: string;
    botaoConfirmar?: string;
    botaoCancelar?: string;
  }
): Promise<string | null>;
