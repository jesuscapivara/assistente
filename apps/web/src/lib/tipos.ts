/** Formatos que a API do Teo devolve para as telas logadas. */

export type EstadoWhatsApp = "nenhum" | "novo" | "pareando" | "conectado" | "parado";

/** Um número de WhatsApp da conta (Multi WhatsApp): o principal é o "Pessoal", de letra P. */
export interface Perfil {
  id: string;
  nome: string;
  letra: string;
  /** Token de cor: perfil-1 a perfil-5 (packages/ui/src/styles/kore.css). */
  cor: string;
  estado: EstadoWhatsApp;
  numero: string | null;
  principal: boolean;
}

export interface SituacaoWhatsApp {
  estado: EstadoWhatsApp;
  numero?: string | null;
  whatsappPronto: boolean;
  painel?: string | null;
  codigo?: string;
  qr?: string;
  /** Desde o Multi WhatsApp (GET /api/teo/assistente): o perfil da sessão e todos os números da conta. */
  perfil?: string | null;
  perfis?: Perfil[];
  limite?: number;
  podeAdicionar?: boolean;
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
