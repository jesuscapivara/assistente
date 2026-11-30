# Estudo C-Level: go-to-market e plano de lançamento do KoreOS Teo

*c-level-squad (Xquads) · 30/11/2026 · chefe: Vision Chief, com CMO Architect (mercado, posicionamento, canais), COO Orchestrator (capacidade, suporte, portões) e CAIO Architect (custo de IA, risco do canal e das integrações). Task seguida: `plan-go-to-market`, sem elicitação: onde faltou dado, está marcado **(premissa)**; número que não veio das fontes está marcado **(est.)**.*

Fontes lidas: `docs/planos/PLANO-PRODUTO-MULTI-TENANT.md`, `docs/planos/ROADMAP-PLANOS-E-CANAL.md`, `docs/planos/PLANO-NICHOS.md`, `docs/pesquisa/PESQUISA-MERCADO-ASSISTENTES.md`, o site (`apps/web/src/app/(site)/page.tsx`, termos, reembolso), o cadastro e o indique e ganhe (`apps/api/src/indicacao.ts`).

Não reaberto: nome e endereço, mascote, Solo R$ 39, Duo R$ 69, anual = 10 mensais, nunca disparo em massa nem envio sem ok, sem Gmail nem Drive inteiro, ordem dos nichos (Advocacia em fev/2027, depois A&E, depois Psicologia), tudo visual.

---

## 1. Resposta curta (Vision Chief)

| Pergunta | Resposta |
|---|---|
| 🎯 **Para quem primeiro?** | **Base do KoreOS e rede do Lucas, agora**, em turmas de fundadores com o Teo genérico. **Advocacia em 22/02/2027**, como primeiro lançamento de nicho (decidido). **Público geral só em abril/2027**, e só se os portões fecharem. |
| 🚪 **Formato** | **Beta fechado pago ("Fundadores")** com vagas por turma, limitadas pela capacidade real do servidor e do suporte. O cadastro continua aberto, mas, quando as vagas da turma acabam, vira **lista de espera** sozinho. Nada de lançamento aberto antes de medir ativação, custo e banimento. |
| 📅 **Quando** | Prontidão 30/11 a 11/12 · Fundadores 14/12 a 31/01 (3 turmas) · Advocacia 22/02 · Aberto 05/04/2027 |
| 📣 **Canais** | 1) base do KoreOS (contato 1:1 e e-mail aos clientes), 2) LinkedIn do Lucas e a página do KoreOS, 3) indique e ganhe (já existe). Anúncio pago só depois de medir o LTV, com teto de CAC. |
| 💰 **CAC aceitável** | Solo: **até R$ 90**. Completo: **até R$ 300**. Anual: pode pagar até 1 anuidade de margem. (Conta na seção 5.) |
| ⛔ **O que trava a abertura** | VM de 1 vCPU (~15 números), frota com um número só, runbook de banimento, verificação do Google, suporte que depende só do Lucas. |

---

## 2. Achados, por gravidade

🔴 alta: bloqueia a fase ou pode derrubar clientes · 🟡 média: corrói margem ou ativação · 🟢 baixa: ajuste.

