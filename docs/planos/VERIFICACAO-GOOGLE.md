# Verificação OAuth do KoreOS Teo: resposta ao checklist do Google

Este relatório junta os achados das quatro frentes (privacidade, escopos, acesso do revisor e página inicial) contra o checklist automático do Google. Nada foi editado nem enviado.

**Conclusão:** ainda não dá para responder ao Google. Há três problemas que reprovam:
1. O escopo completo `auth/calendar` contraria o item "Least Privilege", porque o código só usa a agenda principal e o freeBusy.
2. A política de privacidade não tem a declaração de Limited Use em inglês, não fala de retenção e não cita a Anthropic como quem recebe dados do Google.
3. O vídeo atual mostra o escopo antigo e não demonstra remarcar, cancelar e convidar.

Há também pontos que confundem quem revisa o código: o código ainda chama o Gmail em alguns lugares, o `criar_meet` sempre recebe erro 403 e a leitura de transcrição do Drive nunca encontra nada.

---

## 1. O checklist do Google, item a item

| # | Item do checklist | Situação | Por quê (evidência) | Correção |
|---|---|---|---|---|
| 1 | **Least Privilege / escopos mínimos** | **risco** | `produto.ts:379` pede `auth/calendar`, que dá acesso a todas as agendas, ao compartilhamento e às configurações. O código só usa `calendars/primary/events` e `/freeBusy` com `primary` (`google.ts:149-239`). Não há `calendarList`, ACL nem `settings`. | Trocar por `calendar.events` + `calendar.freebusy`. Só `calendar.events` não serve, porque o `/freeBusy` não aceita esse escopo e o `horarios_livres` daria 403. |
| 2 | Least Privilege: `contacts.readonly` | ok | Só leitura: `people/me/connections` (`proativo.ts:189`) e `searchContacts` (`ferramentas_suite.ts:184`). | Manter. Tirar `names` do `personFields` da importação, porque o campo não é usado lá. |
| 3 | Least Privilege: `drive.file` | ok | Upload e pasta do Teo (`arquivos_nuvem.ts:98-125`). Só alcança arquivos que o próprio Teo criou. | Manter. |
| 4 | **Production-Ready: tudo o que foi pedido funciona** | **risco** | `criar_meet` chama `meet.googleapis.com/v2/spaces` sem o escopo `meetings.space.created` e sempre recebe 403 (`google.ts:223-227`). O prompt do agente manda usar essa ferramenta (`controle.ts:965`). Já `transcricaoNoDrive` (`proativo.ts:495-504`) nunca acha a transcrição do Meet com `drive.file`. | Tirar `criar_meet` do produto e a frase de `controle.ts:965`. Desligar `transcricaoNoDrive` quando o escopo de Drive for só `drive.file`. |
| 5 | Production-Ready: chamadas a APIs não pedidas | **risco** | Ainda há chamadas ao Gmail: `resumo.ts:57`, `mcp.ts:720`, `mcp.ts:929` e `vigia.ts:220/288`. `ESCOPOS_GOOGLE` (`google.ts:77-82`) lista `gmail.*` (é o modo pessoal). No produto essas chamadas dão 403 e o erro some sem aviso. Contradiz a frase "O Teo não acessa o seu Gmail". | Chamar o Gmail só quando ele estiver entre os escopos concedidos. Comentar que `ESCOPOS_GOOGLE` é do modo pessoal. Ajustar `controle.ts:965`, que diz "Você vê a agenda e o Gmail dele". |
| 6 | **Scope Justification** | **risco** | A justificativa fala em "read the user's calendars", no plural, mas o Teo lê a agenda principal de cada conta ligada. Ela também não cita convidados nem e-mail de convite. Não cita a Anthropic. Ficou vaga sobre quem faz as escritas. | Novo texto na seção 3, item C. |
| 7 | **Vídeo: público ou não listado** | nao_verificavel | Não conferi a visibilidade de youtu.be/CHFax3owS7Y. | Conferir no YouTube que está "Não listado". |
| 8 | **Vídeo: consentimento com escopos expandidos** | **falta** | O vídeo atual mostra `auth/calendar`, que vai mudar. | Regravar depois da troca, mostrando o client_id na URL e expandindo cada escopo. |
| 9 | **Vídeo: todos os escopos demonstrados** | **falta** | O vídeo precisa mostrar ler a agenda, horários livres, criar com Meet, remarcar, cancelar e convidar, contatos (aniversário e e-mail) e um arquivo salvo no Drive. | Roteiro na seção 2, item P1-1. |
| 10 | **Vídeo: efeito na conta Google (escrita e exclusão)** | **falta** | Criar, remarcar, cancelar e convidar (`google.ts:161-238`) mexem na agenda e disparam e-mail do Google aos convidados. "Desligar" revoga o token (`produto.ts:574-576`). | Mostrar o Google Agenda ao lado, o e-mail de convite recebido, e `myaccount.google.com/permissions` sem o app depois de "Desligar". |
| 11 | **App Access: credenciais de teste** | **falta** | O login é por e-mail e senha (`auth.ts:88-90`), o cadastro é fechado (beta) e o acesso livre vem do convidado isento com e-mail confirmado (`cobranca.ts:328-410`). | Criar a conta do revisor isenta e mandar as credenciais só pelo campo do Console. |
| 12 | **App Access: sem bloqueio de telefone ou cartão** | **risco** | O OAuth exige WhatsApp conectado antes (`produto.ts:483`, `conexoes/page.tsx:58`). Isso é um bloqueio de telefone. | Lucas pareia antes um chip de teste dele na conta do revisor. O revisor não lê QR nem informa número. |
| 13 | **App Access: passo a passo até o OAuth** | **falta** | O caminho é `/entrar` > Conectar > "Agenda, contatos e arquivos" > cartão Google > "Ligar Google" (`page.tsx:127`, `ConexaoProvedor.tsx:164`). | Texto em inglês na seção 3, item E. |
| 14 | App Access: revisor ver o resumo antes da reunião | **risco** | A central de avisos entrega no grupo Teo ou no Telegram e para no primeiro que funcionar. O push no navegador só vale sem os dois e é inscrito por navegador (`central_avisos.ts:141-156`). | Conta do revisor sem grupo e sem Telegram. Ele liga as notificações do navegador e cria um evento para daqui a 35 a 40 minutos. |
| 15 | **Privacy Policy: Data Access** | **risco** | A seção 7 diz só "ler e criar". Não diz que é só a agenda principal, nem quais campos são lidos, nem remarcar, cancelar, convidar e freeBusy. Não cita `organizations` (lido em `ferramentas_suite.ts:186`) nem openid/email. | Reescrever a seção 7 e criar a 7A em inglês (texto na seção 2, item P0-3). |
| 16 | **Privacy Policy: Data Use** | **risco** | Os usos reais não estão listados: resumo 30 minutos antes, pós-reunião, resumo diário e semanal, ficha do agente MCP, aniversários. | Idem. |
| 17 | **Privacy Policy: Data Transfer** | **risco** | A Anthropic recebe o evento mais a ficha e as 25 últimas mensagens de cada convidado reconhecido (`proativo.ts:55-82`). Os avisos saem pelo WhatsApp, pelo Telegram ou pelo grupo. O agente MCP da pessoa recebe a agenda (`mcp.ts:930`). Nada disso tem nome na seção 7. | Nomear a Anthropic (só pela API, sem treino) e o agente da própria pessoa, que só recebe quando ela pede. |
| 18 | **Privacy Policy: Data Protection** | risco | O AES-256-GCM está confirmado (`cofre.ts:17`). O registro de acesso da equipe não existe no código. | Declarar só o que é verificável. Não escrever "access is logged". |
| 19 | **Privacy Policy: Retention & Deletion** | **falta** | Os avisos (com dados do evento e da ata) ficam 14 dias em `dialogo` (`index.ts:164`, `repo.ts:759`). Os itens tirados da ata viram compromissos sem prazo (`proativo.ts:452-461`). E-mails e aniversários dos Contatos continuam guardados depois de "Desligar" (`produto.ts:557-579`). | Escrever a retenção real e decidir o que fazer com os dados dos Contatos ao desligar. |
| 20 | **Limited Use: uso proibido (anúncios)** | ok | `page.tsx:206`. | Só falta a versão em inglês. |
| 21 | **Limited Use: transferência proibida (venda, corretores de dados, crédito)** | **falta** | Só diz "não vende". Não cita corretores de dados nem crédito. | Acrescentar. |
| 22 | Limited Use: sem treino de IA | ok | `page.tsx:207`. `ia.ts` usa só `@anthropic-ai/sdk`. | Versão em inglês. |
| 23 | Limited Use: transferência a IA de terceiros | **risco** | O agente MCP da pessoa (Claude ou ChatGPT) recebe a agenda. Isso não está descrito como ação pedida e controlada por ela. | Texto da 7A. |
| 24 | Limited Use: ninguém lê | ok | `page.tsx:208-211`. | Versão em inglês. |
| 25 | **Declaração afirmativa de Limited Use hospedada** | **falta** | Existe só em português e só em `/privacidade` (`page.tsx:196-199`). | Frase oficial em inglês na 7A (âncora `#google`) e no rodapé (`Footer.tsx`). |
| 26 | Casos proibidos (disparo em massa, spam) | ok, com ressalva | `anti_disparo.ts` limita mensagens e convites, mas `convidar()` soma convidados novos aos que já existem e o limite de 10 vale por chamada, não por evento (`google.ts:229-236`). | Limitar o total de convidados do evento. |
| 27 | Home e metadata coerentes com os escopos | risco | `(site)/layout.tsx:11`, `page.tsx:72` e `Footer.tsx:13` prometem "e-mail". Contatos não aparecem na home. | Ajustar os textos (seção 2, item P1-4). |
| 28 | Termos citam a User Data Policy | falta | `termos.ts` versão 1.1, 12.1 sem Limited Use. | Criar a 12.6 e subir para a versão 1.2. |
| 29 | CASA | não se aplica | Nenhum escopo restrito. Não pedir `drive.readonly`. | Nada. |
| 30 | App "In production" e redirect URI | nao_verificavel | O redirect é `https://teo.koreos.pro/api/teo/conexoes/google/volta` (`produto.ts:492`). | Conferir no Console. |
| 31 | Mesmo client OAuth do assistente pessoal (que tem Gmail) | nao_verificavel | O produto e o modo pessoal leem a mesma variável `GOOGLE_CLIENT_ID`. | Conferir o `.env` das duas VMs. Se for o mesmo client, separar o assistente pessoal em outro projeto. |

