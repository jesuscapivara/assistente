import { z } from "zod";

/**
 * Configuração pelo ambiente, validada na subida: faltar uma chave aqui é erro de
 * deploy, e é melhor o processo não subir do que subir lendo o WhatsApp sem conseguir
 * avisar o dono.
 */
const Esquema = z.object({
  PORT: z.coerce.number().int().default(3100),
  DATABASE_URL: z.string().min(1),

  // Evolution GO: o mesmo engine do KoreOS. Uma instância só para o número pessoal.
  EVOLUTION_API_URL: z.string().url(),
  EVOLUTION_INSTANCE_TOKEN: z.string().min(1),
  // Segredo no caminho do webhook (`/webhook/<token>`): o engine é quem chama.
  WEBHOOK_TOKEN: z.string().min(16),

  // Números do dono, só dígitos com DDI (ex.: 5551999990000). O canal de controle é o
  // chat "mensagem para você". O WhatsApp novo pode entregar esse chat como LID
  // (`...@lid`): DONO_LIDS aceita os dois, separados por vírgula.
  DONO_NUMERO: z.string().regex(/^\d{10,15}$/),
  DONO_LIDS: z.string().default(""),
  DONO_NOME: z.string().default("Lucas"),

  // Claude, um modelo por tipo de trabalho. MODELO escreve na voz do dono e responde
  // as perguntas; MODELO_EXTRACAO lê cada conversa nova; MODELO_LEVE faz fichas,
  // lições, briefing, risco e a memória do chat. O comando `custo` mostra o efeito.
  ANTHROPIC_API_KEY: z.string().optional(),
  MODELO: z.string().default("claude-sonnet-5-5"),
  MODELO_EXTRACAO: z.string().default("claude-haiku-5-5"),
  MODELO_LEVE: z.string().default("claude-haiku-5-5"),
  // Conversa delegada (delegacao.ts): lê a foto da lista à mão e decide responder, anotar,
  // perguntar ou não fazer nada. Pede o modelo mais capaz; só roda nas conversas delegadas.
  MODELO_DELEGACAO: z.string().default("claude-opus-5-5"),
  // Espera depois da última mensagem de um lote antes de decidir: junta "manda a foto" + foto + "e mais isso".
  DELEGACAO_ESPERA_SEG: z.coerce.number().int().min(0).max(1800).default(90),

  // Áudio: opcional. Sem a chave, o áudio entra como "[áudio]" e não é transcrito.
  OPENAI_API_KEY: z.string().optional(),
  MODELO_TRANSCRICAO: z.string().default("gpt-4o-mini-transcribe"),
  // Servidor de transcrição local no formato da OpenAI (Speaches na VM). Com ele, sem OpenAI.
  TRANSCRICAO_URL: z.string().url().optional(),

  // Telegram: opcional. Com o token e o chat do dono, os avisos e o resumo vão pelo bot
  // (com notificação) em vez do chat consigo mesmo do WhatsApp, que chega mudo. Os
  // comandos valem nos dois. Sem o chat id, o log mostra o id de quem escreveu ao bot.
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_CHAT_ID: z.string().optional(),
  // Conta do dono no Telegram (opcional), só para ler os grupos e canais de promoção que
  // ele marcar. Gerados juntos por scripts/telegram-login.mjs; a sessão vale como senha.
  TELEGRAM_API_ID: z.coerce.number().int().positive().optional(),
  TELEGRAM_API_HASH: z.string().optional(),
  TELEGRAM_SESSAO: z.string().optional(),

  // Google (opcional): agenda e Gmail. Token gerado com scripts/google.mjs.
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REFRESH_TOKEN: z.string().optional(),
  // Escopos que a pessoa autorizou (o produto passa): ligam as ferramentas da suíte.
  GOOGLE_ESCOPOS: z.string().default(""),
  // Todas as contas do Google da pessoa, em JSON, a padrão primeiro (o produto passa; `contas.ts`).
  GOOGLE_CONTAS: z.string().optional(),
  // Microsoft da pessoa (o produto passa): Outlook, agenda, OneDrive, To Do, Contatos.
  MICROSOFT_CLIENT_ID: z.string().optional(),
  MICROSOFT_CLIENT_SECRET: z.string().optional(),
  MICROSOFT_TENANT_ID: z.string().default("common"),
  MICROSOFT_REFRESH_TOKEN: z.string().optional(),
  MICROSOFT_ESCOPOS: z.string().default(""),
  MICROSOFT_CONTAS: z.string().optional(),
  // O grupo "🤖 Teo" desta pessoa (o produto passa, `frota.ts`).
  TEO_GRUPO_JID: z.string().optional(),
  // Perfil deste número na conta (Multi WhatsApp, perfil.ts; o produto passa). TEO_PERFIS conta os
  // números ligados da conta: com 2 ou mais, os ids levam a letra. TEO_OUTROS_DONOS são os números
  // dos outros perfis: a conversa entre os números do próprio dono não vira contato.
  TEO_PERFIL_ID: z.string().optional(),
  TEO_PERFIL_NOME: z.string().optional(),
  TEO_PERFIL_LETRA: z.string().optional(),
  TEO_PERFIL_COR: z.string().optional(),
  TEO_PERFIS: z.coerce.number().int().min(1).default(1),
  TEO_OUTROS_DONOS: z.string().default(""),
  // Plano no KoreOS Teo (o produto passa): o limite de uso das perguntas no WhatsApp, em % do
  // custo (franquia.ts). Solo e Duo desviam o complexo para o agente da pessoa; Completo responde.
  TEO_PLANO: z.enum(["solo", "duo", "completo"]).default("solo"),
  // Multiplica o limite (o "Uso em dobro" do Completo passa 2).
  TEO_USO_MULTIPLICADOR: z.coerce.number().min(0.1).max(10).default(1),
  // Pacote "Teo responde no WhatsApp" no Solo e no Duo (o produto passa "1").
  TEO_PACOTE_IA: z
    .string()
    .default("0")
    .transform((v) => v === "1"),
  // Horário em que dá para marcar coisas ("09-18"), para sugerir horários livres.
  EXPEDIENTE: z
    .string()
    .regex(/^\d{1,2}-\d{1,2}$/)
    .default("9-18"),
  // Compromisso confirmado com data vai para a agenda do Google.
  AGENDA_SINCRONIZAR: z
    .enum(["0", "1"])
    .default("1")
    .transform((v) => v === "1"),
  BRIEFING_MIN: z.coerce.number().int().min(5).default(30),
  // Compromisso com hora avisa este tanto antes ("às 13:30 te ligo" → 13:20).
  LEMBRETE_MIN: z.coerce.number().int().min(1).default(10),

  // KoreOS (opcional): o agente usa o MCP do KoreOS com o token pessoal do dono.
  KOREOS_MCP_URL: z.string().url().optional(),
  KOREOS_MCP_TOKEN: z.string().optional(),

  // Autonomia: nível de quem não tem nível próprio (0 só age quando pedido, 1 propõe
  // resposta, 2 envia se não vetar, 3 envia o simples direto) e a janela de veto do 2.
  AUTONOMIA_PADRAO: z.coerce.number().int().min(0).max(3).default(0),
  JANELA_VETO_MIN: z.coerce.number().int().min(1).default(10),
  COBRAR_APOS_DIAS: z.coerce.number().int().min(1).default(3),

  // Painel web (opcional). Sem token, a rota não existe.
  PAINEL_TOKEN: z.string().min(24).optional(),

  // Teto diário de gasto com IA, em dólares (teto_ia.ts). 0 = sem teto.
  IA_TETO_DIARIO_USD: z.coerce.number().min(0).default(0),

  // Login do KoreOS Teo (opcional, F1). Sem BETTER_AUTH_SECRET, /api/auth não existe e o
  // assistente segue como antes. URL_PUBLICA é o endereço que a pessoa abre
  // (https://teo.koreos.pro): base dos links de e-mail e única origem aceita no login.
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
  URL_PUBLICA: z.string().url().optional(),
  // Beta fechado: e-mails ou @dominio separados por vírgula. Vazio = ninguém se cadastra.
  CADASTRO_PERMITIDO: z.string().default(""),
  // E-mail de recuperação de senha pela API do Resend. Sem chave, o pedido falha com aviso.
  RESEND_API_KEY: z.string().optional(),
  EMAIL_REMETENTE: z.string().default("KoreOS Teo <teo@mail.koreos.pro>"),

  // MCP de leitura em /mcp (opcional), para as sessões do Claude Code do dono: vai no
  // cabeçalho `Authorization: Bearer <token>`. Sem token, a rota não existe.
  MCP_TOKEN: z.string().min(32).optional(),
  // Segundos que o aviso do rascunho preparado pelo agente espera por uma correção antes de sair
  // (aviso_rascunho.ts): o agente costuma corrigir logo em seguida, e o dono recebia as duas versões.
  AVISO_RASCUNHO_ESPERA_SEG: z.coerce.number().int().min(0).max(300).default(30),
  // KoreOS Teo: endereço público dos links temporários de arquivo deste assistente
  // (https://teo.koreos.pro/t/<id>). Sem ele, arquivo só pelo /arquivo com o token.
  TEO_LINK_BASE: z.string().url().optional(),
  // KoreOS Teo: a central de avisos do produto (Telegram do Teo, notificação do site,
  // WhatsApp do KoreOS). Sem canal ligado, o aviso volta ao chat consigo mesmo.
  TEO_AVISOS_URL: z.string().url().optional(),

  // Resumo da manhã como imagem (o cartão), com o texto curto na legenda. A Evolution
  // busca a imagem em URL_INTERNA (o endereço do assistente na rede do Docker; sem ela,
  // a origem de WEBHOOK_URL_PUBLICA). Se a imagem falhar, sai o texto.
  RESUMO_IMAGEM: z
    .enum(["0", "1"])
    .default("1")
    .transform((v) => v === "1"),
  URL_INTERNA: z.string().url().optional(),
  WEBHOOK_URL_PUBLICA: z.string().url().optional(),

  FUSO: z.string().default("America/Sao_Paulo"),
  RESUMO_HORA: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .default("07:30"),
  // Espera a conversa "assentar" antes de extrair: rajadas de mensagens viram uma chamada só.
  EXTRACAO_QUIETO_MIN: z.coerce.number().int().min(0).default(3),
  // Dias sem resposta depois de um orçamento ou proposta do dono, para avisar (orcamentos.ts).
  ORCAMENTO_APOS_DIAS: z.coerce.number().int().min(1).max(30).default(3),
  // Planos Solo e Duo do KoreOS Teo: conversa comum lida em lote, depois de 30 min de silêncio e
  // no máximo 90 min depois da primeira mensagem (Lucas, 29/11/2026: gastar o mínimo de IA).
  EXTRACAO_LOTE_QUIETO_MIN: z.coerce.number().int().min(0).default(30),
  EXTRACAO_LOTE_MAX_MIN: z.coerce.number().int().min(1).default(90),
  EXTRACAO_INTERVALO_SEG: z.coerce.number().int().min(10).default(60),
  // Retenção do texto bruto. A memória resumida por pessoa fica.
  RETENCAO_DIAS: z.coerce.number().int().min(30).default(365),
});

