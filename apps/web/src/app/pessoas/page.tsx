import Link from "next/link";
import { SeloDoPerfil } from "@/componentes/perfis/SeloDoPerfil";
import { redirect } from "next/navigation";
import { Badge } from "ui";
import { Casca, EmptyState, PageHeader, Panel, PanelBody } from "@/componentes/casca";
import { AssineParaLigar, SemResposta } from "@/componentes/cobranca/AssineParaLigar";
import { lerAssinatura, precisaAssinar } from "@/lib/acesso";
import { haQuanto, type LinhaPessoa } from "@/lib/app";
import { lerApi, lerSessao } from "@/lib/sessao";
import { Busca } from "./Busca";

export const dynamic = "force-dynamic";

const FILTROS: [string, string][] = [
  ["todas", "Todas"],
  ["importantes", "Importantes"],
  ["clientes", "Clientes"],
  ["esperando", "Esperando você"],
  ["autonomia", "Com autonomia"],
  ["silenciadas", "Silenciadas"],
];

/**
 * Pessoas: o que o Teo sabe de cada um, para conferir e corrigir. É a parte de confiança:
 * se ele entendeu errado quem é alguém, é aqui que se acerta.
 */
export default async function PaginaPessoas({ searchParams }: { searchParams: Promise<{ busca?: string; filtro?: string }> }) {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Fpessoas");
  const q = await searchParams;
  const filtro = FILTROS.some(([v]) => v === q.filtro) ? q.filtro! : "todas";
  const lista = await lerApi<LinhaPessoa[]>(`/api/teo/app/pessoas?${new URLSearchParams({ filtro, busca: q.busca ?? "" })}`);

  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }}>
      <div className="mx-auto max-w-6xl">
        <PageHeader titulo="Pessoas" descricao="O que o Teo sabe de cada um. Abra para corrigir, marcar como importante ou ajustar a autonomia." />
        <div className="mb-4 flex flex-col gap-3">
          <Busca inicial={q.busca ?? ""} filtro={filtro} />
          <div className="flex flex-wrap gap-1.5">
            {FILTROS.map(([v, rotulo]) => (
              <Link
                key={v}
                href={`/pessoas?${new URLSearchParams({ filtro: v, ...(q.busca ? { busca: q.busca } : {}) })}`}
                className={`rounded-full border px-3 py-1 text-sm ${v === filtro ? "border-[var(--color-text-primary)] bg-[var(--color-surface-hover)] text-[var(--color-text-primary)]" : "border-[var(--color-border)] text-[var(--color-text-secondary)]"}`}
              >
                {rotulo}
              </Link>
            ))}
          </div>
        </div>

        {!lista ? (
          precisaAssinar(await lerAssinatura()) ? (
            <AssineParaLigar />
          ) : (
            <SemResposta />
          )
        ) :!lista.length ? (
          <EmptyState limao title="Ninguém aqui." hint={q.busca ? "Nada com esse nome ou assunto." : "Ninguém nesse filtro ainda."} />
        ) : (
          <Panel padding="none">
            <PanelBody>
              <ul className="divide-y divide-[var(--color-border)]">
                {lista.map((p) => (
                  <li key={`${p.perfil ?? ""}${p.jid}`}>
                    <Link href={`/pessoas/${encodeURIComponent(p.jid)}${p.perfil ? `?perfil=${p.perfil}` : ""}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--color-surface-hover)]">
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-[var(--color-text-primary)]">{p.nome}</span>
                          <SeloDoPerfil letra={p.perfil_letra} nome={p.perfil_nome} cor={p.perfil_cor} soLetra />
                          {p.importancia === "importante" ? <Badge variant="success">importante</Badge> : null}
                          {p.importancia === "silenciar" ? <Badge>silenciada</Badge> : null}
                          {p.espera_resposta ? <Badge variant="warning">espera você</Badge> : null}
                        </span>
                        <span className="block truncate text-caption text-[var(--color-text-secondary)]">
                          {[p.relacao, p.resumo].filter(Boolean).join(" · ") || "sem ficha ainda"}
                        </span>
                      </span>
                      <span className="shrink-0 text-caption text-[var(--color-text-secondary)]">{haQuanto(p.ultima)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </PanelBody>
          </Panel>
        )}
      </div>
    </Casca>
  );
}
