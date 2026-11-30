# Estudo de marca: posicionamento e mensagem do KoreOS Teo para o lançamento

*brand-squad (Xquads) · 30/11/2026 · Brand Chief roteando para Al Ries (categoria e posicionamento), Marty Neumeier (onliness), Archetype Consultant (arquétipo e voz), Donald Miller (StoryBrand), David Aaker e Kapferer (arquitetura de marca e auditoria) e Byron Sharp (ativos distintivos).*

**Fontes lidas:** `docs/planos/PLANO-PRODUTO-MULTI-TENANT.md`, `ROADMAP-PLANOS-E-CANAL.md`, `PLANO-NICHOS.md`, `docs/pesquisa/PESQUISA-MERCADO-ASSISTENTES.md`, `docs/marca/teo/apresentacao.html`, `apps/web/src/app/(site)/page.tsx`, `layout.tsx`, `marca.css`, `componentes/site/` (FAQ, planos, logo, header, rodapé, `TeoConversa`), `lib/planosTeo.ts`.

**Regras deste estudo:** as tasks pedem elicitação, mas o Lucas não estava disponível. Onde faltou entrada, usei as fontes e marquei **(premissa)**. Nenhum número de mercado, cliente ou depoimento foi inventado. As decisões já tomadas não foram reabertas: o nome KoreOS Teo, o domínio teo.koreos.pro, o limão Kore como mascote do KoreOS, o rosto aprovado do Teo, os tokens do KoreOS, a regra de nunca fazer disparo em massa, o envio só com o ok do dono e a ordem dos nichos.

**Escala de gravidade:** 🔴 alta (confunde a compra ou contradiz o produto) · 🟡 média (enfraquece o posicionamento) · 🟢 baixa (acabamento).

---

## 0. Resumo em 10 linhas

1. **Categoria para competir:** *a memória do seu WhatsApp*, com frame de entrada "assistente pessoal do WhatsApp". A palavra a possuir é **memória**, e o verbo é **lembrar**.
2. **Categorias a evitar:** chatbot de atendimento, automação ou disparo de WhatsApp, CRM, "IA que faz tudo" e ERP de nicho.
3. **Inimigo:** **o vácuo**. É o cliente que ficou sem resposta, a promessa que ninguém anotou e o "lido ✓✓" esquecido. A causa não é a pessoa, é o WhatsApp, que não tem memória.
4. **Onliness:** o Teo é o único assistente que lê o WhatsApp que você já tem, e não um número-robô novo, para lembrar quem espera, o que foi prometido e o que falta. E ele nunca envia nada sem o seu sim.
5. **Arquétipo:** Cuidador (o fiel escudeiro), com Cara Comum na voz. O rosto sem boca vira argumento: *escuta muito, fala pouco*.
6. **Promessa:** "Ninguém mais fica no vácuo." As provas são o histórico real lido desde o primeiro dia, as travas no código e o aviso no grupo 🤖 Teo, com notificação.
7. **Arquitetura de marca:** marca endossada. **Teo** é a marca que dirige e **KoreOS** é o fiador, sempre em segundo plano, fora do nicho de Arquitetura e Engenharia.
8. **Maior falha do site hoje:** a página vende dois produtos que se contradizem. O topo diz "você pergunta pelo Claude ou ChatGPT" e "sem agente o Teo não tem com quem conversar", e o plano em destaque é "Sem precisar de IA".
9. **Segunda falha:** o centro do "Como funciona" usa o limão do KoreOS com satélites, e o cabeçalho põe o logo do KoreOS maior que o Teo. Quem não é arquiteto lê "produto de outra empresa".
10. **As 5 correções principais estão na seção 12**, com texto pronto para colar.

---

## 1. Diagnóstico do Brand Chief

| Pergunta | Resposta |
|---|---|
| Estágio | Lançamento. O produto está no ar com cobrança (Asaas, f31 a f47), em beta e sem depoimentos |
| Desafio central | Posicionamento e mensagem: o produto mudou rápido, porque o plano Completo e o grupo 🤖 Teo entraram em 29/11, e a página ainda conta a história de antes |
| Indústria | Assistentes de IA pessoais e profissionais, no Brasil, ligados ao WhatsApp |
| Modelo | B2C/B2B pequeno (prosumer): o autônomo e o escritório de 1 a 10 pessoas pagam com o próprio cartão |
| Marca existente? | Sim, como endosso: KoreOS, uma marca de gestão para escritórios de arquitetura e engenharia, com o mascote limão Kore |

**Roteamento:** Ries para a categoria e o posicionamento, Neumeier para o onliness, Archetype Consultant para a voz, Miller para o roteiro, Aaker e Kapferer para a arquitetura e a auditoria. Sharp entra como contraponto: num lançamento, ser **distinto e reconhecível** pesa tanto quanto ser diferente, e isso define o que fazer com o rosto e o grupo 🤖 Teo.

