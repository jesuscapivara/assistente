import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { custoDe } from "./consumo.js";

/**
 * O que o assistente pede ao Claude, atrás de uma interface: o resto do código não
 * conhece o SDK, e os testes trocam isto por uma versão falsa.
 */
export interface Ia {
  extrair(entrada: EntradaExtracao): Promise<Extracao>;
  escrever(pedido: PedidoTexto): Promise<string>;
  agente(pedido: PedidoAgente): Promise<string>;
  /** Resposta em JSON validado pelo schema; `null` se o modelo recusar ou não fechar o JSON. */
  estruturar<T extends z.ZodType>(schema: T, pedido: PedidoTexto): Promise<z.infer<T> | null>;
  /** O que a foto mostra, numa frase: é o que deixa o assistente reagir a ela. */
  verImagem(imagem: { buffer: Buffer; mimetype: string }, legenda: string): Promise<string>;
  /**
   * Conversa delegada (delegacao.ts): JSON validado, com as fotos das mensagens novas, no modelo da
   * delegação (MODELO_DELEGACAO). Devolve também o custo, que vai para o registro de cada decisão.
   * Opcional: sem ele (as IAs falsas antigas), a delegação não decide.
   */
  decidir?<T extends z.ZodType>(schema: T, pedido: PedidoDecisao): Promise<{ valor: z.infer<T> | null; custoUsd: number }>;
}

export interface PedidoDecisao {
  sistema: string;
  conteudo: string;
  /** Fotos que chegaram no lote, na ordem: a lista escrita à mão é lida daqui, não da descrição curta. */
  imagens?: { buffer: Buffer; mimetype: string; legenda: string }[];
  modelo?: string;
  esforco?: "low" | "medium" | "high";
  funcao: string;
}

export const ExtracaoSchema = z.object({
  compromissos: z
    .array(
      z.object({
        descricao: z.string().describe("O combinado, curto e concreto, com quem faz como sujeito: 'mandar o orçamento da cozinha'"),
        quando: z
          .string()
          .nullable()
          .describe("Data/hora ISO 8601 com fuso, se a conversa der para saber; senão null"),
        // "eu" confundia o modelo: numa conversa os dois lados dizem "eu". Quem promete
        // "vou ler" é o responsável, mesmo que a coisa a ler tenha vindo do dono.
        quem_faz: z
          .enum(["dono", "contato", "ambos"])
          .describe("Quem tem que fazer: 'dono' é o dono do WhatsApp; 'contato' é a outra pessoa. Quem disse 'vou fazer' é quem faz"),
      }),
    )
    .describe("Só compromissos e promessas novos do trecho marcado como NOVO"),
  fatos: z
    .array(z.string())
    .describe("Fatos duradouros sobre o contato que valem lembrar (família, trabalho, preferências)"),
  precisa_resposta: z
    .boolean()
    .describe("As mensagens do contato desde a última do dono esperam algo dele: um pedido, ou um assunto de trabalho em que cabe ele se posicionar"),
  reacao: z
    .boolean()
    .describe(
      "As mensagens do contato desde a última do dono compartilham algo sem pedir nada (foto, presente, vídeo, novidade, conquista, notícia boa) e o dono ainda não reagiu",
    ),
  urgente: z
    .boolean()
    .describe("Pede atenção do dono hoje: prazo para hoje, problema, cliente insatisfeito, emergência de família"),
  motivo_urgencia: z.string().describe("Em poucas palavras, por que é urgente; vazio se não for"),
  aguardando: z
    .string()
    .nullable()
    .describe("O que o DONO ficou esperando do contato e ainda não recebeu (ex.: 'as medidas da cozinha'); null se nada"),
  situacao: z
    .string()
    .describe(
      "Em uma frase, para o dono, onde a conversa está agora, ligando a última mensagem ao que veio antes. Ex.: 'Você convidou a Ana para jantar; ela respondeu que sábado está mais livre — falta você propor o horário.' Vazio se não há nada em andamento",
    ),
  automatica: z
    .boolean()
    .describe("O outro lado é um sistema, não uma pessoa: notificação automática, banco, loja, código de verificação, robô"),
  sugestoes: z
    .array(z.string())
    .describe(
      "Só se precisa_resposta: 2 ou 3 caminhos de resposta, curtos (até 6 palavras), como o dono pediria a um assistente: 'Sábado às 10h', 'Próxima semana', 'Peço as medidas'. Nunca prometa valor nem prazo que a conversa não tem. Vazio se não precisa resposta",
    ),
});
export type Extracao = z.infer<typeof ExtracaoSchema>;

