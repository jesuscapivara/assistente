/**
 * Microsoft 365 da pessoa pelo Microsoft Graph (KoreOS Teo, tela Conexões): Outlook
 * (e-mail e agenda), OneDrive, To Do e Contatos.
 *
 * Mesma regra da suíte do Google: ler à vontade, criar tarefa. Fica de fora enviar
 * e-mail, apagar e compartilhar: o agente lê mensagens de terceiros, e um texto lá
 * dentro não pode fazer o Teo escrever a alguém nem perder um arquivo. Enviar e-mail
 * continua sendo pelo Gmail, com a trava de só mandar para endereço que o dono digitou.
 */
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

const GRAPH = "https://graph.microsoft.com/v1.0";
const LIMITE_TEXTO = 20_000;

export interface Microsoft {
  api<T>(caminho: string, init?: RequestInit): Promise<T>;
  apiTexto(caminho: string): Promise<string>;
  /** A resposta crua, para subir e baixar arquivos do OneDrive. */
  bruto?(caminho: string, init?: RequestInit): Promise<Response>;
}

export function criarMicrosoft(
  cred: { clientId: string; clientSecret: string; tenant: string; refreshToken: string; escopos: string[] },
  fetcher: typeof fetch = fetch,
): Microsoft {
  let token: { valor: string; expira: number } | null = null;
  let refresh = cred.refreshToken;

  async function acesso(): Promise<string> {
    if (token && token.expira > Date.now() + 60_000) return token.valor;
    const res = await fetcher(`https://login.microsoftonline.com/${cred.tenant}/oauth2/v2.0/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: cred.clientId,
        client_secret: cred.clientSecret,
        refresh_token: refresh,
        grant_type: "refresh_token",
        scope: cred.escopos.join(" "),
      }),
    });
    const j = (await res.json()) as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string };
    if (!res.ok || !j.access_token) throw new Error(`Microsoft recusou o token: ${j.error ?? res.status}`);
    // A Microsoft gira o refresh token: o novo vale para as próximas renovações deste processo.
    if (j.refresh_token) refresh = j.refresh_token;
    token = { valor: j.access_token, expira: Date.now() + (j.expires_in ?? 3600) * 1000 };
    return token.valor;
  }

  async function chamar(caminho: string, init: RequestInit = {}): Promise<Response> {
    const url = caminho.startsWith("http") ? caminho : `${GRAPH}${caminho}`;
    const res = await fetcher(url, {
      ...init,
      headers: { Authorization: `Bearer ${await acesso()}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`Microsoft ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return res;
  }

  return {
    async api<T>(caminho: string, init?: RequestInit) {
      const t = await (await chamar(caminho, init)).text();
      return (t ? JSON.parse(t) : {}) as T;
    },
    async apiTexto(caminho: string) {
      return (await chamar(caminho)).text();
    },
    async bruto(caminho: string, init: RequestInit = {}) {
      const url = caminho.startsWith("http") ? caminho : `${GRAPH}${caminho}`;
      // O link de upload do OneDrive já vem autorizado: mandar o token nele dá 401.
      const semToken = url.includes("uploadSession") || /^https:\/\/[^/]*\.(sharepoint|1drv)\./.test(url);
      const res = await fetcher(url, {
        ...init,
        headers: { ...(semToken ? {} : { Authorization: `Bearer ${await acesso()}` }), ...(init.headers ?? {}) },
        signal: AbortSignal.timeout(180_000),
      });
      if (!res.ok) throw new Error(`Microsoft ${res.status}: ${(await res.text()).slice(0, 300)}`);
      return res;
    },
  };
}

const cortar = (t: string) => (t.length > LIMITE_TEXTO ? `${t.slice(0, LIMITE_TEXTO)}\n[… cortado]` : t);
const semHtml = (h: string) =>
  h
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();

/** Pode escrever na agenda do Outlook (o Teo pede Calendars.ReadWrite ao conectar). */
export const escreveNaAgenda = (escopos: string[] = []) => escopos.some((e) => /calendars\.readwrite/i.test(e));

/** Os eventos do Outlook num intervalo (id e título), para não criar um repetido. */
export async function eventosOutlook(ms: Microsoft, de: Date, ate: Date): Promise<{ id: string; titulo: string }[]> {
  const r = await ms.api<{ value: { id: string; subject: string }[] }>(
    `/me/calendarView?${new URLSearchParams({ startDateTime: de.toISOString(), endDateTime: ate.toISOString(), $top: "50", $select: "id,subject" })}`,
  );
  return r.value.map((e) => ({ id: e.id, titulo: e.subject }));
}

/** Cria um evento na agenda do Outlook (horários em UTC, como o Graph aceita). Devolve o id. */
export async function criarEventoOutlook(ms: Microsoft, e: { titulo: string; inicio: Date; fim: Date; descricao?: string; local?: string }): Promise<string> {
  const utc = (d: Date) => d.toISOString().replace("Z", "");
  const r = await ms.api<{ id: string }>("/me/events", {
    method: "POST",
    body: JSON.stringify({
      subject: e.titulo,
      start: { dateTime: utc(e.inicio), timeZone: "UTC" },
      end: { dateTime: utc(e.fim), timeZone: "UTC" },
      body: { contentType: "text", content: e.descricao ?? "" },
      ...(e.local ? { location: { displayName: e.local } } : {}),
      isReminderOn: true,
      reminderMinutesBeforeStart: 15,
    }),
  });
  return r.id;
}

export function ferramentasMicrosoft(ms: Microsoft, escopos: string[], fuso: string) {
  const tem = (prefixo: string) => escopos.some((e) => e.toLowerCase().includes(prefixo.toLowerCase()));
  const ferramentas: unknown[] = [];
  const quando = (iso?: string) => (iso ? new Date(iso.endsWith("Z") ? iso : `${iso}Z`).toLocaleString("pt-BR", { timeZone: fuso, dateStyle: "short", timeStyle: "short" }) : "");

  if (tem("Mail.")) {
    ferramentas.push(
      betaZodTool({
        name: "outlook_buscar_emails",
        description: "Procura e-mails no Outlook do dono (assunto, remetente, texto). Devolve id, data, remetente, assunto e trecho.",
        inputSchema: z.object({ busca: z.string().describe("palavras; vazio = os mais recentes") }),
        run: async ({ busca }) => {
          const q = new URLSearchParams({ $top: "15", $select: "id,subject,from,receivedDateTime,bodyPreview" });
          if (busca.trim()) q.set("$search", `"${busca.replace(/"/g, "")}"`);
          else q.set("$orderby", "receivedDateTime desc");
          const r = await ms.api<{ value: { id: string; subject: string; from?: { emailAddress?: { name?: string; address?: string } }; receivedDateTime: string; bodyPreview: string }[] }>(
            `/me/messages?${q}`,
            busca.trim() ? { headers: { ConsistencyLevel: "eventual" } } : {},
          );
          if (!r.value.length) return "Nenhum e-mail encontrado.";
          return r.value
            .map((m) => `[${m.id}] ${quando(m.receivedDateTime)} · ${m.from?.emailAddress?.name ?? m.from?.emailAddress?.address ?? "?"} · ${m.subject}\n   ${m.bodyPreview.slice(0, 160)}`)
            .join("\n");
        },
      }),
      betaZodTool({
        name: "outlook_ler_email",
        description: "Lê um e-mail do Outlook pelo id (de outlook_buscar_emails).",
        inputSchema: z.object({ id: z.string() }),
        run: async ({ id }) => {
          const m = await ms.api<{ subject: string; from?: { emailAddress?: { address?: string } }; toRecipients?: { emailAddress?: { address?: string } }[]; receivedDateTime: string; body: { contentType: string; content: string } }>(
            `/me/messages/${encodeURIComponent(id)}?$select=subject,from,toRecipients,receivedDateTime,body`,
          );
          const corpo = m.body.contentType === "html" ? semHtml(m.body.content) : m.body.content;
          return cortar(
            `${m.subject}\nDe: ${m.from?.emailAddress?.address ?? "?"}\nPara: ${(m.toRecipients ?? []).map((t) => t.emailAddress?.address).join(", ")}\n${quando(m.receivedDateTime)}\n\n${corpo}`,
          );
        },
      }),
    );
  }

  if (tem("Calendars.")) {
    ferramentas.push(
      betaZodTool({
        name: "outlook_agenda",
        description: "Eventos da agenda do Outlook do dono num período.",
        inputSchema: z.object({ de: z.string().describe("ISO 8601"), ate: z.string().describe("ISO 8601") }),
        run: async ({ de, ate }) => {
          const r = await ms.api<{ value: { subject: string; start: { dateTime: string }; end: { dateTime: string }; location?: { displayName?: string }; isOnlineMeeting?: boolean; onlineMeeting?: { joinUrl?: string } }[] }>(
            `/me/calendarView?${new URLSearchParams({ startDateTime: new Date(de).toISOString(), endDateTime: new Date(ate).toISOString(), $top: "50", $orderby: "start/dateTime", $select: "subject,start,end,location,isOnlineMeeting,onlineMeeting" })}`,
          );
          if (!r.value.length) return "Agenda do Outlook livre nesse período.";
          return r.value
            .map((e) => `${quando(e.start.dateTime)}–${quando(e.end.dateTime).slice(-5)} ${e.subject}${e.location?.displayName ? ` · ${e.location.displayName}` : ""}${e.onlineMeeting?.joinUrl ? ` · ${e.onlineMeeting.joinUrl}` : ""}`)
            .join("\n");
        },
      }),
    );
    if (escreveNaAgenda(escopos))
      ferramentas.push(
        betaZodTool({
          name: "outlook_criar_evento",
          description:
            "Cria um evento na agenda do Outlook do dono. Use só a pedido dele (\"lança na agenda\", \"marca\"). Horários em ISO 8601 com o fuso (ex.: 2026-12-01T14:00:00-03:00). Antes, confira se o evento já existe com outlook_agenda.",
          inputSchema: z.object({
            titulo: z.string().min(1).max(200),
            inicio: z.string().describe("ISO 8601 com fuso"),
            fim: z.string().describe("ISO 8601 com fuso"),
            descricao: z.string().max(2000).optional(),
            local: z.string().max(200).optional(),
          }),
          run: async ({ titulo, inicio, fim, descricao, local }) => {
            const ini = new Date(inicio);
            const f = new Date(fim);
            if (Number.isNaN(ini.getTime()) || Number.isNaN(f.getTime()) || f <= ini) return "Horário inválido: mande início e fim em ISO 8601, com o fim depois do início.";
            await criarEventoOutlook(ms, { titulo, inicio: ini, fim: f, descricao, local });
            return `Evento criado no Outlook: ${titulo}, ${quando(ini.toISOString())}.`;
          },
        }),
      );
  }

  if (tem("Files.")) {
    ferramentas.push(
      betaZodTool({
        name: "onedrive_buscar",
        description: "Procura arquivos no OneDrive do dono. Devolve id, nome, data e link.",
        inputSchema: z.object({ termo: z.string() }),
        run: async ({ termo }) => {
          const r = await ms.api<{ value: { id: string; name: string; lastModifiedDateTime: string; webUrl: string; folder?: unknown }[] }>(
            `/me/drive/root/search(q='${encodeURIComponent(termo.replace(/'/g, "''"))}')?$top=15&$select=id,name,lastModifiedDateTime,webUrl,folder`,
          );
          if (!r.value.length) return "Nada encontrado no OneDrive.";
          return r.value.map((f) => `[${f.id}] ${f.name}${f.folder ? " (pasta)" : ""} · ${f.lastModifiedDateTime.slice(0, 10)} · ${f.webUrl}`).join("\n");
        },
      }),
      betaZodTool({
        name: "onedrive_ler",
        description: "Lê um arquivo do OneDrive pelo id: Word e PowerPoint viram texto, arquivos de texto vêm inteiros. Outros tipos: só os dados do arquivo.",
        inputSchema: z.object({ id: z.string() }),
        run: async ({ id }) => {
          const f = await ms.api<{ name: string; size: number; webUrl: string; file?: { mimeType?: string } }>(`/me/drive/items/${encodeURIComponent(id)}?$select=name,size,webUrl,file`);
          const mime = f.file?.mimeType ?? "";
          const nome = f.name.toLowerCase();
          if (/\.(docx|pptx|doc|ppt|rtf|odt)$/.test(nome)) {
            // O Graph converte Office para PDF, não para texto: aqui só os dados e o link.
            return `${f.name}: documento do Office (${Math.round(f.size / 1024)} KB). Abra pelo link: ${f.webUrl}`;
          }
          if (mime.startsWith("text/") || /\.(txt|md|csv|json)$/.test(nome)) {
            if (f.size > 2_000_000) return `${f.name}: grande demais para ler aqui. Link: ${f.webUrl}`;
            return `${f.name}\n${f.webUrl}\n\n${cortar(await ms.apiTexto(`/me/drive/items/${encodeURIComponent(id)}/content`))}`;
          }
          return `${f.name} (${mime || "arquivo"}): não leio esse tipo aqui. Link: ${f.webUrl}`;
        },
      }),
    );
  }

  if (tem("Tasks.")) {
    ferramentas.push(
      betaZodTool({
        name: "todo_listar",
        description: "Tarefas abertas do Microsoft To Do do dono (todas as listas), com prazo.",
        inputSchema: z.object({}),
        run: async () => {
          const listas = await ms.api<{ value: { id: string; displayName: string }[] }>("/me/todo/lists");
          const linhas: string[] = [];
          for (const l of listas.value) {
            const t = await ms.api<{ value: { title: string; dueDateTime?: { dateTime: string } }[] }>(
              `/me/todo/lists/${encodeURIComponent(l.id)}/tasks?$filter=status ne 'completed'&$top=50`,
            );
            for (const x of t.value) linhas.push(`${l.displayName}: ${x.title}${x.dueDateTime ? ` (prazo ${x.dueDateTime.dateTime.slice(0, 10)})` : ""}`);
          }
          return linhas.length ? linhas.join("\n") : "Nenhuma tarefa aberta no To Do.";
        },
      }),
      betaZodTool({
        name: "todo_criar",
        description: "Cria uma tarefa no Microsoft To Do do dono (lista padrão), com prazo opcional.",
        inputSchema: z.object({ titulo: z.string(), prazo: z.string().optional().describe("AAAA-MM-DD"), notas: z.string().optional() }),
        run: async ({ titulo, prazo, notas }) => {
          const listas = await ms.api<{ value: { id: string; wellknownListName?: string }[] }>("/me/todo/lists");
          const padrao = listas.value.find((l) => l.wellknownListName === "defaultList") ?? listas.value[0];
          if (!padrao) return "Não achei nenhuma lista no To Do.";
          const corpo: Record<string, unknown> = { title: titulo };
          if (prazo) corpo.dueDateTime = { dateTime: `${prazo}T12:00:00`, timeZone: fuso };
          if (notas) corpo.body = { content: notas, contentType: "text" };
          await ms.api(`/me/todo/lists/${encodeURIComponent(padrao.id)}/tasks`, { method: "POST", body: JSON.stringify(corpo) });
          return `Tarefa criada no To Do: ${titulo}${prazo ? ` (prazo ${prazo})` : ""}.`;
        },
      }),
    );
  }

  if (tem("Contacts.")) {
    ferramentas.push(
      betaZodTool({
        name: "outlook_contatos_buscar",
        description: "Procura nos contatos do Outlook do dono por nome ou e-mail.",
        inputSchema: z.object({ termo: z.string() }),
        run: async ({ termo }) => {
          const t = termo.replace(/'/g, "''");
          const r = await ms.api<{ value: { displayName: string; emailAddresses?: { address?: string }[]; mobilePhone?: string; businessPhones?: string[]; companyName?: string }[] }>(
            `/me/contacts?$top=10&$filter=${encodeURIComponent(`startswith(displayName,'${t}') or startswith(givenName,'${t}') or startswith(surname,'${t}')`)}`,
          );
          if (!r.value.length) return "Nenhum contato encontrado no Outlook.";
          return r.value
            .map((c) => [c.displayName, c.companyName, ...(c.emailAddresses ?? []).map((e) => e.address), c.mobilePhone, ...(c.businessPhones ?? [])].filter(Boolean).join(" · "))
            .join("\n");
        },
      }),
    );
  }

  return ferramentas;
}

export function instrucoesMicrosoft(escopos: string[]): string {
  const tem = (p: string) => escopos.some((e) => e.toLowerCase().includes(p.toLowerCase()));
  const partes = [
    tem("Mail.") && "o Outlook (ler e-mails)",
    tem("Calendars.") && "a agenda do Outlook",
    tem("Files.") && "o OneDrive (procurar e ler)",
    tem("Tasks.") && "o To Do (ver e criar tarefas)",
    tem("Contacts.") && "os contatos do Outlook",
  ].filter(Boolean);
  if (!partes.length) return "";
  return `Você também alcança ${partes.join(", ")}, da conta Microsoft dele. Pela Microsoft você não envia e-mail, não apaga e não compartilha: enviar e-mail é com o conector de e-mail do agente do dono.`;
}
