# Estudo de marketing e tráfego: lançamento do KoreOS Teo

*30/11/2026 · marketing-squad (chefe → Donald Miller na mensagem, Eugene Schwartz nos ângulos, Pedro Sobral na mídia) + traffic-masters (chefe → Molly Pittman na estrutura de campanha e no teste barato, Kasim Aslam no Google, Pedro Sobral no Meta, Pixel Specialist no rastreamento, Fiscal no corte de verba). Tasks usadas: `create-ad-strategy` e `setup-tracking`, sem elicitação. O que é estimativa está marcado (est.); o que foi suposto por falta de fonte está marcado (premissa); o que ainda não foi decidido pelo Lucas está marcado (proposta).*

**Fontes:** `docs/planos/PLANO-NICHOS.md`, `ROADMAP-PLANOS-E-CANAL.md`, `PLANO-PRODUTO-MULTI-TENANT.md`, `docs/pesquisa/PESQUISA-MERCADO-ASSISTENTES.md`, e o código do site (`apps/web/src/app/(site)`, `apps/api/src/indicacao.ts`).

**Não reaberto:** nome e endereço (teo.koreos.pro); preços (Solo R$ 39, Duo R$ 69 em breve, Completo R$ 139; anual a 10 mensais); nada de disparo em massa, nem no marketing do Teo (nenhuma lista fria de WhatsApp, nenhum anúncio de clique para WhatsApp que gere conversa em escala); ordem dos nichos (Advocacia 1º com perfil em fev/2027, A&E 2º, Psicologia 3º).

---

## 1. Resumo em 8 linhas

1. **Os 3 canais prioritários:** (1) a **base do KoreOS e a rede do Lucas** (quente, custo zero, encaixa no nicho A&E); (2) a **indicação com recompensa**, que já está no código (30 dias grátis para o indicado, 1 mês para quem indicou depois que o indicado paga e passa a garantia); (3) o **LinkedIn do Lucas com vídeos curtos de demonstração**, os mesmos vídeos reaproveitados em Reels e Shorts.
2. **Parcerias (OAB, CAAs, ESA, associações de arquitetos)** são o 4º canal: lentas, mas com a confiança que o nicho Advocacia exige. Começam agora para render em fevereiro.
3. **Tráfego pago é o último canal e entra como teste:** R$ 1.500 em 3 semanas (est.), com critério de corte duro. Remarketing e busca de alta intenção primeiro, público frio só se sobrar resultado.
4. **Campanha de 6 semanas de 18/01 a 28/02/2027**, presa ao lançamento do perfil Advocacia em fevereiro. Dezembro é preparo (rastreamento, vídeos, lista de espera), porque o recesso forense (20/12 a 20/01) e as festas derrubam a atenção.
5. **O site não tem pixel, GA4 nem UTM** (conferido no código em 30/11/2026). Sem isso, nenhum real de mídia deve sair. É o primeiro bloco de trabalho.
6. **Risco nº 1 do pago:** o Meta pode recusar ou restringir anúncios de produto que lê o WhatsApp por conexão não oficial. Conta de anúncio e Business Manager próprios do Teo, separados do KoreOS, e texto que nunca fala em "bot", "automação" ou "disparo".
7. **Mensagem central:** "Quem está esperando resposta sua?" O herói é o profissional que vive no WhatsApp; o Teo é o guia que lembra, avisa e rascunha, e nada sai sem o sim dele.
8. **Meta da campanha (est.):** 60 contas pagas ao fim das 6 semanas, CAC médio ≤ R$ 90, zero número banido, 70% dos pagantes passando a garantia de 7 dias.

---

## 2. Mensagem (Donald Miller, StoryBrand)

| Peça | Texto |
|---|---|
| **Personagem** | Profissional autônomo ou dono de escritório pequeno que atende cliente pelo WhatsApp pessoal (advogado, arquiteto, engenheiro) |
| **Problema externo** | Mensagem que some no meio de 40 conversas; combinado que ninguém acha depois |
| **Problema interno** | A sensação de estar sempre devendo resposta a alguém |
| **Problema filosófico** | Cliente não deveria precisar cobrar duas vezes quem ele contratou |
| **Guia** | O Teo: lê, lembra, avisa no grupo "🤖 Teo" e rascunha. Autoridade: feito pelo KoreOS, que já atende escritórios de A&E |
| **Plano em 3 passos** | 1. Conecte o seu WhatsApp. 2. O Teo cria o grupo "🤖 Teo" com você. 3. Ele avisa quem espera resposta e o que você prometeu |
| **Chamada** | Direta: "Comece agora, 7 dias de garantia". De transição: "Veja o Teo funcionando em 30 s" |
| **Fracasso evitado** | O cliente que foi embora porque você esqueceu de responder |
| **Sucesso** | Fechar o dia sabendo que ninguém ficou sem resposta |

