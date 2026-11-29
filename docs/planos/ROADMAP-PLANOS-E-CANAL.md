# Roadmap: planos do Teo, grupo "🤖 Teo" e cérebro próprio

Conversa do Lucas de 29/11/2026. Junta o que foi decidido, o que já está no ar e o que falta, na
ordem de construir. Complementa o `PLANO-PRODUTO-MULTI-TENANT.md`; o que estiver aqui vale sobre
ele no que se contradisserem.

Legenda: ✅ feito e no ar · 🔨 a construir · ❓ decisão em aberto (do Lucas) · ⚠️ risco

---

## 0. Onde estamos (feito em 28 e 29/11/2026)

| Versão | O que entrou |
|---|---|
| f29–f30 | Google sem Gmail e com `drive.file`; e-mail por encaminhamento (Resend); verificação do Google **enviada, em análise** |
| f31 | Cobrança ligada (Asaas): cadastro aberto, `CADASTRO_PERMITIDO` vira lista de convidados isentos |
| f32 | Aba **Teo → Assinantes** no admin do KoreOS (PR 12 do KoreOSadmin, mergeado) |
| f33 | Checkout dentro do Teo igual ao do KoreOS: cartão transparente, Pix e boleto em modal; cancelar em modal |
| f34 | Onboarding em passos; Começar e Conexões se atualizam sozinhas |
| f35 | **Conectar** vira item próprio do menu, com o que falta no topo |
| f36 | Várias contas do Google e da Microsoft; Outlook lido direto (sem encaminhar); telas com logos e cards |
| f37 | **Como o Teo fala com você** (tom, tamanho, emojis, foco, "sobre você") no onboarding e em Ajustes |
| f38 | Ditado com o microfone do assistente do KoreOS (grava, transcreve na OpenAI, Whisper de reserva) |
| f39–f46 | Frota de números e grupo do Teo; franquia de perguntas no Solo; espelho grupo e Telegram; leitura de .ics, Word, Excel e demais arquivos |
| f47 | **Planos na cobrança**: Solo R$ 39, Completo R$ 139 e Duo "em breve"; anual a 10 mensais (2 meses grátis); troca de plano; Completo com cérebro do Teo (30 perguntas/dia, leve com repasse ao forte) e agente opcional no onboarding |

Regras que seguem valendo: tudo bem visual (ícones, figuras, cards, tokens do KoreOS); envio a
contato só por `executarEnvio`; sem disparo em massa; sem Gmail nem Drive inteiro no Google.

---

## 1. Os três planos

| | **Solo** | **Duo** | **Completo** |
|---|---|---|---|
| Preço | R$ 39/mês | R$ 69/mês | R$ 139/mês (❓ valor final) |
| WhatsApp | 1 número | 2 números (empresa e pessoal) | 2 números |
| Número extra | +R$ 29 | +R$ 29 | +R$ 29 |
| Cérebro | o agente da pessoa (Claude, ChatGPT) pelo MCP | o agente da pessoa pelo MCP | **do Teo** (API da Anthropic), com franquia; o MCP continua |
| Conversa | no agente | no agente | **no grupo "🤖 Teo"** no WhatsApp, por texto ou áudio |
| Para quem | já usa IA | separa empresa e pessoal | não usa IA nenhuma, ou quer a IA direto no WhatsApp |

Avisos pelo grupo "🤖 Teo" valem para **todos** os planos (seção 2).

### Custos por cliente (base dos preços)

| Item | Valor | De onde veio |
|---|---|---|
| Servidor por número de WhatsApp | R$ 2 a 4/mês | ~135 MB por processo; KVM 2 renovada (R$ 89/mês) comporta ~45 números |
| IA de fundo (ler conversas, fichas) | R$ 5 a 15/mês | consumo real: US$ 0,15 em 2 dias (Lucas), US$ 0,30 no 1º dia (Toshio) |
| Cérebro do plano Completo | R$ 40 a 60/mês | 30 perguntas/dia, Haiku 5.5 no dia a dia e Sonnet 5.5 nas difíceis, com cache |
| Cérebro só com Sonnet 5.5 | ~R$ 165/mês | por isso o modelo misto e a franquia |
| Ditado (transcrição OpenAI) | ~R$ 0,02 por minuto falado | gpt-4o-mini-transcribe, 1,6 s por frase |
| Chip de número da frota | R$ 15 a 25 cada | um por número da frota |

