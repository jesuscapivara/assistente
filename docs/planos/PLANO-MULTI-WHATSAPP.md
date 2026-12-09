# Plano final do multi-WhatsApp no KoreOS Teo (Duo)

> Estado: concluído. Duo à venda desde 09/12/2026 (Teo f123), depois do teste com dois chips (Pessoal P e Exo7 Engenharia E na conta do Lucas). Próximo é a D2 (pessoa única na conta, resumo único, trocar o principal), depois de vender.
> Notas da F9: testado de verdade o pareamento do segundo número, o reinício do principal, o MCP juntando os dois e recusando escrita sem número, o repasse de comando com letra pelo grupo e a pergunta no id sem letra. Bug achado e corrigido (f121): "feito E999" chegava ao número E já sem a letra e virava pergunta; a conferência de ambíguo olha o texto do dono. Mudança pedida pelo Lucas (f122, "é a mesma pessoa, deve reconhecer os comandos"): o número secundário entra no grupo 🤖 Teo do principal como admin (convite e promoção, como a frota; migração 048 `no_grupo_em` e `lid`), o grupo sai da leitura dele, e o principal aceita ali a mensagem e a reação dele como comando (o LID vai em TEO_OUTROS_DONOS). Isso revê a nota da F3 de que a conversa entre os números não é canal de comando: fora do grupo continua não sendo. Testado pelo celular da Exo7: "feito P999" e "feito E999" voltam do número certo. Não testados com chip: a reação 👍 num rascunho do E e um "ok E12" que envia (mesmo caminho do "feito"). O histórico do E chegou magro (9 mensagens): o WhatsApp manda aos poucos.
> Notas da F8: o seletor (`componentes/perfis/SeletorDePerfil.tsx`) só grava o cookie `teo.perfil` e dá `router.refresh()`: o site já repassava à API todo cookie `teo.*`, então toda leitura de servidor passou a respeitar o número sem mexer tela por tela. Fica só na barra de cima (no celular, só as letras); "Todos" só no Agora, Pessoas e Atividade. Itens do modo "Todos" levam o `SeloDoPerfil` e a ação vai ao número do item pelo cabeçalho `X-Teo-Perfil` (`agir` em `lib/app.ts`); a ficha aberta da lista leva `?perfil=`. Cores em `--perfil-1..5` (kore.css; o 1 é a cor da marca). Ficaram de fora, sem bloquear a F9: o passo opcional do segundo número no Começar (o "Adicionar outro WhatsApp" fica em Conectar), a escolha de quais números o agente vê em `ConexaoAgentes` (o token vale para a conta, F6) e o texto dos planos (Duo segue "em breve" até a F9). Conferido no navegador com uma conta local de dois números: seletor, cartões, silêncio gravado só no número escolhido, oferta do número extra.
> Notas da F7: sem a migração 049. `assinaturas.numeros_extras` já existia desde a 047 (CHECK 0 a 5) e `numeros_extras_pedido` não fez falta: a quantidade viaja na troca como o pacote (`TrocaPendente.extras`, `PlanoDeAntes.extras`, ausente = os de agora). Preço: R$ 29 por número por mês, anual a 10 mensais (o "?" do roadmap foi fechado assim; mudar é só `NUMERO_EXTRA` em planos.ts). Até 4 extras (`MAX_NUMEROS_EXTRAS`; com o Solo dá os 5 de `MAX_NUMEROS_POR_CONTA`). Aumentar cobra o proporcional do período (o mesmo `trocar` do pacote); diminuir não devolve e é recusado no produto se ficariam números ligados demais. Garantia zera os extras; estorno de troca volta aos de antes. A recusa de descer de plano e a do checkout já vinham da F2 e da F5. A tela de comprar é da F8.
> Notas da F6: sem a migração 048. O token do MCP continua preso ao principal e vale para a conta (o produto acha os outros números pelo `user_id` do principal); quem já conectou o agente não reconecta. A escolha de quais números o agente vê (`perfis TEXT[]`) fica para quando a tela `ConexaoAgentes` existir (F8). O agregador (`mcp_conta.ts`) só entra com 2+ números rodando; decide leitura pela anotação `readOnlyHint` das próprias ferramentas (sem lista fixa) e trata como escrita toda ferramenta com `id`, porque o id é de um número só. Leitura sem perfil volta em seções por número (não funde por telefone, como o plano previa: as fichas ficam lado a lado nas seções). O anti-disparo soma pelo cabeçalho `X-Teo-Disparo-Fora` no `preparar_mensagem` (o produto lê os schemas dos outros números; a regra continua só em `anti_disparo.ts`); no `enviar_rascunho` a conferência é a do número. Franquia: `situacaoDoUso` recebe o gasto dos outros números (`/interno/uso-conta`). Não testado de ponta a ponta com dois chips (F9).
> Notas da F5: `perfilDaSessao` (produto.ts) lê `?perfil=`, `X-Teo-Perfil` ou o cookie `teo.perfil` e confere por `assistenteDoPerfil`; o pedido explícito de outra conta é 404, o cookie velho cai no principal. Agentes e OAuth do MCP continuam na conta pelo principal (são da F6); avisos já eram da conta (F4). `POST /api/teo/perfis` cria o número (402 com `codigo: LIMITE` quando o plano não cabe, 503 sem vaga na VM); pareia por `/conectar` ou `/qr` com `perfil` no corpo. Modo "todos" das telas em `perfis_juntar.ts`: só leitura (ação pede o número), listas com a marca do perfil, contagens somadas, a ficha da pessoa do primeiro número que a conhece. As duas pendências da F2 fecharam: número repetido desconecta sempre o conectado por último (o reinício da F3 podia derrubar o antigo) e o checkout recusa plano com menos números do que os ligados. O teste `perfis_rotas.test.ts` sobe o produto de verdade e percorre as rotas com o perfil de outra conta. Tela nenhuma mudou: o seletor e o cartão do segundo número são da F8.
> Notas da F4: a central resolve o principal da conta (`central.ancora`) em entregar, situação, código, push e desligar; o prefixo "[Perfil]" só vale para aviso que vem do processo (`/interno/avisos`, `doPerfil`), e o aviso do produto (teste, fim do acesso) sai sem ele. O comando com letra de outro perfil não passa por uma rota nova de entrada: chega ao principal como sempre (grupo, Telegram, WhatsApp de avisos) e o principal chama `/interno/encaminhar/:id`, que só acha perfil da mesma conta. A reação a aviso de outro perfil espera os mesmos 10 s no principal e vai como "ok E12". O silêncio nos avisos só existe com janela gravada: fora dela o aviso vai para `avisos_segurados` (migration 024 no schema) e sai num resumo quando o horário abre; se o dono falou com o Teo nos últimos 10 min, passa. O resumo diário continua um por perfil, marcado pelo prefixo. Não testado de ponta a ponta: o encaminhamento com dois chips reais (fica para a F9).
> Notas da F3: a letra entra no `avisar` e sai no `comando` e na reação (`perfil.ts`), num ponto só de cada lado; o resto do código segue com números. A conversa entre os números do dono é ignorada (`outrosDonos` na ingestão), não vira canal de comando: o que o número da empresa manda ao pessoal pode ser de quem atende por ele. O `avisar` não manda `perfil` no corpo porque a URL da central já leva o id do assistente. Ficaram para a F4: `TEO_GRUPO_JID` só no principal e o horário de silêncio nos avisos ao dono (hoje ele vale só para o envio automático: autonomia e delegação, no UPDATE). Memória medida em 09/12: cada processo usa uns 160 MB de RSS (uns 90 MB a mais no container), e a VM tem 1,1 GB livre com 6 números; o teto seguro desta VM fica perto de 15 números, abaixo do `TEO_VAGAS=20` de hoje.
> Estado anterior: F2 no ar (01/12/2026): ciclo de vida, exclusão, exportação e contagens por número.
> Notas da F2: a troca de plano (pela pessoa e pelo admin) recusa descer com números demais ligados (decisão 5: recusar); o perfil que mesmo assim não couber para sozinho, com aviso pelo principal. `TEO_VAGAS` passa a contar números (perfis pareando ou conectados, no mínimo 1 por conta). A exportação é `koreos-teo-exportacao-v2` (um bloco por número). Falta antes da F5: a trava de número repetido no `/interno/numero-real` deve olhar só o outro perfil conectado e desconectar o mais novo, e o checkout (`assinar`) também precisa da recusa por números.

