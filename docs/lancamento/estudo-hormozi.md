# Estudo Hormozi: a oferta de lançamento do KoreOS Teo

*30/11/2026 · hormozi-squad (Xquads): chefe → offers, pricing, launch, leads, retention · tasks `create-offer`, `set-pricing` e `plan-launch`, feitas sem elicitação.*
*Fontes: `planos/ROADMAP-PLANOS-E-CANAL.md`, `planos/PLANO-PRODUTO-MULTI-TENANT.md`, `planos/PLANO-NICHOS.md`, `pesquisa/PESQUISA-MERCADO-ASSISTENTES.md`, landing `apps/web/src/app/(site)/page.tsx` e `(site)/reembolso`.*
*Legenda: **(est.)** é estimativa minha · **(premissa)** é algo que assumi sem confirmar e precisa ser conferido · **(proposta)** é recomendação ainda não decidida.*

**Decisões que não reabro:** Solo R$ 39 · Duo R$ 69 (em breve) · anual = 10 mensais · número extra +R$ 29 · nunca disparo em massa, nem a pedido · envio só com o ok · sem Gmail. O único preço em aberto é o do Completo.

---

## 0. Resumo em 10 linhas

1. **Oferta:** "Turma Fundadora do Teo · Ninguém no vácuo". São 100 vagas com preço travado enquanto a pessoa assinar, ativação 1:1, o "Raio-X do WhatsApp" no primeiro dia e duas garantias.
2. **Completo:** o preço cheio recomendado é **R$ 197**, e o de fundador **R$ 147, travado**. A R$ 139, a margem cai para cerca de 22% no uso pesado (est.) e não sobra espaço para nenhum benefício de lançamento.
3. **Solo e Duo** ficam onde estão. Para eles, o benefício de fundador é a trava contra o reajuste mais os bônus, sem desconto.
4. **Garantias:** os 7 dias incondicionais da política continuam iguais. Por cima entra a **Garantia do Esquecido**: se em 30 dias o Teo não pegar nenhuma coisa que você teria deixado passar, o 2º mês sai grátis. É crédito, não reembolso, então não conflita com a política.
5. **Escassez honesta:** 100 vagas por um motivo real, a capacidade do servidor e dos números da frota já aquecidos, e a ativação 1:1 feita pelo Lucas. O prazo também é real: o carrinho fecha em 20/12, antes do recesso.
6. **Clientes do KoreOS:** 30 dias grátis, preço de fundador até 31/01/2027 e prioridade nos pilotos do perfil Arquitetura e Engenharia (Fase 2).
7. **Lançamento:** preparação de 01 a 07/12, aquecimento de 08 a 13/12, carrinho aberto de 14 a 20/12 e ativação de 21 a 30/12.
8. **Primeiros 100 leads:** vêm da base do KoreOS, de 1:1 escrito à mão pelo Lucas, de conteúdo com a demonstração do grupo "🤖 Teo" e de comunidades de quem já usa Claude ou ChatGPT. O pago fica em até R$ 1.000 (est.), só para remarketing.
9. **Bloqueios antes de abrir (gravidade alta):** o site vende só o Solo e diz que o agente é obrigatório. A KVM 1 comporta cerca de 15 números e não segura 100 clientes. E ainda não existe nenhuma prova social.
10. **Meta do lançamento:** 50 fundadores, com MRR de cerca de R$ 3.800 (est.). O cenário conservador é de 22 e o agressivo, 100.

---

## 1. Achados, com gravidade

