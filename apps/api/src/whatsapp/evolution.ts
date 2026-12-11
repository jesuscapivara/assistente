import { tipoDeEnvio } from "../arquivos.js";
import { guardarArquivo } from "../midia.js";

/**
 * Cliente mínimo da Evolution GO para a instância do dono. O contrato é o que o
 * KoreOS já usa em produção (`services/evolutionApiService.js`): header `apikey` com
 * o token da instância, `POST /send/text` e `POST /message/downloadmedia`.
 */

/** Menção no texto: os jids citados (o texto leva "@<dígitos do jid>") ou o grupo inteiro. */
export interface Mencoes {
  jids?: string[];
  todos?: boolean;
}

export interface Evolution {
  enviarTexto(destino: string, texto: string, mencoes?: Mencoes): Promise<string | null>;
  /** Imagem por URL (o engine baixa e envia), com legenda. */
  enviarImagem(destino: string, url: string, legenda: string): Promise<string | null>;
  /** Arquivo (documento, foto, vídeo, áudio) com legenda, servido ao engine pela rede interna. */
  enviarArquivo(destino: string, arquivo: { dados: Buffer; nome: string; mimetype: string }, legenda: string): Promise<string | null>;
  /** Cria um grupo com o dono e os participantes (jids); devolve o jid do grupo. */
  criarGrupo(nome: string, participantes: string[]): Promise<string>;
  /**
   * Troca nome, descrição e foto (JPEG já quadrado) de um grupo. O dono precisa ser admin,
   * ou o grupo deixar qualquer membro editar os dados; senão o WhatsApp recusa.
   */
  ajustarGrupo(grupo: string, mudanca: MudancaDeGrupo): Promise<void>;
  /** Dados atuais do grupo (ou da comunidade): participantes, admins e regras. */
  infoDoGrupo(grupo: string): Promise<InfoDoGrupo>;
  /** Adiciona, remove, promove a admin ou rebaixa (jids de pessoa). */
  participantes(grupo: string, acao: AcaoParticipante, pessoas: string[]): Promise<void>;
  regraDoGrupo(grupo: string, regra: RegraDoGrupo): Promise<void>;
  /** O link de convite; com `novo`, revoga o atual e gera outro. */
  linkDoGrupo(grupo: string, novo: boolean): Promise<string>;
  sairDoGrupo(grupo: string): Promise<void>;
  /** Entra pelo código do link chat.whatsapp.com/<código>. */
  entrarPorConvite(codigo: string): Promise<void>;
  /** Cria a comunidade (o WhatsApp cria junto o grupo de avisos); devolve o jid dela. */
  criarComunidade(nome: string): Promise<string>;
  /** Liga ou desliga grupos de uma comunidade; devolve os que falharam. */
  ligarGrupos(comunidade: string, grupos: string[], ligar: boolean): Promise<string[]>;
  /** A agenda do celular sincronizada no engine: o nome que o dono deu a cada número. */
  contatos(): Promise<ContatoDaAgenda[]>;
  /** Os grupos de que o dono participa, com o nome atual de cada um. */
  grupos(): Promise<GrupoDoDono[]>;
  /** Os canais do WhatsApp (newsletter) que o dono segue ou administra, com o papel dele em cada um. */
  canais(): Promise<CanalDoDono[]>;
  baixarMidia(mensagem: Record<string, unknown>): Promise<{ buffer: Buffer; mimetype: string }>;
  /**
   * O número tem WhatsApp? Devolve o jid que o WhatsApp usa (no Brasil, número antigo pode vir
   * sem o 9) ou null. Opcional: sem ele, o número vale como foi digitado.
   */
  verificarNumero?(numero: string): Promise<string | null>;
}

export interface MudancaDeGrupo {
  nome?: string;
  descricao?: string;
  foto?: Buffer;
}

export type AcaoParticipante = "add" | "remove" | "promote" | "demote";

