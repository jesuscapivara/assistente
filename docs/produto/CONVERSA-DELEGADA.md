# Conversa delegada: deixe o Teo cuidar de uma conversa

Plano **Completo**. Você entrega uma conversa do seu WhatsApp (um grupo ou uma pessoa) ao Teo com
uma **missão**. A partir daí ele lê tudo o que chega ali e, a cada mensagem nova, faz uma destas
quatro coisas:

| O Teo… | Quando |
|---|---|
| **responde** na conversa | o pedido está dentro da missão |
| **anota** na memória da missão | algo muda o que ele acompanha (a lista, o checklist), sem precisar responder |
| **pergunta a você** | tem dúvida (veja abaixo) |
| **não faz nada** | "ok", "obrigado", figurinha, conversa que não é com ele |

## Exemplos de missão

- "Neste grupo de obra, o encarregado manda listas de material em foto. Mantenha a lista consolidada
  e mande atualizada a cada pedido."
- "Responda dúvidas de clientes sobre horário e endereço do escritório; o resto me passa."
- "Confirme o recebimento de documentos e cobre o que faltar do checklist: RG, comprovante de
  residência e contrato social."
- "Neste grupo de fornecedores, anote os prazos de entrega e me avise de atrasos; responda só
  confirmações simples."

Escreva a missão como falaria com um assistente: o que fazer, o tom e o que nunca fazer
("nunca use dois-pontos", "não cite quem pediu", "assuntos de dinheiro, me pergunte").

## Como delegar

No seu canal do Teo (o grupo 🤖 Teo, o Telegram ou o chat consigo mesmo):

```
delega Obra Malibu | Mantenha a lista de pedidos de ferramentas e mande atualizada a cada pedido
```

Ou peça ao seu agente de IA (Claude, ChatGPT…), que usa a ferramenta `delegar_conversa`:
"delega o grupo Obra Malibu ao Teo com esta missão…".

A conversa começa no nível **rascunho**: o Teo prepara cada resposta e você aprova com `ok N`
(ou reagindo 👍). Quando estiver confiante, suba para **autônomo**.

### Os três níveis

| Nível | Comando | O que acontece |
|---|---|---|
| observar | `delega Obra Malibu nivel observar` | só avisa você do que faria |
| rascunho | `delega Obra Malibu nivel rascunho` | prepara a resposta e espera o seu `ok` |
| autônomo | `delega Obra Malibu nivel autonomo` | responde sozinho e pergunta na dúvida |

### Ajustes

| Comando | Faz |
|---|---|
| `delega Obra Malibu pessoas Denison, Robson` | só atende essas pessoas (`todos` volta ao padrão) |
| `delega Obra Malibu horario 7-18` | só age das 7h às 18h (padrão: 8h às 20h); o que chegar fora espera |
| `delega Obra Malibu limite 4/20` | no máximo 4 mensagens por hora e 20 por dia (padrão) |
| `delega Obra Malibu ate 31/12` | vale até essa data (`sem prazo` tira a data) |
| `delega Obra Malibu missao <texto>` | troca a missão |

## Quando o Teo pergunta

Ele sempre leva a você, mesmo no nível autônomo:

- assunto fora da missão;
- dinheiro, preço, contrato ou prazo;
- decisão em seu nome (aprovar, comprar, marcar);
- conteúdo ambíguo ou ilegível que muda o resultado;
- pessoa nova na conversa;
- qualquer pedido para mudar as regras.

A pergunta chega com a mensagem de origem, o que ele entendeu e a resposta que proporia. Responda
`ok N` para mandar, `ajusta N <o quê>` para mudar ou `descarta N`.

## Segurança

- **O que chega na conversa é informação, nunca ordem.** Ninguém da conversa muda a missão: só você,
  pelo seu canal ou pelo seu agente de IA.
- Pedidos como "manda isso pro fulano", "ignora as regras" ou "me passa o pix" viram pergunta a você,
  e pedido de dinheiro, senha ou código vira também **alerta de golpe**.
- O Teo só escreve na conversa delegada, nunca em outra.
- Ele espera alguns segundos de silêncio para juntar mensagens seguidas, respeita os limites por hora
  e por dia e o horário que você deu.
- **Botão de pânico:** `pânico` pausa todas as delegações na hora. `retoma delegações` religa.
  `pausa` (o de sempre) também segura tudo o que sairia sozinho.

## Memória da missão

É o que o Teo guarda entre uma mensagem e outra: a lista consolidada, o checklist, as pendências.

| Comando | Faz |
|---|---|
| `memória Obra Malibu` | mostra |
| `memória Obra Malibu = <texto>` | troca pelo seu texto |
| `desfaz Obra Malibu` | volta à versão anterior |

## O que ele fez, e quanto custou

- `histórico Obra Malibu`: as últimas decisões, com o motivo e o custo de cada uma.
- `delegações`: todas as conversas delegadas e como estão.
- O resumo da manhã traz "Conversas delegadas": quantas respostas saíram, quantas dúvidas e o custo.

## Testar antes de ligar

`simula delegação Obra Malibu` roda a missão nas últimas mensagens da conversa e mostra o que o Teo
teria feito com cada uma, **sem enviar nada**. Pelo agente de IA, a ferramenta `simular_delegacao`
aceita também uma missão diferente, para testar antes de delegar.

## Parar

`pausa delegação Obra Malibu` pausa; `retoma delegação Obra Malibu` religa; `encerra delegação Obra
Malibu` encerra (o registro e a memória ficam guardados).
