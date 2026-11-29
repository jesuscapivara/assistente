/** Formatos que a API do Teo devolve para as telas logadas. */

export type EstadoWhatsApp = "nenhum" | "novo" | "pareando" | "conectado" | "parado";

export interface SituacaoWhatsApp {
  estado: EstadoWhatsApp;
  numero?: string | null;
  whatsappPronto: boolean;
  painel?: string | null;
  codigo?: string;
  qr?: string;
}

export interface ConexaoProvedor {
  disponivel: boolean;
  ligado: boolean;
  conta: string | null;
  escopos: string[];
  desde: string | null;
  /** Todas as contas ligadas deste provedor, a padrão primeiro (várias contas, 29/11/2026). */
  contas?: { conta: string | null; escopos: string[]; desde: string; padrao: boolean }[];
}

export interface Conexoes {
  whatsapp: SituacaoWhatsApp;
  google: ConexaoProvedor;
  microsoft: ConexaoProvedor;
  /** `disponivel: false` quando a instância é de outra marca (MARCA_KOREOS=0). */
  koreos: { ligado: boolean; disponivel?: boolean };
  telegram: { ligado: boolean };
}

export interface ConexaoAgente {
  id: string;
  rotulo: string;
  criado_em: string;
  usado_em: string | null;
  chave: boolean;
  /** ler, rascunhar ou enviar: o que esta conexão pode fazer. */
  permissao?: string;
}

export interface Agentes {
  endereco: string;
  conexoes: ConexaoAgente[];
}