**One-liner:** "Muita gente perde cliente porque esquece de responder no WhatsApp. O Teo lê as suas conversas, lembra o que foi combinado e avisa quem está esperando você, e nada sai sem o seu sim."

**Nível de consciência (Eugene Schwartz):** o público está consciente do problema, mas não sabe que existe solução. Por isso o anúncio abre pelo problema e pela cena ("quem está esperando resposta sua?"), nunca pelo nome do produto ou pela tecnologia (MCP, agente, IA).

**Dois públicos, dois planos:**
- Quem já usa Claude ou ChatGPT → **Solo R$ 39** ("o seu agente de IA agora conhece o seu WhatsApp").
- Quem não usa IA → **Completo R$ 139** ("converse com o Teo no próprio WhatsApp, por texto ou áudio"). É o maior público e o que o anúncio frio encontra.

---

## 3. Mapa de canais priorizado

Nota de 1 a 5 (5 = melhor). Custo e esforço: 5 = mais barato e mais leve.

| # | Canal | Custo | Esforço | Encaixe com o público | Velocidade | Risco | Total | Papel |
|---|---|---|---|---|---|---|---|---|
| 1 | **Base KoreOS + rede do Lucas** (e-mail aos clientes, aviso dentro do KoreOS, assistente do KoreOS citando o Teo, conversa 1 a 1) | 5 | 4 | 5 (A&E) | 5 | 5 | **24** | Primeiras 20 contas e os depoimentos |
| 2 | **Indicação com recompensa** (já no código) | 5 | 5 | 5 | 3 | 5 | **23** | Motor de crescimento depois dos primeiros 30 |
| 3 | **LinkedIn orgânico do Lucas** (perfil pessoal > página do KoreOS) | 5 | 3 | 5 | 3 | 5 | **21** | Autoridade e topo de funil gratuito |
| 4 | **Vídeo curto de demonstração** (Reels, Shorts, LinkedIn, status do Lucas) | 4 | 3 | 4 | 3 | 5 | **19** | Matéria-prima de todos os canais e dos anúncios |
| 5 | **Parcerias de classe** (OAB/ESA/CAA, IAB, AsBEA, sindicatos de arquitetos, clube de vantagens) | 5 | 2 | 5 | 1 | 4 | **17** | Confiança no nicho; rende de fevereiro em diante |
| 6 | **Academy** (aula grátis "WhatsApp sem caos no escritório") | 5 | 3 | 4 | 2 | 5 | **19** | Isca e webinar de lançamento |
| 7 | **Comunidades** (grupos de advogados e arquitetos em que o Lucas já está, fóruns, eventos locais) | 5 | 2 | 4 | 2 | 3 | **16** | Só participação e resposta a dúvidas; nada de colar link em grupo alheio |
| 8 | **Google Search** (intenção alta, volume baixo) | 2 | 3 | 4 | 4 | 4 | **17** | Teste de 3 semanas |
| 9 | **Meta Ads** (remarketing e depois frio) | 2 | 3 | 3 | 4 | 2 | **14** | Teste de 3 semanas, com o risco de política da §8 |
| 10 | Instagram orgânico da marca | 4 | 2 | 3 | 1 | 5 | 15 | Só reposta os vídeos; sem calendário próprio |
| — | ~~Lista fria de WhatsApp, anúncio de clique para WhatsApp em escala, disparo~~ | — | — | — | — | — | — | **Fora**, por decisão |

### 3.1 Como usar cada canal

