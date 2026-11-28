import { redirect } from "next/navigation";
import { Cabecalho } from "@/componentes/Cabecalho";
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
    <main className="mx-auto max-w-2xl p-6">
      <Cabecalho atual="conexoes" painel={conexoes.whatsapp.painel} />
      <h1 className="text-2xl font-semibold text-[var(--color-text-primary)]">Conexões</h1>
      <p className="mt-1 mb-6 text-[var(--color-text-secondary)]">O que o Teo alcança. Você liga e desliga cada uma quando quiser.</p>

      <div className="flex flex-col gap-3">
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
            descricao="Gmail, Agenda, Drive, Docs, Planilhas, Apresentações, Contatos e Tarefas."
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
    </main>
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