---

## 2. O que mudar antes de responder

### P0: sem isso, a resposta é reprovada

**P0-1. Reduzir o escopo da Agenda.** Arquivo `apps/api/src/produto.ts`, por volta da linha 379, e o comentário das linhas 375-378:
```ts
"https://www.googleapis.com/auth/calendar.events",
"https://www.googleapis.com/auth/calendar.freebusy",
```
- Testar com uma conta nova autorizada só com os escopos novos: `horarios_livres`, criar com Meet, remarcar, cancelar e convidar.
- O ícone em `ConexaoProvedor.tsx:16` (`/auth\/calendar/`) continua casando com os escopos novos. As contas beta só precisam reconectar.
- No Console: Acesso a dados > tirar `.../auth/calendar` e pôr `calendar.events` + `calendar.freebusy`.

**P0-2. Tirar o que falha ou que não é pedido.**
- **`criar_meet`:** não registrar no produto se `meetings.space.created` não estiver entre os escopos concedidos (`ferramentas_google.ts:136-172`). Em `controle.ts:965`, tirar a frase "Para um link de Meet avulso, sem evento, use criar_meet" e trocar "Você vê a agenda e o Gmail dele" por um texto que dependa dos escopos ("Você vê a agenda principal dele" quando não houver Gmail).
- **`transcricaoNoDrive`:** em `proativo.ts:435`, só chamar se os escopos tiverem `drive.readonly` ou `auth/drive`. Ajustar o comentário de `proativo.ts:417-420`.
- **Gmail:** em `resumo.ts:57`, `mcp.ts:720`, `mcp.ts:929` e `vigia.ts:220/288`, fazer a chamada só quando `temGmail(escopos)` for verdadeiro. Em `google.ts:77`, comentar `// ESCOPOS_GOOGLE: só do modo pessoal; o produto usa produto.ts`.
- **`convidar()`** (`google.ts:229-236`): recusar quando `existentes + novos > MAX_DESTINATARIOS_EMAIL`.

