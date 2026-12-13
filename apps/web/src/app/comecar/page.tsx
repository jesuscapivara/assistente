import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonVariants } from "ui/lib/button-variants";
import { Bell, BriefcaseBusiness, CalendarDays, CreditCard, GraduationCap, MessageCircleHeart, Sparkles } from "lucide-react";
import { lerAssinatura, precisaAssinar } from "@/lib/acesso";
import { Assinatura } from "../inicio/Assinatura";
import { AtualizarSozinho } from "@/componentes/AtualizarSozinho";
import { LadrilhoIcone, LogoMarca } from "@/componentes/marca/Logos";
import { Aviso } from "@/componentes/TelaDeAcesso";
import { Casca, PageHeader, Panel, PanelBody } from "@/componentes/casca";
import type { Numeros } from "@/lib/app";
import { lerApi, lerSessao } from "@/lib/sessao";
import type { Agentes, Conexoes } from "@/lib/tipos";
import { ConexaoAgentes } from "../conexoes/ConexaoAgentes";
import { ConexaoAvisos } from "../conexoes/ConexaoAvisos";
import { ConexaoProvedor } from "../conexoes/ConexaoProvedor";
import { ConexaoWhatsApp } from "../conexoes/ConexaoWhatsApp";
import { VozDoTeo } from "@/componentes/voz/VozDoTeo";
import { EscolhaDoPerfil, type DadosPerfil } from "@/componentes/perfil/EscolhaDoPerfil";
import { MARCA } from "@/lib/marca";
import { EstudoDoTeo, type Estudo } from "./EstudoDoTeo";
import { ConfirmarEmail } from "@/componentes/entrada/ConfirmarEmail";

export const dynamic = "force-dynamic";

interface Avisos {
  grupo?: { ligado: boolean };
  telegram: { ligado: boolean };
  push: { aparelhos: number };
  whatsapp: { ligado: boolean };
}

const RESULTADO: Record<string, string> = {
  ok: `Conexão feita. O ${MARCA.nome} já pode usar.`,
  cancelado: "Você cancelou a autorização. Nada mudou.",
  erro: "Não deu certo agora. Tente de novo.",
};

/**
 * Primeiro uso, como um passo a passo (Lucas, 29/11/2026: "a parte do onboarding tá confusa").
 * Um passo aberto por vez, na ordem que importa: WhatsApp e agente são obrigatórios, avisos e
 * agenda opcionais. Os feitos viram uma linha com o que ficou ligado; os que dependem de um
 * anterior ficam travados até a vez deles. A página se atualiza sozinha (`AtualizarSozinho`):
 * o celular, o agente e o Telegram ligam fora desta aba, e o passo seguinte abre sozinho.
 */
