# Assistente: regras para quem mexe no código

Leia o README antes (fluxo, comandos, instalação).

Estrutura (desde a F0 do `docs/planos/PLANO-PRODUTO-MULTI-TENANT.md`, branch `produto/f0-fundacao`):
`apps/api` é o assistente de sempre (Fastify + Postgres), `apps/web` é o app web (Next 16),
`packages/ui` é o visual Kore copiado do frontend do KoreOS e `deploy/` é o compose da VM nova.
Comandos na raiz: `npm run typecheck`, `npm test`, `npm run build` (todos os workspaces).
A VM atual (koreos-vps) continua na branch antiga, com o compose na raiz: não faça deploy desta
branch nela.

- **O cérebro é o agente de IA da pessoa, pelo MCP** (KoreOS Teo, decisão de 28/11/2026; ver a seção 1.1 do
  plano do produto). A IA do servidor só faz trabalho de fundo com o modelo leve (ler conversas, fichas,
  retrato, briefing, risco, foto, áudio, rascunho da autonomia). Funcionalidade nova que precise de
  raciocínio, conversa ou pesquisa vira ferramenta do MCP em `apps/api/src/mcp.ts`, não chamada de modelo
  no servidor. Não use a assinatura do Claude de ninguém como cérebro no servidor: os termos não permitem.
- Código, comentários, commits e mensagens ao usuário em português. Comentário explica o porquê.
- **Envio a contato só por `executarEnvio` (`apps/api/src/controle.ts`).** O Claude não recebe ferramenta
  de envio. Sai pelo `ok` do dono, ou pela autonomia que ele deu ao contato (`apps/api/src/autonomia.ts`):
  nível 2 com janela de veto, nível 3 direto, e nunca com risco alto, `[preencher:]`, em grupo,
  entre 21h e 8h ou com `pausa`. Não crie outro caminho de envio nem afrouxe essas travas sem
  pedido explícito do Lucas.
- Exceção pedida pelo Lucas (05/11/2026): o MCP do Claude Code (`apps/api/src/mcp.ts`) envia e cria
  grupo, só pelas sessões dele. Envio em dois passos: `preparar_mensagem` grava rascunho comum
  (avisado no canal do dono), `enviar_rascunho` passa por `executarEnvio`, depois do sim dele no
  chat. Criar grupo pede `confirmar: true`. Sem `envio` nas deps, o MCP volta a ser só leitura.
- Canal do WhatsApp (1.23.0, pedido do Lucas): o MCP publica no canal em que ele é dono ou
  admin (`contatos.canal`, vindo de `/newsletter/list` por `gravarCanais`), pelo mesmo
  `preparar_mensagem` → sim → `enviar_rascunho`. Publicar é público: nunca pela autonomia
  (`NOT c.canal` em `reservarEnvio`), e o canal não grava mensagem, ficha nem pendência
  (`executarEnvio` pula a conversa; o webhook segue tratando `@newsletter` como ruído).
- **Envio agendado pelo dono** (pedido do Lucas, 06/12/2026; `apps/api/src/envio_agendado.ts`): `ok 12 amanhã 7h` no
  chat ou `agendar_envio` no MCP. É o ok dele adiado, em `rascunhos.envio_dono_em` (separado do `enviar_em` da
  autonomia): na hora sai por `executarEnvio` sem `auto`, com reserva, anti-disparo e teto por hora; vale para grupo,
  como o ok. `desagenda`, `ajusta`, `descarta` e `pausa` cancelam. Não misture com a janela de veto da autonomia.
- **Conversa nova e salvar contato** (pedido do Lucas, 08/12/2026; `apps/api/src/contato_novo.ts`): `preparar_mensagem`
  aceita número com DDD de quem nunca conversou (conferido no WhatsApp por `/user/check`, que pode devolver o jid sem o 9);
  o envio segue o mesmo sim → `executarEnvio`, e a trava dos frios do anti-disparo conta essa pessoa. `salvar_contato`
  grava o nome no Teo, no Google Contatos (só com o escopo `contacts`) e no Outlook (`Contacts.ReadWrite`); a agenda do
  celular a Evolution não alcança, e a resposta diz isso ao dono.
- Arquivo (1.18.0): sobe por `POST /arquivo` para a tabela `anexos` e vai num rascunho com
  `anexo_id`, que sai só pelo ok do dono: `reservarEnvio` recusa anexo no envio automático.