### Servidor (Hostinger)

| Plano | Memória / CPU | 1º ano | Renovação por ano | Números que cabem |
|---|---|---|---|---|
| KVM 1 (atual) | 4 GB / 1 | R$ 396 | R$ 816 | ~15 |
| KVM 2 | 8 GB / 2 | R$ 600 | R$ 1.068 | ~45 |
| KVM 4 | 16 GB / 4 | R$ 840 | R$ 1.920 | ~100 |

⚠️ A KVM 1 dobra na renovação e fica quase no preço da KVM 2: migrar para a KVM 2 na renovação.

---

## 2. Fase 1 — Grupo "🤖 Teo" e número do Teo (canal de todos os planos)

**Por quê:** o WhatsApp não notifica mensagem da própria conta. Com um número do Teo dentro de um
grupo da pessoa, respostas e avisos tocam notificação, sem depender de Telegram nem do site.

**Fluxo (decidido com o Lucas):**
1. A pessoa conecta o WhatsApp dela no Teo.
2. **O número dela** cria o grupo "🤖 Teo" já com o número do Teo, e promove o Teo a admin.
3. **O número dela** manda a primeira mensagem ("Oi, Teo!"): a iniciativa é toda da pessoa.
4. O Teo responde pelo número dele, se apresenta e manda o próprio contato ("toque para salvar").
5. A tela de boas-vindas pede para fixar o grupo, com figura de onde tocar.
6. Daí em diante, avisos (resposta esperada, pessoa importante, golpe, reunião) saem por esse grupo.
7. A pessoa pode pôr mais gente no grupo (funcionário, assistente pessoal).

**O que o Evolution GO faz e não faz (conferido no código em 29/11/2026):**
- ✅ criar grupo com participantes (`POST /group/create`), promover admin (`POST /group/participant`, ação `promote`; há bug conhecido na resposta: testar), nome e foto do perfil do número do Teo (`/user/profileName`, `/user/profilePicture`).
- ❌ salvar contato na agenda (não há rota nem builder no whatsmeow): o Teo manda o contato no grupo e a pessoa salva com um toque.
- ❌ fixar conversa (`/chat/pin` marcado "not working" no código): a pessoa fixa à mão.

**A construir:**
- 🔨 Tabela de números da frota (no produto) e ligação cliente → número do Teo → grupo.
- 🔨 Criar o grupo automaticamente ao conectar o WhatsApp (e para quem já está conectado).
- 🔨 O processo de cada pessoa manda avisos e respostas pelo número do Teo (não mais pelo chat consigo mesmo); os outros canais (Telegram, notificação do site) ficam como reserva.
- 🔨 Perfil do número do Teo: nome "Teo · KoreOS" e foto.
- 🔨 **Painel da frota na aba Teo do admin do KoreOS:** conectar número novo (QR ou código), clientes por número, mensagens por dia, saúde (conectado, caiu, sinal de restrição), remanejar clientes.
- 🔨 Limites por número: aquecimento (número novo atende poucos e cresce), teto de mensagens por hora, nada de mensagem igual em massa.
- 🔨 Plano B automático: número caiu → aviso pelo Telegram ou site → grupos passam para outro número da frota.
- 🔨 Tela de boas-vindas do grupo (visual): o que é, como salvar o contato, como fixar.

**Decisões em aberto:**
- ❓ **Frota desde o começo** (cada número com 30 a 40 clientes) **ou um número só** para começar. ⚠️ Com um só, um bloqueio derruba todos os clientes ao mesmo tempo.
- ❓ **Outros membros do grupo:** membros consultam e ações pedem o ok da dona no grupo (recomendado) · só a dona fala com o Teo · a dona escolhe por pessoa.

⚠️ **Risco:** o número do Teo usa conexão não oficial. O que protege: iniciativa sempre da pessoa,
poucos clientes por número, limites, mensagens escritas pela IA (nunca iguais), troca automática.

---