export const EXTRACAO_VAZIA: Extracao = {
  compromissos: [],
  fatos: [],
  precisa_resposta: false,
  reacao: false,
  urgente: false,
  motivo_urgencia: "",
  aguardando: null,
  situacao: "",
  automatica: false,
  sugestoes: [],
};

export interface EntradaExtracao {
  agora: string;
  dono: string;
  contato: string;
  grupo: boolean;
  memoria: string;
  anteriores: string;
  novas: string;
  /** O que o dono já corrigiu em leituras anteriores; vale acima destas instruções. */
  licoes?: string;
}

/**
 * `leve` vai para o modelo barato (MODELO_LEVE): ler, resumir, classificar. `normal` é
 * para o que pede julgamento ou a voz do dono. A diferença de preço chega a 20 vezes.
 */
export type Peso = "leve" | "normal";

export interface PedidoTexto {
  sistema: string;
  conteudo: string;
  esforco?: "low" | "medium" | "high";
  peso?: Peso;
  /** Rótulo da chamada na tabela de consumo ("ficha", "rascunho"...). */
  funcao: string;
}

/** Tokens de uma chamada, para a tabela `consumo`. */
export interface Uso {
  funcao: string;
  modelo: string;
  entrada: number;
  saida: number;
  cacheLeitura: number;
  cacheEscrita: number;
}

/** As ferramentas no formato que o tool runner do SDK aceita (`betaZodTool`). */
export type Ferramentas = Parameters<Anthropic["beta"]["messages"]["toolRunner"]>[0]["tools"];

export interface PedidoAgente {
  funcao?: string;
  /** "leve": o modelo barato (MODELO_LEVE). A pergunta livre pelo WhatsApp vai assim (KoreOS Teo). */
  peso?: Peso;
  sistema: string;
  conteudo: string;
  ferramentas: Ferramentas;
  /** Servidor MCP remoto (o KoreOS), chamado pelo conector MCP da API do Claude. */
  mcp?: { nome: string; url: string; token: string };
  /** Cada volta que pede ferramentas: o chat usa para avisar o dono de que o pedido vai demorar. */
  aoFerramenta?(chamadas: Array<{ nome: string; entrada: unknown }>): void;
}

const INSTRUCOES_EXTRACAO = `Você lê trechos de conversas do WhatsApp pessoal de uma pessoa (o "dono") para manter a agenda e a memória dela.
Extraia apenas o que está no trecho marcado como NOVO; o trecho ANTERIOR é só contexto.
- Compromisso: algo combinado com data ou prazo, ou uma promessa ("te mando amanhã", "passo aí sexta", "a gente se fala semana que vem"). Não invente datas: sem prazo dito, quando = null.
- Quem faz: veja quem escreveu a promessa. Se o contato escreve "vou ler", "te mando amanhã", "não terminei de ler", quem faz é o contato, ainda que o arquivo tenha sido mandado pelo dono. Só é do dono o que o dono prometeu ou o que pediram a ele e ele aceitou.
- Em grupos, só compromissos que envolvem o dono diretamente.
- Fatos: coisas duradouras sobre o contato (quem é, família, trabalho, aniversário, preferências). Nada passageiro ("está no trânsito").
- Urgente só quando o dono deveria ver hoje; conversa normal não é urgente.
- Aguardando: olhe a conversa inteira (ANTERIOR + NOVO). Se o contato ficou de mandar ou fazer algo para o dono e ainda não fez, descreva; se já entregou ou não há nada, null.
- Precisa resposta e reação: julgue o BLOCO que o contato mandou depois da última mensagem do dono, não só a última linha. Quem manda várias mensagens seguidas e fecha com uma piada ou "kkk" ainda espera retorno do que disse antes.
- Precisa resposta: o bloco pede algo do dono (pergunta, proposta, pedido, convite em aberto) ou traz assunto de trabalho em que o dono é parte e cabe ele se posicionar (preocupação com o projeto, notícia da obra, desabafo sobre terceiros, cobrança). "Ok", "valeu", "disponha", "tá ok", emoji ou fim de assunto sozinhos não pedem resposta.
- Reação: o bloco mostra algo sem pedir nada (foto do produto novo, obra pronta, aprovação saiu, presente, vídeo, notícia boa) e o dono ainda não reagiu. Pede um retorno curto, mesmo que o bloco também precise de resposta.
- Situação: leia também as mensagens do dono. Uma resposta curta do contato ("sábado eu estaria mais livre") só faz sentido junto com o que o dono disse antes; a situação junta as duas pontas.
- Se não houver nada, devolva listas vazias.`;