**1. Base KoreOS e rede do Lucas** (premissa: o KoreOS tem algumas dezenas de escritórios ativos; o número real está no admin)
- E-mail aos clientes do KoreOS em 2 envios (abertura e última semana), pelo Resend, com descadastro. É comunicação a cliente atual com interesse legítimo, não lista fria.
- Faixa e card dentro do KoreOS ("Novo: o Teo lembra o que o cliente pediu no WhatsApp"), com link `?utm_source=koreos_app`.
- O assistente do KoreOS cita o Teo quando o usuário pergunta de WhatsApp ou de cliente sem resposta (proposta).
- Convite 1 a 1 do Lucas a 30 pessoas da rede (clientes, parceiros, colegas advogados e arquitetos), escrito a cada pessoa pelo assunto dela. É a mesma regra do produto: uma conversa por vez, nunca a mesma mensagem para uma lista.
- Oferta: a de sempre (garantia de 7 dias; anual a 10 mensais). Para os 20 primeiros da base, sessão de 20 min de instalação guiada com o Lucas (proposta, custo é só tempo) em troca de depoimento em vídeo.

**2. Indicação:** detalhada na §7.

**3. LinkedIn do Lucas:** 3 posts por semana (terça, quarta e quinta, 8h). Mistura: 1 vídeo de demonstração, 1 bastidor de construção ("o Teo não manda nada sem o seu sim, e foi assim que eu travei isso no código"), 1 história de dor do escritório. A página do KoreOS só reposta. Comentário com link (o LinkedIn derruba o alcance de post com link no corpo).

**4. Vídeo curto:** uma tarde de gravação por quinzena rende 6 vídeos. Celular com contatos e conversas **fictícios** (número de teste, nunca conversa real de cliente). Os mesmos vídeos viram Reels, Shorts, LinkedIn e anúncio.

**5. Parcerias de classe** (premissa: as seccionais e as CAAs têm clube de vantagens que aceita SaaS com desconto ou teste estendido)
- Advocacia: começar pela OAB-PE, a CAAPE e a ESA-PE, pela rede do Douglas (Fólio). Proposta: 30 dias grátis para inscritos (o mesmo benefício da indicação, com um código da parceria) e uma aula na ESA sobre "WhatsApp, sigilo e prazo: o que a IA pode e não pode fazer" (sem promessa de cálculo de prazo, que o Teo não faz).
- A&E: IAB do estado, AsBEA, sindicato dos arquitetos e grupos de engenheiros autônomos, com a mesma lógica. O CAU e o CREA em si não fazem parceria comercial (premissa); a Mútua (CREA) tem clube de benefícios (a conferir).
- Cada parceria recebe um código próprio (`?i=OABPE`, `?i=IABPE`) para medir.

**6. Academy:** aula gravada de 20 min no academy.koreos.pro ("WhatsApp sem caos no escritório: o método das 3 listas"), que ensina o método mesmo sem o Teo e mostra o Teo no fim. Vira o webinar ao vivo da semana 3.

**7. Comunidades:** o Lucas responde dúvidas onde já participa. Link só quando alguém pergunta. Nada de entrar em grupo para divulgar.

**8 e 9. Pago:** §6.

---

## 4. Calendário da campanha (6 semanas)

### 4.0 Preparo (01/12/2026 a 17/01/2027)

| Quando | O que | Dono |
|---|---|---|
| 01 a 12/12 | Rastreamento da §9 no ar (GA4, pixel, eventos no servidor, UTMs, banner de consentimento) e testado | Código |
| 01 a 12/12 | Conta de anúncio e Business Manager do Teo, separados do KoreOS; domínio verificado no Meta; conta do Google Ads com faturamento | Lucas |
| até 12/12 | Landing `/advocacia` e `/arquitetura` (variações da home, mesma oferta) e página de lista de espera do perfil Advocacia | Código |
| 08 a 19/12 | Gravação do primeiro lote de 6 vídeos (os 3 ângulos da §5 + 3 de bastidor) | Lucas |
| 10 a 19/12 | 3 a 5 primeiras contas da base KoreOS e da rede (beta com instalação guiada) para colher depoimento | Lucas |
| até 19/12 | Contato com OAB-PE/CAAPE/ESA (via Douglas) e IAB/AsBEA para fechar a parceria e a data da aula | Lucas |
| 20/12 a 17/01 | Recesso e festas: só 1 post por semana no LinkedIn; ajustes do produto; nada de pago | — |

### 4.1 As 6 semanas

