/**
 * E-mail do Outlook lido direto (Lucas, 29/11/2026: "com a Microsoft a gente não precisa daquele
 * encaminhamento"). A cada 2 minutos o Teo olha a caixa de entrada de cada conta Microsoft com
 * permissão de e-mail e põe o que chegou no mesmo caminho do e-mail encaminhado (`receberEmail`):
 * avisa pessoa importante e resposta vigiada, e o e-mail entra na memória com a caixa de origem.
 * Só lê: nada é marcado como lido, movido ou apagado no Outlook.
 */
import { receberEmail, type DepsCaixa, type EmailRecebido } from "./caixa_email.js";
import type { ContaMicrosoft } from "./contas.js";

/** Quanto para trás cada leitura olha. Sobreposto ao intervalo: o repetido o banco descarta. */
const JANELA_MIN = 30;

interface MensagemGraph {
  id: string;
  internetMessageId?: string;
  subject?: string;
  receivedDateTime: string;
  from?: { emailAddress?: { name?: string; address?: string } };
  toRecipients?: { emailAddress?: { address?: string } }[];
  body?: { content?: string };
  internetMessageHeaders?: { name: string; value: string }[];
}

const temEmail = (escopos: string[]) => escopos.some((e) => /(^|\/)Mail\.(Read|ReadWrite)/i.test(e));

/** A mensagem do Graph no formato do e-mail encaminhado. */
export function doOutlook(m: MensagemGraph, conta: string): EmailRecebido {
  const cab = (nome: string) => m.internetMessageHeaders?.find((h) => h.name.toLowerCase() === nome)?.value ?? "";
  const de = m.from?.emailAddress;
  return {
    id: `ms:${m.id}`,
    de: de?.name && de.address ? `${de.name} <${de.address}>` : (de?.address ?? de?.name ?? ""),
    para: (m.toRecipients ?? []).map((t) => t.emailAddress?.address).filter(Boolean).join(", "),
    assunto: m.subject ?? "",
    data: new Date(m.receivedDateTime),
    texto: (m.body?.content ?? "").slice(0, 20_000),
    messageId: m.internetMessageId ?? "",
    emResposta: cab("in-reply-to"),
    referencias: cab("references"),
    caixa: conta.toLowerCase(),
  };
}

/** Uma rodada: devolve quantos e-mails novos entraram, somando as contas. */
export async function lerOutlook(deps: DepsCaixa, contas: ContaMicrosoft[], agora = new Date()): Promise<number> {
  const desde = new Date(agora.getTime() - JANELA_MIN * 60_000).toISOString();
  let novos = 0;
  for (const c of contas) {
    if (!temEmail(c.escopos)) continue;
    const q = new URLSearchParams({
      $filter: `receivedDateTime ge ${desde}`,
      $orderby: "receivedDateTime desc",
      $top: "25",
      $select: "id,internetMessageId,subject,receivedDateTime,from,toRecipients,body,internetMessageHeaders",
    });
    try {
      const r = await c.ms.api<{ value?: MensagemGraph[] }>(`/me/mailFolders/inbox/messages?${q}`, {
        headers: { Prefer: 'outlook.body-content-type="text"' },
      });
      // Do mais antigo para o mais novo: a resposta chega depois da pergunta.
      for (const m of [...(r.value ?? [])].reverse()) if (await receberEmail(deps, doOutlook(m, c.conta))) novos++;
    } catch (err) {
      // Uma conta fora do ar (token revogado, Microsoft lenta) não para as outras.
      deps.log?.({ err: String(err).slice(0, 200), conta: c.conta }, "outlook: leitura falhou");
    }
  }
  return novos;
}
