/** Os dados das telas novas (apps/api/src/app_dados.ts), como chegam pelo /api/teo/app/*. */

/**
 * No modo "Todos" (Multi WhatsApp, apps/api/src/perfis_juntar.ts), cada item traz o número de onde
 * veio: o selo pinta, e a ação vai a esse número (`agir` manda o `perfil`).
 */
export interface MarcaDoPerfil {
  perfil?: string;
  perfil_nome?: string;
  perfil_letra?: string;
  perfil_cor?: string;
}

export interface DadosAgora {
  rascunhos: ({
    id: number;
    jid: string;
    nome: string;
    texto: string;
    anexo: string | null;
    criado_em: string;
    enviar_em: string | null;
    automatico: boolean;
    risco: string | null;
    motivo_risco: string;
    ultima_dele: string | null;
  } & MarcaDoPerfil)[];
  esperando: ({ jid: string; nome: string; ultima: string; quando: string; situacao: string } & MarcaDoPerfil)[];
  compromissos: ({ id: number; jid: string; descricao: string; quando: string; nome: string | null } & MarcaDoPerfil)[];
  respostas: ({ id: number; nome: string; jid: string; motivo: string; respondido_em: string; texto: string | null } & MarcaDoPerfil)[];
  aguardo: ({ jid: string; nome: string; o_que: string; desde: string | null } & MarcaDoPerfil)[];
  /** Orçamento ou proposta sem resposta (a API antiga não manda). */
  orcamentos?: ({ jid: string; nome: string; quando: string; dias: number; trecho: string } & MarcaDoPerfil)[];
  pausada: boolean;
}

export interface Numeros {
  mensagens: number;
  conversas: number;
  pessoas: number;
  fichas: number;
  esperando: number;
  compromissos: number;
}

export interface LinhaPessoa extends MarcaDoPerfil {
  jid: string;
  nome: string;
  relacao: string | null;
  resumo: string;
  importancia: "importante" | "normal" | "silenciar";
  autonomia: number | null;
  ultima: string | null;
  espera_resposta: boolean;
}

export interface FichaPessoa extends MarcaDoPerfil {
  jid: string;
  nome: string;
  grupo: boolean;
  relacao: string | null;
  resumo: string;
  tom: string;
  assuntos_abertos: string;
  situacao: string;
  aguardando: string;
  fatos: string[];
  importancia: "importante" | "normal" | "silenciar";
  autonomia: number | null;
  cadencia_dias: number | null;
  datas: { descricao: string; mes: number; dia: number }[];
  mudancas: { descricao: string; criado_em: string }[];
  compromissos: { id: number; descricao: string; quando: string | null; responsavel: string; status: string }[];
  ultimas: { de_mim: boolean; texto: string; enviada_em: string }[];
  enviados_pelo_teo: number;
}

export interface DadosAtividade {
  enviados: ({ id: number; nome: string; jid: string; texto: string; quando: string; caminho: "seu ok" | "agente" | "autonomia" | "canal" } & MarcaDoPerfil)[];
  acoes: ({ ferramenta: string; resumo: string; permissao: string; ok: boolean; criado_em: string } & MarcaDoPerfil)[];
}

/**
 * Uma ação do painel (as mesmas do painel antigo): enviar, descartar, ajustar, feito, pendência…
 * `perfil` (o número de onde veio o item, no modo "Todos") vai no cabeçalho, não no corpo: o produto
 * manda a ação a esse número.
 */
export async function agir(campos: Record<string, string | number | undefined>): Promise<{ ok: boolean; mensagem: string }> {
  const { perfil, ...resto } = campos;
  const corpo = Object.fromEntries(Object.entries(resto).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
  const r = await fetch("/api/teo/app/acao", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(perfil ? { "X-Teo-Perfil": String(perfil) } : {}) },
    body: JSON.stringify(corpo),
  }).catch(() => null);
  const j = (await r?.json().catch(() => null)) as { mensagem?: string; erro?: string } | null;
  return { ok: Boolean(r?.ok), mensagem: j?.mensagem || j?.erro || (r?.ok ? "" : "Não deu certo agora.") };
}

/** "há 2 h", "há 3 dias", "ontem". */
export function haQuanto(iso: string | null, agora = Date.now()): string {
  if (!iso) return "";
  const min = Math.max(0, Math.round((agora - new Date(iso).getTime()) / 60_000));
  if (min < 60) return `há ${min || 1} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

export function horario(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
}

/**
 * A marcação do WhatsApp (*negrito*, _itálico_) em pedaços para o React, e o "[áudio]"
 * da transcrição virando 🎙️. Sem HTML: o texto é de terceiros e fica como texto.
 */
export function pedacosWhatsapp(texto: string): { t: string; b?: boolean; i?: boolean }[] {
  const limpo = texto.replace(/^\[áudio\]\s*/i, "🎙️ ").replace(/\[foto: ([^\]]*)\]/g, "📷 $1");
  const saida: { t: string; b?: boolean; i?: boolean }[] = [];
  const re = /\*([^*\n]+)\*|_([^_\n]+)_/g;
  let ultimo = 0;
  for (let m = re.exec(limpo); m; m = re.exec(limpo)) {
    if (m.index > ultimo) saida.push({ t: limpo.slice(ultimo, m.index) });
    saida.push(m[1] !== undefined ? { t: m[1], b: true } : { t: m[2], i: true });
    ultimo = m.index + m[0].length;
  }
  if (ultimo < limpo.length) saida.push({ t: limpo.slice(ultimo) });
  return saida;
}