| # | Achado | Grav. | Evidência | O que fazer |
|---|---|---|---|---|
| A1 | **A VM atual comporta ~15 números**, e cada número da frota também é um processo. Com o Lucas, o Toshio e os números da frota, sobram **poucas vagas (premissa: ~8 a 10)**. Abrir para o público agora estoura a máquina, e o Academy (LearnHouse) divide a mesma VM | 🔴 | Roadmap §1: KVM 1, 4 GB/1 vCPU, ~15 números; plano §0 D3 | Contratar a **KVM 2 já** (R$ 600 no 1º ano, ~45 números), sem esperar a renovação; tirar o Academy da VM do produto ou limitar a memória dele; alarme a 80% (36 números) para pedir a KVM 4 |
| A2 | **Um número só na frota = ponto único de falha.** Um bloqueio derruba o canal de avisos de todos os clientes ao mesmo tempo | 🔴 | Roadmap §2, decisão em aberto; CLAUDE.md (frota) | **Frota desde o começo**: no mínimo 2 números aquecidos (1 ativo + 1 reserva), teto de 30 clientes por número, plano B automático para o Telegram e o site |
| A3 | **Banimento do número pessoal do cliente** é o pior cenário do produto, e ainda não há runbook | 🔴 | Pesquisa §5.1; PLANO-NICHOS Fase 0 pede o runbook | Runbook escrito antes da turma 1 (seção 7): o que o Teo detecta, o que o cliente faz, o que o Lucas responde, exportação |
| A4 | **Suporte só do Lucas**, que também toca o KoreOS e outras frentes. Cada cliente novo tem onboarding com WhatsApp, agente MCP, Google ou Microsoft e grupo 🤖 Teo | 🔴 | Briefing; onboarding em passos (f34, f35) | Turmas de 10, onboarding em grupo ao vivo (1 h por turma), central de ajuda com figuras, respostas prontas, tela de saúde da conexão. Teto: **0,5 chamado por cliente por semana** antes do aberto |
| A5 | **Verificação do Google em análise.** Até aprovar, quem liga o Google vê o aviso de "app não verificado" e há um limite de usuários para escopo sensível (agenda) **(premissa: 100 usuários, conferir no console)** | 🟡 | Roadmap §0 f29–f30 e §6 | Google como passo opcional no onboarding até a aprovação; tela explicando o aviso com figura; Microsoft como alternativa. Abrir o público só com a verificação aprovada |
| A6 | **O cadastro já está aberto e cobrando**, e o site diz que é beta. Sem limite de vagas, o crescimento orgânico entra sem controle de capacidade | 🟡 | f31; comentário no topo de `page.tsx` | Limite de vagas por turma no produto; acabou, o cadastro vira lista de espera com a profissão marcada (serve de fila da Advocacia) |
| A7 | **O plano Completo é o mais rentável por cliente, mas o custo do cérebro ainda não foi medido com uso real** (R$ 40 a 60 é estimativa do roadmap) | 🟡 | Roadmap §1, custos | Manter **R$ 139** no lançamento (fica abaixo de Solo + Claude Pro, ~R$ 149). Medir o P90 do custo nos fundadores. Se passar de R$ 70/mês, subir para R$ 149 ou reduzir a franquia antes do aberto |
| A8 | **A ativação depende de o cliente ter e ligar um agente MCP** (Solo e Duo). O ChatGPT só garante escrita no Business; no Pro, só leitura. O Gemini quase não serve | 🟡 | Pesquisa §0.5 | Mensagem: "funciona melhor com Claude (até no grátis)". Quem não usa IA vai para o Completo. Medir ativação por agente |
| A9 | **Primeira cobrança real no Asaas ainda não foi provada** | 🟡 | Roadmap §6 | Primeiro fundador pagante como prova; conferir estorno da garantia de 7 dias |
| A10 | **Risco do vizinho KoreOS:** o backend do KoreOS tratava `teo.koreos.pro` como escritório confiável (CORS com credenciais) | 🟡 | Plano §6 | **Conferir se foi corrigido** em `koreosPlatformSubdomains.js` antes de divulgar o endereço |
| A11 | Busca do nome no INPI (classes 9 e 42) pendente; existe um bot "Teo" da Teros | 🟢 | Plano §0 D1 | Fazer a busca antes de investir em mídia paga |
| A12 | **A verificação da Meta (número oficial)** leva semanas e é o fim do risco do canal de avisos | 🟢 agora, 🔴 na escala | Roadmap §5 | Abrir o pedido já em dezembro, mesmo que a troca só aconteça em 2027 |
| A13 | **A Meta AI ganha resumo de não lidas dentro do WhatsApp** e o Meta One cobra IA no Brasil desde 15/09/2026: o "resumo da manhã" sozinho deixa de ser motivo de compra | 🟢 | Pesquisa, notas de mercado 9 e §5.3 | Vender o que a Meta não faz: **quem está esperando resposta sua, o que foi prometido, avisos que nascem da conversa e o seu agente como cérebro** |
| A14 | **O indique e ganhe já existe** (30 dias grátis para o indicado, 1 mês para quem indicou depois da garantia) | 🟢 (força) | `apps/api/src/indicacao.ts` | Usar como canal 3 desde a turma 1 |

