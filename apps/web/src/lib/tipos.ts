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
}

export interface Conexoes {
  whatsapp: SituacaoWhatsApp;
  google: ConexaoProvedor;
  microsoft: ConexaoProvedor;
  koreos: { ligado: boolean };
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