Parto da abordagem C, "a conta por cima dos processos". Ela venceu em dois dos três julgamentos: segurança 8,5 e custo 8,0. Enxerto nela as melhores travas da A e as vantagens de produto da B: anti-disparo e franquia somados pela conta, um resumo único e, depois, a ficha unificada da pessoa.

## 1. Decisão de arquitetura e por quê

- **Cada número continua sendo um assistente.** Cada um tem processo Node, schema `a_<id>`, porta e instância Evolution próprios. A conta passa a ter N assistentes, chamados "perfis".
- **Motivo principal: a regra de ouro fica garantida pela estrutura.** Cada processo só conhece a Evolution do próprio número (`apps/api/src/index.ts:57`), e `executarEnvio` (`controle.ts:670-750`) não muda. Assim, mandar pelo número errado deixa de ser possível dentro do envio. O risco fica num ponto só, o roteamento no produto, que é fácil de travar e de testar.
- **Por que não a B (um processo com N instâncias):**
  - ela mexe em cerca de 203 usos de `chat_jid` em 25 arquivos;
  - troca a identidade das mensagens (o `ON CONFLICT (id)` em `repo.ts:136-163`);
  - divide `contatos` em `contato_via`;
  - leva a fila e o teto de envio (`teto_envio.ts:12-48`) para cada número.

  Tudo isso cai no código mais sensível. O ganho dela (pessoa única na gravação, menos memória na VM) fica para a fase D2 do produto.