export type Config = z.infer<typeof Esquema>;

export function lerConfig(env: NodeJS.ProcessEnv = process.env): Config {
  // Chave em branco no .env (`GOOGLE_CLIENT_ID=`) é chave ausente, não texto vazio.
  const limpo = Object.fromEntries(Object.entries(env).filter(([, v]) => v !== undefined && v.trim() !== ""));
  const r = Esquema.safeParse(limpo);
  if (!r.success) {
    const campos = r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Configuração inválida: ${campos}`);
  }
  return r.data;
}

/** JIDs que identificam o chat consigo mesmo (canal de controle). */
export function jidsDoDono(cfg: Pick<Config, "DONO_NUMERO" | "DONO_LIDS"> & { TEO_GRUPO_JID?: string }): Set<string> {
  const jids = new Set<string>([`${cfg.DONO_NUMERO}@s.whatsapp.net`]);
  // O grupo "🤖 Teo" (frota.ts, no produto): o que o dono escreve lá é comando; o resto (o número
  // do Teo respondendo, outro membro) é ignorado e não vira conversa.
  if (cfg.TEO_GRUPO_JID) jids.add(cfg.TEO_GRUPO_JID);
  for (const lid of cfg.DONO_LIDS.split(",")) {
    const v = lid.trim();
    if (v) jids.add(v.includes("@") ? v : `${v}@lid`);
  }
  return jids;
}

/** Os números (e LIDs) dos outros perfis da conta: conversa entre eles não é gravada. */
export function outrosDonos(cfg: { TEO_OUTROS_DONOS?: string }): Set<string> {
  const jids = new Set<string>();
  for (const x of (cfg.TEO_OUTROS_DONOS ?? "").split(",")) {
    const v = x.trim();
    if (!v) continue;
    if (v.includes("@")) jids.add(v);
    else if (/^\d+$/.test(v)) jids.add(`${v}@s.whatsapp.net`);
  }
  return jids;
}

export function googleLigado(cfg: Config): boolean {
  return Boolean(cfg.GOOGLE_CLIENT_ID && cfg.GOOGLE_CLIENT_SECRET && cfg.GOOGLE_REFRESH_TOKEN);
}

/** De onde a Evolution busca o que o assistente serve (o cartão do resumo). */
export function urlInterna(cfg: Config): string {
  if (cfg.URL_INTERNA) return cfg.URL_INTERNA.replace(/\/+$/, "");
  if (cfg.WEBHOOK_URL_PUBLICA) return new URL(cfg.WEBHOOK_URL_PUBLICA).origin;
  return `http://assistente:${cfg.PORT}`;
}

export function expediente(cfg: Config): { inicioH: number; fimH: number } {
  const [a, b] = cfg.EXPEDIENTE.split("-").map(Number);
  return { inicioH: a, fimH: b };
}