| # | Achado | Gravidade | Correção pronta |
|---|---|---|---|
| A1 | **O site vende um plano só.** `constantes.ts` tem `PRECO_MENSAL = 39` com o comentário "um plano só". A landing diz "A partir de R$ 39" e, no passo 3, que o agente "é obrigatório: sem agente, o Teo não tem com quem conversar". Isso contradiz o Completo, que é justamente para quem não tem agente. | 🔴 Alta | Prancha de preço com os 3 planos (o Duo como "em breve, trave o preço"). No passo 3, "Ligue o seu agente (ou use o cérebro do Teo, no Completo)". Uma linha de âncora no Completo (§4). |
| A2 | **Capacidade.** A KVM 1 atual comporta cerca de 15 números. Com 100 clientes, que somam de 100 a 150 números (est., parte deles no Completo ou no Duo, com 2), não cabe nem na KVM 2, que comporta cerca de 45. | 🔴 Alta | Migrar para a **KVM 4** (cerca de 100 números, R$ 840 no 1º ano) antes de 14/12, ou abrir com 2 KVM 2. Esse limite é também a razão honesta das 100 vagas. |
| A3 | **Prova social zero.** A landing não tem depoimento nem número de clientes ("o Teo está em beta"). A *probabilidade percebida* é o quadrante mais fraco da equação de valor. | 🔴 Alta | Na semana de preparação, juntar 3 casos reais com permissão por escrito: o uso do próprio Lucas, o Toshio e mais um beta. Formato: "o que o Teo pegou que eu ia esquecer", com print desenhado (nomes trocados). |
| A4 | **O Completo a R$ 139 fica apertado.** No uso pesado o custo chega a cerca de R$ 108 e a margem a cerca de 22% (§3). Não sobra espaço para preço de fundador, e qualquer desconto o deixa no prejuízo. | 🔴 Alta | Preço cheio de R$ 197 e fundador de R$ 147, travado (§4). |
| A5 | **O custo por cliente não inclui imposto nem taxa.** O roadmap lista servidor, IA e chip, mas não traz o Simples (cerca de 6%, premissa) nem a taxa do Asaas (cerca de 3%, est.). | 🟡 Média | Somar os dois na tabela de custos do roadmap (ver §3). |
| A6 | **Esforço do Solo.** É preciso ligar um agente por MCP. O ChatGPT só garante escrita no Business, e o Claude Free aceita 1 conector, inclusive no celular (pesquisa §0.5). Quem não tem IA trava nesse passo. | 🟡 Média | Guia "Claude grátis em 5 minutos" como bônus, e o downsell "Solo + Claude grátis" para quem acha o Completo caro (§6). |
| A7 | **O primeiro valor precisa chegar dentro dos 7 dias de garantia.** Se a pessoa só vê valor na segunda semana, ela pede o reembolso. | 🟡 Média | Fazer o **Raio-X do WhatsApp** no primeiro dia, com as ferramentas que já existem: `sem_resposta_do_dono`, `aguardando_resposta`, `pendencias` e `quem_esfriou` (premissa: viram uma receita do agente e uma mensagem no grupo "🤖 Teo"). |
| A8 | **O Duo ainda não existe.** Vender o que não está pronto queima confiança. | 🟡 Média | No lançamento, o Duo entra como "trave R$ 69 hoje e ative quando abrir": entra na lista com o preço garantido, sem cobrar. |
| A9 | **O risco do número pessoal** (conexão não oficial) é a maior objeção latente. | 🟡 Média | Deixar claro na oferta (o anti-público em §5.6), com as travas como argumento: "lê muito, envia pouco, recusa disparo até a seu pedido". |
| A10 | **Dezembro.** A partir de cerca de 20/12, o profissional liberal entra em recesso. | 🟢 Baixa | O carrinho fecha em 20/12. Se a preparação atrasar, a janela inteira passa para 11 a 17/01/2027, com o mesmo roteiro e as datas deslocadas. |

---

## 2. Equação de valor por plano

`Valor = (Resultado sonhado × Probabilidade percebida) ÷ (Tempo até o resultado × Esforço e sacrifício)`

**Resultado sonhado, nas palavras do cliente:** "Nenhum cliente fica no vácuo. Eu não esqueço o que prometi e sei na hora quando a resposta que eu esperava chegou." A dor que a landing já traz é "Segunda, 9h: ele fechou com outro."

Notas de 1 a 10. Nos quadrantes de tempo e de esforço, quanto **maior** a nota, **melhor** (menos tempo, menos esforço).

### Solo (R$ 39) · quem já usa Claude ou ChatGPT

| Quadrante | Hoje | Depois da oferta | Como sobe |
|---|---|---|---|
| Resultado sonhado | 8 | 9 | Falar em "ninguém no vácuo" e "o que você prometeu", e não em "memória para o agente" (que é jargão). |
| Probabilidade percebida | 4 | 7 | 3 casos reais, Garantia do Esquecido, a demonstração do grupo e as travas mostradas. |
| Tempo | 6 | 9 | O Raio-X no primeiro dia: a pessoa vê em 1 hora quem está esperando resposta dela. |
| Esforço | 5 | 7 | Ativação 1:1, receitas prontas para o agente e o guia do Claude grátis. |

### Duo (R$ 69, em breve) · quem separa empresa e pessoal

Tem as mesmas notas do Solo, com +1 no resultado sonhado: "os dois WhatsApps numa memória só, e a mesma pessoa reconhecida nos dois". Por ora, a probabilidade fica em 3, porque o plano não existe. Por isso só entra como trava de preço.

### Completo (R$ 197 recomendado) · quem não usa IA ou quer a IA no WhatsApp