---

## 3. Mercado e posicionamento (CMO Architect)

### 3.1 Tamanho (só números da pesquisa; o resto é est.)

| Camada | Número | Fonte |
|---|---|---|
| TAM (nichos já mapeados) | Advocacia ~1,5 mi inscritos · Arquitetos 167 a 212 mil · Psicólogos 616.817 inscritos · Contabilidade 528.627 profissionais · Corretores ~650 mil | PLANO-NICHOS §3 (via pesquisa) |
| SAM (quem usa WhatsApp pessoal para trabalhar, é autônomo ou escritório de 1 a 5 e paga software) | não pesquisado · ordem de **centenas de milhares** (est.) | (est.) |
| SOM 12 meses | **250 assinantes pagantes até 31/12/2027 (est.)**, ~R$ 12 a 15 mil de receita recorrente mensal (est.), limitado mais pela capacidade de suporte do que pela demanda | (est.) |
| Por que agora | A Meta barrou o "contato-bot" de IA na API Business (15/01/2026) e cobra R$ 0,33 por resposta no Brasil; o MCP virou padrão no Claude e no ChatGPT; ninguém lê o WhatsApp pessoal com o agente do próprio usuário como cérebro | Pesquisa §0 e notas de mercado |

### 3.2 Concorrência e lacuna

- **Direto (lê o WhatsApp pessoal):** OpenClaw (auto-hospedado), Beeper (MCP local, sem nuvem nem aviso), Dex (5 mensagens por contato). Nenhum na nuvem, em português, com aviso proativo.
- **Indireto (assistente no WhatsApp):** Zapia (Radar, cérebro fechado, US$ 10), Meta AI (grátis), Luzia, Nora (por convite, 5 convites por usuário).
- **Alternativa de hoje:** fixar conversa, marcar como não lida, anotar no papel, secretária.

**Blue Ocean (eliminar, reduzir, aumentar, criar):**
- **Eliminar:** cérebro próprio obrigatório (Solo/Duo usam o agente da pessoa), disparo, contato-bot na API Business.
- **Reduzir:** telas de gestão (o Teo não é ERP), configuração.
- **Aumentar:** travas (nada sai sem o ok), privacidade (não treina, arquivo no Drive do dono), português e WhatsApp pessoal.
- **Criar:** "quem está esperando resposta sua", cobrança do que foi prometido, grupo 🤖 Teo como canal de avisos, a memória do WhatsApp servida ao agente que a pessoa já paga.

### 3.3 Posicionamento

> **Para** o profissional que trabalha pelo WhatsApp pessoal e perde o fio entre cliente, promessa e prazo, **o KoreOS Teo é** a memória do WhatsApp para o seu agente de IA: lembra quem espera resposta sua, cobra o que te prometeram e avisa no grupo 🤖 Teo o que importa. **Diferente** da Meta AI e dos bots de WhatsApp, ele lê as conversas que você já tem e **nada sai sem o seu ok**.

| Nível | Texto |
|---|---|
| 10 s | "O WhatsApp não tem memória. O Teo tem." |
| 30 s | "O Teo lê o seu WhatsApp, agenda e e-mail, sabe quem é quem e o que ficou combinado, te avisa no grupo 🤖 Teo quem está esperando resposta e rascunha a resposta no seu tom. Você aprova. R$ 39 por mês." |
| 2 min | Demo visual: a pergunta "quem tá esperando resposta minha?" respondida no Claude, o aviso "o Bruno respondeu" no grupo, o rascunho para a Carla aprovado com um toque |
| Provas | Lucas usa todo dia; o Fólio roda em produção com um advogado; 7 dias de garantia; não treina com os dados; mensagem igual para muita gente é recusada |

