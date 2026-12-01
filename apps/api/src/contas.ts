/**
 * Várias contas do mesmo provedor (Lucas, 29/11/2026: "várias contas do Google, várias contas
 * da Microsoft"). O produto passa `GOOGLE_CONTAS` e `MICROSOFT_CONTAS` (JSON, a padrão primeiro);
 * sem elas, vale a conta única das variáveis antigas.
 *
 * Regra: ler junta todas (a agenda, os horários ocupados, os e-mails do Outlook); criar e guardar
 * usam a padrão (evento novo, arquivo no Drive ou no OneDrive). Um id que veio de outra conta
 * leva o número dela na frente (`2~id`), para remarcar, cancelar ou ler voltar à conta certa; os
 * da padrão ficam como sempre foram, porque há ids guardados de antes.
 */
import type { Evento, Google } from "./google.js";
import type { Microsoft } from "./ferramentas_microsoft.js";

export interface CredencialDeConta {
  conta: string;
  refresh: string;
  escopos: string[];
}

/** Lê a lista do produto; sem ela (ou inválida), a conta única das variáveis antigas. */
export function lerContas(json: string | undefined, unica?: { refresh?: string; escopos: string[] }): CredencialDeConta[] {
  if (json) {
    try {
      const l = JSON.parse(json) as CredencialDeConta[];
      const boas = l.filter((c) => c && typeof c.refresh === "string" && c.refresh);
      if (boas.length) return boas.map((c) => ({ conta: String(c.conta ?? ""), refresh: c.refresh, escopos: Array.isArray(c.escopos) ? c.escopos : [] }));
    } catch {
      /* cai na conta única */
    }
  }
  return unica?.refresh ? [{ conta: "", refresh: unica.refresh, escopos: unica.escopos }] : [];
}

const SEP = "~";

/** O id visto de fora: o da padrão como veio, o das outras com o número da conta na frente. */
export function idDaConta(indice: number, id: string): string {
  return indice === 0 ? id : `${indice}${SEP}${id}`;
}

/** De volta: qual conta e o id original. Id sem o número é da padrão. */
export function contaDoId(id: string, total: number): { indice: number; id: string } {
  const m = /^(\d+)~(.+)$/s.exec(id);
  if (m) {
    const i = Number(m[1]);
    if (i > 0 && i < total) return { indice: i, id: m[2] };
  }
  return { indice: 0, id };
}

/**
 * Um `Google` que junta as contas: eventos e horários ocupados de todas, cada evento com a conta
 * dele; o resto pela padrão, e o que recebe id volta à conta certa.
 */
export function googleCombinado(contas: { conta: string; g: Google }[]): Google {
  if (contas.length === 1) return contas[0].g;
  const padrao = contas[0].g;
  const daConta = (id: string) => {
    const r = contaDoId(id, contas.length);
    return { g: contas[r.indice].g, id: r.id, indice: r.indice };
  };
  const marcar = (e: Evento, indice: number): Evento => ({ ...e, id: idDaConta(indice, e.id), conta: contas[indice].conta || undefined });

  return {
    async eventos(de, ate) {
      // Uma conta que não respondeu é erro, como no google.ts: lista parcial passaria por completa e
      // o resumo diria "livre" sem a reunião dela (01/12/2026). Conta sem acesso já vem como erro
      // de token; reconectar resolve, e até lá o resumo avisa que não leu a agenda.
      const listas = await Promise.all(contas.map((c, i) => c.g.eventos(de, ate).then((l) => l.map((e) => marcar(e, i)))));
      // A agenda da empresa compartilhada com a conta pessoal aparece nas duas: fica a primeira.
      const vistos = new Set<string>();
      return listas
        .flat()
        .filter((e) => !e.chave || (!vistos.has(e.chave) && Boolean(vistos.add(e.chave))))
        .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime());
    },
    async ocupado(de, ate) {
      const listas = await Promise.all(contas.map((c) => c.g.ocupado(de, ate).catch(() => [])));
      return listas.flat();
    },
    esquecerAgendas: () => contas.forEach((c) => c.g.esquecerAgendas?.()),
    criarEvento: (e) => padrao.criarEvento(e),
    async convidar(eventoId, emails) {
      const x = daConta(eventoId);
      return marcar(await x.g.convidar(x.id, emails), x.indice);
    },
    emails: (busca, max) => padrao.emails(busca, max),
    email: (id) => padrao.email(id),
    rascunhoEmail: (r) => padrao.rascunhoEmail(r),
    enviarEmail: (r) => padrao.enviarEmail(r),
    async remarcar(eventoId, inicio, fim) {
      const x = daConta(eventoId);
      return marcar(await x.g.remarcar(x.id, inicio, fim), x.indice);
    },
    async cancelar(eventoId) {
      const x = daConta(eventoId);
      return x.g.cancelar(x.id);
    },
    async adicionarMeet(eventoId) {
      const x = daConta(eventoId);
      return x.g.adicionarMeet(x.id);
    },
    meetAvulso: () => padrao.meetAvulso(),
    api: (url, init) => padrao.api(url, init),
    apiTexto: (url) => padrao.apiTexto(url),
    ...(padrao.bruto ? { bruto: (url: string, init?: RequestInit) => padrao.bruto!(url, init) } : {}),
    porEncaminhamento: padrao.porEncaminhamento,
  };
}

/** As contas da Microsoft, a padrão primeiro. A padrão segue sendo o `Microsoft` das ferramentas. */
export interface ContaMicrosoft {
  conta: string;
  ms: Microsoft;
  escopos: string[];
}
