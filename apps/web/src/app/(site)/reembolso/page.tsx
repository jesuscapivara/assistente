import type { Metadata } from "next";
import { DIAS_GARANTIA, EMAIL_ALTERNATIVO, EMAIL_CONTATO, EMPRESA, PRECO_MENSAL } from "@/componentes/site/constantes";
import { PaginaLegal, type SecaoLegal } from "@/componentes/site/PaginaLegal";
import { notFound } from "next/navigation";
import { MARCA } from "@/lib/marca";

export const metadata: Metadata = {
  title: "Política de reembolso · KoreOS Teo",
  description: `Garantia de ${DIAS_GARANTIA} dias do KoreOS Teo: cancelou nesse prazo, devolvemos tudo, sem pergunta.`,
  robots: { index: true, follow: false },
};

/*
 * Política de reembolso do Teo, adaptada da 3.2 do KoreOS (koreos-landing-next,
 * RefundPolicy.tsx) para os planos do Teo (mensal ou anual), com garantia de 7 dias. Descreve o que
 * `cancelar` faz em apps/api/src/cobranca.ts: dentro da garantia, corta o acesso e estorna
 * cartão e Pix pelo Asaas; boleto volta por Pix. Mudou o fluxo? Mude aqui e na cláusula 11
 * dos Termos (componentes/site/termos.ts) no mesmo pacote.
 */

const ATUALIZADO = "29 de novembro de 2026";

function Email() {
  return <a href={`mailto:${EMAIL_CONTATO}`}>{EMAIL_CONTATO}</a>;
}

