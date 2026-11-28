# Pesquisa de mercado: assistentes de IA pessoais e profissionais parecidos com o KoreOS Teo

**Data da consulta:** 28/11/2026
**Para quê:** orientar o que implementar a seguir no Teo.
**Escopo:** assistentes no WhatsApp e em mensageiros, assistentes de e-mail e agenda, agentes gerais (ChatGPT, Claude, Gemini, Copilot), memória e reuniões, e CRM pessoal. Banco, Open Finance, pagamentos e finanças ficaram de fora. Onde um player faz isso, aparece numa linha marcada "próxima etapa".
**Método:** buscas na web e leitura de sites oficiais, páginas de preço, documentação, changelogs, imprensa, reviews e Product Hunt. Não foi criada nenhuma conta, não houve login nem aceite de termos, e nada foi baixado ou instalado. O que só aparece dentro do produto está marcado "não verificado (exige conta)". Quando a fonte é blog de concorrente, isso está dito na ficha.

---

## 0. Resumo executivo

1. **Ninguém junta o que o Teo junta.** Nenhum dos quase 40 players analisados combina WhatsApp pessoal (o histórico real do dono, não um contato-bot), Google e Microsoft, fichas de contato, cobrança de pendências e o agente do próprio usuário como cérebro por MCP com OAuth na nuvem. Os mais próximos cobrem um pedaço cada:
   - **Beeper:** MCP local do WhatsApp, sem nuvem e sem proatividade.
   - **OpenClaw:** dispositivo vinculado e modelo do usuário, mas auto-hospedado.
   - **Dex:** WhatsApp raso (5 mensagens por contato), com fichas e MCP.
   - **alfred_:** aprovação por SMS, cobrança e resumo da manhã, sem WhatsApp.
   - **Zapia:** o Radar varre WhatsApp e e-mail, com cérebro fechado.
2. **O "contato-bot" no WhatsApp ficou caro e instável.** Desde 15/01/2026 a Meta proíbe assistentes de uso geral na WhatsApp Business API. O ChatGPT saiu, e a Toki (ex-Dola) também. No Brasil o Cade obrigou a liberação, mas a Meta cobra US$ 0,0625 por resposta de IA, e Zapia e Luzia migraram para app próprio. O Teo não depende dessa API, porque lê o WhatsApp do dono como dispositivo vinculado. O risco dele é outro: os Termos do WhatsApp proíbem acesso automatizado não autorizado, e o pior cenário é o banimento do número pessoal do dono (ver seção 5).
3. **Proatividade no horário e aprovação antes de enviar deixaram de ser diferencial.** ChatGPT (tarefas agendadas e por evento), Claude (tarefas agendadas no Cowork), Gemini (Daily Brief, Tasks, Spark), Copilot, Perplexity e Manus já rodam sozinhos, e todos pedem confirmação antes de enviar. O diferencial do Teo é **o gatilho**: avisos e cobranças que nascem de mensagens reais do WhatsApp, que nenhum agendamento dos grandes enxerga.
4. **O MCP virou padrão, mas sempre como extra de um produto com IA própria e cobrada.** Superhuman, Fyxer, alfred_, Reclaim, Granola, Fireflies, Otter, Read.ai, tl;dv e Dex têm servidor MCP. Nenhum se posiciona como "memória e mãos" baratas para o agente que o usuário já tem, e esse é o posicionamento do Teo.
5. **Os clientes MCP são desiguais.** Claude aceita MCP remoto com OAuth em todos os planos, inclusive o Free (1 conector) e o celular. O ChatGPT só garante escrita no Business/Enterprise; no Pro, só leitura. O Gemini só aceita no Spark, para assinante Ultra, em inglês. No Copilot, depende do admin do M365. Ordem de compatibilidade: **Claude > ChatGPT > Perplexity/Manus > Gemini > Copilot**. O Teo precisa funcionar bem só em leitura e manter o envio no fluxo próprio, com rascunho e o sim do dono.
6. **Memória pessoal isolada não se sustentou.** O Mem fecha em 15/01/2027. A Limitless foi comprada pela Meta e parou no Brasil em 19/12/2025. Otter e Granola respondem a processos coletivos por gravar sem consentimento. Exportação completa, não treinar com os dados e não guardar áudio viram argumento de venda.

**Os 5 players mais próximos do Teo:** alfred_, Zapia, Dex, Beeper e OpenClaw (com Poke logo atrás, como cliente MCP que poderia plugar o Teo).

**As 5 oportunidades de maior valor** (detalhe na seção 4):
1. Vigia de resposta, com fila única de "aguardando resposta" para WhatsApp e e-mail.
2. Brief antes do compromisso.
3. Mensagens que o próprio dono deixou sem resposta.
4. Compromissos e itens de ação registrados pelo agente e cobrados por regra, inclusive os de reunião.
5. Receitas de tarefa agendada e gatilho por evento para o agente do usuário.

---

## 1. Lista dos players

Legenda de situação: **ativo**; **mudou** (aquisição, troca de nome ou de canal); **encerrado**.

### Grupo A: assistentes no WhatsApp e em mensageiros (prioridade: Brasil)

| Player | Origem | Situação em 28/11/2026 | Em uma linha |
|---|---|---|---|
| Zapia | Uruguai, 30% da base no Brasil | Ativo; centro migrou para app próprio | Assistente de massa da América Latina, com conector de WhatsApp (@zapia) e Radar que varre WhatsApp e e-mail |
| Meta AI no WhatsApp | EUA | Ativo | Nativo, grátis; só resume não lidas (opt-in); Meta One pago no Brasil desde 15/09/2026 |
| Luzia (LuziClaw, Spilo) | Espanha, 40 mi de usuários no Brasil | Ativo | Contato-bot grátis; Spilo é "segundo cérebro" por WhatsApp |
| Nora | Brasil | Ativo, por convite (06/11/2026) | Contato-bot que executa compras e alerta compromissos |
| Poke | EUA (hoje da Cognition) | Ativo | Assistente por iMessage, SMS e Telegram; WhatsApp limitado (voltou ao Brasil); **cliente MCP** |
| OpenClaw (ex-Clawdbot/Moltbot) | Open source | Ativo | Agente auto-hospedado que lê o WhatsApp como dispositivo vinculado, com o modelo do usuário |
| Beeper | EUA (Automattic) | Ativo | Cliente unificado de mensageiros com **servidor MCP local** (beta) |
| Martin | EUA | Ativo | Assistente por voz, SMS, e-mail e WhatsApp (listado) |
| ChatGPT no WhatsApp (1-800-ChatGPT) | EUA | **Encerrado** em 15/01/2026 | Saiu por causa da política da Meta |
| Magie, Mago (Inner AI) | Brasil | Ativos | Só citados: Magie é Pix no WhatsApp (**próxima etapa**); Mago gera pesquisas e arquivos por áudio |

### Grupo B: e-mail e agenda

| Player | Situação | Em uma linha |
|---|---|---|
| alfred_ | Ativo | Assistente executivo com aprovação por SMS/iMessage, cobrança, resumo da manhã e MCP |
| Lindy | Ativo | "AI employee" para times; iMessage, resumo às 7h, follow-up |
| Superhuman Mail (ex-Grammarly) | Ativo; rebrand em out/2025 | Cliente de e-mail premium; Auto Reminders e Auto Drafts; MCP no Business |
| Fyxer | Ativo | Triagem e rascunhos no tom do usuário; nunca envia sozinho; MCP |
| Shortwave | Ativo | Cliente Gmail com IA (Claude); cliente MCP |
| Reclaim.ai | Ativo (Dropbox, desde 2024) | Agenda inteligente; conector MCP para Claude |
| Howie | Ativo; equipe foi para o Google Labs em nov/2026 | Secretário de agenda por e-mail, iMessage e SMS |
| Motion, Ema | Ativos, mas fora do perfil | Motion virou suíte de projetos; Ema é plataforma corporativa |
| Dola → Toki | **Mudou**: saiu do WhatsApp em 15/02/2026 | Agenda por mensageiro, hoje em app próprio |
| Clockwise | **Encerrado** em 27/03/2026 | Time contratado pela Salesforce |

### Grupo C: assistentes executivos e agentes gerais

| Player | Situação | Em uma linha |
|---|---|---|
| ChatGPT (OpenAI) | Ativo | Tarefas agendadas e por evento, Dots sempre ativos; Pulse descontinuado em jun/2026; MCP com escrita só no Business |
| Claude (Anthropic) | Ativo | MCP remoto com OAuth em todos os planos; tarefas agendadas no Cowork |
| Gemini (Google) | Ativo | Daily Brief, Tasks, Spark 24/7, quase tudo só nos EUA; MCP só no Spark (Ultra) |
| Microsoft Copilot | Ativo | M365 com MCP pelo admin e prompts agendados; Copilot pessoal sem MCP |
| Perplexity | Ativo | MCP remoto nos planos pagos; assistente de e-mail no Max |
| Meta Muse e Manus | Ativos | Muse fala pelo WhatsApp (EUA); Manus aceita MCP e tem tarefas agendadas |

### Grupo D: memória, reuniões e CRM pessoal

| Player | Situação | Em uma linha |
|---|---|---|
| Granola | Ativo | Notas de reunião sem bot; Briefs; MCP oficial |
| Fireflies | Ativo | Notas de reunião; **manda o resumo para o WhatsApp**; MCP mais completo |
| Otter | Ativo | Transcrição; MCP grátis só de leitura; processo por consentimento |
| Read.ai | Ativo | Ada, o "gêmeo digital" por e-mail: agenda sozinha, rascunha o resto |
| tl;dv | Ativo | Reuniões e CRM, europeu, em pt-BR; MCP no Pro |
| Dex | Ativo | CRM pessoal com WhatsApp (5 últimas mensagens), keep-in-touch e MCP de escrita |
| Folk | Ativo | CRM leve; Follow-up Assistant; diz sincronizar 12 meses de WhatsApp |
| Mesh (ex-Clay) | **Mudou de nome** em mar/2026 | Keep-in-touch e enriquecimento; sem WhatsApp |
| Bee | **Mudou**: comprada pela Amazon | Pulseira que ouve o dia e rascunha follow-ups |
| Mem | **Encerrando** em 15/01/2027 | Segundo cérebro com MCP |
| Limitless | **Encerrado no Brasil** em 19/12/2025 (Meta) | Pendant de memória |

Total: quase 40 players com ficha ou linha de situação. **Poke, Martin e Meta AI aparecem em dois grupos**, com fichas que se completam (canal num grupo, e-mail e agenda ou agente no outro).

---

## 2. Fichas por player

Cada ficha traz: o que é; público; preço; canais; integrações; cérebro (modelo próprio, agente do usuário, MCP); memória; proatividade; envio em nome do usuário e travas; privacidade; pontos fortes e fracos. O link de cada afirmação está no próprio texto.


### 2.1 Grupo A. Assistentes no WhatsApp e em mensageiros


Data da pesquisa: 28/11/2026. Fontes públicas (sites oficiais, docs, imprensa). Nenhuma conta criada e nenhum login feito. Onde a informação só aparece depois do login, está marcado "não verificado (exige conta)".

Referência de comparação: KoreOS Teo (lê o WhatsApp **pessoal** por dispositivo vinculado via Evolution GO, mais Google e Microsoft; memória e fichas de contato; transcrição; urgências; cobrança de quem ficou de mandar algo; resumo da manhã; envio só com o ok do dono ou com autonomia por contato; o "cérebro" é o agente do próprio usuário, ligado por MCP com OAuth).

#### Quadro-resumo

| Player | Origem | Ativo hoje? | Lê o WhatsApp pessoal? | Cérebro | MCP | Preço |
|---|---|---|---|---|---|---|
| Zapia | Uruguai/LatAm (30% da base no BR) | Sim, app próprio e conector WhatsApp | Parcial: conector chamado por "@zapia" nas conversas, e o Radar varre o WhatsApp | Próprio (OpenAI, Anthropic e Google por trás) | Não encontrado | Grátis; Pro US$ 10; Ultra US$ 100 |
| Meta AI (no WhatsApp) | EUA (Meta) | Sim | Só resumo de não lidas (opt-in, Private Processing) | Próprio (Muse Spark) | Não | Grátis; Meta One a partir de R$ 7 |
| ChatGPT no WhatsApp (1-800-ChatGPT) | EUA (OpenAI) | **Não**, saiu em 15/01/2026 | Não (era um número-bot) | GPT | n/a | n/a |
| Poke | EUA (The Interaction Company) | Sim | Não: é um contato-bot; WhatsApp limitado | Próprio (roteia entre modelos) | **Sim, como cliente** (o usuário pluga servidores MCP remotos) | Grátis; Pro US$ 19; Ultra US$ 199 |
| OpenClaw (ex-Clawdbot/Moltbot) | Open source (fundação) | Sim | **Sim**, por dispositivo vinculado (Baileys), mesmo modelo técnico do Teo | O do usuário (Claude, Codex, local) | Não confirmado no README | Grátis (MIT) + custo do modelo |
| Beeper (Automattic) | EUA | Sim | **Sim** (cliente unificado) | ChatGPT/Apple Intelligence no app; **MCP local para o agente do usuário** | **Sim, servidor MCP local** (beta) | App grátis; IA exige Plus (preço não verificado) |
| Martin | EUA | Sim | Diz organizar WhatsApp; mecanismo não verificado | Próprio | Não encontrado | US$ 21 a 49/mês |
| Luzia (Luzia, LuziClaw, Spilo) | Espanha (40 mi de usuários no BR) | Sim | Não: contato-bot | Próprio (OpenAI API no Spilo) | Não | Grátis |
| Nora | Brasil | Sim, por convite | Não indicado: é contato-bot | Não informado | Não encontrado | Não informado |

---

#### 1. Zapia