| Semana | Datas | Tema | Orgânico (LinkedIn + Reels/Shorts) | Base, indicação e parcerias | Pago | Meta da semana (est.) |
|---|---|---|---|---|---|---|
| **S1 · Aquecimento** | 18 a 24/01 | "Quem está esperando resposta sua?" | 3 posts: a dor, o bastidor da trava "nada sai sem o seu sim", vídeo do ângulo A | Lista de espera do perfil Advocacia aberta; convite 1 a 1 a 10 pessoas da rede | Nada | 300 visitas, 40 na lista de espera, 5 cadastros |
| **S2 · Abertura para a base** | 25 a 31/01 | "O Teo chegou para os clientes do KoreOS" | 3 posts com os primeiros depoimentos; vídeo do ângulo B (A&E) | 1º e-mail à base KoreOS; card dentro do KoreOS; convite 1 a 1 a mais 20 pessoas | Nada | 600 visitas, 30 cadastros, 12 pagantes |
| **S3 · Lançamento Advocacia** | 01 a 07/02 | "Sentença no processo da Dona Maria, avisada no seu WhatsApp" | Post de lançamento + vídeo da Advocacia; live/webinar na quinta (Academy + ESA) com o Douglas contando o uso real | Aviso à lista de espera (e-mail, um por pessoa); código da parceria OAB no ar; lembrete da indicação no grupo "🤖 Teo" dos clientes ativos | Ligar só o **remarketing** (visitantes de S1 a S3), R$ 15/dia | 1.000 visitas, 50 cadastros, 20 pagantes |
| **S4 · Carnaval** | 08 a 14/02 | Pausa planejada | 1 post agendado (resumo do webinar); repostar os vídeos | Nada novo; responder quem chegou | Remarketing segue; **revisão dos números da S3** antes de ligar o frio | Fechar os dados; nenhuma meta de venda |
| **S5 · Teste de pago** | 15 a 21/02 | "O que foi combinado com o cliente? O Teo acha em 2 s" | 3 posts; vídeo do ângulo C (segurança) | Lembrete da indicação para quem passou a garantia; aula na associação de arquitetos (se fechada) | Google Search (R$ 25/dia) + Meta frio (R$ 35/dia, 3 ângulos) + remarketing | 1.200 visitas, 45 cadastros, 15 pagantes |
| **S6 · Decisão e fechamento** | 22 a 28/02 | Prova: casos reais com número | 3 posts com casos ("o Teo me avisou de 14 respostas pendentes na primeira semana") | 2º e-mail à base KoreOS (último convite da instalação guiada); balanço das parcerias | Aplicar o critério de corte da §6.3: escalar, manter ou desligar | 1.000 visitas, 40 cadastros, 13 pagantes |

**Total da campanha (est.):** ~4.100 visitas, ~170 cadastros, ~60 pagantes (perto de 35% dos cadastros pagando, puxado pela base quente e pela garantia de 7 dias em vez de teste grátis).

**Depois da S6:** se o pago passou no corte, ele segue com o mesmo teto; a A&E ganha a campanha própria quando começar a Fase 2 do `PLANO-NICHOS` (perfil A&E), com o pacote Teo + KoreOS.

---

## 5. Três ângulos de anúncio com roteiro de vídeo curto

Regras para os 3 vídeos:
- 9:16, 15 a 30 s, legenda queimada (80% assiste sem som), gancho nos 2 primeiros segundos.
- Tela real do celular gravada com **número de teste, contatos e conversas fictícios** (Marina, Sr. Paulo, "Obra Casa Lima"). Nunca conversa real de cliente nem do Lucas.
- A palavra "WhatsApp" aparece só de forma descritiva ("funciona com o seu WhatsApp"), sem o logotipo do WhatsApp na arte e sem sugerir parceria com a Meta (§8).
- Fecho comum: logotipo do KoreOS Teo, "teo.koreos.pro", "7 dias de garantia".

### Ângulo A · "Quem está esperando resposta sua?" (dor; público amplo; Completo e Solo)

| Tempo | Imagem | Texto na tela / fala |
|---|---|---|
| 0–2 s | Polegar rolando uma lista de 40 conversas sem fim | "Quem está esperando resposta sua agora?" |
| 2–6 s | Rosto do Lucas (ou ator) olhando o celular, cansado | Fala: "Eu nunca sabia. Até perder um cliente por isso." |
| 6–14 s | Notificação chega no grupo "🤖 Teo": "A Marina espera sua resposta desde terça, sobre o orçamento da cozinha." | "O Teo lê as suas conversas e avisa quem ficou sem resposta." |
| 14–20 s | Toque no aviso → rascunho pronto → dedo no "ok" | "Ele até rascunha. Mas nada sai sem o seu sim." |
| 20–25 s | Fecho | "KoreOS Teo · o seu WhatsApp com memória · teo.koreos.pro" |

