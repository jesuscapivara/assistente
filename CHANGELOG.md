# Mudanças

O histórico até a 1.23.1 está no `git log`. Daqui para frente, cada versão tem uma entrada aqui.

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