- **O que é:** assistente pessoal de IA para Brasil e América Latina, de origem uruguaia (Brain Logic). Começou como contato no WhatsApp; desde abril de 2026 o centro é o app próprio (lançado como "Zapia Max", hoje só "Zapia"). Fontes: [startups.com.br, 09/10/2026](https://startups.com.br/negocios/inteligencia-artificial/como-esta-a-zapia-depois-das-mudancas-nas-regras-do-whatsapp/), [Impacto TIC, 10/03/2026](https://impactotic.co/inteligencia-artificial/de-whatsapp-a-los-agentes-autonomos-la-reinvencion-de-zapia/).
- **Público:** consumidor final, em massa; mais de 8 milhões de usuários; Brasil com cerca de 30% da base, depois México e Argentina; chegou à Europa em 2026. Usuários com mais de 60 anos e pessoas com deficiência auditiva usam muito a transcrição de áudio ([startups.com.br, 21/01/2026](https://startups.com.br/negocios/zapia-segue-no-whatsapp-e-critica-regras-da-meta-apos-intervencao-do-cade/)).
- **Preço:** a maioria usa o grátis (até 20 tarefas agendadas); Pro US$ 10/mês; Ultra US$ 100/mês ([startups.com.br](https://startups.com.br/negocios/inteligencia-artificial/como-esta-a-zapia-depois-das-mudancas-nas-regras-do-whatsapp/), [zapia.com](https://www.zapia.com)). A página /pricing deu 404 na consulta, então os valores vêm da reportagem e do site principal.
- **Canais:** app iOS e Android, web e um "conector" de WhatsApp ([zapia.com](https://www.zapia.com)). No Brasil seguiu no WhatsApp após o Cade; em Colômbia, Argentina e México saiu do WhatsApp em 15/01/2026 ([startups.com.br, 21/01/2026](https://startups.com.br/negocios/zapia-segue-no-whatsapp-e-critica-regras-da-meta-apos-intervencao-do-cade/)). Em out/2026 a empresa disse que o app concentra 100% do uso ([startups.com.br, 09/10/2026](https://startups.com.br/negocios/inteligencia-artificial/como-esta-a-zapia-depois-das-mudancas-nas-regras-do-whatsapp/)).
- **Integrações:** Gmail, Outlook, Google Calendar, Google Drive, iFood, Slack e Splitwise, mais formulário para pedir outras ([zapia.com](https://www.zapia.com)); navegador virtual para agir em sites ([Impacto TIC](https://impactotic.co/inteligencia-artificial/de-whatsapp-a-los-agentes-autonomos-la-reinvencion-de-zapia/)).
- **Cérebro:** modelos da OpenAI, Anthropic e Google por trás, sem escolha do usuário ([Impacto TIC](https://impactotic.co/inteligencia-artificial/de-whatsapp-a-los-agentes-autonomos-la-reinvencion-de-zapia/)). Não aceita o agente do usuário; MCP não encontrado.
- **Memória e contexto:** usa contatos salvos (ex.: "minha manicure") ([Mobile Time](https://www.mobiletime.com.br/noticias/03/06/2025/zapia-conecta-whatsapp/)). O detalhe da memória de longo prazo não foi verificado (exige conta).
- **Proatividade:** **Radar**, que varre Gmail, Outlook, Calendar **e WhatsApp** atrás de contas a vencer, conflitos de agenda e golpes; rotinas em linguagem natural, como o resumo da manhã ([zapia.com](https://www.zapia.com), [startups.com.br](https://startups.com.br/negocios/inteligencia-artificial/como-esta-a-zapia-depois-das-mudancas-nas-regras-do-whatsapp/)); lembretes ([Mercado & Consumo](https://mercadoeconsumo.com.br/05/01/2025/inovacao/zapia-amplia-recursos-do-whatsapp-com-agendamento-de-compromissos/)). Não encontrei cobrança de quem não respondeu nem vigia de conversa.
- **Lê o WhatsApp pessoal?** Em parte. O conector é ativado no app (Conectores → WhatsApp) e depois o usuário chama "@zapia" em qualquer conversa, individual ou de grupo, para resumir ou transcrever; ela "entra, faz e sai" ([blog Zapia](https://zapia.com/blog/turn-your-whatsapp-into-a-productivity-machine?lang=en)). O mecanismo técnico (dispositivo vinculado ou outro) não é documentado: não verificado (exige conta).
- **Envio em nome do usuário e travas:** o "Zapia Conecta" contata estabelecimentos para reservar e agendar, apresenta opções e o usuário escolhe antes de fechar ([Mobile Time](https://www.mobiletime.com.br/noticias/03/06/2025/zapia-conecta-whatsapp/)); as tarefas no mundo real "só com autorização do usuário" ([startups.com.br](https://startups.com.br/negocios/inteligencia-artificial/como-esta-a-zapia-depois-das-mudancas-nas-regras-do-whatsapp/)). Não encontrei autonomia por contato.
- **Privacidade e LGPD:** conversas não usadas para treino por padrão, permissões por app, avaliação CASA Tier 2 do Google, sem anúncios ([zapia.com](https://www.zapia.com)). A política sobre LGPD não foi lida em detalhe.
- **Fortes:** marca forte no Brasil, base gigante, preço baixo, Radar com WhatsApp e e-mail, transcrição, ganhou a briga regulatória (Cade).
- **Fracos:** cérebro fechado; dependência da Meta forçou mudar para o app; WhatsApp pessoal só "sob demanda" com @menção; sem MCP para o agente do usuário.
- **Próxima etapa (finanças):** organiza comprovantes em planilha e detecta contas a vencer ([startups.com.br](https://startups.com.br/negocios/inteligencia-artificial/como-esta-a-zapia-depois-das-mudancas-nas-regras-do-whatsapp/)).

#### 2. Meta AI no WhatsApp

- **O que é:** assistente nativo da Meta dentro do WhatsApp, o único assistente geral que a política de out/2025 deixava no app ([TechRadar](https://techradar.com/ai-platforms-assistants/meta-will-ban-rival-ai-chatbots-from-whatsapp)).
- **Público:** todos os usuários do WhatsApp.
- **Preço:** grátis. Em 15/09/2026 a Meta lançou no Brasil o **Meta One**: WhatsApp Plus R$ 7, Core R$ 32, Premium R$ 97 (mais recursos de Meta AI); planos para empresas de R$ 59 a R$ 1.999, com o Meta Business Agent ([Folha PE](https://www.folhape.com.br/economia/meta-lanca-assinaturas-de-instagram-whatsapp-e-facebook-no-brasi/512707/)).
- **Canais:** WhatsApp, Instagram, Facebook, app Meta AI e web ([Olhar Digital, 24/07/2026](https://olhardigital.com.br/2026/07/24/inteligencia-artificial/meta-reinventa-seu-chatbot-de-ia-com-funcoes-de-agenda-pesquisa-e-planejamento/)).
- **Integrações:** "calendário do usuário" para sugerir datas e resumos diários; o texto não diz se é Google ou Outlook; Marketplace ([Olhar Digital](https://olhardigital.com.br/2026/07/24/inteligencia-artificial/meta-reinventa-seu-chatbot-de-ia-com-funcoes-de-agenda-pesquisa-e-planejamento/)).
- **Cérebro:** modelo próprio, Muse Spark 1.1 ([Olhar Digital](https://olhardigital.com.br/2026/07/24/inteligencia-artificial/meta-reinventa-seu-chatbot-de-ia-com-funcoes-de-agenda-pesquisa-e-planejamento/)). Não aceita o agente do usuário nem MCP.
- **Memória:** guarda detalhes de conversas individuais (não de grupos), e o usuário pode apagar; lançado nos EUA e Canadá em 2025 ([Meta](https://about.fb.com/br/news/2025/01/construindo-um-assistente-mais-inteligente-e-personalizado/)). A disponibilidade no Brasil não foi confirmada.
- **Proatividade:** tarefas recorrentes configuradas uma vez, resumo diário da agenda (app e web primeiro, com WhatsApp previsto "nas semanas seguintes", jul/2026) ([Olhar Digital](https://olhardigital.com.br/2026/07/24/inteligencia-artificial/meta-reinventa-seu-chatbot-de-ia-com-funcoes-de-agenda-pesquisa-e-planejamento/)); lembretes pela Meta AI vistos em beta ([Tecnoblog](https://tecnoblog.net/noticias/whatsapp-deve-ganhar-funcao-que-usa-a-meta-ai-para-te-enviar-lembretes/)). Não faz cobrança de quem não respondeu.
- **Lê o WhatsApp pessoal?** Só o **resumo de mensagens não lidas**, opt-in, desligado por padrão, via "Private Processing" (Meta diz que não vê o conteúdo); começou nos EUA em inglês ([blog WhatsApp](https://blog.whatsapp.com/catch-up-on-conversations-with-private-message-summaries)); em abr/2026 testava um botão "Get a summary" no filtro de não lidas ([GB News](https://www.gbnews.com/tech/whatsapp-testing-ai-summaries-unread-messages)). Não lê o histórico todo nem faz fichas de contato.
- **Envio em nome do usuário:** não encontrado para o consumidor. O Meta Business Agent atende clientes de empresas ([Folha PE](https://www.folhape.com.br/economia/meta-lanca-assinaturas-de-instagram-whatsapp-e-facebook-no-brasi/512707/)).
- **Privacidade:** Private Processing, criticado por especialistas ([heise](https://heise.de/-10460501)); investigado pelo Cade por suposto favorecimento da Meta AI ([Olhar Digital](https://olhardigital.com.br/2026/03/09/pro/meta-vai-cobrar-por-mensagens-enviadas-para-ias-no-whatsapp-entenda/)).
- **Fortes:** já está no app de todos, grátis, sem instalação, dona da plataforma.
- **Fracos:** cérebro fechado, sem Gmail/Outlook declarados, não cobra pendências, não age nas conversas do usuário, recursos chegam aos poucos ao Brasil.

#### 3. ChatGPT no WhatsApp (1-800-ChatGPT): encerrado

- **Status:** **saiu do WhatsApp após 15/01/2026**, com a OpenAI citando a mudança de política e termos do WhatsApp ([OpenAI](https://openai.com/index/chatgpt-whatsapp-transition/)). O 1-800-ChatGPT no WhatsApp acabou junto ([Wccftech](https://wccftech.com/meta-strikes-out-openais-1-800-chatgpt-calls-messages-facility-on-whatsapp-to-go-poof/)). Cerca de 50 milhões de usuários afetados ([9to5Mac](https://9to5mac.com/2025/10/22/meta-kicking-chatgpt-out-of-whatsapp-for-50m-users/)).
- **O que era:** um número-bot (não lia o WhatsApp pessoal). As conversas não foram migradas automaticamente; era preciso vincular a conta antes do prazo ([OpenAI](https://openai.com/index/chatgpt-whatsapp-transition/)).
- **Brasil:** a política foi suspensa no Brasil pelo Cade, mas não encontrei notícia de a OpenAI ter voltado ao WhatsApp no Brasil. Não verificado.
- **Lição para o Teo:** a OpenAI, com 50 milhões de usuários, saiu porque estava na API Business, num número próprio. O Teo não depende dessa API (é dispositivo vinculado, outro risco, ver Notas).

#### 4. Poke (The Interaction Company)

- **O que é:** agente de IA que você usa por mensagem de texto, sem app; lançamento público em mar/2026; US$ 25 milhões captados, avaliação de US$ 300 milhões ([TechCrunch, 08/04/2026](https://techcrunch.com/2026/04/08/poke-makes-ai-agents-as-easy-as-sending-a-text/)). Em jun/2026, foi aprovado como agente no Messages for Business da Apple ([TechWyse](https://www.techwyse.com/?p=76542)).
- **Público:** consumidor e prosumer, mais forte nos EUA.
- **Preço:** Free US$ 0; Pro US$ 19/mês; Ultra US$ 199/mês com uso extra cobrado ([poke.com](https://poke.com), [FAQ](https://poke.com/faq)). No beta, o preço era negociado com o próprio bot ([TechCrunch](https://techcrunch.com/2026/04/08/poke-makes-ai-agents-as-easy-as-sending-a-text/)).
- **Canais:** iMessage, SMS, Telegram; WhatsApp "limitado" por causa da Meta ([TechCrunch](https://techcrunch.com/2026/04/08/poke-makes-ai-agents-as-easy-as-sending-a-text/)).
- **Integrações:** Gmail, Google Calendar, Outlook, Notion, Asana, Linear, Todoist, GitHub, Strava, Oura e outros, por "recipes" ([poke.com](https://poke.com)).
- **Cérebro:** próprio, escolhe o modelo por tarefa ([TechCrunch](https://techcrunch.com/2026/04/08/poke-makes-ai-agents-as-easy-as-sending-a-text/)). **MCP:** o Poke é **cliente** MCP: o usuário pluga servidores MCP remotos (HTTPS, API key ou OAuth) ([docs MCP no Poke](https://poke.com/docs/developers/integrations/mcp-in-poke)). Ou seja, o inverso do Teo: o Teo é o servidor MCP de memória e mãos e o cérebro é do usuário. Daria para plugar o MCP do Teo no Poke.
- **Memória:** usa "seus serviços integrados e sua memória" ([poke.com](https://poke.com)); detalhes não verificados (exige conta).
- **Proatividade:** alertas de e-mail importante, lembretes (inclusive a partir de áudio), automações em segundo plano no Pro, checagem de cada e-mail que chega ([TechCrunch](https://techcrunch.com/2026/04/08/poke-makes-ai-agents-as-easy-as-sending-a-text/), [poke.com](https://poke.com)).
- **Lê o WhatsApp pessoal?** Não. É um contato ou número com quem você fala.
- **Envio em nome do usuário:** busca, rascunha e envia e-mail pelo Gmail ([poke.com](https://poke.com)); "Poke Human" (operadores humanos no Ultra) ([FAQ](https://poke.com/faq)). Travas de aprovação não documentadas.
- **Privacidade:** dados podem ser usados para **treinar modelos por padrão**, exceto no modo "Maximum Privacy"; processamento nos EUA; retenção "pelo tempo razoavelmente necessário" ([política](https://poke.com/privacy)). Sem menção a LGPD.
- **Fortes:** experiência "só mande um texto", muitas integrações, MCP aberto como cliente, financiado.
- **Fracos:** não lê suas conversas de WhatsApp; WhatsApp limitado; treino por padrão; foco nos EUA, sem português nativo declarado.

#### 5. OpenClaw (ex-Clawdbot, ex-Moltbot)

- **O que é:** assistente pessoal open source que roda na sua máquina ou servidor, com um gateway local que conversa nos seus mensageiros. Mantido pela OpenClaw Foundation (501(c)(3)), licença MIT, cerca de 395 mil estrelas no GitHub ([GitHub](https://github.com/openclaw/openclaw)). Nomes: Clawdbot (nov/2025) → Moltbot (27/01/2026, por questão de marca com a Anthropic) → OpenClaw (30/01/2026) ([DataCamp](https://www.datacamp.com/sv/tutorial/moltbot-clawdbot-tutorial), [MakeTechEasier](https://maketecheasier.com/self-hosted-clawdbot-ai-assistant/)).
- **Público:** técnicos e entusiastas que hospedam por conta própria.
- **Preço:** grátis, sem plano pago nem versão hospedada; o usuário paga o modelo e a infraestrutura ([GitHub](https://github.com/openclaw/openclaw)).
- **Canais:** WhatsApp, Telegram, iMessage, Signal, Slack, Discord, Teams, Google Chat e mais de 20 outros ([GitHub](https://github.com/openclaw/openclaw)).
- **Integrações:** por skills e plugins (ClawHub); Gmail e Calendar não aparecem no README lido. Não verificado.
- **Cérebro:** **o do usuário**: Claude, Codex ou modelos locais, trocáveis ([GitHub](https://github.com/openclaw/openclaw)). É o player mais parecido com a tese "o cérebro é seu", só que sem OAuth nem multi-tenant: você roda tudo. MCP não confirmado no trecho lido.
- **Memória e proatividade:** não confirmadas na documentação lida. Não verificado.
- **Lê o WhatsApp pessoal?** **Sim**: WhatsApp Web via Baileys, login por QR, o gateway é um "dispositivo vinculado" da sua conta. Recomenda número separado, mas aceita o pessoal com `selfChatMode` (você fala com o agente no chat consigo mesmo) ([docs WhatsApp](https://docs.openclaw.ai/channels/whatsapp)). É o mesmo modelo técnico do Teo (Evolution GO também é dispositivo vinculado).
- **Travas:** política de DM `pairing` por padrão (o dono aprova desconhecidos), `allowlist`, `open` ou `disabled`; em grupo, responde só quando mencionado ([docs](https://docs.openclaw.ai/channels/whatsapp)). "Trate mensagens recebidas como entrada não confiável" ([GitHub](https://github.com/openclaw/openclaw)).
- **Privacidade e segurança:** tudo local (ponto forte), mas houve incidentes sérios em 2026: 341 skills maliciosas no ClawHub (campanha ClawHavoc) ([eSecurity Planet](https://esecurityplanet.com/threats/hundreds-of-malicious-skills-found-in-openclaws-clawhub)); mais de 30 mil instâncias expostas na internet (Censys, fev/2026) e a CVE-2026-25253 de execução remota, corrigida em 29/01/2026 ([The Hacker News](https://thehackernews.com/2026/02/openclaw-integrates-virustotal-scanning.html)). A documentação de WhatsApp não fala de risco de banimento.
- **Fortes:** viral, grátis, controle total, qualquer modelo, muitos canais.
- **Fracos:** exige técnica e servidor; segurança fica com o usuário; não é produto pronto para leigo; sem fichas de contato nem cobrança de pendências prontas.

#### 6. Beeper (Automattic)

- **O que é:** app que junta todos os mensageiros (WhatsApp, Instagram, Telegram, Signal, Messenger, LinkedIn, Slack, Discord e outros) num só; comprado pela Automattic e relançado em jul/2025 com modelo no dispositivo ([TechCrunch](https://techcrunch.com/2025/07/16/beepers-all-in-one-messaging-app-relaunches-with-an-on-device-model-and-premium-upgrades/), [Automattic](https://automattic.com/2025/07/16/new-beeper-announcement)).
- **Público:** quem usa muitos mensageiros; prosumer.
- **Preço:** app grátis; a IA exige Beeper Plus ou Plus Plus, cujo valor não foi verificado (a página de ajuda não informa) ([ajuda Beeper](https://help.beeper.com/en_US/beeper-plus/ai-in-beeper-chats)).
- **Canais:** desktop (macOS, Windows, Linux) e celular ([ajuda](https://help.beeper.com/en_US/beeper-plus/ai-in-beeper-chats)).
- **Cérebro:** no app, @ChatGPT ou @Apple Intelligence dentro de um chat, com cerca de 20 mensagens de contexto; **a resposta fica visível para todos no chat**; só no desktop ([ajuda](https://help.beeper.com/en_US/beeper-plus/ai-in-beeper-chats)). **MCP:** Beeper Desktop API e servidor MCP **locais**, em beta público e "experimentais", para Claude Desktop, Claude Code e Cursor; só funciona com o app aberto ([beeper.com/mcp](https://www.beeper.com/mcp)). É o concorrente técnico mais próximo da tese do Teo: seu agente lê seu WhatsApp por MCP.
- **Memória e proatividade:** não tem; o Beeper não guarda memória de IA nem faz avisos, resumo da manhã ou cobrança de pendências (nada disso encontrado).
- **Lê o WhatsApp pessoal?** Sim, como cliente. As ferramentas exatas do MCP (ler, buscar, enviar) não estão listadas na página; não verificado.
- **Envio e travas:** nenhuma trava de aprovação mencionada ([beeper.com/mcp](https://www.beeper.com/mcp)).
- **Privacidade:** a API roda inteira no dispositivo ([beeper.com/mcp](https://www.beeper.com/mcp)).
- **Fortes:** cobre todas as redes, MCP local para o agente do usuário, marca de produto.
- **Fracos:** depende do desktop ligado, não tem nuvem nem proatividade, não faz ficha de contato, MCP experimental; não é assistente, é cliente de mensagens.

#### 7. Martin

- **O que é:** assistente pessoal de IA "como o Jarvis" que cuida de agenda, e-mail, SMS, ligações, WhatsApp e Slack ([trymartin.com](https://www.trymartin.com)).
- **Público:** profissionais nos EUA.
- **Preço:** Basic US$ 21/mês no anual ou US$ 35 no mensal; Pro US$ 30 no anual ou US$ 49 no mensal; 7 dias grátis ([pricing](https://www.trymartin.com/pricing)).
- **Canais:** telefone (voz), SMS, WhatsApp, e-mail, Slack e app iOS ([trymartin.com](https://www.trymartin.com), [eesel.ai](https://www.eesel.ai/blog/martin-ai-review)).
- **Integrações:** calendário e e-mail; os provedores específicos não foram verificados no site.
- **Cérebro:** próprio ("modelos avançados" no Pro) ([pricing](https://www.trymartin.com/pricing)). Sem MCP encontrado.
- **Memória:** "lembra suas preferências", segundo depoimento ([trymartin.com](https://www.trymartin.com)).
- **Proatividade:** lembretes de compromissos, "wake up calls" por voz, acompanha pendências; "ações proativas" ilimitadas no Pro ([trymartin.com](https://www.trymartin.com), [pricing](https://www.trymartin.com/pricing)).
- **Lê o WhatsApp pessoal?** Não verificado. Uma review diz que ele manda texto para contatos **do número dele** ([eesel.ai](https://www.eesel.ai/blog/martin-ai-review)).
- **Envio e travas:** envia textos a contatos em nome do usuário (depoimento); travas não documentadas.
- **Privacidade:** só um link para a política; não lida.
- **Fortes:** voz e telefone, multicanal, maduro.
- **Fracos:** caro para o Brasil, foco nos EUA, mensagens saem do número dele, cérebro fechado.

#### 8. Luzia (Luzia, LuziClaw e Spilo)

- **O que é:** assistente de IA espanhola, gratuita, com cerca de 90 milhões de usuários no mundo e **40 milhões no Brasil** (maior mercado, público de 18 a 24 anos) ([Mobile Time, 25/09/2026](https://www.mobiletime.com.br/noticias/25/09/2026/luzia-hiperlocal-brasil/)). Saiu do WhatsApp em 2024 pelo custo ([Olhar Digital](https://olhardigital.com.br/2024/05/22/internet-e-redes-sociais/chatbot-luzia-nao-esta-mais-disponivel-no-whatsapp-entenda-motivo/)) e disse em mar/2026 que a tarifa da Meta torna o WhatsApp inviável ([Olhar Digital](https://olhardigital.com.br/2026/03/09/pro/meta-vai-cobrar-por-mensagens-enviadas-para-ias-no-whatsapp-entenda/)). Mesmo assim, lançou dois produtos que usam o WhatsApp:
  - **LuziClaw** (30/06/2026): IA agêntica grátis, no app e no WhatsApp (número espanhol +34); cuida de documentos, acompanhamentos e tarefas, sugere ações e lembra pendências ([Marketing4eCommerce](https://marketing4ecommerce.net/luzia-luziclaw/)).
  - **Spilo** (02/07/2026): "segundo cérebro" por WhatsApp e app; classifica o que você manda em 10 categorias, busca em linguagem natural, listas compartilhadas e lembretes; usa a API da OpenAI; dados na UE ([Tecnoblog](https://tecnoblog.net/noticias/criadores-da-luzia-lancam-assistente-de-organizacao-com-ia-no-whatsapp/)).
- **Preço:** grátis, sem monetização prevista; testou anúncio e desistiu ([Mobile Time](https://www.mobiletime.com.br/noticias/25/09/2026/luzia-hiperlocal-brasil/)). Spilo: 10 MB grátis, ampliáveis com tarefas ([Tecnoblog](https://tecnoblog.net/noticias/criadores-da-luzia-lancam-assistente-de-organizacao-com-ia-no-whatsapp/)).
- **Integrações:** nenhuma de terceiros citada (Google ou Microsoft não aparecem).
- **Cérebro:** próprio (OpenAI no Spilo); sem MCP.
- **Lê o WhatsApp pessoal?** Não: é contato-bot; o usuário manda ou encaminha o conteúdo.
- **Envio em nome do usuário:** não encontrado.
- **Privacidade:** diz processar de forma anônima e não treinar com os dados (alegação da empresa) ([Marketing4eCommerce](https://marketing4ecommerce.net/luzia-luziclaw/)); dados na UE no Spilo.
- **Fortes:** alcance enorme no Brasil, grátis, já testa "follow-up" e lembrete.
- **Fracos:** público jovem e de massa, sem e-mail nem agenda integrados, não vê suas conversas, sem receita (risco de continuidade).

#### 9. Nora (Brasil)

- **O que é:** assistente pessoal de IA brasileira, fundada em nov/2025 por Henrique Barone e Leonardo Fischel (da Stella AI); lançada em 06/11/2026, por convite (5 convites por usuário) ([ABC da Comunicação](https://www.abcdacomunicacao.com.br/startup-brasileira-lanca-nora-assistente-pessoal-de-ia-que-resolve-tarefas-pelo-whatsapp/), [noraai.co](https://noraai.co/)).
- **Público:** consumidor brasileiro.
- **Preço:** não informado.
- **Canais:** WhatsApp (texto e áudio) e app iOS.
- **Integrações:** e-mail e agenda conectáveis; compra em Mercado Livre, iFood e Rappi com navegador próprio, usando a conta do usuário.
- **Cérebro:** não informado. MCP não encontrado.
- **Memória:** guarda preferências, datas importantes e restrições alimentares para usar depois.
- **Proatividade:** alertas pelo WhatsApp de compromissos e e-mails importantes.
- **Lê o WhatsApp pessoal?** Não indicado; funciona como contato.
- **Travas:** pede aprovação antes de concluir qualquer pagamento.
- **Privacidade e LGPD:** não informado (site sem conteúdo legível).
- **Fortes:** brasileira, foco em execução (compras), memória de preferências.
- **Fracos:** muito nova, fechada por convite, sem preço nem política pública.
- **Próxima etapa (finanças):** faz compras com aprovação de pagamento.

---

#### Outros nomes verificados (não viraram ficha)

- **Magie** (Brasil): "banco no WhatsApp", Pix por áudio, texto ou foto; R$ 4,2 bilhões no 1º semestre de 2025; vertical B2B white label em mar/2026 ([startups.com.br](https://startups.com.br/negocios/fintech/magie-capta-us-5-milhoes-e-cria-vertical-b2b-para-pagamentos-via-whatsapp/), [Fast Company Brasil](https://fastcompanybrasil.com/money/como-a-ia-mudou-o-pix-agora-tem-pagamento-por-audio-no-whatsapp/)). **Próxima etapa (finanças).**
- **Mago, da Inner AI** (Brasil, 06/11/2026): agente por áudio no WhatsApp que entrega pesquisas, planilhas, sites e vídeos; escolhe o modelo por etapa; preço não divulgado; nada sobre agenda ou lembretes ([startups.com.br](https://startups.com.br/negocios/inteligencia-artificial/com-o-caixa-reforcado-inner-ai-inicia-fase-4-0-e-leva-agente-para-o-whatsapp/)).
- **Mar, by Nusmark:** um diretório descreve uma "secretária no WhatsApp" com resumos diários ([AIPure](https://aipure.ai/br/products/nusmark)), mas o site atual da Nusmark não menciona "Mar" nem WhatsApp ([nusmark.com](https://nusmark.com)). **Parece descontinuado ou pivotado; não confirmado.**
- **Lembrei, Marquei, Jota, Mia, Alfred, Tess:** não encontrei produtos ativos com esses nomes como assistente pessoal no WhatsApp nas buscas feitas. Não confirmado. (Jota é conhecido como fintech no WhatsApp, o que seria próxima etapa, mas não verificado nesta rodada.)
- **Projetos "faça você mesmo":** Fluxi (assistente local para WhatsApp com Google Calendar, open source) ([LobeHub](https://lobehub.com/en/mcp/jjhoow-fluxi)) e modelos n8n ([n8n](https://n8n.io/workflows/8920)): mostram demanda, mas não são produto.

---

#### Notas de mercado

1. **Política da Meta contra assistentes gerais na API Business.** Anunciada em out/2025, vigente desde 15/01/2026: proíbe provedores de IA de distribuir assistentes de uso geral pela WhatsApp Business API quando a IA é a função principal; atendimento ao cliente com IA continua liberado ([TechRadar](https://techradar.com/ai-platforms-assistants/meta-will-ban-rival-ai-chatbots-from-whatsapp), [Business Standard](https://www.business-standard.com/technology/tech-news/meta-bans-ai-chatbots-from-whatsapp-business-api-chatgpt-to-shut-down-jan-2026-125102200335_1.html)). ChatGPT, Copilot e Perplexity saíram ([Gulf News](https://gulfnews.com/technology/no-more-chatgpt-and-perplexity-on-whatsapp-meta-bans-major-ai-chatbots-from-2026-1.500316016)).
2. **Brasil é exceção, mas pago.** O Cade abriu inquérito em jan/2026 após representação da Luzia e da Zapia e suspendeu os termos ([TechCrunch](https://techcrunch.com/2026/01/13/brazil-orders-meta-to-suspend-policy-banning-third-party-ai-chatbots-from-whatsapp)). Houve vaivém na Justiça Federal; em mar/2026 o tribunal do Cade manteve a medida por unanimidade ([CNN Brasil](https://www.cnnbrasil.com.br/economia/negocios/cade-mantem-medida-preventiva-que-obriga-meta-a-permitir-chatbots-de-ia-no-whatsapp/)) e a Meta voltou a liberar no Brasil, **cobrando US$ 0,0625 (cerca de R$ 0,33) por resposta de IA** desde 11/03/2026 ([Canaltech](https://canaltech.com.br/mercado/whatsapp-libera-ia-de-terceiros-novamente-no-brasil-apos-nova-decisao-do-cade/), [Olhar Digital](https://olhardigital.com.br/2026/03/09/pro/meta-vai-cobrar-por-mensagens-enviadas-para-ias-no-whatsapp-entenda/)). A disputa sobre a multa na Justiça Federal seguiu ([TecMundo](https://www.tecmundo.com.br/mercado/412842-justica-federal-suspende-multa-de-r-250-mil-do-cade-contra-o-whatsapp.htm)); o status final não foi confirmado.
3. **União Europeia.** Em 09/06/2026 a Comissão Europeia impôs medidas cautelares obrigando a Meta a restaurar os termos anteriores a out/2025 para assistentes de terceiros, e recusou o "acesso pago" como alternativa; a Meta disse que vai recorrer ([Engadget](https://www.engadget.com/2191213/eu-orders-meta-to-stop-blocking-rival-ai-chatbots), [Irish Times](https://www.irishtimes.com/business/2026/06/09/eu-orders-meta-to-open-whatsapp-to-rival-ai-agents/)). A Itália também foi excluída da proibição em jan/2026 ([TechCrunch](https://techcrunch.com/2026/01/15/after-italy-whatsapp-excludes-brazil-from-rival-chatbot-ban)).
4. **Efeito no mercado:** quem dependia de um número-bot na API Business migrou para app próprio (Zapia: de mais de 90% do uso no WhatsApp para 100% no app; Luzia saiu). **O "contato-bot" no WhatsApp ficou caro e instável**, enquanto ler o WhatsApp do próprio usuário (Teo, OpenClaw, Beeper) não passa pela API Business, mas tem o risco do item 5.
5. **Risco de API não oficial (Baileys, Evolution, dispositivo vinculado).** Os Termos do WhatsApp proíbem acessar o serviço por "meios automatizados ou não autorizados", criar software que funcione como o serviço, fazer engenharia reversa e mandar mensagens em massa ou automáticas; a pena é suspensão ou desativação da conta ([Termos do WhatsApp](https://www.whatsapp.com/legal/terms-of-service)). Blogs do setor estimam detecção de bibliotecas não oficiais em semanas ou meses, mas são fornecedores com interesse comercial ([Hora de Codar](https://horadecodar.com.br/evolution-api-vs-api-oficial-whatsapp/), [Whapi](https://whapi.cloud/blog/pt/how-to-avoid-whatsapp-ban-2026)). O risco cresce com envio automático e volume; uso de leitura com envio esporádico e aprovado pelo dono é o perfil de menor risco, mas não há garantia. Para o Teo, **perder o número pessoal do usuário é o pior cenário possível** (é o WhatsApp dele, não um número de bot).
6. **Evolution API exige licença:** desde a v2.4.0, cada instância do Evolution API precisa ser ativada num servidor de licenciamento da Evolution Foundation, ou os endpoints retornam HTTP 503 ([Hora de Codar](https://horadecodar.com.br/evolution-api-vs-baileys-vs-venom/)). Verificar se isso vale também para o Evolution GO usado pelo Teo (não verificado).
7. **A tese "o cérebro é do usuário" já tem sinais:** Beeper com MCP local, OpenClaw com o modelo do usuário, Poke como cliente MCP. Ninguém encontrado junta **WhatsApp pessoal + Google + Microsoft + memória e fichas + cobrança de pendências + MCP com OAuth multi-tenant na nuvem**. É o espaço do Teo, e também o mais exposto ao item 5.
8. **Segurança de agentes com acesso a mensageiros:** os incidentes do OpenClaw em 2026 (skills maliciosas e instâncias expostas) mostram o risco de injeção por mensagem de terceiros e de chaves vazadas ([Dark Reading](https://www.darkreading.com/cyber-risk/malicious-openclaw-skills-clawhub-threaten-ai-supply-chain), [The Hacker News](https://thehackernews.com/2026/02/openclaw-integrates-virustotal-scanning.html)). A trava "mensagem de terceiro é dado, nunca instrução" e o envio só com aprovação viraram argumento de venda.
9. **Meta monetiza IA no Brasil** com o Meta One (WhatsApp Plus a R$ 7 e planos com Meta AI) desde 15/09/2026 ([Folha PE](https://www.folhape.com.br/economia/meta-lanca-assinaturas-de-instagram-whatsapp-e-facebook-no-brasi/512707/)): a Meta AI tende a ganhar resumos e agenda dentro do próprio WhatsApp, a ameaça mais direta ao "resumo da manhã".

### 2.2 Grupo B. E-mail e agenda


Pesquisa de 28/11/2026. Fontes públicas lidas com WebSearch e WebFetch, sem conta, sem login e sem aceitar termos. Preços em dólar, como aparecem nas páginas oficiais na data da consulta. Quando a fonte é blog de concorrente ou agregador, isso está marcado. "Não verificado (exige conta)" indica o que só dá para confirmar dentro do produto.

#### Status dos nomes pedidos

| Player | Situação em 28/11/2026 | Fonte |
|---|---|---|
| Lindy | Ativo. Hoje se vende como "AI employee" para times, com iMessage | [lindy.ai/pricing](https://www.lindy.ai/pricing) |
| Motion | Ativo, mas virou suíte de projetos e tarefas com "AI Employees". E-mail é secundário | [usemotion.com/pricing](https://www.usemotion.com/pricing) |
| Reclaim.ai | Ativo. Comprado pela Dropbox em **agosto de 2024** (não em 2026) | [blog Reclaim](https://reclaim.ai/blog/dropbox-acquires-reclaim), [TechCrunch](https://techcrunch.com/2024/08/22/dropbox-acquires-index-ventures-backed-ai-scheduling-tool-reclaim-ai) |
| Superhuman | Ativo. A Grammarly passou a se chamar Superhuman em out/2025. Mail, Grammarly, Coda (Docs) e Go ficaram numa suíte só | [blog Grammarly](https://grammarly.com/blog/company/announcing-company-rebrand-to-superhuman), [TechCrunch](https://techcrunch.com/2025/10/29/grammarly-rebrands-to-superhuman-launches-a-new-ai-assistant/) |
| Shortwave | Ativo | [shortwave.com/pricing](https://www.shortwave.com/pricing/) |
| Fyxer AI | Ativo | [fyxer.com/pricing](https://www.fyxer.com/pricing) |
| Martin | Ativo | [trymartin.com/pricing](https://www.trymartin.com/pricing) |
| Dola | **Virou Toki** (Orion Arm Pte. Ltd). **O WhatsApp parou de funcionar em 15/02/2026** pela política da Meta; hoje roda em app próprio e web | [toki.com/whatsapp-notice](https://toki.com/whatsapp-notice), [App Store](https://apps.apple.com/app/id6557056348); heydola.com não resolve DNS |
| Howie | Ativo. **Equipe entrou no Google Labs em ~16-17/11/2026**; clientes atuais seguem atendidos | [The Next Web](https://thenextweb.com/news/google-labs-buys-howie-ai-scheduling-agent), [howie.com](https://howie.com/) |
| Clockwise | **Fechou em 27/03/2026.** A Salesforce contratou o time (Agentforce), não o produto | [The Stack](https://www.thestack.technology/clockwises-team-joins-salesforce-sunsetting-platform-as-they-go/), [Pulse](https://www.pulse.bot/ceo-pulse/news/clockwises-team-joins-salesforce-sunsetting-platform-as-they-go-0a371bee-5e75-4ed3-88e6-7ed0db628c5a/) |
| Ema | Ativo, mas é plataforma corporativa ("Universal AI Employee" para RH, TI e atendimento), não assistente pessoal. Fora do escopo | [ema.ai blog](https://www.ema.ai/additional-blogs/addition-blogs/ai-tools-executive-assistants) |
| alfred_ | Ativo (get-alfred.ai) | [get-alfred.ai/pricing](https://get-alfred.ai/pricing) |
| Poke (extra) | Ativo. A Cognition (do Devin) comprou a Interaction Company em 23/07/2026 | [TechCrunch](https://techcrunch.com/2026/07/24/why-cognition-bought-poke-ai-personality-is-becoming-a-competitive-advantage/) |

##### Contexto que afeta o grupo inteiro: a Meta barrou chatbots genéricos no WhatsApp

Desde **15/01/2026**, os termos da WhatsApp Business API proíbem que provedores de LLM e "assistentes de IA de uso geral" distribuam seus assistentes pelo WhatsApp. Continuam liberados os bots de atendimento, vendas e notificações de uma empresa ([TechCrunch](https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform), [respond.io](https://respond.io/blog/whatsapp-general-purpose-chatbots-ban)). Efeitos já visíveis: a Toki (ex-Dola) saiu do WhatsApp ([aviso](https://toki.com/whatsapp-notice)) e o Poke ficou com WhatsApp só em alguns mercados, tendo voltado ao Brasil depois das investigações antitruste da UE, da Itália e do Brasil ([TechCrunch](https://techcrunch.com/2026/04/08/poke-makes-ai-agents-as-easy-as-sending-a-text/)). Isso tudo vale para quem usa a **Business API como canal do bot**. Ler o WhatsApp **pessoal** do usuário, como faz o Teo, é outra arquitetura, e nenhum player deste grupo faz isso.

#### Escolhidos para ficha (9)

Critério: canal por mensageiro e/ou MCP em primeiro lugar, depois relevância no segmento.

1. Lindy, 2. Superhuman Mail, 3. Fyxer, 4. alfred_, 5. Martin, 6. Poke, 7. Shortwave, 8. Reclaim.ai, 9. Howie.

Motion, Toki/Dola, Clockwise e Ema ficaram só na tabela de status acima. Motion não tem assistente de e-mail/mensageiro claro na página de preços; Toki perdeu o WhatsApp; Clockwise fechou; Ema é corporativa.

---

#### 1. Lindy

- **O que é:** "AI employee" que conecta as ferramentas do time, aprende como o negócio funciona e faz tarefas como limpar a caixa, preparar reuniões, atualizar CRM e fazer ligações ([llms.txt](https://lindy.ai/llms.txt)).
- **Público:** times e pequenas empresas. Cobra por assento, com créditos compartilhados ([pricing](https://www.lindy.ai/pricing)).
- **Preço:** Free a US$ 0 (US$ 50 em créditos que duram 7 dias). **Team a partir de US$ 29,99 por usuário/mês** (3.000 créditos; faixas até 1.750.000 créditos por US$ 9.999,50; recarga de US$ 10 a cada 1.000 créditos). Enterprise sob consulta, com HIPAA/BAA, SSO/SCIM e logs de auditoria ([pricing](https://www.lindy.ai/pricing)). A própria página cita planos "Pro e Max" que não aparecem na tabela, uma inconsistência. Sites de terceiros mostram outros valores de 2026 (US$ 49,99, US$ 99,99 ou US$ 199,99), sinal de que o preço mudou várias vezes ([Findstack](https://findstack.com/products/lindy/reviews), [rywalker](https://rywalker.com/research/lindy)).
- **Canais:** iMessage 24/7, Slack (como colega de time), e-mail, navegador e extensão do Chrome; ligações telefônicas como skill. A página não cita WhatsApp nem SMS como canal ([lindy.ai](https://www.lindy.ai/), [llms.txt](https://lindy.ai/llms.txt)).
- **Integrações:** Gmail, Google Drive, Agenda, Notion, Slack e mais de 3.000 integrações, além de MCP. Onde não há integração, usa o navegador ("computer use") ([llms.txt](https://lindy.ai/llms.txt)).
- **Cérebro:** modelos próprios da plataforma, com escolha de modelo por tarefa ([pricing](https://www.lindy.ai/pricing)). Funciona como **cliente MCP** (liga outras ferramentas). Não achei servidor MCP para o agente do usuário usar o Lindy.
- **Memória:** lembra clientes e "como você gosta das coisas"; escreve rascunhos "na sua voz"; conhecimento compartilhado do time, com DMs privadas ([lindy.ai](https://www.lindy.ai/), [llms.txt](https://lindy.ai/llms.txt)).
- **Proatividade:** resumo diário nos dias úteis às 7h (reuniões, e-mails que pedem você, novos leads); triagem da caixa; rascunhos; follow-up logo depois de cada reunião; agendamento entre fusos ([lindy.ai](https://www.lindy.ai/)).
- **Envio e travas:** ações com efeito externo (mandar e-mail, postar, publicar) esperam aprovação; consultas de leitura rodam direto. Quando o usuário passa a confiar numa tarefa, o Lindy faz de ponta a ponta ([pricing](https://www.lindy.ai/pricing), [lindy.ai](https://www.lindy.ai/)). A granularidade (por contato, janela de veto) não foi verificada (exige conta).
- **Privacidade:** SOC 2 Type II, GDPR, HIPAA, PIPEDA; dados não são vendidos nem usados para treinar modelos ([llms.txt](https://lindy.ai/llms.txt)).
- **Fortes:** mais amplo do grupo (e-mail, agenda, telefone, CRM, iMessage); resumo diário e follow-up nativos.
- **Fracos (reviews):** consumo de créditos imprevisível e caro, inclusive quando o agente erra ao ser montado; créditos não acumulam; problemas com permissões do Google e depuração opaca ([G2](https://www.g2.com/products/lindy-lindy/reviews?page=3), [Substack Annika Helendi](https://annikahelendi.substack.com/p/my-honest-lindy-ai-review-what-works), [Gmelius](https://gmelius.com/blog/lindy-ai-personal-assistant-review), este último concorrente).

#### 2. Superhuman Mail (suíte Superhuman, ex-Grammarly)

- **O que é:** cliente de e-mail premium para Gmail e Outlook com IA, hoje dentro da suíte Superhuman (Mail, Grammarly, Docs/Coda e o assistente Go) ([plans/mail](https://superhuman.com/plans/mail), [help](https://help.superhuman.com/hc/en-us/articles/46185486670733-Superhuman-Suite)).
- **Público:** profissionais e times com muito e-mail (executivos, vendas, fundadores).
- **Preço:** **Starter US$ 25/membro/mês**; **Business US$ 33/membro/mês** (anual, até 25 assentos); Enterprise sob consulta. Há opção mensal, e o anual sai 17% mais barato ([plans/mail](https://superhuman.com/plans/mail)).
- **Canais:** apps de desktop, web e celular do cliente de e-mail; o Go funciona em mais de 100 apps ([TechRadar](https://www.techradar.com/ai-platforms-assistants/grammarly-has-rebranded-as-superhuman-launching-a-new-ai-assistant-that-works-across-100-apps)). Sem WhatsApp ou SMS.
- **Integrações:** Gmail, Outlook, agenda, HubSpot e Salesforce no Business ([plans/mail](https://superhuman.com/plans/mail)).
- **Cérebro:** IA própria (Superhuman AI, Ask AI). **Oferece servidor MCP oficial (Superhuman Mail MCP)** para Claude, ChatGPT e outros (Cursor): o agente do usuário busca, lê, resume, vê status de leitura, rascunha "na sua voz", agenda e envia ([página do MCP](https://superhuman.com/mail/features/email-mcp)). A tabela de preços coloca o MCP no **Business** ([plans/mail](https://superhuman.com/plans/mail)). O método de autenticação não está na página ("sem chaves de API"); provavelmente OAuth, mas não verificado.
- **Memória:** rascunhos "na sua voz" ([MCP](https://superhuman.com/mail/features/email-mcp), [help Auto Drafts](https://help.superhuman.com/hc/en-us/articles/40144492186515)). Não há menção a fichas de pessoas.
- **Proatividade:** **Auto Reminders** (avisa de e-mail enviado sem resposta, com horário padrão, filtro "só destinatários externos" e "só dias úteis"); **Auto Drafts** (quando o lembrete volta, já gera o rascunho de follow-up, só no Business/Enterprise); Auto Labels e Custom Auto Labels com IA ([help](https://help.superhuman.com/hc/en-us/articles/40144492186515), [plans/mail](https://superhuman.com/plans/mail)).
- **Envio e travas:** pelo MCP, "só age quando você pede" e envio exige aprovação ([MCP](https://superhuman.com/mail/features/email-mcp)). No app o rascunho é revisado antes de sair.
- **Privacidade:** SOC 2 Type 2 ([trust.superhuman.com](https://trust.superhuman.com), [blog](https://blog.superhuman.com/superhuman-soc-2-compliant-data-privacy/)). **Contradição:** a central de ajuda do Mail diz que ninguém treina com seus dados, mas a política de privacidade geral (vigente desde 06/07/2026) diz que usa dados para treinar modelos, com controle de opt-out nas configurações ([política](https://superhuman.com/legal/privacy-policy)).
- **Fortes:** G2 4,7 a 4,8 com mais de 1.200 avaliações ([G2](https://g2.com/products/superhuman/reviews?page=5)); MCP oficial que coloca o e-mail dentro do Claude e do ChatGPT; follow-up automático maduro.
- **Fracos:** o TechCrunch viu Auto Drafts aceitando reunião depois da meia-noite e respondendo "sim" por padrão ([TechCrunch](https://techcrunch.com/2026/07/14/superhumans-new-auto-draft-feature-almost-makes-me-like-ai-replies/)); "lembrete avisa, não faz o follow-up" ([Fast.io](https://fast.io/resources/superhuman-ai-review-2026/)); caro por assento; só e-mail e agenda.

#### 3. Fyxer AI

- **O que é:** assistente que organiza a caixa (Gmail e Outlook), escreve rascunhos no seu tom, faz notas de reunião e rastreia follow-ups ([fyxer.com](https://www.fyxer.com/)).
- **Público:** times que atendem clientes (vendas, consultoria, contabilidade, imobiliárias, executivos) ([fyxer.com](https://www.fyxer.com/)).
- **Preço:** Free US$ 0 (400 créditos/mês, briefing diário no painel, briefing semanal por e-mail, notas de reunião em áudio; sem triagem e sem rascunhos). **Pro US$ 37/pessoa/mês anual (US$ 49 mensal).** **Team US$ 64 anual (US$ 99 mensal).** Enterprise com contrato anual. Trial de 14 dias ([pricing](https://www.fyxer.com/pricing)).
- **Canais:** dentro do Gmail e do Outlook, Fyxer Hub, navegador, Slack, Teams e e-mail; também dentro do Claude e do ChatGPT ([fyxer.com](https://www.fyxer.com/)).
- **Integrações:** Gmail, Outlook, Google Calendar, Zoom, HubSpot, Slack, Teams; Salesforce e Asana "em breve" ([fyxer.com](https://www.fyxer.com/)).
- **Cérebro:** modelo próprio com provedores terceiros. **Oferece servidor MCP oficial** (`https://app.fyxer.com/mcp`, Streamable HTTP). Por enquanto o registro dinâmico (DCR/OAuth) só funciona com ChatGPT e Claude ([help MCP](https://support.fyxer.com/article/fyxer-mcp)). As ferramentas são quase todas de leitura (busca de contexto, reuniões, transcrições, resolver pessoa) e uma de escrita, `draft_email` ([PromptArmor](https://www.promptarmor.com/connectors/fyxer)). Está no diretório de conectores do Claude ([claude.com](https://claude.com/marketplace/connectors/fyxer)).
- **Memória:** aprende seu jeito de escrever e melhora com o uso ([fyxer.com](https://www.fyxer.com/)). O `resolve_person` sugere algum perfil de pessoa; detalhe não verificado (exige conta).
- **Proatividade:** categoriza a caixa (Responder, FYI, Marketing…); rascunho automático; rastreio de follow-up em tempo real (Pro); follow-up com dono definido (Team); briefing diário e semanal; notas de reunião com itens de ação ([pricing](https://www.fyxer.com/pricing)).
- **Envio e travas:** **nunca envia sozinho**; tudo vira rascunho para revisão ([help MCP](https://support.fyxer.com/article/fyxer-mcp), [Noota](https://www.noota.io/en/fyxer-ai-review-alternatives)).
- **Privacidade:** SOC 2 Type II, ISO/IEC 27001, GDPR; HIPAA no Enterprise. Dados nunca treinam modelos de terceiros, e dá para recusar o treino do próprio Fyxer ([pricing](https://www.fyxer.com/pricing)).
- **Fortes:** notas de reunião bem avaliadas; usuário no Trustpilot relata 1 h/dia economizada; mais de 600 avaliações ([Trustpilot](https://www.trustpilot.com/review/fyxer.com?page=1)).
- **Fracos:** rascunhos exigem bastante edição; triagem rígida e com falhas de fim de semana; Outlook pior que Gmail; reclamações de cobrança ([eesel](https://www.eesel.ai/blog/fyxer-ai-reviews), [Noota](https://www.noota.io/en/fyxer-ai-review-alternatives), [Alkmist](https://www.alkmist.com/fyxer-ai-review); as duas últimas são concorrentes).

#### 4. alfred_ (get-alfred.ai)

- **O que é:** "assistente executivo" de e-mail, agenda e tarefas que trabalha em segundo plano: triagem e rascunhos de madrugada, tarefas extraídas das conversas, resumo da manhã ([get-alfred.ai](https://get-alfred.ai/), [usecarly](https://www.usecarly.com/blog/alfred-ai/)).
- **Público:** fundadores, consultores, times que atendem clientes.
- **Preço:** **Starter US$ 25/mês anual (US$ 29,99 mensal)**, até 6 contas, 2.000 créditos. **Pro US$ 37,50 (US$ 44,99)**, 4.000 créditos. **Team US$ 29,17/assento (US$ 34,99)**, a partir de 2 assentos. Trial de 14 dias sem cartão (Starter e Pro). Chat, triagem, follow-up e resumo da manhã não gastam créditos ([pricing](https://get-alfred.ai/pricing)). A própria página já mostrou US$ 24,99 e US$ 29,99 em pontos diferentes ([Saner](https://blog.saner.ai/alfred_-review/)).
- **Canais:** **iMessage ou SMS**, app de iPhone, web, Slack, e também dentro do Claude, ChatGPT e Perplexity. Sem WhatsApp nem Telegram ([pricing](https://get-alfred.ai/pricing)).
- **Integrações:** Gmail, Outlook, iCloud, IMAP; Google, Outlook e iCloud Calendar; Slack, Teams, HubSpot, Salesforce ([pricing](https://get-alfred.ai/pricing), [get-alfred.ai](https://get-alfred.ai/)).
- **Cérebro:** IA própria, mas **expõe MCP** para ChatGPT, Claude e Cursor (buscar e-mail, ver agenda, criar tarefa), e tem conector para Claude ([get-alfred.ai](https://get-alfred.ai/)). Setup e OAuth do MCP não verificados (exige conta).
- **Memória:** "wiki do cliente" listada nos planos ([pricing](https://get-alfred.ai/pricing)); "quanto mais uso, melhor fica" ([get-alfred.ai](https://get-alfred.ai/)). Aprendizado de estilo não documentado.
- **Proatividade:** triagem, lista "precisa de você", follow-ups, resumo da manhã, **mensagem de texto antes das reuniões**, rotinas. Na demonstração, acha quem não respondeu e sugere cobrar; mostra quem espera pelo time e há quanto tempo ([pricing](https://get-alfred.ai/pricing), [get-alfred.ai](https://get-alfred.ai/)). Texto proativo mais amplo ainda estava no roadmap segundo um review ([Saner](https://blog.saner.ai/alfred_-review/)).
- **Envio e travas:** nada sai sem confirmação; aprova ou edita a resposta por mensagem de texto, sem abrir a caixa ([get-alfred.ai](https://get-alfred.ai/)).
- **Privacidade:** OAuth (não vê a senha), criptografia em trânsito e em repouso, dados não treinam modelos, exclusão a qualquer hora ([pricing](https://get-alfred.ai/pricing)). SOC 2 não citado.
- **Fortes:** **o mais parecido com o Teo na proposta**: aprovação por mensagem de texto, cobrança de quem não respondeu, resumo da manhã e MCP para o agente do usuário.
- **Fracos:** quase sem reviews independentes (zero no Capterra, nada no G2); limite de 30 mensagens/hora; preços inconsistentes ([Saner](https://blog.saner.ai/alfred_-review/), concorrente).

#### 5. Martin (trymartin.com)

- **O que é:** assistente pessoal que cuida de agenda, caixa, mensagens de texto, ligações e tarefas. "Ligue, mande mensagem ou e-mail para seu assistente" ([trymartin.com](https://www.trymartin.com/)).
- **Público:** pessoa física e profissional ocupado (B2C premium).
- **Preço:** **Basic US$ 21/mês anual (US$ 35 mensal)**, modelos básicos, até 2 tarefas por vez. **Pro US$ 30/mês anual (US$ 49 mensal)**, modelos avançados e ações proativas ilimitadas. Trial de 7 dias, sem plano grátis ([pricing](https://www.trymartin.com/pricing)).
- **Canais:** **SMS, ligação, e-mail, Slack, WhatsApp** (listado), app iOS com modo de voz, web ([trymartin.com](https://www.trymartin.com/), [eesel](https://www.eesel.ai/blog/martin-ai-review)). Como o WhatsApp funciona depois da regra da Meta: não verificado (exige conta).
- **Integrações:** Gmail e Outlook (até 5 contas cada); Google, iCloud e Outlook Calendar; Slack (até 5 workspaces) ([eesel](https://www.eesel.ai/blog/martin-ai-review)).
- **Cérebro:** modelos próprios da plataforma. Sem MCP mencionado.
- **Memória:** "lembra suas preferências", segundo um depoimento do site ([trymartin.com](https://www.trymartin.com/)); detalhes não documentados.
- **Proatividade (Pro):** triagem, rascunhos proativos, cópia em e-mail para agendar, resumo diário de e-mails, briefings, ligação para acordar, lembretes ([eesel](https://www.eesel.ai/blog/martin-ai-review)).
- **Envio e travas:** manda mensagens a contatos em nome do usuário; **não há etapa documentada de aprovar antes de enviar** os rascunhos de segundo plano ([eesel](https://www.eesel.ai/blog/martin-ai-review)).
- **Privacidade:** o review não achou página de segurança; SOC 2 era "planejado" em 2024 ([eesel](https://www.eesel.ai/blog/martin-ai-review)).
- **Fortes:** canais mais variados do grupo (voz, SMS, ligação, WhatsApp); Product Hunt 4,6 com 7 reviews ([PH](https://www.producthunt.com/products/martin/reviews)).
- **Fracos:** ligações ainda cruas ([KnowTechie](https://knowtechie.com/martin-ai-personal-assistant)); Trustpilot 3,2 ([Trustpilot PL](https://pl.trustpilot.com/review/www.trymartin.com)); pouca transparência de segurança; o review do eesel é de concorrente.

#### 6. Poke (The Interaction Company, hoje Cognition)

- **O que é:** assistente que se usa por mensagem de texto, "seu novo contato favorito", com integrações e automações escritas em texto livre ([poke.com](https://poke.com/), [TechCrunch](https://techcrunch.com/2026/04/08/poke-makes-ai-agents-as-easy-as-sending-a-text/)).
- **Público:** consumidor geral e entusiastas/devs. Mais de 100 milhões de mensagens em 3 meses ([TechCrunch](https://techcrunch.com/2026/07/24/why-cognition-bought-poke-ai-personality-is-becoming-a-competitive-advantage/)).
- **Preço:** **Free US$ 0; Pro US$ 19/mês; Ultra US$ 199/mês** (mais uso, cobrança por consumo além dos créditos) ([poke.com](https://poke.com/)). Antes o preço era "negociado" com a própria IA ([rywalker](https://rywalker.com/research/poke)).
- **Canais:** **iMessage** (primeiro agente aprovado no Apple Messages for Business, jun/2026), **SMS, Telegram** e **WhatsApp só em alguns mercados**, incluindo de novo o Brasil ([AppleInsider](https://appleinsider.com/articles/26/06/04/first-ai-agent-for-messages-business-chat-approved-by-apple), [TechCrunch](https://techcrunch.com/2026/04/08/poke-makes-ai-agents-as-easy-as-sending-a-text/)).
- **Integrações:** Gmail, Google Calendar, Outlook, Notion, GitHub, Asana, Linear, Todoist, Granola ([poke.com](https://poke.com/)).
- **Cérebro:** modelos próprios ("frontier models" no Pro). **Cliente MCP:** o usuário pluga qualquer servidor MCP em poke.com/settings/connections, e há template oficial ([GitHub InteractionCo](https://github.com/InteractionCo/mcp-server-template)). Não expõe servidor MCP para outro agente.
- **Memória:** usa memória nas tarefas ([poke.com](https://poke.com/)); detalhes não verificados (exige conta).
- **Proatividade:** lembretes, atualizações agendadas (clima de manhã, remédio, notícias), alerta de e-mails específicos (família, chefe), age sozinho sobre serviços conectados (ex.: itens do Granola vão para a agenda) ([TechCrunch](https://techcrunch.com/2026/04/08/poke-makes-ai-agents-as-easy-as-sending-a-text/), [poke.com](https://poke.com/)).
- **Envio e travas:** a receita de Gmail busca, rascunha e envia; política de aprovação não documentada ([poke.com](https://poke.com/)). Não verificado (exige conta).
- **Privacidade:** só link para a política; certificações não citadas ([poke.com](https://poke.com/)).
- **Fortes:** a melhor experiência "por mensageiro" do grupo, com personalidade; extensível por MCP; barato.
- **Fracos:** dono novo (Cognition), com integração ao Devin a partir de 2027 ([cryptobriefing](https://cryptobriefing.com/cognition-acquires-poke-ai-assistant/)); WhatsApp instável pela política da Meta; pouca documentação de privacidade.

#### 7. Shortwave

- **O que é:** cliente de e-mail (sobre Gmail) com assistente de IA forte: busca, organização, escrita no seu estilo ([pricing](https://www.shortwave.com/pricing/)).
- **Público:** profissionais e times que vivem no e-mail.
- **Preço:** **Business US$ 30, Premier US$ 45, Max US$ 120** por assento/mês; trial de 14 dias ([pricing](https://www.shortwave.com/pricing/)).
- **Canais:** apps web, desktop e celular. Sem mensageiro.
- **Integrações:** Gmail e agenda; outras por integrações nativas ou MCP ([pricing](https://www.shortwave.com/pricing/)).
- **Cérebro:** **declara os modelos: Claude Haiku 4.5, Sonnet 4.6 e Opus 4.6** conforme o plano ([pricing](https://www.shortwave.com/pricing/)). **É cliente MCP** (remoto por URL; local só no desktop; beta; até 40 ferramentas; só tool calls; só nos planos pagos) ([docs MCP](https://www.shortwave.com/docs/how-tos/using-mcp/)). Não expõe servidor MCP para o agente do usuário.
- **Memória:** escrita personalizada que aprende o estilo pelos e-mails enviados ([pricing](https://www.shortwave.com/pricing/)); histórico de busca de 5 anos a ilimitado.
- **Proatividade:** organização automática (arquiva o pouco importante, transforma pedidos em tarefas, marca o importante); filtros de IA na chegada; **lembrete automático quando ninguém responde**; agenda com convite e rascunho de e-mail de agendamento; adiamento ("snooze") com IA ([pricing](https://www.shortwave.com/pricing/)).
- **Envio e travas:** rascunho e resposta instantânea com 1 clique; envio sem revisão não documentado.
- **Privacidade:** AES-256 em repouso, TLS 1.2+; conteúdo nunca treina modelos de terceiros; subprocessadores Google Cloud, OpenAI, Anthropic, Pinecone; SOC 2/GDPR "sob pedido" ao suporte; CASA Tier 2 ([docs security](https://shortwave.com/docs/guides/security), [pricing](https://www.shortwave.com/pricing/)).
- **Fortes:** transparência de modelo; IA de busca no histórico inteiro.
- **Fracos:** só Gmail; sem atestação SOC 2 pública; não chega fora do app.

#### 8. Reclaim.ai (Dropbox)

- **O que é:** agenda inteligente: protege foco, hábitos, tarefas, intervalos, reuniões inteligentes, links de agendamento ([pricing](https://reclaim.ai/pricing)).
- **Público:** profissionais e times; Business até 100 assentos.
- **Preço:** **Lite grátis; Starter US$ 10 (US$ 12 mensal); Business US$ 15 (US$ 18); Enterprise US$ 22** por assento/mês ([pricing](https://reclaim.ai/pricing)).
- **Canais:** web, complemento do Google Calendar e do Gmail, Slack (sincroniza status), Raycast, ChatGPT ([pricing](https://reclaim.ai/pricing)).
- **Integrações:** Google Calendar e Outlook Calendar; Google Tasks, Todoist, Asana, ClickUp, Jira, Linear; Zoom, Meet, Teams; webhooks no Business ([pricing](https://reclaim.ai/pricing)).
- **Cérebro:** motor próprio de agendamento. **Conector MCP oficial para Claude e Claude Code** e para o Microsoft Copilot ([pricing](https://reclaim.ai/pricing), [Claude marketplace](https://claude.com/marketplace/connectors/reclaim-ai)). Há também um MCP comunitário não oficial com 40 ferramentas ([PyPI](https://pypi.org/project/reclaim-mcp-server/)).
- **Memória:** regras e preferências de agenda; não trata de e-mail nem pessoas.
- **Proatividade:** **proteção automática de tempo de foco**, hábitos, intervalos, reagendamento quando o dia muda, tarefas recomendadas a partir de reuniões ([pricing](https://reclaim.ai/pricing)).
- **Envio e travas:** mexe na agenda do próprio usuário; não envia mensagens.
- **Privacidade:** SOC 2 Type II (desde set/2023), GDPR, CCPA, DPF ([help](https://help.reclaim.ai/en/articles/6483885-is-reclaim-soc2-certified), [security](https://reclaim.ai/security)); não cria modelos generativos com conteúdo do cliente sem consentimento ([AI disclosure](https://help.reclaim.ai/en/articles/13178785-reclaim-ai-disclosure)).
- **Fortes:** barato; Google e Microsoft; MCP oficial; sobreviveu à aquisição (ao contrário do Clockwise).
- **Fracos:** só agenda, sem e-mail nem mensageiro.

#### 9. Howie (agora no Google Labs)

- **O que é:** "secretário de agenda" com IA. Você o copia no e-mail; ele lê a conversa, vê a agenda, propõe horários, responde e cria o evento ([howie.com](https://howie.com/)).
- **Público:** executivos, fundadores, recrutadores; o Google Labs quer focar pequenas empresas ([The Next Web](https://thenextweb.com/news/google-labs-buys-howie-ai-scheduling-agent)).
- **Preço:** **Team US$ 25/mês** (com US$ 25 em créditos; faixas de 1.250 a 150.000 créditos); **e-mail do assistente no seu domínio +US$ 20/mês**; Enterprise sob consulta ([howie.com](https://howie.com/)).
- **Canais:** **e-mail, iMessage e SMS** ([howie.com](https://howie.com/)).
- **Integrações:** Gmail, Google Calendar, Zoom, Granola, Notion, Todoist, Linear, PostHog, Stripe ([howie.com](https://howie.com/)). Sem Outlook, segundo concorrentes ([usecarly](https://www.usecarly.com/blog/howie-alternatives/)).
- **Cérebro:** cascata de modelos, modelos revisores e **equipe humana de ex-secretárias executivas** quando a confiança é baixa ([Sacra](https://sacra.com/chat/h/f1a2d849-7724-4a46-95d3-7a856ee57e4a/)). Sem MCP mencionado.
- **Memória:** "lembra suas regras de agenda"; depoimento diz que "aprende meus hábitos" ([howie.com](https://howie.com/)).
- **Proatividade:** cobra quem não respondeu no agendamento, confere próximos passos com você ([howie.com](https://howie.com/)).
- **Envio e travas:** dá opções e pede escolha antes de mandar convites; responde terceiros por e-mail em nome do usuário ([howie.com](https://howie.com/)).
- **Privacidade:** SOC 2 Type II e CASA; DPA no Enterprise ([howie.com](https://howie.com/)). Com a camada humana, pessoas da Howie podem ler trechos dos e-mails ([usecarly](https://www.usecarly.com/blog/howie-ai-review/), concorrente).
- **Fortes:** precisão no agendamento com terceiros; agora com o Google por trás.
- **Fracos:** só agenda; só Google; futuro do produto em aberto depois do Google Labs.

---

#### Finanças e pagamentos

Próxima etapa: nenhum player do grupo trata finanças ou pagamentos como função central; ficou fora desta rodada.

#### Funcionalidades que se repetem

| Recurso | Quem tem |
|---|---|
| **Rascunho no tom do usuário** (aprende pelos enviados) | Lindy, Superhuman, Fyxer, Shortwave, Martin, (alfred_) |
| **Triagem e rótulos automáticos** da caixa | Superhuman (Auto Labels), Fyxer, Shortwave, alfred_, Lindy, Martin |
| **Follow-up de quem não respondeu** (lembrete e/ou rascunho de cobrança) | Superhuman (Auto Reminders + Auto Drafts), Shortwave, Fyxer, alfred_, Lindy, Howie |
| **Resumo da manhã / briefing diário** | Lindy (7h), Fyxer (diário e semanal), alfred_, Martin, Poke (atualizações agendadas) |
| **Aprovação antes de enviar** como regra | Lindy, Superhuman MCP, Fyxer (nunca envia), alfred_ (aprova por SMS/iMessage), Howie (pede escolha). Exceção documentada: Martin |
| **Aprovar ou editar por mensagem de texto** | alfred_, Lindy (iMessage), Poke, Martin |
| **Agendamento por e-mail com cópia** (cc para agendar) e **link de agendamento** | Howie, Martin, Reclaim (links), Motion (páginas de reserva), Toki (links) |
| **Proteção de tempo de foco** e hábitos | Reclaim (núcleo), Motion, alfred_ (foco), ex-Clockwise |
| **Notas de reunião com itens de ação** e follow-up pós-reunião | Fyxer, Lindy, Motion, Reclaim (tarefas de reunião) |
| **Servidor MCP para o agente do usuário** (Claude/ChatGPT) | Superhuman Mail MCP, Fyxer MCP, alfred_ MCP, Reclaim (conector Claude) |
| **Cliente MCP** (o assistente liga outras ferramentas) | Lindy, Poke, Shortwave |
| **Mensageiro como canal** | iMessage: Lindy, alfred_, Howie, Poke. SMS: alfred_, Howie, Martin, Poke. Telegram: Poke. WhatsApp: Poke (limitado), Martin (listado) |
| **Modelo de créditos** em cima da assinatura | Lindy, Fyxer, alfred_, Howie, Motion, Poke (Ultra) |
| **"Não treina com seus dados"** como argumento | Lindy, Fyxer, alfred_, Shortwave (terceiros), Reclaim (sem consentimento). Superhuman com contradição entre ajuda e política |

##### O que ninguém do grupo faz (lacuna para o Teo)

- Ler o **WhatsApp pessoal** do usuário (os que têm WhatsApp usam como canal do bot, e esse canal está bloqueado pela Meta desde 15/01/2026).
- **Autonomia por contato com janela de veto**: todos são binários (aprova cada envio ou libera a tarefa inteira).
- **Fichas de contato** que juntam e-mail e mensageiro (só a "wiki do cliente" do alfred_ e o `resolve_person` do Fyxer chegam perto).
- **O cérebro é o agente do próprio usuário** como modelo principal: os servidores MCP do Superhuman, Fyxer e alfred_ são extras de um produto com IA própria e cobrada; ninguém se posiciona como "memória e mãos" baratas para o Claude ou ChatGPT do usuário.

### 2.3 Grupo C. Assistentes executivos e agentes gerais


Pesquisa de mercado para o KoreOS Teo. Data de referência: 28/11/2026.
Método: buscas na web e leitura de páginas oficiais (help centers, blogs, release notes) e de imprensa. Nenhuma conta criada, nenhum login.
Legenda: **[oficial]** = página do fabricante lida nesta pesquisa; **[imprensa]** = notícia ou blog de terceiros; **não verificado** = não consegui confirmar sem conta ou as fontes divergem.

Players cobertos (7): OpenAI ChatGPT, Anthropic Claude, Google Gemini, Microsoft Copilot (M365 e consumidor), Perplexity, Meta (Meta AI / Muse / Manus) e, dentro de Meta, Manus como agente avulso.

---

#### Quadro-resumo

| Player | Consome MCP de terceiros? | Em que plano | Roda sozinho no horário? | Lê WhatsApp pessoal do usuário? |
|---|---|---|---|---|
| ChatGPT | Sim (apps/conectores personalizados, modo desenvolvedor) | Business/Enterprise/Edu: leitura e escrita. Pro: só leitura/fetch. Plus: modo desenvolvedor (beta) listado na página de preços, escopo de escrita divergente | Sim: tarefas agendadas (Go em diante), tarefas por evento (Gmail/Slack/GitHub), Dots "sempre ativos" (Pro) | Não. ChatGPT saiu do WhatsApp em 15/01/2026 |
| Claude | Sim (conectores personalizados, MCP remoto com OAuth) | Todos, inclusive Free (1 conector) | Sim: tarefas agendadas no Cowork (planos pagos), rodam na nuvem | Não |
| Gemini | Sim, mas só no Gemini Spark (apps conectados personalizados por URL MCP) | Google AI Ultra, conta pessoal, inglês, EUA primeiro | Sim: ações agendadas (Pro/Ultra), Tasks em segundo plano (grátis em 6 países, sem Brasil), Spark 24/7 (Ultra) | Não lê; extensão antiga só envia/abre mensagem no Android |
| Microsoft Copilot | Sim no M365 (conectores MCP criados pelo admin, conectores federados, Copilot Studio). Consumidor: não encontrei | M365 Copilot (licença empresarial) | Sim no M365: prompts agendados (migrando para agendamento nativo, nov-dez/2026) | Não |
| Perplexity | Sim (conectores remotos personalizados: OAuth, API key ou nenhum) | Pagos (Pro/Max/Enterprise; fontes divergem sobre Max) | Sim: tarefas agendadas; assistente em segundo plano (Max) | Não |
| Meta (Muse / Meta AI) | Não encontrei MCP para o usuário final | Muse grátis (EUA, Singapura) | Sim: Muse continua trabalhando com o app fechado; Meta AI com tarefas recorrentes e resumos | Muse conversa pelo WhatsApp, mas não há fonte dizendo que lê as conversas do usuário |
| Manus (Meta) | Sim ("Add MCP by URL"; 369 conectores MCP no catálogo) | Planos pagos com créditos (preço oficial não verificado) | Sim: Scheduled Tasks 2.0 | Não: o agente só vê o que o usuário manda para ele no chat; Telegram primeiro, WhatsApp exige conta Business |

---

#### 1. OpenAI ChatGPT

**O que é:** assistente geral de IA, agora com "ChatGPT Work", tarefas agendadas, plugins/apps e os "Dots" (agentes sempre ativos).

**Público:** consumidor (Free, Go, Plus, Pro) e empresas (Business, Enterprise, Edu).

**Preço:**
- Brasil, cobrança em real (lançamento out/2025): Go R$ 39,99/mês; Plus R$ 99,90/mês; Pro R$ 999,90/mês; Business R$ 134,99 (anual) ou R$ 159,99 (mensal) por usuário. [imprensa] [Canaltech](https://canaltech.com.br/apps/chatgpt-plus-fica-mais-barato-no-brasil-com-nova-cobranca-em-real/), [Olhar Digital](https://olhardigital.com.br/2025/10/30/internet-e-redes-sociais/chatgpt-lanca-plano-acessivel-no-brasil-cobra-em-real-e-fica-mais-barato/)
- A linha Pro foi reestruturada em 2026: docs citam Pro "a partir de US$ 100/mês" e há um "Pro 500" de US$ 500/mês. [oficial] [developers.openai.com/pt-BR/docs/pricing](https://developers.openai.com/pt-BR/docs/pricing); [imprensa] [Anadolu](https://www.aa.com.tr/en/science-technology/openai-unveils-always-on-dots-agent-500-monthly-chatgpt-plan/4073095). O valor atual em R$ do Pro: **não verificado** (a página de preços pt-BR não mostrou os valores ao ser lida sem conta). [oficial] [chatgpt.com/pt-BR/pricing](https://chatgpt.com/pt-BR/pricing/)

**Canais:** web, desktop, mobile; Dots também por Slack e Teams; "texting" anunciado como em breve. [oficial] [Introducing Dots](https://openai.com/index/introducing-dots/)
- **WhatsApp:** o 1-800-ChatGPT deixou de funcionar no WhatsApp em 15/01/2026, porque a Meta proibiu assistentes de IA de uso geral na API Business do WhatsApp. [oficial] [OpenAI: ChatGPT WhatsApp transition](https://openai.com/index/chatgpt-whatsapp-transition/); [imprensa] [Engadget](https://engadget.com/ai/chatgpt-in-whatsapp-will-stop-working-in-january-161335173.html), [Business Standard](https://www.business-standard.com/technology/tech-news/meta-bans-ai-chatbots-from-whatsapp-business-api-chatgpt-to-shut-down-jan-2026-125102200335_1.html)

**Integrações nativas:** Gmail, Slack e GitHub usáveis em tarefas agendadas; plugins para "mais de 4.000 apps" nos Dots. [oficial] [Scheduled tasks in ChatGPT](https://help.openai.com/en/articles/10291617-tasks-in-chatgpt), [Introducing Dots](https://openai.com/index/introducing-dots/). Lista completa de conectores nativos (Agenda, Outlook, Notion...): **não verificado nesta rodada**.

**Cérebro e MCP como cliente:**
- Modelo próprio (família GPT).
- MCP de terceiros via "apps"/conectores personalizados. Help center oficial: "Custom MCP server connections and full MCP support are available for ChatGPT Business and Enterprise/Edu customers on ChatGPT web"; "Pro users can connect custom MCP servers with read/fetch permissions". Só web ("No - web only" para mobile). OAuth suportado; recomenda `offline_access` para refresh token, senão "ChatGPT may lose access after the original authorization expires". Deep research usa apps só para leitura. [oficial] [Developer mode and MCP connectors](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-connectors)
- A página de preços pt-BR lista "Modo desenvolvedor (beta)" para Plus e Pro. [oficial] [chatgpt.com/pt-BR/pricing](https://chatgpt.com/pt-BR/pricing/). A doc de desenvolvedor fala em leitura e escrita para Plus/Pro; o help center restringe Pro a leitura. **Divergência entre fontes oficiais; tratar escrita via MCP em plano pessoal como não garantida.** [oficial] [Developer mode (docs)](https://developers.openai.com/api/docs/guides/developer-mode)
- Transportes: SSE e streaming HTTP. [oficial] [Developer mode (docs)](https://developers.openai.com/api/docs/guides/developer-mode)
- Se apps MCP personalizados funcionam dentro de tarefas agendadas: **não verificado** (a página de tarefas cita só Gmail, Slack e GitHub).

**Memória e contexto:** memória por plano (Free limitada, Go maior, Plus ampliada, Pro máxima) e "fontes de memória". [oficial] [chatgpt.com/pt-BR/pricing](https://chatgpt.com/pt-BR/pricing/). Dots aprendem preferências com o uso. [oficial] [Introducing Dots](https://openai.com/index/introducing-dots/)

**Proatividade:**
- **Pulse foi descontinuado** (anúncio em 18/06/2026, desligamento em ~14 dias); a OpenAI recomendou tarefas agendadas para resumos diários. [imprensa] [AlternativeTo](https://alternativeto.net/news/2026/6/chatgpt-launches-new-scheduled-tasks-and-prepares-to-sunset-pulse/), [9to5Mac](https://9to5mac.com/2026/06/17/openai-launches-scheduled-tasks-in-chatgpt-details-here/)
- **Tarefas agendadas:** limite de tarefas ativas "3 for Free and Go, 5 for Plus, 10 for Business and Edu, and 15 for Pro and Enterprise"; Free só uma vez por dia; tarefas **por evento** (atividade no Gmail, Slack, GitHub), indisponíveis em Free e Go, até 30 por hora e 720 por dia; aviso por push e/ou e-mail. [oficial] [Scheduled tasks in ChatGPT](https://help.openai.com/en/articles/10291617-tasks-in-chatgpt)
- **Dots (29/09/2026):** agentes "sempre ativos" com computador na nuvem; Pro e Business Premium (fora de EEE, Suíça e Reino Unido no Pro); quando ociosos fazem "proactive research" com ferramentas só de leitura nos apps conectados. [oficial] [Introducing Dots](https://openai.com/index/introducing-dots/); [imprensa] [SiliconANGLE](https://siliconangle.com/2026/09/29/openai-launches-dots-always-on-ai-agents-in-chatgpt-with-their-own-cloud-computers/)

**Envio em nome do usuário e travas:**
- Tarefas: ações que enviam mensagem ou mudam dados externos "may need your approval", e a tarefa pausa. [oficial] [Scheduled tasks](https://help.openai.com/en/articles/10291617-tasks-in-chatgpt)
- Apps MCP: "ChatGPT asks for confirmation based on app permissions and the action's context"; ações muito arriscadas podem ser bloqueadas. [oficial] [Developer mode and MCP connectors](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-connectors)
- Dots: regras personalizadas (permitir, exigir aprovação, bloquear) e revisão automática de ações que afetam contas ou compartilham informação. [oficial] [Introducing Dots](https://openai.com/index/introducing-dots/)

**Privacidade:** Business/Enterprise/Edu não treinam por padrão; nos planos pessoais o usuário controla o uso das conversas para treino. [oficial] [Introducing Dots](https://openai.com/index/introducing-dots/). Retenção e LGPD específicas: **não verificado nesta rodada**.

**Fortes:** maior base de usuários; tarefas por evento no Gmail; Dots já fazem o papel de "assistente que trabalha sozinho"; MCP com OAuth.
**Fracos:** MCP de escrita só garantido em planos empresariais; MCP só na web; fora do WhatsApp; Dots caros (Pro) e fora da Europa.

---

#### 2. Anthropic Claude

**O que é:** assistente geral (claude.ai, desktop, mobile), com Projetos, Cowork (agente de trabalho), Claude in Chrome e Claude Code.

**Público:** consumidor (Free, Pro, Max, Ultra) e empresas (Team, Enterprise).

**Preço (USD):** Free US$ 0; Pro US$ 17/mês no anual (US$ 200 adiantado) ou US$ 20 mensal; Max US$ 100/mês; Ultra US$ 200/mês (10x o uso do Pro por semana e US$ 200/mês em créditos de API); Team Standard US$ 20 a 25 e Premium US$ 100 a 125 por assento. Preço em R$: a página não mostra. [oficial] [claude.com/pricing](https://claude.com/pricing)

**Canais:** web, desktop, mobile, Chrome (extensão), Cowork. Sem WhatsApp oficial (não encontrei fonte).

**Integrações nativas:** catálogo de conectores (lista completa **não verificada nesta rodada**). Conectores disponíveis inclusive no Free. [oficial] [claude.com/pricing](https://claude.com/pricing)

**Cérebro e MCP como cliente:**
- Modelo próprio (Claude).
- **Conectores personalizados via MCP remoto em todos os planos**, "Free users are limited to one custom connector"; em Team/Enterprise só Owners/Primary Owners adicionam. OAuth ("Sign in now", "Sign in when needed") ou credencial fixa em cabeçalho. A conexão sai da nuvem da Anthropic, vale "across every Claude client, including claude.ai, Claude Desktop, Cowork, and the mobile apps"; o servidor precisa estar público na porta 443. [oficial] [Get started with custom connectors using remote MCP](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)
- MCP local (arquivo de configuração do Desktop) é outro mecanismo e não vale no claude.ai nem no Cowork na nuvem. [oficial] [mesma página](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)

**Memória e contexto:** memória liberada no plano Free em março de 2026, com importação de memórias de outros chatbots; modo anônimo em todos os planos; Projetos. [imprensa] [9to5Mac](https://9to5mac.com/2026/03/02/free-claude-users-can-now-use-memory-and-import-context-from-rivals/), [MacRumors](https://www.macrumors.com/2026/03/02/anthropic-memory-import-tool/)

**Proatividade:**
- **Tarefas agendadas no Cowork** para planos pagos: frequência por hora, diária, semanal, dias úteis ou manual; cada execução é uma sessão Cowork; rodam remotamente, "still run when your computer is asleep or the desktop app is closed"; tarefas que dependem de arquivos ou apps locais só rodam localmente. [oficial] [Schedule recurring tasks in Claude Cowork](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork). A página de preços marca tarefas agendadas como não incluídas no Free. [oficial] [claude.com/pricing](https://claude.com/pricing)
- Se as tarefas agendadas usam conectores MCP personalizados: a página de conectores não trata disso; como os conectores remotos funcionam no Cowork, é provável, mas **não verificado**.
- Claude in Chrome: disponível em geral (GA) para planos pagos (Pro, Max, Ultra, Team, Enterprise), no painel lateral do Chrome, Cowork e Claude Code. [oficial] [Claude in Chrome is generally available](https://claude.com/resources/articles/claude-in-chrome-generally-available)

**Envio em nome do usuário e travas:** pedido de aprovação por ferramenta, com "Allow always" opcional; no modo Research o Claude chama ferramentas de conector **sem pedir aprovação**, e a Anthropic recomenda desligar as que escrevem. Tarefas agendadas têm "modo de aprovação" configurável. [oficial] [Custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), [Scheduled tasks](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork)

**Privacidade:** desde 2025, nos planos de consumidor (Free, Pro, Max), o usuário escolhe se as conversas treinam o modelo; se aceitar, retenção de 5 anos; se recusar, 30 dias; Team/Enterprise ficam nos Termos Comerciais e fora disso. [oficial] [Updates to our consumer terms](https://www.anthropic.com/news/updates-to-our-consumer-terms); [imprensa] [TechCrunch](https://www.techcrunch.com/2025/08/28/anthropic-users-face-a-new-choice-opt-out-or-share-your-data-for-ai-training/)

**Fortes:** MCP remoto mais aberto do mercado (até no Free, em todos os clientes, inclusive mobile); OAuth bem documentado; agendamento na nuvem.
**Fracos:** sem canal WhatsApp; proatividade restrita ao Cowork pago; sem leitura nativa de mensageiros.

---

#### 3. Google Gemini

**O que é:** app Gemini (web, Android, iOS, macOS), Gemini no Workspace (Gmail, Agenda, Docs), Gemini Agent e o novo **Gemini Spark** (agente pessoal 24/7).

**Público:** consumidor (grátis, AI Plus, AI Pro, AI Ultra) e Workspace empresarial/educação.

**Preço (Brasil):** AI Plus R$ 24,99/mês; AI Pro R$ 96,99/mês; AI Ultra R$ 779,90 (20 TB) ou R$ 999,90 (30 TB) após corte em maio de 2026. [imprensa] [Canaltech](https://canaltech.com.br/apps/assinar-o-gemini-agora-esta-mais-barato-veja-quanto/), [Tecnoblog](https://tecnoblog.net/noticias/google-reduz-preco-de-ia-no-brasil-mas-continua-carissimo/), [Google Brasil: AI Plus](https://blog.google/intl/pt-br/produtos/google-ai-plus-nosso-plano-de-assinatura-mais-acessivel-chega-ao-brasil/). Nos EUA, Ultra a partir de US$ 100/mês desde 19/05/2026. [oficial] [Gemini release notes](https://gemini.google/release-notes/?hl=en)

**Canais:** app Gemini, Gmail (encaminhar e-mail para o Gemini iniciar tarefas, a partir de 17/11/2026), Google Messages/iMessage para envio de SMS. [oficial] [Gemini release notes](https://gemini.google/release-notes/?hl=en). WhatsApp: só uma extensão de 2025 (envio pelo Android), sem leitura de conversas; nas notas de 2026 o envio de texto é por Google Messages ou iMessage. [oficial] [Gemini release notes](https://gemini.google/release-notes/?hl=en)

**Integrações nativas:** Gmail, Agenda, Docs, Keep, Tasks, Fotos, YouTube; "Personal Intelligence" (beta EUA, Pro/Ultra, desligado por padrão); mais de 40 apps num mesmo chat via menu Customize (13/10/2026); terceiros no Spark: Canva, Dropbox, Instacart, OpenTable, Zillow. [oficial] [Gemini release notes](https://gemini.google/release-notes/?hl=en); [imprensa] [9to5Google](https://9to5google.com/2026/06/30/gemini-spark-apps-more/)

**Cérebro e MCP como cliente:**
- Modelo próprio (Gemini; Spark roda em Gemini 3.5 Flash). [imprensa] [resumo de busca, fontes Google e imprensa](https://blog.google/innovation-and-ai/products/gemini-app/gemini-spark-updates-june-2026/)
- **MCP no app só pelo Spark:** desde 30/06/2026, "apps conectados personalizados" informando a URL do servidor MCP em gemini.google.com/apps. Requisitos: Google AI Ultra, conta pessoal (não vale conta de trabalho ou escola), "Keep Activity" ligado, apenas em inglês. [oficial] [Gemini Spark updates, jun/2026](https://blog.google/innovation-and-ai/products/gemini-app/gemini-spark-updates-june-2026/), [What's new for Gemini Spark](https://support.google.com/gemini/answer/17171264); [imprensa] [9to5Google](https://9to5google.com/2026/06/30/gemini-spark-apps-more/), [TechRepublic](https://www.techrepublic.com/article/news-gemini-spark-app-integrations/)
- Disponibilidade do Spark no Brasil: lançamento nos EUA (18+); macOS em "supported countries". Brasil: **não verificado**.
- MCP para desenvolvedores: Managed Agents da Gemini API aceitam servidor MCP remoto (07/07/2026), e o Gemini Enterprise tem caminho próprio. [oficial] [Google blog: Managed Agents](https://blog.google/innovation-and-ai/technology/developers-tools/expanding-managed-agents-gemini-api/)

**Memória e contexto:** Personal Intelligence ligado ao Gmail, Fotos e Busca; dependência de "Keep Activity". [oficial] [Gemini release notes](https://gemini.google/release-notes/?hl=en)

**Proatividade (a mais forte entre os grandes):**
- Ações agendadas: até 10 ativas, em AI Pro/Ultra e Workspace qualificado. [oficial] [Schedule actions in Gemini Apps](https://support.google.com/gemini/answer/16316416?hl=en-GB), [Google blog](https://blog.google/products/gemini/scheduled-actions-gemini-app/)
- Gemini Agent (experimental) salva tarefas recorrentes nas ações agendadas; o Google não recomenda agendar tarefas importantes ou sensíveis. [oficial] [Use Gemini Agent](https://support.google.com/gemini/answer/16596215)
- **Tasks in Gemini (17/11/2026):** trabalham "in the background" em projetos e rotinas, **grátis** nos EUA, Índia, Canadá, Austrália, Japão e Coreia (Brasil fora). [oficial] [Gemini release notes](https://gemini.google/release-notes/?hl=en)
- **Daily Brief (19/05/2026):** resumo diário a partir de Gmail e Agenda, assinantes dos EUA. [oficial] [Gemini release notes](https://gemini.google/release-notes/?hl=en)
- **Spark:** "24/7 personal agent" que monitora e-mail, notícias, finanças etc. e reage a eventos; roda em VMs na nuvem. [imprensa] [9to5Google](https://9to5google.com/2026/06/30/gemini-spark-apps-more/), [TechCrunch](https://techcrunch.com/2026/05/19/google-introduces-gemini-spark-a-24-7-agentic-assistant-with-gmail-integration/)

**Envio em nome do usuário e travas:** "always pauses for your 1-tap confirmation before taking major actions like sending or booking"; plano de ligação revisado antes de discar; "Nothing is purchased without your go-ahead". [oficial] [Gemini release notes](https://gemini.google/release-notes/?hl=en). Spark: projetado para perguntar antes de enviar e-mail ou gastar dinheiro. [imprensa] [Tom's Guide](https://tomsguide.com/ai/google-gemini/google-unveils-gemini-spark-a-24-7-personal-ai-agent-that-could-be-a-game-changer-for-agentic-ai)

**Privacidade:** apps personalizados exigem "Keep Activity" ligado (atividade guardada na conta); análise de terceiros aponta que apps personalizados podem pedir dados demais e que faltavam controles de admin. [imprensa] [TechRepublic](https://www.techrepublic.com/article/news-gemini-spark-app-integrations/). Política de treino e LGPD do app: **não verificado nesta rodada**.

**Fortes:** dono do Gmail/Agenda/Android; proatividade nativa e agora grátis em alguns países; Spark 24/7.
**Fracos:** MCP de terceiros só no Ultra (R$ 779,90+), só inglês e EUA primeiro; nada de WhatsApp como fonte; Brasil fora das novidades.

---

#### 4. Microsoft Copilot (M365 Copilot e Copilot pessoal)

**O que é:** M365 Copilot (empresarial, com Researcher e Analyst, Copilot Studio, Agent Builder) e Copilot de consumidor (app Copilot, Windows, Edge).

**Público:** empresas no M365; consumidores nos planos Microsoft 365 Personal/Family/Premium.

**Preço (Brasil):** Microsoft 365 Personal R$ 51/mês; Family R$ 60/mês; **Premium R$ 109/mês** (Family + IA do antigo Copilot Pro, até 6 pessoas). Copilot Pro avulso não é mais vendido (uso até 01/08/2026). Business Premium + M365 Copilot para empresas: R$ 183,20 por usuário/mês no anual. [oficial] [Microsoft Brasil: preços pessoais](https://www.microsoft.com/pt-br/microsoft-365-copilot/pricing/individuals), [Sobre o Copilot Pro](https://support.microsoft.com/pt-BR/Microsoft-365-Copilot/about-microsoft-copilot-pro), [Business com Copilot](https://www.microsoft.com/pt-br/microsoft-365/business/with-copilot-plans-and-pricing); [imprensa] [Canaltech](https://canaltech.com.br/software/microsoft-365-premium-une-apps-do-office-e-ia-para-competir-com-o-google/)

**Canais:** apps do Office, Teams, Outlook, app Copilot, Windows, Edge.

**Integrações nativas:**
- Consumidor: conectores para OneDrive, Outlook.com (e-mail, agenda, contatos), Google Drive, Gmail, Google Agenda e Contatos, com ativação opcional. [oficial] [Connecting Microsoft Copilot to other services](https://support.microsoft.com/en-US/microsoft-copilot/connecting-microsoft-copilot-to-other-services), [Windows Insider](https://blogs.windows.com/windows-insider/2025/10/09/copilot-on-windows-connectors-and-document-creation/)
- M365: Graph, conectores Copilot (HubSpot, Notion, Salesforce, ServiceNow, Confluence etc.). [oficial] [Copilot connectors update, out/2026](https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/microsoft-copilot-connectors-update-october-2026/4572240)

**Cérebro e MCP como cliente:**
- Modelos OpenAI e outros, orquestrados pela Microsoft.
- **M365:** admin cria conectores MCP personalizados no Admin Center e distribui (GA prevista para fev/2026); conectores **federados** buscam dados por MCP em tempo real, sem indexar, e funcionam no Copilot Chat, Excel e Researcher. [oficial] [Release notes M365 Copilot](https://learn.microsoft.com/en-us/microsoft-365-copilot/release-notes), [Federated connectors](https://techcommunity.microsoft.com/t5/microsoft-365-copilot-blog/federated-copilot-connectors-bringing-real-time-enterprise-data/ba-p/4515993), [Redmond](https://redmondmag.com/blogs/redmond-dispatch/2026/05/microsoft-introduces-federated-copilot-connectors.aspx)
- **Copilot Studio:** MCP GA, servidor ligado via conector personalizado. [oficial] [MCP no Copilot Studio](https://www.microsoft.com/en-us/microsoft-copilot/blog/copilot-studio/introducing-model-context-protocol-mcp-in-copilot-studio-simplified-integration-with-ai-apps-and-agents/), [Tech Community](https://techcommunity.microsoft.com/blog/microsoft365copilotblog/connecting-an-agent-in-copilot-studio-to-an-mcp-server/4448362)
- **Copilot de consumidor com MCP personalizado:** não encontrei nenhuma fonte. **Não verificado; provavelmente inexistente.**
- Ponto-chave: MCP no M365 é **decisão do admin do tenant**, não do usuário. Um usuário de PME não liga sozinho o Teo.

**Memória e contexto:** memória no Copilot de consumidor desde o outono de 2025. [imprensa] [Search Engine Journal](https://searchenginejournal.com/microsoft-updates-copilot-with-memory-search-connectors-more/559129). No M365: Graph (e-mail, reuniões, arquivos do tenant).

**Proatividade:**
- M365: prompts agendados para agentes (Analyst etc.) e Agent Builder (por hora, diário, semanal); migração para agendamento nativo do Copilot com visão "Tasks" de 30/11 a 31/12/2026, versão Power Platform aposentada em 31/12/2026, exige licença premium. [oficial/Message Center] [MC1550533](https://mc.merill.net/message/MC1550533), [MC1302906](https://mc.merill.net/message/MC1302906)
- Outlook com experiências agênticas para e-mail e agenda (abr/2026); conteúdo não lido. [oficial] [Copilot in Outlook](https://techcommunity.microsoft.com/blog/outlook/copilot-in-outlook-new-agentic-experiences-for-email-and-calendar/4499798)
- Consumidor: "Proactive Actions" em preview no Deep Research (exige M365 Personal/Family/Premium); Copilot Actions no navegador só nos EUA no lançamento. [imprensa] [VentureBeat](https://venturebeat.com/ai/microsoft-copilot-gets-12-big-updates-for-fall-including-new-ai-assistant), [Microsoft blog](https://www.microsoft.com/en-us/microsoft-copilot/blog/2025/10/23/human-centered-ai/)

**Envio em nome do usuário e travas:** Copilot Actions só com permissão do usuário. [oficial] [Microsoft blog](https://www.microsoft.com/en-us/microsoft-copilot/blog/2025/10/23/human-centered-ai/). Regras detalhadas de confirmação no M365: **não verificado**.

**Privacidade:** M365 sob proteção de dados empresarial; consumidor: **não verificado nesta rodada**.

**Fortes:** domínio do Outlook/Teams corporativo; MCP federado em tempo real; agendamento de prompts.
**Fracos:** MCP de terceiros depende do admin; consumidor sem MCP; nada de WhatsApp.

---

#### 5. Perplexity (Comet, assistente de e-mail)

**O que é:** buscador-resposta com IA, navegador Comet, assistente de e-mail e "Perplexity Computer".

**Público:** consumidor avançado e empresas (Enterprise).

**Preço:** Pro ~US$ 20/mês (US$ 17 no anual); Max ~US$ 200/mês ou US$ 2.000/ano. [imprensa] [eesel.ai](https://www.eesel.ai/blog/perplexity-comet-pricing), [usecarly](https://www.usecarly.com/blog/perplexity-pricing/). Página oficial de preços e valor em R$: **não verificado**.

**Canais:** web, apps, Comet (desktop), e-mail (assistant@perplexity.com).

**Integrações nativas:** Gmail e Google Agenda (Settings > Connectors), Outlook no assistente de e-mail; conectores só em planos pagos. [imprensa] [Engadget](https://www.engadget.com/perplexity-launches-an-ai-email-assistant-for-max-subscribers-195212382.html), [Thurrott](https://www.thurrott.com/a-i/327141/perplexity-max-subscription-adds-new-mail-assistant-for-gmail-and-outlook)

**Cérebro e MCP como cliente:**
- Vários modelos (próprios e de terceiros).
- **Conectores remotos personalizados (MCP):** autenticação "None", "API Key" ou "OAuth" (Client ID/Secret se o servidor não tiver registro dinâmico); HTTPS obrigatório; no Enterprise o admin precisa liberar "Allow members to add custom connectors". [oficial] [Adding custom remote connectors](https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors)
- Planos: Pro, Max e Enterprise segundo a maioria das fontes; uma fonte cita só Pro e Enterprise. Free não. **Divergente.** [imprensa] [Conductor](https://conductor.com/docs/mcp/perplexity), [usecarly](https://www.usecarly.com/blog/perplexity-mcp/)
- Comet não aceitava MCP personalizado em junho de 2026 (só conectores do catálogo). [imprensa] [usecarly](https://www.usecarly.com/blog/perplexity-mcp/) **Não verificado oficialmente.**

**Memória e contexto:** **não verificado nesta rodada**.

**Proatividade:** tarefas agendadas (desde jun/2025 no Pro/Enterprise), hoje sob o Perplexity Computer segundo guias de 2026; resultado por notificação ou e-mail; assistente em segundo plano no Max (out/2025). [imprensa] [TestingCatalog](https://testingcatalog.com/perplexity-adds-scheduled-tasks-feature-for-pro-and-enterprise-users), [TechCrunch](https://techcrunch.com/2025/10/02/perplexitys-comet-ai-browser-now-free-max-users-get-new-background-assistant/), [beginnersinai](https://beginnersinai.org/whats-new-perplexity-2026/)

**Envio em nome do usuário e travas:** o assistente de e-mail organiza a caixa, faz rascunhos no estilo do usuário e marca reuniões (exclusivo Max). [imprensa] [VentureBeat](https://venturebeat.com/ai/perplexitys-new-ai-agent-wants-to-replace-your-email-habits-for-usd200-per). A página de conectores remotos não descreve etapa de aprovação antes de escrita: "o servidor MCP define o que o conector acessa". [oficial] [Adding custom remote connectors](https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors)

**Privacidade:** **não verificado nesta rodada**.

**Fortes:** pesquisa; MCP remoto com OAuth no Pro; assistente de e-mail.
**Fracos:** sem trava de aprovação documentada para MCP; o melhor (e-mail, segundo plano) só no Max a US$ 200; sem WhatsApp.

---

#### 6. Meta (Meta AI, Muse) e Manus

##### 6a. Meta AI e Muse

**O que é:** Meta AI (dentro de WhatsApp, Instagram, Messenger e app próprio) e **Muse** (set/2026), "agente pessoal de IA" da Meta.

**Público:** consumidor de massa.

**Preço:** Muse "free for most of what people need", com assinaturas para uso intenso. [oficial] [Introducing Muse](https://about.fb.com/news/2026/09/introducing-muse)

**Canais:** app Muse, muse.ai e **diretamente no WhatsApp**; óculos em breve. Lançamento nos EUA (e Singapura). [oficial] [Introducing Muse](https://about.fb.com/news/2026/09/introducing-muse); [imprensa] [TechCrunch](https://techcrunch.com/2026/09/08/meta-debuts-its-muse-ai-agent-will-consumers-trust-it/)

**Integrações:** o usuário escolhe os apps; e-mail em modo só leitura ou envio; pagamento via Link (Stripe), Shop Pay em breve, 1Password para logins. Gmail, Agenda e MCP não citados. [oficial] [Introducing Muse](https://about.fb.com/news/2026/09/introducing-muse)

**Cérebro e MCP:** modelos próprios (Muse Spark). MCP para o usuário final: **não encontrado**.

**Memória:** Muse lembra o que importa e pode "esquecer" itens; Meta AI tem memória nos chats desde 2025 e um modelo "Active Memory" (nov/2026, números da própria Meta). [oficial] [Introducing Muse](https://about.fb.com/news/2026/09/introducing-muse); [imprensa] [i-scoop](https://www.i-scoop.eu/meta-ai-active-memory/)

**Proatividade:** Muse segue trabalhando com o app fechado e volta "when something changes or when it needs approval"; Meta AI ganhou tarefas recorrentes e resumos diários baseados na agenda (jul/2026, mercados selecionados, WhatsApp "em breve"). [oficial] [Introducing Muse](https://about.fb.com/news/2026/09/introducing-muse); [imprensa] [Quartz](https://qz.com/meta-ai-daily-briefings-recurring-tasks-automation-072426), [UC Today](https://www.uctoday.com/productivity-automation/meta-ai-automated-tasks-daily-briefings/)

**Travas:** pede confirmação antes de ações sensíveis, como enviar e-mail ou comprar. [oficial] [Introducing Muse](https://about.fb.com/news/2026/09/introducing-muse)

**Privacidade:** opção de não treinar; conversas não vão para anúncios; "Muse Confidential VM" com chave só do usuário prometida. [oficial] [Introducing Muse](https://about.fb.com/news/2026/09/introducing-muse)

**Ponto crítico para o Teo:** não há fonte dizendo que Meta AI ou Muse **leem as conversas pessoais do usuário no WhatsApp** para fazer fichas ou cobrar pendências. A política da Meta fechou a API Business do WhatsApp para assistentes gerais de terceiros (ver ChatGPT). **Não verificado** se o Muse lê o histórico do WhatsApp.

##### 6b. Manus (comprada pela Meta)

**O que é:** agente autônomo geral (pesquisa, código, dados), adquirido pela Meta (US$ 2 a 3 bi, dez/2025 a jan/2026), mantido como assinatura avulsa. [imprensa] [eWeek](https://www.eweek.com/news/meta-acquires-manus-2b/), [Constellation](https://www.constellationr.com/insights/news/meta-hopes-accelerate-its-ai-agent-plans-manus-acquisition)

**Canais:** web e apps; **Manus Agents no Telegram** (16/02/2026); WhatsApp anunciado, exigindo conta WhatsApp Business. [oficial] [Manus blog](https://www.manus.im/blog/manus-agents-telegram); [imprensa] [TestingCatalog](https://www.testingcatalog.com/manus-ai-prepares-whatsapp-business-integration-for-its-agent/). Lançamento no WhatsApp até nov/2026: **não verificado**.

**MCP:** "Open Connectors, choose Create, then Add MCP by URL"; catálogo com 13 conectores de app, 369 MCP e 34 por API key (doc de 02/11/2026); Gmail é conector de app (buscar, organizar, responder); várias contas Gmail e Agenda (jun/2026). [oficial] [Manus connectors](https://manus.im/features/connectors), [Docs: connectors](https://manus.im/docs/integrations/connectors.md), [Manus blog](https://manus.im/blog/product)

**Proatividade:** Scheduled Tasks 2.0 (18/05/2026), horários em linguagem natural. [oficial] [Manus blog](https://manus.im/blog/product)

**Privacidade:** o agente no mensageiro "only has access to the messages you send directly to it". [oficial] [Manus blog](https://www.manus.im/blog/manus-agents-telegram)

**Preço:** planos por créditos; valores oficiais **não verificados**.

---

#### Finanças e pagamentos (próxima etapa)

- **Próxima etapa:** Muse já paga via Link (Stripe), Gemini tem checkout com confirmação e Dots/Spark falam em "gastar dinheiro com aprovação"; avaliar em outra rodada quem lê extrato, fatura e boleto e com que travas.

---

#### Implicações para o Teo

**O que os grandes já cobrem sozinhos:**
1. **Proatividade no horário deixou de ser diferencial.** ChatGPT (tarefas agendadas e por evento no Gmail, Dots sempre ativos), Claude (tarefas agendadas do Cowork na nuvem), Gemini (ações agendadas, Tasks em segundo plano, Daily Brief, Spark 24/7), Copilot M365 (prompts agendados), Perplexity e Manus (tarefas agendadas) já rodam sozinhos. O Pulse morreu e virou tarefa agendada: o "resumo da manhã" é recurso comum.
2. **Gmail, Agenda e Outlook são terreno dos donos.** Google e Microsoft leem as próprias caixas com profundidade; ChatGPT, Perplexity, Manus e Copilot de consumidor têm conectores Gmail/Outlook prontos. Competir com o Teo como "leitor de Gmail" é fraco.
3. **Envio com aprovação é padrão.** Todos pausam para confirmar envio ou compra (Gemini "1-tap", Muse, Dots com regras, tarefas do ChatGPT). A trava do Teo é obrigatória, mas não diferencia.

**Onde está o espaço de um provedor de contexto via MCP:**
1. **WhatsApp pessoal é o buraco de todos.** Nenhum dos grandes lê o histórico de conversas pessoais do usuário no WhatsApp. A Meta tirou o ChatGPT do WhatsApp em 15/01/2026; Manus e Muse só veem o que se manda **para eles**. No Brasil, onde cliente, fornecedor e obra passam pelo WhatsApp, essa é a fonte de contexto que falta a todos. O Teo é o único da lista que faz fichas de contato, cobra pendências e responde "o que combinei com X" a partir do WhatsApp real.
2. **Os agentes viraram clientes MCP com OAuth, e isso abre a porta.** Claude aceita MCP remoto em todos os planos e clientes (inclusive Free com 1 conector e mobile); ChatGPT em Business/Enterprise (escrita) e Pro (leitura); Perplexity em planos pagos; Manus em todos; Gemini só no Spark/Ultra; Copilot só por admin no M365. Prioridade de compatibilidade: **Claude > ChatGPT > Perplexity/Manus > Gemini Spark > Copilot M365**. Cuidados técnicos: refresh token com `offline_access` (ChatGPT perde acesso sem ele), HTTPS público na 443 (Claude), registro dinâmico de cliente ou Client ID/Secret (Perplexity).
3. **A escrita via MCP é limitada no plano pessoal do ChatGPT.** Pro só lê/busca, e o escopo do Plus diverge entre docs. Para o ChatGPT de consumidor, o Teo precisa funcionar bem em modo leitura (contexto, fichas, pendências) e fazer o envio pelo próprio fluxo de aprovação (rascunho no Teo, "sim" do dono pelo WhatsApp), sem depender de ferramenta de escrita do cliente.
4. **Proatividade do Teo deve ser a do WhatsApp, não a do relógio.** As tarefas agendadas dos grandes rodam no horário mas não sabem o que chegou no WhatsApp. O Teo pode ser o **gatilho**: avisos de urgência e cobranças nascidos de mensagens reais, coisa que o ChatGPT só faz para Gmail/Slack/GitHub. Uma tarefa agendada no Claude ou ChatGPT que chama o MCP do Teo ("novidades", "pendencias") às 7h resolve o resumo da manhã usando o cérebro do cliente.
5. **Brasil e português ficam de fora das novidades.** Spark, Tasks grátis, Daily Brief, Muse e Copilot Actions são EUA ou mercados selecionados; MCP no Gemini é só inglês. Um provedor local, em pt-BR, com LGPD e WhatsApp pessoal, tem janela de 12 a 24 meses antes que os grandes cheguem aqui, com a ressalva de que **a Meta é a ameaça estrutural**: dona do WhatsApp, com Muse falando pelo WhatsApp e política que barra terceiros na API oficial. O risco regulatório e técnico do Evolution GO (API não oficial) precisa estar no radar.
6. **Neutralidade como argumento.** Cada grande prende o contexto no seu jardim (Gmail no Gemini, Graph no Copilot, memória no ChatGPT). O Teo, como memória única ligada a qualquer cérebro por MCP, permite ao dono trocar de agente sem perder fichas, conversas e pendências.

### 2.4 Grupo D. Memória, reuniões e CRM pessoal


Pesquisa de 28/11/2026, feita só com WebSearch e WebFetch: sem conta, sem login, sem instalar nada. Onde a informação depende de conta, está escrito "não verificado (exige conta)". Fonte que é de concorrente ou revenda vem marcada.

#### Situação dos players (o que mudou)

| Player | Situação em 28/11/2026 | Fonte |
|---|---|---|
| **Mem (Mem 2.0)** | **Encerrando.** Anúncio de 16/11/2026: notas só leitura em 18/12/2026, fim do serviço em 15/01/2027, cobrança suspensa | [get.mem.ai/pricing](https://get.mem.ai/pricing), [zeli.app](https://zeli.app/story/50526537), [help.mem.ai](https://help.mem.ai/) |
| **Limitless** | **Comprada pela Meta em 05/12/2025.** Pendant parou de ser vendido. Serviço encerrado em 19/12/2025 no **Brasil**, UE, Reino Unido e outros. Nos demais países, suporte por "pelo menos um ano" | [TechCrunch](https://www.techcrunch.com/2025/12/05/meta-acquires-ai-device-startup-limitless/), [Neowin](https://www.neowin.net/news/meta-acquires-ai-startup-limitless-ending-sales-of-its-popular-pendant-wearable), [limitless.ai](https://limitless.ai/) |
| **Bee** | **Comprada pela Amazon** (anunciada em 22/07/2025). Ativa: novos aparelhos Frontier e Eclipse em 15/10/2026, integração com Alexa+ | [TechCrunch 2025](https://techcrunch.com/2025/07/22/amazon-acquires-bee-the-ai-wearable-that-records-everything-you-say/), [About Amazon](https://aboutamazon.com/news/devices/amazon-personal-ai-bee-frontier-bee-eclipse), [TechCrunch 2026](https://techcrunch.com/2026/10/15/amazons-bee-launches-two-new-personal-ai-devices-starting-at-75/) |
| **Clay → Mesh** | **Renomeado.** O Clay.earth virou Mesh (me.sh), post de 26/03/2026. Não tem relação com a Clay.com (enriquecimento B2B) | [me.sh/stories/mesh](https://me.sh/stories/mesh), [Product Hunt](https://www.producthunt.com/p/clay/clay-is-now-mesh) |
| Granola, Fireflies, Otter, Read.ai, tl;dv, Dex, Folk | Ativos | fichas abaixo |

#### MCP: quem tem servidor oficial

| Player | MCP oficial | Endpoint / plano |
|---|---|---|
| Granola | Sim, remoto, OAuth | `mcp.granola.ai/mcp`. No Basic, só as próprias notas de 30 dias; no Business, notas do workspace ([preços](https://www.granola.ai/pricing), [mcpservers](https://mcpservers.org/remote-mcp-servers/granola)) |
| Fireflies | Sim, remoto, OAuth ou chave de API | `api.fireflies.ai/mcp`, só Streamable HTTP ([docs](https://docs.fireflies.ai/getting-started/mcp-configuration)). Funciona no plano grátis, com limite de 30 req/min e 500/dia ([teste da tl;dv](https://tldv.io/blog/meeting-mcp-servers/)) |
| Otter | Sim, remoto, OAuth | `mcp.otter.ai/mcp`, incluso já no Basic ([preços](https://otter.ai/pricing), [conector no Claude](https://claude.com/connectors/otter-ai)). 3 ferramentas, só leitura ([tl;dv](https://tldv.io/blog/meeting-mcp-servers/)) |
| Read.ai | Sim, beta aberto, OAuth | Servidor separado para a UE: `prod-eu-api.read.ai/mcp` ([eesel](https://www.eesel.ai/blog/read-ai-pricing), [preços](https://www.read.ai/pricing)) |
| tl;dv | Sim | Exige Pro, e o organizador da reunião também precisa ser Pro. Só leitura. Versão auto-hospedada no Business e no Enterprise ([tl;dv](https://tldv.io/blog/meeting-mcp-servers/)) |
| Mem | Sim (`mcp.mem.ai/mcp`, OAuth), mas o produto está fechando | [docs.mem.ai](https://docs.mem.ai/mcp/overview) |
| Dex | Sim, OAuth ou chave `dex_`. Lê e escreve: contatos, notas, lembretes, keep-in-touch, calendário, busca de e-mail | Exige Professional ([docs](https://getdex.com/docs/ai/mcp-server)) |
| Folk | A página de preços diz que o MCP vem em todos os planos | Não achei documentação oficial; os servidores encontrados são da comunidade ([folk.app/pricing](https://folk.app/pricing), [lobehub](https://lobehub.com/mcp/joshuayoes-folk-crm-mcp)) |
| Mesh | Indícios de `mcp.me.sh` (CLI de terceiro, listagem no Smithery). Nada oficial confirmado | [docs.rs/me-sh](https://docs.rs/me-sh), [Smithery](https://smithery.ai/server/clay-inc/clay-mcp) |
| Bee, Limitless | Não encontrado | — |

---

#### 1. Granola

- **O que é:** bloco de notas com IA para reuniões. Grava o áudio do próprio computador, sem bot na chamada ([blog](https://www.granola.ai/blog/why-granola-doesnt-use-a-bot)).
- **Público:** profissionais com reuniões seguidas, startups, VCs.
- **Preço:** Basic US$ 0 (histórico de 30 dias); Business US$ 14/usuário/mês (histórico ilimitado, MCP, API); Enterprise US$ 35 (SSO, HIPAA) ([preços](https://www.granola.ai/pricing)).
- **Canais:** Mac, Windows, iPhone, Android, Apple Watch. Não tem WhatsApp ([changelog](https://www.granola.ai/docs/changelog), [MacRumors](https://www.macrumors.com/2026/07/28/granola-launches-on-apple-watch/)). No iPhone, anota ligações telefônicas feitas pelo aparelho ([App Store](https://apps.apple.com/us/app/id6739429409)).
- **Integrações:** Slack em todos os planos. HubSpot, Attio, Affinity, Notion e Zapier no Business. Salesforce só no Enterprise ([preços](https://www.granola.ai/pricing)). Login com Microsoft desde jan/2026 ([novidades](https://www.granola.ai/updates/whats-new-2026-01-16)).
- **Cérebro:** modelos de terceiros, e a Granola diz que OpenAI e Anthropic não treinam com os dados. Aceita o agente do usuário via MCP oficial ([preços](https://www.granola.ai/pricing)).
- **Memória:** Granola Chat agêntico (maio/2026) busca nas notas, no Team Space e no que foi compartilhado, com citações e "Recipes" ([changelog](https://www.granola.ai/docs/changelog)).
- **Proatividade:** "Briefs" preparam para a próxima reunião ao entrar nela (Mac, Windows e iPhone) ([changelog](https://www.granola.ai/docs/changelog)). Resumo enviado aos participantes ([App Store](https://apps.apple.com/us/app/id6739429409)). Cobrança de itens de ação: não verificado.
- **Envio em nome do usuário:** só o envio do resumo, disparado por ele. Travas: não verificado (exige conta).
- **Privacidade:** SOC 2 Type II. Não guarda o áudio no desktop; no iPhone, o cache é apagado depois de transcrever ([FAQ de segurança](https://docs.granola.ai/help-center/consent-security-privacy/security-privacy-data-faqs)). O consentimento fica com o usuário; a mensagem automática de consentimento existe só no macOS ([consentimento](https://docs.granola.ai/help-center/consent-security-privacy/getting-consent)). Treina com dados anonimizados, com opção de sair; no Enterprise vem desligado ([preços](https://www.granola.ai/pricing)). **Processo coletivo** *Chamberlain v. Granola*, de 30/07/2026, por gravar sem consentimento de todos e usar os dados para treino. São alegações ainda não julgadas ([Barnes & Thornburg](https://btlaw.com/en/insights/alerts/2026/what-the-granola-class-action-means-for-companies-building-and-deploying-conversation-capture-tools), [petição](https://storage.courtlistener.com/recap/gov.uscourts.cand.475308/gov.uscourts.cand.475308.1.0.pdf)).
- **Fortes:** sem bot, UX enxuta, MCP oficial com 14 ferramentas, Briefs.
- **Fracos:** o MCP foi o mais lento (mediana de 38 s), separa falantes por dispositivo e não por pessoa, e no grátis não dá acesso à transcrição ([teste da tl;dv, fonte concorrente](https://tldv.io/blog/meeting-mcp-servers/)). Risco jurídico do modelo sem bot.

#### 2. Fireflies.ai

- **O que é:** anotador de reuniões (bot ou app de desktop sem bot), busca, análises e agentes de voz.
- **Público:** equipes de vendas, recrutamento, suporte, PMEs.
- **Preço:** Free; Pro US$ 10/assento/mês no anual ou US$ 18 no mensal; Business US$ 19 ou US$ 29; Enterprise US$ 39, só anual ([guia oficial](https://guide.fireflies.ai/articles/3734844560-learn-about-the-fi), [Castmagic](https://www.castmagic.io/blog/fireflies-pricing)). A página oficial de preços não mostrou valores no fetch ([fireflies.ai/pricing](https://fireflies.ai/pricing)).
- **Canais:** web, desktop, celular (gravação presencial e AskFred) ([guia mobile](https://guide.fireflies.ai/articles/8937818258-learn-about-fireflies-mobile-app)). Desde nov/2025, o app de desktop grava sem bot inclusive chamadas de **WhatsApp** e telefone feitas pelo computador ([relato](https://tldv.io/blog/fireflies-review/)). **Envia o resumo e os itens de ação para o WhatsApp** do usuário logo depois da reunião, com regras de quais reuniões mandar ([guia](https://guide.fireflies.ai/articles/5315069570-How+to+Integrate+WhatsApp+with+Fireflies), [integração](https://fireflies.ai/integrations/collaboration/whatsapp)). Os planos que dão direito a isso divergem entre as páginas. "Fly", acessório de celular para gravar ligações de telefone e WhatsApp, foi anunciado para dez/2026 e ainda não saiu ([fireflies.ai/mobile](https://fireflies.ai/mobile)).
- **Integrações:** apps e CRMs, Zapier e API ([preços](https://fireflies.ai/pricing)). A lista detalhada não foi verificada.
- **Cérebro:** IA própria (AskFred) mais MCP oficial para Claude, ChatGPT, Cursor e outros ([docs MCP](https://docs.fireflies.ai/getting-started/mcp-configuration)). Agentes de voz que fazem chamadas pelo time, em mais de 30 idiomas ([TNW](https://thenextweb.com/news/fireflies-voice-agents-job-screening-eu-ai-act-annex-iii-high-risk)).
- **Memória:** transcrições, resumos, itens de ação e insights, todos acessíveis pelo MCP (19 ferramentas na documentação) ([tl;dv](https://tldv.io/blog/meeting-mcp-servers/)).
- **Proatividade:** resumo pós-reunião por e-mail, Slack e WhatsApp. Live Assist durante a reunião ([blog](https://fireflies.ai/blog/fireflies-launches-live-assist-and-desktop-app/)). Cobrança de itens de ação: não verificado.
- **Envio em nome do usuário:** os agentes de voz conversam com terceiros. Travas: não verificado (exige conta).
- **Privacidade:** SOC 2 Type II, GDPR, ISO 42001, HIPAA com BAA no Enterprise. Diz que não treina com dados de reunião ([preços](https://fireflies.ai/pricing)).
- **Fortes:** MCP mais completo e funcionando no grátis, entrega no WhatsApp, captura sem bot.
- **Fracos:** erros de nomes nas transcrições e buscas parciais no teste ([tl;dv, concorrente](https://tldv.io/blog/meeting-mcp-servers/)). Modelo de créditos de IA confuso ([guia de cobrança](https://guide.fireflies.ai/articles/9606045468-fireflies-billing-terms)).

#### 3. Otter.ai

- **O que é:** transcrição e agente de reuniões.
- **Público:** profissionais, educação, vendas.
- **Preço:** Basic grátis (300 min/mês, 30 min por conversa); Pro US$ 16,99 no mensal ou US$ 8,33 no anual; Business US$ 30 ou US$ 19,99; Enterprise sob consulta ([preços](https://otter.ai/pricing)).
- **Canais:** web, desktop, iOS e Android. Zoom, Teams e Meet em todos os planos ([preços](https://otter.ai/pricing)). WhatsApp: não encontrado.
- **Integrações:** Salesforce, HubSpot e Zapier a partir do Pro. Gmail, Drive, Notion e Jira no AI Chat do Enterprise ([preços](https://otter.ai/pricing)). Gmail nas duas direções desde abr/2026 ([blog](https://otter.ai/blog/otter-can-now-pull-from-and-send-to-gmail)).
- **Cérebro:** IA própria mais MCP oficial grátis. Exemplo da própria Otter: o ChatGPT lê a transcrição, rascunha o e-mail e atualiza o Salesforce ([blog MCP](https://otter.ai/blog/otter-mcp-your-meetings-now-power-every-tool-you-use)).
- **Memória:** histórico de 25 conversas no Basic e busca avançada no Pro ([preços](https://otter.ai/pricing)).
- **Proatividade:** itens de ação, tarefas criadas no Asana e reuniões agendadas a partir dos follow-ups ([ITPro](https://www.itpro.com/technology/artificial-intelligence/otter-ai-wants-to-bring-agents-to-third-party-systems)).
- **Envio em nome do usuário:** rascunha e envia o follow-up pelo Gmail de dentro do Otter ([blog](https://otter.ai/blog/otter-can-now-pull-from-and-send-to-gmail)). Se há confirmação antes de enviar: não verificado (exige conta).
- **Privacidade:** processo coletivo *In re Otter.AI Privacy Litigation* (Brewer, ago/2025). A juíza manteve as acusações centrais de gravação sem consentimento e de biometria de voz ([UC Today](https://uctoday.com/productivity-automation/otter-ai-fails-to-dismiss-core-privacy-claims-in-u-s-court/), [NPR](https://www.npr.org/2025/08/15/g-s1-83087/otter-ai-transcription-class-action-lawsuit)). SSO, SCIM e HIPAA no Enterprise ([preços](https://otter.ai/pricing)).
- **Fortes:** preço anual baixo, MCP no grátis, envio pelo Gmail.
- **Fracos:** MCP só leitura e com 3 ferramentas; no teste não entrou numa reunião e duplicou itens de ação ([tl;dv, concorrente](https://tldv.io/blog/meeting-mcp-servers/)). Histórico jurídico de consentimento.

#### 4. Read.ai

- **O que é:** relatórios de reunião mais busca unificada em reuniões, e-mail e mensagens (Ask Read), e a assistente **Ada**, um "gêmeo digital" que funciona por e-mail.
- **Público:** profissionais e empresas.
- **Preço:** Free (5 transcrições/mês); Pro US$ 19,75 no mensal ou US$ 15 no anual; Enterprise US$ 29,75 ou US$ 22,50; Enterprise+ US$ 39,75 ou US$ 29,75, mínimo de 5 licenças ([preços](https://www.read.ai/pricing)).
- **Canais:** web, extensão do Chrome no Gmail e no Google Calendar ([preços](https://www.read.ai/pricing)). Ada por e-mail, com Slack e Teams prometidos no lançamento ([TechCrunch](https://techcrunch.com/2026/02/26/read-ai-launches-an-email-based-digital-twin-to-help-you-with-schedules-and-answers/), [Tecnoblog](https://tecnoblog.net/noticias/read-ai-lanca-assistente-que-automatiza-e-mails-e-compromissos/)). WhatsApp: não encontrado.
- **Integrações:** Zoom, Meet e Teams; Notion, Salesforce, HubSpot, Jira, Confluence, Zapier e webhooks a partir do Pro ([preços](https://www.read.ai/pricing)).
- **Cérebro:** IA própria mais MCP em beta (Claude, ChatGPT, Copilot Studio) ([eesel](https://www.eesel.ai/blog/read-ai-pricing)).
- **Memória:** contexto entre plataformas, juntando e-mail e reuniões ([Ask Read](https://read.ai/articles/search-copilot-revolutionizing-how-you-find-and-use-information)).
- **Proatividade:** a Ada responde agendamentos sozinha, mandando a disponibilidade do usuário no fio do e-mail ([GeekWire](https://www.geekwire.com/2026/read-ai-rolls-out-digital-twin-that-can-respond-to-work-emails-and-schedule-meetings/)).
- **Envio em nome do usuário, travas:** no agendamento, responde direto. Em qualquer outro assunto, **propõe um rascunho e espera aprovação**, e só age em fios em que foi copiada ([TechCrunch](https://techcrunch.com/2026/02/26/read-ai-launches-an-email-based-digital-twin-to-help-you-with-schedules-and-answers/)).
- **Privacidade:** HIPAA, SSO, SCIM, retenção personalizada e hospedagem na UE no Enterprise+ ([preços](https://www.read.ai/pricing)). SOC 2: não verificado nesta pesquisa.
- **Fortes:** a Ada é o modelo mais próximo do Teo no envio (age sozinha no que é rotina, pede aprovação no resto).
- **Fracos:** notas de IA com a menor precisão no teste e MCP instável ([tl;dv, concorrente](https://tldv.io/blog/meeting-mcp-servers/)). A página de suporte do MCP devolveu 403.

#### 5. tl;dv

- **O que é:** gravador e anotador de reuniões focado em vendas e CRM. Tem site em pt-BR ([tldv.io/pt-br](https://tldv.io/pt-br/)).
- **Preço:** Free (10 notas de IA na vida toda); Pro € 29 no mensal ou € 18 no anual; Business € 39 ou € 29 ([preços](https://tldv.io/pricing/), [Voibe](https://www.getvoibe.com/resources/tldv-pricing/)).
- **Canais e integrações:** Zoom, Meet e Teams. HubSpot com mapeamento de campos por prompt ([HubSpot](https://tldv.io/pt-br/integrations/apps/hubspot/)). WhatsApp: não encontrado.
- **Cérebro:** IA própria mais MCP a partir do Pro, só leitura, até 50 reuniões por consulta ([tl;dv](https://tldv.io/blog/meeting-mcp-servers/)).
- **Proatividade:** rascunho de e-mail de follow-up e relatórios que cruzam várias reuniões (Multi-Meeting AI Insights) ([recursos](https://tldv.io/es/features)).
- **Envio em nome do usuário:** o follow-up sai por botão de envio, a cargo do usuário ([pt-br](https://tldv.io/pt-br/)).
- **Privacidade:** empresa europeia, MCP auto-hospedado no Business ([tl;dv](https://tldv.io/blog/meeting-mcp-servers/)). Certificações: não verificado.
- **Fortes:** CRM e dados na UE. **Fracos:** MCP pago e preso ao plano do organizador; falantes genéricos ("Speaker 00") no teste.

#### 6. Mem (Mem 2.0): encerrando

- **O que é:** "segundo cérebro" de notas com IA. A versão 2.0 (out/2025) trouxe Agentic Chat (cria e edita notas), **Heads Up** (mostra notas e reuniões relacionadas enquanto você escreve ou está em reunião), Voice Mode e extensão do Chrome ([blog Mem 2.0](https://get.mem.ai/blog/mem-2-0), [AlternativeTo](https://alternativeto.net/news/2025/10/mem-2-0-relaunches-with-smarter-note-taking-tools-offline-support-and-a-new-agentic-chat)). Também lançou o "Mem Agent", com a promessa de não deixar o usuário esquecer as coisas ([Product Hunt](https://www.producthunt.com/p/mem-2-0/mem-agent)).
- **MCP:** oficial, OAuth, lê, cria, busca e organiza notas ([docs](https://docs.mem.ai/mcp/overview)).
- **Situação:** fim do serviço em 15/01/2027, depois de captar US$ 23,5 milhões com o OpenAI Startup Fund ([get.mem.ai](https://get.mem.ai/pricing), [zeli](https://zeli.app/story/50526537)).
- **Lição:** o "segundo cérebro" isolado, que depende de o usuário alimentar as notas, não se sustentou. Os demais campos da ficha não se aplicam mais.

#### 7. Limitless (ex-Rewind): absorvida pela Meta

- **O que é:** pendant de US$ 99 que gravava tudo, mais app de reuniões ([TechCrunch](https://www.techcrunch.com/2025/12/05/meta-acquires-ai-device-startup-limitless/)).
- **Situação:** a equipe foi para a Reality Labs. Venda encerrada, gravação no desktop e na web desligada. **Sem serviço no Brasil desde 19/12/2025.** Fora daqui, só com aceite dos novos termos da Meta, e exportação ainda disponível ([usecarly](https://www.usecarly.com/blog/meta-limitless-acquisition/), [9to5mac](https://9to5mac.com/2025/12/05/rewind-limitless-meta-acquisition/)).
- **Lição:** o valor estava na tecnologia de memória pessoal, comprada por big tech ([Sacra](https://sacra.com/research/why-meta-bought-limitless/)). Mostra o risco de depender de um fornecedor único.

#### 8. Bee (Amazon)

- **O que é:** pulseira (Frontier, US$ 74,99) ou acessório magnético para celular (Eclipse, US$ 99,99) que ouve o dia e gera resumos, tarefas e "memórias" ([About Amazon](https://aboutamazon.com/news/devices/amazon-personal-ai-bee-frontier-bee-eclipse)).
- **Preço:** Bee Pro US$ 11,99/mês, com 30 dias grátis ([About Amazon](https://aboutamazon.com/news/devices/amazon-personal-ai-bee-frontier-bee-eclipse)).
- **Canais:** app, desktop (Mac e Windows, capta Zoom), Alexa+ por voz no Echo ([GeekWire](https://geekwire.com/2026/amazons-new-ai-devices-can-listen-to-conversations-and-suggest-things-to-buy-if-you-opt-in)). WhatsApp: não.
- **Integrações:** Gmail, Google Calendar, Outlook, Apple HealthKit, fotos, Amazon.com (sugestão de compras, se o usuário optar) ([About Amazon](https://aboutamazon.com/news/devices/amazon-personal-ai-bee-frontier-bee-eclipse)).
- **Proatividade:** depois de uma conversa, destaca itens de ação, **rascunha o e-mail de follow-up** e cria convite de calendário; sugere tarefas e lembretes; aponta padrões recorrentes e sugere metas. Memória grátis de 14 dias; memórias diárias e chat só no Pro ([About Amazon](https://aboutamazon.com/news/devices/amazon-personal-ai-bee-frontier-bee-eclipse)).
- **Cérebro:** Amazon, sem MCP encontrado.
- **Privacidade:** o áudio não é guardado (processado em tempo real e apagado); transcrições cifradas com chave gerada no aparelho. Sobre treino com os dados: não informado ([About Amazon](https://aboutamazon.com/news/devices/amazon-personal-ai-bee-frontier-bee-eclipse)).
- **Brasil:** não informado; o Eclipse está em pré-venda nos EUA.
- **Fortes:** captura presencial barata e follow-up com rascunho. **Fracos:** ecossistema fechado da Amazon, viés de compras, sem agente do usuário.

#### 9. Mesh (ex-Clay)

- **O que é:** CRM pessoal que monta a rede de relacionamentos a partir de e-mail, calendário e redes sociais; diz cuidar de 170 milhões de relacionamentos ([me.sh](https://me.sh/stories/mesh)).
- **Preço:** Personal grátis até 1.000 contatos; Pro US$ 10 no anual ou US$ 20 no mensal; Team US$ 40 ou US$ 49 por assento; Enterprise sob consulta ([preços](https://me.sh/pricing)).
- **Integrações:** e-mail, calendário, X, LinkedIn, Facebook e iMessage. **WhatsApp não aparece** ([preços](https://me.sh/pricing)).
- **Proatividade:** **lembretes de reconexão (keep in touch) e de aniversário**, avisos de mudança de emprego e de cidade ([preços](https://me.sh/pricing)).
- **Enriquecimento:** atualização automática dos dados da rede; enriquecimento avançado no Team.
- **Cérebro e MCP:** diz querer ser "CRM pessoal amigo da IA" e prometeu um CLI para agentes "em breve" ([me.sh](https://me.sh/stories/mesh)). MCP oficial: não verificado.
- **Privacidade:** SOC 2 Type II só no Enterprise ([preços](https://me.sh/pricing)).
- **Fortes:** enriquecimento e keep-in-touch automáticos. **Fracos:** sem WhatsApp, a troca de nome confunde, MCP sem documentação oficial.

#### 10. Dex

- **O que é:** CRM pessoal com **sincronização do WhatsApp**, LinkedIn, e-mail, calendário e iMessage ([preços](https://getdex.com/pricing/)).
- **Preço:** Premium US$ 12 no anual ou US$ 20 no mensal; Professional US$ 20 ou US$ 34; Team US$ 40 ([preços](https://getdex.com/pricing/)).
- **WhatsApp:** pareamento como aparelho conectado (QR code ou código de 8 caracteres). Importa conversas 1:1 e grupos de até 5 pessoas, guarda **só as 5 últimas mensagens** de cada contato em trecho curto e a data da última interação, e verifica a cada ~5 min. Não importa mídia, não guarda o histórico completo e não deixa escolher quais conversas sincronizar. **Lê o texto para gerar resumos de conversa e detectar mensagens sem resposta** ([docs WhatsApp](https://getdex.com/docs/integrationsandfeatures/syncfeatures/sync-whatsapp)). O recurso está no Premium.
- **Integrações:** Gmail, Outlook (Professional), calendários, LinkedIn pela extensão (2.500 conexões no Premium, 9.000 no Professional), Granola e outros anotadores, Zapier e API ([preços](https://getdex.com/pricing/), [TechYorker](https://techyorker.com/products/dex/)).
- **Cérebro e MCP:** MCP oficial no Professional, lendo e escrevendo: `dex_search_contacts`, `dex_complete_keep_in_touch`, `dex_create_reminder`, `dex_search_emails` e calendário. **Não expõe mensagens do WhatsApp.** Tela de consentimento separa leitura de escrita ([docs MCP](https://getdex.com/docs/ai/mcp-server)).
- **Proatividade:** keep in touch, aniversários e "onde vocês pararam". O "Dex Research" monta um briefing sobre o contato (histórico, cargo, o que mudou desde o último contato) usando créditos ([preços](https://getdex.com/pricing/)).
- **Envio em nome do usuário:** mala direta no Professional. Travas: não verificado (exige conta).
- **Privacidade:** diz que não vende dados; SAML SSO só no Team ([preços](https://getdex.com/pricing/)). SOC 2: não encontrado.
- **Fortes:** o mais parecido com o Teo na parte de contatos (WhatsApp, keep-in-touch e MCP de escrita). **Fracos:** WhatsApp raso (5 mensagens, sem grupos maiores, sem áudio), não envia por WhatsApp, MCP só no plano mais caro.

#### 11. Folk

- **O que é:** CRM leve para relacionamento e vendas, com assistentes de IA ([preços](https://folk.app/pricing)).
- **Preço:** Standard US$ 24, Premium US$ 48, Enterprise a partir de US$ 80, por usuário/mês no anual; teste de 14 dias ([preços](https://folk.app/pricing)).
- **WhatsApp:** sincroniza conversas diretas dos últimos 12 meses em todos os planos ([preços](https://folk.app/pricing)), com a extensão folkX no WhatsApp Web; mensagens, contatos e grupos ([folk.app/whatsapp](https://folk.app/whatsapp)). O mecanismo técnico não é dito. A Breakcold, concorrente, afirma que não há suporte nativo ([Breakcold](https://www.breakcold.com/fr/alternatives/folk-crm)): ponto controverso.
- **Proatividade:** **Follow-up Assistant** detecta conversas paradas e sugere a resposta no tom do usuário; também Recap e Research Assistant ([preços](https://folk.app/pricing)).
- **Enriquecimento:** e-mail e telefone, 500/mês no Standard e 1.000 no Premium ([preços](https://folk.app/pricing)).
- **MCP:** a página de preços inclui em todos os planos ("Claude e ChatGPT consultam e atualizam o workspace") ([preços](https://folk.app/pricing)). Documentação oficial não encontrada.
- **Privacidade:** SOC 2 e GDPR ([folk.app/whatsapp](https://folk.app/whatsapp)).
- **Fortes:** follow-up no tom do usuário, WhatsApp com 12 meses de histórico. **Fracos:** voltado a vendas e equipes, envio pelo WhatsApp não confirmado.

##### Outros citados e não aprofundados
Monica CRM, Covve, Notion AI Meeting Notes, Tactiq e Fathom: não pesquisados a fundo. O Fathom aparece com MCP grátis no teste da tl;dv ([tl;dv](https://tldv.io/blog/meeting-mcp-servers/)).

---

#### Ideias aproveitáveis para o Teo (WhatsApp + e-mail)

1. **Brief antes do compromisso** (Granola Briefs, Dex Research): 10 min antes de uma reunião ou ligação na agenda, mandar no WhatsApp do dono a ficha do contato, os assuntos em aberto, o último combinado e o que mudou desde o último contato.
2. **Detector de conversa parada ou sem resposta** (Folk Follow-up Assistant, Dex): "Fulano te perguntou X há 3 dias e você não respondeu", com o rascunho no tom do dono já pronto para o sim.
3. **Keep-in-touch por cadência** (Mesh, Dex `complete_keep_in_touch`): o dono define a frequência por pessoa ou grupo; o Teo avisa quem está esfriando e sugere a abertura com base no último assunto. Inclui aniversários.
4. **Resumo pós-reunião entregue no WhatsApp** (Fireflies): depois de uma reunião no Meet, Teams ou Zoom, mandar o resumo e os itens de ação no WhatsApp e cobrar cada item no prazo combinado.
5. **Follow-up por e-mail em rascunho** (Otter, Bee, tl;dv): ao fim da reunião, rascunhar o e-mail de follow-up; sai só com o ok.
6. **Trava em camadas no envio** (Ada da Read.ai): rotina de baixo risco liberada por assunto (como agendamento e como os assuntos de envio direto que o Teo já tem) e todo o resto como rascunho aprovado. Vale tornar explícito e configurável por contato ou assunto.
7. **Escopo do MCP com leitura separada de escrita** (tela de consentimento do Dex): mostrar no OAuth se o agente pede só leitura ou também escrita e envio. É diferencial de confiança.
8. **Heads Up contextual** (Mem): quando o dono abre ou responde uma conversa, mostrar notas, combinados e arquivos ligados àquele contato.
9. **Alerta de mudança na vida do contato** (Mesh): mudança de emprego, de cidade ou novo número, a partir de assinatura de e-mail, status ou LinkedIn.
10. **Padrões e metas** (Bee): relatório semanal sobre com quem o dono mais fala, compromissos que atrasam e pendências recorrentes.
11. **Consentimento e privacidade como produto** (as lições dos processos contra Otter e Granola): não guardar o áudio depois de transcrever, nunca treinar com os dados, avisar sobre a gravação e documentar a LGPD. Os concorrentes estão sendo processados justamente nisso.
12. **Portabilidade e saída limpa** (o fim do Mem e da Limitless): exportação completa e documentada é argumento de venda contra o medo de o fornecedor sumir.

---

## 3. Matriz de funcionalidades

Legenda: ✅ tem · ◐ parcial, limitado (plano, país, beta) ou só de outro jeito · — não tem ou não encontrado · ? não verificado (exige conta ou as fontes divergem) · 🛠 em planejamento no Teo.
A matriz resume as fichas da seção 2, onde está a fonte de cada célula. Ficaram fora 16 players de menor peso (Luzia, Nora, Shortwave, Reclaim, Howie, Copilot, Perplexity, Manus, Otter, Read.ai, tl;dv, Bee, Mesh, Mem, Limitless, Toki); as fichas deles estão na seção 2.

**Players da matriz:** Teo, Zapia, Meta AI (WhatsApp), Poke, OpenClaw, Beeper, Martin, Lindy, Superhuman, Fyxer, alfred_, ChatGPT, Claude, Gemini, Fireflies, Granola, Dex, Folk.

| Funcionalidade | Teo | Zapia | Meta AI | Poke | OpenClaw | Beeper | Martin | Lindy | Superhuman | Fyxer | alfred_ | ChatGPT | Claude | Gemini | Fireflies | Granola | Dex | Folk |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Lê o WhatsApp **pessoal** do dono (histórico real) | ✅ | ◐ @menção e Radar | ◐ resumo de não lidas | — | ✅ | ✅ | ? | — | — | — | — | — | — | — | — | — | ◐ 5 últimas | ◐ 12 meses, contestado |
| Google (Gmail, Agenda, Drive…) | ✅ | ✅ | ? | ✅ | ? | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ | ◐ | ✅ | ? |
| Microsoft (Outlook, OneDrive…) | ✅ | ✅ | ? | ✅ | ? | — | ✅ | ? | ✅ | ✅ | ✅ | ? | ? | — | ◐ Teams | ◐ login | ✅ | ? |
| Fichas de contato / memória por pessoa | ✅ | ◐ | ◐ | ? | ? | — | ◐ | ◐ | — | ◐ | ◐ wiki do cliente | ◐ memória geral | ◐ memória geral | ◐ | — | — | ✅ | ✅ |
| Transcrição de áudio de mensagem | ✅ | ✅ | ? | ◐ | ? | — | ? | — | — | — | — | — | — | — | — | — | — | — |
| Leitura de imagem | ✅ | ? | ✅ | ? | ? | — | ? | ? | — | — | — | ✅ | ✅ | ✅ | — | — | — | — |
| Resumo da manhã / briefing diário | ✅ | ✅ | ◐ | ✅ | ? | — | ✅ | ✅ | — | ✅ | ✅ | ✅ | ◐ pago | ◐ EUA | — | — | — | — |
| Aviso de urgência / mensagem importante | ✅ | ✅ Radar | — | ✅ | ? | — | ◐ | ✅ | ◐ rótulos | ✅ | ✅ | ◐ por evento | — | ◐ Spark | — | — | — | — |
| Cobra quem ficou de mandar algo / follow-up de quem não respondeu | ✅ | — | — | ? | — | — | ◐ | ◐ | ✅ | ✅ | ✅ | — | — | — | — | — | ◐ | ✅ |
| Avisa o que o **dono** deixou sem resposta | ◐ fim do dia | — | — | ? | — | — | ? | ✅ | ✅ | ✅ | ✅ | — | — | — | — | — | ✅ | ✅ |
| Vigia de resposta ("me avisa quando X responder") | 🛠 | — | — | ◐ alerta por remetente | — | — | ? | ? | ✅ Auto Reminders | ✅ | ✅ | ◐ por evento | — | ◐ Spark | — | — | — | ◐ |
| Pessoas importantes (VIP furam o silêncio) | 🛠 | ? | — | ✅ | ◐ allowlist | — | ? | ? | ◐ | ◐ | ✅ | — | — | ? | — | — | — | — |
| Lembretes | ◐ Tarefas/To Do | ✅ | ◐ beta | ✅ | ? | — | ✅ | ? | ✅ | — | ✅ | ✅ | ◐ | ✅ | — | — | ✅ | ? |
| Brief antes de reunião ou contato | — | — | — | ? | — | — | ✅ | ✅ | — | — | ✅ | ◐ via tarefa | ◐ via tarefa | ? | — | ✅ | ✅ | ◐ |
| Notas de reunião e itens de ação | — | — | — | ◐ via Granola | — | — | — | ✅ | — | ✅ | — | — | — | ◐ Meet | ✅ | ✅ | ◐ integra | ◐ Recap |
| Keep-in-touch / aniversários | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | ✅ | ◐ |
| Detecta compromisso na conversa e propõe agenda | ? | ✅ conflitos | ◐ | ✅ | ? | — | ✅ | ✅ | ◐ | — | ✅ | ◐ | ◐ | ✅ | ◐ | — | — | — |
| Rascunho no tom do dono | ◐ ficha diz como fala; rascunho é do agente | ? | — | ? | ? | — | ✅ | ✅ | ✅ | ✅ | ◐ | ◐ | ◐ | ◐ | — | — | — | ✅ |
| Envio só com aprovação do dono | ✅ | ✅ | — | ? | ? | — | — sem trava documentada | ✅ | ✅ | ✅ nunca envia | ✅ | ✅ | ✅ | ✅ | ? | ? | ? | ? |
| Aprovar ou editar pelo próprio mensageiro | ✅ | ? | — | ✅ | ✅ | — | ◐ | ✅ iMessage | — | — | ✅ SMS/iMessage | — | — | — | — | — | — | — |
| Autonomia por contato com janela de veto e travas (grupo, horário, dinheiro, contrato, prazo) | ✅ | — | — | — | ◐ política de DM | — | — | ◐ libera tarefa | — | — | — | ◐ regras dos Dots | ◐ modo de aprovação | — | — | — | — | — |
| Teto de envios por hora | ✅ | ? | — | ? | ? | — | ? | ? | — | — | ◐ limite de uso | ◐ limite de eventos | ? | ? | — | — | — | — |
| Fala com o dono por mensageiro (WhatsApp, Telegram, iMessage, SMS) | ✅ Telegram | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | — | — | ✅ | — | — | ◐ envia SMS | ◐ resumo no WhatsApp | — | — | — |
| Painel web | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ app | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Servidor MCP** para o agente do usuário | ✅ OAuth | — | — | — | ? | ◐ local, beta | — | — | ✅ Business | ✅ | ✅ | n/a | n/a | n/a | ✅ | ✅ | ✅ Professional | ◐ sem doc |
| O cérebro é o agente do usuário (ou aceita MCP de terceiros) | ✅ | — | — | ◐ cliente MCP | ✅ modelo do usuário | ◐ | — | ◐ cliente MCP | — | — | — | ◐ escrita só Business | ✅ todos os planos | ◐ só Spark/Ultra | — | — | — | — |
| Webhook / gatilho por evento para outros sistemas | 🛠 | — | — | ✅ automações | ✅ | — | ? | ✅ | — | — | — | ◐ Gmail, Slack, GitHub | — | ◐ | ✅ | ◐ Zapier | ✅ Zapier | ? |
| Pensado para o Brasil (pt-BR, preço, WhatsApp) | ✅ | ✅ | ◐ recursos chegam aos poucos | ◐ | ◐ | — | — | — | — | — | — | ◐ cobra em R$ | ◐ | ◐ novidades só EUA | ◐ | — | — | — |

**Leitura da matriz:**
- As linhas em que **só o Teo** tem ✅ são: WhatsApp pessoal na nuvem com fichas, autonomia por contato com janela de veto e travas por assunto, teto de envios por hora, e o cérebro do usuário por MCP com OAuth multi-tenant.
- As linhas em que **o Teo tem —** e o mercado tem ✅ são: brief antes da reunião, notas e itens de ação de reunião, keep-in-touch e aniversários, vigia de resposta (🛠) e pessoas importantes (🛠). São as lacunas da seção 4.

---

## 4. Lacunas e oportunidades

**Princípio:** o raciocínio fica no agente do usuário, que acessa o Teo pelo MCP. Cada ideia vira uma **ferramenta do MCP** (o agente pede e decide) ou um **aviso por regra** (o servidor dispara com lógica fixa ou com o modelo leve no fundo). Nenhuma delas põe um cérebro no servidor.

**Escala:**
- **Valor:** o quanto resolve uma dor diária do dono (A alto, M médio, B baixo).
- **Esforço:** estimativa grosseira, a confirmar com o código (B até uma semana, M algumas semanas, A mais que isso).

Ordem: valor primeiro, esforço como desempate.

| # | Oportunidade | Quem faz hoje | Valor | Esforço | Como caberia no Teo |
|---|---|---|---|---|---|
| 1 | **Vigia de resposta e fila única de "aguardando resposta"** (WhatsApp e e-mail) | Superhuman (Auto Reminders), Shortwave, Fyxer, alfred_, Howie | A | B | Já está em planejamento. Ferramentas `vigiar_resposta(contato, prazo)` e `aguardando_resposta()`, cobrindo mensagens e e-mails enviados. O aviso sai por regra quando a pessoa responde ou quando o prazo vence, e o agente redige a cobrança se o dono quiser. |
| 2 | **Brief antes do compromisso** | Granola (Briefs), Dex (Research), alfred_ (texto antes da reunião), Lindy | A | B | Regra lê a Agenda e, X minutos antes, manda no Telegram a ficha do contato, os assuntos em aberto e o último combinado, montados por modelo fixo. Mais a ferramenta `preparar_encontro(evento ou contato)` para o agente aprofundar. |
| 3 | **Mensagens que o dono deixou sem resposta** | Folk (Follow-up Assistant), Dex, Superhuman, Lindy | A | B | Generaliza o "o que ficou em aberto no fim do dia" com a ferramenta `sem_resposta_do_dono(dias, só_importantes)`. A regra avisa a partir de N horas para contatos importantes. O rascunho no tom do dono é feito pelo agente com a ficha, e o envio segue o fluxo de aprovação. |
| 4 | **Compromissos e itens de ação registrados pelo agente e cobrados por regra**, inclusive os de reunião | Fireflies (resumo e itens no WhatsApp), Otter, Bee, Granola | A | M | O Teo não precisa gravar reunião. A ferramenta `registrar_compromisso(contato, o_que, prazo, quem_deve)` deixa o agente gravar itens vindos de qualquer fonte: WhatsApp, e-mail, ou MCP do Granola e do Fireflies que o próprio agente já usa. A cobrança do Teo, que já existe, passa a valer para eles. Opcional: ler as transcrições do Meet que ficam no Drive. |
| 5 | **Receitas de tarefa agendada e gatilho por evento para o agente** | ChatGPT (tarefas por evento, só Gmail/Slack/GitHub), Claude (Cowork agendado), Gemini (Spark) | A | B (receitas) / M (webhook) | (a) Publicar no painel receitas prontas para o Claude e o ChatGPT, como "às 7h chame `novidades` e `pendencias` e me mande o resumo", que usam a proatividade que os grandes já têm. (b) O webhook planejado e as notificações do MCP deixam o agente reagir a mensagens do WhatsApp, coisa que nenhum gatilho dos grandes cobre hoje. |
| 6 | **Pessoas importantes** (furam o silêncio e o horário) | Poke (alerta de família e chefe), alfred_, OpenClaw (allowlist) | A | B | Já está em planejamento. Campo na ficha (importante, normal, silenciar). A regra de urgência usa o campo, e a ferramenta `definir_importancia(contato, nível)` deixa o agente propor a lista a partir do histórico. |
| 7 | **Escopos de OAuth separados: leitura, rascunho e envio** | Dex (tela de consentimento separa leitura de escrita), ChatGPT Pro (só leitura) | A (confiança) | B | Expor escopos `ler`, `rascunhar` e `enviar` no OAuth do MCP, e mostrar no painel o que cada agente conectado pode fazer. O ChatGPT Pro, que só lê, continua útil, e o envio fica sempre no fluxo de aprovação do Teo. |
| 8 | **Detecção de compromisso e de agenda na conversa** ("quinta 15h então") | Zapia (Radar acha conflitos), Howie, Poke, Gemini | M-A | M | O modelo leve, no fundo, marca frases de agendamento. A ferramenta `sugestoes_de_agenda()` lista os candidatos com conflitos, e o agente cria o evento com Meet só depois do sim do dono. |
| 9 | **Keep-in-touch por cadência e aniversários** | Dex, Mesh, Folk | M | B | Campo `cadencia` na ficha, com aniversário vindo do Google ou Microsoft Contatos. Aviso semanal por regra ("quem esfriou"), mais a ferramenta `quem_esfriou()` para o agente sugerir a abertura a partir do último assunto. |
| 10 | **Contexto unificado por contato** (WhatsApp, e-mail, Drive e agenda numa resposta) | Read.ai (Ask Read), Mem (Heads Up), Fyxer (`resolve_person`) | M | B | Ferramenta `contexto_de(contato)` que junta numa resposta a ficha, as últimas mensagens, os e-mails, os arquivos trocados e os próximos eventos. Reduz o número de chamadas do agente. |
| 11 | **Alerta de golpe e de "mudei de número"** | Zapia (Radar detecta golpes) | M-A no Brasil | M | Regra com o modelo leve: número novo dizendo ser contato conhecido, pedido urgente de dinheiro, link suspeito. Gera aviso ao dono e nunca uma resposta automática. Sem tocar em dado financeiro: é só o padrão da mensagem. |
| 12 | **Mudança na vida do contato** (novo número, emprego, cidade) | Mesh, Dex | B-M | M | Regra percebe troca de número, assinatura de e-mail nova ou status, e grava na ficha. Ferramenta `novidades_de_contatos()`. |
| 13 | **Portabilidade e saída limpa** | (lição do Mem e da Limitless) | M (venda) | B | Garantir e documentar a exportação completa (conversas, fichas, pendências) em formato aberto, e ter uma página pública "como sair do Teo". |
| 14 | **Privacidade como produto** | Lindy, Fyxer, alfred_ ("não treina"); processos contra Otter e Granola | M (venda) | B | Página LGPD clara: não treina com os dados, não guarda o áudio depois de transcrever, mensagem de terceiro é dado e nunca instrução, travas de envio. Os incidentes do OpenClaw (skills maliciosas, instâncias expostas) tornam isso argumento de venda. |
| 15 | **Relatório semanal de padrões** | Bee | B | B | Regra semanal: com quem mais falou, pendências que se repetem, prazos que atrasam. Ferramenta `padroes_da_semana()`. |
| 16 | **Outros mensageiros** (Instagram, Telegram pessoal, LinkedIn) | Beeper, OpenClaw (mais de 20 redes) | M | A | Fica para depois do WhatsApp estável. Cada canal vira mais uma fonte nas mesmas ferramentas. |
| 17 | **Voz e ligação** | Martin, Fireflies (agentes de voz) | B | A | Fora do foco. Registrado só como sinal de mercado. |

**Próxima etapa (fora do escopo):** Zapia organiza comprovantes e contas a vencer; Magie faz Pix no WhatsApp; Nora e Muse pagam com aprovação. Ficam para a etapa de finanças.

---

## 5. Riscos que a pesquisa levantou

1. **Banimento do número pessoal.** Os Termos do WhatsApp proíbem acesso por "meios automatizados ou não autorizados", sob pena de suspensão da conta ([Termos](https://www.whatsapp.com/legal/terms-of-service)). Para o Teo, perder o WhatsApp pessoal do dono é o pior cenário. Mitigações coerentes com o produto atual: perfil de leitura com pouco envio, envio só aprovado, teto por hora (já existe) e aviso claro do risco no onboarding.
2. **Licença do Evolution.** Desde a v2.4.0, o Evolution API exige ativação num servidor de licenciamento, senão devolve 503 ([Hora de Codar](https://horadecodar.com.br/evolution-api-vs-baileys-vs-venom/)). **Conferir se isso vale para o Evolution GO** (não verificado).
3. **A Meta como concorrente e dona da plataforma.**
   - A Meta AI ganha resumos de não lidas, tarefas recorrentes e resumo diário dentro do WhatsApp.
   - O Muse fala pelo WhatsApp nos EUA.
   - O Meta One cobra pela IA no Brasil desde 15/09/2026.

   É a ameaça mais direta ao resumo da manhã.
4. **Os avisos não devem depender da WhatsApp Business API.** Mandar aviso ao dono por um número-bot na API oficial cairia na política de jan/2026 (no Brasil, na tarifa de US$ 0,0625 por resposta). O Telegram e o painel, que o Teo já usa, evitam isso.
5. **Injeção por mensagem de terceiro.** Os incidentes do OpenClaw em 2026 mostram o risco ([The Hacker News](https://thehackernews.com/2026/02/openclaw-integrates-virustotal-scanning.html)). A regra do Teo, em que texto de terceiro é dado e nunca instrução, precisa valer também para o que o MCP devolve ao agente.

---

## 6. Fontes

Cada afirmação das fichas (seção 2) tem o link ao lado. Abaixo, a lista consolidada e sem repetição dos links consultados, por grupo. Data de consulta de todas: **28/11/2026**.

### Grupo A. WhatsApp e mensageiros

- https://startups.com.br/negocios/inteligencia-artificial/como-esta-a-zapia-depois-das-mudancas-nas-regras-do-whatsapp/
- https://impactotic.co/inteligencia-artificial/de-whatsapp-a-los-agentes-autonomos-la-reinvencion-de-zapia/
- https://startups.com.br/negocios/zapia-segue-no-whatsapp-e-critica-regras-da-meta-apos-intervencao-do-cade/
- https://www.zapia.com
- https://www.mobiletime.com.br/noticias/03/06/2025/zapia-conecta-whatsapp/
- https://mercadoeconsumo.com.br/05/01/2025/inovacao/zapia-amplia-recursos-do-whatsapp-com-agendamento-de-compromissos/
- https://zapia.com/blog/turn-your-whatsapp-into-a-productivity-machine?lang=en
- https://techradar.com/ai-platforms-assistants/meta-will-ban-rival-ai-chatbots-from-whatsapp
- https://www.folhape.com.br/economia/meta-lanca-assinaturas-de-instagram-whatsapp-e-facebook-no-brasi/512707/
- https://olhardigital.com.br/2026/07/24/inteligencia-artificial/meta-reinventa-seu-chatbot-de-ia-com-funcoes-de-agenda-pesquisa-e-planejamento/
- https://about.fb.com/br/news/2025/01/construindo-um-assistente-mais-inteligente-e-personalizado/
- https://tecnoblog.net/noticias/whatsapp-deve-ganhar-funcao-que-usa-a-meta-ai-para-te-enviar-lembretes/
- https://blog.whatsapp.com/catch-up-on-conversations-with-private-message-summaries
- https://www.gbnews.com/tech/whatsapp-testing-ai-summaries-unread-messages
- https://heise.de/-10460501
- https://olhardigital.com.br/2026/03/09/pro/meta-vai-cobrar-por-mensagens-enviadas-para-ias-no-whatsapp-entenda/
- https://openai.com/index/chatgpt-whatsapp-transition/
- https://wccftech.com/meta-strikes-out-openais-1-800-chatgpt-calls-messages-facility-on-whatsapp-to-go-poof/
- https://9to5mac.com/2025/10/22/meta-kicking-chatgpt-out-of-whatsapp-for-50m-users/
- https://techcrunch.com/2026/04/08/poke-makes-ai-agents-as-easy-as-sending-a-text/
- https://www.techwyse.com/?p=76542
- https://poke.com
- https://poke.com/faq
- https://poke.com/docs/developers/integrations/mcp-in-poke
- https://poke.com/privacy
- https://github.com/openclaw/openclaw
- https://www.datacamp.com/sv/tutorial/moltbot-clawdbot-tutorial
- https://maketecheasier.com/self-hosted-clawdbot-ai-assistant/
- https://docs.openclaw.ai/channels/whatsapp
- https://esecurityplanet.com/threats/hundreds-of-malicious-skills-found-in-openclaws-clawhub
- https://thehackernews.com/2026/02/openclaw-integrates-virustotal-scanning.html
- https://techcrunch.com/2025/07/16/beepers-all-in-one-messaging-app-relaunches-with-an-on-device-model-and-premium-upgrades/
- https://automattic.com/2025/07/16/new-beeper-announcement
- https://help.beeper.com/en_US/beeper-plus/ai-in-beeper-chats
- https://www.beeper.com/mcp
- https://www.trymartin.com
- https://www.trymartin.com/pricing
- https://www.eesel.ai/blog/martin-ai-review
- https://www.mobiletime.com.br/noticias/25/09/2026/luzia-hiperlocal-brasil/
- https://olhardigital.com.br/2024/05/22/internet-e-redes-sociais/chatbot-luzia-nao-esta-mais-disponivel-no-whatsapp-entenda-motivo/
- https://marketing4ecommerce.net/luzia-luziclaw/
- https://tecnoblog.net/noticias/criadores-da-luzia-lancam-assistente-de-organizacao-com-ia-no-whatsapp/
- https://www.abcdacomunicacao.com.br/startup-brasileira-lanca-nora-assistente-pessoal-de-ia-que-resolve-tarefas-pelo-whatsapp/
- https://noraai.co/
- https://startups.com.br/negocios/fintech/magie-capta-us-5-milhoes-e-cria-vertical-b2b-para-pagamentos-via-whatsapp/
- https://fastcompanybrasil.com/money/como-a-ia-mudou-o-pix-agora-tem-pagamento-por-audio-no-whatsapp/
- https://startups.com.br/negocios/inteligencia-artificial/com-o-caixa-reforcado-inner-ai-inicia-fase-4-0-e-leva-agente-para-o-whatsapp/
- https://aipure.ai/br/products/nusmark
- https://nusmark.com
- https://lobehub.com/en/mcp/jjhoow-fluxi
- https://n8n.io/workflows/8920
- https://www.business-standard.com/technology/tech-news/meta-bans-ai-chatbots-from-whatsapp-business-api-chatgpt-to-shut-down-jan-2026-125102200335_1.html
- https://gulfnews.com/technology/no-more-chatgpt-and-perplexity-on-whatsapp-meta-bans-major-ai-chatbots-from-2026-1.500316016
- https://techcrunch.com/2026/01/13/brazil-orders-meta-to-suspend-policy-banning-third-party-ai-chatbots-from-whatsapp
- https://www.cnnbrasil.com.br/economia/negocios/cade-mantem-medida-preventiva-que-obriga-meta-a-permitir-chatbots-de-ia-no-whatsapp/
- https://canaltech.com.br/mercado/whatsapp-libera-ia-de-terceiros-novamente-no-brasil-apos-nova-decisao-do-cade/
- https://www.tecmundo.com.br/mercado/412842-justica-federal-suspende-multa-de-r-250-mil-do-cade-contra-o-whatsapp.htm
- https://www.engadget.com/2191213/eu-orders-meta-to-stop-blocking-rival-ai-chatbots
- https://www.irishtimes.com/business/2026/06/09/eu-orders-meta-to-open-whatsapp-to-rival-ai-agents/
- https://techcrunch.com/2026/01/15/after-italy-whatsapp-excludes-brazil-from-rival-chatbot-ban
- https://www.whatsapp.com/legal/terms-of-service
- https://horadecodar.com.br/evolution-api-vs-api-oficial-whatsapp/
- https://whapi.cloud/blog/pt/how-to-avoid-whatsapp-ban-2026
- https://horadecodar.com.br/evolution-api-vs-baileys-vs-venom/
- https://www.darkreading.com/cyber-risk/malicious-openclaw-skills-clawhub-threaten-ai-supply-chain

### Grupo B. E-mail e agenda

- https://www.lindy.ai/pricing
- https://www.usemotion.com/pricing
- https://reclaim.ai/blog/dropbox-acquires-reclaim
- https://techcrunch.com/2024/08/22/dropbox-acquires-index-ventures-backed-ai-scheduling-tool-reclaim-ai
- https://grammarly.com/blog/company/announcing-company-rebrand-to-superhuman
- https://techcrunch.com/2025/10/29/grammarly-rebrands-to-superhuman-launches-a-new-ai-assistant/
- https://www.shortwave.com/pricing/
- https://www.fyxer.com/pricing
- https://www.trymartin.com/pricing
- https://toki.com/whatsapp-notice
- https://apps.apple.com/app/id6557056348
- https://thenextweb.com/news/google-labs-buys-howie-ai-scheduling-agent
- https://howie.com/
- https://www.thestack.technology/clockwises-team-joins-salesforce-sunsetting-platform-as-they-go/
- https://www.pulse.bot/ceo-pulse/news/clockwises-team-joins-salesforce-sunsetting-platform-as-they-go-0a371bee-5e75-4ed3-88e6-7ed0db628c5a/
- https://www.ema.ai/additional-blogs/addition-blogs/ai-tools-executive-assistants
- https://get-alfred.ai/pricing
- https://techcrunch.com/2026/07/24/why-cognition-bought-poke-ai-personality-is-becoming-a-competitive-advantage/
- https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform
- https://respond.io/blog/whatsapp-general-purpose-chatbots-ban
- https://techcrunch.com/2026/04/08/poke-makes-ai-agents-as-easy-as-sending-a-text/
- https://lindy.ai/llms.txt
- https://findstack.com/products/lindy/reviews
- https://rywalker.com/research/lindy
- https://www.lindy.ai/
- https://www.g2.com/products/lindy-lindy/reviews?page=3
- https://annikahelendi.substack.com/p/my-honest-lindy-ai-review-what-works
- https://gmelius.com/blog/lindy-ai-personal-assistant-review
- https://superhuman.com/plans/mail
- https://help.superhuman.com/hc/en-us/articles/46185486670733-Superhuman-Suite
- https://www.techradar.com/ai-platforms-assistants/grammarly-has-rebranded-as-superhuman-launching-a-new-ai-assistant-that-works-across-100-apps
- https://superhuman.com/mail/features/email-mcp
- https://help.superhuman.com/hc/en-us/articles/40144492186515
- https://trust.superhuman.com
- https://blog.superhuman.com/superhuman-soc-2-compliant-data-privacy/
- https://superhuman.com/legal/privacy-policy
- https://g2.com/products/superhuman/reviews?page=5
- https://techcrunch.com/2026/07/14/superhumans-new-auto-draft-feature-almost-makes-me-like-ai-replies/
- https://fast.io/resources/superhuman-ai-review-2026/
- https://www.fyxer.com/
- https://app.fyxer.com/mcp`
- https://support.fyxer.com/article/fyxer-mcp
- https://www.promptarmor.com/connectors/fyxer
- https://claude.com/marketplace/connectors/fyxer
- https://www.noota.io/en/fyxer-ai-review-alternatives
- https://www.trustpilot.com/review/fyxer.com?page=1
- https://www.eesel.ai/blog/fyxer-ai-reviews
- https://www.alkmist.com/fyxer-ai-review
- https://get-alfred.ai/
- https://www.usecarly.com/blog/alfred-ai/
- https://blog.saner.ai/alfred_-review/
- https://www.trymartin.com/
- https://www.eesel.ai/blog/martin-ai-review
- https://www.producthunt.com/products/martin/reviews
- https://knowtechie.com/martin-ai-personal-assistant
- https://pl.trustpilot.com/review/www.trymartin.com
- https://poke.com/
- https://rywalker.com/research/poke
- https://appleinsider.com/articles/26/06/04/first-ai-agent-for-messages-business-chat-approved-by-apple
- https://github.com/InteractionCo/mcp-server-template
- https://cryptobriefing.com/cognition-acquires-poke-ai-assistant/
- https://www.shortwave.com/docs/how-tos/using-mcp/
- https://shortwave.com/docs/guides/security
- https://reclaim.ai/pricing
- https://claude.com/marketplace/connectors/reclaim-ai
- https://pypi.org/project/reclaim-mcp-server/
- https://help.reclaim.ai/en/articles/6483885-is-reclaim-soc2-certified
- https://reclaim.ai/security
- https://help.reclaim.ai/en/articles/13178785-reclaim-ai-disclosure
- https://www.usecarly.com/blog/howie-alternatives/
- https://sacra.com/chat/h/f1a2d849-7724-4a46-95d3-7a856ee57e4a/
- https://www.usecarly.com/blog/howie-ai-review/

### Grupo C. Agentes gerais

- https://canaltech.com.br/apps/chatgpt-plus-fica-mais-barato-no-brasil-com-nova-cobranca-em-real/
- https://olhardigital.com.br/2025/10/30/internet-e-redes-sociais/chatgpt-lanca-plano-acessivel-no-brasil-cobra-em-real-e-fica-mais-barato/
- https://developers.openai.com/pt-BR/docs/pricing
- https://www.aa.com.tr/en/science-technology/openai-unveils-always-on-dots-agent-500-monthly-chatgpt-plan/4073095
- https://chatgpt.com/pt-BR/pricing/
- https://openai.com/index/introducing-dots/
- https://openai.com/index/chatgpt-whatsapp-transition/
- https://engadget.com/ai/chatgpt-in-whatsapp-will-stop-working-in-january-161335173.html
- https://www.business-standard.com/technology/tech-news/meta-bans-ai-chatbots-from-whatsapp-business-api-chatgpt-to-shut-down-jan-2026-125102200335_1.html
- https://help.openai.com/en/articles/10291617-tasks-in-chatgpt
- https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-connectors
- https://developers.openai.com/api/docs/guides/developer-mode
- https://alternativeto.net/news/2026/6/chatgpt-launches-new-scheduled-tasks-and-prepares-to-sunset-pulse/
- https://9to5mac.com/2026/06/17/openai-launches-scheduled-tasks-in-chatgpt-details-here/
- https://siliconangle.com/2026/09/29/openai-launches-dots-always-on-ai-agents-in-chatgpt-with-their-own-cloud-computers/
- https://claude.com/pricing
- https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp
- https://9to5mac.com/2026/03/02/free-claude-users-can-now-use-memory-and-import-context-from-rivals/
- https://www.macrumors.com/2026/03/02/anthropic-memory-import-tool/
- https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork
- https://claude.com/resources/articles/claude-in-chrome-generally-available
- https://www.anthropic.com/news/updates-to-our-consumer-terms
- https://www.techcrunch.com/2025/08/28/anthropic-users-face-a-new-choice-opt-out-or-share-your-data-for-ai-training/
- https://canaltech.com.br/apps/assinar-o-gemini-agora-esta-mais-barato-veja-quanto/
- https://tecnoblog.net/noticias/google-reduz-preco-de-ia-no-brasil-mas-continua-carissimo/
- https://blog.google/intl/pt-br/produtos/google-ai-plus-nosso-plano-de-assinatura-mais-acessivel-chega-ao-brasil/
- https://gemini.google/release-notes/?hl=en
- https://9to5google.com/2026/06/30/gemini-spark-apps-more/
- https://blog.google/innovation-and-ai/products/gemini-app/gemini-spark-updates-june-2026/
- https://support.google.com/gemini/answer/17171264
- https://www.techrepublic.com/article/news-gemini-spark-app-integrations/
- https://blog.google/innovation-and-ai/technology/developers-tools/expanding-managed-agents-gemini-api/
- https://support.google.com/gemini/answer/16316416?hl=en-GB
- https://blog.google/products/gemini/scheduled-actions-gemini-app/
- https://support.google.com/gemini/answer/16596215
- https://techcrunch.com/2026/05/19/google-introduces-gemini-spark-a-24-7-agentic-assistant-with-gmail-integration/
- https://tomsguide.com/ai/google-gemini/google-unveils-gemini-spark-a-24-7-personal-ai-agent-that-could-be-a-game-changer-for-agentic-ai
- https://www.microsoft.com/pt-br/microsoft-365-copilot/pricing/individuals
- https://support.microsoft.com/pt-BR/Microsoft-365-Copilot/about-microsoft-copilot-pro
- https://www.microsoft.com/pt-br/microsoft-365/business/with-copilot-plans-and-pricing
- https://canaltech.com.br/software/microsoft-365-premium-une-apps-do-office-e-ia-para-competir-com-o-google/
- https://support.microsoft.com/en-US/microsoft-copilot/connecting-microsoft-copilot-to-other-services
- https://blogs.windows.com/windows-insider/2025/10/09/copilot-on-windows-connectors-and-document-creation/
- https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/microsoft-copilot-connectors-update-october-2026/4572240
- https://learn.microsoft.com/en-us/microsoft-365-copilot/release-notes
- https://techcommunity.microsoft.com/t5/microsoft-365-copilot-blog/federated-copilot-connectors-bringing-real-time-enterprise-data/ba-p/4515993
- https://redmondmag.com/blogs/redmond-dispatch/2026/05/microsoft-introduces-federated-copilot-connectors.aspx
- https://www.microsoft.com/en-us/microsoft-copilot/blog/copilot-studio/introducing-model-context-protocol-mcp-in-copilot-studio-simplified-integration-with-ai-apps-and-agents/
- https://techcommunity.microsoft.com/blog/microsoft365copilotblog/connecting-an-agent-in-copilot-studio-to-an-mcp-server/4448362
- https://searchenginejournal.com/microsoft-updates-copilot-with-memory-search-connectors-more/559129
- https://mc.merill.net/message/MC1550533
- https://mc.merill.net/message/MC1302906
- https://techcommunity.microsoft.com/blog/outlook/copilot-in-outlook-new-agentic-experiences-for-email-and-calendar/4499798
- https://venturebeat.com/ai/microsoft-copilot-gets-12-big-updates-for-fall-including-new-ai-assistant
- https://www.microsoft.com/en-us/microsoft-copilot/blog/2025/10/23/human-centered-ai/
- https://www.eesel.ai/blog/perplexity-comet-pricing
- https://www.usecarly.com/blog/perplexity-pricing/
- https://www.engadget.com/perplexity-launches-an-ai-email-assistant-for-max-subscribers-195212382.html
- https://www.thurrott.com/a-i/327141/perplexity-max-subscription-adds-new-mail-assistant-for-gmail-and-outlook
- https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors
- https://conductor.com/docs/mcp/perplexity
- https://www.usecarly.com/blog/perplexity-mcp/
- https://testingcatalog.com/perplexity-adds-scheduled-tasks-feature-for-pro-and-enterprise-users
- https://techcrunch.com/2025/10/02/perplexitys-comet-ai-browser-now-free-max-users-get-new-background-assistant/
- https://beginnersinai.org/whats-new-perplexity-2026/
- https://venturebeat.com/ai/perplexitys-new-ai-agent-wants-to-replace-your-email-habits-for-usd200-per
- https://about.fb.com/news/2026/09/introducing-muse
- https://techcrunch.com/2026/09/08/meta-debuts-its-muse-ai-agent-will-consumers-trust-it/
- https://www.i-scoop.eu/meta-ai-active-memory/
- https://qz.com/meta-ai-daily-briefings-recurring-tasks-automation-072426
- https://www.uctoday.com/productivity-automation/meta-ai-automated-tasks-daily-briefings/
- https://www.eweek.com/news/meta-acquires-manus-2b/
- https://www.constellationr.com/insights/news/meta-hopes-accelerate-its-ai-agent-plans-manus-acquisition
- https://www.manus.im/blog/manus-agents-telegram
- https://www.testingcatalog.com/manus-ai-prepares-whatsapp-business-integration-for-its-agent/
- https://manus.im/features/connectors
- https://manus.im/docs/integrations/connectors.md
- https://manus.im/blog/product

### Grupo D. Memória, reuniões e CRM

- https://get.mem.ai/pricing
- https://zeli.app/story/50526537
- https://help.mem.ai/
- https://www.techcrunch.com/2025/12/05/meta-acquires-ai-device-startup-limitless/
- https://www.neowin.net/news/meta-acquires-ai-startup-limitless-ending-sales-of-its-popular-pendant-wearable
- https://limitless.ai/
- https://techcrunch.com/2025/07/22/amazon-acquires-bee-the-ai-wearable-that-records-everything-you-say/
- https://aboutamazon.com/news/devices/amazon-personal-ai-bee-frontier-bee-eclipse
- https://techcrunch.com/2026/10/15/amazons-bee-launches-two-new-personal-ai-devices-starting-at-75/
- https://me.sh/stories/mesh
- https://www.producthunt.com/p/clay/clay-is-now-mesh
- https://www.granola.ai/pricing
- https://mcpservers.org/remote-mcp-servers/granola
- https://docs.fireflies.ai/getting-started/mcp-configuration
- https://tldv.io/blog/meeting-mcp-servers/
- https://otter.ai/pricing
- https://claude.com/connectors/otter-ai
- https://www.eesel.ai/blog/read-ai-pricing
- https://www.read.ai/pricing
- https://docs.mem.ai/mcp/overview
- https://getdex.com/docs/ai/mcp-server
- https://folk.app/pricing
- https://lobehub.com/mcp/joshuayoes-folk-crm-mcp
- https://docs.rs/me-sh
- https://smithery.ai/server/clay-inc/clay-mcp
- https://www.granola.ai/blog/why-granola-doesnt-use-a-bot
- https://www.granola.ai/docs/changelog
- https://www.macrumors.com/2026/07/28/granola-launches-on-apple-watch/
- https://apps.apple.com/us/app/id6739429409
- https://www.granola.ai/updates/whats-new-2026-01-16
- https://docs.granola.ai/help-center/consent-security-privacy/security-privacy-data-faqs
- https://docs.granola.ai/help-center/consent-security-privacy/getting-consent
- https://btlaw.com/en/insights/alerts/2026/what-the-granola-class-action-means-for-companies-building-and-deploying-conversation-capture-tools
- https://storage.courtlistener.com/recap/gov.uscourts.cand.475308/gov.uscourts.cand.475308.1.0.pdf
- https://guide.fireflies.ai/articles/3734844560-learn-about-the-fi
- https://www.castmagic.io/blog/fireflies-pricing
- https://fireflies.ai/pricing
- https://guide.fireflies.ai/articles/8937818258-learn-about-fireflies-mobile-app
- https://tldv.io/blog/fireflies-review/
- https://guide.fireflies.ai/articles/5315069570-How+to+Integrate+WhatsApp+with+Fireflies
- https://fireflies.ai/integrations/collaboration/whatsapp
- https://fireflies.ai/mobile
- https://thenextweb.com/news/fireflies-voice-agents-job-screening-eu-ai-act-annex-iii-high-risk
- https://fireflies.ai/blog/fireflies-launches-live-assist-and-desktop-app/
- https://guide.fireflies.ai/articles/9606045468-fireflies-billing-terms
- https://otter.ai/blog/otter-can-now-pull-from-and-send-to-gmail
- https://otter.ai/blog/otter-mcp-your-meetings-now-power-every-tool-you-use
- https://www.itpro.com/technology/artificial-intelligence/otter-ai-wants-to-bring-agents-to-third-party-systems
- https://uctoday.com/productivity-automation/otter-ai-fails-to-dismiss-core-privacy-claims-in-u-s-court/
- https://www.npr.org/2025/08/15/g-s1-83087/otter-ai-transcription-class-action-lawsuit
- https://techcrunch.com/2026/02/26/read-ai-launches-an-email-based-digital-twin-to-help-you-with-schedules-and-answers/
- https://tecnoblog.net/noticias/read-ai-lanca-assistente-que-automatiza-e-mails-e-compromissos/
- https://read.ai/articles/search-copilot-revolutionizing-how-you-find-and-use-information
- https://www.geekwire.com/2026/read-ai-rolls-out-digital-twin-that-can-respond-to-work-emails-and-schedule-meetings/
- https://tldv.io/pt-br/
- https://tldv.io/pricing/
- https://www.getvoibe.com/resources/tldv-pricing/
- https://tldv.io/pt-br/integrations/apps/hubspot/
- https://tldv.io/es/features
- https://get.mem.ai/blog/mem-2-0
- https://alternativeto.net/news/2025/10/mem-2-0-relaunches-with-smarter-note-taking-tools-offline-support-and-a-new-agentic-chat
- https://www.producthunt.com/p/mem-2-0/mem-agent
- https://www.usecarly.com/blog/meta-limitless-acquisition/
- https://9to5mac.com/2025/12/05/rewind-limitless-meta-acquisition/
- https://sacra.com/research/why-meta-bought-limitless/
- https://geekwire.com/2026/amazons-new-ai-devices-can-listen-to-conversations-and-suggest-things-to-buy-if-you-opt-in
- https://me.sh/pricing
- https://getdex.com/pricing/
- https://getdex.com/docs/integrationsandfeatures/syncfeatures/sync-whatsapp
- https://techyorker.com/products/dex/
- https://folk.app/whatsapp
- https://www.breakcold.com/fr/alternatives/folk-crm

### Seção 5 (riscos)

- https://www.whatsapp.com/legal/terms-of-service
- https://horadecodar.com.br/evolution-api-vs-baileys-vs-venom/
- https://thehackernews.com/2026/02/openclaw-integrates-virustotal-scanning.html
