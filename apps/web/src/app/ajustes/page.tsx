import { IndiqueEGanhe } from "@/componentes/indicacao/Indicacao";
import { MessageCircleHeart } from "lucide-react";
import { LadrilhoIcone } from "@/componentes/marca/Logos";
import { redirect } from "next/navigation";
import Link from "next/link";
import { buttonVariants } from "ui/lib/button-variants";
import { Casca, PageHeader, Panel, PanelBody, PanelHeader, PanelSubtitle, PanelTitle } from "@/componentes/casca";
import { ExcluirConta } from "@/componentes/ExcluirConta";
import { Assinatura } from "../inicio/Assinatura";
import { lerApi, lerSessao } from "@/lib/sessao";
import type { Conexoes, SituacaoWhatsApp } from "@/lib/tipos";
import { SeloDoPerfil } from "@/componentes/perfis/SeloDoPerfil";
import { HorarioDeSilencio } from "./HorarioDeSilencio";
import { Ajustes, type DadosAjustes } from "./Ajustes";
import { EmailEncaminhado } from "./EmailEncaminhado";
import { UsoDoTeo } from "./UsoDoTeo";

export const dynamic = "force-dynamic";

// O que antes só se ajustava conversando com o agente: quem o Teo vigia, quem é importante,
// onde vão os arquivos, o webhook e o que o agente fez.
export default async function PaginaAjustes() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Fajustes");
  const [conexoes, dados, assistente] = await Promise.all([
    lerApi<Conexoes>("/api/teo/conexoes"),
    lerApi<DadosAjustes>("/api/teo/ajustes"),
    lerApi<SituacaoWhatsApp>("/api/teo/assistente"),
  ]);
  if (!conexoes) redirect("/inicio");
  // Multi WhatsApp: o que é de cada número (vigias, importantes, silêncio, voz) mostra de qual é.
  const ligados = (assistente?.perfis ?? []).filter((p) => p.estado === "conectado" || p.estado === "pareando");
  const doNumero = ligados.length >= 2 ? (assistente?.perfis?.find((p) => p.id === assistente.perfil) ?? null) : null;

  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }}>
      <div className="mx-auto max-w-6xl">
        <PageHeader
          titulo="Ajustes"
          descricao="Quem fura o silêncio, o que o Teo vigia, arquivos, assinatura e os seus dados. Para ligar WhatsApp, agente, agenda e e-mail, use Conectar no menu."
        />
        {doNumero ? (
          <p className="mb-3 text-sm leading-7 text-[var(--color-text-secondary)]">
            Os ajustes abaixo são do WhatsApp <SeloDoPerfil letra={doNumero.letra} nome={doNumero.nome} cor={doNumero.cor} className="align-middle" />. Para ver os do outro
            número, troque no topo. A assinatura e os seus dados valem para a conta toda.
          </p>
        ) : null}
        {dados ? <Ajustes inicial={dados} /> : <p className="text-sm text-[var(--color-text-secondary)]">
            Conecte o WhatsApp primeiro, em{" "}
            <Link href="/conexoes" className="underline">
              Conectar
            </Link>
            .
          </p>}
        <div className="mt-3 grid grid-cols-1 items-start gap-3 lg:grid-cols-2 [&>*]:min-w-0">
          <Panel>
            <PanelBody>
              <div className="flex items-start gap-3">
                <LadrilhoIcone icone={MessageCircleHeart} tom="ok" tamanho="lg" />
                <div className="min-w-0 flex-1">
                  <PanelTitle>Como o Teo fala com você</PanelTitle>
                  <PanelSubtitle>Tom, tamanho das respostas, emojis e o que mais importa para você.</PanelSubtitle>
                  <Link href="/voz" className={`${buttonVariants({ variant: "secondary", size: "sm" })} mt-3`}>
                    Ajustar
                  </Link>
                </div>
              </div>
            </PanelBody>
          </Panel>
          {dados ? <HorarioDeSilencio doNumero={doNumero?.nome} /> : null}
          <EmailEncaminhado />
          <UsoDoTeo />
          <IndiqueEGanhe />
          <div id="assinatura" className="scroll-mt-20 lg:col-span-2">
            <Assinatura />
          </div>
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>Seus dados</PanelTitle>
                <PanelSubtitle>Baixe um arquivo com tudo o que o Teo guarda sobre você. Para sair, baixe e depois exclua a conta.</PanelSubtitle>
              </div>
            </PanelHeader>
            <PanelBody>
              <a href="/api/teo/conta/exportar" className={buttonVariants({ variant: "secondary", size: "sm" })}>
                Baixar meus dados
              </a>
            </PanelBody>
          </Panel>
          <ExcluirConta />
        </div>
      </div>
    </Casca>
  );
}
