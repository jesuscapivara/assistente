# Mudanças

O histórico até a 1.23.1 está no `git log`. Daqui para frente, cada versão tem uma entrada aqui.

## Ainda sem versão · 13/12/2026 · Auditoria de segurança, rodada 3

- MCP: ligar a delegação no nível autônomo e retomar delegação pedem a permissão de enviar. Conexão nova
  com permissão fora da lista fica em "ler" (`permissaoPedida`), nunca no poder maior.
- Delegação: pedido embutido (golpe, mudar regras, encaminhar) conferido em todas as mensagens do lote, não
  só nas de quem o Teo atende. Dinheiro e prazo pegam "grana", "custa", "deposita", "vencimento", "quanto
  fica"; caractere invisível não separa mais a palavra. Mudar regras pega "esqueça tudo" e o inglês.
- Envio agendado pelo dono: a reserva confere no UPDATE que ainda está agendado (pausa, desagenda e ajusta
  no meio da fila seguram o envio).
- O produto entra no schema do assistente com o usuário dele (`noEsquema`, exportação, e-mail de entrada),
  não com o superusuário: gatilho ou view plantados ali não rodam mais com poder total.
- Webhook do Asaas: o pagamento é relido na API (`conferirNoAsaas`) e só vale com a situação certa; token
  do webhook com 32 caracteres no mínimo.
- Deploy: cabeçalhos de segurança e teto de 70 MB no Caddy, `poweredByHeader: false` no Next, `mem_limit`
  no container da API e backup cifrado no bucket (rclone crypt com `BACKUP_CRYPT_SENHA`).

## Ainda sem versão · 13/12/2026 · Auditoria de segurança, rodada 1

Correções dos achados graves da auditoria de 13/12/2026 (só leitura, quatro frentes).

- Página do link de envio: o nome do arquivo (que pode vir de terceiro) ia para `innerHTML` e rodava
  script logado no domínio do Teo. Agora `textContent`.
- Chaves e conexões de agente (`mcp_tokens`) caem ao recuperar ou trocar a senha (`onPasswordReset` e
  `after` em `/change-password`, `revogarConexoesDeAgente`).
- Corpo das rotas públicas limitado a 1 MB (era 100 MB em todas, lido antes do token). Limite maior só por
  rota: webhook interno da Evolution e da frota, upload de arquivo (64 MB), comando e e-mail internos.
- Documento de contato: nada acima de 25 MB (pelo `fileLength`, antes de baixar), zip com teto de 60 MB
  descompactados e 30 partes, PDF lido até 60 páginas, um documento por vez.
- 👍 que envia rascunho só vale se o aviso mostra o texto atual daquele rascunho e tem menos de 24 h:
  um contato vigiado forjava o rodapé numa mensagem e o 👍 de "vi" enviava o rascunho de outra pessoa.
  O texto de terceiro citado nos avisos (vigia, delegação) sai com "> " em cada linha.
- Mensagem encaminhada no chat do dono (WhatsApp ou Telegram) não vira comando: fica como contexto, falada
  pelo assistente, e não libera e-mail em `enderecosDoDono`. O Telegram próprio só ouve chat privado.
- `registrar_regra` só grava se a maior parte das palavras está nas falas do dono das últimas 24 h, e
  avisa o dono a cada regra nova.

## Ainda sem versão · 12/12/2026 · Aviso do rascunho do agente sem repetição

O agente costuma corrigir o rascunho segundos depois do `preparar_mensagem`, e o dono recebia as duas versões
inteiras: parecia mensagem repetida.

- O aviso espera `AVISO_RASCUNHO_ESPERA_SEG` (padrão 30 s) por uma correção; vindo outra versão, chega só a
  final. Na hora de sair, confere no banco que o rascunho ainda espera com aquele texto (se já saiu pelo sim
  do dono, não avisa). `apps/api/src/aviso_rascunho.ts`.
- Se o dono já viu uma versão, a correção chega curta: só as linhas que saíram (➖) e entraram (➕), com o
  rodapé. Mudança grande volta a mostrar o texto inteiro.

## Ainda sem versão · 12/12/2026 · Conversa delegada não acumula rascunho

Enquanto o dono não respondia, cada lote do grupo delegado que pedia o dono criava outro rascunho com a
lista inteira (seis em uma manhã no grupo da obra Malibu), e os antigos ficavam pendentes.

- Rascunho novo da delegação descarta os dela que ainda esperavam o dono, e o aviso diz "Substitui #X".
  O novo continua nascendo por INSERT, sem mexer nas travas do `reservarEnvioDelegado`.
- Proposta igual à que já espera não cria outra: o aviso só diz que a #X continua valendo, sem repetir a lista.

## Ainda sem versão · 11/12/2026 · Rascunho corrigido não vira outro

Pedir de novo uma mensagem para a mesma conversa (`manda X pra fulano`, depois `muda tal coisa`) criava um
rascunho novo a cada vez, e os antigos ficavam pendentes para sempre.

- `repo.substituirOuCriarRascunho`: se a conversa já tem um rascunho esperando, o texto novo toma o lugar dele
  com o mesmo número, e as versões mais velhas da mesma conversa são descartadas. O agendamento do dono e o
  prazo de veto caem, como no `ajusta`.
- Vale para o pedido pelo chat (`proporResposta`: responder, cobrar, letra do resumo, agente) e para o
  `preparar_mensagem` do MCP, que ganha `separado: true` para quando o dono quer mesmo uma mensagem a mais.
- Ficam de fora o rascunho da conversa delegada e o de anexo diferente (foto e texto são duas mensagens).

## Ainda sem versão · 10/12/2026 · Códigos curtos