- **Truque para migrar pouco:** o que é da conta continua preso ao **perfil principal**. Grupo Teo, `frota_id`, Telegram, push e WhatsApp de avisos ficam onde estão (migrations 022, 027 e 028). Os perfis secundários consultam o principal. Ninguém tem dado movido de lugar.
- **Fica por perfil, sem migrar:**
  - memória, voz, regras e autonomia, que já moram no schema;
  - Google e Microsoft (020/026);
  - token do KoreOS (019);
  - e-mail de entrada (024).
- **Sobe para a conta:**
  - lista de perfis;
  - token MCP (o agente vê os dois números com uma conexão só);
  - franquia de IA, anti-disparo, cobrança e ciclo de vida.

## 2. Fases, na ordem de construir (total de uns 18 dias úteis)

### F0. Decisões (0,5 d)
Fechar os itens da seção 5 e registrar em `docs/planos/ROADMAP-PLANOS-E-CANAL.md:106-114`.

### F1. Banco e registro de perfis (1,5 d)
- **Migração `migrations-produto/047_perfis.sql`:**
  - DROP do UNIQUE de `assistentes.user_id` (`015_assistentes.sql:6`) e índice comum por user_id.
  - Colunas novas:
    - `perfil_nome TEXT NOT NULL DEFAULT 'Pessoal'`
    - `perfil_cor TEXT DEFAULT 'perfil-1'`
    - `perfil_letra CHAR(1)`
    - `principal BOOL`
    - `ordem INT`
  - Restrições: `UNIQUE (user_id, perfil_nome)`, `UNIQUE (user_id, perfil_letra)` e índice único parcial `(user_id) WHERE principal`.
  - Backfill: todos os assistentes de hoje recebem `principal=true` e letra `P`.
  - `SEQUENCE assistentes_porta_seq` com `setval(MAX(porta))`, no lugar do `MAX+1` de `assistentes.ts:153`.
- **`apps/api/src/assistentes.ts`:**
  - A interface (`:20-41`) ganha os campos de perfil.
  - `assistenteDoUsuario` (`:138-141`) se divide em duas:
    - `assistentesDoUsuario(db, userId)`;
    - `assistenteDoPerfil(db, userId, perfilId?)`, que confere o dono e, sem id, devolve o principal.
  - `criarAssistente` (`:144-168`) vira `criarPerfil(db, cofre, userId, {nome, cor})`, com `pg_advisory_xact_lock(hashtext(user_id))` e checagem do limite.
- **`apps/api/src/planos.ts`:**
  - `LimitesDoPlano.numeros` entra no laço `:140` e em `direitos_conta` (043).
  - `perfisQueCabem(user)` devolve o principal primeiro, depois os outros por `ordem`, até `plano.numeros + numeros_extras`.

**Deploy só para frente:** a 047 derruba o UNIQUE de `assistentes.user_id`. Depois dela, a versão anterior do produto não cadastra ninguém novo, porque fazia `ON CONFLICT (user_id)`. Para voltar o deploy, use uma versão que já tenha a 047. Antes de publicar, faça backup do banco.