**Mensagem por público (mesma promessa, exemplo diferente):**
- Base do KoreOS (A&E): "o cliente aprovou a planta pelo WhatsApp na terça; o Teo lembra e te avisa".
- Advocacia: "o cliente perguntou do processo três vezes; o Teo te mostra quem está esperando e o agente rascunha a resposta" (sem prometer prazo; o Teo nunca calcula prazo legal).
- Quem não usa IA: Completo, "fale com o Teo no WhatsApp, por texto ou áudio".

---

## 4. Para quem lançar primeiro (público geral × nicho × base do KoreOS)

| Critério | 🟦 Base do KoreOS + rede do Lucas | ⚖️ Nicho Advocacia | 🌐 Público geral |
|---|---|---|---|
| Confiança no Lucas | 🟢 alta, já são clientes ou contatos | 🟡 via Douglas (Fólio) | 🔴 nenhuma |
| CAC | 🟢 perto de zero | 🟡 baixo, via indicação e comunidade | 🔴 mídia paga sem LTV medido |
| Produto pronto para eles | 🟢 Teo genérico serve | 🟡 o perfil sai em fev/2027 | 🟢 Teo genérico |
| Carga de suporte | 🟢 dá para fazer 1:1 | 🟡 | 🔴 não escala com o Lucas sozinho |
| Aprendizado | 🟢 ativação, custo real, banimento | 🟢 valida o perfil e a retenção | 🟡 ruído |
| Risco de reputação | 🟢 contido | 🟡 sigilo profissional | 🔴 um banimento público vira notícia |

**Decisão recomendada:**
1. **Agora (dez/jan): fundadores da base do KoreOS e da rede do Lucas**, com o Teo genérico. Isso não antecipa o perfil de A&E (continua na Fase 2 do PLANO-NICHOS); só usa a base mais quente para provar ativação, custo e canal. De quebra, as conversas com esses fundadores já contam como as 5 entrevistas de descoberta de A&E.
2. **22/02/2027: Advocacia**, como decidido, com o Douglas de referência e a lista de espera de advogados montada desde janeiro.
3. **05/04/2027: público geral**, só com os portões da seção 8 fechados.

---

## 5. Conta por cliente e CAC (CAIO + CMO)

Custos do roadmap §1. Taxa do Asaas **(premissa: R$ 1 a 3 por cobrança, conferir o contrato)**. Fatia do chip da frota: R$ 15 a 25 por número dividido por 30 clientes, ~R$ 0,50.

| | Solo R$ 39 | Duo R$ 69 | Completo R$ 139 |
|---|---|---|---|
| Servidor | R$ 2 a 4 | R$ 4 a 8 | R$ 4 a 8 |
| IA de fundo | R$ 5 a 15 | R$ 10 a 30 (est.) | R$ 10 a 30 (est.) |
| Cérebro do Teo | n/a | n/a | R$ 40 a 60 |
| Chip da frota + Asaas | ~R$ 2 a 4 | ~R$ 2 a 4 | ~R$ 2 a 4 |
| **Custo variável** | **R$ 9 a 23** | **R$ 16 a 42** | **R$ 56 a 102** |
| **Margem (ponto médio)** | **~R$ 23 (59%)** | **~R$ 40 (58%)** | **~R$ 60 (43%)** |

| | Solo | Completo | Premissa |
|---|---|---|---|
| Churn mensal | 8% (aberto) · 5% (fundadores) | 8% | (est.) |
| Vida média | 12,5 meses | 12,5 meses | 1 / churn |
| LTV (margem × vida) | ~R$ 290 | ~R$ 750 | |
| **CAC máximo (LTV/CAC ≥ 3 e retorno em até 4 meses)** | **R$ 90** | **R$ 240 a 300** | |
| Com o pacote Profissão (+R$ 29, proposta do PLANO-NICHOS, não decidido) | margem ~R$ 50, CAC até ~R$ 200 | incluído | (proposta) |