Título do anúncio: "Ninguém mais fica sem resposta sua". Texto principal: "O Teo lembra quem está esperando você, o que você prometeu e o que ficou de chegar. Avisa num grupo só seu e rascunha a resposta. Nada sai sem o seu sim. A partir de R$ 39/mês, 7 dias de garantia."

### Ângulo B · "O que foi combinado?" (memória; nichos A&E e Advocacia; Solo para quem usa IA)

| Tempo | Imagem | Texto na tela / fala |
|---|---|---|
| 0–2 s | Cliente fictício no chat: "Mas não foi isso que a gente combinou." | "Quando o cliente diz isso, você acha a prova?" |
| 2–8 s | Arquiteto rola o chat para cima, desiste | "O combinado está em algum lugar de 3 meses de conversa." |
| 8–18 s | No grupo "🤖 Teo" (ou no ChatGPT/Claude): "O que combinei com o Sr. Paulo sobre a R03?" → resposta com a data, o trecho e o link da mensagem | "O Teo acha em segundos, com a data e a mensagem." |
| 18–24 s | Lista "Aprovações registradas: R03 aprovada em 12/11" | "Aprovação, prazo e revisão, guardados sozinhos." |
| 24–28 s | Fecho | "Feito pelo KoreOS, para quem atende cliente no WhatsApp." |

Variante Advocacia (S3): troca a cena por "Sentença no processo da Dona Maria, TJPE" chegando no grupo e o cliente perguntando "e meu processo?". Rodapé obrigatório: "O Teo avisa o que publicou; o prazo é você quem confere." (o Teo nunca calcula prazo legal).

### Ângulo C · "Nada sai sem o seu sim" (objeção: medo de IA respondendo cliente; fundo de funil e remarketing)

| Tempo | Imagem | Texto na tela / fala |
|---|---|---|
| 0–3 s | Texto grande sobre fundo escuro | "Você deixaria uma IA responder o seu cliente?" |
| 3–6 s | Lucas, câmera frontal | "Eu também não. Por isso o Teo não responde ninguém sozinho." |
| 6–16 s | Fluxo na tela: rascunho → "Enviar para Marina?" → "ok" → enviado | "Ele prepara. Você aprova. Só então sai." |
| 16–22 s | Três cards: "Não manda mensagem em massa" · "Não lê o seu Gmail" · "Você apaga tudo quando quiser" | "E tem coisa que ele não faz nunca." |
| 22–27 s | Fecho | "7 dias de garantia. Se não servir, o dinheiro volta." |

**Teste:** os 3 ângulos com o mesmo público e o mesmo orçamento na S5; o vencedor por custo por cadastro ganha 2 variações de gancho (0–3 s) na S6.

---

## 6. Tráfego pago: estrutura, verba e corte

### 6.1 Por que pouco e por último (Molly Pittman, Fiscal)

- A base quente e a indicação custam zero e convertem mais. Pago só depois que o funil provou que converte (S2 e S3).
- **Conta de unidade (est.):** Solo R$ 39 com custo de R$ 10 a 18 → margem ~R$ 24; Completo R$ 139 com custo de R$ 55 a 80 → margem ~R$ 65. Recuperar o CAC em 3 meses dá **CAC máximo de ~R$ 70 no Solo e ~R$ 190 no Completo**. Alvo misto da campanha: **CAC ≤ R$ 90**.
- Com essa verba, o Meta nunca junta 50 compras por semana para aprender com "Compra". Otimizar por **cadastro concluído** e medir a compra por fora.

### 6.2 Estrutura e verba mínima

| Campanha | Plataforma | Quando | Público | Diária (est.) | Total (est.) |
|---|---|---|---|---|---|
| R1 Remarketing | Meta (Instagram e Facebook, Reels e Stories) | S3 a S6 (24 dias) | Visitantes do site 30 dias + quem viu 50% dos vídeos, excluindo quem já se cadastrou | R$ 15 | R$ 360 |
| F1 Frio | Meta | S5 e S6 (14 dias) | Brasil, 28 a 55 anos, interesses de advocacia e arquitetura/engenharia + Advantage+ público; 3 anúncios (ângulos A, B, C) num conjunto só (CBO) | R$ 35 | R$ 490 |
| G1 Busca | Google Search | S5 e S6 (14 dias) | Palavras de intenção (abaixo), frase e exata | R$ 25 | R$ 350 |
| Reserva | Impulsionar o post orgânico que mais performar | S3 a S6 | Seguidores + semelhantes | — | R$ 300 |
| **Total** | | | | | **R$ 1.500** |