**Testável no fim:** testes unitários de que o perfil de outra conta é recusado, de que duas criações simultâneas não passam do limite nem colidem na porta, e de que o backfill não altera nada para quem já usa.

### F2. Ciclo de vida, LGPD e contagens (1,5 d)
Tudo em `produto.ts`, salvo onde outro arquivo é citado.
- Subir e parar só os perfis que cabem: `iniciarTodos` (`assistentes.ts:451-456`, `produto.ts:1856`) e `vigiarConexoes` (`:1859-1887`). O aviso "sem assinatura" sai uma vez por conta.
- Percorrer `assistentesDoUsuario`, respeitando `perfisQueCabem`, em:
  - `reiniciarAssistente` e `reiniciarNoPlanoNovo` (`:451-456`, `:1372-1378`);
  - `conciliarCobranca` (`:1126-1136`);
  - webhook do Asaas (`:1571-1589`);
  - indicação (`:1175-1188`);
  - cancelamento com garantia (`:1309-1337`).
- **Exclusão:** `/api/teo/conta/excluir` (`:324-329`) faz, para cada perfil: parar, sair da Evolution e `apagarAssistente` (`assistentes.ts:471-477`). Nova rota `DELETE /api/teo/perfis/:id`. Ela recusa apagar o principal enquanto houver outro perfil.
- **Exportação:** `/conta/exportar` (`:278-299`) devolve `whatsapp: [{perfil, numero, estado, dados}]`.
- **Duplicações no JOIN com assistentes:**
  - `avisarFimDoAcesso` (`:1142-1164`) passa a agrupar por `user_id`;
  - o painel do admin (`cobranca.ts:1846`) troca o JOIN por uma subconsulta `{perfil, estado}[]`.
- **Número repetido:** `numeroEmOutraConta` (`indicacao.ts:99-103`) e `/interno/numero-real/:id` (`:1755-1778`) passam a recusar também o mesmo número em outro perfil da mesma conta.
- **Garantia:** `chavesDaPessoa` (`cobranca.ts:672-676`) usa o `wa:<n>` de todos os perfis.
- **Capacidade:** `vagasRestantes` (`cobranca.ts:335-349`, `produto.ts:1109-1110`) passa a contar números, não contas, com um teto de números por VM.
- **Nomes:** `nomeDe` (`:117-128`) devolve "Nome · Perfil".

**Testável no fim:** excluir uma conta com 2 perfis não deixa schema, role nem instância órfãos. O painel do admin e o aviso de fim não duplicam. Ao descer de plano, o segundo perfil para e o principal continua.

### F3. Dentro do processo: identidade e horário (1,5 d)
- **Ambiente** (`assistentes.ts:302-383`):
  - `TEO_PERFIL_ID`, `TEO_PERFIL_NOME`, `TEO_PERFIL_LETRA` e `TEO_PERFIL_COR`;
  - `TEO_OUTROS_DONOS`, com números e LIDs dos outros perfis da conta;
  - `TEO_GRUPO_JID` só no principal;
  - `TEO_DIREITOS.numeros`.
- **`config.ts:170-180`:** `jidsDoDono` inclui `TEO_OUTROS_DONOS`, para o número pessoal não virar contato no schema da empresa e vice-versa. `index.ts:717` (`mencoes`) também.
- **Id visível do rascunho:** passa a ser `<letra><n>` (por exemplo E12) quando a conta tem 2 ou mais perfis, nos avisos de `mcp.ts` e `controle.ts`. No banco continua o SERIAL.
- **Avisos:** `avisar` (`index.ts:160-176`) manda `perfil` no corpo de `/interno/avisos`.
- **Horário de silêncio** (recurso novo):
  - migração no schema `migrations/0xx_silencio.sql` (início, fim, dias);
  - `horaDecente` (`autonomia.ts:53-57`) vira `dentroDoHorario()`, sempre a interseção da janela do perfil com 8h-21h;
  - o perfil só estreita a janela;
  - também é lido por `avisar`;
  - rota `/api/teo/ajustes/silencio`.

**Testável no fim:** uma mensagem do número pessoal para o da empresa não cria contato. A janela 19h-8h configurada no perfil nunca libera envio às 22h.

