/** O que uma conexão de agente pode fazer no Teo. A trava é no servidor; isto é o texto. */
export type Permissao = "ler" | "rascunhar" | "enviar";

export const PERMISSOES: { valor: Permissao; titulo: string; descricao: string }[] = [
  {
    valor: "enviar",
    titulo: "Ler, preparar e enviar",
    descricao: "O agente lê, prepara mensagens e envia o que você aprovar na conversa com ele.",
  },
  {
    valor: "rascunhar",
    titulo: "Ler e preparar",
    descricao: "O agente lê, organiza (pendências, vigias, pessoas importantes) e prepara mensagens. O envio fica com você, pelo ok no WhatsApp ou no Telegram.",
  },
  {
    valor: "ler",
    titulo: "Só ler",
    descricao: "O agente só consulta as conversas, as fichas e as pendências. Não muda nada.",
  },
];

export const rotuloDaPermissao = (p: string | undefined) => PERMISSOES.find((x) => x.valor === p)?.titulo ?? "Ler, preparar e enviar";
