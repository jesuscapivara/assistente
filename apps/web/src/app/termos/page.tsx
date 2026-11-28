import type { Metadata } from "next";
import { PaginaLegal } from "@/componentes/PaginaLegal";

export const metadata: Metadata = { title: "Termos de uso · KoreOS Teo" };

// Texto para o beta. Revisão jurídica pendente antes de abrir o cadastro ao público.
export default function Termos() {
  return (
    <PaginaLegal titulo="Termos de uso" atualizado="28/11/2026">
      <p>Ao criar uma conta no KoreOS Teo, você concorda com estes termos. O serviço está em beta fechado, por convite.</p>

      <h2>A conexão com o WhatsApp não é oficial</h2>
      <p>
        O Teo se conecta ao seu WhatsApp como um aparelho conectado (como o WhatsApp Web), por uma integração que não é oferecida nem
        aprovada pelo WhatsApp. Existe o risco de o WhatsApp restringir ou bloquear o número. Para reduzir esse risco, o Teo limita
        quantas mensagens envia por hora, envia menos nos primeiros dias e nunca dispara mensagens em massa. Ao conectar o número, você
        assume esse risco.
      </p>

      <h2>O Teo exige o seu agente de IA</h2>
      <p>
        O Teo não tem um cérebro próprio para conversar com você. Ele guarda e organiza as suas conversas, avisa o que é importante e
        executa o que você pedir; quem conversa, pesquisa e decide é o agente de IA que você ligar a ele pelo protocolo MCP (Claude,
        ChatGPT, Gemini ou outro compatível), no plano que você já tem com esse fornecedor. Ligar um agente é obrigatório para usar o
        Teo. A IA própria do Teo faz só o trabalho de fundo: ler as conversas novas, manter as fichas e preparar avisos e resumos.
      </p>

      <h2>Nada sai sem você</h2>
      <p>
        Por padrão o Teo só envia o que você aprova. Você pode dar a ele mais autonomia com contatos específicos, e retira quando quiser.
        Grupos e assuntos de dinheiro, contrato e prazo sempre esperam o seu sim.
      </p>

      <h2>Uso permitido</h2>
      <ul>
        <li>Uso pessoal e profissional da sua própria conta de WhatsApp.</li>
        <li>Não é permitido usar o Teo para spam, assédio ou para acessar conversas de outra pessoa sem permissão.</li>
        <li>
          O Teo não faz disparo em massa, nem a seu pedido: mensagem igual ou parecida para várias pessoas, listas de contatos, campanhas e
          e-mail marketing são recusados pelo servidor. Também há limite de mensagens por dia para quem nunca falou com você e de
          destinatários por e-mail. Para marketing, use uma ferramenta própria e a API oficial do WhatsApp.
        </li>
      </ul>

      <h2>Inteligência artificial</h2>
      <p>
        O Teo usa IA para ler e escrever, e pode errar. Confira antes de aprovar uma mensagem, e corrija o que ele entendeu errado: ele
        aprende com as correções.
      </p>

      <h2>Assinatura</h2>
      <p>
        Fora do beta, o Teo é pago por mês, a partir do primeiro dia. O pagamento é feito pelo Asaas (Pix, boleto ou cartão), e os
        dados de pagamento ficam com ele, não com o Teo. Garantia de 7 dias: cancelando nos 7 primeiros dias depois do primeiro
        pagamento, devolvemos o valor (cartão e Pix pelo Asaas; boleto, por Pix). Depois disso, você cancela quando quiser e o Teo segue
        até o fim do período pago. Sem pagamento, o Teo para de ler e avisar, mas a sua memória fica guardada até você excluir a conta.
      </p>

      <h2>Beta, limites e mudanças</h2>
      <p>
        Durante o beta o serviço pode mudar, ficar fora do ar ou ter limites de uso (como o gasto diário com IA). Avisaremos mudanças
        relevantes destes termos pelo e-mail da conta.
      </p>

      <h2>Encerrar</h2>
      <p>Você pode excluir a conta a qualquer momento, no Início. Tudo é apagado. Contato: teo@mail.koreos.pro.</p>
    </PaginaLegal>
  );
}