**Palavras do Google (Kasim Aslam):** "assistente whatsapp", "lembrete whatsapp responder", "organizar conversas whatsapp", "ia para whatsapp advogado", "secretária virtual whatsapp", "não esquecer de responder cliente". **Negativas obrigatórias:** disparo, envio em massa, bot, chatbot, api, automação, grátis, download, spam, marketing. Quem procura disparo não é cliente e é risco para o anti-massa.

**Mínimo para não gastar nada à toa:** se a verba precisar cair (plano de contenção), fica só o **R1 Remarketing a R$ 10/dia (R$ 240 no total)**. Frio e Google só entram se S2 e S3 baterem a meta.

### 6.3 Critério de corte (Fiscal, Pedro Sobral)

| Nível | Regra |
|---|---|
| Anúncio | Gastou **R$ 60 sem cadastro** → pausa. CTR de link < 0,8% depois de 1.000 impressões → troca o gancho. Retenção de 3 s < 25% → troca os 2 primeiros segundos |
| Campanha frio (Meta) | Custo por cadastro > **R$ 35** no 7º dia → corta pela metade; > R$ 50 → desliga |
| Google | CPC médio > R$ 4 ou nenhum cadastro com R$ 150 gastos → desliga |
| Remarketing | Custo por cadastro > R$ 25 → reduz a R$ 8/dia |
| **Corte geral (fim da S6)** | CAC pago (pagante que passou a garantia) > **R$ 150** → desliga todo o pago e a verba vai para o orgânico e para a indicação. Entre R$ 90 e R$ 150 → mantém só o remarketing. < R$ 90 → escala 20% por semana enquanto o CAC segurar |
| Não mexer | Nos 3 primeiros dias de cada campanha, ninguém toca (fase de aprendizado) |

---

## 7. Programa de indicação

**Já está no código** (`apps/api/src/indicacao.ts`, migration 031): cada conta tem um link `teo.koreos.pro/?i=CODIGO`; o indicado ganha **30 dias grátis**; quem indicou ganha **1 mês** depois que o indicado paga a primeira vez **e passa a garantia**; ninguém se indica, cada pessoa só é indicada uma vez e os dias grátis valem uma vez por número de WhatsApp.

**O que falta para virar canal:**

| # | Melhoria | Tipo |
|---|---|---|
| 1 | **Pedir no momento certo:** depois do primeiro aviso útil (ex.: o 5º "quem espera resposta" atendido), o Teo manda no grupo "🤖 Teo" do dono: "Conhece alguém que vive no WhatsApp com cliente? Seu link dá 30 dias grátis para a pessoa e 1 mês para você." Uma vez por mês no máximo | proposta |
| 2 | **Cartão para compartilhar:** imagem pronta com o link, que o **próprio dono** encaminha a quem quiser, uma pessoa por vez. O Teo nunca envia o link a contatos do dono | proposta |
| 3 | **Degraus:** 3 indicações pagas → 1 mês do Completo; 10 → 1 ano do Solo. Custo baixo, porque a recompensa só sai depois de o indicado pagar e passar a garantia | proposta |
| 4 | **Placar no card de indicação** (quantos entraram, quantos pagaram, meses ganhos) | proposta |
| 5 | **Códigos de parceiro** (OAB, IAB, Academy, KoreOS) na mesma tabela, para medir parceria como indicação | proposta |
| 6 | Registrar o código e o UTM de primeiro toque juntos (§9), para separar indicação de mídia | código |

**Meta (est.):** 25% dos pagantes indicam ao menos 1 pessoa nos primeiros 60 dias; fator viral de 0,3 (cada 10 clientes trazem 3).

---

## 8. Políticas da Meta e do Google sobre o WhatsApp

