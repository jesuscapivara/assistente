import { redirect } from "next/navigation";
import { Casca, EmptyState, PageHeader } from "@/componentes/casca";
import { lerSessao } from "@/lib/sessao";

export const dynamic = "force-dynamic";

// Página nova do menu, ainda vazia: a casca e o lugar já existem.
export default async function PaginaPessoas() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Fpessoas");

  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }}>
      <div className="mx-auto max-w-2xl">
        <PageHeader titulo="Pessoas" descricao="Quem fala com você, o que cada um pediu e o que o Teo sabe de cada pessoa." />
        <EmptyState limao title="Em construção" hint="Esta tela chega nas próximas versões do Teo." />
      </div>
    </Casca>
  );
}