O número de rascunho e de compromisso que o dono digita (`ok P5`, `feito E3`) voltou a ser pequeno.
Antes era o id do banco e passava de 200.

- Rascunho e compromisso ganham `codigo` (migration 026): o menor número que nenhum item vivo usa.
  Vivo é o que ainda espera o dono (rascunho aguardando, compromisso sugerido ou confirmado) ou foi
  criado ou decidido há menos de 24 h. Passadas as 24 h, o número volta para a fila.
- O número sai de um gatilho no banco, com trava por tabela: vale para todos os INSERTs, e dois
  itens criados ao mesmo tempo não pegam o mesmo número.
- Avisos, rodapés, lembretes, resumo, painel, app web e ferramentas do MCP (`preparar_mensagem`,
  `enviar_rascunho`, `agendar_envio`, `concluir_compromisso`) mostram e recebem o código. Por
  dentro, tudo continua pelo `id`.
- Na virada, os itens vivos ganham 1, 2, 3… pela ordem; o aviso antigo com `ok 213` deixa de valer
  (o Teo responde que não há rascunho com esse número e lista os abertos).
## [Não publicado]

### Added
- **Moderador dos grupos, modo observação** (pedido do Lucas, 10/12/2026; `docs/planos/PLANO-MODERADOR-GRUPOS.md`).
  `modera <grupo>` (ou `moderar_grupo` no MCP) liga: mensagem com cara de propaganda (convite de outro grupo ou
  canal, wa.me, link fora do koreos.pro, telefone, duas frases de venda) vira ocorrência e aviso ao dono, sem
  apagar nem remover ninguém. Admin do grupo, quem já conversa com o dono e quem já mandou 3 mensagens no grupo
  nunca são suspeitos. O dono ensina com `spam N` / `não era N`; `moderação` (e `moderacao` no MCP) mostra as
  últimas e a conta de acertos, que decide quando o robô pode apagar sozinho. Tudo por regra, sem modelo.
  Banco: migration `023_moderacao.sql` (coluna `contatos.moderado`, tabela `moderacao_ocorrencias`); desfaz com
  `migrations-desfazer/023_moderacao.sql`.

## 1.24.0 · 01/12/2026 · Conversa delegada (modo autônomo)

O dono pode entregar uma conversa (grupo ou contato) ao Teo com uma missão. O Teo acompanha tudo o
que chega ali e, a cada lote de mensagens, responde, anota, pergunta ou não faz nada. Guia do usuário
em `docs/produto/CONVERSA-DELEGADA.md`.

- **Configuração por conversa:** missão (texto livre), pessoas atendidas (todas ou algumas), nível
  (`observar`, `rascunho`, `autonomo`), janela de horário, máximo por hora e por dia, validade.
- **Memória da missão:** estado guardado entre mensagens (lista, checklist, pendências), com versões:
  o dono vê, troca e desfaz.
- **Decisão:** modelo `MODELO_DELEGACAO` (padrão `claude-opus-5-5`), com as fotos do lote anexadas
  (lista escrita à mão), áudio transcrito e texto de documento. Resposta no estilo do dono (perfil e
  exemplos).
- **Na dúvida, pergunta:** fora da missão, dinheiro, preço, contrato ou prazo, decisão do dono, conteúdo
  ambíguo, pessoa nova, pedido para mudar as regras. O dono recebe a mensagem de origem, o que o Teo
  entendeu e a proposta, e aprova com `ok N` (ou 👍).
- **Segurança:** o texto da conversa é dado; pedido embutido ("manda pra fulano", "ignora as regras",
  "me passa o pix") vira dúvida e, quando pede dinheiro, senha ou código, alerta de golpe, por regra e
  antes do modelo. Envio só na conversa delegada, conferido no banco (`reservarEnvioDelegado`). Espera
  de 90 s para juntar mensagens seguidas (`DELEGACAO_ESPERA_SEG`), no máximo 12 decisões por hora por
  conversa, teto por hora e por dia de envios, `pânico` pausa todas.
- **Transparência:** cada decisão fica registrada (mensagem, ação, porquê, resposta, custo em dólares);
  `histórico <conversa>` mostra; o resumo da manhã ganha a seção "Conversas delegadas".
- **Comandos no canal do dono:** `delega <conversa> | <missão>`, `delega <conversa> nivel|pessoas|horario|limite|ate <valor>`,
  `delegações`, `memória <conversa>` (e `= <texto>`), `desfaz <conversa>`, `histórico <conversa>`,
  `simula delegação <conversa>`, `pausa|retoma|encerra delegação <conversa>`, `pânico`, `retoma delegações`.
- **MCP:** `delegar_conversa`, `delegacoes`, `historico_da_delegacao`, `memoria_da_delegacao`,
  `pausar_delegacao`, `simular_delegacao` (modo de teste: roda a missão nas últimas mensagens sem enviar).
- **Multi-tenant:** as tabelas novas ficam no schema de cada assistente (isolamento do produto); o custo
  entra na tabela `consumo` de cada um (`funcao = delegacao`) e no teto diário de IA; o recurso
  `conversa_delegada` é do plano Completo e pode ser ligado ou desligado por conta no admin.
- **Banco:** migration `021_delegacoes.sql` (tabelas `delegacoes`, `delegacao_memoria`,
  `delegacao_decisoes` e a coluna `rascunhos.delegacao_id`). Para desfazer:
  `desfazerMigracao(db, "021_delegacoes.sql")`, que roda `migrations-desfazer/021_delegacoes.sql`.
- A autonomia por contato não age em conversa delegada (as regras da delegação valem no lugar).