| Quadrante | Hoje | Depois da oferta | Como sobe |
|---|---|---|---|
| Resultado sonhado | 9 | 9 | "Uma secretária no seu WhatsApp: você manda um áudio no grupo e ela responde." |
| Probabilidade percebida | 3 | 6 | É o mais fraco: o cérebro próprio é novo. Precisa de demonstração em vídeo com áudio de verdade e de um caso real no beta antes de abrir (premissa). |
| Tempo | 7 | 9 | Não há agente para configurar. Conectou o WhatsApp, já pode perguntar no grupo. |
| Esforço | 8 | 9 | É o menor esforço de todos: fala por áudio, sem aplicativo novo. |

**Leitura:** o Completo tem o maior valor percebido por causa do denominador (quase não pede esforço). O Solo tem a melhor margem. Nos três planos, o gargalo é a **probabilidade percebida**, e o lançamento precisa ser montado para produzir prova.

---

## 3. Margem por plano

Custos do roadmap, mais imposto (Simples, cerca de 6%, premissa) e taxa do Asaas (média de cerca de 3%, est.). Chip da frota: de R$ 15 a 25 por número do Teo, rateado entre 30 e 40 clientes, dá de R$ 0,40 a 0,80 por cliente (est.). No Duo e no Completo, que têm 2 números, a IA de fundo foi multiplicada por cerca de 1,6 (est.). O "pesado" usa o teto de todas as faixas; no Completo, isso quer dizer as 30 perguntas por dia todos os dias.

| Plano | Preço | Custo leve | Custo pesado | Margem leve | Margem pesada |
|---|---|---|---|---|---|
| Solo | R$ 39 | R$ 10,90 | R$ 23,30 | R$ 28 (72%) | R$ 16 (40%) |
| Duo | R$ 69 | R$ 18,60 | R$ 39,00 | R$ 50 (73%) | R$ 30 (43%) |
| Completo **R$ 139** (atual) | R$ 139 | R$ 65,90 | R$ 108,30 | R$ 73 (53%) | **R$ 31 (22%)** |
| Completo **R$ 197** (recomendado) | R$ 197 | R$ 71,10 | R$ 113,50 | R$ 126 (64%) | R$ 84 (42%) |
| Completo **R$ 147** (fundador) | R$ 147 | R$ 66,60 | R$ 109,00 | R$ 80 (55%) | R$ 38 (26%) |
| Número extra | +R$ 29 | R$ 9 | R$ 17 | R$ 20 (69%) | R$ 12 (41%) |

Como foi feita a conta do Completo a R$ 197 (pesado): servidor 8 + IA de fundo 24 + cérebro 60 + transcrição 3 + chip 0,80 + imposto 11,82 + Asaas 5,91.

**Uso típico (est.):** um número ativo e o cérebro a cerca de 50% da franquia (cerca de R$ 25). No fundador a R$ 147, isso dá custo de cerca de R$ 50 e margem de cerca de R$ 97 (66%). A franquia de 30 perguntas por dia é o que protege o preço: **não aumentar a franquia no lançamento.**

**Observações para o Lucas:**
- A regra Hormozi de cobrar 10× o custo não fecha no varejo brasileiro de R$ 39. O que importa aqui é margem acima de 40% no pior caso. O Solo e o Duo passam. O Completo só passa a R$ 197.
- O anual (10 mensais) do Completo de fundador sai a R$ 1.470, ou R$ 122,50 por mês. No pior caso, a margem fica em cerca de 14% (est.). Aceito para a turma fundadora porque o dinheiro entra adiantado e o uso real fica abaixo do teto. O que acompanhar: o custo de IA por cliente do Completo nas 4 primeiras semanas.
- A IA de fundo é o custo que mais varia no Solo: quem está em muitos grupos chega aos R$ 15. O teto diário (`IA_TETO_DIARIO_USD`) e o teto de grupos por plano (PLANO-NICHOS) seguram esse custo.

---

## 4. O preço do Completo e a âncora

**Recomendação: R$ 197 por mês como preço cheio, e R$ 147 travado para os fundadores.** O anual segue a regra de 10 mensais: R$ 1.970 cheio e R$ 1.470 para fundador.

Por que não R$ 139:
1. **Margem** (§3): 22% no pior caso, e não sobra espaço para lançamento, cupom ou parceiro.
2. **Valor, não custo:** a comparação certa não é "Solo + Claude Pro". É "quanto custa ter alguém olhando o seu WhatsApp".
3. **Escada:** R$ 39, R$ 69 e R$ 197 deixam o Completo claramente "premium". Ele vira a âncora que faz o Solo parecer barato, e o Solo é onde está a melhor margem.

**Âncoras para a página (na ordem):**

