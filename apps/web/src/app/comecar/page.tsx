import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge } from "ui";
import { buttonVariants } from "ui/lib/button-variants";
import { Casca, PageHeader, Panel, PanelBody } from "@/componentes/casca";
import type { Numeros } from "@/lib/app";
import { lerApi, lerSessao } from "@/lib/sessao";
import type { Agentes, Conexoes } from "@/lib/tipos";
import { ConexaoAgentes } from "../conexoes/ConexaoAgentes";
import { ConexaoAvisos } from "../conexoes/ConexaoAvisos";
import { ConexaoProvedor } from "../conexoes/ConexaoProvedor";
import { ConexaoWhatsApp } from "../conexoes/ConexaoWhatsApp";

export const dynamic = "force-dynamic";

interface Avisos {
  telegram: { ligado: boolean };
  push: { aparelhos: number };
  whatsapp: { ligado: boolean };
}

/**
 * Primeiro uso: ligar tudo em uma tela, na ordem que importa. É o que decide se a pessoa
 * fica: WhatsApp e agente são obrigatórios, avisos quase; Google e Microsoft, opcionais.
 * O passo em aberto mais cedo fica aberto; os feitos viram uma linha. No fim, o que o Teo
 * já encontrou, para a pessoa ver valor antes de qualquer outra coisa.
 */
export default async function Comecar() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Fcomecar");
  const [c, agentes, avisos] = await Promise.all([lerApi<Conexoes>("/api/teo/conexoes"), lerApi<Agentes>("/api/teo/agentes"), lerApi<Avisos>("/api/teo/avisos")]);
  if (!c) redirect("/entrar?volta=%2Fcomecar");

  const whatsapp = c.whatsapp.estado === "conectado";
  const agente = Boolean(agentes?.conexoes.length);
  const avisa = Boolean(avisos && (avisos.telegram.ligado || avisos.push.aparelhos > 0 || avisos.whatsapp.ligado));
  const agenda = c.google.ligado || c.microsoft.ligado;
  const numeros = whatsapp ? await lerApi<Numeros>("/api/teo/app/numeros") : null;
  const passos = [
    { chave: "whatsapp", feito: whatsapp, obrigatorio: true },
    { chave: "agente", feito: agente, obrigatorio: true },
    { chave: "avisos", feito: avisa, obrigatorio: false },
    { chave: "agenda", feito: agenda, obrigatorio: false },
  ];
  const aberto = passos.find((p) => !p.feito)?.chave ?? null;
  const feitos = passos.filter((p) => p.feito).length;
  const pronto = whatsapp && agente;

  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }} titulo="Começar">
      <div className="mx-auto max-w-3xl">
        <PageHeader
          sobretitulo={`${feitos} de ${passos.length}`}
          titulo={pronto ? "O Teo está ligado." : "Vamos ligar o seu Teo."}
          descricao={pronto ? "Falta pouco para ele avisar na hora certa." : "Dois passos obrigatórios e dois que fazem diferença. Leva uns 5 minutos."}
        />
        <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-[var(--color-surface-hover)]">
          <div className="h-full rounded-full bg-[var(--color-primary)] transition-all" style={{ width: `${(feitos / passos.length) * 100}%` }} />
        </div>

        {numeros && numeros.mensagens > 0 ? (
          <Panel className="mb-4">
            <PanelBody>
              <p className="text-sm text-[var(--color-text-primary)]">
                O Teo já leu <strong>{numeros.mensagens.toLocaleString("pt-BR")}</strong> mensagens e conhece <strong>{numeros.pessoas}</strong> pessoas.
                {numeros.esperando ? (
                  <>
                    {" "}
                    <strong>{numeros.esperando}</strong> {numeros.esperando === 1 ? "espera" : "esperam"} resposta sua.
                  </>
                ) : null}
                {numeros.compromissos ? (
                  <>
                    {" "}
                    Achou <strong>{numeros.compromissos}</strong> compromisso{numeros.compromissos === 1 ? "" : "s"} nas conversas.
                  </>
                ) : null}
              </p>
            </PanelBody>
          </Panel>
        ) : null}

        <div className="flex flex-col gap-3">
          <Passo n={1} titulo="Conectar o seu WhatsApp" feito={whatsapp} obrigatorio aberto={aberto === "whatsapp"}>
            <ConexaoWhatsApp inicial={c.whatsapp} />
          </Passo>
          <Passo n={2} titulo="Ligar o seu agente de IA" feito={agente} obrigatorio aberto={aberto === "agente"} dica="Claude, ChatGPT ou outro: é ele quem conversa e pensa.">
            <ConexaoAgentes inicial={agentes ?? { endereco: "", conexoes: [] }} habilitado={whatsapp || c.whatsapp.estado === "pareando"} />
          </Passo>
          <Passo n={3} titulo="Receber os avisos" feito={avisa} aberto={aberto === "avisos"} dica="O WhatsApp não notifica mensagem sua para você mesmo.">
            <ConexaoAvisos habilitado={whatsapp} />
          </Passo>
          <Passo n={4} titulo="Agenda e e-mail" feito={agenda} aberto={aberto === "agenda"} dica="Resumo antes das reuniões, horários livres e arquivos no Drive.">
            <div className="flex flex-col gap-3">
              <ConexaoProvedor provedor="google" nome="Google" descricao="Agenda com Meet, Contatos (só leitura) e uma pasta do Teo no Drive. Gmail, Docs e Planilhas ficam com o conector do seu agente." situacao={c.google} habilitado={whatsapp} />
              <ConexaoProvedor provedor="microsoft" nome="Microsoft" descricao="Outlook (e-mail e agenda), OneDrive, Contatos e To Do." situacao={c.microsoft} habilitado={whatsapp} />
              <p className="text-sm text-[var(--color-text-secondary)]">
                E-mail do Gmail ou de outras caixas:{" "}
                <Link href="/email" className="underline">
                  encaminhe uma cópia para o Teo
                </Link>{" "}
                e ele avisa quando chega o que importa.
              </p>
            </div>
          </Passo>
        </div>

        {pronto ? (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/inicio" className={buttonVariants({ variant: "primary", size: "md" })}>
              Ver o que precisa de mim agora
            </Link>
            <Link href="/pessoas?filtro=clientes" className={buttonVariants({ variant: "ghost", size: "md" })}>
              Marcar quem é importante
            </Link>
          </div>
        ) : null}
      </div>
    </Casca>
  );
}

function Passo(p: { n: number; titulo: string; feito: boolean; obrigatorio?: boolean; aberto: boolean; dica?: string; children: React.ReactNode }) {
  return (
    <details open={p.aberto} className="group rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
        <span className="flex items-center gap-3">
          <span
            className={`grid size-7 place-items-center rounded-full text-sm font-medium ${p.feito ? "bg-[var(--color-primary)] text-[var(--color-on-primary,#0b0b0b)]" : "border border-[var(--color-border)] text-[var(--color-text-secondary)]"}`}
          >
            {p.feito ? "✓" : p.n}
          </span>
          <span>
            <span className="block text-sm font-medium text-[var(--color-text-primary)]">{p.titulo}</span>
            {p.dica ? <span className="block text-caption text-[var(--color-text-secondary)]">{p.dica}</span> : null}
          </span>
        </span>
        {p.feito ? <Badge variant="success">Feito</Badge> : p.obrigatorio ? <Badge variant="warning">Obrigatório</Badge> : <Badge>Recomendado</Badge>}
      </summary>
      <div className="px-4 pb-4">{p.children}</div>
    </details>
  );
}