---

## 2. Categoria (Al Ries)

### 2.1 A escada de categorias na cabeça do comprador

Quem vive no WhatsApp organiza as opções assim (leitura das fichas da pesquisa):

| Degrau mental | Quem ocupa | O que promete | Por que não serve ao Teo |
|---|---|---|---|
| "IA no WhatsApp" | **Meta AI** (nativa e grátis), Luzia, Zapia | Pergunte qualquer coisa a um contato-robô | O nº 1 é a dona da plataforma e é grátis. Brigar aqui é perder |
| "Chatbot de WhatsApp" | CRMs com WhatsApp Business, chatbots de API, Helena e Segura (seguros), Agente do Corretor | Atende **o cliente** em nome da empresa | O Teo não atende ninguém: trabalha **para o dono**. Associar a "bot" ainda traz o medo de banimento e de spam |
| "Automação e disparo" | Ferramentas de disparo, réguas | Mandar muito, para muitos | O Teo **recusa** disparo, até a pedido do dono. É o oposto |
| "Assistente de IA geral" | ChatGPT, Claude, Gemini, Copilot | Raciocinar, pesquisar, escrever | No Solo, eles são o **cérebro** do Teo, não rivais. Competir com eles confunde |
| "CRM pessoal" | Dex, Folk, Mesh | Fichas e keep-in-touch | Lêem o WhatsApp de forma rasa (Dex só as 5 últimas mensagens). A palavra "CRM" assusta o autônomo |
| "Assistente executivo de e-mail" | alfred_, Superhuman, Fyxer, Lindy | Triagem, follow-up, aprovação | Gringos, presos ao e-mail, sem WhatsApp |
| "Gestão do nicho" | Astrea, ADVBOX, Vobi, Projete.app | Prazos, obras, processos | Querem **tirar** a conversa do WhatsApp (Vobi). O Teo trabalha **dentro** dele |
| **Aberto** | **ninguém** | **Lembrar o que acontece no WhatsApp pessoal: quem espera, o que foi prometido, o que falta** | É aqui que o Teo entra |

Na matriz da pesquisa, as linhas em que **só o Teo** tem ✅ são estas: o WhatsApp pessoal na nuvem com fichas, a autonomia por contato com janela de veto, o teto de envios por hora e o cérebro do usuário por MCP. A conclusão da pesquisa também conta: proatividade e aprovação antes de enviar **já não diferenciam**, porque os grandes fazem as duas coisas. O diferencial é **o gatilho**, ou seja, avisos que nascem de mensagens reais do WhatsApp.

### 2.2 Estratégia escolhida: criar a subcategoria e possuir uma palavra

- **Estratégia:** criar categoria (*create-category*), ancorada num degrau que o comprador já entende.
- **Categoria a possuir:** **a memória do WhatsApp**. Por extenso, é "o assistente que lembra o seu WhatsApp".
- **Frame de entrada**, para quem chega frio: *assistente pessoal do WhatsApp*. Serve para anúncio e busca, mas a palavra que fica é sempre **memória**.
- **Palavra a possuir:** **memória**, com **lembrar** como verbo. A página já começou bem ("O seu WhatsApp, finalmente com memória") e o rodapé fecha com "O Teo lembra". Falta ser coerente no resto.
- **Ser o oposto do líder:** a Meta AI resume as não lidas. O Teo **lembra** o que você já leu e deixou passar. Resumo é sobre hoje, memória é sobre o que você deve.

### 2.3 O que evitar, por escrito (vale para site, anúncio e conversa de venda)

| Não dizer | Por quê | Dizer no lugar |
|---|---|---|
| "chatbot", "bot de atendimento", "atendente virtual" | Põe o Teo na categoria errada e acorda o medo de banimento | "assistente pessoal", "a memória do seu WhatsApp" |
| "automatize seu WhatsApp", "dispare", "escale" | É o contrário da trava anti-disparo | "lembra, avisa e prepara; você aprova" |
| "IA que faz tudo", "seu ChatGPT no WhatsApp" | Briga com a Meta AI e com os grandes | "lembra o que importa e avisa na hora" |
| "CRM" | O autônomo foge da palavra | "a ficha de cada pessoa" |
| "MCP" no título ou no topo | Jargão: só quem já usa entende | Letra miúda e página de ajuda: "funciona com o Claude ou o ChatGPT que você já usa" |
| "gestão", "ERP", "sistema" | É a gaveta do KoreOS, e confunde quem não é arquiteto | "assistente" |

---

## 3. Inimigo e problema

**O inimigo tem nome: o vácuo.** "Deixar no vácuo" é como o brasileiro chama a mensagem lida e não respondida. É curto, é nosso e é exatamente o que o Teo resolve.