| Alternativa | Custo por mês | Fonte |
|---|---|---|
| Assistente ou secretária de meio período | R$ 1.500 a 2.500 (est.) | mercado, CLT mais encargos |
| Um cliente perdido por "vácuo" (projeto residencial pequeno) | R$ 5.000 a 15.000 de honorário (est.) | a dor da landing |
| 30 min por dia procurando conversa e áudio: 11 h por mês × R$ 80/h técnica | cerca de R$ 880 (est.) | conta de tempo |
| Montar sozinho: Duo (R$ 69) + Claude Pro (cerca de R$ 110, est.) e configurar | cerca de R$ 179 | roadmap |
| **Completo: tudo pronto, por áudio, dentro do WhatsApp** | **R$ 197 (fundador: R$ 147)** | |

Frase de preço (pronta): *"Menos de R$ 5 por dia de fundador para ninguém mais ficar no vácuo. Uma secretária de meio período custa dez vezes isso, e não lê o seu WhatsApp às 23h."*

**Teste de preço (depois do lançamento):** de 01/2027 em diante, R$ 197 contra R$ 247 para quem chega pelo site (taxa de conversão × receita por lead, não só a conversão). Se a conversão a R$ 247 ficar acima de 80% da de R$ 197, sobe. O preço de fundador fica travado para sempre, sem reajuste anual enquanto a assinatura estiver ativa.

---

## 5. A oferta pronta

### 5.1 Nome

**Turma Fundadora do Teo · Ninguém no vácuo**

Pelo MAGIC do Hormozi: o motivo é o lançamento (fundadores), o público é quem trabalha pelo WhatsApp, o objetivo é ninguém no vácuo e o "container" é a turma. O prazo (7 dias) fica no subtítulo: *"Em 7 dias você sabe quem está esperando resposta sua, ou devolvemos tudo."*

### 5.2 Problemas → veículos de solução

| Problema do cliente | Veículo | Nome próprio | Como entrega | Já existe? |
|---|---|---|---|---|
| "Não sei quem está esperando resposta minha" | Varredura do histórico no primeiro dia | **Raio-X do WhatsApp** | Mensagem no grupo "🤖 Teo" mais uma receita para o agente | ◐ ferramentas existem, a receita é nova (premissa) |
| "Esqueço o que prometi" | Compromissos e cobrança | **Promessa Anotada** | Automático | ✅ |
| "Não vejo quando a resposta chega" | Vigia de resposta e pessoa importante | **Aviso na Hora** | Grupo "🤖 Teo" | ✅ |
| "Não sei configurar IA" | Ativação guiada | **Ativação em 20 minutos** | Videochamada 1:1 (fundadores) ou vídeo | 🔨 é agenda do Lucas |
| "Não tenho Claude nem ChatGPT pago" | Guia | **Claude grátis em 5 minutos** | Página e vídeo de 3 min | 🔨 |
| "Não sei o que pedir ao agente" | Receitas prontas | **Caderno de Receitas do Teo** (as 7h, fim do dia, antes da reunião) | Página no painel | 🔨 (pesquisa, oportunidade nº 5) |
| "Medo de perder o número" | Travas e transparência | **As 5 Travas** | Já está na landing | ✅ |
| "Medo de não servir" | Garantias | **7 dias + Garantia do Esquecido** | Termos | ◐ falta a cláusula do crédito |

### 5.3 O pacote (a tela de pilha)

| Componente | O que faz | Valor de referência (est.) |
|---|---|---|
| **Teo, no plano escolhido** | Memória do WhatsApp, e-mail e agenda, avisos no grupo, rascunho no seu tom, envio só com o seu ok | o preço do plano |
| Bônus de velocidade · **Raio-X do WhatsApp** no primeiro dia | Lista quem espera resposta sua, o que você prometeu e quem esfriou | R$ 300 (1 h de assistente revisando conversas) |
| Bônus de esforço · **Ativação 1:1 de 20 min** com o Lucas | Conecta o WhatsApp, o Google ou a Microsoft e o agente junto com você | R$ 200 |
| Bônus de esforço · **Caderno de Receitas** | 10 pedidos prontos para o Claude e o ChatGPT, incluindo tarefas agendadas | R$ 97 |
| Bônus de esforço · **Claude grátis em 5 minutos** (Solo) | Sem IA paga: o Teo funciona com o Claude Free (1 conector) | R$ 0 a mais por mês, para sempre |
| Bônus de prova · **Grupo dos Fundadores** (um grupo comum do WhatsApp, com quem quiser entrar) | Fala direto com quem faz o Teo e tem voto no que entra a seguir | inestimável, e é a retenção |
| **Preço travado** enquanto assinar | Sem reajuste anual. No Completo, R$ 147 no lugar de R$ 197 | R$ 600 por ano no Completo |
| **Duo a R$ 69 garantido** | Quem entra agora trava o Duo para quando ele abrir | |