/** As ações de /group/settings da Evolution GO (SetGroupAnnounce, Locked, JoinApproval, MemberAddMode). */
export type RegraDoGrupo =
  | "announcement"
  | "not_announcement"
  | "locked"
  | "unlocked"
  | "approval_on"
  | "approval_off"
  | "admin_add"
  | "all_member_add";

export interface ParticipanteDoGrupo {
  /** Número (@s.whatsapp.net) quando o WhatsApp informa; senão o LID. */
  jid: string;
  /** O LID (@lid), quando o grupo informa: é por ele que o grupo endereça a menção. */
  lid?: string | null;
  admin: boolean;
  /** Quem criou (super admin). */
  dono: boolean;
}

export interface InfoDoGrupo {
  jid: string;
  nome: string;
  descricao: string;
  /** É a comunidade (o grupo-pai). */
  comunidade: boolean;
  /** A comunidade a que este grupo pertence. */
  daComunidade: string | null;
  soAdminsEscrevem: boolean;
  soAdminsEditam: boolean;
  soAdminsAdicionam: boolean;
  aprovarEntrada: boolean;
  participantes: ParticipanteDoGrupo[];
}

export interface ContatoDaAgenda {
  jid: string;
  nome: string | null;
  push: string | null;
}

export interface GrupoDoDono {
  jid: string;
  nome: string | null;
}

export interface CanalDoDono {
  jid: string;
  nome: string | null;
  /** owner, admin, subscriber ou guest: só dono e admin publicam. */
  papel: string | null;
}

/**
 * `urlInterna`: onde o engine alcança o assistente (rede do Docker), para buscar o arquivo
 * que vai ser enviado. Sem ela, envio de arquivo falha com aviso.
 */