| Nível (StoryBrand) | Formulação |
|---|---|
| Vilão | **O vácuo**: o cliente sem resposta, a promessa solta, o "lido ✓✓" que some para cima |
| Problema externo | O WhatsApp virou caixa de entrada infinita: cliente, fornecedor, família e grupo, tudo na mesma tela |
| Problema interno | A sensação de estar sempre devendo uma resposta a alguém, e o medo de ter esquecido justo quem importava |
| Problema filosófico | Quem confiou em você não deveria ficar no vácuo. **Você não é desorganizado: o WhatsApp é que não tem memória** (frase que já está no site e deve ser mantida) |

O inimigo é o vácuo, e **não** o WhatsApp. O Teo vive dentro do WhatsApp e precisa dele. A culpa vai para a falta de memória, nunca para a pessoa nem para a plataforma.

---

## 4. Posicionamento (Al Ries, com Neumeier)

### 4.1 Triângulo

- **Para quem:** profissionais e pequenos escritórios brasileiros que trabalham pelo WhatsApp pessoal ou Business. Na ordem dos nichos já decidida, primeiro advogados, depois arquitetos e engenheiros, depois psicólogos. O site horizontal serve a todos.
- **Frame de referência:** assistente pessoal do WhatsApp, a memória do WhatsApp.
- **Ponto de diferença:** lê o histórico real que você já tem (não é um número novo para quem você precisa escrever) e transforma em lembrete, aviso e rascunho. Nada sai sem o seu sim, e disparo em massa não sai nem a pedido.
- **Razões para acreditar:** as três provas da seção 6.

### 4.2 Declaração de posicionamento

> **Para** profissionais que trabalham pelo WhatsApp e não podem deixar cliente sem resposta, **o Teo é** a memória do seu WhatsApp **que** lembra quem está esperando você, o que você prometeu e o que ficou de chegar, e avisa na hora certa no próprio WhatsApp, **porque** lê as conversas que você já tem, e não um número novo, e nunca envia nada sem o seu sim.

**Variações:**

1. **Puxada pelo público:** "Para quem vive no WhatsApp com cliente, fornecedor e família na mesma tela, o Teo é quem lembra por você."
2. **Puxada pelo benefício:** "Ninguém mais fica no vácuo: o Teo avisa quem espera resposta, cobra o que ficou de chegar e prepara a resposta no seu tom, que só sai com o seu ok."
3. **Puxada pela categoria:** "O Teo é a memória do seu WhatsApp: tudo o que foi combinado, achado e lembrado na hora."

### 4.3 Onliness (Neumeier)

> **O Teo é o único** assistente pessoal **que** lê o WhatsApp que você já tem, e não um contato-robô novo, para lembrar quem espera, o que foi prometido e o que falta, **para** profissionais brasileiros que trabalham pelo WhatsApp, **numa época em que** o WhatsApp virou o escritório e as IAs grandes ainda não enxergam o que acontece lá dentro.

**Teste do "único":** nenhum dos quase 40 players da pesquisa junta os quatro: WhatsApp pessoal real, fichas por pessoa, avisos que nascem da conversa e envio só com aprovação, tudo na nuvem e em pt-BR. Os mais próximos cobrem um pedaço cada (Zapia, Beeper, OpenClaw, Dex e alfred_; veja a seção 5).

**Cuidado com o "único" em anúncio:** a frase vale como norte interno. Na peça pública, use "lê as conversas que você já tem", que é verificável, e não "o único do Brasil", que não dá para provar sem uma pesquisa formal **(premissa)**.

### 4.4 Taglines (5 a 8 palavras)

| Uso | Linha |
|---|---|
| Principal (manter) | **O seu WhatsApp, finalmente com memória.** |
| Assinatura (manter) | **O Teo lembra. Você decide.** |
| Campanha do inimigo | **Ninguém mais fica no vácuo.** |
| Variação de anúncio | Quem espera você, o Teo lembra. |

### 4.5 Como resolver os dois cérebros sem quebrar a promessa

Hoje existem dois produtos sob o mesmo nome: no Solo e no Duo o cérebro é o agente da pessoa, e no Completo é o do Teo. O posicionamento **não pode** depender do cérebro. A promessa é a memória, e o cérebro é a escolha de como conversar:

> **O Teo lembra e avisa. Para conversar com ele, você escolhe: pelo Claude ou ChatGPT que já usa (Solo, a partir de R$ 39), ou direto no WhatsApp, sem precisar de IA nenhuma (Completo).**

Daí sai a regra: **nenhuma frase do topo da página pode dizer que o agente é obrigatório.** "Seu agente pensa, o Teo lembra e faz" passa a ser a explicação do Solo, não a do produto.

---

## 5. Diferença para os concorrentes da pesquisa