**Valor total de referência:** cerca de R$ 1.200 no Completo (est.). Preço: R$ 147 por mês para fundador.

*Atenção: os valores de referência dos bônus são estimativas para a tela de pilha. Use-os só se o Lucas concordar que são defensáveis. A alternativa honesta é mostrar a pilha sem os R$ e deixar só a âncora da §4.*

### 5.4 Garantias (compatíveis com a política de reembolso)

1. **7 dias, dinheiro de volta, sem pergunta.** É a política atual (cláusula 1), sem mudança: uma vez por assinatura nova, com regra contra abuso por CPF e número.
2. **Garantia do Esquecido (proposta, condicional, em crédito):** *"Se nos seus primeiros 30 dias o Teo não te avisar de pelo menos uma coisa que você teria deixado passar (uma resposta que chegou, uma promessa, alguém esperando), o seu 2º mês é por nossa conta. É só escrever para teo@mail.koreos.pro."*
   - É um **crédito, não um reembolso**. Não mexe nas cláusulas 1, 2 e 6 da política. Precisa de uma cláusula nova nos Termos (a cláusula 11, junto da de reembolso, como o comentário do `reembolso/page.tsx` pede) e da aplicação manual de um mês grátis no Asaas (premissa: o mesmo mecanismo do mês grátis da indicação).
   - Custo máximo: um mês de serviço (de R$ 11 a 23 no Solo, de R$ 67 a 109 no Completo). Pedidos esperados: poucos, porque o Raio-X do primeiro dia já entrega o aviso (est.).
3. **Anti-garantia ("o Teo não é para você se"):** está em §5.6.

### 5.5 Escassez e urgência (todas verdadeiras)

| Mecanismo | O motivo real | Como comunicar |
|---|---|---|
| **100 vagas de fundador** | Capacidade do servidor e da frota de números do Teo preparada para o lançamento (A2), mais a ativação 1:1, que é o tempo do Lucas | "São 100 porque é o que o servidor e eu conseguimos ativar bem em dezembro. Quando acabar, acaba." Mostrar o contador de vagas real na página |
| **Carrinho fecha em 20/12, às 23h59** | Recesso. Depois disso, o preço de fundador do Completo não volta | "O preço de fundador sai do ar em 20/12. Depois, o Completo é R$ 197." |
| **A ativação 1:1 só vale para a turma** | O tempo do Lucas. Depois, a ativação vira vídeo | |
| **Clientes do KoreOS: até 31/01** | São a base da Fase 2 (A&E). Prazo maior e declarado, sem fingir que é o mesmo | E-mail próprio (§7) |

Proibido: contador que zera, "últimas vagas" falso, prazo que reabre. Se sobrarem vagas em 20/12, o carrinho **fecha assim mesmo**. A próxima turma só existe se for anunciada com um motivo novo (por exemplo, a abertura do Duo).

### 5.6 Para quem não é (texto pronto)

> O Teo **não é para você** se:
> - quer mandar a mesma mensagem para uma lista de contatos. O Teo recusa, mesmo quando o pedido é seu;
> - quer que a IA responda sozinha a todo mundo, sem você ver;
> - não pode correr nenhum risco com o seu número: o Teo se liga como o WhatsApp Web, por uma conexão não oficial, e lê muito e envia pouco para proteger o número, mas o risco existe e está nos Termos;
> - usa Gmail como e-mail principal e quer que o Teo leia a caixa: com o Gmail, o Teo recebe só o que você encaminhar.

### 5.7 Texto da tela de pilha (pronto para a página)

> **Turma Fundadora do Teo · Ninguém no vácuo**
> *Em 7 dias você sabe quem está esperando resposta sua, ou devolvemos tudo.*
>
> ✅ O Teo no seu WhatsApp, e-mail e agenda: avisa quem espera você, o que você prometeu e quando a resposta chegou
> ✅ **Raio-X do WhatsApp** no primeiro dia: a lista de quem ficou no vácuo
> ✅ **Ativação 1:1 de 20 minutos** comigo (Lucas), só para a turma
> ✅ **Caderno de Receitas** para o Claude e o ChatGPT
> ✅ **Claude grátis em 5 minutos**, para quem não tem IA paga
> ✅ **Preço travado** enquanto você assinar
> ✅ **7 dias** ou o dinheiro de volta, mais a **Garantia do Esquecido**
>
> **Solo** R$ 39 · **Completo** ~~R$ 197~~ **R$ 147** · **Duo** trave R$ 69 hoje e ative quando abrir
> 100 vagas · fecha em 20/12, às 23h59 · Pix, boleto ou cartão

---

