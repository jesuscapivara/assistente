# Estudo de copy do lançamento do KoreOS Teo

Copy-squad (Xquads), 30/11/2026. Chefe: Cyrus (copy-chief). Especialistas acionados:
**Eugene Schwartz** (nível de consciência e sofisticação), **David Ogilvy** e **Claude Hopkins**
(headline, especificidade e prova), **Dan Kennedy** e **Joe Sugarman** (landing, oferta e objeções),
**Andre Chaperon** (sequência de e-mail), **Dan Koe** (LinkedIn) e **Gary Halbert** (convite curto).

Fontes lidas: `apps/web/src/app/(site)/page.tsx`, `componentes/site/faq.ts`, `componentes/site/Plano.tsx`,
`lib/planosTeo.ts`, o onboarding em `app/comecar/` (passos, Raio-X e Estudo do Teo),
`docs/planos/ROADMAP-PLANOS-E-CANAL.md`, `PLANO-NICHOS.md`, `PLANO-PRODUTO-MULTI-TENANT.md` e
`docs/pesquisa/PESQUISA-MERCADO-ASSISTENTES.md`.

Decisões que este estudo **não reabre**: nome KoreOS Teo ("Teo"); Solo R$ 39, Duo R$ 69 (em breve),
Completo R$ 139; anual a 10 mensais; 7 dias de garantia; nunca disparo em massa; envio só com o ok do
dono; sem Gmail; site muito visual.

Convenções deste documento:
- **(premissa)** marca o que não está nas fontes e o Lucas precisa confirmar.
- **[COLETAR: ...]** marca onde entra prova real. Nenhum depoimento ou número foi inventado.
- Nada de "MCP", "OAuth", "agente" ou "servidor" no texto de venda, salvo no FAQ técnico.

---

## 0. Diagnóstico do chefe (antes de escrever)

**Mídia:** landing de vendas + e-mail + LinkedIn + convite 1 a 1.
**Objetivo:** assinatura paga (o produto já cobra), com garantia de 7 dias como reversão de risco.

**Nível de consciência (Schwartz):** o público está **consciente do problema** e **inconsciente da
solução**. Todo profissional que vive no WhatsApp sabe que esquece de responder, perde o áudio com o
endereço e promete "te mando amanhã". Ninguém sabe que existe algo que lê o histórico que ele já tem
(a pesquisa confirma: nenhum dos quase 40 concorrentes faz isso). Logo, a página tem que **abrir pela
dor reconhecível** e **entrar rápido no mecanismo** (lê as conversas que você já tem, não é um número
novo).

**Sofisticação do mercado:** estágio 3 a 4. "Assistente de IA no WhatsApp" já foi prometido por
Luzia, Zapia, Meta AI, Nora. Promessa genérica ("seu assistente com IA") não funciona mais. O que
diferencia é o **mecanismo** e a **trava**:
1. Ele lê o WhatsApp que você já usa, com o histórico, e não é um contato-robô a mais.
2. Ele avisa no momento certo (quem respondeu, quem espera, o que você prometeu).
3. Nada sai sem o seu sim, e disparo em massa não sai nem a pedido.

**A grande ideia (big idea):** *o WhatsApp não tem memória; o Teo tem.* A página atual já achou isso
("O seu WhatsApp, finalmente com memória" e "Você não é desorganizado. O WhatsApp é que não tem
memória."). Está certa, mas está **enterrada sob a arquitetura técnica** (agente, MCP, três partes
ligadas). O trabalho é tirar a técnica da frente e pôr o resultado.

**A prova que já existe e a página não usa:** o **Raio-X do WhatsApp** do onboarding. Logo depois de
estudar as conversas, o Teo mostra em cards quantas pessoas estão sem resposta, o que a pessoa
prometeu e quem esfriou, e manda no grupo 🤖 Teo com letras para agir ("responde A"). É o "uau" do
produto e é prova **com os números do próprio cliente**, o que substitui depoimento enquanto o beta
não tem. Ele precisa virar o eixo da página e da campanha.

---

## 1. Crítica da página atual

### 1.1 Placar geral (8 critérios do squad)

| Critério | Nota | Justificativa (trecho real) |
|---|---|---|
| Headline para o leitor (Schwartz) | 7 | "O seu WhatsApp, finalmente com memória." é boa metáfora, curta e própria. Falta resultado concreto: memória para quê? |
| Lead nas 3 primeiras frases (Halbert) | 5 | O lead diz "O Teo lê o seu WhatsApp" (assusta quem tem medo de privacidade) e logo pede "pelo Claude ou pelo ChatGPT que já usa", o que exclui quem não usa IA, exatamente o público do Completo |
| Especificidade (Ogilvy) | 8 | Ótimos detalhes: "sexta, 18h12", "áudio de quatro minutos com o endereço no minuto três", "Bruno respondeu: segue a proposta assinada". É o ponto mais forte da página |
| Cada frase puxa a próxima (Sugarman) | 6 | A dobra 2 flui muito bem; a dobra 3 ("Três partes, ligadas", "No meio", "O cérebro") quebra o ritmo com diagrama técnico |
| Oferta clara (Kennedy) | 4 | Todo botão diz "R$ 39/mês", mas há dois planos à venda (Solo e Completo). Quem não usa IA lê R$ 39, depois descobre que precisa de Claude pago, ou que o plano dele é R$ 139. A oferta muda no meio da leitura |
| Bullets com curiosidade (Bencivenga) | 6 | Os 8 cards da dobra 5 são bons um a um, mas vêm planos, todos do mesmo peso, sem hierarquia (golpe e arquivo no Drive ao lado do aviso de resposta, que é o principal) |
| Fecho com urgência e CTA claro (Carlton) | 4 | "Respondido. O Teo lembra. Você decide." é bonito e não pede nada. O CTA "Criar minha conta" é genérico; não diz o que a pessoa ganha ao clicar |
| Eu compraria? (teste universal) | 6 | Quem já usa Claude compra. Quem não usa IA (a maioria do público-alvo, arquiteto, corretor, consultor) sai na dobra 3 achando que "não é para mim" |

**Composto: 46/80 (5,8). Veredito: boa base, precisa de reestruturação, não de troca de tom.**