### F4. Grupo Teo e central da conta, ancorados no principal (2 d)
- **Frota:**
  - `cuidarDaFrota` e `criarFrota` (`produto.ts:1700-1721`, `1892-1920`) só montam grupo para o principal;
  - o secundário usa o `grupo_teo` e o `frota_id` do principal;
  - `frota.escolher` (`frota.ts:235`) conta contas distintas;
  - o teto por pessoa e hora (`frota.ts:371-388`) passa a ser por `user_id`.
- **Central:** `central.entregar` (`central_avisos.ts:89-224`) resolve os canais do principal e prefixa "[Empresa]" quando a conta tem 2 ou mais perfis. As rotas `/api/teo/avisos*` (`:1794-1850`) e `/interno/avisos/:id` (`:1744-1751`) passam a ser da conta.
- **Comandos:**
  - o dono escreve no grupo e o comando chega ao principal;
  - "ok E12" ou "empresa: ..." vai ao novo `POST /interno/encaminhar` do produto, que chama `/interno/comando` do perfil certo;
  - `encaminharAoAssistente` (`:1688-1697`) segue a mesma regra no Telegram e no WhatsApp de avisos;
  - um id sem letra numa conta com 2 perfis vira pergunta e não é executado;
  - a reação de confirmação usa o mapa `aviso_id → perfil`, e sem o mapa também vira pergunta.
- **Resumo diário:** fica um por perfil, marcado. Juntar num resumo só fica para a D2.

**Testável no fim:** um aviso "[Empresa]" chega ao mesmo grupo, não existe segundo grupo, "ok E12" executa no perfil Empresa e "ok 12" gera uma pergunta.

### F5. Rotas do WhatsApp, onboarding e telas por perfil (1,5 d)
- **`GET /api/teo/assistente`** (`:217-233`) devolve `{perfis: [{id, nome, letra, cor, estado, numero, principal}], limite, cabem}`, com a conferência "pareando → conectado" em cada perfil.
- **`POST /api/teo/perfis {nome, cor}`** confere o limite do plano e as vagas. Sem limite, devolve 402 com a oferta do Duo ou do número extra.
- **`/conectar`, `/qr` e `/desconectar`** (`:235-263`, `:620-665`) recebem `perfil`; sem ele, valem para o principal, e o site antigo continua funcionando. Desconectar o principal com um secundário ativo é recusado.
- **Sessão:** `assistenteDaSessao` (`:957-976`) lê `?perfil=`, o cabeçalho `X-Teo-Perfil` ou o cookie `teo.perfil` (o filtro em `apps/web/src/lib/sessao.ts:130` já repassa) e valida com `assistenteDoPerfil`. Com isso, `/ajustes`, `/voz`, `/importancia`, `/vigia/parar`, `/pastas` e `/webhook` (`:978-1077`) ficam por perfil.
- **Proxy das telas:** `/api/teo/app/*` (`:1662-1683`) roteia pelo perfil. Com "todos", o produto mescla e marca `{perfil, cor}` em cada item.
- **Outras rotas por perfil:** `/conexoes*` (`:459-616`) leva o perfil no estado do OAuth, conferido na volta, e `/email-entrada` (`:1634-1658`) passa a ser por perfil.

**Testável no fim:** um teste percorre todas as rotas com o perfil de outra conta e recebe 404 em todas. O segundo número é pareado por código.

### F6. MCP agregador e franquia da conta (3,5 d, o maior bloco)
- **`oauth.ts:186-303` e migração `048_mcp_conta.sql`:**
  - `mcp_codigos` e `mcp_tokens` ganham `user_id NOT NULL` (backfill), `assistente_id` vira opcional e entra `perfis TEXT[] NULL` (NULL = todos);
  - `acessoDoToken` devolve `{user, assistentes[], permissao}`;
  - `/api/teo/agentes*` e `/oauth/*` (`:669-707`, `:769-788`) passam a funcionar por conta.
- **Novo `apps/api/src/mcp_conta.ts`, usado por `POST /mcp` (`:792-820`):**
  - `initialize` lista os perfis e traz a regra "diga por qual número";
  - `tools/list` injeta `perfil` (enum) no inputSchema;
  - **leitura sem perfil** (novidades, pendências, conversas_recentes, buscar_mensagens, sem_resposta_do_dono, quem_esfriou, resumo_do_dia): fan-out com `Promise.allSettled` e timeout. A resposta vem em seções por perfil, e um perfil parado vira aviso no texto, não 503;
  - **`buscar_contato`, `contexto_de`, `search` e `fetch`:** mesclam pelo telefone normalizado, com a ficha de cada perfil lado a lado e o id `pessoa:<tel>`;
  - **escrita e envio** (preparar_mensagem, enviar_rascunho, anexar_arquivo, vigiar, importância...): `perfil` é obrigatório com 2 ou mais perfis. O id "E12" é roteado pela letra, e um id sem letra é recusado;
  - `/arquivo` (`:917-950`) exige perfil.