| Concorrente | O que ele é | Onde o Teo é diferente (frase de venda) |
|---|---|---|
| **Meta AI** no WhatsApp | Nativa e grátis, resume as não lidas; o Meta One cobra pela IA no Brasil desde 15/09/2026 | "A Meta AI resume o que chegou hoje. O Teo lembra o que você leu e ficou devendo." |
| **Zapia** | Contato-bot (@zapia) com Radar; o centro migrou para app próprio; cérebro fechado | "Não é mais um contato para você conversar. O Teo trabalha nas conversas que você já tem." |
| **Luzia**, **Nora** | Contato-bot grátis ou por convite | Idem. O Teo não pede que ninguém mude de número nem de app |
| **ChatGPT, Claude, Gemini** | Raciocinam e agendam tarefas, mas não enxergam o WhatsApp | "O seu Claude não sabe quem está te esperando no WhatsApp. Com o Teo, sabe." (Solo) |
| **Dex, Folk** | CRM pessoal, WhatsApp raso, em inglês | "Não é CRM para alimentar: a ficha se monta sozinha a partir das conversas." |
| **alfred_, Superhuman, Fyxer, Lindy** | Follow-up e aprovação, só no e-mail | "O follow-up que eles fazem no e-mail, o Teo faz onde o brasileiro trabalha: no WhatsApp." |
| **OpenClaw, Beeper** | Técnico, auto-hospedado ou local, sem proatividade | "Sem instalar nada: conecta como o WhatsApp Web, e o aviso chega sozinho." |
| **Chatbots de atendimento e CRMs com WhatsApp Business** | Atendem o cliente em nome da empresa, muitas vezes com disparo | "O Teo não fala com o seu cliente no seu lugar. Ele te lembra de falar, e o que sai, sai com o seu sim." |
| **Vobi, Astrea, ADVBOX** (nichos) | Gestão do nicho, e a Vobi quer tirar a conversa do WhatsApp | "Não troca o seu sistema: é a ponte entre o WhatsApp e o que a profissão exige." (tese do `PLANO-NICHOS.md`) |

**Contraponto de Byron Sharp:** a diferença convence quem compara, mas a maioria não compara: lembra ou não lembra. Os **ativos distintivos** do Teo são o rosto sem boca da fatia, o grupo "🤖 Teo" fixado no topo do WhatsApp e a palavra "vácuo". Eles precisam aparecer **sempre iguais** em todo ponto de contato: site, anúncio, foto do grupo e avatar.

---

## 6. Promessa principal e três provas

**Promessa:** *Ninguém mais fica no vácuo. O Teo lembra quem espera você e avisa na hora, no seu próprio WhatsApp.*

| # | Prova | O que mostrar | Base nas fontes |
|---|---|---|---|
| 1 | **Lê o histórico real desde o primeiro dia** | Ao conectar, o Teo monta a ficha de cada pessoa a partir das conversas que já existem: quem é, como você fala com ela, o que está em aberto. A primeira pergunta ("quem está esperando resposta minha?") já volta com nomes | `page.tsx` (passo 1), plano multi-tenant F4.5, matriz da pesquisa |
| 2 | **As travas estão no código, não na boa vontade** | Rascunho primeiro e envio só com o sim. Disparo em massa recusado mesmo a pedido do dono (mais de 3 conversas parecidas em 24 h). Teto de envios por hora com aquecimento do número. Mensagem de terceiro nunca vira ordem | `CLAUDE.md` do código, `anti_disparo.ts`, `teto_envio.ts`, seção "Travas" do site |
| 3 | **O aviso chega onde você já está** | O grupo "🤖 Teo" no seu WhatsApp, com notificação de verdade: "Bruno respondeu", "a Carla espera desde quinta", "isso parece golpe" | `ROADMAP-PLANOS-E-CANAL.md`, Fase 1 |

**Provas de apoio (confiança):** os dados não treinam IA; o arquivo vai para o seu Drive ou OneDrive, não fica no servidor; você exporta e exclui a conta quando quiser; 7 dias de garantia; sem fidelidade.

**Prova que falta e não deve ser inventada:** números de clientes e depoimentos. O beta ainda não tem. Quando houver 3 pilotos, o primeiro depoimento deve ser **um caso de vácuo evitado**, com o nome e a profissão autorizados.

---

## 7. Arquétipo e tom de voz (Archetype Consultant, com Kapferer)

### 7.1 Arquétipo

- **Primário: Cuidador**, na forma do *fiel escudeiro*. Lembra, protege (do golpe, do disparo, do banimento) e nunca age pelas costas. Encaixa no nome: Teófilo quer dizer "amigo de Deus", e a referência fica no subtexto, sem nunca ser explicada na comunicação, como já foi decidido.
- **Secundário: Cara Comum.** Fala como gente, com humor seco do dia a dia ("o áudio de quatro minutos, com o endereço no minuto três"). Nada de mística de IA.
- **Arquétipo a evitar: Mago.** A promessa de "IA mágica que faz tudo sozinha" é a da categoria errada e contradiz "nada sai sem o seu sim".

