import type { Metadata } from "next";
import { PaginaLegal } from "@/componentes/PaginaLegal";

export const metadata: Metadata = { title: "Privacidade · KoreOS Teo" };

// Texto para o beta. Revisão jurídica pendente antes de abrir o cadastro ao público.
export default function Privacidade() {
  return (
    <PaginaLegal titulo="Política de privacidade" atualizado="28/11/2026">
      <p>
        O KoreOS Teo é um assistente pessoal que lê o seu WhatsApp e os serviços que você conectar, para lembrar o que foi combinado,
        avisar o que é urgente e preparar respostas. Esta página diz o que guardamos, para quê, com quem compartilhamos e como você
        apaga tudo.
      </p>

      <h2>O que guardamos</h2>
      <ul>
        <li>Sua conta: nome, e-mail e senha (guardada só como hash).</li>
        <li>As mensagens das conversas do WhatsApp que o Teo lê, e o que ele aprende delas: fichas das pessoas, compromissos e pendências.</li>
        <li>Se você conectar Google, Microsoft ou KoreOS: as autorizações (cifradas) e o que o Teo consultar para responder a você.</li>
        <li>O registro de uso da IA (quantidade, não o conteúdo), para controlar custo.</li>
      </ul>

      <h2>Para que usamos</h2>
      <p>
        Só para o assistente funcionar para você: resumos, avisos, respostas que você aprova e as perguntas que você faz. Não vendemos
        dados, não usamos para publicidade e não treinamos modelos com o seu conteúdo.
      </p>

      <h2>Com quem compartilhamos</h2>
      <ul>
        <li>Anthropic (Claude), que processa os trechos que o Teo precisa ler ou escrever, pela API, sem uso para treinamento.</li>
        <li>Google e Microsoft, apenas se você conectar, e apenas para fazer o que você pediu.</li>
        <li>Resend, para os e-mails da sua conta (como o de redefinir a senha).</li>
      </ul>

      <h2>Separação e segurança</h2>
      <p>
        Cada assistente tem um banco de dados próprio e isolado. As autorizações dos serviços conectados ficam cifradas. O acesso por
        agentes de IA (MCP) só acontece com a sua autorização, e você revoga a qualquer momento em Conexões.
      </p>

      <h2>Por quanto tempo</h2>
      <p>
        O texto das mensagens fica por até 365 dias; o que o Teo aprendeu sobre cada pessoa fica enquanto a conta existir. Ao excluir a
        conta, tudo é apagado de verdade, não apenas escondido.
      </p>

      <h2>Seus direitos (LGPD)</h2>
      <p>
        Você pode ver o que o Teo sabe no painel, corrigir pelo próprio assistente, desconectar qualquer serviço em Conexões e excluir a
        conta e todos os dados no Início. Dúvidas sobre os seus dados: teo@mail.koreos.pro.
      </p>
    </PaginaLegal>
  );
}