- **Anti-disparo somado:** antes de repassar `preparar_mensagem`, o agregador consulta `motivoDeDisparo` (`anti_disparo.ts:62-107`) de todos os perfis.
- **Franquia da conta:** nova rota `/interno/uso-conta`. O processo consulta o teto compartilhado antes de chamar a IA (`assistentes.ts:340-345`), e `/api/teo/uso` mostra a soma.

**Testável no fim:** fan-out com um perfil caído, fusão pelo telefone, "E12" roteado, preparar_mensagem sem perfil recusado e disparo dividido entre os dois números barrado. Tokens já emitidos continuam valendo.

### F7. Cobrança (1,5 d)
- **`planos.ts`:** `NUMERO_EXTRA` e `precoDoNumeroExtra(ciclo)`, somados em `valorDaAssinatura` (`:64-66`) e `receitaMensalComPacote` (`:68-71`).
- **Migração `049_numeros_extras.sql`:** `assinaturas.numeros_extras INT DEFAULT 0` e `numeros_extras_pedido`.
- **`cobranca.ts`:**
  - `precos.valor`, `valorNovoDaTroca`, `diferencaDaTroca` e a troca pendente (`504`, `529-542`, `622`, `1008`, `1166`, `1237`, `1330`) recebem os extras;
  - nova rota `POST /api/teo/assinatura/numero-extra`, com o mesmo pró-rata do pacote;
  - `assinar` e `trocarPlano` (`1249-1256`, `1301-1311`) recusam a descida com "desconecte o WhatsApp X antes" quando há mais perfis conectados do que o novo limite.

**Testável no fim:** o valor está certo com e sem extra, a descida é bloqueada e o pró-rata confere.

### F8. Site (3 d)
- **Tipos:** `lib/tipos.ts:163-205` ganha `Perfil` e `Conexoes.perfis[]`. O campo `whatsapp` continua como o principal.
- **Seletor de perfil:**
  - `PerfilContext` em `componentes/casca/CascaContext.tsx`;
  - pílulas coloridas, mais "Todos", no Topbar e na Sidebar;
  - grava o cookie `teo.perfil`;
  - só aparece com 2 ou mais perfis.
- **Cores:** tokens `--perfil-1..4`, claro e escuro, em `packages/ui`.
- **Telas:**
  - `conexoes/ConexaoWhatsApp.tsx:21-120`: um cartão por perfil e o botão "Adicionar o WhatsApp da empresa" (nome, cor, código ou QR); sem limite no plano, vira oferta;
  - `comecar/page.tsx`: o primeiro perfil se chama "Pessoal", com um passo opcional para o segundo;
  - `inicio/page.tsx:19-27`: só redireciona se nenhum perfil estiver conectado;
  - Agora, Pessoas e Atividade: selos coloridos;
  - Ajustes e Voz: seletor sem "Todos";
  - itens da conta: marcados "vale para os dois";
  - `ConexaoAgentes.tsx`: escolha dos perfis que o agente vê.
- **Planos:** `planosTeo.ts`, `EscolherPlano.tsx` e `Assinatura.tsx` mostram o Duo e o número extra.

### F9. Testes com dois chips e liberação (2 d)
Ponta a ponta com dois chips reais:
- a mesma pessoa falando com os dois números;
- mensagem do pessoal para a empresa;
- aviso "[Empresa]" no grupo;
- "ok E12" saindo pelo número da empresa;
- descida bloqueada;
- exclusão completa.

Só no fim: `PLANOS.duo.disponivel = true` (`planos.ts:79-89`, `web/planosTeo.ts:28`). O deploy é na VM do produto, nunca na koreos-vps.

### D2, depois de vender
- cartão único da pessoa na conta (índice telefone → perfis no produto, com sincronização de nome, relação e datas);
- resumo diário único com etiqueta por item;
- promover um secundário a principal (mover a âncora do grupo e dos canais);
- medir a memória de cada processo na VM.

