import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, CalendarDays, Mail, Sparkles } from "lucide-react";
import { Badge } from "ui";
import { buttonVariants } from "ui/lib/button-variants";
import { AtualizarSozinho } from "@/componentes/AtualizarSozinho";
import { LadrilhoIcone, LogoMarca } from "@/componentes/marca/Logos";
import { Casca, PageHeader } from "@/componentes/casca";
import { lerAssinatura } from "@/lib/acesso";
import { lerApi, lerSessao } from "@/lib/sessao";
import type { Agentes, Conexoes, SituacaoWhatsApp } from "@/lib/tipos";
import { ConexaoAgentes } from "./ConexaoAgentes";
import { ConexaoAvisos } from "./ConexaoAvisos";
import { ConexaoKoreos } from "./ConexaoKoreos";
import { ConexaoProvedor } from "./ConexaoProvedor";
import { NumerosDoWhatsapp } from "./NumerosDoWhatsapp";
import { ReceitasAgente } from "./ReceitasAgente";

export const dynamic = "force-dynamic";

const RESULTADO: Record<string, string> = {
  ok: "Conexão feita. O Teo já pode usar.",
  cancelado: "Você cancelou a autorização. Nada mudou.",
  erro: "Não deu certo agora. Tente de novo.",
};

interface Avisos {
  grupo?: { ligado: boolean };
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
  const [conexoes, assistente, agentes, avisos, email, q] = await Promise.all([
    lerApi<Conexoes>("/api/teo/conexoes"),
    // Todos os WhatsApps da conta (Multi WhatsApp): um cartão por número.
    lerApi<SituacaoWhatsApp>("/api/teo/assistente"),
    lerApi<Agentes>("/api/teo/agentes"),
    lerApi<Avisos>("/api/teo/avisos"),
    lerApi<EntradaEmail>("/api/teo/email-entrada"),
    searchParams,
  ]);
  if (!conexoes) redirect("/inicio");
  // No Completo o Teo responde direto no grupo dele: o agente é opcional, não "falta ligar".
  const completo = (await lerAssinatura())?.plano === "completo";
  const pronto = conexoes.whatsapp.estado === "conectado" || conexoes.whatsapp.estado === "pareando";