### 7.2 O rosto como argumento

O rosto aprovado tem **olhos e não tem boca**. Isso vira um princípio de marca, sem mexer no desenho:

> **O Teo escuta muito e fala pouco.** Lê tudo, envia pouco, e só com o seu sim.

É a mesma frase que o site já usa para explicar o risco do WhatsApp ("lê muito e envia pouco"). Agora ela também explica o rosto, a personalidade e a segurança. As expressões (ouvindo, pensando, concentrado, curioso, dormindo) dizem o estado do Teo sem precisar de texto.

### 7.3 Prisma de identidade (Kapferer), resumido

| Faceta | O Teo |
|---|---|
| Físico | A fatia de limão com olhos e sem boca, os tokens Kore (lima `#C1D332`, preto, rosa, polpa), o grupo 🤖 Teo |
| Personalidade | Atento, discreto, leal, com humor seco |
| Cultura | Brasileira de WhatsApp: áudio longo, grupo da obra, "me faz um pix" |
| Relação | Escudeiro: prepara, lembra, protege. Quem decide é sempre o dono |
| Reflexo (como o cliente quer ser visto) | O profissional que responde a tempo e cumpre o que promete |
| Autoimagem | "Não estou mais devendo ninguém." |

### 7.4 Regras de voz

| Faça | Não faça |
|---|---|
| Frases curtas, verbo na frente: "A Carla espera desde quinta." | Jargão técnico no topo: MCP, OAuth, multi-tenant, LLM |
| Fale do nome da pessoa e do fato: "Bruno respondeu com a proposta assinada" | Promessa vaga: "aumente sua produtividade em 10x" |
| Humor seco do cotidiano, uma vez por bloco | Piada no aviso de golpe ou na cobrança |
| "Você decide", "com o seu sim", "só se você quiser" | Dar a entender que o Teo age sozinho |
| Emoji como ícone funcional (⏰ ⚠️ 📝 💬), um por aviso | Emoji decorativo em fila |
| Português do Brasil coloquial e correto ("tá" só em fala citada) | Inglês: "follow-up", "insights", "inbox". Diga "cobrança", "aviso", "caixa" |
| Avisos sem saudação e direto ao ponto (o dono já espera o Teo) | "Olá! Tudo bem? Passando para avisar que…" |

**Exemplo de aviso no tom certo:** "⏰ Reunião com a Carla às 14h. Em aberto: o orçamento que você prometeu na quinta."

---

## 8. Roteiro StoryBrand em uma página (Donald Miller)

| Bloco | Texto |
|---|---|
| **1. Personagem (o que ele quer)** | Você, que trabalha pelo WhatsApp, quer responder a tempo e cumprir o que promete, sem viver grudado no celular |
| **2. Problema** | *Vilão:* o vácuo. *Externo:* cliente, fornecedor, família e grupo na mesma tela, e o que importa some para cima em meia hora. *Interno:* a sensação de estar sempre devendo uma resposta. *Filosófico:* você não é desorganizado, o WhatsApp é que não tem memória |
| **3. Guia: empatia** | "A gente também perdia cliente no vácuo do WhatsApp." O Teo nasceu como o assistente de um engenheiro que trabalhava pelo WhatsApp **(premissa: confirmar com o Lucas se a origem pode ser contada)** |
| **3. Guia: autoridade** | Travas no código (nada sai sem o seu sim, disparo recusado), dados que não treinam IA e a equipe do KoreOS por trás |
| **4. Plano em 3 passos** | **1.** Conecte o WhatsApp, como no WhatsApp Web. **2.** Escolha como conversar: pelo seu Claude ou ChatGPT, ou direto no grupo do Teo. **3.** Receba os avisos no grupo 🤖 Teo e aprove o que sai |
| **4. Plano de acordo (o que reduz o medo)** | Nada sai sem o seu sim. Disparo em massa não sai nem a pedido. Seus dados não treinam IA. 7 dias de garantia, sem fidelidade |
| **5. Chamada direta** | **Criar minha conta** |
| **5. Chamada de transição** | **Ver o Teo trabalhando** (a demonstração no WhatsApp) |
| **6. Fracasso (o que está em jogo)** | O cliente que fecha com outro na segunda, a promessa esquecida, o pix para o golpista que "mudou de número" |
| **7. Sucesso** | Fim do dia com tudo **respondido**: ninguém esperando, nada prometido sem dono, o aviso certo na hora certa |
| **Transformação (identidade)** | De "estou sempre devendo resposta" para **"comigo ninguém fica no vácuo"** |

**Frase-resumo (one-liner):** *Quem trabalha pelo WhatsApp sempre deixa alguém no vácuo. O Teo lê as conversas que você já tem, lembra quem espera e o que você prometeu, e avisa na hora, sem enviar nada sem o seu sim. É o fim do vácuo.*

