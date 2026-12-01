/**
 * Agenda e Gmail do dono, pela API REST do Google com um refresh token (gerado uma
 * vez com `scripts/google.mjs`). Sem SDK: são seis chamadas, e o resto do código só
 * conhece a interface `Google`.
 *
 * Escopos: agenda (ler, criar eventos e convidar), livre/ocupado, Gmail leitura e
 * `gmail.compose` (rascunho e envio). Quem decide se um e-mail sai ou um convite é
 * mandado não é esta camada: é a trava das ferramentas (`ferramentas_google.ts`).
 */
import { meiaNoiteEm } from "./formato.js";
import { MAX_DESTINATARIOS_EMAIL, RECUSA } from "./anti_disparo.js";

export interface Evento {
  id: string;
  titulo: string;
  inicio: Date;
  fim: Date;
  diaInteiro: boolean;
  local: string;
  descricao: string;
  convidados: { email: string; nome: string }[];
  meetLink?: string | null;
  /** Com mais de uma conta do Google: de qual agenda veio (`contas.ts`). */
  conta?: string;
  /** Veio de outra agenda que não a principal (compartilhada, da família): o nome dela. */
  agenda?: string;
  /**
   * A mesma reunião em agendas diferentes (a principal e a do sócio, ou duas contas): o iCalUID
   * com o início em milissegundos. É por ele que a lista não repete o evento.
   */
  chave?: string;
}

export interface Email {
  id: string;
  threadId: string;
  de: string;
  para: string;
  assunto: string;
  data: Date;
  trecho: string;
  corpo: string;
  naoLido: boolean;
  /** Cabeçalho Message-ID (RFC 2822): é ele que encadeia a resposta, não o id do Gmail. */
  messageId: string;
}

export interface Google {
  eventos(de: Date, ate: Date): Promise<Evento[]>;
  ocupado(de: Date, ate: Date): Promise<{ inicio: Date; fim: Date }[]>;
  criarEvento(e: { titulo: string; inicio: Date; fim: Date; descricao?: string; local?: string; meet?: boolean; convidados?: string[] }): Promise<string>;
  /** Acrescenta convidados a um evento que já existe, e o Google manda o convite a eles. */
  convidar(eventoId: string, emails: string[]): Promise<Evento>;
  emails(busca: string, max?: number): Promise<Email[]>;
  email(id: string): Promise<Email>;
  rascunhoEmail(r: NovoEmail): Promise<string>;
  /** Envia de fato, pela conta do dono. */
  enviarEmail(r: NovoEmail): Promise<string>;
  /** Muda o horário de um evento; com convidados, o Google avisa a eles. */
  remarcar(eventoId: string, inicio: Date, fim: Date): Promise<Evento>;
  /** Cancela um evento; com convidados, o Google avisa a eles. */
  cancelar(eventoId: string): Promise<void>;
  /** Acrescenta um link do Meet a um evento que já existe. Devolve o link. */
  adicionarMeet(eventoId: string): Promise<string>;
  /** Cria uma sala do Meet avulsa (sem evento). Devolve o link. */
  meetAvulso(): Promise<string>;
  /**
   * Esquece a lista de agendas guardada (30 min), para valer na hora a que a pessoa acabou de
   * indicar (`agendas_do_google` no MCP).
   */
  esquecerAgendas?(): void;
  /** Chamada autenticada a qualquer API do Google (Drive, Docs, Planilhas, Contatos, Tarefas). */
  api<T>(url: string, init?: RequestInit): Promise<T>;
  /** Como `api`, mas devolve o corpo em texto (exportar Docs e Planilhas). */
  apiTexto(url: string): Promise<string>;
  /** A resposta crua, para subir e baixar arquivos (sem Content-Type nem limite de 20 s). */
  bruto?(url: string, init?: RequestInit): Promise<Response>;
  /** Sem o Gmail autorizado: o e-mail vem da caixa encaminhada ao Teo (`caixa_email.ts`). */
  porEncaminhamento?: boolean;
}

export interface NovoEmail {
  para: string;
  assunto: string;
  corpo: string;
  threadId?: string;
  emResposta?: string;
}

// ESCOPOS_GOOGLE: só do modo pessoal (o assistente antigo, que ainda tem o Gmail). O produto pede
// os de escopos_google.ts (ESCOPOS_GOOGLE_PRODUTO, usados em produto.ts), sem Gmail.
export const ESCOPOS_GOOGLE = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.compose",
];