**Leituras:**
- No Solo, anúncio pago só fecha a conta com CAC abaixo de R$ 90, o que é difícil para um produto que pede WhatsApp + agente (est.). **Canal do Solo é orgânico e indicação.**
- O indique e ganhe custa ~R$ 10 a 20 por indicado (30 dias de servidor e IA de fundo, est.) mais 1 mês de receita para quem indicou: **CAC efetivo de ~R$ 50 a 60 (est.)**, dentro do teto.
- **Empurrar o anual:** 10 mensais à vista pagam o CAC no dia 1 e cortam o churn do primeiro ano.
- Fixos: KVM 2 a R$ 50/mês no 1º ano (R$ 89/mês na renovação). **Equilíbrio dos fixos com 3 assinantes Solo** (est.); o gargalo não é dinheiro, é capacidade e suporte.

**Cenários até 30/06/2027 (est.):**

| | Pessimista | Base | Otimista |
|---|---|---|---|
| Pagantes | 40 | 100 | 180 |
| Mix | 85% Solo | 70% Solo, 20% Completo, 10% Duo | 60% Solo, 30% Completo, 10% Duo |
| Receita recorrente mensal | ~R$ 2 mil | ~R$ 6 mil | ~R$ 12 mil |
| Gatilho | churn > 10% ou 1 banimento de cliente | | precisa da KVM 4 em maio |

---

## 6. Canais (bullseye resumido)

**Anel externo considerado:** base do KoreOS, LinkedIn do Lucas, página do KoreOS, indicação, Douglas e Fólio, comunidades de advogados, OAB e subseções, eventos de A&E, YouTube, Instagram, Google Ads, Meta Ads, SEO e conteúdo, parcerias com contadores, Product Hunt, imprensa de startup, programas de parceiros do Claude, grupos de WhatsApp (descartado: seria disparo).

| # | Canal central | Estratégia | Tática | Orçamento | Meta |
|---|---|---|---|---|---|
| 1 | 🟦 **Base do KoreOS** | Fundadores vindos de quem já confia no Lucas | Lista de 40 clientes ativos do KoreOS (premissa: a base tem ao menos isso) priorizados por uso do WhatsApp; convite pessoal do Lucas, 1 a 1, e um e-mail de novidade aos clientes (comunicação de produto, não WhatsApp em massa); card no próprio KoreOS "conheça o Teo" | R$ 0 | 15 fundadores pagantes até 31/01 |
| 2 | 💼 **LinkedIn do Lucas + página do KoreOS** | Construir em público, com o visual do Teo | 2 posts por semana: bastidor ("o que o Teo me avisou hoje"), demo em vídeo curto do grupo 🤖 Teo, o limão Kore, a regra "nada sai sem o seu ok". A partir de 25/01, série para advogados com o Douglas | R$ 0 a 300/mês para impulsionar o melhor post (est.) | 300 pessoas na lista de espera até 22/02 (est.) |
| 3 | 🎁 **Indique e ganhe** (já no código) | Cada fundador traz 1 | Link de convite visível na tela inicial depois da primeira semana de uso; lembrete no grupo 🤖 Teo quando o cliente tiver um "momento uau" (resposta vigiada que chegou) | custo embutido | 30% dos novos vindos por indicação no aberto |

**Advocacia (Fase 2):** Douglas como caso real (com o aceite dele), conteúdo sobre o recesso e a volta do expediente, 1 live com ele, convite à lista de espera de advogados. Sem promessa de prazo e sem nada promocional para quem nunca escreveu (Provimento 205/2021 vale para os advogados, e o Teo não dispara).

**Pago:** só a partir do aberto, com teto de **R$ 1.500 no 1º mês** (est.), pausado se o CAC passar de R$ 90 no Solo ou R$ 250 no Completo.

---

## 7. Plano em fases, com datas

```
30/11 ─ Fase 0 Prontidão ─ 11/12 ─ Fase 1 Fundadores (3 turmas) ─ 31/01 ─ Fase 2 Advocacia (22/02) ─ 31/03 ─ Fase 3 Aberto (05/04) ─ 30/06 ─ Fase 4 A&E e escala
```

