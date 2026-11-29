/**
 * Perfil por profissão (29/11/2026). A mesma memória e as mesmas mãos servem qualquer um, mas o
 * que é urgente, o vocabulário e os cuidados mudam: para quem advoga, prazo processual é o que
 * não pode passar; para quem projeta, é a entrega e a aprovação na prefeitura.
 *
 * O perfil fica na conta (coluna `perfil` em "user", migrations-produto/029) e chega ao processo
 * de cada pessoa como TEO_PERFIL. PERFIL_FIXO no .env trava todo mundo num perfil (o Fólio é o
 * Teo travado em advogado) e a escolha some da tela.
 *
 * O trecho de cada perfil entra no system dos prompts de leitura e escrita (ia.ts) e nas
 * instruções do MCP para o agente da pessoa (mcp.ts). Perfil geral não acrescenta nada: o prompt
 * fica byte a byte como antes.
 */

export type IdPerfil = "geral" | "advogado" | "arquiteto";

export interface Perfil {
  id: IdPerfil;
  /** Como aparece na tela ("Advocacia"). */
  rotulo: string;
  /** Uma linha para o card da escolha. */
  descricao: string;
  /** Trecho para o system dos prompts. Vazio no geral. */
  instrucao: string;
  /**
   * Gancho para ferramentas próprias da profissão (ex.: acompanhamento de processos pelo número
   * CNJ). Ainda não há nenhuma: quando houver, o MCP liga as daqui só para quem é do perfil.
   */
  ferramentas: readonly string[];
}

const ADVOGADO = `# Perfil do dono: advocacia
O dono é advogado. Ao ler conversas, e-mails e arquivos, e ao escrever para ele:
- Prazos processuais e audiências são a prioridade máxima. Menção a prazo (contestação, réplica, recurso, embargos, manifestação, cumprimento), intimação, publicação, citação, audiência, perícia, sessão de julgamento ou despacho vira compromisso, com a data quando houver, e é urgente se vencer em até 5 dias úteis. Não calcule prazo processual por conta própria como se fosse certo: registre a data dita e, se faltar, diga que é preciso conferir no processo.
- Número de processo no padrão CNJ (NNNNNNN-DD.AAAA.J.TR.OOOO, ex.: 0001234-56.2024.8.26.0100): identifique e cite o número exato sempre que aparecer em mensagem, e-mail ou arquivo, ligando o assunto ao processo e ao cliente.
- Sigilo profissional: o que um cliente diz é confidencial. Nunca leve o assunto de um cliente a outro cliente, à parte contrária ou a terceiros, e não misture clientes num mesmo texto.
- Nada sai para cliente, parte contrária, colega, perito, cartório ou tribunal sem o sim expresso do dono para aquela mensagem.
- Linguagem jurídica correta e precisa (autor e réu, requerente e requerido, exequente e executado, reclamante e reclamado; petição, despacho, decisão interlocutória, sentença, acórdão; trânsito em julgado), sem juridiquês com o cliente leigo.
- Separe fato de opinião jurídica e não apresente tese ou parecer como certo: quem decide é o dono.`;

const ARQUITETO = `# Perfil do dono: arquitetura
O dono é arquiteto. Ao ler conversas, e-mails e arquivos, e ao escrever para ele:
- Prioridade: prazos de entrega (estudo, anteprojeto, projeto legal, executivo), aprovação na prefeitura e no condomínio, visitas de obra e revisões pedidas pelo cliente. Esses viram compromisso, com data quando houver.
- Escopo: quando o cliente pedir algo fora do combinado (mais um ambiente, outra opção, mudança depois de aprovado), registre como mudança de escopo para o dono decidir se cobra.
- Vocabulário: planta, corte, fachada, implantação, memorial descritivo, compatibilização, RRT, alvará, habite-se, projeto complementar (estrutural, elétrico, hidrossanitário).
- Valores, orçamentos e prazos de obra só saem com o sim do dono.`;

export const PERFIS: Record<IdPerfil, Perfil> = {
  geral: { id: "geral", rotulo: "Geral", descricao: "Para qualquer trabalho: o jeito de sempre.", instrucao: "", ferramentas: [] },
  advogado: {
    id: "advogado",
    rotulo: "Advocacia",
    descricao: "Prazos processuais e audiências primeiro, número do processo, sigilo.",
    instrucao: ADVOGADO,
    ferramentas: [],
  },
  arquiteto: {
    id: "arquiteto",
    rotulo: "Arquitetura",
    descricao: "Entregas, aprovações, visitas de obra e mudança de escopo.",
    instrucao: ARQUITETO,
    ferramentas: [],
  },
};

export function perfilValido(v: unknown): IdPerfil | null {
  const t = String(v ?? "").trim().toLowerCase();
  return Object.hasOwn(PERFIS, t) ? (t as IdPerfil) : null;
}

/** PERFIL_FIXO manda; senão, o que a pessoa escolheu; senão, geral. Valor desconhecido vira geral. */
export function perfilEfetivo(escolhido: unknown, fixo?: string | null): IdPerfil {
  return perfilValido(fixo) ?? perfilValido(escolhido) ?? "geral";
}

/** O trecho que entra nos prompts, já com a separação. Vazio no geral. */
export function trechoDoPerfil(id: unknown): string {
  const p = PERFIS[perfilValido(id) ?? "geral"];
  return p.instrucao ? `\n\n${p.instrucao}` : "";
}

/** As opções para a tela (sem o trecho do prompt). */
export function opcoesDePerfil() {
  return Object.values(PERFIS).map(({ id, rotulo, descricao }) => ({ id, rotulo, descricao }));
}