---

## 9. Arquitetura de marca: Teo e KoreOS (Aaker)

### 9.1 Decisão recomendada: marca endossada, com o Teo na frente

No espectro de Aaker (casa de marcas, endossada, submarca, marca-mãe), o Teo fica como **marca endossada**:

- **Teo dirige a compra.** É o nome dito no dia a dia, é o rosto e é o grupo. O nome formal **KoreOS Teo** (decisão já tomada) continua em contrato, cobrança, rodapé e título da página.
- **KoreOS endossa.** Dá a garantia de que há uma empresa séria por trás (CNPJ, suporte, o mesmo cuidado com o WhatsApp). **Não** traz a categoria "gestão para arquitetura e engenharia".

**Por que não submarca** ("KoreOS Teo" sempre junto e com peso igual): para o advogado e para o psicólogo, que são o 1º e o 3º nicho, "KoreOS" lê como "software de escritório de arquitetura". A submarca empurraria o Teo para a gaveta errada.

**Por que não casa de marcas** (Teo sem KoreOS): o Teo está em beta e sem depoimentos. O fiador vale mais agora do que vai valer depois. E já foi decidido usar teo.koreos.pro e os tokens Kore.

### 9.2 Regras práticas

| Ponto de contato | Como aparece |
|---|---|
| Logo do site | **Rosto do Teo (fatia) + "Teo"** grande, com "do KoreOS" ou "um produto KoreOS" pequeno ao lado ou embaixo. Hoje é o contrário: o logo do KoreOS com 124 px e "Teo" como apêndice |
| Mascote no site do Teo | A **fatia** (forma A) é o sinal do Teo. O limão inteiro com satélites é o Kore, ou seja, o KoreOS. A animação de abertura (`TeoConversa`, limão que vira duas fatias), aprovada em 29/11, pode ficar, porque conta justamente a origem da família |
| Título e meta | "Teo · o seu WhatsApp com memória · um produto KoreOS" |
| Perfil do número da frota | "Teo · KoreOS" (já previsto no roadmap); a foto é o rosto do Teo, não o limão Kore |
| Frase de confiança | "Feito pela equipe do KoreOS, que já cuida da gestão de escritórios." Fica **na seção de travas e no rodapé**, nunca no topo |
| Nicho de Arquitetura e Engenharia | O endosso **inverte de peso**. Para cliente do KoreOS, "o Teo é o assistente de WhatsApp do seu KoreOS" (venda cruzada do `PLANO-NICHOS.md` §4.2). Isso vai para uma página ou campanha própria, não para a página geral |
| Advocacia e Psicologia | KoreOS só no rodapé e na página legal |

---

## 10. Auditoria da página atual (`apps/web/src/app/(site)/page.tsx`)

### 10.1 Placar resumido

| Dimensão | Nota | Comentário |
|---|---|---|
| Clareza da promessa (topo) | 7/10 | "O seu WhatsApp, finalmente com memória" é forte e já possui a palavra certa |
| Coerência com os planos | 3/10 | O topo e o "Como funciona" contradizem o plano em destaque (Completo) |
| Distinção visual do Teo | 4/10 | O logo e o mascote do KoreOS dominam, e o rosto do Teo quase não aparece fora da animação |
| Inimigo e dor | 8/10 | "Caixa infinita" e "fechou com outro" funcionam. Falta dar nome ao vilão |
| Provas e confiança | 6/10 | As travas são ótimas. Falta falar do risco do número e da diferença para a Meta AI |
| Tom de voz | 8/10 | Direto, brasileiro, com bom humor ("Boa sorte achando de novo") |
| **Coerência geral** | **6/10** | Boa base. O problema maior é a página contar a história anterior ao Completo |

**O que proteger:** o título do topo; a frase "Você não é desorganizado. O WhatsApp é que não tem memória."; a cena "Segunda, 9h: ele fechou com outro."; as cinco travas numeradas; o rascunho com "Pode enviar / Ajustar / Descartar"; a recusa de 40 contatos; o fecho "Respondido"; "O Teo lembra. Você decide."; a ausência de depoimento inventado.

### 10.2 Achados, gravidade e correção pronta

