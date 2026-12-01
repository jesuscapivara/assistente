import { DIAS_GARANTIA, PRECO_MENSAL } from "./constantes";

/**
 * Perguntas da landing. Resposta honesta: nada que o produto não cumpra. Ordem por peso da objeção
 * (copy-squad, 30/11/2026, docs/lancamento/estudo-copy.md): primeiro quem não usa IA, depois quem
 * já paga uma, depois o medo de bloqueio. "MCP" só aparece na última.
 */
export const FAQS: { q: string; a: string }[] = [
  {
    q: "Não uso ChatGPT nem Claude. Serve pra mim?",
    a: "Serve, no plano Completo. Nele você conversa com o Teo direto no grupo 🤖 Teo do seu WhatsApp, por texto ou áudio, com um uso generoso por dia que você acompanha na tela. Não precisa assinar nenhuma outra IA.",
  },
  {
    q: "Já pago o ChatGPT ou o Claude. Vou pagar IA duas vezes?",
    a: `Não. No plano Solo (R$ ${PRECO_MENSAL}/mês), você usa o ChatGPT ou o Claude que já tem, e o Teo dá a ele a memória do seu WhatsApp, da agenda e dos arquivos. Você pergunta por lá, como já faz. O Teo mostra o passo a passo para ligar.`,
  },
  {
    q: "Posso ter o meu número bloqueado?",
    a: "O Teo se conecta como o WhatsApp Web, que não é um caminho oficial para assistentes, então existe um risco. Ele é pequeno quando o uso parece de gente, e o Teo foi feito para isso: lê muito, envia pouco, só com o seu sim, com limite de envios por hora, menos envios nos primeiros dias e nada de mensagem em massa, nem se você pedir.",
  },
  {
    q: "Alguém do Teo lê as minhas conversas?",
    a: "Não. As suas conversas ficam num espaço separado para cada cliente, e ninguém da equipe lê o que você conversa. Elas não são usadas para treinar IA.",
  },
  {
    q: "O Teo manda mensagem sozinho?",
    a: "Não, a não ser que você queira. Toda resposta nasce como rascunho e só sai quando você aprova. Se quiser, pode dar autonomia a um contato específico, e só a ele. Mensagem igual para muita gente é recusada, mesmo a seu pedido, para proteger o seu número.",
  },
  {
    q: "As pessoas com quem eu converso vão saber?",
    a: "Não aparece nada para elas. O seu WhatsApp continua igual no seu celular. Quando uma resposta sai, ela sai do seu número, com o texto que você aprovou.",
  },
  {
    q: "Funciona no celular?",
    a: "Funciona. Os avisos chegam no grupo 🤖 Teo, que aparece no seu próprio WhatsApp, com notificação como qualquer conversa. Se preferir, também pelo Telegram ou por notificação do site.",
  },
  {
    q: "Funciona com o WhatsApp Business?",
    a: "Funciona com o WhatsApp comum e com o Business, com o histórico real, não um número novo.",
  },
  {
    q: "E o meu e-mail e a agenda?",
    a: "Você liga o Google (Agenda com Meet, Contatos e uma pasta no Drive) ou a Microsoft (Outlook e OneDrive). Para o Teo avisar o e-mail que chega do Gmail, basta encaminhar a caixa para ele.",
  },
  {
    q: "E os meus dados?",
    a: "São seus. Não treinam IA, os arquivos vão para o seu Drive ou OneDrive e não ficam guardados no Teo, e você pode baixar tudo e excluir a conta quando quiser. Os detalhes estão na política de privacidade, seguindo a LGPD.",
  },
  {
    q: "A conta do Teo é a mesma do KoreOS?",
    a: "Não. O Teo tem conta própria: você cria em teo.koreos.pro, com o seu e-mail, mesmo que já use o KoreOS no escritório.",
  },
  {
    q: "Como eu cancelo?",
    a: `Sem fidelidade: você cancela quando quiser, na própria tela. Se cancelar nos ${DIAS_GARANTIA} primeiros dias, devolvemos tudo o que você pagou, sem pergunta.`,
  },
  {
    q: "Quais assistentes de IA funcionam no plano Solo?",
    a: "O ChatGPT, o Claude e outros que aceitam conectores no padrão MCP. O Teo mostra o passo a passo de cada um. O Teo ainda está em beta: se algo não funcionar como você espera, escreva para teo@mail.koreos.pro.",
  },
];
