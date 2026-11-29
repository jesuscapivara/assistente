import { redirect } from "next/navigation";
import { Casca, PageHeader } from "@/componentes/casca";
import type { DadosAgora } from "@/lib/app";
import { lerApi, lerSessao } from "@/lib/sessao";
import type { Agentes, Conexoes } from "@/lib/tipos";
import { Agora } from "./Agora";
import { MARCA } from "@/lib/marca";

export const dynamic = "force-dynamic";

/**
 * "Agora": o que precisa de você, resolvido em um toque. É para onde a notificação de
 * aviso leva. Sem WhatsApp ou sem agente ligado, o lugar certo é o primeiro uso.
 */
export default async function Inicio() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Finicio");
  const [c, agentes] = await Promise.all([lerApi<Conexoes>("/api/teo/conexoes"), lerApi<Agentes>("/api/teo/agentes")]);
  if (c?.whatsapp.estado !== "conectado" || !agentes?.conexoes.length) redirect("/comecar");
  const dados = await lerApi<DadosAgora>("/api/teo/app/agora");
  const primeiroNome = sessao.user.name.trim().split(/\s+/)[0];

  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }}>
      <div className="mx-auto max-w-7xl">
        <PageHeader sobretitulo="Agora" titulo={`Oi, ${primeiroNome}.`} descricao={`Só o que precisa de você. O resto o ${MARCA.nome} acompanha e avisa.`} />
        {dados ? (
          <Agora d={dados} />
        ) : (
          <p className="text-sm text-[var(--color-text-secondary)]">O seu assistente não respondeu agora. Recarregue em instantes.</p>
        )}
      </div>
    </Casca>
  );
}
