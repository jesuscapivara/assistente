import type { Metadata } from "next";
import { EMAIL_ALTERNATIVO, EMAIL_CONTATO, EMPRESA } from "@/componentes/site/constantes";
import { PaginaLegal, type SecaoLegal } from "@/componentes/site/PaginaLegal";
import { notFound } from "next/navigation";
import { MARCA } from "@/lib/marca";
import { MudarEscolhaDeCookies } from "@/componentes/site/Medicao";

export const metadata: Metadata = {
  title: "Política de privacidade · KoreOS Teo",
  description: "Como o KoreOS Teo trata os seus dados: o que guarda, para quê, com quem compartilha e como você apaga tudo.",
  robots: { index: true, follow: false },
};

/*
 * Política de privacidade do Teo, adaptada da do KoreOS (koreos-landing-next,
 * PrivacyPolicy.tsx). A seção dos dados do Google é exigida pela verificação do app
 * OAuth: os escopos descritos nela têm de bater com os pedidos em apps/api/src/produto.ts.
 * Mudou um escopo, um subprocessador ou a retenção? Mude aqui e nos Termos no mesmo pacote.
 */

const ATUALIZADO = "30 de novembro de 2026";
const POLITICA_GOOGLE = "https://developers.google.com/terms/api-services-user-data-policy";

function Email() {
  return <a href={`mailto:${EMAIL_CONTATO}`}>{EMAIL_CONTATO}</a>;
}

