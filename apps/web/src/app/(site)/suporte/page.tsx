import type { Metadata } from "next";
import { DIAS_GARANTIA, EMAIL_ALTERNATIVO, EMAIL_CONTATO, EMPRESA } from "@/componentes/site/constantes";
import { PaginaLegal, type SecaoLegal } from "@/componentes/site/PaginaLegal";

export const metadata: Metadata = {
  title: "Suporte · KoreOS Teo",
  description: "Como falar com o suporte do KoreOS Teo e resolver os problemas mais comuns: conexão do WhatsApp, agente de IA, pausa e dados.",
  robots: { index: true, follow: false },
};

/*
 * Página de suporte (13/12/2026): o diretório de plugins da OpenAI exige um endereço de suporte
 * público, além de site, privacidade e termos. Serve também a quem chega pelo Google.
 */

const ATUALIZADO = "13 de dezembro de 2026";

function Email({ para = EMAIL_CONTATO }: { para?: string }) {
  return <a href={`mailto:${para}`}>{para}</a>;
}

const SECOES: SecaoLegal[] = [
  {
    titulo: "1. Fale com a gente",
    conteudo: (
      <>
        <p>
          Escreva para <Email /> contando o que aconteceu e o e-mail da sua conta. Respondemos por e-mail, em dias úteis. Se não tiver
          resposta, use também <Email para={EMAIL_ALTERNATIVO} />.
        </p>
        <p>Nunca pedimos a sua senha, nem códigos do WhatsApp, por e-mail ou mensagem.</p>
      </>
    ),
  },
  {
    titulo: "2. O WhatsApp não conecta",
    conteudo: (
      <>
        <p>
          Em <a href="/comecar">Começar</a>, gere o código e digite no celular em WhatsApp › Configurações › Aparelhos conectados ›
          Conectar aparelho › Conectar com número de telefone. O código vence em poucos minutos: se não funcionar, gere outro.
        </p>
        <p>Se continuar falhando, use a opção QR code na mesma tela.</p>
      </>
    ),
  },
  {
    titulo: "3. Ligar o Claude ou o ChatGPT",
    conteudo: (
      <>
        <p>
          O passo a passo de cada agente está em <a href="/comecar">Começar</a> e em <a href="/conexoes">Conexões</a>, com o endereço
          para copiar. A autorização é feita com a sua conta do Teo, e você escolhe se o agente pode só ler, preparar rascunhos ou
          também enviar.
        </p>
        <p>
          Para desligar um agente, revogue a conexão em <a href="/conexoes">Conexões</a> e remova o Teo no próprio agente. Nada sai em
          seu nome sem o seu sim.
        </p>
      </>
    ),
  },
  {
    titulo: "4. Parar tudo na hora",
    conteudo: (
      <p>
        Mande <strong>pausa</strong> no grupo do Teo (ou no chat em que ele fala com você): nenhum envio automático sai até você mandar{" "}
        <strong>retoma</strong>. Para desligar de vez, desconecte o WhatsApp em <a href="/conexoes">Conexões</a>.
      </p>
    ),
  },
  {
    titulo: "5. Cancelar, reembolso e seus dados",
    conteudo: (
      <>
        <p>
          Cancelar é em <a href="/ajustes">Ajustes</a>. Nos primeiros {DIAS_GARANTIA} dias a garantia devolve tudo: veja a{" "}
          <a href="/reembolso">política de reembolso</a>.
        </p>
        <p>
          Em <a href="/ajustes">Ajustes</a> você baixa tudo o que o Teo guarda e exclui a conta. Como tratamos os dados está na{" "}
          <a href="/privacidade">política de privacidade</a>.
        </p>
      </>
    ),
  },
];

export default function Suporte() {
  return (
    <PaginaLegal
      carimbo="Suporte"
      titulo="Central de"
      destaque="Suporte"
      meta={
        <>
          <p>
            <strong>Última atualização:</strong> {ATUALIZADO}
          </p>
          <p>
            O KoreOS Teo é operado por <strong>{EMPRESA.razao}</strong> (CNPJ {EMPRESA.cnpj}), {EMPRESA.endereco}.
          </p>
        </>
      }
      secoes={SECOES}
    />
  );
}
