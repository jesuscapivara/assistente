import { redirect } from "next/navigation";
import Link from "next/link";
import { buttonVariants } from "ui/lib/button-variants";
import { Casca, PageHeader } from "@/componentes/casca";
import { lerApi, lerSessao } from "@/lib/sessao";
import type { Conexoes } from "@/lib/tipos";
import { Ajustes, type DadosAjustes } from "./Ajustes";

export const dynamic = "force-dynamic";

// O que antes só se ajustava conversando com o agente: quem o Teo vigia, quem é importante,
// onde vão os arquivos, o webhook e o que o agente fez.
export default async function PaginaAjustes() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Fajustes");
  const [conexoes, dados] = await Promise.all([lerApi<Conexoes>("/api/teo/conexoes"), lerApi<DadosAjustes>("/api/teo/ajustes")]);
  if (!conexoes) redirect("/inicio");

  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }}>
      <div className="mx-auto max-w-2xl">
        <PageHeader
          titulo="Ajustes"
          descricao="O que o Teo vigia, quem fura o silêncio, onde guardar arquivos e o que o seu agente fez."
          acoes={
            <Link href="/conexoes" className={buttonVariants({ variant: "secondary", size: "sm" })}>
              Conexões
            </Link>
          }
        />
        {dados ? <Ajustes inicial={dados} /> : <p className="text-sm text-[var(--color-text-secondary)]">Conecte o WhatsApp primeiro.</p>}
      </div>
    </Casca>
  );
}
