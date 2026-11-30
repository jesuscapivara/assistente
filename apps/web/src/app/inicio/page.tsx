import { redirect } from "next/navigation";
import { Casca, PageHeader } from "@/componentes/casca";
import { AssineParaLigar, SemResposta } from "@/componentes/cobranca/AssineParaLigar";
import { lerAssinatura, precisaAssinar } from "@/lib/acesso";
import type { DadosAgora } from "@/lib/app";
import { lerApi, lerSessao } from "@/lib/sessao";
import type { Agentes, Conexoes } from "@/lib/tipos";
import { Agora } from "./Agora";
import { MARCA } from "@/lib/marca";

export const dynamic = "force-dynamic";

/**
 * "Agora": o que precisa de você, resolvido em um toque. É para onde a notificação de
 * aviso leva. Sem WhatsApp, ou sem agente fora do Completo, o lugar certo é o primeiro uso.
 */
export default async function Inicio() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Finicio");
  const [c, agentes, assinatura] = await Promise.all([
    lerApi<Conexoes>("/api/teo/conexoes"),
    lerApi<Agentes>("/api/teo/agentes"),
    lerAssinatura(),
  ]);
  // No Completo o agente é opcional (o Teo responde no grupo dele): exigir aqui fazia laço com o Começar.
  const completo = assinatura?.plano === "completo";
  if (c?.whatsapp.estado !== "conectado" || (!completo && !agentes?.conexoes.length)) redirect("/comecar");
  const dados = await lerApi<DadosAgora>("/api/teo/app/agora");
  const primeiroNome = sessao.user.name.trim().split(/\s+/)[0];

  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }}>
      <div className="mx-auto max-w-7xl">
        <PageHeader sobretitulo="Agora" titulo={`Oi, ${primeiroNome}.`} descricao={`Só o que precisa de você. O resto o ${MARCA.nome} acompanha e avisa.`} />
        {dados ? (
          <Agora d={dados} />
        ) : precisaAssinar(assinatura) ? (
          <AssineParaLigar />
        ) : (
          <SemResposta />
        )}
      </div>
    </Casca>
  );
}
