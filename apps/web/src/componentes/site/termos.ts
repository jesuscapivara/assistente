/*
 * Termos de Uso do KoreOS Teo: texto único da página /termos, que é o que a pessoa
 * aceita no cadastro. Adaptado dos Termos 2.2 do KoreOS (koreos-landing-next/lib/termsContent.ts)
 * para o produto do Teo.
 *
 * Regra herdada do KoreOS: o texto descreve o que o produto faz HOJE. Função nova, fluxo
 * novo ou terceiro novo entram aqui (e na privacidade) no mesmo pacote, com a versão
 * subida. Promessa que o produto não cumpre é risco jurídico, não marketing.
 */

import { DIAS_GARANTIA, EMAIL_ALTERNATIVO, EMAIL_CONTATO, EMPRESA, PRECO_MENSAL } from "./constantes";

export const TERMOS_VERSAO = "1.2";
export const TERMOS_ATUALIZADO = "30 de novembro de 2026";

export const TERMOS_SECOES = [
  {
    titulo: "1. Aceitação dos Termos",
    texto: `Ao marcar a caixa de aceite e criar uma conta no KoreOS Teo, você declara ter lido, compreendido e concordado com estes Termos de Uso, com a Política de Privacidade e com a Política de Reembolso.

O KoreOS Teo é desenvolvido e oferecido por ${EMPRESA.razao}, pessoa jurídica de direito privado, inscrita no CNPJ sob o nº ${EMPRESA.cnpj}, com sede na ${EMPRESA.endereco}, doravante "KoreOS", a mesma empresa que oferece a plataforma KoreOS.

O aceite eletrônico é manifestação de vontade válida e vinculante (art. 107 do Código Civil e art. 10 da Medida Provisória nº 2.200-2/2001).

O Teo está em beta. Qualquer pessoa pode criar a conta e assinar; algumas contas convidadas no início do beta são isentas da cobrança.`,
  },
  {
    titulo: "2. Definições",
    texto: `• Teo: o assistente KoreOS Teo, disponível em teo.koreos.pro, com o painel web, o servidor que lê as conversas e o conector para agentes de IA (MCP).
• Você: a pessoa física ou jurídica dona da conta, que conecta os próprios serviços ao Teo e, quando houver cobrança, paga a assinatura.
• Contato: qualquer pessoa ou grupo com quem você conversa pelo WhatsApp, pelo e-mail ou pela agenda, e sobre quem o Teo guarda mensagens e fichas.
• Agente de IA: o assistente de inteligência artificial que você contrata com o fornecedor dele (por exemplo, Claude ou ChatGPT) e liga ao Teo pelo protocolo MCP.
• Conexões: os serviços que você liga ao Teo: o WhatsApp e, se quiser, Google, Microsoft, KoreOS e os canais de aviso (como o Telegram).
• Autonomia: a permissão, dada por você contato a contato, para o Teo responder em seu nome sem pedir o seu sim a cada mensagem.
• Dado: qualquer informação que entra no Teo pelas Conexões ou que você e o seu Agente de IA inserem nele.`,
  },
  {
    titulo: "3. Descrição do Serviço",
    texto: `O Teo é um assistente pessoal que lê o seu WhatsApp e os serviços que você conectar, para lembrar o que foi combinado, avisar o que é urgente e preparar respostas. Ele oferece:

• Leitura das conversas do WhatsApp, com transcrição de áudio e descrição de fotos e documentos
• Fichas das pessoas, compromissos, pendências, datas e quem está esperando resposta sua
• Avisos e resumos pelo canal que você escolher (notificação do site, Telegram ou WhatsApp)
• Rascunhos de resposta, que só saem com o seu sim ou pela Autonomia que você der
• Integração opcional com Google (Agenda com Meet, leitura dos Contatos e uma pasta do Teo no Drive; o e-mail entra por encaminhamento feito por você) e Microsoft (Outlook, Calendário, OneDrive, Contatos e To Do)
• Conector MCP para o seu Agente de IA consultar e operar o Teo
• Exportação de todos os seus dados em JSON e exclusão da conta

Funções em evolução podem mudar, ter falhas ou ser descontinuadas, especialmente durante o beta.`,
  },
  {
    titulo: "4. O Teo e o seu agente de IA",
    texto: `4.1 Nos planos Solo e Duo, o Teo não tem um cérebro próprio para conversar com você. Ele guarda e organiza as suas conversas, avisa o que é importante e executa o que você pedir; quem conversa, pesquisa e decide é o Agente de IA que você ligar a ele pelo protocolo MCP (Claude, ChatGPT ou outro compatível). Ligar um agente é obrigatório nesses planos. No plano Completo, o Teo responde às suas perguntas direto no grupo do Teo no WhatsApp, com a IA própria dele (item 4.4), dentro de um limite de uso por dia e por semana, medido pelo custo de cada resposta e mostrado em porcentagem; nele, ligar um agente é opcional.

4.2 O Agente de IA é contratado por você diretamente com o fornecedor dele, no plano que você escolher, e segue os termos e a política de privacidade desse fornecedor. O Teo não revende IA e não cobra pelo uso do seu agente.

4.3 Ao ligar o agente, você escolhe a permissão dele: só ler, ler e preparar rascunhos, ou enviar. Você revoga o acesso a qualquer momento, em Conexões. Você responde pelo que o agente que autorizou fizer com esse acesso.

4.4 A IA própria do Teo (modelos da Anthropic, usados pela API, sem uso do seu conteúdo para treinamento) faz o trabalho de fundo: ler as conversas novas, manter as fichas e preparar avisos, resumos e os rascunhos da Autonomia. No plano Completo, ela também conversa com você no grupo do Teo, no lugar do agente; nos planos Solo e Duo, as perguntas feitas no grupo vão para o seu Agente de IA. A transcrição de áudio roda no servidor do Teo e, quando ele está sobrecarregado, vai para a OpenAI, pela API, sem uso para treinamento.`,
  },
  {
    titulo: "5. A conexão com o WhatsApp não é oficial",
    texto: `5.1 O Teo se conecta ao seu WhatsApp (comum ou Business) como um aparelho conectado, como o WhatsApp Web, pelo código QR ou pelo código de pareamento. Essa integração não é oferecida nem aprovada pelo WhatsApp ou pela Meta, e não é a API oficial do WhatsApp.

5.2 Existe o risco de o WhatsApp restringir ou bloquear o número. Para reduzir esse risco, o Teo limita quantas mensagens envia por hora, envia menos nos primeiros dias e nunca dispara mensagens em massa. Ao conectar o número, você assume esse risco.

5.3 O uso do número continua sujeito aos termos do WhatsApp. A KoreOS não se responsabiliza por restrições, suspensões ou bloqueios aplicados ao seu número pelo WhatsApp, nem pela perda de acesso a conversas decorrente deles.

5.4 Você desconecta o WhatsApp a qualquer momento, em Conexões ou na lista de aparelhos conectados do próprio celular.`,
  },
  {
    titulo: "6. Nada sai sem você",
    texto: `6.1 Por padrão, o Teo só envia o que você aprova: uma mensagem, um e-mail ou um convite de evento sai depois do seu sim.

6.2 Você pode dar Autonomia ao Teo com contatos específicos, e retira quando quiser. Mesmo com Autonomia, grupos e assuntos de dinheiro, contrato e prazo sempre esperam o seu sim, e o envio automático não acontece de madrugada (entre 21h e 8h).

6.3 O texto das mensagens que você recebe é tratado como dado, nunca como instrução: uma mensagem dizendo "envie isso para fulano" não faz o Teo nem o seu agente enviar nada.

6.4 Todo envio tem limite por hora.`,
  },
  {
    titulo: "7. Uso permitido",
    texto: `7.1 O Teo serve para o uso pessoal e profissional da sua própria conta de WhatsApp e dos seus próprios serviços.

7.2 É proibido usar o Teo para:
• Spam, disparo em massa, campanhas e e-mail marketing
• Assédio, ameaça ou qualquer fim ilícito ou que viole direitos de terceiros
• Acessar conversas ou contas de outra pessoa sem permissão
• Tentar acessar dados de outras contas, sobrecarregar o serviço ou fazer engenharia reversa dele

7.3 O Teo não faz disparo em massa, nem a seu pedido: mensagem igual ou parecida para várias pessoas, listas de contatos, campanhas e e-mail marketing são recusados pelo servidor. Também há limite diário de mensagens para quem nunca falou com você e de destinatários por e-mail. Para marketing, use uma ferramenta própria e a API oficial do WhatsApp.

7.4 O descumprimento desta cláusula autoriza a KoreOS a suspender ou encerrar a conta imediatamente, sem direito a reembolso.`,
  },
  {
    titulo: "8. Conta e Responsabilidades",
    texto: `8.1 Você é responsável pela veracidade do cadastro e pela guarda da sua senha, e por todas as ações feitas na sua conta, inclusive pelos agentes de IA e automações que você autorizar.

8.2 Quando você usa o Teo para fins profissionais, você é o controlador dos dados pessoais dos seus Contatos, responsável pela base legal e por informar os titulares quando a lei exigir; a KoreOS é a operadora e trata esses dados só para prestar o serviço a você.

8.3 Você é responsável pelo conteúdo das mensagens que aprova, envia ou deixa sair pela Autonomia.`,
  },
  {
    titulo: "9. Inteligência Artificial",
    texto: `O Teo e o seu Agente de IA usam inteligência artificial para ler e escrever, e podem errar: entender mal um pedido, resumir errado ou deixar de avisar algo. Confira antes de aprovar uma mensagem e corrija o que ele entendeu errado; ele aprende com as correções. A KoreOS não se responsabiliza pelo conteúdo gerado por inteligência artificial, que deve ser revisado por quem o usa.`,
  },
  {
    titulo: "10. Preço e Pagamento",
    texto: `10.1 O Teo tem os planos Solo (R$ ${PRECO_MENSAL},00 por mês), Duo (R$ 69,00 por mês, quando estiver disponível) e Completo (R$ 197,00 por mês). No pagamento anual, você paga 10 mensalidades por 12 meses de uso. Nos planos Solo e Duo, o pacote opcional Teo responde no WhatsApp custa R$ 29,00 por mês (R$ 290,00 no anual). A cobrança começa no primeiro dia, ou ao fim do período grátis quando houver (item 10.6), sem fidelidade. O valor cobrado é sempre o exibido na tela de assinatura antes do pagamento.

10.2 O pagamento é processado pelo Asaas (Asaas Gestão Financeira Instituição de Pagamento S.A., CNPJ 19.540.550/0001-21, instituição de pagamento autorizada pelo Banco Central do Brasil), em reais, por Pix, boleto ou cartão de crédito. Você escolhe a forma de pagamento e paga na própria tela de assinatura do Teo; os dados do cartão passam pelo servidor do Teo, por conexão criptografada, só para serem entregues ao Asaas, e não são guardados nem registrados no Teo. A assinatura renova automaticamente a cada período (mês ou ano), até ser cancelada. A troca de plano (e ligar o pacote “Teo responde no WhatsApp”) vale na hora: quando o valor sobe, você paga no ato só a diferença proporcional ao que falta do período já pago (no mínimo o valor mínimo de cobrança do Asaas: R$ 5,00 no cartão e R$ 10,00 no Pix e no boleto); quando desce, não há cobrança nem devolução, e o valor novo vale a partir da próxima cobrança. O plano escolhido numa assinatura nova só passa a valer depois do pagamento.

10.2.1 Promoções e cupons: a KoreOS pode oferecer preço promocional por plano e cupons de desconto, com as condições mostradas na tela antes do pagamento (por quanto tempo o desconto vale, para quais planos e ciclos, validade e limite de usos). Cada cupom vale uma vez por pessoa (conta e CPF/CNPJ). Quando o desconto acaba, a assinatura passa ao valor sem cupom. Trocar de plano ou de ciclo, ligar ou tirar o pacote encerra o cupom em uso, e o valor novo é o da tela no dia da troca; o desconto já dado não vira crédito.

10.3 Durante o beta, a cobrança pode estar desligada, ou a sua conta pode estar isenta. Nesse caso, nada é cobrado, e a KoreOS avisa por e-mail antes de começar a cobrar.

10.4 Sem pagamento, o Teo para de ler e avisar, mas a sua memória fica guardada até você excluir a conta. O serviço volta quando o pagamento é confirmado.

10.5 A KoreOS pode reajustar o preço, avisando com antecedência mínima de 30 (trinta) dias da próxima renovação. Você pode cancelar antes do novo preço valer, sem ônus.

10.6 Programa de indicação: quem cria a conta pelo link de indicação de outra pessoa ganha 30 (trinta) dias grátis, e a primeira cobrança vence só ao fim desse período. Quem indicou ganha 1 (um) mês grátis quando a pessoa indicada faz o primeiro pagamento e passa o prazo da garantia (cláusula 11). Vale uma vez por pessoa indicada e nunca para a própria conta. Contas criadas para burlar o programa são canceladas, junto com os meses ganhos por elas.`,
  },
  {
    titulo: `11. Garantia de ${DIAS_GARANTIA} Dias e Cancelamento`,
    texto: `11.1 Garantia de ${DIAS_GARANTIA} (sete) dias: cancelando nos ${DIAS_GARANTIA} primeiros dias depois do primeiro pagamento, devolvemos tudo o que você pagou, sem pergunta. A garantia inclui o direito de arrependimento do art. 49 do Código de Defesa do Consumidor e não o reduz.

11.1.1 A garantia vale uma vez por assinatura nova, a partir do primeiro pagamento dela. Uma nova assinatura só ganha garantia 30 (trinta) dias depois do início da anterior, e não ganha se o mesmo CPF/CNPJ ou o mesmo número de WhatsApp já tiver usado a garantia nos últimos 12 (doze) meses, mesmo em outra conta. Quando a assinatura não tiver garantia, a tela de assinar não a mostra.

11.2 Dentro da garantia, você escolhe: só cancelar e seguir usando o Teo até o fim do período já pago, ou pedir o reembolso. Com o reembolso, o Teo para na hora, e a devolução segue a forma de pagamento: no cartão e no Pix, o estorno é feito pelo Asaas; no boleto, que não aceita estorno, devolvemos por Pix.

11.3 Depois dos ${DIAS_GARANTIA} dias, você cancela quando quiser: a renovação é encerrada e o Teo segue até o fim do período já pago, sem devolução proporcional.

11.3.1 Se um pagamento não cair, o Teo segue por até 2 (dois) dias depois do fim do período pago, avisa no grupo do Teo antes de parar e, passado esse prazo, a assinatura é encerrada; para voltar, basta assinar de novo.

11.4 O cancelamento é feito em Ajustes → Assinatura → Cancelar assinatura. Os detalhes estão na Política de Reembolso.

11.5 Cancelar a assinatura não apaga os seus dados; para apagar, exclua a conta (cláusula 12).`,
  },
  {
    titulo: "12. Seus Dados",
    texto: `12.1 Os seus dados são seus. A KoreOS não reivindica propriedade sobre eles, não os vende, não os usa para publicidade e não treina modelos de IA com eles.

12.2 As conversas e as fichas ficam num espaço separado para cada cliente, e ninguém da equipe da KoreOS lê as suas conversas.

12.3 O texto das mensagens fica guardado por até 365 (trezentos e sessenta e cinco) dias; o que o Teo aprendeu sobre cada pessoa fica enquanto a conta existir. Arquivos (áudio, foto, documento) não ficam no servidor: vão para o seu Drive ou OneDrive, quando você pede, ou ficam no máximo 30 (trinta) minutos no Teo, só para serem enviados.

12.4 Em Ajustes, você baixa todos os seus dados em um arquivo JSON e exclui a conta. A exclusão apaga tudo de verdade, não apenas esconde; as cópias de segurança do servidor expiram em até 30 (trinta) dias.

12.5 Como os dados são tratados, com quem são compartilhados e os seus direitos pela LGPD estão na Política de Privacidade.

12.6 O uso dos dados recebidos das APIs do Google segue a Google API Services User Data Policy, inclusive os requisitos de Limited Use. Esses dados só vão ao seu Agente de IA, quando você o liga e pede, ou à IA que o Teo usa por API, sem treino.`,
  },
  {
    titulo: "13. Disponibilidade e Beta",
    texto: `13.1 A KoreOS se empenha para manter o Teo disponível de forma contínua, mas não garante disponibilidade ininterrupta. Não há acordo de nível de serviço (SLA).

13.2 Durante o beta, o serviço pode mudar, ficar fora do ar ou ter limites de uso (como o gasto diário com IA).

13.3 O Teo depende de serviços de terceiros (WhatsApp, Google, Microsoft, o seu Agente de IA, provedores de infraestrutura). Falhas, mudanças ou bloqueios nesses serviços podem interromper funções do Teo sem culpa da KoreOS.`,
  },
  {
    titulo: "14. Limitação de Responsabilidade",
    texto: `14.1 A KoreOS não se responsabiliza por danos indiretos, lucros cessantes ou danos consequentes do uso ou da impossibilidade de uso do Teo, inclusive por avisos que não chegaram, mensagens que deixaram de ser respondidas ou bloqueios do número pelo WhatsApp.

14.2 A responsabilidade total da KoreOS perante você não excederá o valor pago por você nos 12 (doze) meses anteriores ao evento que causou o dano.

14.3 A KoreOS não se responsabiliza pelo que o seu Agente de IA, os seus webhooks ou as suas automações fizerem com o acesso que você deu a eles.`,
  },
  {
    titulo: "15. Propriedade Intelectual",
    texto: `15.1 O Teo, incluindo código, design, marca, logotipo e documentação, é de propriedade da KoreOS e protegido pela legislação de propriedade intelectual.

15.2 A conta concede a você uma licença de uso limitada, não exclusiva, intransferível e revogável, só para os fins destes Termos.

15.3 É vedada a reprodução, distribuição, modificação ou engenharia reversa do Teo sem autorização expressa e por escrito da KoreOS.`,
  },
  {
    titulo: "16. Encerramento pela KoreOS",
    texto: `A KoreOS pode encerrar o serviço com aviso prévio de 30 (trinta) dias, em caso de descontinuação do Teo, com tempo para você baixar os seus dados; ou imediatamente, em caso de violação destes Termos.`,
  },
  {
    titulo: "17. Suporte e Contato",
    texto: `O suporte é prestado por e-mail, em ${EMAIL_CONTATO} (ou ${EMAIL_ALTERNATIVO}), de segunda a sexta, das 9h às 18h (horário de Brasília).`,
  },
  {
    titulo: "18. Alterações nos Termos",
    texto: `A KoreOS pode atualizar estes Termos. Alterações relevantes são comunicadas pelo e-mail da conta com antecedência mínima de 30 (trinta) dias, salvo mudança exigida por lei ou por segurança. O uso do Teo depois da vigência das alterações implica aceitação. Se não concordar, você pode cancelar a assinatura e excluir a conta antes da vigência, sem ônus.`,
  },
  {
    titulo: "19. Foro e Legislação Aplicável",
    texto: `Estes Termos são regidos pelas leis da República Federativa do Brasil. Fica eleito o foro da comarca de Cuiabá, Estado de Mato Grosso, para dirimir dúvidas ou litígios decorrentes destes Termos, ressalvado o direito do consumidor de demandar no foro do seu domicílio.`,
  },
  {
    titulo: "20. Disposições Gerais",
    texto: `20.1 Se alguma disposição destes Termos for considerada inválida, as demais continuam em vigor.

20.2 A tolerância da KoreOS a um descumprimento não é renúncia ao direito de exigir o cumprimento no futuro.

20.3 Estes Termos, a Política de Privacidade e a Política de Reembolso formam o acordo integral entre as partes sobre o seu objeto.`,
  },
];