| # | Gravidade | Onde | Achado | Correção pronta |
|---|---|---|---|---|
| A1 | 🔴 | Topo, pílula e texto de apoio | "Memória do WhatsApp **para o seu agente de IA**" e "Você pergunta pelo Claude ou pelo ChatGPT que já usa" falam só do Solo. Quem não usa IA, que é o público do plano em destaque, sai no primeiro segundo | **Pílula:** "Assistente pessoal do WhatsApp". **Apoio:** "O Teo lê o seu WhatsApp, o e-mail e a agenda e avisa na hora: quem espera resposta sua, o que você prometeu e o que ficou de chegar. Converse com ele pelo Claude ou ChatGPT que você já usa, ou direto no WhatsApp. Nada sai sem o seu sim." |
| A2 | 🔴 | Como funciona, passo 3 | "Esse passo é obrigatório: sem agente, o Teo não tem com quem conversar." É falso no Completo | **Título:** "Escolha como conversar". **Texto:** "Pelo Claude, ChatGPT ou outro compatível com MCP que você já usa (Solo), ou direto no grupo do Teo, por texto ou áudio, sem precisar de IA nenhuma (Completo)." |
| A3 | 🔴 | Como funciona, título e diagrama | "Seu agente pensa. O Teo lembra e faz." e o bloco "O cérebro: Seu agente de IA" apresentam o agente como parte obrigatória do produto | **Título:** "O Teo lembra e faz. **Você escolhe quem conversa.**" No terceiro bloco do diagrama, "O cérebro" vira "Quem conversa: o seu Claude ou ChatGPT, ou o próprio Teo" |
| A4 | 🔴 | Chamada (botão) e texto do preço | O texto sob o botão fixa "R$ 39/mês", e o preço diz "Os R$ 39 são só do Teo. A IA você já paga no Claude…", o que contradiz o Completo (R$ 139 com cérebro incluído) | **Sob o botão:** "A partir de R$ 39/mês. Pix, boleto ou cartão, sem fidelidade e com 7 dias de garantia." **No preço:** "No Solo, os R$ 39 são só do Teo e a IA é a que você já paga. No Completo, o cérebro do Teo já vem incluído." |
| A5 | 🔴 | Cabeçalho (`Logo.tsx`) | O logo do KoreOS (124 px) domina e "Teo" vira apêndice. Para o advogado e o psicólogo, a página parece ser de "software para arquitetos" | Lockup com o **rosto do Teo (fatia) + "Teo"** grande e "do KoreOS" pequeno. O SVG da fatia já existe em `docs/marca/teo/teo-pequeno.svg`. Não exige logo novo, só reordenar o peso |
| A6 | 🟡 | Como funciona, centro do diagrama | `MascoteKore` (o limão do KoreOS com satélites de "pendências do escritório") ocupa o lugar do Teo | Trocar pela **fatia do Teo** com a expressão "concentrado" (mesmos olhos e motor, sem satélites). O limão inteiro fica para a abertura (`TeoConversa`) e para o fecho |
| A7 | 🟡 | Seção "Na hora", frase de virada | "Os assistentes que 'têm WhatsApp' são, quase sempre, um contato-robô a mais, num número novo." Agora o próprio Teo tem um número da frota no grupo 🤖 Teo, e um leitor atento vê a contradição | "Os outros assistentes 'com WhatsApp' são um contato-robô para você conversar. **O Teo trabalha nas conversas que você já tem**, e o número dele só fala com você, no seu grupo." |
| A8 | 🟡 | Seção da dor | "Arquiteto, engenheiro, corretor, consultor" não cita o 1º nicho (Advocacia) e cita o corretor, que fica para depois (nicho mais outbound) | "Advogado, arquiteto, engenheiro, psicólogo, consultor: cliente, fornecedor, família e grupo, tudo na mesma tela." |
| A9 | 🟡 | Seção da dor (vilão sem nome) | A dor está bem descrita, mas o inimigo não tem nome que gruda | Acrescentar antes da virada: "Isso tem nome: **vácuo**. E quem fica no vácuo procura outro." Usar "vácuo" também no anúncio e no aviso ("A Carla está no vácuo desde quinta") |
| A10 | 🟡 | Travas, texto de apoio | "Feito pela equipe do KoreOS, **com o mesmo login**." O plano multi-tenant diz "login próprio" (sistema à parte), e "mesmo login" não significa nada para quem não usa o KoreOS | **Conferir com o Lucas (premissa).** Se o login for próprio: "Feito pela equipe do KoreOS, empresa brasileira de software de gestão." Se for o mesmo, a frase vai para uma página do nicho de Arquitetura e Engenharia |
| A11 | 🟡 | Perguntas (FAQ) | Faltam as duas perguntas que travam a compra nesta categoria: o risco de bloqueio do número (a pesquisa diz que é o pior cenário, e o plano pede o aviso) e a diferença para a Meta AI | **"Meu número pode ser bloqueado?"** O Teo se liga como o WhatsApp Web, que não é o canal oficial da Meta para automação. Por isso ele foi feito para ler muito e enviar pouco: só com o seu sim, nunca em massa, com limite por hora e menos envios nos primeiros dias. O risco não é zero, e a gente prefere dizer isso agora. **"Qual a diferença para a Meta AI do WhatsApp?"** A Meta AI resume o que chegou. O Teo lembra o que você leu e ficou devendo, conhece cada pessoa pelo histórico e avisa quando alguém responde ou quando um prazo vence. |
| A12 | 🟡 | "Na hora", cartão "Rascunho no seu tom" | "O agente escreve como você escreve" vale só para o Solo | "O Teo prepara a resposta como você escreve para aquela pessoa, pelo seu agente ou pelo cérebro do Teo. Você lê, ajusta e aprova." |
| A13 | 🟢 | "Na hora", texto de apoio | "No grupo do Teo no seu WhatsApp, no Telegram ou por notificação no celular": o Telegram ficou fora do beta (F4.3) e é só reserva no roadmap | "No grupo 🤖 Teo, no seu próprio WhatsApp, com notificação. (Telegram e notificação do site como reserva.)" |
| A14 | 🟢 | Pergunta "Preciso de convite?" | Diz "Teo ainda está em beta" no fim do FAQ, mas não há selo de beta no topo. Honestidade de beta é ativo, não fraqueza | Pílula pequena no cabeçalho: "Beta aberto". Mantém a promessa honesta do comentário do código ("sem depoimento… está em beta") |
| A15 | 🟢 | Comentários do código | Os comentários de seção ("04 · O que ele faz", "05 · Nada sai") não batem com os carimbos (5/9, 6/9) | Só manutenção: renumerar os comentários |
| A16 | 🟢 | Metadados (`layout.tsx`) | A descrição só fala de Claude e ChatGPT | "Saiba quem está esperando resposta sua no WhatsApp. O Teo lembra o que foi combinado e avisa na hora, pelo Claude ou ChatGPT que você já usa ou direto no WhatsApp. Nada sai sem o seu sim. A partir de R$ 39/mês." |