// Recusas de classificador são raras neste uso, mas uma conversa pessoal pode cair num
// deles; "default" reencaminha no servidor para o modelo indicado pela categoria. O
// Haiku 5.5 não tem esse reencaminhamento: para ele o parâmetro não vai.
const FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };

function fallbackPara(modelo: string): Partial<typeof FALLBACK> {
  return /^claude-(opus-5|sonnet-5-5|fable-5)/.test(modelo) ? FALLBACK : {};
}

export function criarIa(opts: {
  modelo: string;
  modeloExtracao: string;
  modeloLeve: string;
  apiKey?: string;
  /** Modelo das conversas delegadas (lê foto e decide): o mais capaz, por padrão. */
  modeloDelegacao?: string;
  aoUsar?: (u: Uso) => void;
}): Ia {
  const client = new Anthropic(opts.apiKey ? { apiKey: opts.apiKey } : {});
  const modeloDe = (p: { peso?: Peso }) => (p.peso === "leve" ? opts.modeloLeve : opts.modelo);

  function registrar(funcao: string, modelo: string, u: Anthropic.Beta.BetaUsage | undefined): void {
    if (!u || !opts.aoUsar) return;
    opts.aoUsar({
      funcao,
      modelo,
      entrada: u.input_tokens ?? 0,
      saida: u.output_tokens ?? 0,
      cacheLeitura: u.cache_read_input_tokens ?? 0,
      cacheEscrita: u.cache_creation_input_tokens ?? 0,
    });
  }

  return {
    async extrair(e) {
      const conteudo = [
        `Agora: ${e.agora}`,
        `Dono: ${e.dono}`,
        `${e.grupo ? "Grupo" : "Contato"}: ${e.contato}`,
        e.licoes ? `CORREÇÕES QUE O DONO JÁ FEZ EM LEITURAS (valem acima de tudo):\n${e.licoes}` : "",
        e.memoria ? `O que já se sabe:\n${e.memoria}` : "",
        e.anteriores ? `ANTERIOR:\n${e.anteriores}` : "",
        `NOVO:\n${e.novas}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const resp = await client.beta.messages.parse({
        model: opts.modeloExtracao,
        max_tokens: 4000,
        ...fallbackPara(opts.modeloExtracao),
        system: [{ type: "text", text: INSTRUCOES_EXTRACAO, cache_control: { type: "ephemeral" } }],
        output_config: { effort: "low", format: betaZodOutputFormat(ExtracaoSchema) },
        messages: [{ role: "user", content: conteudo }],
      });
      registrar("extracao", opts.modeloExtracao, resp.usage);
      if (resp.stop_reason === "refusal" || !resp.parsed_output) return EXTRACAO_VAZIA;
      return resp.parsed_output;
    },

    async escrever(p) {
      const modelo = modeloDe(p);
      const resp = await client.beta.messages.create({
        model: modelo,
        max_tokens: 8000,
        ...fallbackPara(modelo),
        system: [{ type: "text", text: p.sistema, cache_control: { type: "ephemeral" } }],
        output_config: { effort: p.esforco ?? "medium" },
        messages: [{ role: "user", content: p.conteudo }],
      });
      registrar(p.funcao, modelo, resp.usage);
      if (resp.stop_reason === "refusal") return "";
      return textoDe(resp.content);
    },

    async estruturar(schema, p) {
      const modelo = modeloDe(p);
      const resp = await client.beta.messages.parse({
        model: modelo,
        max_tokens: 8000,
        ...fallbackPara(modelo),
        system: [{ type: "text", text: p.sistema, cache_control: { type: "ephemeral" } }],
        output_config: { effort: p.esforco ?? "medium", format: betaZodOutputFormat(schema) },
        messages: [{ role: "user", content: p.conteudo }],
      });
      registrar(p.funcao, modelo, resp.usage);
      if (resp.stop_reason === "refusal") return null;
      return (resp.parsed_output ?? null) as z.infer<typeof schema> | null;
    },

    async verImagem(imagem, legenda) {
      const tipo = tipoDaFoto(imagem.buffer, imagem.mimetype);
      if (!tipo) return "";
      const resp = await client.beta.messages.create({
        model: opts.modeloLeve,
        max_tokens: 300,
        system:
          "Descreva a foto que alguém mandou no WhatsApp, numa frase curta em português, com o que importa para responder: o objeto, produto, lugar ou conquista, e a marca ou texto que aparecer. Sem preâmbulo.",
        messages: [
          {
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: tipo as "image/jpeg", data: imagem.buffer.toString("base64") } },
              { type: "text", text: legenda ? `Legenda: ${legenda}` : "Sem legenda." },
            ],
          },
        ],
      });
      registrar("imagem", opts.modeloLeve, resp.usage);
      return resp.stop_reason === "refusal" ? "" : textoDe(resp.content).trim();
    },

    async decidir(schema, p) {
      const modelo = p.modelo ?? opts.modeloDelegacao ?? opts.modelo;
      const fotos = (p.imagens ?? [])
        .map((i) => ({ ...i, tipo: tipoDaFoto(i.buffer, i.mimetype) }))
        .filter((i): i is typeof i & { tipo: string } => Boolean(i.tipo));
      const resp = await client.beta.messages.parse({
        model: modelo,
        max_tokens: 16000,
        ...fallbackPara(modelo),
        system: [{ type: "text", text: p.sistema, cache_control: { type: "ephemeral" } }],
        output_config: { effort: p.esforco ?? "medium", format: betaZodOutputFormat(schema) },
        messages: [
          {
            role: "user",
            content: [
              ...fotos.flatMap((f, n) => [
                { type: "text" as const, text: `FOTO ${n + 1}${f.legenda ? ` (${f.legenda})` : ""}:` },
                { type: "image" as const, source: { type: "base64" as const, media_type: f.tipo as "image/jpeg", data: f.buffer.toString("base64") } },
              ]),
              { type: "text" as const, text: p.conteudo },
            ],
          },
        ],
      });
      registrar(p.funcao, modelo, resp.usage);
      const u = resp.usage;
      const custoUsd = u
        ? custoDe({
            modelo,
            entrada: u.input_tokens ?? 0,
            saida: u.output_tokens ?? 0,
            cacheLeitura: u.cache_read_input_tokens ?? 0,
            cacheEscrita: u.cache_creation_input_tokens ?? 0,
          })
        : 0;
      if (resp.stop_reason === "refusal") return { valor: null, custoUsd };
      return { valor: (resp.parsed_output ?? null) as z.infer<typeof schema> | null, custoUsd };
    },

    async agente(p) {
      // O MCP roda do lado da Anthropic: as ferramentas do KoreOS aparecem para o modelo
      // junto com as locais, e o runner só executa as locais.
      const modelo = modeloDe(p);
      const fb = fallbackPara(modelo);
      const mcp = p.mcp
        ? {
            betas: [...(fb.betas ?? []), "mcp-client-2025-11-20"],
            mcp_servers: [{ type: "url" as const, name: p.mcp.nome, url: p.mcp.url, authorization_token: p.mcp.token }],
          }
        : {};
      const tools = p.mcp ? [...p.ferramentas, { type: "mcp_toolset" as const, mcp_server_name: p.mcp.nome }] : p.ferramentas;
      const runner = client.beta.messages.toolRunner({
        model: modelo,
        max_tokens: 8000,
        ...fb,
        ...mcp,
        max_iterations: 8,
        system: [{ type: "text", text: p.sistema, cache_control: { type: "ephemeral" } }],
        output_config: { effort: "medium" },
        tools,
        messages: [{ role: "user", content: p.conteudo }],
      });
      // Cada volta do laço é uma chamada cobrada: soma todas, não só a última.
      let final: Anthropic.Beta.BetaMessage | null = null;
      for await (const msg of runner) {
        registrar(p.funcao ?? "agente", modelo, msg.usage);
        const chamadas = msg.content.flatMap((b) => (b.type === "tool_use" || b.type === "mcp_tool_use" ? [{ nome: b.name, entrada: b.input }] : []));
        if (chamadas.length) p.aoFerramenta?.(chamadas);
        final = msg;
      }
      if (!final) return "";
      if (final.stop_reason === "refusal") return "Não consegui responder isso.";
      return textoDe(final.content);
    },
  };
}

function textoDe(blocos: Anthropic.Beta.BetaContentBlock[]): string {
  return blocos
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}

/**
 * O tipo da foto pelos primeiros bytes, não pelo que o WhatsApp declara: JPEG marcado como PNG
 * chegava e a API recusava a foto inteira com 400 ("leitura da foto falhou", 14 vezes até 08/12/2026).
 * Sem assinatura conhecida, vale o declarado, se for um dos quatro que a API lê.
 */
export function tipoDaFoto(buffer: Buffer, declarado: string): string | null {
  const b = buffer;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length >= 6 && /^GIF8[79]a$/.test(b.subarray(0, 6).toString("latin1"))) return "image/gif";
  if (b.length >= 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  const tipo = declarado.split(";")[0].trim();
  return ["image/jpeg", "image/png", "image/gif", "image/webp"].includes(tipo) ? tipo : null;
}