### Fase 0 · Prontidão (30/11 a 11/12/2026)

Dono: COO. Nada de divulgação. Cada item com a prova, no mesmo estilo de checklist do plano do produto.

| # | Item | Prioridade |
|---|---|---|
| P1 | Contratar a **KVM 2** e migrar; tirar o Academy da VM do produto ou limitar a memória dele; alarme de memória a 80% | 🔴 |
| P2 | **Frota com 2 números** aquecidos, teto de 30 clientes por número, troca automática testada (derrubar um e ver os grupos irem para o outro) | 🔴 |
| P3 | **Runbook de banimento** em 1 página: sinais (número caiu, restrição), o que o Teo faz sozinho, o texto ao cliente, exportação dos dados, como reconectar outro número | 🔴 |
| P4 | **Backup fora da VM ligado e uma restauração testada** (o compose já tem o serviço; falta o bucket, premissa) | 🔴 |
| P5 | **Limite de vagas por turma** no cadastro, com lista de espera e campo de profissão | 🟡 |
| P6 | Primeira cobrança real no Asaas e um estorno de garantia de ponta a ponta | 🟡 |
| P7 | Conferir o CORS do KoreOS para `teo.koreos.pro` | 🟡 |
| P8 | Central de ajuda com figuras: ligar o WhatsApp, ligar o Claude (inclusive o grátis), o ChatGPT, o grupo 🤖 Teo (salvar contato e fixar), o aviso do Google não verificado | 🟡 |
| P9 | Painel mínimo do Lucas: números conectados, quem ativou, custo de IA por cliente, chamados abertos | 🟡 |
| P10 | Pedido de verificação da Meta aberto; busca no INPI | 🟢 |

### Fase 1 · Fundadores, beta fechado pago (14/12/2026 a 31/01/2027)

| Data | Ação |
|---|---|
| 14/12 (seg) | **Turma 1: 10 vagas**, rede próxima e clientes mais engajados do KoreOS. Onboarding ao vivo em grupo (1 h) |
| 21/12 a 04/01 | **Congelamento de deploy** (fim de ano, suporte reduzido): só correção. Nada de turma nova |
| 05/01 (seg) | **Turma 2: 10 vagas** · lista de espera aberta no site com a profissão marcada |
| 19/01 (seg) | **Turma 3: 10 vagas** · começa a série para advogados no LinkedIn em 25/01 |
| 31/01 | Revisão da fase (portão B) |

**Oferta de fundador (proposta, sem mexer na tabela):** preço cheio no mensal; **anual pelo preço de 8 mensais** só para as 3 turmas (Solo R$ 312, Completo R$ 1.112); linha direta com o Lucas; voto no que vem depois; nome na página de fundadores (com aceite). A garantia de 7 dias continua igual.

**Metas da Fase 1:**

| Métrica | Definição | Meta |
|---|---|---|
| Fundadores pagantes | assinatura paga depois da garantia | **≥ 20 de 30** |
| Ativação em 48 h | WhatsApp conectado + agente ligado (ou Completo) + grupo 🤖 Teo criado + 1ª pergunta respondida | **≥ 70%** |
| Momento uau em 7 dias | ao menos 1 aviso útil (resposta vigiada que chegou, pessoa importante, pendência) | ≥ 80% dos ativados |
| Pedido de estorno na garantia | | ≤ 15% |
| Uso semanal | cliente que perguntou algo ao agente ou agiu num aviso na semana | ≥ 60% |
| Custo de IA por cliente (P90) | da tabela `consumo` | Solo ≤ R$ 20 · Completo ≤ R$ 70 |
| Banimento | número de cliente bloqueado | **0** |
| Chamados | por cliente por semana | ≤ 1 (meta para chegar a 0,5) |
| Entrevistas de A&E | conversas de descoberta com fundadores do KoreOS | 5 |

### Fase 2 · Advocacia (pré-lançamento 25/01, lançamento 22/02/2027, segue até 31/03)