| Ponto | Regra prática |
|---|---|
| **Marca WhatsApp** | Usar o nome só de forma descritiva ("funciona com o seu WhatsApp"). Nunca no nome do produto, no título como se fosse da Meta, nem com o logotipo do WhatsApp (ou o balão verde) na arte. Nada de "oficial", "parceiro" ou "aprovado pelo WhatsApp" (premissa: conferir as diretrizes de marca do WhatsApp no Brand Resource Center da Meta antes de subir) |
| **Tela do app no vídeo** | Gravar o celular com dados fictícios. Se a revisão recusar por marca, trocar por uma interface de chat genérica com as cores do KoreOS e manter "WhatsApp" só na legenda |
| ⚠️ **Conexão não oficial** | Os Termos do WhatsApp proíbem acesso automatizado não autorizado, e as políticas de anúncio da Meta podem tratar isso como prática comercial não aceita. **Risco real de reprovação e de restrição da conta.** Por isso: conta de anúncio e BM **separados do KoreOS** (uma restrição não derruba os anúncios do KoreOS), e nada de "bot", "automação", "robô", "disparo", "API" no texto ou no vídeo |
| **Postura que protege** | O anúncio descreve o que o produto realmente faz e que é o oposto de spam: lê, lembra, avisa o dono e rascunha; nada sai sem o sim dele; sem mensagem em massa |
| **Clique para WhatsApp** | Não usar. O destino é sempre o site (cadastro), coerente com a regra de nada de lista e nada de conversa em escala |
| **Atributos pessoais** | Não afirmar características da pessoa ("Você, que está endividado..."). Profissão no texto é aceita; na Psicologia (3º nicho), nada que remeta a saúde mental do leitor |
| **Categoria especial** | Não se aplica (não é crédito, emprego, moradia nem política) |
| **Google Ads** | "WhatsApp" pode ser palavra-chave; no texto do anúncio, só descritivo. Mesmas negativas da §6.2 |
| **Plano B** | Se o Meta reprovar de vez: remarketing pelo Google (Display e YouTube) e reforço no impulsionamento do LinkedIn, que tem regra mais branda para esse caso (premissa) |

---

## 9. Rastreamento necessário (Pixel Specialist)

**Hoje:** nenhum pixel, GA4, Tag Manager nem UTM no `apps/web` (conferido em 30/11/2026). O único rastreio é o código de indicação (`?i=`), guardado no navegador e registrado depois do cadastro.

### 9.1 Arquitetura

| Peça | Onde | Observação |
|---|---|---|
| **GA4** | Só nas páginas do site (`(site)`: home, `/advocacia`, `/arquitetura`, preços) e no cadastro | **Nunca nas telas do app** (pessoas, conversas, atividade): têm dado de terceiros |
| **Meta Pixel** | Mesmas páginas do GA4 | Idem |
| **Google Ads tag** | Mesmas páginas | Com conversões otimizadas (e-mail em hash) |
| **Eventos do servidor** | `apps/api`: Conversions API do Meta e Measurement Protocol do GA4 | Cadastro, conexão do WhatsApp e pagamento acontecem no servidor (Asaas por webhook); evento de navegador perde 20 a 40% com bloqueador (est.) |
| **Consentimento (LGPD)** | Banner no site; Consent Mode v2 do Google; pixel só carrega com aceite | Atualizar a página `/privacidade` com os cookies de medição |
| **Deduplicação** | Mesmo `event_id` no navegador e no servidor | Evita contar duas vezes |

### 9.2 Eventos

| Evento (GA4 / Meta) | Quando | Parâmetros | Uso |
|---|---|---|---|
| `page_view` / PageView | Toda página do site | utm_* | Remarketing |
| `ver_planos` / ViewContent | Seção de preços visível ou clique em "Assinar" | plano | Remarketing de fundo |
| `sign_up` / **CompleteRegistration** | Conta criada | método, indicação (sim/não), nicho da landing | **Otimização do Meta** |
| `whatsapp_conectado` / custom | Pareamento ok | — | Qualidade (ativação) |
| `grupo_teo_ativo` / custom | Primeira mensagem no grupo "🤖 Teo" | — | Ativação |
| `agente_conectado` / custom | MCP ligado (Solo/Duo) | agente (Claude, ChatGPT) | Ativação |
| `begin_checkout` / InitiateCheckout | Abriu o modal de pagamento | plano, valor | Funil |
| `purchase` / **Subscribe** | 1º pagamento confirmado pelo Asaas | plano, valor, moeda BRL, ciclo | Receita |
| `assinatura_retida` / custom (servidor) | Passou os 7 dias de garantia sem estorno | plano, valor | **Conversão real**; enviar ao Google Ads como conversão offline |