### 10.3 Não é falha (avaliado e mantido)

- **Sem depoimento nem número de clientes:** está certo para o beta. Não inventar.
- **"Menos que um cliente que fecha com outro"** no título do preço: ancoragem boa, coerente com o inimigo.
- **A cena do golpe ("mudei de número, me faz um pix"):** é um diferencial brasileiro que a pesquisa mostra só na Zapia. Manter.
- **Visual de "pranchas" com os tokens Kore:** está alinhado com a decisão de usar os tokens do KoreOS e de ser muito visual.

---

## 11. Riscos do posicionamento e como mitigar

| Risco | Chance | Mitigação |
|---|---|---|
| A Meta AI ganhar "lembrete de não respondidas" nativo | Média | Possuir "memória por pessoa" e "o que você prometeu", que dependem de ficha e histórico, e não só "não lidas". Acelerar a vigia de resposta e o brief antes da reunião (oportunidades 1 e 2 da pesquisa) |
| Bloqueio de número virar notícia | Média | A FAQ honesta (A11), as travas como prova nº 2 e a Fase 4 (número oficial) no roadmap |
| O Completo virar "mais um ChatGPT no WhatsApp" | Média | Manter a promessa na memória, e não na conversa: o Completo "responde **sobre as suas conversas**", e pergunta de mérito vai para o agente (regra do `PLANO-NICHOS.md` §2.5) |
| A palavra "vácuo" soar informal demais para advogado e psicólogo | Baixa | Usar "vácuo" no anúncio e na dor. Nas páginas de nicho, "sem resposta" e "em aberto" |
| O endosso KoreOS confundir quem não é da área | Média, hoje | A regra de peso da seção 9.2 e a correção A5 |

**Revisão do posicionamento:** depois dos 3 primeiros pilotos da Advocacia (fevereiro de 2027) e a cada nicho novo. A pergunta-teste é se o cliente consegue dizer em uma frase o que o Teo faz. A resposta esperada é: "Lembra quem está me esperando no WhatsApp."

---

## 12. As 5 correções principais (ordem de execução)

1. **A1 a A4 juntas (🔴): tirar a obrigatoriedade do agente da página.** Topo, "Como funciona" (título, diagrama e passo 3), chamada e preço passam a dizer "pelo Claude ou ChatGPT que você já usa, **ou direto no WhatsApp**". É o mesmo produto contado do mesmo jeito do topo ao preço.
2. **A5 e A6 (🔴/🟡): o Teo na frente, o KoreOS como fiador.** Lockup com o rosto (fatia) e "Teo" grandes e "do KoreOS" pequeno. A fatia substitui o limão com satélites no centro do diagrama.
3. **A9 (🟡): dar nome ao inimigo, "vácuo".** Uma linha na seção da dor, e a palavra passa a ser usada em anúncio e aviso. A campanha de lançamento sai daí: "Ninguém mais fica no vácuo."
4. **A11 (🟡): duas perguntas novas na FAQ.** O risco do número, contado com honestidade, e a diferença para a Meta AI. São as duas objeções desta categoria.
5. **A7, A8 e A10 (🟡): limpar as contradições finas.** A frase do "contato-robô" (o Teo agora tem número próprio no grupo), a lista de profissões na ordem dos nichos (advogado primeiro) e o "mesmo login" (conferir com o Lucas).