**Falha fatal:** a página foi escrita para o plano Solo de antes de 29/11 (o agente é obrigatório) e
o Completo entrou só no card de preço. O hero, o "Como funciona" ("Esse passo é obrigatório: sem
agente, o Teo não tem com quem conversar") e todos os CTAs dizem a quem não usa IA que o produto não
é para ele, e só o FAQ corrige.

### 1.2 Seção por seção

| # | Seção (carimbo) | Nota | O que funciona | O problema |
|---|---|---|---|---|
| 01 | Abertura | 6 | Headline com metáfora própria; o aviso "Bruno respondeu... Você esperava isso desde terça" é a melhor demonstração da página | Pílula "Memória do WhatsApp para o seu agente de IA" é jargão; "O Teo lê o seu WhatsApp" ativa medo antes do benefício; o lead amarra ao Claude/ChatGPT e exclui o Completo; CTA só com R$ 39 |
| 02 | Caixa infinita | 9 | A melhor dobra. Três dores concretas, a cena "Segunda, 9h: ele fechou com outro." e a virada "Você não é desorganizado. O WhatsApp é que não tem memória." | Pequeno: a lista "Arquiteto, engenheiro, corretor, consultor" fica fria; vale "quem trabalha pelo WhatsApp". Falta uma ponte para a solução no fim |
| 03 | Como funciona | 4 | Os 3 passos numerados são claros | É diagrama de arquitetura ("Suas contas → No meio → O cérebro", "compatível com MCP"). O título "Seu agente pensa. O Teo lembra e faz." só faz sentido para quem já sabe o que é agente. "Esse passo é obrigatório" contradiz o Completo |
| 04 | Veja (demonstração) | 8 | Demo interativa do grupo 🤖 Teo é prova visual forte | O título "Veja o Teo trabalhando." é genérico; deveria prometer a situação ("Veja o Teo salvar um cliente que ia fechar com outro") |
| 05 | Na hora | 6 | Título forte ("Ele avisa na hora que importa."); "Não é um resumo de tudo: é o recado certo" é ótima diferenciação contra a Meta AI | 8 cards no mesmo peso; os três que vendem (resposta chegou, quem espera você, o que você prometeu) somem entre golpe e arquivo. A virada contra os "contatos-robô" é o diferencial número 1 e está no rodapé da dobra |
| 06 | Travas | 8 | "Nada sai sem o seu sim." é promessa forte; o card "Recusado: a mesma mensagem para 40 contatos não sai" é prova concreta e rara | Não responde a objeção que mais pesa depois do sim: "e o meu número pode ser bloqueado?". O texto "se liga como o WhatsApp Web" tranquiliza só pela metade |
| 07 | Preço | 5 | Âncora "Menos que um cliente que fecha com outro" é boa; o seletor anual com "2 meses grátis" ajuda | Título diz "A partir de R$ 39", mas os botões do resto da página só falam de R$ 39 e de Claude/ChatGPT; a pessoa precisa entender sozinha qual plano é o dela. A nota "Os R$ 39 são só do Teo. A IA você já paga" fala só do Solo |
| 07b | Garantia | 8 | "7 dias para ver se serve, ou o seu dinheiro de volta" + 3 passos é reversão de risco clara | Os 3 passos repetem "ligue o seu agente"; ligar a garantia ao Raio-X ("se o Raio-X não mostrar nada que valha, devolvemos") aumentaria a força |
| 08 | Perguntas | 7 | Respostas honestas, já com a pergunta "Não uso Claude nem ChatGPT. Serve pra mim?" | Falta a pergunta do bloqueio do número, a do "quanto tempo leva para configurar" e a do "meu cliente vai saber?". Usa "MCP" em 3 respostas |
| 09 | Fecho | 4 | Visual forte ("Respondido" com o limão) | Não resume a oferta nem dá motivo para agir agora; CTA igual ao do topo |

### 1.3 Crimes de copy encontrados

- **Jargão para público que não é de TI:** "agente de IA" (11 vezes), "compatível com MCP" (3), "cérebro" usado como termo técnico.
- **Verbo que assusta antes do benefício:** "O Teo lê o seu WhatsApp, o e-mail e a agenda" logo na segunda linha.
- **Oferta que muda no meio:** R$ 39 em todos os CTAs, R$ 139 só no card.
- **Feature-dump:** 8 cards de mesmo peso na dobra 5.
- **Diferencial enterrado:** "O Teo lê as conversas que você já tem" (contra o contato-robô) está no rodapé da dobra 5.
- **Prova não usada:** o Raio-X do onboarding não aparece no site.
- **CTA sem promessa:** "Criar minha conta" diz o que a pessoa faz, não o que ela ganha.

### 1.4 Lista de correções por prioridade

1. **Hero para os dois públicos** (Kennedy): tirar o "pelo Claude ou pelo ChatGPT" do lead e mostrar os dois caminhos já no hero ("Usa ChatGPT ou Claude? Ele usa o seu. Não usa IA? O Teo responde direto no WhatsApp.").
2. **Trocar a dobra "Como funciona" técnica por "Como começa" em 3 passos de resultado**, com o Raio-X como passo 3 (Schwartz: mecanismo em linguagem de leigo).
3. **Nova dobra "Raio-X"** logo depois da dor: o que você vê nos primeiros minutos, com cards de exemplo (Hopkins: demonstração no lugar de afirmação).
4. **CTAs com promessa e preço neutro:** "Quero o meu Raio-X →" e, embaixo, "A partir de R$ 39/mês · 7 dias de garantia".
5. **Hierarquizar a dobra "Na hora"** em 3 grandes (avisa, lembra, prepara) + 5 pequenos.
6. **FAQ com a pergunta do bloqueio do número**, honesta.
7. **Fecho com resumo da oferta** e a escolha entre os dois planos.

### 1.5 Ganhos rápidos (menos de 5 minutos cada)

- Pílula do hero: de "Memória do WhatsApp para o seu agente de IA" para "Assistente do seu WhatsApp".
- "O Teo lê o seu WhatsApp" → "O Teo acompanha as suas conversas do WhatsApp".
- Rodapé do CTA: "R$ 39/mês por Pix..." → "A partir de R$ 39/mês. Pix, boleto ou cartão. Sem fidelidade, 7 dias de garantia."
- Subir a frase "O Teo lê as conversas que você já tem. Não é um número novo." para o hero.
- Trocar "compatível com MCP" por "ou outro assistente de IA" em todo o texto de venda.

### 1.6 O que manter

A dobra 2 inteira, a cena "fechou com outro", a virada "O WhatsApp é que não tem memória", os
avisos desenhados com hora ("Teo · 13h45"), o rascunho com "Pode enviar / Ajustar / Descartar", o
card "Recusado", a âncora de preço e a garantia sem pergunta. São o melhor da página.

---

## 2. Nova landing (pronta para colar)

Estrutura nova (11 pranchas; `TOTAL = 11`). Cada bloco indica o `id` da `section` e onde entra no
`page.tsx` atual. Textos entre aspas retas são para o código; `<b>` e `<b className="grifo">`
seguem o padrão da página.

### 2.1 Headline: recomendada e alternativas

**Recomendada (Ogilvy + Schwartz, pergunta que o próprio produto responde):**

> **Quem está esperando resposta sua no WhatsApp? <b className="grifo">O Teo sabe.</b>**

Por quê: é a dor número 1 da pesquisa (vigia de resposta, oportunidade de maior valor), é a primeira
coisa que o Raio-X mostra, vale para Solo e Completo e para qualquer profissão, e cria curiosidade
que só se resolve assinando. Testável com um número no subtítulo depois que houver dado.

**Alternativas para teste A/B:**

1. **Memória (a atual, refinada):** "O seu WhatsApp, finalmente <b className="grifo">com memória.</b>" (manter como controle do teste)
2. **Perda (Halbert):** "Nenhum cliente esquecido <b className="grifo">no meio do WhatsApp.</b>"
3. **Mecanismo + trava (Sugarman):** "Um assistente que conhece as suas conversas do WhatsApp. <b className="grifo">E nada sai sem o seu sim.</b>"

### 2.2 Prancha 01 · Abertura (`#abertura`)

- Vertical: "O seu WhatsApp, com memória"
- Pílula: "Assistente do seu WhatsApp"
- H1: "Quem está esperando resposta sua no WhatsApp? <b className="grifo">O Teo sabe.</b>"
- Lead:

  > "O Teo acompanha as conversas que você já tem no WhatsApp, junto com a agenda e o e-mail. Ele avisa quem está esperando você, o que você prometeu e o que ficou de chegar, e deixa a resposta pronta no seu tom. Nada sai sem o seu sim."

- Linha de dois caminhos (logo abaixo do lead, dois chips com ícone):
  - 💬 "Já usa ChatGPT ou Claude? O Teo trabalha com o seu."
  - 🤖 "Não usa IA? O Teo responde direto no WhatsApp."
- Botão principal: "Quero o meu Raio-X →" (vai para `/cadastro`)
- Botão secundário: "Ver o Teo em ação" (vai para `#veja`)
- Miúdo do CTA: "A partir de R$ 39/mês. Pix, boleto ou cartão. Sem fidelidade e com 7 dias de garantia."
- Selo abaixo do miúdo (diferencial subido da dobra 5): "Não é um número novo nem um robô a mais: é o seu WhatsApp, com o histórico que já existe."
- Manter à direita: `TeoConversa`, o aviso do Bruno e o celular com "Quem tá esperando resposta minha?". Trocar o cabeçalho do celular de "Seu agente de IA" para "Você e o Teo" e o "quem" do balão de "Agente, com o Teo" para "Teo".

### 2.3 Prancha 02 · Caixa infinita (`#dor`)

Manter quase tudo. Ajustes:
- H2: "Seu WhatsApp virou uma <b>caixa de entrada infinita.</b>" (igual)
- Lead: "Cliente, fornecedor, família, grupo da obra e grupo da escola, tudo na mesma tela. Quem trabalha pelo WhatsApp sabe: o que importa chega no meio do resto e some para cima em meia hora."
- Os 3 cards e a cena "Segunda, 9h: ele fechou com outro." ficam iguais.
- Virada (igual): "Você não é desorganizado. <b>O WhatsApp é que não tem memória.</b>"
- Ponte nova, uma linha abaixo da virada: "O Teo é essa memória. E ela começa a trabalhar no primeiro dia."

### 2.4 Prancha 03 · Raio-X (nova, `#raio-x`)

Prova sem depoimento: o produto mostra ao cliente os números dele.

- Pílula: "Nos primeiros minutos"
- H2: "Primeiro, o Teo te mostra <b className="grifo">o que já escapou.</b>"
- Lead: "Assim que você conecta o WhatsApp e escolhe algumas conversas para ele estudar, o Teo monta o Raio-X do seu WhatsApp: quem ficou sem resposta, o que você prometeu e quem esfriou. E manda no seu grupo 🤖 Teo, pronto para agir."
- Quatro cards (copiar o visual do `RaioX.tsx`, com nomes de exemplo):
  - ⏳ "sem resposta sua" · número de exemplo · "A. Carla · há 3 dias" / "B. Seu Jorge · ontem" / "C. Fornecedor do piso · há 5 dias"
  - 🤝 "coisas que você prometeu" · "Carla: “te mando o orçamento amanhã”"
  - ❄️ "quem esfriou" · "Marina · 42 dias sem conversa"
  - 💬 "mensagens no mês" · número de exemplo
- Faixa de ação (visual de balão no grupo): "Responda no grupo com <b>responde A</b> e o Teo prepara a resposta. Ou <b>resolvi A</b>, e ele tira da lista."
- Miúdo: "Exemplo com nomes fictícios. O seu Raio-X usa as suas conversas e só você vê."
- [COLETAR: com autorização, os totais anônimos do Raio-X dos primeiros assinantes, por exemplo "em média, X conversas sem resposta encontradas no primeiro dia". Só publicar com dado real.]
- (premissa) Medir o tempo real entre conectar o WhatsApp e ver o Raio-X. Se for de fato poucos minutos, trocar "Nos primeiros minutos" pelo número medido.

### 2.5 Prancha 04 · Veja (`#veja`)

- Pílula: "Demonstração"
- H2: "Veja o Teo salvar <b className="grifo">o cliente de sexta.</b>"
- Lead: "Este é o grupo 🤖 Teo no seu WhatsApp. Ele avisa quem está esperando, prepara a resposta no seu tom e só envia quando você diz ok. Escolha uma situação e acompanhe."
- Componente `DemoWhatsApp` sem mudança.

### 2.6 Prancha 05 · Na hora (`#faz`)

- H2: "Ele avisa <b className="grifo">na hora que importa.</b>" (igual)
- Lead: "No grupo 🤖 Teo do seu WhatsApp, com notificação como qualquer conversa. Não é um resumo de tudo: é o recado certo, quando faz diferença."
- **Três cards grandes** (ícone maior, primeiro nível):
  1. 🔔 **"A resposta chegou."** "Esperava o retorno de alguém? O Teo avisa quando vem, e lembra você quando não vem."
  2. ⏳ **"Alguém espera você."** "Cliente, sócio, quem você marcar como importante. O Teo te chama antes de virar ‘desculpa a demora’."
  3. 🤝 **"Você prometeu."** "“Te mando amanhã sem falta.” O Teo anota o que você combinou e cobra você no dia."
- **Cinco cards pequenos** (segundo nível):
  - 📅 "Antes e depois da reunião": "Antes, quem vem e o que está em aberto. Depois, a pergunta: o que ficou definido?"
  - ✍️ "Rascunho no seu tom": "Escrito como você escreve para aquela pessoa. Você lê, ajusta e aprova."
  - 🎙️ "Áudio vira texto": "O áudio de quatro minutos vira texto, e o endereço do minuto três aparece na busca."
  - ⚠️ "Cheiro de golpe": "“Mudei de número, me faz um pix.” O Teo desconfia por você."
  - 📁 "Arquivo no lugar certo": "O arquivo da conversa vai para a pasta certa do seu Drive ou OneDrive. Não fica guardado no Teo."
- Avisos desenhados à direita: manter os três (13h45, golpe, 15h05).
- Bloco "E é só perguntar" (troca "E é só pedir ao seu agente"): "o que tem de pendente?" / "quem tá esperando resposta minha?" / "me avisa quando o Bruno responder" / "prepara o orçamento pro cliente"
- Miúdo abaixo das perguntas: "Pergunte no grupo 🤖 Teo (plano Completo) ou no ChatGPT ou Claude que você já usa (plano Solo)."
- Virada (fica, já que o selo do hero adianta a ideia): "Os assistentes que “têm WhatsApp” são, quase sempre, um contato-robô a mais, num número novo. <b>O Teo conhece as conversas que você já tem.</b>"

### 2.7 Prancha 06 · Como começa (`#como`, substitui o "Como funciona" técnico)

- Pílula: "Três passos, no celular"
- H2: "Liga em minutos. <b className="grifo">Trabalha todo dia.</b>" (premissa: confirmar o tempo médio de configuração; se passar de 15 minutos, usar "Liga numa tarde.")
- Passos (`passos3`):
  1. **"Conecte o WhatsApp"**: "Com um código, do mesmo jeito que o WhatsApp Web. Funciona no WhatsApp comum e no Business. O seu WhatsApp continua no seu celular, como sempre."
  2. **"Escolha como conversar"**: "Já usa ChatGPT ou Claude? Ligue o seu, e é por ele que você pergunta. Não usa? No plano Completo você conversa com o Teo direto no grupo 🤖 Teo, por texto ou áudio."
  3. **"Veja o seu Raio-X"**: "O Teo estuda as conversas que você escolher, conhece as suas pessoas e mostra o que está pendente. Daí em diante, ele avisa sozinho."
- Opcional abaixo (linha com logos): "Quer mais? Ligue a agenda e o Drive do Google, ou o Outlook e o OneDrive da Microsoft."
- **Remover** o diagrama "Suas contas → No meio → O cérebro" e a frase "Esse passo é obrigatório". Se o Lucas quiser manter o diagrama, levar para uma página "Como o Teo funciona por dentro", fora da landing.

### 2.8 Prancha 07 · Travas (`#sem-voce`)

- H2: "Nada sai <b>sem o seu sim.</b>" (igual)
- Lead: "O Teo foi feito para usar o WhatsApp como uma pessoa usa: lê muito e envia pouco. As travas abaixo valem para todo mundo, desde o primeiro dia, e ninguém desliga. Nem você."
- Os 5 credos ficam. Ajuste no 05: "Seus dados <b>são seus.</b>" / "Não usamos as suas conversas para treinar IA, e ninguém da equipe lê o que você conversa. Você baixa tudo e exclui quando quiser."
- Rascunho e "Recusado" ficam iguais.
- Linha final nova (autoridade sem inventar prova): "Feito pela equipe do KoreOS, o sistema de gestão de escritórios de arquitetura e engenharia, com o mesmo login." [COLETAR: número de escritórios que usam o KoreOS, se o Lucas autorizar publicar.]

### 2.9 Prancha 08 · Planos (`#preco`)

- H2: "Dois jeitos de ter o Teo. <b>Os dois custam menos que um cliente que fecha com outro.</b>"
- Lead: "Escolha pelo que você já usa. Os dois leem o seu WhatsApp, avisam no grupo 🤖 Teo e só enviam com o seu sim."
- Componente `Plano` (sem mudança de lógica). Texto sugerido para `TEXTO_DO_PLANO` em `lib/planosTeo.ts`:

```ts
export const TEXTO_DO_PLANO: Record<IdPlano, { frase: string; paraQuem: string; itens: string[] }> = {
  solo: {
    frase: "O Teo junto do ChatGPT ou do Claude que você já usa.",
    paraQuem: "Para quem já usa ChatGPT ou Claude",
    itens: [
      "1 WhatsApp",
      "Você pergunta pelo ChatGPT ou pelo Claude que já tem",
      "Avisos no grupo 🤖 Teo, com notificação",
      "Agenda, e-mail e arquivos na mesma memória",
    ],
  },
  duo: {
    frase: "Empresa e pessoal, cada um no seu lugar.",
    paraQuem: "Para quem tem dois WhatsApps",
    itens: ["2 WhatsApps: empresa e pessoal", "Tudo do Solo nos dois números", "A mesma pessoa reconhecida nos dois"],
  },
  completo: {
    frase: "Converse com o Teo direto no WhatsApp.",
    paraQuem: "Para quem não usa IA nenhuma",
    itens: [
      "Não precisa de ChatGPT nem de Claude",
      "Pergunte no grupo 🤖 Teo, por texto ou áudio",
      "Uso generoso por dia, que você acompanha na tela",
      "Avisos, agenda e arquivos, como no Solo",
    ],
  },
};
```

- Miúdo abaixo dos cards (substitui "Os R$ 39 são só do Teo..."): "No Solo, a inteligência é a do ChatGPT ou do Claude que você já assina, e não cobramos por ela de novo. No Completo, ela já vem incluída."
- (premissa) Âncora do Completo, só se o Lucas confirmar os preços do dia: "Sai mais barato que o Solo mais uma assinatura de IA, e sem configurar nada." Conferir o preço do ChatGPT Plus e do Claude Pro em reais antes de publicar.

### 2.10 Prancha 09 · Garantia (`#garantia`, hoje dentro de `#preco`)

- H3: "<b>7 dias</b> para ver se serve, ou o seu <b className="rb" data-rb="sub">dinheiro de volta.</b>"
- Texto: "Assine, conecte o WhatsApp e veja o seu Raio-X. Se nos 7 primeiros dias o Teo não mostrar nada que valha o que você pagou, cancele e devolvemos tudo, sem pergunta."
- Passos:
  1. "Crie a conta e assine por Pix, boleto ou cartão."
  2. "Conecte o WhatsApp e escolha como conversar."
  3. "Veja o Raio-X e pergunte o que está pendente."

### 2.11 Prancha 10 · Perguntas (`#faq`)

- H2: "Perguntas <b>de quem vai ligar o WhatsApp.</b>" (igual)
- Novo `FAQS` para `componentes/site/faq.ts` (ordem por peso da objeção; sem "MCP" fora da última):

```ts
import { DIAS_GARANTIA, PRECO_MENSAL } from "./constantes";

/** Perguntas da landing. Resposta honesta: nada que o produto não cumpra. Ordem por peso da objeção (copy-squad, 30/11/2026). */
export const FAQS: { q: string; a: string }[] = [
  {
    q: "Não uso ChatGPT nem Claude. Serve pra mim?",
    a: "Serve, no plano Completo. Nele você conversa com o Teo direto no grupo 🤖 Teo do seu WhatsApp, por texto ou áudio, com um uso generoso por dia que você acompanha na tela. Não precisa assinar nenhuma outra IA.",
  },
  {
    q: "Já pago o ChatGPT ou o Claude. Vou pagar IA duas vezes?",
    a: `Não. No plano Solo (R$ ${PRECO_MENSAL}/mês), você usa o ChatGPT ou o Claude que já tem, e o Teo dá a ele a memória do seu WhatsApp, da agenda e dos arquivos. Você pergunta por lá, como já faz. O Teo mostra o passo a passo para ligar.`,
  },
  {
    q: "Posso ter o meu número bloqueado?",
    a: "O Teo se conecta como o WhatsApp Web, que não é um caminho oficial para assistentes, então existe um risco. Ele é pequeno quando o uso parece de gente, e o Teo foi feito para isso: lê muito, envia pouco, só com o seu sim, com limite de envios por hora, menos envios nos primeiros dias e nada de mensagem em massa, nem se você pedir.",
  },
  {
    q: "Alguém do Teo lê as minhas conversas?",
    a: "Não. As suas conversas ficam num espaço separado para cada cliente, e ninguém da equipe lê o que você conversa. Elas não são usadas para treinar IA.",
  },
  {
    q: "O Teo manda mensagem sozinho?",
    a: "Não, a não ser que você queira. Toda resposta nasce como rascunho e só sai quando você aprova. Se quiser, pode dar autonomia a um contato específico, e só a ele. Mensagem igual para muita gente é recusada, mesmo a seu pedido, para proteger o seu número.",
  },
  {
    q: "As pessoas com quem eu converso vão saber?",
    a: "Não aparece nada para elas. O seu WhatsApp continua igual no seu celular. Quando uma resposta sai, ela sai do seu número, com o texto que você aprovou.",
  },
  {
    q: "Funciona no celular?",
    a: "Funciona. Os avisos chegam no grupo 🤖 Teo, que aparece no seu próprio WhatsApp, com notificação como qualquer conversa. Se preferir, também pelo Telegram ou por notificação do site.",
  },
  {
    q: "Funciona com o WhatsApp Business?",
    a: "Funciona com o WhatsApp comum e com o Business, com o histórico real, não um número novo.",
  },
  {
    q: "E o meu e-mail e a agenda?",
    a: "Você liga o Google (Agenda com Meet, Contatos e uma pasta no Drive) ou a Microsoft (Outlook e OneDrive). Para o Teo avisar o e-mail que chega do Gmail, basta encaminhar a caixa para ele.",
  },
  {
    q: "E os meus dados?",
    a: "São seus. Não treinam IA, os arquivos vão para o seu Drive ou OneDrive e não ficam guardados no Teo, e você pode baixar tudo e excluir a conta quando quiser. Os detalhes estão na política de privacidade, seguindo a LGPD.",
  },
  {
    q: "Como eu cancelo?",
    a: `Sem fidelidade: você cancela quando quiser, na própria tela. Se cancelar nos ${DIAS_GARANTIA} primeiros dias, devolvemos tudo o que você pagou, sem pergunta.`,
  },
  {
    q: "Quais assistentes de IA funcionam no plano Solo?",
    a: "O ChatGPT, o Claude e outros que aceitam conectores no padrão MCP. O Teo mostra o passo a passo de cada um. O Teo ainda está em beta: se algo não funcionar como você espera, escreva para teo@mail.koreos.pro.",
  },
];
```

(premissa) A resposta "Posso ter o meu número bloqueado?" segue o risco descrito na pesquisa (seção 5) e
o item F5.4 do plano do produto (aviso de risco no cadastro). O Lucas precisa aprovar o tom: é a
pergunta que mais trava a compra depois da de IA, e responder com honestidade vende mais que calar.

### 2.12 Prancha 11 · Feito por quem usa (nova, `#quem`, curta, antes do fecho)

- H2: "Feito para o nosso escritório. <b>Agora é para o seu.</b>" (premissa: confirmar que o Teo nasceu como assistente do próprio Lucas e desde quando)
- Texto: "O Teo começou como o assistente do Lucas, fundador do KoreOS, que vive entre obra, cliente e fornecedor pelo WhatsApp. Ele usa todos os dias. As travas que você viu acima nasceram desse uso: o que não pode sair sem querer, não sai."
- [COLETAR: foto do Lucas; um print real (anonimizado) do grupo 🤖 Teo dele; depois do beta, 3 depoimentos curtos com nome, profissão e cidade, com autorização por escrito. Pedir aos betas uma frase sobre "a primeira vez que o Teo me salvou".]

### 2.13 Fecho (`#fecho`)

- Mega: "Respondido" com o limão (igual)
- H2: "<span className="sr">Respondido. </span>O Teo lembra. <b className="grifo">Você decide.</b>" (igual)
- Texto novo acima do botão: "Hoje, alguém está esperando resposta sua. Amanhã, o Teo avisa você antes."
- Botões: "Quero o meu Raio-X →" (principal) e "Comparar os planos" (para `#preco`)
- Miúdo: "Solo R$ 39/mês · Completo R$ 139/mês · anual com 2 meses grátis · 7 dias de garantia."

### 2.14 Notas de conversão

- **Componente `Chamada`:** trocar o texto do botão e do miúdo uma vez só, e todas as pranchas herdam.
- **Teste A/B prioritário:** headline recomendada contra a atual (controle). Métrica: clique em "Quero o meu Raio-X" e assinatura em 7 dias.
- **Plano pré-selecionado:** se a pessoa clicar num chip do hero ("Já uso ChatGPT" ou "Não uso IA"), gravar em `CHAVE_PLANO_ESCOLHIDO` o plano certo, como o `Plano.tsx` já faz.
- **Carimbo "Prancha 01/11":** funciona com arquitetos e engenheiros; para outras profissões é neutro. Manter.
- **Urgência:** não há escassez real, então nada de "últimas vagas". A urgência é a dor ("alguém está esperando agora"). Se o Lucas quiser condição de lançamento, usar a promoção do admin com rótulo e data reais (decisão dele).

---

## 3. Sequência de 5 e-mails de lançamento

**Lista (premissa):** clientes do KoreOS e cadastros do Teo sem assinatura, todos com permissão de
receber e-mail da KoreOS. Remetente: Lucas, do KoreOS (`teo@mail.koreos.pro` ou o endereço do
Lucas). **Enviar pela ferramenta de e-mail marketing (Resend), nunca pelo Teo**: o próprio Teo recusa
e-mail com mais de 10 destinatários, e é assim que deve ser.

**Arquitetura (Chaperon):** um laço aberto por e-mail, uma ideia por e-mail, um só link. Quem assinar
sai da sequência.

| # | Dia | Papel | Assunto |
|---|---|---|---|
| 1 | D0 | Lançamento e grande ideia | O WhatsApp esqueceu. Eu também. |
| 2 | D2 | Dor + Raio-X | Segunda, 9h: ele fechou com outro |
| 3 | D4 | Objeção: segurança e controle | O que o Teo não faz (nem se você pedir) |
| 4 | D6 | Objeção: "não uso IA" / qual plano | Você não precisa entender de IA |
| 5 | D9 | Garantia e fecho | 7 dias e uma pergunta |

### E-mail 1 · D0

**Assunto:** O WhatsApp esqueceu. Eu também.
**Pré-cabeçalho:** Por isso eu construí o Teo.

> Oi, {primeiro_nome}.
>
> Você já abriu o WhatsApp numa segunda de manhã e achou, lá embaixo, uma mensagem de sexta que você leu, pensou "respondo já" e esqueceu?
>
> Comigo acontecia toda semana. Cliente, fornecedor, grupo da obra e família, tudo na mesma tela. O que importa chega no meio do resto e some para cima em meia hora.
>
> O problema não é você. É que o WhatsApp não tem memória.
>
> Então eu fiz uma. Chama Teo.
>
> O Teo acompanha as conversas que você já tem no WhatsApp e avisa, num grupo chamado 🤖 Teo, quem está esperando resposta sua, o que você prometeu e o que ficou de chegar. Ele deixa a resposta pronta no seu tom. E nada sai sem o seu sim.
>
> Hoje ele está aberto para todo mundo. A partir de R$ 39 por mês, com 7 dias de garantia.
>
> [Quero conhecer o Teo →]
>
> Daqui a dois dias eu te conto o que o Teo me mostrou no primeiro dia de uso. Não foi bonito.
>
> Lucas
> KoreOS
>
> P.S. Ele não é um número novo nem um robô a mais na sua lista. É o seu WhatsApp, com o histórico que já existe.

(premissa: o relato pessoal do Lucas precisa ser verdadeiro; ajustar o primeiro parágrafo à experiência real dele.)

### E-mail 2 · D2

**Assunto:** Segunda, 9h: ele fechou com outro
**Pré-cabeçalho:** E a mensagem estava lá desde sexta.

> {primeiro_nome}, uma cena que todo mundo que trabalha pelo WhatsApp conhece.
>
> Sexta, 18h12. "Conseguiu ver o orçamento? Preciso fechar até segunda."
> Lida. ✓✓
> Segunda, 9h. Ele fechou com outro.
>
> Prometi te contar o que o Teo me mostrou no primeiro dia. Ele monta uma coisa chamada Raio-X do WhatsApp: quantas pessoas estão sem resposta sua, o que você prometeu e não cumpriu ainda, e quem esfriou.
>
> O meu tinha [COLETAR: número real do Raio-X do Lucas no primeiro dia] pessoas esperando. Algumas há mais de uma semana.
>
> O Raio-X vai para o grupo 🤖 Teo com uma letra para cada pessoa. Você responde "responde A" e o Teo prepara a mensagem. Ou "resolvi A", e ele tira da lista.
>
> Não é sobre trabalhar mais. É sobre não perder o que já estava na sua mão.
>
> [Quero ver o meu Raio-X →]
>
> Lucas
>
> P.S. Se você está pensando "mas eu não quero um robô mandando mensagem por mim", ótimo. Eu também não. O próximo e-mail é sobre isso.

### E-mail 3 · D4

**Assunto:** O que o Teo não faz (nem se você pedir)
**Pré-cabeçalho:** As travas que ninguém desliga.

> {primeiro_nome}, quando falo do Teo, a primeira pergunta quase sempre é "e se ele mandar besteira para um cliente?".
>
> Ele não manda. Estas regras valem para todo mundo e ninguém desliga, nem eu, nem você:
>
> 1. Toda resposta nasce como rascunho. Sai quando você diz "pode enviar".
> 2. Autonomia, só se você der, e contato por contato.
> 3. Mensagem igual para muita gente não sai. Nem a seu pedido. Isso protege o seu número.
> 4. Existe limite de envios por hora, e menos envios nos primeiros dias.
> 5. Ninguém da equipe lê as suas conversas, e elas não treinam IA. Você baixa tudo e exclui quando quiser.
>
> E sobre o número: o Teo se conecta como o WhatsApp Web, que não é um caminho oficial para assistentes. Por isso ele foi feito para usar o WhatsApp como uma pessoa usa, lendo muito e enviando pouco. Prefiro te dizer isso agora a você descobrir depois.
>
> [Ver como o Teo funciona →]
>
> Lucas
>
> P.S. No próximo, uma boa notícia para quem nunca abriu o ChatGPT na vida.

### E-mail 4 · D6

**Assunto:** Você não precisa entender de IA
**Pré-cabeçalho:** Dois jeitos de ter o Teo.

> {primeiro_nome}, tem gente que me fala "parece ótimo, mas eu não uso essas coisas de IA".
>
> Não precisa. O Teo tem dois jeitos:
>
> 🤖 **Completo, R$ 139/mês.** Você conversa com o Teo direto no grupo 🤖 Teo do seu WhatsApp, por texto ou áudio. "O que tem de pendente hoje?" e ele responde ali mesmo. Nada para instalar, nenhuma outra assinatura.
>
> 💬 **Solo, R$ 39/mês.** Para quem já usa o ChatGPT ou o Claude. Você liga o Teo ao seu, e é por ele que pergunta. O Teo dá a memória, a sua IA dá as respostas.
>
> Nos dois, os avisos chegam no grupo 🤖 Teo, e nada sai sem o seu sim. No anual, são 2 meses grátis.
>
> [Escolher o meu plano →]
>
> Lucas
>
> P.S. Os dois têm 7 dias de garantia. No próximo e-mail eu explico como ela funciona, sem letra miúda.

### E-mail 5 · D9

**Assunto:** 7 dias e uma pergunta
**Pré-cabeçalho:** Último e-mail sobre o lançamento.

> {primeiro_nome}, este é o último e-mail sobre o lançamento do Teo.
>
> A pergunta é simples: quem está esperando resposta sua no WhatsApp agora?
>
> Se você soube responder de cabeça, o Teo talvez não seja para você.
>
> Se não soube, faz assim. Assine, conecte o WhatsApp e veja o seu Raio-X. Se nos 7 primeiros dias o Teo não mostrar nada que valha o que você pagou, cancele na própria tela e devolvemos tudo, sem pergunta.
>
> O risco é meu. A conversa esquecida é sua.
>
> [Começar com 7 dias de garantia →]
>
> Obrigado por ler até aqui.
> Lucas
>
> P.S. Qualquer dúvida, responde este e-mail. Sou eu que leio.

(premissa: confirmar quem lê as respostas; se não for o Lucas, trocar por "a equipe responde".)

**Gatilhos de segmentação:** clicou em "Escolher o meu plano" e não assinou em 48 h → um e-mail
extra, curto, só com o comparativo. Cliente KoreOS de escritório com mais de uma pessoa → variação
do e-mail 4 citando o Duo "em breve" (empresa e pessoal) e o grupo da obra.

---

## 4. Cinco posts de LinkedIn

Regras: primeira linha que para a rolagem, frases curtas, um link só no primeiro comentário (o
LinkedIn entrega menos post com link), poucos emojis, sem travessão. [COLETAR] onde precisar de foto ou
número real.

### Post 1 · Perfil do Lucas · história de origem (dia do lançamento)

> Eu perdi um cliente por causa de uma mensagem que eu li e esqueci de responder.
>
> Sexta, fim da tarde. "Consegue me mandar o orçamento até segunda?"
> Li no carro. Pensei "respondo em casa".
> Segunda de manhã ele tinha fechado com outro.
>
> Não foi preguiça. Foi o WhatsApp.
> Ele guarda tudo, mas não lembra de nada.
> Não sabe quem está esperando você, o que você prometeu, qual áudio tinha o endereço da visita.
>
> Então eu construí o Teo.
>
> Ele acompanha as conversas que eu já tenho no WhatsApp e me avisa, num grupo só dele, quem está esperando resposta minha e o que eu combinei. Deixa a resposta pronta no meu tom. E não envia nada sem o meu ok.
>
> Hoje ele está aberto para qualquer pessoa.
>
> Se você trabalha pelo WhatsApp, me conta: qual foi a mensagem que você esqueceu e custou caro?
>
> (link no primeiro comentário)

[COLETAR: o Lucas confirma ou troca a história por uma real dele. Foto: o Lucas com o celular, ou o print do grupo 🤖 Teo com nomes borrados.]

### Post 2 · Perfil do Lucas · o Raio-X (D+2)

> Quantas pessoas estão esperando resposta sua no WhatsApp agora?
>
> Eu achava que eram duas ou três.
> O Teo contou [COLETAR: número real].
>
> Ele monta um Raio-X do WhatsApp:
> quem ficou sem resposta,
> o que você prometeu,
> quem esfriou.
>
> E manda num grupo com uma letra para cada pessoa.
> "responde A" e ele prepara a mensagem.
> "resolvi A" e sai da lista.
>
> A sensação não é de produtividade.
> É de alívio. De parar de carregar isso na cabeça.
>
> Faz o teste mental: quem está te esperando agora?

[COLETAR: imagem do Raio-X com nomes fictícios, no visual dos cards.]

### Post 3 · Perfil do Lucas · as travas (D+4)

> A funcionalidade que eu mais gosto no Teo é uma que diz não.
>
> Peça para ele mandar a mesma mensagem para 40 contatos.
> Ele recusa. Mesmo sendo você pedindo.
>
> Parece estranho um produto recusar o pedido do cliente.
> Mas eu vi muita gente perder o número do WhatsApp por disparo em massa.
> E o seu WhatsApp pessoal vale mais que qualquer campanha.
>
> Então o Teo tem regras que ninguém desliga:
> toda resposta nasce como rascunho e só sai com o seu ok;
> autonomia só se você der, contato por contato;
> limite de envios por hora;
> nada de mensagem igual para muita gente.
>
> Um assistente bom não é o que faz tudo.
> É o que sabe o que não fazer.

### Post 4 · Perfil do Lucas · para arquitetos e engenheiros (D+6)

> Arquiteto e engenheiro trabalham em três lugares ao mesmo tempo: a prancheta, a obra e o WhatsApp.
>
> E o WhatsApp é o que mais dá problema.
> O cliente aprova a planta num áudio.
> O fornecedor promete o piso "pra semana que vem" no grupo da obra.
> O mestre manda a foto do problema às 7h.
> E tudo isso some para cima em meia hora.
>
> Eu sou da área e vivia isso.
> Por isso o Teo avisa:
> quando o cliente respondeu aquela proposta,
> quem está esperando você há dias,
> o que você prometeu e para quando.
>
> E antes da reunião ele te lembra o que está em aberto com aquela pessoa.
>
> Quem já usa o KoreOS para gerir o escritório agora tem o Teo para não perder o que acontece no WhatsApp. Mesmo login.

(premissa: confirmar a formação do Lucas para "Eu sou da área".)

### Post 5 · Página do KoreOS · anúncio oficial (dia do lançamento, repostar no D+9)

> Apresentamos o KoreOS Teo.
>
> O assistente do seu WhatsApp, com memória.
>
> 🔔 Avisa quem está esperando resposta sua.
> 🤝 Lembra o que você prometeu e para quando.
> ✍️ Deixa a resposta pronta no seu tom.
> 📅 Te prepara antes de cada reunião.
> 🔒 Nada sai sem o seu sim. Disparo em massa não sai nem a pedido.
>
> Dois jeitos de ter:
> Solo, R$ 39/mês, para quem já usa ChatGPT ou Claude.
> Completo, R$ 139/mês, para conversar com o Teo direto no WhatsApp, sem precisar de IA nenhuma.
>
> 7 dias de garantia. Sem fidelidade.
>
> teo.koreos.pro

[COLETAR: vídeo de 30 a 60 s da demo do grupo 🤖 Teo (pode ser gravado da própria `DemoWhatsApp`).]

---

## 5. Convite para clientes atuais do KoreOS (WhatsApp, sem dois-pontos)

**Como mandar:** pelo Lucas, uma pessoa por vez, trocando a primeira linha para cada cliente (o nome
como está no cadastro, sem apelido), e só para quem já conversa com ele. **Nunca em lote**: o próprio
Teo recusa texto parecido para mais de 3 conversas em 24 h, e a regra vale para o espírito do
lançamento também. Para a base inteira, o canal é o e-mail da seção 3.

**Versão curta**

> Oi, {Nome}. Lancei o Teo, um assistente que fica ligado ao seu WhatsApp e avisa quem está esperando resposta sua, o que você prometeu e o que ficou de chegar. Nada sai sem o seu ok. Como você já usa o KoreOS, queria que você fosse um dos primeiros. Tem 7 dias de garantia, e se não fizer sentido eu devolvo tudo. Posso te mandar o link?

**Versão com gancho de obra** (para escritório com obra em andamento)

> {Nome}, lembra daquela correria de aprovação e fornecedor pelo WhatsApp? Fiz o Teo para isso. Ele acompanha as suas conversas e avisa quando o cliente respondeu, quem está esperando você e o que você combinou com cada um. Responder só sai com o seu ok. É o mesmo login do KoreOS e tem 7 dias de garantia. Quer testar? Te mando o link.

(As duas não usam dois-pontos. Mandar o link só depois do "quero", para a conversa não parecer
disparo.)

---

## 6. O que coletar para a prova (lista única)

1. Raio-X real do Lucas no primeiro dia (número de pessoas sem resposta e promessas), com nomes borrados.
2. Totais anônimos do Raio-X dos primeiros assinantes, com autorização, para "em média, X conversas sem resposta no primeiro dia".
3. Tempo medido entre conectar o WhatsApp e ver o Raio-X; tempo médio de configuração completa.
4. Três depoimentos dos betas (nome, profissão, cidade, autorização por escrito), com a pergunta "qual foi a primeira vez que o Teo te salvou?".
5. Vídeo curto da demo do grupo 🤖 Teo e foto do Lucas.
6. Número de escritórios que usam o KoreOS, se puder ser publicado.
7. Preço em reais do ChatGPT Plus e do Claude Pro na data, se a âncora do Completo for usada.

## 7. Checklist de qualidade do squad

- [x] Headline para o leitor e é específica (pergunta que o produto responde)
- [x] Lead fisga nas duas primeiras frases e serve aos dois públicos
- [x] Benefício antes de recurso; jargão técnico fora do texto de venda
- [x] Oferta clara: dois planos, preços, anual, garantia
- [x] Reversão de risco (7 dias, sem pergunta) ligada ao Raio-X
- [x] Urgência sem escassez falsa
- [x] Objeções tratadas: IA, pagar em dobro, bloqueio do número, privacidade, envio sozinho
- [x] Nenhum depoimento ou número inventado; lacunas marcadas com [COLETAR] e (premissa)
- [x] Mensagens de WhatsApp sem dois-pontos
- [x] Nenhuma peça pede disparo em massa