Nenhum evento leva nome, telefone ou conteúdo de conversa; e-mail e telefone só em hash, para a correspondência do Meta e do Google.

### 9.3 UTMs

- Padrão: `utm_source` (linkedin, instagram, youtube, meta, google, koreos_email, koreos_app, academy, parceiro, indicacao) · `utm_medium` (organico, paid_social, cpc, email, inapp, parceria, video) · `utm_campaign` (lanc27_geral, lanc27_adv, lanc27_ae) · `utm_content` (angulo-a-v1, angulo-b-adv, etc.).
- **Primeiro toque guardado** como o código de indicação (`localStorage`) e mandado à API junto com o cadastro; gravar na conta (`origem_utm`) para cruzar com o pagamento do Asaas. Assim o painel do admin (aba Teo → Assinantes) mostra o CAC por canal sem depender do GA4.
- Link curto por canal numa planilha (fonte de verdade dos UTMs).

### 9.4 Checklist de QA (antes de ligar qualquer anúncio)

- [ ] Pixel Helper e Tag Assistant mostram PageView, CompleteRegistration e Subscribe no ambiente de teste
- [ ] Evento do servidor chega no Gerenciador de Eventos com `event_id` deduplicado
- [ ] Nenhum pixel carrega fora das páginas do site (abrir `/pessoas` e conferir na aba de rede)
- [ ] Sem aceite no banner, nenhum pixel dispara
- [ ] Uma conta de teste com `?utm_source=teste&i=CODIGO` aparece no admin com a origem e a indicação
- [ ] Domínio `teo.koreos.pro` verificado no Meta; eventos priorizados configurados

---

## 10. Métricas semanais

Painel de uma página, toda segunda, com a semana anterior. Fonte: GA4 + admin do Teo (aba Assinantes) + gerenciadores de anúncio.

| Etapa | Métrica | Meta semanal na campanha (est.) |
|---|---|---|
| Topo | Visitas ao site por canal | 300 → 1.200 |
| Topo | Impressões e seguidores novos no LinkedIn do Lucas | +150 seguidores/semana |
| Topo | Retenção de 3 s e visualização de 50% dos vídeos | ≥ 30% / ≥ 15% |
| Cadastro | Visita → cadastro | ≥ 4% |
| Ativação | Cadastro → WhatsApp conectado em 24 h | ≥ 70% |
| Ativação | Conectado → grupo "🤖 Teo" ativo (e agente ligado, no Solo) | ≥ 80% |
| Receita | Cadastro → 1º pagamento | ≥ 30% |
| Receita | Pagantes que passam a garantia de 7 dias | ≥ 70% |
| Receita | Mix de planos (Solo / Completo) e receita mensal nova | acompanhar |
| Custo | CAC por canal (pago, parceria, base, indicação) | misto ≤ R$ 90 |
| Custo | Custo de IA por cliente ativo | dentro do roadmap (Solo ≤ R$ 18, Completo ≤ R$ 80) |
| Indicação | % de pagantes com ao menos 1 indicação; fator viral | 25% em 60 dias; 0,3 |
| Retenção | Ativos no D7 e no D30 (usou o grupo ou o MCP na semana) | ≥ 80% / ≥ 70% |
| Segurança | Números banidos ou restritos; reclamações de envio | **0** (qualquer caso pausa a aquisição até entender) |
| Mídia | CPM, CTR de link, CPC, custo por cadastro por anúncio | regras da §6.3 |

**Regra de leitura:** se a ativação (cadastro → WhatsApp conectado) cair abaixo de 50%, o problema é o onboarding, não o tráfego; para a mídia e conserta a tela antes de gastar mais.

---

## 11. Decisões para o Lucas

1. Aprovar o teto de **R$ 1.500 de mídia** nas 6 semanas (ou só R$ 240 de remarketing, se o plano de contenção pedir).
2. Aprovar **conta de anúncio e BM do Teo separados** do KoreOS.
3. Aprovar as melhorias da indicação (pedido no grupo "🤖 Teo", cartão para o dono compartilhar, degraus).
4. Aprovar a **instalação guiada** de 20 min para os 20 primeiros em troca de depoimento.
5. Confirmar o tamanho real da base do KoreOS e se o e-mail aos clientes pode sair pelo Resend com descadastro.
6. Puxar a parceria com a OAB-PE/CAAPE/ESA pelo Douglas ainda em dezembro.
