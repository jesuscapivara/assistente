import { IndiqueEGanhe } from "@/componentes/indicacao/Indicacao";
import { BriefcaseBusiness, MessageCircleHeart } from "lucide-react";
import { LadrilhoIcone } from "@/componentes/marca/Logos";
import { redirect } from "next/navigation";
import Link from "next/link";
import { buttonVariants } from "ui/lib/button-variants";
import { Casca, PageHeader, Panel, PanelBody, PanelHeader, PanelSubtitle, PanelTitle } from "@/componentes/casca";
import { ExcluirConta } from "@/componentes/ExcluirConta";
import { Assinatura } from "../inicio/Assinatura";
import { lerApi, lerSessao } from "@/lib/sessao";
import type { Conexoes } from "@/lib/tipos";
import { Ajustes, type DadosAjustes } from "./Ajustes";
import { EmailEncaminhado } from "./EmailEncaminhado";
import { EscolhaDoPerfil, type DadosPerfil } from "@/componentes/perfil/EscolhaDoPerfil";
import { ChaveAnthropic, type DadosChave } from "@/componentes/perfil/ChaveAnthropic";
import { OabDjen, type DadosOab } from "@/componentes/perfil/OabDjen";
import { MARCA } from "@/lib/marca";
import { UsoDoTeo } from "./UsoDoTeo";

export const dynamic = "force-dynamic";

// O que antes só se ajustava conversando com o agente: quem o Teo vigia, quem é importante,
// onde vão os arquivos, o webhook e o que o agente fez.
export default async function PaginaAjustes() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar?volta=%2Fajustes");
  const [conexoes, dados, perfil, chave, oab] = await Promise.all([
    lerApi<Conexoes>("/api/teo/conexoes"),
    lerApi<DadosAjustes>("/api/teo/ajustes"),
    lerApi<DadosPerfil>("/api/teo/perfil"),
    lerApi<DadosChave>("/api/teo/chave-ia"),
    lerApi<DadosOab>("/api/teo/oab"),
  ]);
  if (!conexoes) redirect("/inicio");

  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }}>
      <div className="mx-auto max-w-6xl">
        <PageHeader
          titulo="Ajustes"
          descricao={`Quem fura o silêncio, o que o ${MARCA.nome} vigia, arquivos, assinatura e os seus dados. Para ligar WhatsApp, agente, agenda e e-mail, use Conectar no menu.`}
        />
        {dados ? <Ajustes inicial={dados} /> : <p className="text-sm text-[var(--color-text-secondary)]">
            Conecte o WhatsApp primeiro, em{" "}
            <Link href="/conexoes" className="underline">
              Conectar
            </Link>
            .
          </p>}
        <div className="mt-3 grid grid-cols-1 items-start gap-3 lg:grid-cols-2 [&>*]:min-w-0">
          {/* A profissão (perfis.ts). Com PERFIL_FIXO na instância, a API manda `fixo` e o card some. */}
          {perfil && !perfil.fixo ? (
            <Panel className="lg:col-span-2">
              <PanelBody>
                <div className="flex items-start gap-3">
                  <LadrilhoIcone icone={BriefcaseBusiness} tom="info" tamanho="lg" />
                  <div className="min-w-0 flex-1">
                    <PanelTitle>Sua profissão</PanelTitle>
                    <PanelSubtitle>
                      Muda o que o {MARCA.nome} põe na frente, o vocabulário e os cuidados ao ler as conversas e ao escrever para você.
                    </PanelSubtitle>
                    <div className="mt-3">
                      <EscolhaDoPerfil inicial={perfil} />
                    </div>
                  </div>
                </div>
              </PanelBody>
            </Panel>
          ) : null}
          {/* As OABs para o DJEN: só no perfil Advocacia (a API diz `disponivel`, já com o PERFIL_FIXO). */}
          {oab?.disponivel ? <OabDjen inicial={oab} /> : null}
          {/* Só para quem está em CHAVE_PROPRIA_PERMITIDA (a API diz `permitida`). */}
          {chave?.permitida ? <ChaveAnthropic inicial={chave} /> : null}
          <Panel>
            <PanelBody>
              <div className="flex items-start gap-3">
                <LadrilhoIcone icone={MessageCircleHeart} tom="ok" tamanho="lg" />
                <div className="min-w-0 flex-1">
                  <PanelTitle>Como o {MARCA.nome} fala com você</PanelTitle>
                  <PanelSubtitle>Tom, tamanho das respostas, emojis e o que mais importa para você.</PanelSubtitle>
                  <Link href="/voz" className={`${buttonVariants({ variant: "secondary", size: "sm" })} mt-3`}>
                    Ajustar
                  </Link>
                </div>
              </div>
            </PanelBody>
          </Panel>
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
                <PanelSubtitle>Baixe um arquivo com tudo o que o {MARCA.nome} guarda sobre você. Para sair, baixe e depois exclua a conta.</PanelSubtitle>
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
