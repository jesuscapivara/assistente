import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge } from "ui";
import { buttonVariants } from "ui/lib/button-variants";
import { AtualizarSozinho } from "@/componentes/AtualizarSozinho";
import { Casca, PageHeader } from "@/componentes/casca";
import { lerApi, lerSessao } from "@/lib/sessao";
import type { Agentes, Conexoes } from "@/lib/tipos";
import { ConexaoAgentes } from "./ConexaoAgentes";
import { ConexaoAvisos } from "./ConexaoAvisos";
import { ConexaoKoreos } from "./ConexaoKoreos";
import { ConexaoProvedor } from "./ConexaoProvedor";
import { ConexaoWhatsApp } from "./ConexaoWhatsApp";
import { ReceitasAgente } from "./ReceitasAgente";

export const dynamic = "force-dynamic";

const RESULTADO: Record<string, string> = {
  ok: "Conexão feita. O Teo já pode usar.",
  cancelado: "Você cancelou a autorização. Nada mudou.",
  erro: "Não deu certo agora. Tente de novo.",
};

interface Avisos {
  telegram: { ligado: boolean };
  push: { aparelhos: number };
  whatsapp: { ligado: boolean };
}

interface EntradaEmail {
  disponivel: boolean;
  caixas?: { endereco: string }[];
}

/**
 * Conectar: tudo o que liga o Teo às coisas da pessoa, numa tela (item próprio do menu desde
 * 29/11/2026; antes era "Conexões", um botão dentro de Ajustes, e quem não é do ramo não achava).
 * No topo, o que está ligado e o que falta, cada um levando à sua seção; em cada seção, uma
 * frase de para que serve antes do cartão. Atualiza sozinha (`AtualizarSozinho`).
 */
export default async function PaginaConexoes({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Fconexoes");
  const [conexoes, agentes, avisos, email, q] = await Promise.all([
    lerApi<Conexoes>("/api/teo/conexoes"),
    lerApi<Agentes>("/api/teo/agentes"),
    lerApi<Avisos>("/api/teo/avisos"),
    lerApi<EntradaEmail>("/api/teo/email-entrada"),
    searchParams,
  ]);
  if (!conexoes) redirect("/inicio");
  const pronto = conexoes.whatsapp.estado === "conectado" || conexoes.whatsapp.estado === "pareando";

  const caixas = email?.caixas?.length ?? 0;
  const resumo = [
    { id: "whatsapp", nome: "WhatsApp", ligado: conexoes.whatsapp.estado === "conectado", essencial: true },
    { id: "agente", nome: "Agente de IA", ligado: Boolean(agentes?.conexoes.length), essencial: true },
    { id: "avisos", nome: "Avisos no celular", ligado: Boolean(avisos && (avisos.telegram.ligado || avisos.push.aparelhos > 0 || avisos.whatsapp.ligado)) },
    { id: "apps", nome: "Agenda e arquivos", ligado: conexoes.google.ligado || conexoes.microsoft.ligado },
    { id: "email", nome: "E-mail", ligado: caixas > 0 },
  ];
  const faltam = resumo.filter((r) => !r.ligado).length;

  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }} titulo="Conectar">
      <AtualizarSozinho />
      <div className="mx-auto max-w-6xl">
        <PageHeader
          titulo="Conectar"
          descricao="Aqui você liga o Teo às suas coisas: o WhatsApp, o seu agente de IA, os avisos no celular, a agenda e o e-mail. Cada uma você liga e desliga quando quiser."
        />

        <nav aria-label="O que está ligado" className="mb-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {resumo.map((r) => (
            <a
              key={r.id}
              href={`#${r.id}`}
              className="flex flex-col gap-1.5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 hover:border-[var(--color-primary)]"
            >
              <span className="text-sm font-medium text-[var(--color-text-primary)]">{r.nome}</span>
              {r.ligado ? (
                <Badge variant="success">Ligado</Badge>
              ) : r.essencial ? (
                <Badge variant="warning">Falta ligar</Badge>
              ) : (
                <Badge>Não ligado</Badge>
              )}
            </a>
          ))}
        </nav>
        <p className="mb-2 text-caption text-[var(--color-text-secondary)]">
          {faltam === 0
            ? "Tudo ligado."
            : `Falta${faltam > 1 ? "m" : ""} ${faltam}. Toque num quadro para ir direto a ele. Esta tela se atualiza sozinha quando algo liga.`}
        </p>

        <div className="grid grid-cols-1 items-start gap-x-4 gap-y-3 lg:grid-cols-2 [&>*]:min-w-0">
          <Secao id="whatsapp" titulo="WhatsApp" para="É de onde o Teo lê as suas conversas. Sem ele, o resto não funciona.">
            <ConexaoWhatsApp inicial={conexoes.whatsapp} />
          </Secao>

          <Secao id="agente" titulo="Seu agente de IA" para="É onde você conversa com o Teo: pergunta o que precisa de você, pede resumos e rascunhos.">
            <ConexaoAgentes inicial={agentes ?? { endereco: "", conexoes: [] }} habilitado={pronto} />
            <ReceitasAgente />
          </Secao>

          <Secao id="avisos" titulo="Avisos no celular" para="Por onde o Teo te chama na hora certa. O WhatsApp não notifica mensagem sua para você mesmo.">
            <ConexaoAvisos habilitado={pronto} />
          </Secao>

          <Secao id="apps" titulo="Agenda, contatos e arquivos" para="Para o Teo saber das suas reuniões, achar horários livres e guardar arquivos.">
            <ConexaoProvedor
              provedor="google"
              nome="Google"
              descricao="Agenda com Meet, Contatos (só leitura) e uma pasta do Teo no Drive. Gmail, Docs e Planilhas ficam com o conector do seu agente."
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

          <Secao id="email" titulo="E-mail" para="Encaminhe uma cópia das suas caixas e o Teo avisa quando chega o que importa.">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
              <p className="m-0 text-sm text-[var(--color-text-secondary)]">
                {caixas
                  ? `${caixas} caixa${caixas > 1 ? "s" : ""} encaminhando para o Teo.`
                  : "Nenhuma caixa encaminhando ainda. Leva 2 minutos no Gmail, no Outlook ou no e-mail da empresa."}
              </p>
              <Link href="/email" className={buttonVariants({ variant: caixas ? "secondary" : "primary", size: "sm" })}>
                {caixas ? "Ver as caixas" : "Encaminhar o e-mail"}
              </Link>
            </div>
          </Secao>
        </div>
      </div>
    </Casca>
  );
}

function Secao({ id, titulo, para, children }: { id: string; titulo: string; para: string; children: React.ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-20 flex-col gap-3">
      <div className="mt-4">
        <h2 className="text-base font-medium text-[var(--color-text-primary)]">{titulo}</h2>
        <p className="text-sm text-[var(--color-text-secondary)]">{para}</p>
      </div>
      {children}
    </section>
  );
}