## 3. Como fica quem já tem um número

- **Nada muda de comportamento.** A migração 047 marca cada assistente como principal, "Pessoal", letra P. Porta, schema, instância, webhook, tokens e grupo Teo continuam os mesmos.
- **Processos:** só são reiniciados com o ambiente novo (`TEO_OUTROS_DONOS` vazio).
- **Agente:** os tokens MCP e as chaves pessoais ganham `user_id` com `perfis=NULL`. Com um perfil só, o agregador repassa direto, sem fan-out, e o parâmetro `perfil` é ignorado. Não é preciso reconectar o Claude nem o ChatGPT.
- **Ids e grupo:** os rascunhos continuam sem letra ("ok 12" funciona) e o grupo continua sem prefixo enquanto a conta tiver um perfil só.
- **Cobrança:** `numeros_extras=0`, e o Solo dá direito a 1 número.
- **Site:** o seletor não aparece; o único elemento novo é o cartão "Adicionar o WhatsApp da empresa".
- **Ordem de subida:** primeiro migração e código compatível, com o Duo ainda indisponível; depois o reinício dos processos; por último o beta do Duo na conta do Lucas e a liberação.

## 4. Riscos e travas contra envio pelo número errado

**Travas (todas com teste que bloqueia o deploy):**
1. Um processo, uma instância. `executarEnvio` não muda e não existe um "padrão" em que cair.
2. O id visível leva a letra do perfil. Com 2 ou mais perfis, um id sem letra é recusado no MCP e vira pergunta no grupo, no Telegram e no WhatsApp de avisos.
3. `perfil` é obrigatório nas ferramentas de escrita e envio quando a conta tem 2 ou mais perfis. O erro mostra onde foi a última mensagem da pessoa em cada número.
4. A confirmação diz por onde sai: "sai pelo WhatsApp Empresa …1234".
5. Uma reação de confirmação sem o mapa aviso → perfil vira pergunta.
6. Toda rota que aceita perfil passa por `assistenteDoPerfil`, com teste que percorre todas as rotas usando o perfil de outra conta.
7. O anti-disparo é somado no agregador, para não dar para dividir um disparo entre os números.

**Outros riscos:**
- **LGPD:** a exclusão de conta precisa estar pronta (F2) antes do Duo.
- **Segundo grupo Teo:** a F4 entra antes da F5 ser liberada.
- **Franquia e capacidade dobram em silêncio:** tratado na F6 e no `vagasRestantes`.
- **Unicidade da central:** `telegram_chat_id` e o push continuam no principal, então o segundo perfil não "rouba" o canal.
- **Memória da pessoa dividida na D1:** a pessoa só vira uma na leitura; um contato só com `@lid` pode aparecer duas vezes.
- **Agregador lento:** precisa de timeout por perfil e resposta parcial.
- **Memória da VM:** um processo Node por número, ainda não medido; o teto de números por VM entra nas vagas.
- **Decisões em aberto:** se mudarem no meio, refazem partes da F1, da F6 e da F7.

## 5. Decisões que dependem do Lucas

1. **Preço:** o Duo (R$ 69 no roadmap) e o número extra (R$ 29?) seguem em aberto (`ROADMAP-PLANOS-E-CANAL.md:114`).
2. **Limite de números por plano:** Solo 1 e Duo 2 estão definidos. O Completo é 1 ou 2? Os planos discordam, e a tabela do roadmap está em `:34-38`. Existe um teto de números extras por conta?
3. **Nomes e letras:** "Pessoal" (P) e "Empresa" (E) como padrão? O nome pode ser livre, com a letra escolhida ou derivada? Quais cores?
4. **Conexões:** Google, Microsoft e KoreOS por perfil (recomendado na C) ou na conta com uma padrão por perfil?
5. **Descida de plano:** recusar até a pessoa desconectar (recomendado) ou parar o excedente sozinho?
6. **Franquia de IA:** somada pela conta (recomendado) ou dividida entre os perfis? E o limite do Duo é maior que o do Solo?
7. **Horário de silêncio:** confirmar que o perfil só estreita a janela de 8h-21h.
8. **Principal:** aceitar que ele vira âncora na D1 (não desconecta com um secundário ativo) e deixar a troca de principal para a D2?
9. **Capacidade:** qual o teto de números por VM do produto?