## 6. Upsells, downsells e venda cruzada

| Momento | Oferta | Por quê |
|---|---|---|
| No checkout (complemento) | **Anual = 10 mensais** (2 meses grátis). Solo: R$ 390. Completo de fundador: R$ 1.470 | Dinheiro adiantado paga o servidor (KVM 4) e a mídia, e trava a retenção |
| Depois do 1º aviso útil (upsell) | **Número extra +R$ 29** (por exemplo, o WhatsApp da empresa, até o Duo abrir) | Já decidido, com margem de 41 a 69% |
| Quando o Solo usa muito o agente pelo celular (upsell) | **Do Solo para o Completo:** "pergunte por áudio no grupo, sem abrir o Claude" | A âncora já trabalhou na página |
| Quando o Duo abrir (upsell) | Os fundadores ativam o Duo a R$ 69 travado | Já está prometido na oferta |
| Fase 2 A&E (upsell, depois) | **Pacote Profissão +R$ 29** (proposta do PLANO-NICHOS, ainda não decidida) | Só vender quando o perfil existir |
| Achou o Completo caro (downsell) | **Solo + Claude grátis:** R$ 39 no total | Mantém o cliente e a melhor margem |
| Não quer assinar agora (downsell) | **Lista do Duo:** trava R$ 69 sem pagar nada | Vira lead para a próxima abertura |
| Cliente do Teo que é de A&E (venda cruzada) | **KoreOS** | O pacote Teo + KoreOS é o produto real do nicho (PLANO-NICHOS §4.2) |
| Indicação (continuidade) | O programa que já existe: 30 dias grátis para quem é indicado e um mês grátis para quem indica, depois da garantia | Já está na política, cláusula 2 |

---

## 7. A oferta para os clientes do KoreOS

**Nome:** *"Teo para quem já é KoreOS"*

| Item | O quê | Observação |
|---|---|---|
| 30 dias grátis | Em qualquer plano. A garantia de 7 dias conta a partir do 1º pagamento | Premissa: reaproveitar o período grátis da indicação com um link ou cupom do KoreOS |
| Preço de fundador até **31/01/2027** | O Completo a R$ 147 travado, e o Solo travado | O prazo é maior porque esta base é a da Fase 2, e isso é declarado |
| Mesmo login | Entra com a conta do KoreOS | Premissa: conferir se o login é compartilhado de fato (a landing diz "com o mesmo login") |
| Seu agente com os dois | O Claude conectado ao MCP do KoreOS e ao do Teo ao mesmo tempo: "o que o cliente da obra X pediu no WhatsApp e em que pé está o projeto" | Premissa: funciona hoje, ligando os dois conectores no Claude. A ponte nativa só vem na Fase 2 e **não deve ser prometida** |
| Piloto A&E | Convite para os 5 entrevistados e os 3 pilotos do perfil Arquitetura e Engenharia, com prioridade nas funções do nicho (aprovações, revisões de prancha, grupo de obra) | Já está no PLANO-NICHOS como regra de entrada |

**Canal:** e-mail para quem já é cliente do KoreOS (é comunicação a cliente, com descadastro) e um aviso dentro do KoreOS. **Nada de mensagem igual em massa pelo WhatsApp:** o produto prega o anti-disparo, e o lançamento precisa fazer o mesmo. No WhatsApp, só 1:1, escrito pelo Lucas, a quem ele conhece.

---

## 8. Plano de lançamento de 30 dias (01/12 a 30/12/2026)

**Tipo:** lançamento interno (base do KoreOS e rede do Lucas) com semente pública. **Meta:** 50 fundadores.

### 8.1 Calendário

| Fase | Datas | O que acontece |
|---|---|---|
| **Preparação** | 01 a 07/12 | Migrar para a KVM 4 (A2). Ajustar o site (A1). Página da Turma Fundadora com lista de espera e contador real. Cláusula da Garantia do Esquecido nos Termos. Receita do Raio-X. Caderno de Receitas. Guia do Claude grátis. Aquecer os números da frota. Juntar 3 casos com permissão (A3). Gravar o vídeo da demonstração com áudio no Completo |
| **Aquecimento** | 08 a 13/12 | Conteúdo diário (§8.2). E-mails para a base do KoreOS (08, 10 e 12/12). 1:1 do Lucas com 100 contatos quentes. **Demonstração ao vivo na quinta, 10/12, às 19h** (30 min: o grupo "🤖 Teo" funcionando de verdade, com perguntas). Meta: 250 pessoas na lista |
| **Abertura** | segunda, 14/12, às 9h | A lista recebe 24 h antes do público. O público entra na terça, 15/12, às 9h |
| **Meio do carrinho** | 16 e 17/12 | E-mail com o caso real e o Raio-X dos primeiros fundadores (com permissão), FAQ das objeções (risco do número, "já uso o ChatGPT", "não tenho IA", Gmail) |
| **Fechamento** | 18 a 20/12 | Aviso de 48 h (sexta, 18/12), de 24 h (sábado, 19/12) e as horas finais (domingo, 20/12: de manhã e às 20h). Fecha às 23h59, **sem prorrogar** |
| **Pós-lançamento** | 21 a 30/12 | Ativações 1:1, Raio-X de cada fundador e pesquisa no D+7 ("o que o Teo pegou?"), com pedido de depoimento. E-mail de "porta fechada" para quem não comprou, com o caminho que continua aberto: o Solo a R$ 39 e a lista do Duo |

