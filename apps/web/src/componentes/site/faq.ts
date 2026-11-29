import { DIAS_GARANTIA, PRECO_MENSAL } from "./constantes";

/** Perguntas da landing. Resposta honesta: nada que o produto não cumpra. */
// Pergunta que mais trava a compra: quem ainda não usa um agente (copy-squad, 28/11/2026).
const SEM_AGENTE = {
  q: "Não uso Claude nem ChatGPT. Serve pra mim?",
  a: "Serve, no plano Completo. Nele o Teo tem cérebro próprio: você conversa com ele direto no grupo do Teo no WhatsApp, por texto ou áudio, com um uso generoso por dia (você acompanha em porcentagem, como no Claude). Nos planos Solo e Duo, quem conversa com você é o agente que você já usa (Claude, ChatGPT ou outro com MCP).",
};

export const FAQS: { q: string; a: string }[] = [
  {
    q: "Preciso pagar o Claude ou o ChatGPT à parte?",
    a: `Nos planos Solo e Duo, sim: você usa o agente de IA que já tem (Claude, ChatGPT ou outro com MCP), e os R$ ${PRECO_MENSAL} do Solo são só do Teo. Nesses planos o agente é quem conversa com você; o Teo é a memória e as mãos, e mostra o passo a passo para ligar o seu. No plano Completo, não: o cérebro do Teo já vem incluído, e ligar um agente fica opcional.`,
  },
  SEM_AGENTE,
  {
    q: "Como o Teo se liga ao meu WhatsApp?",
    a: "Como um aparelho conectado, do mesmo jeito que o WhatsApp Web: você confirma no celular e pronto. Funciona com o WhatsApp comum e com o WhatsApp Business. O Teo foi feito para usar o WhatsApp como uma pessoa usa: lê muito, envia pouco, só com o seu sim e nunca em massa.",
  },
  {
    q: "Alguém do Teo lê as minhas conversas?",
    a: "Não. As suas conversas ficam guardadas para o seu Teo e o seu agente, num espaço separado para cada cliente, e ninguém da equipe lê o que você conversa.",
  },
  {
    q: "Funciona no celular?",
    a: "Funciona. O Teo fica ligado no servidor, e o seu WhatsApp continua no seu celular como sempre. Os avisos chegam no grupo 🤖 Teo, que aparece no seu próprio WhatsApp, com notificação como qualquer conversa; se preferir, também pelo Telegram ou por notificação do site. Você conversa com o seu agente pelo app dele (o do Claude ou o do ChatGPT, por exemplo).",
  },
  {
    q: "O Teo manda mensagem sozinho?",
    a: "Não, a não ser que você queira. O agente prepara o rascunho e você aprova antes de sair. Se quiser, pode dar autonomia a um contato específico, e só a ele. Disparo em massa não sai nem a pedido: texto parecido para muitas conversas é recusado, para proteger o seu número.",
  },
  {
    q: "E os meus dados?",
    a: "Seus dados não treinam IA. Os arquivos que chegam pelo WhatsApp vão para o seu Google Drive ou OneDrive, não ficam guardados no servidor do Teo. Você pode baixar tudo o que o Teo sabe e excluir a conta quando quiser. Os detalhes estão na política de privacidade, seguindo a LGPD.",
  },
  {
    q: "Quais contas ele conecta?",
    a: "O seu WhatsApp, comum ou Business (o histórico real, não um número novo), o Google (Agenda com Meet, Contatos e uma pasta no Drive) e a Microsoft (Outlook e OneDrive). E o seu agente de IA, pelo MCP. O Gmail você lê e responde pelo conector do seu agente; para o Teo avisar o que chega, basta encaminhar a caixa para ele.",
  },
  {
    q: "Como eu cancelo?",
    a: `Sem fidelidade: você cancela quando quiser. Se cancelar nos ${DIAS_GARANTIA} primeiros dias, devolvemos tudo o que você pagou, sem pergunta. O pagamento é por Pix, boleto ou cartão.`,
  },
  {
    q: "Preciso de convite?",
    a: "Não. Crie a conta, assine e conecte o WhatsApp. O Teo ainda está em beta: se algo não funcionar como você espera, escreva para teo@mail.koreos.pro.",
  },
];