Data: segunda depois do Carnaval (8 e 9/02/2027) e um mês depois da volta do expediente forense (21/01). Dono: CMO, com o Douglas como referência.

| Data | Ação |
|---|---|
| 25/01 | Série para advogados no LinkedIn; página do perfil Advocacia em "em breve" com lista de espera |
| 08/02 | Revisão das travas do perfil (suíte de travas no CI passando) |
| 15/02 | Acesso antecipado para 5 advogados da lista (os pilotos do PLANO-NICHOS) |
| **22/02** | **Lançamento do perfil Advocacia** para a lista de advogados, turmas semanais de 10 |
| 22/03 | Revisão (portão C) |

**Metas:** ≥ 5 advogados pagando além do Douglas (critério do PLANO-NICHOS), zero incidente de sigilo, nenhuma varredura falhando calada, ativação ≥ 70%, 40 pagantes no total até 31/03 (est.).

### Fase 3 · Lançamento aberto (05/04/2027, segunda depois da Páscoa)

| Data | Ação |
|---|---|
| 05/03 (T-30) | Conteúdo semente: 3 casos de fundadores com aceite, vídeo de 60 s do grupo 🤖 Teo, página de privacidade em destaque |
| 22/03 (T-14) | Lista de espera ganha acesso antecipado em lotes |
| 29/03 (T-7) | Confere os portões; ensaio do runbook de banimento |
| **05/04** | Fim do limite de turma (fica só o limite técnico); post do Lucas, e-mail à lista, KoreOS; teste de anúncio com teto |
| 12/04 (T+7) | Corrige o que mais gerou chamado |
| 05/05 (T+30) | Revisão: CAC por canal, ativação, churn do 1º mês |

**Metas dos 30 dias:** 300 cadastros (est.), 25% de cadastro para pagante depois da garantia, ativação ≥ 60%, 100 pagantes no total até 30/06, churn mensal ≤ 8%, 30% das entradas por indicação.

### Fase 4 · A&E e escala (a partir de 05/2027)

Segue o PLANO-NICHOS: A&E entra quando a Advocacia cumprir o critério de retenção; a meta é 10 contas do pacote Teo + KoreOS. KVM 4 quando a frota passar de 36 números. Troca para o número oficial da Meta quando a verificação sair.

---

## 8. Portões: o que precisa estar pronto antes de abrir

| Portão | Para passar | Data |
|---|---|---|
| **A · antes da turma 1** | P1 a P4 feitos (KVM 2, frota com 2 números, runbook, backup restaurado) | 11/12 |
| **B · antes da Advocacia** | ≥ 20 fundadores pagantes · ativação ≥ 70% · 0 banimento de cliente · custo P90 dentro do teto · P5 a P9 feitos · suíte de travas do perfil passando | 31/01 |
| **C · antes do aberto** | Verificação do Google **aprovada** · churn dos fundadores ≤ 5% no 2º mês · chamados ≤ 0,5 por cliente por semana · central de ajuda cobrindo os 10 chamados mais comuns · frota com folga para +60 clientes · INPI sem conflito · preço final do Completo decidido com o custo medido | 22/03 |

Se um portão não fecha, **a fase seguinte espera**; a data anda, o portão não.

---

## 9. Riscos operacionais (COO + CAIO)

