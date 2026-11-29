import { redirect } from "next/navigation";
import { Casca } from "@/componentes/casca";
import { lerSessao } from "@/lib/sessao";
import { Email } from "./Email";

export const dynamic = "force-dynamic";

// E-mail no Teo: o agente lê e responde pelo conector dele; o Teo recebe uma cópia
// encaminhada das caixas que a pessoa quiser, só para avisar e lembrar.
export default async function PaginaEmail() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Femail");
  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }} titulo="E-mail">
      <div className="mx-auto max-w-4xl">
        <Email />
      </div>
    </Casca>
  );
}