**P0-3. Política de privacidade.** Arquivo `apps/web/src/app/(site)/privacidade/page.tsx`.

(a) Logo no topo da seção 7, a frase oficial em inglês:
> KoreOS Teo's use and transfer to any other app of information received from Google APIs will adhere to the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements.

(b) Na seção 7 em português, trocar o item da Agenda por: "ler os compromissos da agenda principal de cada conta Google que você liga (título, horário, local, descrição e convidados, pelo e-mail e pelo nome) para o lembrete 30 minutos antes, o acompanhamento depois da reunião e os resumos do dia e da semana; consultar horários livres; e criar, remarcar, cancelar e convidar pessoas para eventos, com Meet, só quando você pede e aprova (o Google avisa os convidados por e-mail)". Nos Contatos, acrescentar "empresa", ou tirar `organizations` do `readMask` em `ferramentas_suite.ts:186` e `:198`.

(c) Nova subseção `<section id="google" lang="en">`, "7A. Google user data (English)":

> **Data accessed.** With your permission, Teo accesses: your Google account email (openid, email) to identify the connection; events in the primary calendar of each Google account you connect (title, time, location, description, attendees' email and display name, Meet link) and their free/busy times; your Google Contacts (names, phone numbers, email addresses, birthdays, company), read-only; and only the files Teo itself creates in its own Drive folder. Teo never lists or reads other calendars, calendar sharing settings or other Drive files, and does not access Gmail through Google.
>
> **Data use.** Calendar data is used only to send you a reminder 30 minutes before each meeting and a follow-up after it, a daily and weekly agenda summary, free-slot suggestions, and to create, reschedule, cancel or add attendees to an event (with a Google Meet link) only when you ask and approve. Contacts data is used only to match WhatsApp numbers and email addresses to people you already talk to and to import their birthdays; nothing is ever written to your contacts. Drive is used only to save files you ask Teo to save.
>
> **Data transfer.** Google user data is shared only (a) with Anthropic, through its API, which KoreOS uses to write the meeting reminder and follow-up you receive (event title, time, location, description and attendees, together with the recent WhatsApp messages of recognized attendees). Anthropic does not use API data to train its models. (b) With the AI agent you connect to Teo (for example Claude or ChatGPT), only when you ask through that agent. (c) Through the channel you chose for notices (WhatsApp, Telegram or browser notification), to you only. We do not sell Google user data, do not transfer it to data brokers or information resellers, do not use it for advertising, retargeting or personalized ads, do not use it to determine credit-worthiness or for lending, and do not use it to develop, improve or train generalized AI or ML models.
>
> **Human access.** No person reads your Google user data, except with your explicit consent for a specific message, when needed for security (abuse investigation) or to comply with the law.
>
> **Data protection.** Google OAuth tokens are encrypted at rest with AES-256-GCM; all traffic uses HTTPS.
>
> **Retention and deletion.** Calendar events are read when needed and are not stored as such. Teo keeps only the event id and start time to avoid duplicate notices, and the text of the notices it sent you is kept for 14 days as conversation context, then deleted. Action items extracted from a meeting become tasks in your account until you complete or delete them, or delete your account. Birthdays and email addresses imported from Google Contacts are kept on the cards of people you already talk to until you delete them or your account. Clicking "Desligar" (Disconnect) revokes Teo's token at Google immediately; you can also revoke access at myaccount.google.com/permissions. Deleting your account deletes all your data.

O texto de retenção dos Contatos vale enquanto o código não apagar esses dados ao desligar. Se a decisão for apagar em `/desligar` (`produto.ts:557-579`), trocar por "...are deleted when you disconnect Google".

(d) Mudar `ATUALIZADO` (`page.tsx:19`) e publicar junto com os Termos (o comentário das linhas 12-17 pede isso).

**P0-4. Termos.** Arquivo `termos.ts`: criar a 12.6, "O uso dos dados recebidos das APIs do Google segue a Google API Services User Data Policy, inclusive os requisitos de Limited Use. Esses dados só vão ao seu Agente de IA, quando você o liga e pede, ou à IA que o Teo usa por API, sem treino." Subir `TERMOS_VERSAO` para `'1.2'`.

### P1: antes de regravar o vídeo e responder

**P1-1. Roteiro do vídeo** (gravar numa conta com o grupo Teo, ou desligar o grupo depois de gravar). Mostrar nesta ordem:
1. `/entrar`, depois Conectar > Agenda, contatos e arquivos > "Ligar Google".
2. A tela de consentimento com o client_id na barra de endereço, cada escopo expandido e Allow. Voltar com "Conexão feita".
3. Ler a agenda e consultar horários livres.
4. Criar um evento com Meet e um convidado, e mostrar o e-mail de convite do Google.
5. Remarcar e cancelar, com o Google Agenda aberto ao lado.
6. O caminho sem o plano Completo: "confirmo #N" cria o evento no Calendar (`levarParaAgenda`).
7. O resumo que chega 30 minutos antes.
8. `contatos_buscar` e a ficha com o aniversário importado (preparar antes um contato com o mesmo telefone do chip de teste e rodar a importação).
9. `salvar_arquivo` e a pasta do Teo no Drive.
10. "Desligar", e mostrar `myaccount.google.com/permissions` sem o app.

Não mostrar Meet avulso, transcrição, Docs, Planilhas, Tarefas nem Gmail.

**P1-2. Conta do revisor**
- Pôr o e-mail em `CADASTRO_PERMITIDO`, ou o domínio, se já estiver liberado (conferir na VM).
- Criar a conta, confirmar o e-mail e marcar como convidado isento, plano completo, pelo admin. A troca reinicia o processo sozinha.
- Parear o chip de teste.
- Não ligar grupo nem Telegram nessa conta.
- Mandar as credenciais só pelo campo do Console. Depois da aprovação, trocar a senha e tirar o e-mail da lista.

**P1-3. Console**
- Trocar os escopos.
- Colar a nova justificativa (seção 3, item C), conferindo o limite de caracteres do campo.
- Atualizar o link do vídeo.
- Conferir "In production" e o redirect URI.

**P1-4. Site.** Os textos de cada arquivo estão no relatório da frente de início. Em resumo:
- `apps/web/src/app/(site)/layout.tsx:11`, `page.tsx:72` e `Footer.tsx:13`: tirar a promessa de "e-mail" pelo Google, ou dizer "e-mail encaminhado".
- `page.tsx:404`: listar Agenda, Contatos (só leitura) e a pasta do Teo no Drive, com a finalidade de cada um.
- `Footer.tsx`: link "Google user data / Limited Use" para `/privacidade#google`.
- `conexoes/page.tsx:131` e `comecar/page.tsx:262`: "a sua agenda principal" e um link para a política antes do botão "Ligar Google".

### P2: pode vir depois
- Avaliar `calendar.events.owned` no futuro, depois de testar convites recebidos.
- Separar o client OAuth do assistente pessoal, se for o mesmo.
- Tirar `names` do `personFields` em `proativo.ts:189`.

---

## 3. Rascunho da resposta ao Google (inglês)

Itens marcados com **[após aplicar]** só valem depois que as mudanças do P0 e do P1 estiverem publicadas.

---

**Subject:** Re: KoreOS Teo (project assistente-512402), OAuth verification

Hello,

Thank you for the checklist. We audited the app against each item and made the changes below.

**1. Least privilege [após aplicar]**
We replaced `https://www.googleapis.com/auth/calendar` with `https://www.googleapis.com/auth/calendar.events` and `https://www.googleapis.com/auth/calendar.freebusy`. The requested scopes are now: openid, email, calendar.events, calendar.freebusy, contacts.readonly (all read-only) and drive.file. No restricted scopes. The app reads the primary calendar of each Google account the user connects, plus shared calendars the user explicitly adds by calendar ID; it never lists the user's calendars and never reads or changes sharing settings. We also removed code paths that called Google APIs outside the requested scopes.

**2. Scope justification**
- *calendar.events:* list upcoming events in the primary calendar (and in shared calendars the user added) to send a short reminder 30 minutes before each meeting, a follow-up after it, and a daily agenda summary (these need title, time and attendees, so free/busy alone is not enough). Create, reschedule, cancel or add attendees to an event, with a Google Meet link, only when the user asks and approves in their Teo chat. Google then emails the invitation to those attendees. Attendee addresses must be typed by the user, and invitations are limited to 10 per event [após aplicar].
- *calendar.freebusy:* check busy times in those calendars to suggest free slots.
- *contacts.readonly:* match WhatsApp numbers and email addresses to the user's own Google Contacts and import birthdays. Nothing is written.
- *drive.file:* save files the user asks for in a folder Teo creates. Teo only sees files it created.

**3. Demo video [após aplicar]**
New video (unlisted): [LINK]. It shows the consent screen with every scope expanded and the client ID in the address bar, then each scope in use:
- reading the agenda and free slots;
- creating an event with Meet and an attendee, including the invitation email;
- rescheduling and cancelling, with Google Calendar visible;
- the pre-meeting reminder;
- a contact's birthday imported from Google Contacts;
- a file saved in Teo's Drive folder;
- revocation via "Desligar" (Disconnect) and myaccount.google.com/permissions.

**4. App access for the reviewer**
We created a ready-to-use test account. There is no sign-up, phone number, QR code or payment step. A test WhatsApp number is already connected to it. The email and password are provided in the Console's test credentials field [or: in a separate reply]. Steps:
1. Go to https://teo.koreos.pro/entrar and sign in with the test credentials.
2. Click "Conectar" (Connect) in the menu.
3. Scroll to the section "Agenda, contatos e arquivos" (Calendar, contacts and files).
4. On the "Google" card, click "Ligar Google" (Connect Google).
5. Choose your Google account and review the consent screen.
6. You return to the Connect page with "Conexão feita" (Connected).
7. Optional: under "Avisos" (Notices), enable browser notifications in your own browser, then create an event in your Google Calendar starting in 35 to 40 minutes. About 30 minutes before it starts, Teo sends a reminder as a browser notification.
8. To revoke: click "Desligar" (Disconnect) on the Google card, which also revokes the token at Google, or remove the app at myaccount.google.com/permissions.

Creating, rescheduling and cancelling events, and the Contacts birthday import, are shown in the video. Contacts import only applies to people who already message the test WhatsApp number, so the reviewer's own contacts will not appear.

**5. Privacy policy [após aplicar]**
https://teo.koreos.pro/privacidade#google now has an English section, "Google user data". It covers Data Access, Data Use, Data Transfer (Anthropic API, used to write reminders and follow-ups, without training; and the AI agent the user connects, only when the user asks through it), Data Protection (OAuth tokens encrypted with AES-256-GCM, HTTPS), and Retention & Deletion (notice text kept 14 days; tokens revoked at Google on disconnect; full deletion with the account). It also explicitly prohibits sale, transfer to data brokers, advertising, credit-worthiness use, human reading, and use to train generalized AI/ML models.

**6. Limited Use disclosure**
Published at https://teo.koreos.pro/privacidade#google and linked from the site footer [após aplicar]:

> KoreOS Teo's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.

Please let us know if anything else is needed.

Best regards,
Lucas, KoreOS

---

## 4. Ainda não verificado pelo código

- Se o vídeo atual está público ou não listado.
- O status do app no Console ("Testing" ou "In production") e os redirect URIs.
- Se `TEO_COBRANCA` está ligada na VM (o convidado isento funciona dos dois jeitos).
- Se o `GOOGLE_CLIENT_ID` do assistente pessoal é o mesmo do produto.
- Se o comando `admin.js assistente` cria a conta em estado "novo".
- O isolamento do banco por cliente, que a seção 9 da política cita.
- Se a página publicada de `/privacidade` bate com a fonte.