function Externo({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

const SECOES: SecaoLegal[] = [
  {
    titulo: "1. Introdução",
    conteudo: (
      <>
        <p>
          O KoreOS Teo é um assistente pessoal que lê o seu WhatsApp e os serviços que você conectar, para lembrar o que foi
          combinado, avisar o que é urgente e preparar respostas. Ele é operado por {EMPRESA.razao}, CNPJ {EMPRESA.cnpj}, com sede na{" "}
          {EMPRESA.endereco} (&quot;KoreOS&quot;, &quot;nós&quot;), a mesma empresa da plataforma KoreOS.
        </p>
        <p>
          Esta política diz o que guardamos, para quê, com quem compartilhamos, por quanto tempo e como você apaga tudo. Ela segue a Lei
          Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018).
        </p>
      </>
    ),
  },
  {
    titulo: "2. Dados que coletamos",
    conteudo: (
      <ul>
        <li>
          <strong>Sua conta:</strong> nome, e-mail e senha (guardada só como hash, nunca em texto).
        </li>
        <li>
          <strong>WhatsApp:</strong> as mensagens das conversas que o Teo lê, o nome e o número dos contatos, e o que ele aprende
          delas: fichas das pessoas, compromissos, pendências, datas e quem espera resposta sua.
        </li>
        <li>
          <strong>Serviços conectados:</strong> se você conectar Google, Microsoft ou KoreOS, as autorizações (cifradas) e o que o
          Teo consultar neles para fazer o que você pediu (seções 7 e 8).
        </li>
        <li>
          <strong>Agente de IA e automações:</strong> as autorizações dos agentes que você ligar pelo MCP e o endereço de webhook, se
          você configurar um.
        </li>
        <li>
          <strong>Avisos:</strong> o canal que você escolher para receber avisos, como o seu chat com o bot do Teo no Telegram.
        </li>
        <li>
          <strong>Uso e custo:</strong> o registro de uso da IA (quantidade, não o conteúdo), para controlar custo, e registros
          técnicos de acesso (endereço IP, navegador e erros), para segurança.
        </li>
        <li>
          <strong>Assinatura:</strong> a situação da sua assinatura e das cobranças (paga, em aberto, vencida), o CPF ou CNPJ e, se
          você pagar no cartão, o celular, o CEP e o número do endereço do titular (o Asaas pede para a cobrança). O número do cartão
          não fica guardado no Teo (seção 6).
        </li>
      </ul>
    ),
  },
  {
    titulo: "3. Para que usamos",
    conteudo: (
      <>
        <p>
          Só para o assistente funcionar para você: ler e organizar as conversas, manter as fichas, mandar avisos e resumos, preparar
          as respostas que você aprova e responder às perguntas que você e o seu agente fazem. Também usamos os dados da conta para
          autenticar você, cobrar a assinatura, mandar os e-mails da conta e manter o serviço seguro.
        </p>
        <p>
          <strong>Não vendemos dados, não usamos para publicidade e não treinamos modelos de IA com o seu conteúdo.</strong>
        </p>
      </>
    ),
  },
  {
    titulo: "4. Base legal",
    conteudo: (
      <>
        <p>
          O tratamento se baseia na execução do contrato (estes serviços que você pediu), no seu consentimento (cada conexão que você
          liga, e que pode desligar), no legítimo interesse (segurança e prevenção de abuso, como a trava contra disparo em massa) e no
          cumprimento de obrigação legal.
        </p>
        <p>
          Sobre os seus contatos: no uso pessoal, a LGPD não se aplica ao tratamento feito por pessoa natural para fins exclusivamente
          particulares (art. 4º, I). No uso profissional, você é o controlador dos dados dos seus contatos e a KoreOS é a operadora, que
          os trata só para prestar o serviço a você.
        </p>
      </>
    ),
  },
  {
    titulo: "5. Inteligência artificial",
    conteudo: (
      <ul>
        <li>
          <strong>O seu agente de IA:</strong> quem conversa, pesquisa e decide é o agente que você liga ao Teo pelo MCP (Claude,
          ChatGPT ou outro), contratado por você com o fornecedor dele. O agente recebe o que pedir ao Teo, dentro da permissão que
          você escolheu (só ler, ler e preparar, ou enviar), e trata esses dados conforme os termos e a política desse fornecedor. O
          Teo não revende IA.
        </li>
        <li>
          <strong>A IA própria do Teo:</strong> modelos da Anthropic (Claude), usados pela API, fazem o trabalho de fundo: ler as
          conversas novas, manter as fichas e preparar avisos, resumos e os rascunhos da autonomia. Pela API, a Anthropic não usa esse
          conteúdo para treinar modelos.
        </li>
        <li>
          <strong>Transcrição de áudio:</strong> roda no servidor do próprio Teo. Só quando ele está sobrecarregado o áudio vai para
          a OpenAI, pela API, sem uso para treinamento.
        </li>
      </ul>
    ),
  },
  {
    titulo: "6. Com quem compartilhamos",
    conteudo: (
      <>
        <p>
          Não vendemos seus dados pessoais. Compartilhamos dados só com os prestadores abaixo (suboperadores), que atuam por nossa
          conta e estão obrigados a mantê-los em sigilo, e com os serviços que você mesmo liga:
        </p>
        <ul>
          <li>Anthropic: a IA de fundo do Teo (seção 5).</li>
          <li>OpenAI: a transcrição do ditado no site (o áudio vai, volta o texto) e a reserva da transcrição dos áudios do WhatsApp.</li>
          <li>Google e Microsoft: só se você conectar, e só para fazer o que você pediu (seções 7 e 8).</li>
          <li>Resend: os e-mails da sua conta (como o de redefinir a senha).</li>
          <li>
            Asaas (Asaas Gestão Financeira Instituição de Pagamento S.A., CNPJ 19.540.550/0001-21): a cobrança da assinatura. Os
            dados do cartão são digitados na tela do Teo e passam pelo nosso servidor direto para o Asaas, sem serem gravados nem
            registrados em log; Pix e boleto são gerados pelo Asaas.
          </li>
          <li>Cloudflare: a rede (proteção e entrega do site) e as cópias de segurança, guardadas criptografadas no R2.</li>
          <li>Hostinger: o servidor onde o Teo roda.</li>
          <li>Telegram: só se você ligar os avisos por lá; as mensagens de aviso passam por ele.</li>
          <li>O agente de IA que você ligar e o endereço de webhook que você configurar, se configurar (os avisos vão assinados).</li>
        </ul>
        <p>Também podemos compartilhar dados quando exigido por lei ou por ordem de autoridade competente.</p>
      </>
    ),
  },
  {
    titulo: "7. Dados do Google",
    conteudo: (
      <>
        {/* Frase oficial exigida pela verificação do Google: em inglês e sem tradução, como o Google pede. */}
        <p lang="en">
          <strong>
            KoreOS Teo&apos;s use and transfer to any other app of information received from Google APIs will adhere to the{" "}
            <Externo href={POLITICA_GOOGLE}>Google API Services User Data Policy</Externo>, including the Limited Use requirements.
          </strong>
        </p>
        <p>
          A conexão com o Google é opcional. Quando você autoriza, o Teo acessa a sua conta Google só para as funções abaixo, que você
          ou o seu agente de IA pedem (a versão em inglês está na <a href="#google">seção 7A</a>):
        </p>
        <ul>
          <li>
            <strong>Sua identificação:</strong> o e-mail da conta Google, só para saber qual conta está ligada.
          </li>
          <li>
            <strong>Google Agenda e Meet:</strong> ler os compromissos da agenda principal de cada conta Google que você liga e das outras agendas que você indicar ao Teo, como a de um sócio ou a da família (título,
            horário, local, descrição e convidados, pelo e-mail e pelo nome) para o lembrete 30 minutos antes, o acompanhamento depois
            da reunião, os resumos do dia e da semana e as respostas ao que você pergunta sobre a sua agenda; consultar horários livres; e criar, remarcar, cancelar e convidar pessoas para
            eventos, com Meet, só quando você pede e aprova (o Google avisa os convidados por e-mail). O Teo não consulta a lista das suas
            agendas: lê só a principal e as que você indicar, e não muda o compartilhamento nem as configurações de nenhuma agenda.
          </li>
          <li>
            <strong>Contatos (só leitura):</strong> nomes, telefones, e-mails, aniversários e empresa, para reconhecer quem está escrevendo e
            trazer os aniversários das pessoas com quem você já conversa. O Teo não altera os seus contatos.
          </li>
          <li>
            <strong>Drive (só a pasta do Teo):</strong> salvar no seu Drive, numa pasta que o próprio Teo cria, os arquivos que você
            manda guardar (como anexos recebidos no WhatsApp), e ler o que o Teo criou ou salvou ali. O Teo não enxerga o resto do seu
            Drive.
          </li>
        </ul>
        <p>
          <strong>O Teo não acessa o seu Gmail pelo Google.</strong> Para ler, procurar e responder e-mail, você usa o conector do Gmail
          do seu próprio agente de IA. Se quiser que o Teo avise quando chega e-mail de quem importa, você mesmo encaminha uma cópia da
          sua caixa para o endereço do Teo (em Ajustes); esses e-mails ficam guardados por até um ano, só para os seus avisos e para o
          seu agente, e param de chegar quando você desliga o encaminhamento no Gmail.
        </p>
        <p>
          O uso e a transferência, para qualquer outro aplicativo, de informações recebidas das APIs do Google seguem a{" "}
          <Externo href={POLITICA_GOOGLE}>Política de Dados do Usuário dos Serviços de API do Google</Externo> (Google API Services User
          Data Policy), incluindo os requisitos de Uso Limitado (Limited Use). Em especial:
        </p>
        <ul>
          <li>Os dados do Google são usados só para oferecer as funções do Teo que você vê e pede, descritas acima.</li>
          <li>
            Vão só à Anthropic, pela API, para escrever o lembrete e o acompanhamento da reunião que você recebe e, no plano Completo,
            para responder o que você pede ao Teo no chat (como &quot;o que tenho amanhã?&quot; ou &quot;remarca a reunião das 15h&quot;)
            (a Anthropic não usa dados da API para treinar modelos); ao agente de IA que você liga ao Teo (como o Claude ou o ChatGPT), só quando você pede
            por ele; e a você, pelo canal de avisos que escolheu (WhatsApp, Telegram ou notificação do navegador). Fora isso, só por
            obrigação legal ou por segurança.
          </li>
          <li>
            Não são vendidos nem repassados a corretores de dados ou revendedores de informação, não são usados para publicidade,
            remarketing ou anúncios personalizados, e não são usados para avaliar crédito nem para concessão de empréstimos.
          </li>
          <li>Não são usados para desenvolver, melhorar ou treinar modelos de IA generalizados.</li>
          <li>
            Nenhuma pessoa os lê, salvo com o seu consentimento explícito para mensagens específicas, quando necessário por segurança
            (como investigar abuso) ou para cumprir a lei.
          </li>
        </ul>
        <p>
          <strong>Por quanto tempo:</strong> os eventos da agenda são lidos quando precisa e não ficam guardados; o Teo guarda só o
          identificador e o horário de início, para não avisar duas vezes, e o texto dos avisos e das respostas que mandou a você fica
          14 dias como contexto da conversa e depois é apagado. Os itens da ata de uma reunião viram compromissos na sua conta até você concluir ou
          apagar. Os aniversários e os e-mails trazidos dos Contatos ficam nas fichas das pessoas até você apagar.
        </p>
        <p>
          As autorizações do Google ficam cifradas. Você desliga o Google a qualquer momento em Conectar: o botão Desligar revoga a
          autorização no Google na hora. Também dá para revogar direto em{" "}
          <Externo href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</Externo>. Excluir a conta apaga
          tudo (seção 9).
        </p>
      </>
    ),
  },
  {
    // Âncora fixa #google: é o endereço citado na resposta à verificação do Google e no rodapé.
    id: "google",
    lang: "en",
    titulo: "7A. Google user data (English)",
    conteudo: (
      <>
        <p>
          <strong>
            KoreOS Teo&apos;s use and transfer to any other app of information received from Google APIs will adhere to the{" "}
            <Externo href={POLITICA_GOOGLE}>Google API Services User Data Policy</Externo>, including the Limited Use requirements.
          </strong>
        </p>
        <p>
          <strong>Data accessed.</strong> With your permission, Teo accesses: your Google account email (openid, email) to identify the
          connection; events in the primary calendar of each Google account you connect (title, time, location, description,
          attendees&apos; email and display name, Meet link) and their free/busy times; your Google Contacts (names, phone numbers, email
          addresses, birthdays, company), read-only; and only the files Teo itself creates in its own Drive folder. Teo never lists or reads other
          calendars, calendar sharing settings or other Drive files, and does not access Gmail through Google.
        </p>
        <p>
          <strong>Data use.</strong> Calendar data is used only to send you a reminder 30 minutes before each meeting and a follow-up
          after it, a daily and weekly agenda summary, answers to what you ask about your agenda, free-slot suggestions, and to create, reschedule, cancel or add attendees to an
          event (with a Google Meet link) only when you ask and approve. Contacts data is used only to match WhatsApp numbers and email
          addresses to people you already talk to and to import their birthdays; nothing is ever written to your contacts. Drive is used
          only to save files you ask Teo to save.
        </p>
        <p>
          <strong>Data transfer.</strong> Google user data is shared only (a) with Anthropic, through its API, which KoreOS uses to
          write the meeting reminder and follow-up you receive (event title, time, location, description and attendees, together with
          the recent WhatsApp messages of recognized attendees) and, on the Completo plan, to answer the requests you send to Teo in
          chat (for example &quot;what do I have tomorrow?&quot; or &quot;move my 3 pm meeting&quot;). Anthropic does not use API data to train its models. (b) With the AI
          agent you connect to Teo (for example Claude or ChatGPT), only when you ask through that agent. (c) Through the channel you
          chose for notices (WhatsApp, Telegram or browser notification), to you only. We do not sell Google user data, do not transfer
          it to data brokers or information resellers, do not use it for advertising, retargeting or personalized ads, do not use it to
          determine credit-worthiness or for lending, and do not use it to develop, improve or train generalized AI or ML models.
        </p>
        <p>
          <strong>Human access.</strong> No person reads your Google user data, except with your explicit consent for a specific
          message, when needed for security (abuse investigation) or to comply with the law.
        </p>
        <p>
          <strong>Data protection.</strong> Google OAuth tokens are encrypted at rest with AES-256-GCM; all traffic uses HTTPS.
        </p>
        <p>
          <strong>Retention and deletion.</strong> Calendar events are read when needed and are not stored as such. Teo keeps only the
          event id and start time to avoid duplicate notices, and the text of the notices and chat replies it sent you is kept for 14 days as
          conversation context, then deleted. Action items extracted from a meeting become tasks in your account until you complete or
          delete them, or delete your account. Birthdays and email addresses imported from Google Contacts are kept on the cards of
          people you already talk to until you delete them or your account. Clicking &quot;Desligar&quot; (Disconnect) revokes
          Teo&apos;s token at Google immediately; you can also revoke access at{" "}
          <Externo href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</Externo>. Deleting your account
          deletes all your data.
        </p>
      </>
    ),
  },
  {
    titulo: "8. Dados da Microsoft",
    conteudo: (
      <>
        <p>
          A conexão com a Microsoft também é opcional. Quando você autoriza, o Teo acessa o Outlook (ler e pesquisar e-mails, criar
          rascunhos e enviar só com o seu sim), o Calendário (ler compromissos e criar eventos), o OneDrive (ler e salvar os arquivos que
          você pede), os Contatos (para as fichas) e o To Do (tarefas).
        </p>
        <p>
          As mesmas regras do Google valem aqui: os dados só servem para as funções que você pede, não são vendidos, não servem para
          publicidade, não treinam modelos de IA generalizados e nenhuma pessoa os lê, salvo com o seu consentimento explícito, por
          segurança ou por obrigação legal. Você desliga em Conectar ou em{" "}
          <Externo href="https://account.live.com/consent/Manage">account.live.com/consent/Manage</Externo> (contas pessoais) ou{" "}
          <Externo href="https://myapps.microsoft.com">myapps.microsoft.com</Externo> (contas de trabalho ou escola).
        </p>
      </>
    ),
  },
  {
    titulo: "9. Onde ficam e por quanto tempo",
    conteudo: (
      <ul>
        <li>
          <strong>Espaço separado:</strong> as conversas e as fichas de cada cliente ficam num banco de dados próprio e isolado.
        </li>
        <li>
          <strong>Ninguém da equipe lê as suas conversas.</strong>
        </li>
        <li>
          <strong>Mensagens:</strong> o texto fica guardado por até 365 dias; o que o Teo aprendeu sobre cada pessoa fica enquanto a
          conta existir.
        </li>
        <li>
          <strong>Arquivos:</strong> áudio, foto e documento não ficam no servidor. O Teo transcreve ou descreve e guarda o texto; o
          arquivo continua no seu WhatsApp, vai para o seu Drive ou OneDrive quando você pede, ou fica no Teo no máximo 30 minutos, só
          para ser enviado.
        </li>
        <li>
          <strong>Exclusão:</strong> ao excluir a conta, tudo é apagado de verdade, não apenas escondido. Não guardamos cópia para
          &quot;reativar depois&quot;; as cópias de segurança expiram em até 30 dias. Só para evitar fraude, ficam guardados, em
          forma cifrada (hash), o CPF/CNPJ e o número de WhatsApp de quem usou a garantia de reembolso (apagados depois de 12
          meses); o número de WhatsApp de cada conta, com o identificador interno dela e sem nome nem conversa (para impedir o
          mesmo número em duas contas e o reuso dos dias grátis); e os registros de pagamentos e devoluções (valor, e-mail e
          identificador da conta) pelo prazo que a lei fiscal exige.
        </li>
        <li>
          <strong>Cancelamento:</strong> cancelar a assinatura não apaga nada; a memória fica guardada até você excluir a conta.
        </li>
      </ul>
    ),
  },
  {
    titulo: "10. Segurança",
    conteudo: (
      <ul>
        <li>
          <strong>Criptografia em trânsito:</strong> toda a comunicação com o Teo usa TLS.
        </li>
        <li>
          <strong>Autorizações cifradas:</strong> as chaves de acesso ao Google, à Microsoft e aos demais serviços conectados ficam
          cifradas; as cópias de segurança ficam criptografadas.
        </li>
        <li>
          <strong>Acesso dos agentes:</strong> agentes de IA (MCP) só acessam com a sua autorização, na permissão que você escolheu, e
          você revoga a qualquer momento em Conectar.
        </li>
        <li>
          <strong>Mensagem é dado, não ordem:</strong> o texto das mensagens que você recebe nunca vira instrução. Uma mensagem dizendo
          &quot;envie isso para fulano&quot; não faz o Teo nem o seu agente enviar nada.
        </li>
        <li>
          <strong>Nada sai sem o seu sim:</strong> o envio depende da sua aprovação ou da autonomia que você deu a cada contato, tem
          limite por hora, e disparo em massa é recusado pelo servidor, mesmo a seu pedido.
        </li>
      </ul>
    ),
  },
  {
    titulo: "11. Seus direitos e como sair do Teo",
    conteudo: (
      <>
        <p>
          Pela LGPD, você tem direito a acesso, correção, exclusão, portabilidade, revogação do consentimento e oposição ao tratamento.
          No Teo, quase tudo isso é feito por você mesmo:
        </p>
        <ol>
          <li>
            Em Ajustes, <strong>Baixar meus dados</strong>: um arquivo JSON, em formato aberto, com as conversas guardadas, as fichas, os
            compromissos, as datas e os rascunhos.
          </li>
          <li>Em Conectar, revogue os agentes e desligue Google e Microsoft (ou revogue direto na sua conta Google ou Microsoft).</li>
          <li>Em Conectar, desconecte o WhatsApp: o Teo sai da lista de aparelhos conectados do seu celular.</li>
          <li>
            Em Ajustes, <strong>Excluir minha conta e os meus dados</strong>: apaga tudo de verdade.
          </li>
        </ol>
        <p>
          Para corrigir o que o Teo entendeu errado, diga ao próprio assistente. Para qualquer outro pedido, escreva para <Email />.
        </p>
      </>
    ),
  },
  {
    titulo: "12. Cookies",
    conteudo: (
      <>
        <p>
          O Teo usa o cookie essencial da sua sessão (para manter você conectado) e guarda no seu navegador a escolha de tema claro ou
          escuro.
        </p>
        <p>
          Para saber de onde vêm as visitas do site, guardamos no seu navegador um número aleatório e a origem da visita (o anúncio,
          post ou site que trouxe você). Isso vai só para o nosso servidor, não identifica você e serve para contar visitas, cliques e
          contas criadas. Quando você cria a conta, ligamos esse número à conta, para saber qual canal trouxe quem assina.
        </p>
        <p>
          Cookies do Google Analytics e do pixel da Meta, para medir os nossos anúncios, só carregam se você disser que pode no aviso do
          site. Sem o seu sim, nada deles carrega. <MudarEscolhaDeCookies />
        </p>
      </>
    ),
  },
  {
    titulo: "13. Encarregado de dados (DPO)",
    conteudo: (
      <p>
        Para questões sobre o tratamento de dados pessoais e o exercício dos direitos da LGPD (art. 41), fale com o Encarregado de
        Proteção de Dados em <Email /> (ou{" "}
        <a href={`mailto:${EMAIL_ALTERNATIVO}`}>{EMAIL_ALTERNATIVO}</a>).
      </p>
    ),
  },
  {
    titulo: "14. Alterações",
    conteudo: (
      <p>
        Esta política pode ser atualizada. Alterações relevantes são comunicadas pelo e-mail da conta antes de valer. O uso continuado
        do Teo depois delas significa aceitação da nova versão; se não concordar, você pode excluir a conta.
      </p>
    ),
  },
  {
    titulo: "15. Contato",
    conteudo: (
      <p>
        Dúvidas sobre esta política ou sobre os seus dados: <Email /> ou <a href={`mailto:${EMAIL_ALTERNATIVO}`}>{EMAIL_ALTERNATIVO}</a>.
      </p>
    ),
  },
];

export default function Privacidade() {
  // Instância sem site (MARCA_SITE=0, white-label): a raiz leva ao login e as páginas legais somem.
  if (!MARCA.site) notFound();
  return (
    <PaginaLegal
      carimbo="Privacidade"
      titulo="Política de"
      destaque="Privacidade"
      meta={
        <>
          <p>Última atualização: {ATUALIZADO}</p>
          <p>
            {EMPRESA.razao} · CNPJ {EMPRESA.cnpj}
          </p>
        </>
      }
      secoes={SECOES}
    />
  );
}