## 3. Fase 2 — Plano Duo (dois WhatsApps, perfis cruzados)

- 🔨 Banco: uma conta passa a ter vários assistentes (hoje `assistentes.user_id` é único).
- 🔨 Onboarding do segundo número ("WhatsApp da empresa"), cada um com nome de perfil.
- 🔨 Cada perfil com memória, tom ("Como o Teo fala"), horário de silêncio e regras próprios.
- 🔨 Cruzamento: a mesma pessoa nos dois números vira uma só; o agente enxerga os dois (as ferramentas do MCP ganham o perfil); avisos dos dois no mesmo grupo "🤖 Teo", marcados com o perfil.
- 🔨 Seletor de perfil nas telas (visual, com cor por perfil).
- 🔨 Cobrança: plano na assinatura (Solo, Duo, Completo) e número extra; checkout por plano; aba Teo do admin mostra o plano.
- ❓ Preço final do Duo e do número extra.

---

## 4. Fase 3 — Plano Completo (cérebro do Teo, sem agente)

**Por quê:** para quem não usa IA nenhuma, ou quer a IA direto no WhatsApp. Sai mais barato que
R$ 39 + Claude Pro (~R$ 110) e sem configurar nada.

**Boa parte já existe:** o assistente original tinha cérebro no servidor (`controle.ts`, chat com
ferramentas e travas de envio), desligado no produto em 28/11/2026. A decisão "o cérebro é o agente
da pessoa" continua para Solo e Duo; no Completo, o cérebro é a API paga pelo KoreOS (permitido; o
que os termos proíbem é usar a assinatura Claude de alguém no servidor).

- 🔨 Ligar o cérebro do servidor para quem é do plano Completo, conversando no grupo "🤖 Teo".
- 🔨 Modelo misto: Haiku 5.5 no dia a dia, Sonnet 5.5 quando a pergunta pede; cache de prompt.
- 🔨 Áudio no grupo: transcrição (OpenAI, Whisper de reserva) e resposta.
- 🔨 Franquia de uso: barra de consumo na tela (como a do assistente do KoreOS) e teto diário (`IA_TETO_DIARIO_USD` já existe).
- 🔨 Onboarding sem o passo do agente; "Como o Teo fala com você" vale para o cérebro do Teo também.
- 🔨 Mesmas travas de sempre: envio a contato só com o ok, sem disparo em massa, mensagem de terceiro nunca é ordem.
- ❓ Preço final (proposta R$ 139) e tamanho da franquia.

---

## 5. Fase 4 — Número oficial (API do WhatsApp da Meta)

- 🔨 Verificar a empresa na Meta e aprovar o nome "Teo" (leva semanas: abrir cedo).
- 🔨 Trocar o número da frota pelo oficial sem mudar nada para o cliente (o grupo continua; muda quem responde).
- Custos: conversa que a pessoa começa é grátis por 24 h; aviso fora da janela usa modelo aprovado e custa centavos.
- Fim do risco de bloqueio do canal.

---

## 6. Pendências de antes (não esquecer)

- Verificação do Google em análise: responder se o Google pedir ajuste ou conta de teste.
- Provas que dependem do Lucas: falar no ditado de verdade; primeira cobrança real no Asaas; segunda conta real do Google ou da Microsoft; ver a aba Teo do admin logado.
- Outlook lido direto: confirmar no primeiro e-mail que chegar.
- ChatGPT: conferir o passo a passo do conector numa conta Plus.
- Evolution 0.7.3 no KoreOS: branch `infra/evolution-073` sem push; testar pareamento de número novo.
- Tirar o bot pessoal antigo do assistente do Lucas; validação real dos avisos e do pós-reunião.
- Infra: migrar para a KVM 2 na renovação.

## 7. Ordem sugerida

1. Fase 1 (grupo e número do Teo): resolve a notificação de todos e é a base do Completo.
2. Cobrança por plano (parte da Fase 2), para vender Duo e Completo.
3. Fase 3 (Completo): o maior diferencial para o público que não usa IA.
4. Fase 2 completa (Duo com perfis cruzados).
5. Fase 4 (número oficial), com a verificação da Meta aberta já no começo da Fase 1.
