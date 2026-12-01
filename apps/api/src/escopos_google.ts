/**
 * Escopos do Google do KoreOS Teo e as perguntas "a conta autorizou isto?". Ficam fora de
 * `produto.ts` (que sobe o servidor ao ser importado) para os testes conferirem o que o produto
 * pede ao Google: a verificação OAuth reprova escopo maior do que o código usa.
 */

/**
 * O que o produto pede ao Google ao "Ligar Google".
 *
 * Sem Gmail e sem o Drive inteiro (28/11/2026): são escopos restritos, e a verificação exige
 * avaliação de segurança paga todo ano. E-mail é com o conector do Gmail do agente da pessoa,
 * mais o encaminhamento ao Teo (caixa_email.ts); no Drive, o Teo trabalha na pasta que ele
 * mesmo cria (drive.file). Docs, Planilhas, Apresentações e Tarefas ficam com o conector do
 * Google do agente da pessoa (29/11/2026).
 *
 * Agenda no escopo mínimo (verificação do Google, 30/11/2026): o código só mexe nos eventos da
 * agenda principal (ler, criar com Meet, remarcar, cancelar, convidar) e consulta o livre/ocupado
 * dela. `auth/calendar` daria todas as agendas, o compartilhamento e as configurações, que o Teo
 * não usa. O `calendar.freebusy` vai junto porque o `/freeBusy` não aceita só `calendar.events`
 * (o `horarios_livres` daria 403).
 *
 * Várias agendas (Lucas, 01/12/2026: "tenho várias agendas, inclusive compartilhadas"): o
 * `calendar.events` já alcança os eventos de toda agenda a que a pessoa tem acesso. Saber quais
 * existem pediria o `calendarList` (escopo `calendar.calendarlist.readonly`), que o Lucas decidiu
 * não pedir para não aumentar a verificação: a pessoa (ou o agente dela, pelo conector do Google
 * dele) indica as agendas pelo id, na ferramenta `agendas_do_google` do MCP. Conexão antiga com
 * `auth/calendar` ainda lê a lista sozinha (`agendas()` em google.ts).
 */
export const ESCOPOS_GOOGLE_PRODUTO = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/contacts.readonly",
  "https://www.googleapis.com/auth/drive.file",
];

/** O escopo do Meet avulso (sala sem evento), que o produto não pede. */
export const ESCOPO_MEET_AVULSO = "https://www.googleapis.com/auth/meetings.space.created";

/**
 * Conexão sem escopos registrados é a do assistente pessoal antigo (GOOGLE_ESCOPOS vazio): fica
 * como sempre foi. No produto os escopos vêm sempre da tabela `conexoes`, então vale a regra.
 */
const legado = (escopos: string[]) => !escopos.length;

/** Pode criar sala do Meet sem evento (`criar_meet`)? */
export const temMeetAvulso = (escopos: string[]) => legado(escopos) || escopos.includes(ESCOPO_MEET_AVULSO);

/**
 * Pode procurar arquivos que o Teo não criou no Drive (a transcrição do Meet)? Com `drive.file`
 * a busca nunca acha nada, e chamar mesmo assim é chamada a uma API sem uso.
 */
export const leDriveAlheio = (escopos: string[]) =>
  legado(escopos) || escopos.some((e) => /\/auth\/drive(\.readonly)?$/.test(e));
