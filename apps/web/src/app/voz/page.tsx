import { redirect } from "next/navigation";
import { Casca, PageHeader } from "@/componentes/casca";
import { VozDoTeo } from "@/componentes/voz/VozDoTeo";
import { lerApi, lerSessao } from "@/lib/sessao";
import type { Conexoes } from "@/lib/tipos";
import { MARCA } from "@/lib/marca";

export const dynamic = "force-dynamic";

/** "Como o Teo fala com você", fora do passo a passo (entra por Ajustes). */
export default async function PaginaVoz() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Fvoz");
  const c = await lerApi<Conexoes>("/api/teo/conexoes");
  // A voz mora no espaço do assistente, que nasce com o WhatsApp.
  if (!c || c.whatsapp.estado === "novo") redirect("/comecar");

  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }} titulo={`Como o ${MARCA.nome} fala com você`}>
      <div className="mx-auto max-w-6xl">
        <PageHeader
          sobretitulo="Ajustes"
          titulo={`Como o ${MARCA.nome} fala com você`}
          descricao="Conte um pouco sobre você e escolha o jeito das respostas. O seu agente de IA passa a responder assim."
        />
        <VozDoTeo nomeSugerido={sessao.user.name.split(/\s+/)[0] ?? ""} />
      </div>
    </Casca>
  );
}
