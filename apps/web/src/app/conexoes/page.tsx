import { redirect } from "next/navigation";
import { AtualizarSozinho } from "@/componentes/AtualizarSozinho";
import { Casca, PageHeader } from "@/componentes/casca";
import { lerApi, lerSessao } from "@/lib/sessao";
import type { Agentes, Conexoes } from "@/lib/tipos";
import { ConexaoAgentes } from "./ConexaoAgentes";
import { ConexaoKoreos } from "./ConexaoKoreos";
import { ConexaoProvedor } from "./ConexaoProvedor";
import { ConexaoWhatsApp } from "./ConexaoWhatsApp";
import { ReceitasAgente } from "./ReceitasAgente";
import { ConexaoAvisos } from "./ConexaoAvisos";

export const dynamic = "force-dynamic";

const RESULTADO: Record<string, string> = {
  ok: "Conexão feita. O Teo já pode usar.",
  cancelado: "Você cancelou a autorização. Nada mudou.",
  erro: "Não deu certo agora. Tente de novo.",
};

// Tudo o que liga o Teo a outros serviços, numa tela só.
export default async function PaginaConexoes({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Fconexoes");
  const [conexoes, agentes, q] = await Promise.all([lerApi<Conexoes>("/api/teo/conexoes"), lerApi<Agentes>("/api/teo/agentes"), searchParams]);
  if (!conexoes) redirect("/inicio");
  const pronto = conexoes.whatsapp.estado === "conectado" || conexoes.whatsapp.estado === "pareando";

  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }} titulo="Ajustes · Conexões">
      <AtualizarSozinho />
      <div className="mx-auto max-w-6xl">
      <PageHeader sobretitulo="Ajustes" titulo="Conexões" descricao="O que o Teo alcança. Você liga e desliga cada uma quando quiser." />

      <div className="grid grid-cols-1 items-start gap-x-4 gap-y-3 lg:grid-cols-2 [&>*]:min-w-0">
        <Secao titulo="WhatsApp">
          <ConexaoWhatsApp inicial={conexoes.whatsapp} />
        </Secao>

        <Secao titulo="Avisos">
          <ConexaoAvisos habilitado={pronto} />
        </Secao>

        <Secao titulo="Agentes de IA">
          <ConexaoAgentes inicial={agentes ?? { endereco: "", conexoes: [] }} habilitado={pronto} />
          <ReceitasAgente />
        </Secao>

        <Secao titulo="Aplicativos">
          <ConexaoProvedor
            provedor="google"
            nome="Google"
            descricao="Agenda com Meet, Contatos (só leitura) e uma pasta do Teo no Drive. Gmail, Docs e Planilhas são com o conector do seu agente; o aviso de e-mail é pelo encaminhamento, em E-mail."
            situacao={conexoes.google}
            habilitado={pronto}
            aviso={RESULTADO[q.google ?? ""]}
          />
          <ConexaoProvedor
            provedor="microsoft"
            nome="Microsoft"
            descricao="Outlook (e-mail e agenda), Contatos, OneDrive e To Do."
            situacao={conexoes.microsoft}
            habilitado={pronto}
            aviso={RESULTADO[q.microsoft ?? ""]}
          />
          <ConexaoKoreos ligado={conexoes.koreos.ligado} habilitado={pronto} />
        </Secao>
      </div>
      </div>
    </Casca>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="mt-4 text-caption uppercase tracking-[.08em] text-[var(--color-text-secondary)]">{titulo}</h2>
      {children}
    </section>
  );
}
