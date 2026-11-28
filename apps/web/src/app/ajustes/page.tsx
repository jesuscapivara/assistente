import { redirect } from "next/navigation";
import { Cabecalho } from "@/componentes/Cabecalho";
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
    <main className="mx-auto max-w-2xl p-6">
      <Cabecalho atual="ajustes" painel={conexoes.whatsapp.painel} />
      <h1 className="text-2xl font-semibold text-[var(--color-text-primary)]">Ajustes</h1>
      <p className="mt-1 mb-6 text-[var(--color-text-secondary)]">O que o Teo vigia, quem fura o silêncio, onde guardar arquivos e o que o seu agente fez.</p>
      {dados ? <Ajustes inicial={dados} /> : <p className="text-sm text-[var(--color-text-secondary)]">Conecte o WhatsApp primeiro.</p>}
    </main>
  );
}
