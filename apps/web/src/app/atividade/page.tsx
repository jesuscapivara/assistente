import { redirect } from "next/navigation";
import { Casca, EmptyState, PageHeader } from "@/componentes/casca";
import { lerSessao } from "@/lib/sessao";

export const dynamic = "force-dynamic";

// Página nova do menu, ainda vazia: a casca e o lugar já existem.
export default async function PaginaAtividade() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Fatividade");

  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }}>
      <div className="mx-auto max-w-2xl">
        <PageHeader titulo="Atividade" descricao="O que o Teo leu, avisou e enviou, em ordem, para você conferir." />
        <EmptyState limao title="Em construção" hint="Esta tela chega nas próximas versões do Teo." />
      </div>
    </Casca>
  );
}
