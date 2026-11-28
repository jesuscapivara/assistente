import { Card, CardBody, CardHeader, CardSubtitle, CardTitle } from "ui";

/**
 * O Teo não acorda o agente da pessoa (o MCP só responde quando ela abre a conversa). Os
 * grandes têm tarefa agendada (ChatGPT Tarefas, Claude, Gemini): estas receitas usam isso.
 * O texto é para copiar no agendador do agente; o Teo continua avisando sozinho pelo WhatsApp.
 */
const RECEITAS: { titulo: string; quando: string; texto: string }[] = [
  {
    titulo: "Resumo da manhã",
    quando: "todo dia, 7h",
    texto:
      "Use o Teo: chame resumo_do_dia, sem_resposta_do_dono (só importantes) e aguardando_resposta. Me diga em 5 linhas o que precisa de mim hoje e sugira as respostas mais urgentes, sem enviar nada.",
  },
  {
    titulo: "Fechar o dia",
    quando: "todo dia, 18h",
    texto:
      "Use o Teo: chame pendencias e sugestoes_de_agenda. Liste o que ficou aberto hoje, os combinados com horário que ainda não estão na agenda e o que eu prometi para amanhã.",
  },
  {
    titulo: "Quem esfriou",
    quando: "toda segunda, 9h",
    texto:
      "Use o Teo: chame quem_esfriou e novidades_de_contatos. Para as 3 pessoas mais importantes, leia a conversa (contexto_de) e prepare uma mensagem de retomada no meu tom, como rascunho, sem enviar.",
  },
  {
    titulo: "Revisão da semana",
    quando: "toda sexta, 17h",
    texto: "Use o Teo: chame padroes_da_semana e aguardando_resposta. Me mostre o que travou, quem está demorando e o que cobrar na semana que vem.",
  },
];

export function ReceitasAgente() {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Receitas para o seu agente</CardTitle>
          <CardSubtitle>
            Copie no agendador de tarefas do seu agente (no ChatGPT, Tarefas; no Claude e no Gemini, tarefas agendadas). Ele consulta o Teo no
            horário e te responde. Os avisos na hora (resposta, pessoa importante, golpe) o Teo já manda sozinho.
          </CardSubtitle>
        </div>
      </CardHeader>
      <CardBody>
        <div className="flex flex-col gap-3">
          {RECEITAS.map((r) => (
            <div key={r.titulo} className="rounded-lg border border-[var(--color-border)] px-3 py-2">
              <p className="text-sm font-medium text-[var(--color-text-primary)]">
                {r.titulo} <span className="font-normal text-[var(--color-text-secondary)]">· {r.quando}</span>
              </p>
              <p className="mt-1 text-sm text-[var(--color-text-secondary)] select-all">{r.texto}</p>
            </div>
          ))}
          <p className="text-caption text-[var(--color-text-secondary)]">
            Para automação (n8n, Make, um robô seu): peça ao agente &quot;configure o webhook do Teo para este endereço&quot;. O Teo envia cada
            evento assinado.
          </p>
        </div>
      </CardBody>
    </Card>
  );
}