### 8.2 Conteúdo do aquecimento

| Dia | Tema | Formato | Canal |
|---|---|---|---|
| 08/12 | A dor: "ele fechou com outro" | Carrossel com a conversa desenhada da landing | Instagram, LinkedIn |
| 09/12 | O mecanismo: "seu agente pensa, o Teo lembra" | Vídeo de 60 s gravando a tela | Instagram, LinkedIn, YouTube Shorts |
| 10/12 | Ao vivo: a demonstração | Live de 30 min | Instagram ou YouTube, mais o e-mail |
| 11/12 | As travas: "recusa disparo até quando eu peço" | Print do "Recusado" | LinkedIn |
| 12/12 | Prova: "o que o Teo pegou para mim esta semana" (Lucas) | Texto e prints com os nomes trocados | Todos |
| 13/12 | Quem é fundador e por que são 100 | Texto do Lucas (servidor, frota, ativação 1:1) | Todos, mais o e-mail |

### 8.3 E-mails (base do KoreOS e lista)

| Data | Assunto (proposta) | Função |
|---|---|---|
| 08/12 | "O que ficou no vácuo no seu WhatsApp esta semana?" | Dor e convite para a lista |
| 10/12 | "Hoje às 19h: o Teo funcionando ao vivo" | Live |
| 12/12 | "O que o Teo pegou para mim" | Prova |
| 14/12 | "Abriu: Turma Fundadora (a lista entra primeiro)" | Abertura |
| 16/12 | "3 perguntas que todo mundo fez" | Objeções |
| 18/12 | "48 horas: o preço de fundador do Completo sai do ar" | Urgência |
| 20/12 (de manhã) | "Fecha hoje às 23h59" | Fechamento |
| 20/12 (20h) | "Últimas horas" | Fechamento |
| 22/12 | "Porta fechada (e o que continua aberto)" | Quem não comprou |

### 8.4 Modelo de receita

| Métrica | Conservador | Meta | Agressivo |
|---|---|---|---|
| Leads (inscritos na lista e visitantes vindos da base) | 150 | 250 | 400 |
| Conversão para pagante (base morna, 7 dias de carrinho) | 15% | 20% | 25% |
| Fundadores | 22 | 50 | 100 (teto) |
| Mistura (est.) | 65% Solo e 35% Completo a R$ 147 | igual | igual |
| Receita média por fundador (est.) | R$ 77 | R$ 77 | R$ 77 |
| **MRR ao fechar** | **cerca de R$ 1.700** | **cerca de R$ 3.800** | **cerca de R$ 7.700** |
| Dinheiro adiantado do anual (20% dos fundadores, est.) | cerca de R$ 3.400 | cerca de R$ 7.700 | cerca de R$ 15.400 |

**Ponto de equilíbrio do lançamento (est.):** a KVM 4 (R$ 70 por mês no 1º ano) mais a mídia (até R$ 1.000) mais os chips (4 × R$ 20) ficam cobertos com cerca de 15 fundadores no 1º mês.

**Gargalo para o próximo marco:** a prova social. Com 10 depoimentos reais do D+7, a turma de janeiro converte melhor. O segundo gargalo é a ativação 1:1, que depende do Lucas e vira vídeo depois dos 100.

---

## 9. Os primeiros 100 leads com pouco dinheiro (Core 4)