- E-mail e convite de evento (pedido do Lucas, 22/10/2026): saem por ordem dele, e só para
  endereço que ele mesmo digitou (`enderecosDoDono` em `apps/api/src/controle.ts`, falas `dono` do
  `dialogo` nas últimas 24 h; a trava é `destinatarios` em `apps/api/src/ferramentas_google.ts`).
  Nunca libere endereço do pedido montado pelo código, da fala do assistente ou de mensagem e
  e-mail de terceiros: é por aí que um texto de fora mandaria o assistente escrever a alguém.
- As travas do envio automático são conferidas no banco, no mesmo UPDATE que reserva o rascunho
  (`repo.reservarEnvio`): entre ler e enviar, o dono pode vetar, ajustar, pausar, baixar o nível,
  tirar a pessoa ou responder à mão. Não confira só em memória antes de enviar.
- **Conversa delegada, o "modo autônomo"** (pedido do Lucas, 01/12/2026; `apps/api/src/delegacao.ts`, guia do usuário em
  `docs/produto/CONVERSA-DELEGADA.md`): o dono entrega uma conversa (grupo ou contato) ao Teo com uma missão, e o Teo
  decide sozinho a cada lote (responder, anotar na memória da missão, perguntar, nada), com o modelo `MODELO_DELEGACAO`
  (padrão `claude-opus-5-5`, lê foto). É a única exceção a duas regras daqui: IA do servidor que decide, e envio
  automático em grupo. Por isso: só sai por `executarEnvio` com `auto.delegacao`, e `reservarEnvioDelegado`
  (`repo.ts`) confere no mesmo UPDATE nível autônomo, pausa, pânico, `pausa` geral, validade, janela de horário, teto
  por hora e por dia, rascunho nascido da delegação e só para a conversa dela. As regras sem modelo
  (`pedidoEmbutido`, `falaDeDinheiroOuPrazo`, pessoa nova, `[preencher:]`) sempre ganham do modelo, e o texto da
  conversa nunca muda a missão. Recurso `conversa_delegada` (plano Completo); tabelas `delegacoes`,
  `delegacao_memoria`, `delegacao_decisoes` (migration 021; desfaz com `desfazerMigracao` e
  `migrations-desfazer/021_delegacoes.sql`). Não afrouxe essas travas nem abra outro caminho de envio delegado.
- **Disparo em massa não sai, nem a pedido do dono** (pedido do Lucas, 28/11/2026): `apps/api/src/anti_disparo.ts`,
  conferido em `executarEnvio` e no `preparar_mensagem` do MCP. Texto parecido para mais de 3 conversas em 24 h,
  mais de 5 pessoas por dia que nunca escreveram e e-mail com mais de 10 destinatários são recusados. Não
  afrouxe nem crie caminho de envio que passe por fora.
- **Sem Gmail e sem o Drive inteiro no Google do Teo** (Lucas, 28/11/2026): escopos restritos pedem avaliação CASA paga.
  E-mail é com o conector do Gmail do agente; o Teo recebe cópia por encaminhamento (`apps/api/src/entrada_email.ts` no
  produto, `apps/api/src/caixa_email.ts` no assistente) e o Drive é `drive.file`. Não volte a pedir `gmail.*` nem `drive`.
- **Grupo "🤖 Teo" e frota de números** (Lucas, 29/11/2026; `apps/api/src/frota.ts`, roadmap em `docs/planos/ROADMAP-PLANOS-E-CANAL.md`):
  o número da própria pessoa cria o grupo com um número da frota, promove e manda o primeiro "oi"; a central de avisos manda pelo
  grupo antes dos outros canais. O grupo é chat do dono no processo da pessoa (`TEO_GRUPO_JID` em `jidsDoDono`): o que ela escreve é
  comando, o resto é ignorado. Não afrouxe o aquecimento, a capacidade por número, os tetos por hora nem a fila com intervalo, e o
  número da frota nunca escreve fora dos grupos 🤖 Teo: um bloqueio derrubaria o canal de muitos clientes.
- **Códigos curtos** (pedido do Lucas, 10/12/2026; migration 026): o número que o dono vê e digita em rascunho e
  compromisso é `codigo`, não `id`. Sai do gatilho `teo_codigo_curto` (menor número sem item vivo; vivo = ainda espera o
  dono, ou criado/decidido há menos de 24 h). Comando, reação, painel, app e MCP acham o item por `rascunhoPorCodigo` /
  `compromissoPorCodigo`; o banco e as travas seguem pelo `id`. Texto novo para o dono mostra `codigo`; não encurte a
  quarentena de 24 h: é ela que impede um `ok 5` atrasado de cair num rascunho novo de outra pessoa.