  // Multi WhatsApp: agenda, arquivos e e-mail são de cada número (o do seletor no topo); avisos e
  // agente valem para a conta toda.
  const ligados = (assistente?.perfis ?? []).filter((p) => p.estado === "conectado" || p.estado === "pareando");
  const multi = ligados.length >= 2;
  const doNumero = multi ? (assistente?.perfis?.find((p) => p.id === assistente.perfil) ?? null) : null;
  const deQual = doNumero ? ` Vale para o WhatsApp ${doNumero.nome}: troque o número no topo para ligar o do outro.` : "";
  const daConta = multi ? " Vale para todos os seus WhatsApps." : "";
  const caixas = email?.caixas?.length ?? 0;
  const contasMs = conexoes.microsoft.contas?.filter((c) => c.escopos.some((e) => /(^|\/)Mail\./.test(e))).length ?? 0;
  const resumo = [
    { id: "whatsapp", nome: "WhatsApp", ligado: conexoes.whatsapp.estado === "conectado", essencial: true, visual: <LogoMarca marca="whatsapp" /> },
    { id: "agente", nome: "Agente de IA", ligado: Boolean(agentes?.conexoes.length), essencial: !completo, visual: <LadrilhoIcone icone={Sparkles} tom="acento" /> },
    {
      id: "avisos",
      nome: "Avisos no celular",
      ligado: Boolean(avisos && (avisos.grupo?.ligado || avisos.telegram.ligado || avisos.push.aparelhos > 0 || avisos.whatsapp.ligado)),
      visual: <LadrilhoIcone icone={Bell} tom="alerta" />,
    },
    { id: "apps", nome: "Agenda e arquivos", ligado: conexoes.google.ligado || conexoes.microsoft.ligado, visual: <LadrilhoIcone icone={CalendarDays} tom="info" /> },
    { id: "email", nome: "E-mail", ligado: caixas > 0 || contasMs > 0, visual: <LadrilhoIcone icone={Mail} tom="ok" /> },
  ];
  const faltam = resumo.filter((r) => !r.ligado && r.essencial).length;
  const opcionais = resumo.filter((r) => !r.ligado && !r.essencial).length;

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
              className="flex flex-col gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 shadow-[var(--shadow-sm)] transition-colors hover:border-[var(--color-primary)]"
            >
              {r.visual}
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
            ? opcionais === 0
              ? "Tudo ligado."
              : `O essencial está ligado. ${opcionais} opcional${opcionais > 1 ? "is" : ""} para quando quiser: toque num quadro para ir direto a ele.`
            : `Falta${faltam > 1 ? "m" : ""} ${faltam} essencia${faltam > 1 ? "is" : "l"}. Toque num quadro para ir direto a ele. Esta tela se atualiza sozinha quando algo liga.`}
        </p>

        <div className="grid grid-cols-1 items-start gap-x-4 gap-y-3 lg:grid-cols-2 [&>*]:min-w-0">
          <Secao id="whatsapp" visual={<LogoMarca marca="whatsapp" tamanho="sm" />} titulo="WhatsApp" para="É de onde o Teo lê as suas conversas. Sem ele, o resto não funciona.">
            <NumerosDoWhatsapp inicial={conexoes.whatsapp} assistente={assistente} />
          </Secao>

          <Secao id="agente" visual={<LadrilhoIcone icone={Sparkles} tom="acento" tamanho="sm" />} titulo={completo ? "Agente de IA (opcional)" : "Seu agente de IA"} para={(completo ? "No Completo você conversa com o Teo no grupo dele. Ligue um agente se quiser usar o Teo também no Claude ou no ChatGPT." : "É onde você conversa com o Teo: pergunta o que precisa de você, pede resumos e rascunhos.") + daConta}>
            <ConexaoAgentes inicial={agentes ?? { endereco: "", conexoes: [] }} habilitado={pronto} completo={completo} />
            <ReceitasAgente />
          </Secao>

          <Secao id="avisos" visual={<LadrilhoIcone icone={Bell} tom="alerta" tamanho="sm" />} titulo="Avisos no celular" para={`Por onde o Teo te chama na hora certa. O WhatsApp não notifica mensagem sua para você mesmo.${daConta}`}>
            <ConexaoAvisos habilitado={pronto} />
          </Secao>

          <Secao id="apps" visual={<LadrilhoIcone icone={CalendarDays} tom="info" tamanho="sm" />} titulo="Agenda, contatos e arquivos" para={`Para o Teo saber das suas reuniões, achar horários livres e guardar arquivos.${deQual}`}>
            <ConexaoProvedor
              provedor="google"
              nome="Google"
              descricao="As suas agendas (a principal e as compartilhadas que você indicar), com Meet, Contatos (só leitura) e uma pasta do Teo no Drive. Gmail, Docs e Planilhas ficam com o conector do seu agente."
              politica={{ href: "/privacidade#google", texto: "Como o Teo usa os dados do Google (política de privacidade)" }}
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

          <Secao
            id="email"
            visual={<LadrilhoIcone icone={Mail} tom="ok" tamanho="sm" />}
            titulo="E-mail"
            para={`O Outlook ligado acima o Teo lê sozinho. Gmail, e-mail da empresa e de outros provedores chegam por encaminhamento.${deQual}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
              <span className="flex min-w-0 items-center gap-3">
                <span className="flex -space-x-2">
                  <LogoMarca marca="gmail" tamanho="sm" className="ring-2 ring-[var(--color-surface)]" />
                  <LogoMarca marca="microsoft" tamanho="sm" className="ring-2 ring-[var(--color-surface)]" />
                  <LadrilhoIcone icone={Mail} tom="neutro" tamanho="sm" className="ring-2 ring-[var(--color-surface)]" />
                </span>
                <span className="text-sm text-[var(--color-text-secondary)]">
                  {caixas || contasMs
                    ? [contasMs && `${contasMs} Outlook lido${contasMs > 1 ? "s" : ""} direto`, caixas && `${caixas} caixa${caixas > 1 ? "s" : ""} por encaminhamento`].filter(Boolean).join(" · ")
                    : "Nenhuma caixa ainda. Leva 2 minutos."}
                </span>
              </span>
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

function Secao({ id, visual, titulo, para, children }: { id: string; visual: React.ReactNode; titulo: string; para: string; children: React.ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-20 flex-col gap-3">
      <div className="mt-4 flex items-start gap-3">
        {visual}
        <div className="min-w-0">
          <h2 className="text-base font-medium text-[var(--color-text-primary)]">{titulo}</h2>
          <p className="text-sm text-[var(--color-text-secondary)]">{para}</p>
        </div>
      </div>
      {children}
    </section>
  );
}