| Risco | Prob. | Impacto | Grav. | Mitigação | Gatilho de ação |
|---|---|---|---|---|---|
| 🖥️ VM sem folga (1 vCPU, ~15 números, Academy junto) | alta | alto | 🔴 | KVM 2 agora; separar o Academy; alarme a 80% | memória > 80% por 1 h → para de abrir vaga |
| 📵 Número da frota bloqueado | média | alto | 🔴 | 2+ números aquecidos, 30 por número, troca automática, Telegram e site de reserva; verificação da Meta aberta | 1 bloqueio → revisar teto por número; 2 em 30 dias → suspender turmas |
| 🚫 Número pessoal do cliente bloqueado | baixa (est.) | muito alto | 🔴 | o Teo lê muito e envia pouco, tudo com ok; anti-disparo sem exceção; aquecimento; aviso de risco no cadastro; runbook | 1 caso → pausa de turmas e análise antes de continuar |
| 🙋 Suporte só do Lucas | alta | alto | 🔴 | turmas de 10, onboarding em grupo, central de ajuda, respostas prontas, saúde da conexão na tela; congelamento no fim de ano | > 1 chamado por cliente por semana → não abre turma nova |
| 🔐 Google não verificado | média | médio | 🟡 | Google opcional, Microsoft de alternativa, tela explicando o aviso | aprovação é portão C |
| 💸 Custo do Completo acima do previsto | média | médio | 🟡 | franquia de 30 perguntas/dia, Haiku no dia a dia, teto diário | P90 > R$ 70 → R$ 149 ou franquia menor |
| 🤖 Agente do cliente não liga (ChatGPT Pro só lê, Gemini limitado) | média | médio | 🟡 | recomendar Claude; Completo para quem não usa IA | ativação < 60% num agente → guia próprio ou desaconselhar |
| 🧩 Licença do Evolution GO | baixa | alto | 🟡 | licença ativa hoje (plano §0 F3.2); acompanhar a renovação | aviso de licença → janela de troca |
| ⚖️ Sigilo na Advocacia | baixa | muito alto | 🟡 | travas do perfil no código e no CI, plano do agente que não treina | 1 incidente → perfil suspenso |
| 📉 Meta AI copia o resumo | alta | médio | 🟢 | vender o que nasce da conversa e o agente próprio | queda de conversão no aberto |

**Gatilhos de pivô:** ativação < 50% depois de 3 turmas (o onboarding é o problema, não o canal); churn > 10% ao mês por 2 meses (falta valor recorrente: rever o momento uau); 2 bloqueios de cliente (rever o modelo de conexão antes de crescer; o número oficial da Meta passa à frente de tudo).

---

## 10. As 5 recomendações principais

1. **Começar pelos fundadores da base do KoreOS e da rede do Lucas, em turmas pagas de 10** (14/12, 05/01, 19/01), com o Teo genérico. Advocacia em 22/02/2027, como decidido. Público geral só em 05/04/2027, e só com os portões fechados.
2. **Resolver a capacidade antes de vender:** KVM 2 já, frota com 2 números aquecidos (30 clientes por número), runbook de banimento e backup restaurado até 11/12. Sem isso, não há turma 1.
3. **Limitar vagas no produto:** o cadastro aberto vira lista de espera, com a profissão marcada, quando a turma enche. A escassez é real (servidor e suporte) e a lista de advogados sai pronta para fevereiro.
4. **Crescer por canais de CAC quase zero:** base do KoreOS, LinkedIn do Lucas e o indique e ganhe que já existe. Anúncio só no aberto, com teto de R$ 90 por cliente Solo e R$ 250 por Completo. Empurrar o anual (fundador: 8 mensais no anual).
5. **Medir antes de fixar o Completo:** manter R$ 139 no lançamento (abaixo de Solo + Claude Pro), medir o custo real do cérebro nos fundadores e subir para R$ 149 ou cortar a franquia se o P90 passar de R$ 70. As metas de cada fase (ativação ≥ 70%, estorno ≤ 15%, churn ≤ 5% nos fundadores, 0 banimento) decidem a passagem, não a data.

---

### Checklist de saída (output-quality)

- [x] Posicionamento e concorrência (seção 3) · [x] Receita e custo estimados, com premissas (seção 5) · [x] Cenários pessimista, base e otimista · [x] Riscos com probabilidade, impacto e mitigação (seção 9) · [x] Escolhas explícitas do que não fazer (público geral e anúncio pago agora, disparo, ERP) · [x] Metas definidas antes do lançamento · [x] No máximo 3 canais centrais · [x] Datas e donos por fase
- Premissas a confirmar pelo Lucas: tamanho da base ativa do KoreOS, taxa do Asaas, quantos números rodam hoje na VM, limite do Google para app não verificado, backup já ligado ou não, data da renovação da KVM 1.