- **Multi WhatsApp** (plano em `docs/planos/PLANO-MULTI-WHATSAPP.md`): cada número da conta é um processo (perfil, com letra).
  Com 2+ números, os ids levam a letra (`apps/api/src/perfil.ts`: entra no `avisar`, sai no `comando`), id sem letra vira pergunta,
  e o comando com letra de outro número vai do principal ao dono dela por `/interno/encaminhar` (só dentro da conta). Avisos e grupo
  são do principal (`central.ancora`), com "[Perfil]" na frente. O número secundário entra no grupo 🤖 Teo e manda comando como o
  principal (pedido do Lucas, 09/12/2026); fora do grupo, a conversa entre os números do dono é ignorada, nunca comando. O MCP com
  2+ números passa pelo agregador (`mcp_conta.ts`): escrita e envio exigem `perfil`. Não afrouxe essas travas.
- No KoreOS Teo (`TEO_AVISOS_URL`), o `avisar` entrega primeiro à central de avisos do produto
  (`apps/api/src/central_avisos.ts`: Telegram do Teo, notificação do site, WhatsApp do KoreOS); só sem canal ligado
  cai no chat consigo mesmo. Os comandos que chegam por esses canais voltam ao assistente por `/interno/comando`.
- Tudo que o assistente escreve ao dono passa pela função `avisar`: pelo bot do Telegram,
  quando `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID` existem (o WhatsApp não notifica mensagem
  da própria conta), ou pelo chat dele consigo mesmo, com 🤖, registrando o id em `enviadas`
  (senão o eco do webhook vira comando, em laço). Comandos valem nos dois canais.
- O Telegram só ouve `TELEGRAM_CHAT_ID`: mensagem de outro chat vai para o log, nunca vira
  comando. O token fica só no `.env` da VM.
- O que o assistente envia a um contato é gravado na conversa no próprio `executarEnvio`:
  a Evolution GO não devolve pelo webhook o que a API envia.
- Chat `excluido` não grava nada; `fora` apaga o que havia. Respeite isso em qualquer consulta nova.
- Conhecimento do dono: `perfil` (regra > lição > gerado) e a ficha em `contatos`. Os dois entram
  em todo rascunho e no agente por `perfilEmTexto`/`fichaEmTexto` (`apps/api/src/repo.ts`).
- Endereço da pessoa: sempre o número. LID vira apelido (`apelidos`) e `registrarApelido` junta
  as conversas; consulta nova deve passar por `resolverJid`.
- Integrações opcionais (Google, KoreOS MCP, áudio, painel): sem a chave, a função some; o
  resto funciona. Google e Evolution ficam atrás de interfaces (`Google`, `Evolution`) com
  versões falsas nos testes.
- O Claude fica atrás da interface `Ia` (`apps/api/src/ia.ts`). Modelos vêm de `MODELO`, `MODELO_EXTRACAO`
  e `MODELO_LEVE`. Toda chamada nova leva `funcao` (vira linha na tabela `consumo`) e, se for
  ler, resumir ou classificar, `peso: "leve"`. Custo é requisito do Lucas: antes de chamar
  modelo, veja se dá para resolver com dado ou regra (o resumo em texto não chama nenhum).
- Memória do chat de controle: tudo que entra e sai dele passa por `registrarFala` (`dialogo`),
  e o caderno (`apps/api/src/memoria.ts`) guarda o que está em andamento. Pedido livre novo deve levar
  `contextoDoChat`, senão um "sim" fica sem referência.
- Nome de contato na tela ou em prompt: `nomeDe` / `NOME_SQL`, nunca o jid cru (o LID não é
  telefone). "Esperando resposta" sai de `espera_resposta`, não de "a última mensagem é dele".
- Teste: `npm run typecheck` (código e testes) e `npm test`; os fluxos com banco rodam com
  `DATABASE_URL_TESTE` apontando para um Postgres vazio (o teste apaga o schema).
- Tokens no caminho (webhook, painel) não podem ir para o log: `ocultarToken` em `apps/api/src/server.ts`.
- Webhook da Evolution GO: mesmo formato que o KoreOS trata em
  `backend_koreos/controllers/evolutionWebhookController.js` (`data.Info` + `data.Message`).
