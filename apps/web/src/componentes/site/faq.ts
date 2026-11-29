import { DIAS_GARANTIA, PRECO_MENSAL } from "./constantes";

/** Perguntas da landing. Resposta honesta: nada que o produto não cumpra. */
// Pergunta que mais trava a compra: quem ainda não usa um agente (copy-squad, 28/11/2026).
const SEM_AGENTE = {
  q: "Não uso Claude nem ChatGPT. Serve pra mim?",
  a: "Ainda não. O Teo é a memória; quem conversa com você é o agente. Você vai precisar de um agente compatível com MCP, como o Claude ou o ChatGPT, num plano que aceite ligar conectores. Confira isso antes de assinar: a gente prefere perder a venda a fazer você pedir reembolso.",
};

export const FAQS: { q: string; a: string }[] = [
  {
    q: "Preciso pagar o Claude ou o ChatGPT à parte?",
    a: `Você precisa de um agente de IA compatível com MCP, como o Claude ou o ChatGPT, e usa o plano que já tem nele. O Teo não revende IA nem cobra por ela: os R$ ${PRECO_MENSAL} são só do Teo. Ligar um agente é obrigatório, porque é ele quem conversa com você; o Teo é a memória e as mãos. Depois do cadastro, o Teo mostra o passo a passo para ligar o seu.`,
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
    a: "Funciona. O Teo fica ligado no servidor, e o seu WhatsApp continua no seu celular como sempre. Os avisos chegam pelo Telegram ou por notificação no celular, e você conversa com o seu agente pelo app dele (o do Claude ou o do ChatGPT, por exemplo).",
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
    q: "Por que preciso de convite?",
    a: "O Teo está em beta, e a gente abre as vagas aos poucos para acompanhar cada conta de perto. Peça o seu acesso por e-mail e use o mesmo endereço no cadastro.",
  },
];