export default async function Comecar({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Fcomecar");
  const [c, agentes, avisos, perfil, q, assinatura] = await Promise.all([
    lerApi<Conexoes>("/api/teo/conexoes"),
    lerApi<Agentes>("/api/teo/agentes"),
    lerApi<Avisos>("/api/teo/avisos"),
    lerApi<DadosPerfil>("/api/teo/perfil"),
    searchParams,
    lerAssinatura(),
  ]);
  // No Completo o cérebro é do Teo: o agente vira opcional e a conversa é no grupo do Teo.
  const completo = assinatura?.plano === "completo";
  // Sem pagamento o assistente fica parado e os outros passos não andam: assinar vem primeiro.
  const semAcesso = precisaAssinar(assinatura);
  // Solo e Duo: o Teo estuda 3 conversas escolhidas e o agente da pessoa estuda o resto (estudo.ts).
  const estudo = !completo && c?.whatsapp.estado === "conectado" ? await lerApi<Estudo>("/api/teo/app/estudo") : null;
  const estudou = Boolean(estudo?.escolhidas.some((e) => e.estudada));
  if (!c) redirect("/entrar?volta=%2Fcomecar");

  const whatsapp = c.whatsapp.estado === "conectado";
  const agente = Boolean(agentes?.conexoes.length);
  const avisa = Boolean(avisos && (avisos.grupo?.ligado || avisos.telegram.ligado || avisos.push.aparelhos > 0 || avisos.whatsapp.ligado));
  const agenda = c.google.ligado || c.microsoft.ligado;
  const numeros = whatsapp ? await lerApi<Numeros>("/api/teo/app/numeros") : null;
  // A voz mora no espaço do assistente, que nasce com o WhatsApp.
  const voz = c.whatsapp.estado !== "novo" ? await lerApi<{ tom: string; tamanho: string; atualizado_em: string | null }>("/api/teo/voz") : null;
  const conhece = Boolean(voz?.atualizado_em);
  const NOME_TOM: Record<string, string> = { direto: "direto", amigavel: "amigável", formal: "formal", descontraido: "descontraído" };
  const NOME_TAMANHO: Record<string, string> = { curto: "respostas curtas", medio: "respostas médias", detalhado: "respostas detalhadas" };
  // "Pronto" é ter feito todos os obrigatórios: assinatura, WhatsApp e, no Solo e no Duo, agente e estudo.
  const pronto = !semAcesso && whatsapp && (completo || (agente && estudou));
  // Passo da profissão: só quando a instância deixa escolher (sem PERFIL_FIXO).
  const comPerfil = Boolean(perfil && !perfil.fixo);
  const rotuloPerfil = perfil?.opcoes.find((o) => o.id === perfil.perfil)?.rotulo ?? "";

  const canais = avisos
    ? [avisos.grupo?.ligado && `grupo do ${MARCA.nome} no WhatsApp`, avisos.telegram.ligado && "Telegram", avisos.push.aparelhos > 0 && "notificação no celular", avisos.whatsapp.ligado && `WhatsApp do ${MARCA.koreos ? "KoreOS" : MARCA.nome}`].filter(Boolean).join(", ")
    : "";
  const passos: { chave: string; feito: boolean; resumo: string; exigido?: boolean }[] = [
    ...(semAcesso ? [{ chave: "assinatura", feito: false, resumo: "", exigido: true }] : []),
    { chave: "whatsapp", exigido: true, feito: whatsapp, resumo: whatsapp ? `Conectado, número terminado em ${c.whatsapp.numero?.slice(-4) ?? ""}` : "" },
    {
      chave: "agente",
      exigido: !completo,
      feito: agente,
      resumo: agente
        ? `${agentes!.conexoes.map((x) => x.rotulo).join(", ")} ligado${agentes!.conexoes.length > 1 ? "s" : ""}`
        : completo
          ? `Opcional no Completo: o ${MARCA.nome} responde direto no grupo dele`
          : "",
    },
    ...(comPerfil ? [{ chave: "perfil", feito: Boolean(perfil?.escolhido), resumo: perfil?.escolhido ? `Perfil: ${rotuloPerfil}` : "" }] : []),
    ...(completo
      ? []
      : [
          {
            chave: "estudo",
            exigido: true,
            feito: estudou,
            resumo: estudo ? `${estudo.escolhidas.length} escolhidas pelo ${MARCA.nome}; ${estudo.estudadas} de ${estudo.conversas} conversas estudadas` : "",
          },
        ]),
    { chave: "voz", feito: conhece, resumo: conhece && voz ? `Tom ${NOME_TOM[voz.tom] ?? voz.tom}, ${NOME_TAMANHO[voz.tamanho] ?? ""}` : "" },
    { chave: "avisos", feito: avisa, resumo: avisa ? `Chegam por ${canais}` : "" },
    {
      chave: "agenda",
      feito: agenda,
      resumo: [c.google.ligado && `Google${c.google.conta ? ` (${c.google.conta})` : ""}`, c.microsoft.ligado && "Microsoft"].filter(Boolean).join(" e "),
    },
  ];
  const resumoDe = (chave: string) => passos.find((p) => p.chave === chave)?.resumo ?? "";
  const aberto = passos.find((p) => !p.feito && !(completo && p.chave === "agente"))?.chave ?? null;
  // A contagem "x de y" é só dos obrigatórios: os opcionais não deixam a pessoa achar que falta algo.
  const obrigatorios = passos.filter((p) => p.exigido);
  const feitos = obrigatorios.filter((p) => p.feito).length;
  // Número de cada passo: o da assinatura só aparece para quem ainda não tem acesso.
  const a = semAcesso ? 1 : 0;
  // Número de cada passo pela chave: o da assinatura, o da profissão e o do estudo nem sempre existem.
  const numero = (chave: string) => passos.findIndex((p) => p.chave === chave) + 1;
  const avisoOAuth = RESULTADO[q.google ?? q.microsoft ?? ""];

  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }} titulo="Começar">
      <AtualizarSozinho intervalo={10000} />
      <div className="mx-auto max-w-3xl">
        <PageHeader
          sobretitulo={`${feitos} de ${obrigatorios.length} obrigatórios prontos`}
          titulo={pronto ? `O ${MARCA.nome} está ligado.` : `Vamos ligar o seu ${MARCA.nome}.`}
          descricao={
            pronto
              ? "O essencial está feito. Os passos que faltam deixam os avisos mais certeiros."
              : "Siga na ordem. Cada passo se marca sozinho quando termina, e o próximo abre."
          }
        />
        <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-[var(--color-surface-hover)]">
          <div className="h-full rounded-full bg-[var(--color-primary)] transition-all" style={{ width: `${(feitos / Math.max(obrigatorios.length, 1)) * 100}%` }} />
        </div>

        {avisoOAuth ? (
          <div className="mb-4">
            <Aviso tipo={q.google === "ok" || q.microsoft === "ok" ? "ok" : "erro"}>{avisoOAuth}</Aviso>
          </div>
        ) : null}

        {pronto ? (
          <Panel className="mb-4">
            <PanelBody>
              <p className="text-sm font-medium text-[var(--color-text-primary)]">{completo && !agente ? `Agora é só conversar com o ${MARCA.nome}.` : "Agora é com o seu agente."}</p>
              <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                {completo && !agente ? `No grupo do ${MARCA.nome}, no WhatsApp, escreva ou mande um áudio: ` : "Abra o Claude ou o ChatGPT e pergunte: "}
                <strong>“{MARCA.nome}, o que precisa de mim hoje?”</strong>
                {numeros && numeros.mensagens > 0 ? (
                  <>
                    {" "}
                    Ele já leu {numeros.mensagens.toLocaleString("pt-BR")} mensagens e conhece {numeros.pessoas} pessoas
                    {numeros.esperando ? `; ${numeros.esperando} ${numeros.esperando === 1 ? "espera" : "esperam"} resposta sua` : ""}.
                  </>
                ) : null}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Link href="/inicio" className={buttonVariants({ variant: "primary", size: "sm" })}>
                  Ver o que precisa de mim agora
                </Link>
                <Link href="/pessoas?filtro=clientes" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                  Marcar quem é importante
                </Link>
              </div>
            </PanelBody>
          </Panel>
        ) : null}

        <ol className="flex flex-col gap-3">
          {semAcesso ? (
            <Passo
              n={1}
              visual={<LadrilhoIcone icone={CreditCard} tom="alerta" tamanho="sm" />}
              titulo={`Assinar o ${MARCA.nome}`}
              exigido
              feito={false}
              aberto={aberto === "assinatura"}
              dica={`Sem a assinatura ativa o ${MARCA.nome} fica parado: não lê as conversas nem avisa você.`}
            >
              {!sessao.user.emailVerified ? <ConfirmarEmail email={sessao.user.email} /> : null}
              <Assinatura />
            </Passo>
          ) : null}
          <Passo n={1 + a} visual={<LogoMarca marca="whatsapp" tamanho="sm" />} titulo="Conectar o WhatsApp" exigido feito={whatsapp} resumo={resumoDe("whatsapp")} aberto={aberto === "whatsapp"} travado={semAcesso && !whatsapp ? "Depois da assinatura: o histórico chega no minuto da conexão." : undefined}>
            <ConexaoWhatsApp inicial={c.whatsapp} />
          </Passo>
          <Passo
            n={2 + a}
            visual={<LadrilhoIcone icone={Sparkles} tom="acento" tamanho="sm" />}
            titulo={completo ? "Ligar um agente de IA (opcional)" : "Ligar o seu agente de IA"}
            exigido={!completo}
            feito={agente}
            resumo={resumoDe("agente")}
            aberto={aberto === "agente"}
            travado={!whatsapp && c.whatsapp.estado !== "pareando" ? "Depois do WhatsApp." : undefined}
          >
            <ConexaoAgentes inicial={agentes ?? { endereco: "", conexoes: [] }} habilitado={whatsapp || c.whatsapp.estado === "pareando"} completo={completo} />
          </Passo>
          {comPerfil ? (
            <Passo
              n={numero("perfil")}
              visual={<LadrilhoIcone icone={BriefcaseBusiness} tom="info" tamanho="sm" />}
              titulo="Sua profissão"
              feito={Boolean(perfil?.escolhido)}
              resumo={resumoDe("perfil")}
              aberto={aberto === "perfil"}
              dica={`O ${MARCA.nome} ajusta o que é urgente, o vocabulário e os cuidados ao seu trabalho. Um toque.`}
            >
              <EscolhaDoPerfil inicial={perfil!} compacto />
            </Passo>
          ) : null}
          {!completo ? (
            <Passo
              n={numero("estudo")}
              visual={<LadrilhoIcone icone={GraduationCap} tom="acento" tamanho="sm" />}
              titulo={`O ${MARCA.nome} conhece as suas pessoas`}
              exigido
              feito={estudou}
              resumo={resumoDe("estudo")}
              aberto={aberto === "estudo"}
              travado={!whatsapp ? "Depois do WhatsApp." : undefined}
              dica="Escolha ao menos uma conversa: um cliente, um amigo ou alguém da família. O seu agente estuda o resto."
            >
              {estudo ? (
                <EstudoDoTeo inicial={estudo} agenteLigado={agente} />
              ) : (
                <p className="text-sm text-[var(--color-text-secondary)]">
                  {semAcesso
                    ? `Assine primeiro: o ${MARCA.nome} só estuda as conversas com a assinatura ativa.`
                    : whatsapp
                      ? "Não consegui carregar as conversas agora. A página tenta de novo sozinha em alguns segundos."
                      : "Conecte o WhatsApp primeiro."}
                </p>
              )}
            </Passo>
          ) : null}
          <Passo
            n={numero("voz")}
            visual={<LadrilhoIcone icone={MessageCircleHeart} tom="ok" tamanho="sm" />}
            titulo={`Como o ${MARCA.nome} fala com você`}
            feito={conhece}
            resumo={resumoDe("voz")}
            aberto={aberto === "voz"}
            travado={!whatsapp ? "Depois do WhatsApp." : undefined}
            dica="Conte um pouco sobre você e escolha o tom e o tamanho das respostas. Leva 1 minuto."
          >
            <VozDoTeo compacto nomeSugerido={sessao.user.name.split(/\s+/)[0] ?? ""} />
          </Passo>
          <Passo
            n={numero("avisos")}
            visual={<LadrilhoIcone icone={Bell} tom="alerta" tamanho="sm" />}
            titulo="Receber os avisos no celular"
            feito={avisa}
            resumo={resumoDe("avisos")}
            aberto={aberto === "avisos"}
            travado={!whatsapp ? "Depois do WhatsApp." : undefined}
            dica={`O WhatsApp não notifica mensagem sua para você mesmo: escolha por onde o ${MARCA.nome} te chama.`}
          >
            <ConexaoAvisos habilitado={whatsapp} />
          </Passo>
          <Passo
            n={numero("agenda")}
            visual={<LadrilhoIcone icone={CalendarDays} tom="info" tamanho="sm" />}
            titulo="Agenda, contatos e arquivos"
            feito={agenda}
            resumo={resumoDe("agenda")}
            aberto={aberto === "agenda"}
            travado={!whatsapp ? "Depois do WhatsApp." : undefined}
            dica={`Resumo antes das reuniões, horários livres e arquivos numa pasta do ${MARCA.nome}.`}
          >
            <div className="flex flex-col gap-3">
              <ConexaoProvedor
                provedor="google"
                nome="Google"
                descricao={`As suas agendas (a principal e as compartilhadas que você indicar), com Meet, Contatos (só leitura) e uma pasta do ${MARCA.nome} no Drive. Gmail, Docs e Planilhas ficam com o conector do seu agente.`}
                politica={{ href: "/privacidade#google", texto: `Como o ${MARCA.nome} usa os dados do Google (política de privacidade)` }}
                situacao={c.google}
                habilitado={whatsapp}
                volta="comecar"
              />
              <ConexaoProvedor
                provedor="microsoft"
                nome="Microsoft"
                descricao="Outlook (e-mail e agenda), OneDrive, Contatos e To Do."
                situacao={c.microsoft}
                habilitado={whatsapp}
                volta="comecar"
              />
              <p className="text-sm text-[var(--color-text-secondary)]">
                E-mail do Gmail ou de outras caixas:{" "}
                <Link href="/email" className="underline">
                  encaminhe uma cópia para o {MARCA.nome}
                </Link>{" "}
                e ele avisa quando chega o que importa.
              </p>
            </div>
          </Passo>
        </ol>
      </div>
    </Casca>
  );
}