| Canal (Core 4) | Ação | Leads esperados (est.) | Custo |
|---|---|---|---|
| **Contato quente** | O Lucas escreve **1:1 e à mão** para 100 pessoas que conhece (arquitetos, engenheiros, parceiros, fornecedores, amigos que vivem no WhatsApp), em lotes de cerca de 20 por dia. Roteiro: perguntar da dor ("quantos clientes você deixa no vácuo por semana?") antes de falar do Teo. **Nunca a mesma mensagem copiada** | 30 a 50 | R$ 0 |
| **Base do KoreOS** (quente) | E-mails de §8.3, aviso dentro do KoreOS, menção no assistente do KoreOS | 40 a 120 (premissa: depende do tamanho da base, que não conferi) | R$ 0 |
| **Conteúdo** | §8.2 mais a live. Publicar também onde já está quem usa Claude ou ChatGPT, o avatar ideal do Solo: grupos e fóruns brasileiros de IA, comunidades de MCP e Claude, LinkedIn. O vídeo do grupo "🤖 Teo" é o anúncio | 30 a 80 | R$ 0 |
| **Indicação** | Fundador que indica ganha o mês grátis do programa que já existe. Na turma, o convite vai com o link pessoal na mensagem de boas-vindas | 10 a 30 | um mês por indicação paga |
| **Pago** (só remarketing) | De R$ 500 a 1.000 em Meta Ads, só para quem visitou o site ou viu a live, mais um público parecido com a base do KoreOS | 20 a 60 | até R$ 1.000 |
| **Frio** | Fora agora. O produto vende o anti-disparo e o frio contradiz isso. Volta depois, se voltar, como 1:1 qualificado por nicho | | |

**Isca (lead magnet):** a *"Checklist do Vácuo: 7 lugares do seu WhatsApp onde o cliente fica esperando (e como achar em 5 minutos)"*, em PDF, para quem entra na lista de espera. É grátis de fazer e prepara o Raio-X, que é a versão automática da mesma checklist.

**Ritmo diário do Lucas (de 08 a 20/12):** 20 mensagens 1:1, uma publicação, responder todos os comentários e mensagens no mesmo dia. É a regra do Hormozi de volume, ajustada ao anti-disparo.

---

## 10. Retenção (o que segura os 100)

- **Marco dos 7 dias:** o Raio-X no D0, o primeiro "Aviso na Hora" até o D3 e a pesquisa no D7. Sem aviso útil até o D5, o Lucas fala com a pessoa (sinal de risco).
- **Sinais de cancelamento:** agente não ligado em 48 h (Solo), nenhuma pergunta em 7 dias, WhatsApp desconectado. Cada sinal gera um aviso para o Lucas no admin (premissa: a aba Teo → Assinantes mostra isso ou passa a mostrar).
- **Preço travado** é retenção por si: cancelar faz perder o preço de fundador. Dizer isso uma vez, na ativação, sem ameaçar.
- **Grupo dos Fundadores:** novidades e votação do que entra a seguir. É comunidade, e não disparo.
- **Meta:** 80% dos fundadores ativos no 3º mês (a mesma régua do PLANO-NICHOS).

---

## 11. Próximos passos (na ordem)

1. **Lucas decide:** Completo a R$ 197, com fundador a R$ 147 travado (ou mantém R$ 139 sabendo que fica com 22% no pior caso).
2. Migrar o servidor para a KVM 4 até 07/12 (A2).
3. Ajustar a landing: os 3 planos, a âncora, o Completo sem agente, a tela de pilha, a página da Turma Fundadora com contador (A1).
4. Escrever a cláusula da Garantia do Esquecido nos Termos (11) e conferir como dar o mês grátis no Asaas.
5. Montar a receita do Raio-X, o Caderno de Receitas e o guia do Claude grátis.
6. Juntar os 3 casos com permissão e gravar a demonstração do Completo com áudio.
7. Disparar o aquecimento em 08/12. Se algum item de 2 a 6 não estiver pronto até 07/12, passar tudo para 11 a 17/01/2027.

---

## Checklist de qualidade (Hormozi, CL-001)

- [x] Resultado sonhado claro ("ninguém no vácuo") · [x] Probabilidade tratada (casos, garantias, demonstração) · [x] Tempo (Raio-X no D0) · [x] Esforço (ativação, guia, receitas)
- [x] Âncora contra alternativas e contra o custo de não agir · [x] Bônus ligados ao resultado principal · [x] Reversão de risco crível e compatível com a política · [x] Escassez com motivo real, sem prorrogar
- [x] Modelo de receita explícito · [x] Margens por plano · [~] Custo de aquisição e valor do cliente ao longo do tempo: o custo de aquisição fica perto de zero no canal quente; o valor ao longo do tempo depende da retenção do 3º mês, que ainda não foi medida · [x] Gargalo apontado (prova social, depois a ativação 1:1)
- [x] Os 4 canais avaliados (o frio ficou de fora, com motivo) · [x] Isca · [x] Acompanhamento de quem não comprou
- [x] Dependência do Lucas apontada (a ativação 1:1 vira vídeo depois dos 100) · [x] Funciona com 10 vezes o volume, desde que o servidor e a frota cresçam (A2)
- [x] Próximos passos concretos
