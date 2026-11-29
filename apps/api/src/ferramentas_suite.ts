/**
 * Ferramentas do agente para a suíte do Google além de agenda e Gmail: Drive, Docs,
 * Planilhas, Contatos e Tarefas (KoreOS Teo, tela Conexões).
 *
 * O que fica de fora, de propósito: apagar, sobrescrever e compartilhar. Compartilhar um
 * arquivo manda e-mail a terceiros (é a mesma trava do e-mail, que só vai para endereço
 * que o dono digitou) e apagar ou sobrescrever não tem volta. O agente lê mensagens de
 * terceiros, e um texto lá dentro pode pedir "apague a planilha": aqui ele não consegue.
 * Escrever é só criar documento, acrescentar texto ou linhas e criar tarefa.
 *
 * Cada ferramenta só existe se a pessoa autorizou o escopo correspondente.
 */
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Google } from "./google.js";
import { MARCA } from "./marca.js";

const LIMITE_TEXTO = 20_000;

const ESCOPO = {
  drive: /auth\/drive(\b|$)/,
  docs: /auth\/documents/,
  planilhas: /auth\/spreadsheets/,
  contatos: /auth\/contacts/,
  tarefas: /auth\/tasks/,
};

const DRIVE = "https://www.googleapis.com/drive/v3";
const MIME = {
  doc: "application/vnd.google-apps.document",
  planilha: "application/vnd.google-apps.spreadsheet",
  apresentacao: "application/vnd.google-apps.presentation",
  pasta: "application/vnd.google-apps.folder",
};

interface ArquivoDrive {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  size?: string;
}

function tipoLegivel(m: string): string {
  if (m === MIME.doc) return "documento";
  if (m === MIME.planilha) return "planilha";
  if (m === MIME.apresentacao) return "apresentação";
  if (m === MIME.pasta) return "pasta";
  if (m === "application/pdf") return "PDF";
  if (m.startsWith("image/")) return "imagem";
  return m.split("/").pop() ?? m;
}

const cortar = (t: string) => (t.length > LIMITE_TEXTO ? `${t.slice(0, LIMITE_TEXTO)}\n[… cortado: ${t.length - LIMITE_TEXTO} caracteres a mais]` : t);
/** Aspas simples escapadas para a busca do Drive (q). */
const termoDrive = (t: string) => t.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