function Passo(p: {
  n: number;
  visual: React.ReactNode;
  titulo: string;
  feito: boolean;
  exigido?: boolean;
  resumo?: string;
  aberto: boolean;
  /** Motivo de o passo ainda não abrir (depende de um anterior). */
  travado?: string;
  dica?: string;
  children: React.ReactNode;
}) {
  const bolinha = (
    <span
      className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-medium ${
        p.feito
          ? "bg-[var(--color-primary)] text-[var(--color-on-primary,#0b0b0b)]"
          : p.aberto
            ? "border-2 border-[var(--color-primary)] text-[var(--color-text-primary)]"
            : "border border-[var(--color-border)] text-[var(--color-text-tertiary)]"
      }`}
    >
      {p.feito ? "✓" : p.n}
    </span>
  );
  const texto = (
    <span className="min-w-0">
      <span className="flex flex-wrap items-baseline gap-x-2">
        <span className={`text-sm font-medium ${p.travado && !p.feito ? "text-[var(--color-text-tertiary)]" : "text-[var(--color-text-primary)]"}`}>{p.titulo}</span>
        <span className="text-caption text-[var(--color-text-tertiary)]">{p.exigido ? "obrigatório" : "opcional"}</span>
      </span>
      <span className="block text-caption text-[var(--color-text-secondary)]">
        {p.feito ? p.resumo : p.travado && !p.aberto ? p.travado : p.dica}
      </span>
    </span>
  );

  // Travado: só a linha, sem abrir, para não mostrar um formulário que ainda não funciona.
  if (p.travado && !p.feito && !p.aberto) {
    return (
      <li className="flex items-center gap-3 rounded-2xl border border-dashed border-[var(--color-border)] px-4 py-3 opacity-80">
        {bolinha}
        <span className="opacity-60">{p.visual}</span>
        {texto}
      </li>
    );
  }

  return (
    <li>
      <details
        open={p.aberto}
        className={`group rounded-2xl border bg-[var(--color-surface)] ${p.aberto ? "border-[var(--color-primary)] shadow-[var(--shadow-sm)]" : "border-[var(--color-border)]"}`}
      >
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
          <span className="flex min-w-0 items-center gap-3">
            {bolinha}
            {p.visual}
            {texto}
          </span>
          <span aria-hidden className="text-caption text-[var(--color-text-tertiary)] group-open:hidden">
            {p.feito ? "Ver" : "Abrir"}
          </span>
        </summary>
        <div className="px-4 pb-4">{p.children}</div>
      </details>
    </li>
  );
}