const SECOES: SecaoLegal[] = [
  {
    titulo: `1. Garantia de ${DIAS_GARANTIA} dias`,
    conteudo: (
      <>
        <p>
          Quem assina o Teo, pessoa física ou jurídica, pode cancelar em até <strong>{DIAS_GARANTIA} (sete) dias corridos</strong> depois
          do primeiro pagamento e recebe de volta <strong>tudo o que pagou, sem pergunta</strong>.
        </p>
        <p>
          A garantia vale uma vez por assinatura nova. Uma nova assinatura só ganha garantia 30 (trinta) dias depois do início da
          anterior, e não ganha se o mesmo CPF/CNPJ ou o mesmo número de WhatsApp já tiver usado a garantia nos últimos 12 (doze)
          meses, mesmo em outra conta. Quando não houver garantia, a tela de assinar não a mostra. Excluir a conta dentro da garantia
          também devolve o valor.
        </p>
        <p>
          A garantia inclui o direito de arrependimento de 7 (sete) dias do art. 49 do Código de Defesa do Consumidor (Lei nº
          8.078/1990) e não o reduz.
        </p>
        <h3>Como cancelar</h3>
        <p>
          Em <strong>Ajustes → Assinatura → Cancelar assinatura</strong>, e confirme. Dentro da garantia, você escolhe: só cancelar e
          seguir usando até o fim do período já pago, ou pedir o reembolso, e aí o Teo para na hora. Cancelar não apaga os seus dados:
          para apagar, exclua a conta em Ajustes.
        </p>
      </>
    ),
  },
  {
    titulo: "2. Depois dos 7 dias",
    conteudo: (
      <>
        <p>
          O Teo não tem fidelidade. Depois da garantia, você cancela quando quiser, pelo mesmo caminho: a renovação é encerrada, nada mais
          é cobrado e o Teo segue funcionando até o fim do período já pago (o mês, no plano mensal, ou o ano, no anual), sem devolução
          proporcional.
        </p>
        <p>
          Período grátis do programa de indicação: quem entra pelo link de alguém ganha 30 dias grátis e só paga ao fim deles; a garantia de{" "}
          {DIAS_GARANTIA} dias conta a partir desse primeiro pagamento. O mês grátis de quem indicou só é dado depois que a pessoa indicada paga
          pela primeira vez e passa a garantia.
        </p>
      </>
    ),
  },
  {
    titulo: "3. Falha técnica do Teo",
    conteudo: (
      <>
        <p>Há reembolso proporcional ao período de indisponibilidade quando:</p>
        <ul>
          <li>
            o Teo fica fora do ar por <strong>mais de 24 horas seguidas</strong> por falha de responsabilidade da KoreOS; ou
          </li>
          <li>
            as funções essenciais (ler as conversas e mandar avisos) ficam inoperantes por mais de <strong>48 horas</strong>, sem
            previsão de solução comunicada.
          </li>
        </ul>
        <p>
          Não entram: instabilidades de menos de 24 horas, manutenção comunicada, falhas ou bloqueios de serviços de terceiros (inclusive
          a restrição do número pelo WhatsApp, cujo risco você assume nos Termos) e problemas na conexão do seu celular. Para pedir,
          escreva para <Email /> com o assunto <strong>REEMBOLSO - Falha técnica</strong>, descrevendo a falha e o período. A resposta
          sai em até 5 dias úteis.
        </p>
      </>
    ),
  },
  {
    titulo: "4. Cobrança duplicada ou incorreta",
    conteudo: (
      <p>
        Cobrança em duplicidade ou em valor diferente do contratado é devolvida <strong>integralmente</strong>, sem análise de mérito.
        Escreva para <Email /> com o assunto <strong>REEMBOLSO - Cobrança incorreta</strong>, com o comprovante, o e-mail da conta e a
        divergência.
      </p>
    ),
  },
  {
    titulo: "5. Como o dinheiro volta",
    conteudo: (
      <>
        <div className="tabela">
          <table>
            <thead>
              <tr>
                <th scope="col">Situação</th>
                <th scope="col">Forma</th>
                <th scope="col">Prazo</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Garantia, pago no cartão</td>
                <td>Estorno no cartão, pelo Asaas (automático)</td>
                <td>Pedido na hora do cancelamento; crédito conforme a operadora</td>
              </tr>
              <tr>
                <td>Garantia, pago no Pix</td>
                <td>Devolução para a conta de origem, pelo Asaas (automático)</td>
                <td>Pedido na hora do cancelamento; o Pix volta em alguns dias, depois de o Asaas processar</td>
              </tr>
              <tr>
                <td>Garantia, pago no boleto</td>
                <td>Pix para o titular (o boleto não aceita estorno)</td>
                <td>Até 5 dias úteis depois de recebermos a chave Pix</td>
              </tr>
              <tr>
                <td>Falha técnica</td>
                <td>Estorno ou Pix, conforme o pagamento</td>
                <td>Análise em até 5 dias úteis</td>
              </tr>
              <tr>
                <td>Cobrança duplicada ou incorreta</td>
                <td>Estorno ou Pix, conforme o pagamento</td>
                <td>Logo após a confirmação</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          No boleto, pedimos a chave Pix do titular pelo e-mail da conta. O prazo do crédito no cartão depende da operadora e foge do
          nosso controle; o reflexo na fatura pode levar até dois ciclos de faturamento.
        </p>
      </>
    ),
  },
  {
    titulo: "6. Situações não cobertas",
    conteudo: (
      <ul>
        <li>Pedidos de devolução depois do 7º dia, fora das situações das seções 3 e 4.</li>
        <li>Meses já pagos depois da garantia: o cancelamento só encerra a renovação.</li>
        <li>Custos do seu agente de IA (Claude, ChatGPT ou outro), contratado por você direto com o fornecedor dele.</li>
        <li>Suspensão por violação dos Termos de Uso, como spam ou disparo em massa.</li>
      </ul>
    ),
  },
  {
    titulo: "7. Beta",
    conteudo: (
      <p>
        Durante o beta, algumas contas convidadas são isentas da cobrança. Sem cobrança, não há o que devolver; para quem assina, a
        garantia de {DIAS_GARANTIA} dias conta do primeiro pagamento.
      </p>
    ),
  },
  {
    titulo: "8. Contato",
    conteudo: (
      <>
        <p>
          E-mail: <Email /> (ou <a href={`mailto:${EMAIL_ALTERNATIVO}`}>{EMAIL_ALTERNATIVO}</a>). Horário: segunda a sexta, das 9h às
          18h (horário de Brasília).
        </p>
        <p>
          Esta política segue o Código de Defesa do Consumidor (Lei nº 8.078/1990) e o Marco Civil da Internet (Lei nº 12.965/2014).
          Alterações relevantes são comunicadas com antecedência mínima de 30 dias.
        </p>
      </>
    ),
  },
];

export default function Reembolso() {
  // Instância sem site (MARCA_SITE=0, white-label): a raiz leva ao login e as páginas legais somem.
  if (!MARCA.site) notFound();
  return (
    <PaginaLegal
      carimbo="Reembolso"
      titulo="Política de"
      destaque="Reembolso"
      meta={
        <>
          <p>
            <strong>Última atualização:</strong> {ATUALIZADO}
          </p>
          <p>
            <strong>Aplicável a:</strong> a assinatura do KoreOS Teo (planos Solo, a partir de R$ {PRECO_MENSAL},00 por mês, e Completo; mensal ou anual), contratada em teo.koreos.pro
          </p>
          <p>
            O faturamento e os reembolsos são feitos por <strong>{EMPRESA.razao}</strong> (CNPJ {EMPRESA.cnpj}), {EMPRESA.endereco}. Os
            pagamentos são processados pelo Asaas.
          </p>
        </>
      }
      secoes={SECOES}
    />
  );
}
