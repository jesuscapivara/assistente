import Link from "next/link";
import { SeloDoPerfil } from "@/componentes/perfis/SeloDoPerfil";
import { redirect } from "next/navigation";
import { Badge } from "ui";
import { Casca, EmptyState, PageHeader, Panel, PanelBody, PanelHeader, PanelSubtitle, PanelTitle } from "@/componentes/casca";
import { AssineParaLigar, SemResposta } from "@/componentes/cobranca/AssineParaLigar";
import { lerAssinatura, precisaAssinar } from "@/lib/acesso";
import { horario, type DadosAtividade } from "@/lib/app";
import { lerApi, lerSessao } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const CAMINHO: Record<string, { rotulo: string; dica: string }> = {
  "seu ok": { rotulo: "seu ok", dica: "você aprovou" },
  agente: { rotulo: "seu agente", dica: "pelo agente de IA, depois do seu sim na conversa com ele" },
  autonomia: { rotulo: "autonomia", dica: "sozinho, pela autonomia que você deu a esse contato" },
  canal: { rotulo: "canal", dica: "publicado no seu canal" },
};

/** Nome legível das ferramentas que mudam algo (as de leitura não aparecem). */
const FERRAMENTA: Record<string, string> = {
  preparar_mensagem: "Preparou uma mensagem",
  enviar_rascunho: "Enviou uma mensagem",
  criar_grupo: "Criou um grupo",
  vigiar_conversa: "Pediu para vigiar uma conversa",
  vigiar_email: "Pediu para vigiar um e-mail",
  parar_vigia: "Parou um vigia",
  definir_importancia: "Mudou a importância de alguém",
  registrar_compromisso: "Anotou um compromisso",
  concluir_compromisso: "Fechou um compromisso",
  anotar_aguardando: "Anotou o que você espera de alguém",
  definir_cadencia: "Mudou a frequência de contato",
  configurar_webhook: "Mudou o webhook",
  salvar_arquivo: "Salvou um arquivo na nuvem",
  anexar_arquivo: "Preparou um arquivo para enviar",
  link_para_enviar_arquivo: "Gerou um link de envio de arquivo",
  definir_pastas_arquivos: "Mudou as pastas de arquivo",
  acompanhar_grupo: "Mudou o acompanhamento de um grupo",
  marcar_promocao: "Marcou um grupo de promoção",
  adicionar_interesse: "Anotou um interesse de compra",
  remover_interesse: "Apagou um interesse de compra",
};

/**
 * Atividade: tudo o que saiu em nome do dono e o que o agente fez pelo Teo. É o que faz
 * alguém confiar num assistente que mexe no WhatsApp dele.
 */
export default async function PaginaAtividade() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Fatividade");
  const d = await lerApi<DadosAtividade>("/api/teo/app/atividade");

  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }}>
      <div className="mx-auto max-w-6xl">
        <PageHeader titulo="Atividade" descricao="Tudo o que saiu em seu nome, por onde saiu, e o que o seu agente fez pelo Teo." />
        {!d ? (
          precisaAssinar(await lerAssinatura()) ? (
            <AssineParaLigar />
          ) : (
            <SemResposta />
          )
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] [&>*]:min-w-0">
            <Panel padding="none">
              <PanelHeader className="px-4 pt-4">
                <div>
                  <PanelTitle>Mensagens enviadas</PanelTitle>
                  <PanelSubtitle>As mais novas primeiro.</PanelSubtitle>
                </div>
              </PanelHeader>
              <PanelBody>
                {d.enviados.length ? (
                  <ul className="divide-y divide-[var(--color-border)]">
                    {/* No modo "Todos", os números chegam um depois do outro: a tela ordena pela hora. */}
                    {[...d.enviados].sort((a, b) => b.quando.localeCompare(a.quando)).map((e) => (
                      <li key={`${e.perfil ?? ""}${e.id}`} className="flex flex-col gap-1 px-4 py-3">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="flex min-w-0 items-center gap-2">
                            <Link href={`/pessoas/${encodeURIComponent(e.jid)}${e.perfil ? `?perfil=${e.perfil}` : ""}`} className="truncate text-sm font-medium text-[var(--color-text-primary)] hover:underline">
                              {e.nome}
                            </Link>
                            <SeloDoPerfil letra={e.perfil_letra} nome={e.perfil_nome} cor={e.perfil_cor} soLetra />
                          </span>
                          <span className="shrink-0 text-caption text-[var(--color-text-secondary)]">{horario(e.quando)}</span>
                        </div>
                        <p className="line-clamp-3 text-sm text-[var(--color-text-secondary)]">{e.texto}</p>
                        <span title={CAMINHO[e.caminho]?.dica}>
                          <Badge variant={e.caminho === "autonomia" ? "warning" : "neutral"}>{CAMINHO[e.caminho]?.rotulo ?? e.caminho}</Badge>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="p-4">
                    <EmptyState title="Nada enviado ainda." hint="Quando o Teo mandar algo em seu nome, aparece aqui." />
                  </div>
                )}
              </PanelBody>
            </Panel>

            <Panel padding="none">
              <PanelHeader className="px-4 pt-4">
                <div>
                  <PanelTitle>O que o seu agente fez</PanelTitle>
                  <PanelSubtitle>Só o que muda algo; as consultas não aparecem. Últimos 90 dias.</PanelSubtitle>
                </div>
              </PanelHeader>
              <PanelBody>
                {d.acoes.length ? (
                  <ul className="divide-y divide-[var(--color-border)]">
                    {[...d.acoes].sort((a, b) => b.criado_em.localeCompare(a.criado_em)).map((a, i) => (
                      <li key={i} className="flex items-baseline justify-between gap-3 px-4 py-2.5 text-sm">
                        <span className="min-w-0">
                          <span className="text-[var(--color-text-primary)]">{FERRAMENTA[a.ferramenta] ?? a.ferramenta}</span>{" "}
                          <SeloDoPerfil letra={a.perfil_letra} nome={a.perfil_nome} cor={a.perfil_cor} soLetra className="align-middle" />
                          {a.ok ? null : <span className="text-[var(--color-text-secondary)]"> (não deu certo)</span>}
                          <span className="block truncate text-caption text-[var(--color-text-secondary)]">{a.resumo}</span>
                        </span>
                        <span className="shrink-0 text-caption text-[var(--color-text-secondary)]">{horario(a.criado_em)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="p-4">
                    <EmptyState title="Nada ainda." hint="Quando o seu agente mudar algo ou enviar pelo Teo, aparece aqui." />
                  </div>
                )}
              </PanelBody>
            </Panel>
          </div>
        )}
      </div>
    </Casca>
  );
}
