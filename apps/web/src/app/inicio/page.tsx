import { redirect } from "next/navigation";
import { Casca, PageHeader } from "@/componentes/casca";
import { AssineParaLigar, SemResposta } from "@/componentes/cobranca/AssineParaLigar";
import { lerAssinatura, precisaAssinar } from "@/lib/acesso";
import type { DadosAgora } from "@/lib/app";
import { lerApi, lerSessao } from "@/lib/sessao";
import type { Agentes, SituacaoWhatsApp } from "@/lib/tipos";
import { Agora } from "./Agora";

export const dynamic = "force-dynamic";

/**
 * "Agora": o que precisa de você, resolvido em um toque. É para onde a notificação de
 * aviso leva. Sem WhatsApp, ou sem agente fora do Completo, o lugar certo é o primeiro uso.
 */
export default async function Inicio() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Finicio");
  const [w, agentes, assinatura] = await Promise.all([
    lerApi<SituacaoWhatsApp>("/api/teo/assistente"),
    lerApi<Agentes>("/api/teo/agentes"),
    lerAssinatura(),
  ]);
  // No Completo o agente é opcional (o Teo responde no grupo dele): exigir aqui fazia laço com o Começar.
  const completo = assinatura?.plano === "completo";
  // Multi WhatsApp: basta um número conectado (o escolhido pode estar pareando).
  const algumConectado = w?.perfis ? w.perfis.some((p) => p.estado === "conectado") : w?.estado === "conectado";
  if (!algumConectado || (!completo && !agentes?.conexoes.length)) redirect("/comecar");
  const dados = await lerApi<DadosAgora>("/api/teo/app/agora");
  const primeiroNome = sessao.user.name.trim().split(/\s+/)[0];

  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }}>
      <div className="mx-auto max-w-7xl">
        <PageHeader sobretitulo="Agora" titulo={`Oi, ${primeiroNome}.`} descricao="Só o que precisa de você. O resto o Teo acompanha e avisa." />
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