export function criarEvolution(baseUrl: string, tokenInstancia: string, fetcher: typeof fetch = fetch, urlInterna?: string): Evolution {
  const base = baseUrl.replace(/\/+$/, "");

  async function chamar(caminho: string, corpo: unknown, timeoutMs = 20_000, metodo: "GET" | "POST" = "POST"): Promise<unknown> {
    const res = await fetcher(`${base}${caminho}`, {
      method: metodo,
      headers: { apikey: tokenInstancia, "Content-Type": "application/json", Accept: "application/json" },
      body: metodo === "POST" ? JSON.stringify(corpo) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const texto = await res.text();
    if (!res.ok) throw new Error(`Evolution ${caminho} respondeu ${res.status}: ${texto.slice(0, 300)}`);
    try {
      return JSON.parse(texto);
    } catch {
      return texto;
    }
  }

  return {
    async enviarTexto(destino, texto, mencoes) {
      // A Evolution GO 0.7.x põe mentionedJid no ContextInfo; mentionAll lê os participantes do grupo.
      const extra = {
        ...(mencoes?.jids?.length ? { mentionedJid: mencoes.jids } : {}),
        ...(mencoes?.todos ? { mentionAll: true } : {}),
      };
      const raw = await chamar("/send/text", { number: destino, text: texto, ...extra });
      return idDaResposta(raw);
    },
    async enviarImagem(destino, url, legenda) {
      const raw = await chamar("/send/media", { number: destino, url, type: "image", caption: legenda, filename: "resumo.png" }, 45_000);
      return idDaResposta(raw);
    },
    async enviarArquivo(destino, arquivo, legenda) {
      if (!urlInterna) throw new Error("sem URL interna para servir o arquivo ao engine");
      const ext = arquivo.nome.includes(".") ? `.${arquivo.nome.split(".").pop()!.replace(/[^a-z0-9]/gi, "")}` : "";
      const url = `${urlInterna}/midia/${guardarArquivo(arquivo.dados, arquivo.mimetype)}${ext}`;
      const raw = await chamar(
        "/send/media",
        { number: destino, url, type: tipoDeEnvio(arquivo.mimetype), caption: legenda, filename: arquivo.nome },
        120_000,
      );
      return idDaResposta(raw);
    },
    async criarGrupo(nome, participantes) {
      // Contrato do fork 0.7.2 que o KoreOS usa (`createGroup` em evolutionApiService.js):
      // participantes como jid completo, porque só dígitos trava o engine até o timeout.
      const raw = await chamar("/group/create", { groupName: nome, participants: participantes }, 90_000);
      const jid = jidDoGrupo(raw);
      if (!jid) throw new Error(`o engine não devolveu o jid do grupo: ${JSON.stringify(raw).slice(0, 200)}`);
      return jid;
    },
    async ajustarGrupo(grupo, m) {
      // Uma rota por campo na Evolution GO (SetGroupName, SetGroupDescription, SetGroupPhoto).
      if (m.nome !== undefined) await chamar("/group/name", { groupJid: grupo, name: m.nome }, 30_000);
      if (m.descricao !== undefined) await chamar("/group/description", { groupJid: grupo, description: m.descricao }, 30_000);
      if (m.foto) await chamar("/group/photo", { groupJid: grupo, image: `data:image/jpeg;base64,${m.foto.toString("base64")}` }, 60_000);
    },
    async infoDoGrupo(grupo) {
      return lerInfoDoGrupo(await chamar("/group/info", { groupJid: grupo }, 30_000));
    },
    async participantes(grupo, acao, pessoas) {
      // "Participants" com P maiúsculo: o middleware da 0.7.x lê o campo "participants" como
      // texto e recusa a lista com 400; o Go casa o nome do campo sem diferenciar maiúscula.
      await chamar("/group/participant", { groupJid: grupo, action: acao, Participants: pessoas }, 60_000);
    },
    async regraDoGrupo(grupo, regra) {
      await chamar("/group/settings", { groupJid: grupo, action: regra }, 30_000);
    },
    async linkDoGrupo(grupo, novo) {
      const raw = (await chamar("/group/invitelink", { groupJid: grupo, reset: novo }, 30_000)) as Record<string, any>;
      const link = String(raw?.data ?? "");
      if (!link) throw new Error("o engine não devolveu o link de convite");
      return link.startsWith("http") ? link : `https://chat.whatsapp.com/${link}`;
    },
    async sairDoGrupo(grupo) {
      await chamar("/group/leave", { groupJid: grupo }, 30_000);
    },
    async entrarPorConvite(codigo) {
      await chamar("/group/join", { code: codigo }, 30_000);
    },
    async criarComunidade(nome) {
      const raw = (await chamar("/community/create", { communityName: nome }, 60_000)) as Record<string, any>;
      const jid = String(raw?.data?.JID ?? "");
      if (!jid.endsWith("@g.us")) throw new Error(`o engine não devolveu o jid da comunidade: ${JSON.stringify(raw).slice(0, 200)}`);
      return jid;
    },
    async ligarGrupos(comunidade, grupos, ligar) {
      // A resposta lista em "failed" o que o WhatsApp recusou; o "success" da 0.7.3 vem errado.
      const raw = (await chamar(ligar ? "/community/add" : "/community/remove", { communityJid: comunidade, groupJid: grupos }, 60_000)) as Record<string, any>;
      return Array.isArray(raw?.data?.failed) ? raw.data.failed.map(String) : [];
    },
    async verificarNumero(numero) {
      return jidDaVerificacao(await chamar("/user/check", { number: [numero], formatJid: true }));
    },
    async contatos() {
      return lerAgenda(await chamar("/user/contacts", null, 30_000, "GET"));
    },
    async grupos() {
      // O fork 0.7.2 responde `data: null` em /group/myall (a rota que o KoreOS chama);
      // /group/list traz a lista com o Name de cada grupo.
      return lerGrupos(await chamar("/group/list", null, 30_000, "GET"));
    },
    async canais() {
      // A Evolution GO consulta o WhatsApp canal a canal (GetNewsletterInfo): pode demorar.
      return lerCanais(await chamar("/newsletter/list", null, 45_000, "GET"));
    },
    async baixarMidia(mensagem) {
      const raw = (await chamar("/message/downloadmedia", { message: mensagem }, 45_000)) as Record<string, any>;
      const url = String(raw?.data?.base64 ?? raw?.base64 ?? "");
      const m = url.match(/^data:([^;,]*)(?:;[^,]*)?;base64,(.*)$/s);
      if (!m) throw new Error("mídia sem conteúdo");
      return { buffer: Buffer.from(m[2], "base64"), mimetype: m[1] || "application/octet-stream" };
    },
  };
}

/**
 * `/user/contacts` vem como mapa jid → info ou como lista, conforme a versão (o KoreOS
 * trata os dois em `parseContacts`). FullName é o nome salvo na agenda do celular.
 */
export function lerAgenda(raw: unknown): ContatoDaAgenda[] {
  const r = raw as Record<string, any> | null;
  const dados = r && typeof r === "object" && "data" in r ? r.data : r;
  const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const pegar = (info: Record<string, any>, ...k: string[]) => {
    for (const x of k) {
      const v = texto(info?.[x] ?? info?.[x.charAt(0).toLowerCase() + x.slice(1)]);
      if (v) return v;
    }
    return null;
  };
  const saida: ContatoDaAgenda[] = [];
  const incluir = (jid: unknown, info: Record<string, any>) => {
    const j = texto(jid) ?? pegar(info, "JID", "Jid", "Id");
    if (!j || !j.includes("@") || j.endsWith("@g.us")) return;
    const nome = pegar(info, "FullName", "FirstName", "BusinessName");
    const push = pegar(info, "PushName");
    if (nome || push) saida.push({ jid: j.replace(/:\d+(?=@)/, ""), nome, push });
  };
  if (Array.isArray(dados)) for (const it of dados) incluir(it?.JID ?? it?.jid ?? it?.id, it ?? {});
  else if (dados && typeof dados === "object") for (const [k, v] of Object.entries(dados)) incluir(k, (v ?? {}) as Record<string, any>);
  return saida;
}

/**
 * `/group/list`: lista (ou mapa) de grupos com `JID` e `Name`, no formato que o KoreOS
 * normaliza em `parseGroupList`. O webhook não traz o nome do grupo, só o jid.
 */
export function lerGrupos(raw: unknown): GrupoDoDono[] {
  const r = raw as Record<string, any> | null;
  const d = r && typeof r === "object" && "data" in r ? r.data : r;
  const lista: Record<string, any>[] = Array.isArray(d) ? d : Array.isArray(d?.groups) ? d.groups : d && typeof d === "object" ? Object.values(d) : [];
  const saida: GrupoDoDono[] = [];
  for (const g of lista) {
    if (!g || typeof g !== "object") continue;
    const jid = [g.JID, g.jid, g.GroupJID].find((x) => typeof x === "string" && x.endsWith("@g.us"));
    if (!jid) continue;
    const bruto = g.Name ?? g.Subject ?? g.subject ?? g.GroupName?.Name ?? g.GroupName ?? g.name;
    saida.push({ jid, nome: typeof bruto === "string" && bruto.trim() ? bruto.trim() : null });
  }
  return saida;
}

/**
 * `/newsletter/list`: `data` é a lista do whatsmeow (`NewsletterMetadata`), com o nome em
 * `thread_metadata.name.text` e o papel do dono em `viewer_metadata.role`.
 */
export function lerCanais(raw: unknown): CanalDoDono[] {
  const r = raw as Record<string, any> | null;
  const d = r && typeof r === "object" && "data" in r ? r.data : r;
  const lista: Record<string, any>[] = Array.isArray(d) ? d : [];
  const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const saida: CanalDoDono[] = [];
  for (const c of lista) {
    const jid = texto(c?.id ?? c?.ID ?? c?.jid);
    if (!jid?.endsWith("@newsletter")) continue;
    const tm = c.thread_metadata ?? c.ThreadMeta ?? {};
    const vm = c.viewer_metadata ?? c.ViewerMeta ?? {};
    saida.push({ jid, nome: texto(tm?.name?.text ?? tm?.Name?.Text ?? tm?.name), papel: texto(vm?.role ?? vm?.Role)?.toLowerCase() ?? null });
  }
  return saida;
}

/** O jid do grupo criado, nos formatos que o engine já devolveu (ver `parseGroupJid` no KoreOS). */
export function jidDoGrupo(raw: unknown): string | null {
  const r = raw as Record<string, any> | null;
  const d = r && typeof r === "object" && "data" in r ? r.data : r;
  if (typeof d === "string") return d.endsWith("@g.us") ? d : null;
  for (const c of [d?.JID, d?.groupJid, d?.GroupJID, d?.jid, d?.id]) if (typeof c === "string" && c.endsWith("@g.us")) return c;
  return null;
}

/** O id da mensagem enviada vem em lugares diferentes conforme a versão do engine. */
export function idDaResposta(raw: unknown): string | null {
  const r = raw as Record<string, any> | null;
  const candidatos = [r?.data?.Info?.ID, r?.data?.ID, r?.data?.id, r?.data?.key?.id, r?.Info?.ID, r?.ID, r?.id, r?.key?.id];
  for (const c of candidatos) if (typeof c === "string" && c) return c;
  return null;
}

/** O GroupInfo do whatsmeow como a Evolution GO devolve (campos embutidos achatados no JSON). */
export function lerInfoDoGrupo(raw: unknown): InfoDoGrupo {
  const d = ((raw as Record<string, any>)?.data ?? raw) as Record<string, any>;
  const jid = String(d?.JID ?? "");
  if (!jid) throw new Error(`o engine não devolveu o grupo: ${JSON.stringify(raw).slice(0, 200)}`);
  const pai = String(d.LinkedParentJID ?? "");
  return {
    jid,
    nome: String(d.Name ?? ""),
    descricao: String(d.Topic ?? ""),
    comunidade: Boolean(d.IsParent),
    daComunidade: pai.endsWith("@g.us") ? pai : null,
    soAdminsEscrevem: Boolean(d.IsAnnounce),
    soAdminsEditam: Boolean(d.IsLocked),
    soAdminsAdicionam: d.MemberAddMode === "admin_add",
    aprovarEntrada: Boolean(d.IsJoinApprovalRequired),
    participantes: (Array.isArray(d.Participants) ? d.Participants : []).map((p: Record<string, any>) => {
      const fone = String(p.PhoneNumber ?? "");
      const lid = [p.LID, p.JID].map((v) => String(v ?? "")).find((v) => v.endsWith("@lid")) ?? null;
      return {
        jid: fone.endsWith("@s.whatsapp.net") ? fone : String(p.JID ?? ""),
        lid,
        admin: Boolean(p.IsAdmin || p.IsSuperAdmin),
        dono: Boolean(p.IsSuperAdmin),
      };
    }),
  };
}

/**
 * Resposta do /user/check da Evolution GO (whatsmeow IsOnWhatsApp): `data.Users[]` com
 * `IsInWhatsapp` e `JID`. Aceita as variações de caixa e de envelope que a Evolution já teve.
 */
export function jidDaVerificacao(raw: unknown): string | null {
  const r = (raw ?? {}) as Record<string, any>;
  const d = (r.data ?? r) as Record<string, any>;
  const lista: any[] = Array.isArray(d) ? d : (d.Users ?? d.users ?? d.Results ?? []);
  const u = lista[0];
  if (!u || typeof u !== "object") return null;
  const existe = u.IsInWhatsapp ?? u.isInWhatsapp ?? u.IsIn ?? u.exists ?? u.Exists;
  if (!existe) return null;
  const jid = String(u.JID ?? u.jid ?? u.RemoteJID ?? u.remoteJid ?? "");
  return /^\d{8,15}@s\.whatsapp\.net$/.test(jid) ? jid : null;
}