export function criarGoogle(
  cred: {
    clientId: string;
    clientSecret: string;
    refreshToken: string;
    fuso: string;
    /** As agendas que a pessoa indicou além da principal (ids do Google Agenda). */
    agendasIndicadas?: () => Promise<string[]>;
  },
  fetcher: typeof fetch = fetch,
): Google {
  let token: { valor: string; expira: number } | null = null;

  /**
   * A rede da VM às vezes cai por segundos ("fetch failed"; 01/12/2026, o resumo da manhã saiu
   * dizendo "agenda livre" num dia com reunião). Leitura tenta de novo duas vezes; escrita (criar,
   * remarcar, convidar) não, porque repetir um POST que chegou ao Google criaria o evento em dobro.
   */
  async function comRede(fazer: () => Promise<Response>, repetivel: boolean): Promise<Response> {
    for (let t = 0; ; t++) {
      const ultima = !repetivel || t >= ESPERAS_REDE.length;
      try {
        const res = await fazer();
        if (ultima || (res.status < 500 && res.status !== 429)) return res;
        avisoDeRede({ tentativa: t + 1, status: res.status });
      } catch (err) {
        // A causa exata (DNS, recusa, tempo esgotado) vai ao log: "fetch failed" sozinho não diz nada.
        avisoDeRede({ tentativa: t + 1, ...causaDoErro(err), desisti: ultima });
        if (ultima) throw err;
      }
      await new Promise((r) => setTimeout(r, ESPERAS_REDE[t]));
    }
  }

  async function acesso(): Promise<string> {
    if (token && token.expira > Date.now() + 60_000) return token.valor;
    // Trocar o refresh token por um de acesso pode repetir: não muda nada no Google.
    const res = await comRede(
      () =>
        fetcher("https://oauth2.googleapis.com/token", {
          method: "POST",
          signal: AbortSignal.timeout(20_000),
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: cred.clientId,
            client_secret: cred.clientSecret,
            refresh_token: cred.refreshToken,
            grant_type: "refresh_token",
          }),
        }),
      true,
    );
    const j = (await res.json()) as { access_token?: string; expires_in?: number; error?: string };
    if (!res.ok || !j.access_token) throw new Error(`Google recusou o token: ${j.error ?? res.status}`);
    token = { valor: j.access_token, expira: Date.now() + (j.expires_in ?? 3600) * 1000 };
    return token.valor;
  }

  async function chamar<T>(url: string, init: RequestInit = {}): Promise<T> {
    // GET e o livre/ocupado (POST que só lê) podem repetir; o resto não.
    const repetivel = !init.method || init.method === "GET" || url.endsWith("/freeBusy");
    const auth = await acesso();
    const res = await comRede(
      () =>
        fetcher(url, {
          ...init,
          headers: { Authorization: `Bearer ${auth}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
          signal: AbortSignal.timeout(20_000),
        }),
      repetivel,
    );
    const texto = await res.text();
    if (!res.ok) throw new Error(`Google ${res.status}: ${texto.slice(0, 300)}`);
    return (texto ? JSON.parse(texto) : {}) as T;
  }

  async function chamarTexto(url: string): Promise<string> {
    const res = await fetcher(url, { headers: { Authorization: `Bearer ${await acesso()}` }, signal: AbortSignal.timeout(30_000) });
    const texto = await res.text();
    if (!res.ok) throw new Error(`Google ${res.status}: ${texto.slice(0, 300)}`);
    return texto;
  }

  const CAL = "https://www.googleapis.com/calendar/v3";
  const GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me";

  /**
   * As agendas que o Teo lê (Lucas, 01/12/2026: "tenho várias agendas, inclusive compartilhadas").
   * A principal, mais as que a pessoa indicou (`agendasIndicadas`, sem escopo novo: o
   * `calendar.events` já lê qualquer agenda a que ela tem acesso). Conexão antiga com `auth/calendar`
   * também traz as do `calendarList` que ela deixa ligadas e pode editar (feriados, fases da lua e
   * agendas importadas só de leitura ficam de fora); nas novas, o `calendarList` dá 403 e é ignorado.
   */
  let agendasGuardadas: { lista: { id: string; nome: string }[]; ate: number } | null = null;
  async function agendas(): Promise<{ id: string; nome: string }[]> {
    if (agendasGuardadas && agendasGuardadas.ate > Date.now()) return agendasGuardadas.lista;
    const lista = [{ id: "primary", nome: "" }];
    let validade = 30 * 60_000;
    try {
      const j = await chamar<{ items?: any[] }>(`${CAL}/users/me/calendarList?minAccessRole=writer&maxResults=250`);
      for (const c of j.items ?? []) {
        if (c.primary || !c.selected || c.hidden || c.deleted || typeof c.id !== "string") continue;
        if (lista.length > MAX_AGENDAS) break;
        lista.push({ id: c.id, nome: String(c.summaryOverride || c.summary || "") });
      }
    } catch (err) {
      // Sem o escopo da lista (as conexões do produto): seguem as indicadas. Rede ou Google fora é
      // erro: guardar só a principal esconderia as outras agendas e o resumo diria "livre" sem saber.
      if (!semAcesso(err)) throw err;
    }
    for (const id of (await cred.agendasIndicadas?.()) ?? []) {
      if (lista.length > MAX_AGENDAS) break;
      if (id && id !== "primary" && !lista.some((a) => a.id === id)) lista.push({ id, nome: "" });
    }
    agendasGuardadas = { lista, ate: Date.now() + validade };
    return lista;
  }
  const urlDoEvento = (eventoId: string) => {
    const a = deAgenda(eventoId);
    return `${CAL}/calendars/${encodeURIComponent(a.agenda)}/events/${encodeURIComponent(a.id)}`;
  };

  return {
    api: chamar,
    apiTexto: chamarTexto,
    esquecerAgendas() {
      agendasGuardadas = null;
    },
    async bruto(url, init = {}) {
      const res = await fetcher(url, {
        ...init,
        headers: { Authorization: `Bearer ${await acesso()}`, ...(init.headers ?? {}) },
        signal: AbortSignal.timeout(180_000),
      });
      if (!res.ok) throw new Error(`Google ${res.status}: ${(await res.text()).slice(0, 300)}`);
      return res;
    },
    async eventos(de, ate) {
      const q = new URLSearchParams({
        timeMin: de.toISOString(),
        timeMax: ate.toISOString(),
        singleEvents: "true",
        orderBy: "startTime",
        maxResults: "100",
      });
      const lista = await agendas();
      // A principal falhando é erro (quem chama precisa saber que não leu); outra agenda falhando
      // (perdeu o acesso, foi apagada) só fica de fora.
      const porAgenda = await Promise.all(
        lista.map((a, i) =>
          chamar<{ items?: any[]; summary?: string }>(`${CAL}/calendars/${encodeURIComponent(a.id)}/events?${q}`).then(
            // O events.list devolve o nome da agenda em `summary`: é por ele que a indicada ganha nome.
            (j: { items?: any[]; summary?: string }) =>
              (j.items ?? []).filter((e) => e.status !== "cancelled").map((e) => ({ e, a: a.nome ? a : { ...a, nome: String(j.summary ?? "") }, i })),
            (err) => {
              // Só a agenda sem acesso ou apagada fica de fora; rede fora é erro, como na principal.
              if (i === 0 || !semAcesso(err)) throw err;
              return [];
            },
          ),
        ),
      );
      // A mesma reunião aparece na principal e na agenda do sócio: fica a da principal.
      const vistos = new Set<string>();
      const eventos: Evento[] = [];
      for (const { e, a, i } of porAgenda.flat()) {
        const chave = chaveDoEvento(e);
        if (vistos.has(chave)) continue;
        vistos.add(chave);
        const ev = { ...lerEvento(e, cred.fuso), chave };
        eventos.push(i === 0 ? ev : { ...ev, id: idNaAgenda(a.id, ev.id), agenda: a.nome || undefined });
      }
      return eventos.sort((x, y) => x.inicio.getTime() - y.inicio.getTime());
    },

    async ocupado(de, ate) {
      const lista = await agendas();
      const j = await chamar<{ calendars?: Record<string, { busy?: { start: string; end: string }[] }> }>(`${CAL}/freeBusy`, {
        method: "POST",
        body: JSON.stringify({ timeMin: de.toISOString(), timeMax: ate.toISOString(), timeZone: cred.fuso, items: lista.map((a) => ({ id: a.id })) }),
      });
      return Object.values(j.calendars ?? {})
        .flatMap((c) => c.busy ?? [])
        .map((b) => ({ inicio: new Date(b.start), fim: new Date(b.end) }));
    },

    async criarEvento(e) {
      // Com convidados, o Google manda o convite por e-mail em nome do dono; sem, ninguém fica sabendo.
      const convidados = e.convidados ?? [];
      const url = `${CAL}/calendars/primary/events?sendUpdates=${convidados.length ? "all" : "none"}${e.meet ? "&conferenceDataVersion=1" : ""}`;
      const corpo: any = {
        summary: e.titulo,
        description: e.descricao ?? "",
        location: e.local ?? "",
        start: { dateTime: e.inicio.toISOString(), timeZone: cred.fuso },
        end: { dateTime: e.fim.toISOString(), timeZone: cred.fuso },
      };
      if (convidados.length) corpo.attendees = convidados.map((email) => ({ email }));
      if (e.meet) {
        corpo.conferenceData = {
          createRequest: {
            requestId: `meet-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            conferenceSolutionKey: { type: "hangoutsMeet" },
          },
        };
      }
      const j = await chamar<{ id: string; hangoutLink?: string }>(url, {
        method: "POST",
        body: JSON.stringify(corpo),
      });
      return j.hangoutLink ? `${j.id}|${j.hangoutLink}` : j.id;
    },

    async remarcar(eventoId, inicio, fim) {
      const atual = await chamar<any>(urlDoEvento(eventoId));
      const avisar = (atual.attendees ?? []).length ? "all" : "none";
      const j = await chamar<any>(`${urlDoEvento(eventoId)}?sendUpdates=${avisar}`, {
        method: "PATCH",
        body: JSON.stringify({
          start: { dateTime: inicio.toISOString(), timeZone: cred.fuso },
          end: { dateTime: fim.toISOString(), timeZone: cred.fuso },
        }),
      });
      return comoNaAgenda(eventoId, lerEvento(j, cred.fuso));
    },

    async cancelar(eventoId) {
      const atual = await chamar<any>(urlDoEvento(eventoId));
      const avisar = (atual.attendees ?? []).length ? "all" : "none";
      await chamar(`${urlDoEvento(eventoId)}?sendUpdates=${avisar}`, { method: "DELETE" });
    },

    async adicionarMeet(eventoId) {
      const j = await chamar<{ hangoutLink?: string }>(
        `${urlDoEvento(eventoId)}?conferenceDataVersion=1&sendUpdates=none`,
        {
          method: "PATCH",
          body: JSON.stringify({
            conferenceData: {
              createRequest: { requestId: `meet-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, conferenceSolutionKey: { type: "hangoutsMeet" } },
            },
          }),
        },
      );
      if (!j.hangoutLink) throw new Error("o Google não devolveu o link do Meet");
      return j.hangoutLink;
    },

    async meetAvulso() {
      const j = await chamar<{ meetingUri?: string }>("https://meet.googleapis.com/v2/spaces", { method: "POST", body: "{}" });
      if (!j.meetingUri) throw new Error("o Google não devolveu o link do Meet");
      return j.meetingUri;
    },

    async convidar(eventoId, emails) {
      const atual = await chamar<any>(urlDoEvento(eventoId));
      const ja = new Set((atual.attendees ?? []).map((a: any) => String(a.email).toLowerCase()));
      const attendees = [...(atual.attendees ?? []), ...emails.filter((e) => !ja.has(e.toLowerCase())).map((email) => ({ email }))];
      // O limite do anti-disparo vale pelo evento inteiro, não por chamada: senão, de 10 em 10, um
      // evento viraria convite em massa (o Google manda e-mail a cada convidado).
      if (attendees.length > MAX_DESTINATARIOS_EMAIL) {
        throw new Error(
          `Recusado: o evento ficaria com ${attendees.length} convidados (${(atual.attendees ?? []).length} já estão nele). No máximo ${MAX_DESTINATARIOS_EMAIL} por evento. ${RECUSA}`,
        );
      }
      const j = await chamar<any>(`${urlDoEvento(eventoId)}?sendUpdates=all`, {
        method: "PATCH",
        body: JSON.stringify({ attendees }),
      });
      return comoNaAgenda(eventoId, lerEvento(j, cred.fuso));
    },

    async emails(busca, max = 15) {
      const q = new URLSearchParams({ q: busca, maxResults: String(max) });
      const j = await chamar<{ messages?: { id: string }[] }>(`${GMAIL}/messages?${q}`);
      const lista: Email[] = [];
      for (const m of j.messages ?? []) {
        const det = await chamar<any>(`${GMAIL}/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date&metadataHeaders=Message-ID`);
        lista.push(lerEmail(det, false));
      }
      return lista;
    },

    async email(id) {
      return lerEmail(await chamar<any>(`${GMAIL}/messages/${id}?format=full`), true);
    },

    async rascunhoEmail(r) {
      const j = await chamar<{ id: string }>(`${GMAIL}/drafts`, {
        method: "POST",
        body: JSON.stringify({ message: { raw: mensagemCrua(r), ...(r.threadId ? { threadId: r.threadId } : {}) } }),
      });
      return j.id;
    },

    async enviarEmail(r) {
      const j = await chamar<{ id: string }>(`${GMAIL}/messages/send`, {
        method: "POST",
        body: JSON.stringify({ raw: mensagemCrua(r), ...(r.threadId ? { threadId: r.threadId } : {}) }),
      });
      return j.id;
    },
  };
}

/** O e-mail no formato RFC 2822, em base64url, como o Gmail pede no rascunho e no envio. */
function mensagemCrua(r: NovoEmail): string {
  const cabecalhos = [
    `To: ${r.para}`,
    `Subject: ${codificarAssunto(r.assunto)}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    ...(r.emResposta ? [`In-Reply-To: ${r.emResposta}`, `References: ${r.emResposta}`] : []),
  ];
  return Buffer.from(`${cabecalhos.join("\r\n")}\r\n\r\n${r.corpo}`, "utf8").toString("base64url");
}

/** Chave no `estado` com as agendas que a pessoa indicou (JSON: lista de ids). */
export const CHAVE_AGENDAS = "google_agendas";

/** Lê a lista guardada; lixo ou vazio vira lista vazia. */
export function lerAgendasIndicadas(valor: string | null): string[] {
  try {
    const l = JSON.parse(valor ?? "[]");
    return Array.isArray(l) ? l.filter((x): x is string => typeof x === "string" && x.length > 0).slice(0, MAX_AGENDAS) : [];
  } catch {
    return [];
  }
}

/** O que está por trás de um "fetch failed" do Node (undici põe a causa em `cause`). */
export function causaDoErro(err: unknown): { erro: string; codigo?: string; host?: string } {
  const e = err as { message?: string; name?: string; cause?: { code?: string; message?: string; hostname?: string; address?: string } };
  const c = e?.cause;
  return {
    erro: String(c?.message ?? e?.message ?? err).slice(0, 200),
    codigo: c?.code ?? e?.name,
    host: c?.hostname ?? c?.address,
  };
}

/** Linha no formato do log do assistente (pino), para cair no mesmo lugar e ser achada por "google: rede". */
function avisoDeRede(dados: Record<string, unknown>): void {
  console.warn(JSON.stringify({ level: 40, time: Date.now(), msg: "google: rede falhou", ...dados }));
}

/** 403/404/410 do Google: a agenda não existe mais ou a conexão não tem o escopo. Não é rede fora. */
const semAcesso = (err: unknown) => /^Google (403|404|410):/.test(String((err as Error)?.message ?? ""));

/**
 * iCalUID mais o início em milissegundos. Cada agenda responde no fuso dela ("10:00-03:00" numa,
 * "13:00Z" noutra), então a string crua não serve para comparar.
 */
export function chaveDoEvento(e: any): string {
  const ini = e.originalStartTime?.dateTime ?? e.start?.dateTime;
  return `${e.iCalUID ?? e.id}|${ini ? new Date(ini).getTime() : (e.originalStartTime?.date ?? e.start?.date ?? "")}`;
}

/** Esperas entre as tentativas de leitura quando a rede falha (ms). */
const ESPERAS_REDE = [500, 2000];

/** Teto de agendas além da principal: cada uma é uma chamada a mais em toda leitura. */
const MAX_AGENDAS = 10;

/**
 * Evento de outra agenda leva o id dela na frente (`ag:<agenda>:<id>`), para remarcar, cancelar
 * e convidar voltarem à agenda certa. Os da principal ficam como sempre foram (há ids guardados).
 */
export function idNaAgenda(agenda: string, id: string): string {
  return `ag:${encodeURIComponent(agenda)}:${id}`;
}
export function deAgenda(id: string): { agenda: string; id: string } {
  const m = /^ag:([^:]+):(.+)$/s.exec(id);
  if (!m) return { agenda: "primary", id };
  try {
    return { agenda: decodeURIComponent(m[1]), id: m[2] };
  } catch {
    return { agenda: "primary", id };
  }
}
/** O evento devolvido por remarcar ou convidar mantém o id composto com que foi pedido. */
function comoNaAgenda(pedido: string, e: Evento): Evento {
  return deAgenda(pedido).agenda === "primary" ? e : { ...e, id: pedido };
}

function lerEvento(e: any, fuso: string): Evento {
  const diaInteiro = Boolean(e.start?.date && !e.start?.dateTime);
  const inicio = e.start?.dateTime ? new Date(e.start.dateTime) : meiaNoiteEm(e.start?.date ?? "", fuso);
  const fim = e.end?.dateTime ? new Date(e.end.dateTime) : meiaNoiteEm(e.end?.date ?? "", fuso);
  const meetLink = e.hangoutLink || e.conferenceData?.entryPoints?.find((ep: any) => ep.entryPointType === "video")?.uri || null;
  return {
    id: e.id,
    titulo: e.summary ?? "(sem título)",
    inicio,
    fim,
    diaInteiro,
    local: e.location ?? "",
    descricao: (e.description ?? "").slice(0, 1000),
    convidados: (e.attendees ?? [])
      .filter((a: any) => !a.self)
      .map((a: any) => ({ email: a.email ?? "", nome: a.displayName ?? "" })),
    meetLink,
  };
}

function cabecalho(msg: any, nome: string): string {
  const h = (msg.payload?.headers ?? []).find((x: any) => String(x.name).toLowerCase() === nome.toLowerCase());
  return h?.value ?? "";
}

/** O texto do e-mail: a parte text/plain, ou o HTML sem tags quando não houver. */
function corpoDe(parte: any): string {
  if (!parte) return "";
  if (parte.mimeType === "text/plain" && parte.body?.data) return Buffer.from(parte.body.data, "base64url").toString("utf8");
  for (const p of parte.parts ?? []) {
    const t = corpoDe(p);
    if (t) return t;
  }
  if (parte.mimeType === "text/html" && parte.body?.data) {
    return Buffer.from(parte.body.data, "base64url")
      .toString("utf8")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ");
  }
  return "";
}

function lerEmail(msg: any, comCorpo: boolean): Email {
  return {
    id: msg.id,
    threadId: msg.threadId,
    de: cabecalho(msg, "From"),
    para: cabecalho(msg, "To"),
    assunto: cabecalho(msg, "Subject"),
    data: new Date(Number(msg.internalDate) || Date.parse(cabecalho(msg, "Date")) || Date.now()),
    trecho: msg.snippet ?? "",
    corpo: comCorpo ? corpoDe(msg.payload).slice(0, 8000) : "",
    naoLido: (msg.labelIds ?? []).includes("UNREAD"),
    messageId: cabecalho(msg, "Message-ID"),
  };
}

/** Assunto com acento precisa de encoded-word (RFC 2047). */
function codificarAssunto(s: string): string {
  return /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s, "utf8").toString("base64")}?=`;
}

/** Horários livres de `duracaoMin` dentro do expediente, entre os ocupados. */
export function horariosLivres(
  ocupados: { inicio: Date; fim: Date }[],
  janela: { de: Date; ate: Date },
  duracaoMin: number,
  expediente: { inicioH: number; fimH: number; fuso: string },
  max = 6,
): { inicio: Date; fim: Date }[] {
  const livres: { inicio: Date; fim: Date }[] = [];
  const passo = 30 * 60_000;
  const dur = duracaoMin * 60_000;
  const ord = [...ocupados].sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
  let t = Math.ceil(janela.de.getTime() / passo) * passo;
  while (t + dur <= janela.ate.getTime() && livres.length < max) {
    const ini = new Date(t);
    const fim = new Date(t + dur);
    const hIni = horaLocal(ini, expediente.fuso);
    const hFim = horaLocal(new Date(t + dur - 1), expediente.fuso);
    const noExpediente = hIni >= expediente.inicioH && hFim < expediente.fimH && diaUtil(ini, expediente.fuso);
    const livre = !ord.some((o) => o.inicio < fim && o.fim > ini);
    if (noExpediente && livre) {
      livres.push({ inicio: ini, fim });
      t += dur; // não oferecer dois horários sobrepostos
    } else {
      t += passo;
    }
  }
  return livres;
}

function horaLocal(d: Date, fuso: string): number {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: fuso, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(d);
  const h = Number(p.find((x) => x.type === "hour")?.value);
  const m = Number(p.find((x) => x.type === "minute")?.value);
  return h + m / 60;
}

function diaUtil(d: Date, fuso: string): boolean {
  const dia = new Intl.DateTimeFormat("en-US", { timeZone: fuso, weekday: "short" }).format(d);
  return dia !== "Sat" && dia !== "Sun";
}