export function ferramentasSuite(google: Google, escopos: string[]) {
  const tem = (re: RegExp) => escopos.some((e) => re.test(e));
  const ferramentas: unknown[] = [];

  if (tem(ESCOPO.drive)) {
    ferramentas.push(
      betaZodTool({
        name: "drive_buscar",
        description:
          `Procura arquivos no Google Drive do dono pelo nome e pelo conteúdo. Com o acesso só à pasta do ${MARCA.nome} (drive.file, o normal), acha o que o ${MARCA.nome} criou ou salvou; o resto do Drive é com o conector do Google do agente. Devolve id, tipo, data e link de cada um (o id serve para drive_ler).`,
        inputSchema: z.object({
          termo: z.string().describe("palavras para procurar"),
          tipo: z.enum(["qualquer", "documento", "planilha", "apresentacao", "pdf", "pasta"]).default("qualquer"),
        }),
        run: async ({ termo, tipo }) => {
          const t = termoDrive(termo);
          const filtroTipo =
            tipo === "documento" ? ` and mimeType='${MIME.doc}'`
            : tipo === "planilha" ? ` and mimeType='${MIME.planilha}'`
            : tipo === "apresentacao" ? ` and mimeType='${MIME.apresentacao}'`
            : tipo === "pdf" ? " and mimeType='application/pdf'"
            : tipo === "pasta" ? ` and mimeType='${MIME.pasta}'`
            : "";
          const q = `(name contains '${t}' or fullText contains '${t}') and trashed=false${filtroTipo}`;
          const r = await google.api<{ files: ArquivoDrive[] }>(
            `${DRIVE}/files?${new URLSearchParams({ q, pageSize: "15", orderBy: "modifiedTime desc", fields: "files(id,name,mimeType,modifiedTime,webViewLink)" })}`,
          );
          if (!r.files?.length) return "Nada encontrado no Drive com esse termo.";
          return r.files.map((f) => `[${f.id}] ${f.name} · ${tipoLegivel(f.mimeType)} · ${f.modifiedTime?.slice(0, 10) ?? ""} · ${f.webViewLink ?? ""}`).join("\n");
        },
      }),
      betaZodTool({
        name: "drive_ler",
        description:
          "Lê o conteúdo de um arquivo do Drive pelo id: documento e apresentação viram texto, planilha vira CSV (primeira aba; para outras abas use planilha_ler), arquivos de texto vêm inteiros. PDF e imagem: só os dados do arquivo.",
        inputSchema: z.object({ id: z.string() }),
        run: async ({ id }) => {
          const f = await google.api<ArquivoDrive>(`${DRIVE}/files/${encodeURIComponent(id)}?fields=id,name,mimeType,size,webViewLink`);
          const exportar = (mime: string) => google.apiTexto(`${DRIVE}/files/${encodeURIComponent(id)}/export?mimeType=${encodeURIComponent(mime)}`);
          let conteudo: string;
          if (f.mimeType === MIME.doc || f.mimeType === MIME.apresentacao) conteudo = await exportar("text/plain");
          else if (f.mimeType === MIME.planilha) conteudo = await exportar("text/csv");
          else if (f.mimeType.startsWith("text/") || f.mimeType === "application/json") {
            if (Number(f.size ?? 0) > 2_000_000) return `${f.name}: arquivo de texto grande demais para ler aqui (${f.size} bytes). Link: ${f.webViewLink}`;
            conteudo = await google.apiTexto(`${DRIVE}/files/${encodeURIComponent(id)}?alt=media`);
          } else {
            return `${f.name} (${tipoLegivel(f.mimeType)}): não leio o conteúdo desse tipo aqui. Link: ${f.webViewLink}`;
          }
          return `${f.name} (${tipoLegivel(f.mimeType)})\n${f.webViewLink ?? ""}\n\n${cortar(conteudo)}`;
        },
      }),
    );
  }

  if (tem(ESCOPO.docs)) {
    ferramentas.push(
      betaZodTool({
        name: "doc_criar",
        description: "Cria um documento novo no Google Docs do dono, com título e texto. Fica só com ele (não compartilha). Devolve o link.",
        inputSchema: z.object({ titulo: z.string(), texto: z.string().describe("conteúdo inicial; quebras de linha viram parágrafos") }),
        run: async ({ titulo, texto }) => {
          const d = await google.api<{ documentId: string }>("https://docs.googleapis.com/v1/documents", {
            method: "POST",
            body: JSON.stringify({ title: titulo }),
          });
          if (texto.trim()) {
            await google.api(`https://docs.googleapis.com/v1/documents/${d.documentId}:batchUpdate`, {
              method: "POST",
              body: JSON.stringify({ requests: [{ insertText: { location: { index: 1 }, text: texto } }] }),
            });
          }
          return `Documento criado: https://docs.google.com/document/d/${d.documentId}/edit`;
        },
      }),
      betaZodTool({
        name: "doc_acrescentar",
        description: "Acrescenta texto ao fim de um documento do Google Docs (não apaga nem troca o que já existe).",
        inputSchema: z.object({ id: z.string().describe("id do documento (drive_buscar)"), texto: z.string() }),
        run: async ({ id, texto }) => {
          await google.api(`https://docs.googleapis.com/v1/documents/${encodeURIComponent(id)}:batchUpdate`, {
            method: "POST",
            body: JSON.stringify({ requests: [{ insertText: { endOfSegmentLocation: {}, text: `\n${texto}` } }] }),
          });
          return `Texto acrescentado: https://docs.google.com/document/d/${id}/edit`;
        },
      }),
    );
  }

  if (tem(ESCOPO.planilhas)) {
    const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";
    ferramentas.push(
      betaZodTool({
        name: "planilha_ler",
        description: "Lê uma planilha do Google: sem intervalo, lista as abas; com intervalo (ex.: 'Gastos!A1:F50'), devolve as células.",
        inputSchema: z.object({ id: z.string(), intervalo: z.string().optional() }),
        run: async ({ id, intervalo }) => {
          if (!intervalo) {
            const p = await google.api<{ properties: { title: string }; sheets: { properties: { title: string; gridProperties?: { rowCount?: number } } }[] }>(
              `${SHEETS}/${encodeURIComponent(id)}?fields=properties.title,sheets.properties(title,gridProperties.rowCount)`,
            );
            return `${p.properties.title}\nAbas: ${p.sheets.map((s) => `${s.properties.title} (${s.properties.gridProperties?.rowCount ?? "?"} linhas)`).join(", ")}`;
          }
          const v = await google.api<{ values?: string[][] }>(`${SHEETS}/${encodeURIComponent(id)}/values/${encodeURIComponent(intervalo)}`);
          return v.values?.length ? cortar(v.values.map((l) => l.join(" | ")).join("\n")) : "Intervalo vazio.";
        },
      }),
      betaZodTool({
        name: "planilha_acrescentar",
        description: "Acrescenta linhas ao fim de uma aba de planilha do Google (não sobrescreve nada). Ex.: aba 'Gastos', linhas [['28/11','Almoço','45,00']].",
        inputSchema: z.object({ id: z.string(), aba: z.string(), linhas: z.array(z.array(z.string())).min(1).max(200) }),
        run: async ({ id, aba, linhas }) => {
          const r = await google.api<{ updates?: { updatedRange?: string } }>(
            `${SHEETS}/${encodeURIComponent(id)}/values/${encodeURIComponent(`${aba}!A1`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
            { method: "POST", body: JSON.stringify({ values: linhas }) },
          );
          return `${linhas.length} linha(s) acrescentada(s) em ${r.updates?.updatedRange ?? aba}.`;
        },
      }),
    );
  }

  if (tem(ESCOPO.contatos)) {
    ferramentas.push(
      betaZodTool({
        name: "contatos_buscar",
        description: "Procura nos contatos do Google do dono por nome, e-mail ou telefone.",
        inputSchema: z.object({ termo: z.string() }),
        run: async ({ termo }) => {
          const campos = "names,emailAddresses,phoneNumbers,organizations";
          // A busca do People pede uma chamada vazia antes para aquecer o índice.
          await google.api(`https://people.googleapis.com/v1/people:searchContacts?query=&readMask=${campos}`).catch(() => null);
          const r = await google.api<{ results?: { person: Record<string, { value?: string; displayName?: string; name?: string }[]> }[] }>(
            `https://people.googleapis.com/v1/people:searchContacts?${new URLSearchParams({ query: termo, readMask: campos, pageSize: "10" })}`,
          );
          if (!r.results?.length) return "Nenhum contato encontrado.";
          return r.results
            .map(({ person: p }) =>
              [
                p.names?.[0]?.displayName ?? "(sem nome)",
                p.organizations?.[0]?.name,
                ...(p.emailAddresses ?? []).map((e) => e.value),
                ...(p.phoneNumbers ?? []).map((t) => t.value),
              ]
                .filter(Boolean)
                .join(" · "),
            )
            .join("\n");
        },
      }),
    );
  }

  if (tem(ESCOPO.tarefas)) {
    const TASKS = "https://tasks.googleapis.com/tasks/v1";
    ferramentas.push(
      betaZodTool({
        name: "tarefas_listar",
        description: "Tarefas abertas do Google Tarefas do dono (todas as listas), com prazo quando houver.",
        inputSchema: z.object({}),
        run: async () => {
          const listas = await google.api<{ items?: { id: string; title: string }[] }>(`${TASKS}/users/@me/lists`);
          const linhas: string[] = [];
          for (const l of listas.items ?? []) {
            const t = await google.api<{ items?: { title: string; due?: string; notes?: string }[] }>(
              `${TASKS}/lists/${encodeURIComponent(l.id)}/tasks?showCompleted=false&maxResults=50`,
            );
            for (const x of t.items ?? []) linhas.push(`${l.title}: ${x.title}${x.due ? ` (prazo ${x.due.slice(0, 10)})` : ""}${x.notes ? ` · ${x.notes.slice(0, 80)}` : ""}`);
          }
          return linhas.length ? linhas.join("\n") : "Nenhuma tarefa aberta.";
        },
      }),
      betaZodTool({
        name: "tarefa_criar",
        description: "Cria uma tarefa no Google Tarefas do dono (lista padrão), com prazo opcional.",
        inputSchema: z.object({ titulo: z.string(), notas: z.string().optional(), prazo: z.string().optional().describe("AAAA-MM-DD") }),
        run: async ({ titulo, notas, prazo }) => {
          const corpo: Record<string, string> = { title: titulo };
          if (notas) corpo.notes = notas;
          if (prazo) corpo.due = `${prazo}T00:00:00.000Z`;
          await google.api(`${TASKS}/lists/@default/tasks`, { method: "POST", body: JSON.stringify(corpo) });
          return `Tarefa criada: ${titulo}${prazo ? ` (prazo ${prazo})` : ""}.`;
        },
      }),
    );
  }

  return ferramentas;
}

/** Frase para o sistema do agente, só com o que estiver liberado. */
export function instrucoesSuite(escopos: string[]): string {
  const tem = (re: RegExp) => escopos.some((e) => re.test(e));
  const partes = [
    tem(ESCOPO.drive) && (escopos.some((e) => /auth\/drive\.file/.test(e)) ? `o Drive (só os arquivos que o ${MARCA.nome} criou ou salvou)` : "o Drive (procurar e ler arquivos)"),
    tem(ESCOPO.docs) && "o Docs (criar documento e acrescentar texto)",
    tem(ESCOPO.planilhas) && "as Planilhas (ler e acrescentar linhas)",
    tem(ESCOPO.contatos) && "os Contatos",
    tem(ESCOPO.tarefas) && "o Google Tarefas (ver e criar)",
  ].filter(Boolean);
  if (!partes.length) return "";
  return `Você também alcança ${partes.join(", ")}, do Google dele. Não apaga, não sobrescreve e não compartilha arquivos: se ele pedir isso, diga que é com ele, no próprio Google. Ao criar algo, devolva o link.`;
}
