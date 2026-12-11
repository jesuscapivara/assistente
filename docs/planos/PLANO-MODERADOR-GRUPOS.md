# Moderador dos grupos da comunidade

Pedido do Lucas, 10/12/2026. O grupo de conversa da comunidade KoreOS recebe propaganda de outros
softwares, e apagar à mão, a toda hora, não escala. O medo dele: o robô punir quem não deve.

## 0. Checklist de execução

Contagem: 8 feitos, 0 parciais, 7 não feitos (fases 2 e 3 esperam o resultado da fase 1).

**Fase 1: modo observação (só avisa, não age)**

- [x] **M01** Grupo moderado por conversa: `contatos.moderado` (migration `025_moderacao.sql`, desfaz em `migrations-desfazer/`). Prova: `apps/api/src/migrations/025_moderacao.sql`, `migrations-desfazer/025_moderacao.sql`.
- [x] **M02** Regras sem modelo (`apps/api/src/moderacao.ts`, `motivosDeSuspeita`): convite de grupo ou canal, wa.me, link fora da lista permitida, telefone, e duas ou mais frases de propaganda. Custo zero de IA. Prova: `moderacao.ts` `motivosDeSuspeita`; teste "motivosDeSuspeita" (4 casos).
- [x] **M03** Quem nunca é suspeito: o dono, admin do grupo (`infoDoGrupo`, cache de 10 min), quem tem conversa individual com o dono e quem já mandou 3 ou mais mensagens no grupo sem ocorrência. Prova: `moderacao.ts` `motivoDeIsencao`; teste "admin, quem conversa com o dono e veterano nunca são suspeitos".
- [x] **M04** Ocorrência registrada (`moderacao_ocorrencias`, uma por mensagem) e aviso ao dono pelo `avisar`, com grupo, autor, trecho, motivo e "não fiz nada". Prova: `moderarMensagem` (ON CONFLICT na mensagem), ligado em `ingestao.ts` (`aoModerar`) e `index.ts`; teste "uma vez só".
- [x] **M05** O dono ensina: `spam N` ou `não era N` no canal dele; o MCP mostra as ocorrências e a taxa de acerto (`moderacao`). Prova: comandos em `controle.ts` (`avaliarSpam`, `moderacao`), ferramenta `moderacao` em `mcp.ts`; teste "a avaliação do dono entra na conta".
- [x] **M06** Ligar e desligar: comando `modera <grupo>` / `solta moderação <grupo>` e ferramenta `moderar_grupo` no MCP. Prova: `moderarPeloNome` em `controle.ts`, ferramenta `moderar_grupo` em `mcp.ts`; teste "comandos".
- [x] **M07** Testes das regras e das isenções (`apps/api/test/moderacao.test.ts`). Prova: `apps/api/test/moderacao.test.ts`: 10 testes, e a suíte da api com Postgres (518 + os do MCP verdes).
- [x] **M08** Deploy na VM do Teo e `modera` ligado no grupo "KoreOS | Comunidade 🍋". Prova: imagem `teo-api:f124` no ar em 10/12/2026, migration 025 aplicada em todos os assistentes, `moderado = true` no assistente do número pessoal (…8475); backup antes em `deploy/backups-manual/assistente-antes-moderador-20261210-1908.dump`.
- [ ] **M09** Uma a duas semanas de observação; medir acertos e erros com `spam N` / `não era N` (L).

**Fase 2: apagar sozinho, só o caso óbvio** (só depois de M09 mostrar zero ou quase zero "não era")

- [ ] **M10** Apagar para todos a mensagem com convite de grupo, wa.me ou link de outro software, de quem entrou há poucos dias e nunca falou.
- [ ] **M11** Mensagem educada no privado explicando a regra do grupo (um aviso por pessoa).
- [ ] **M12** Desfazer: o aviso ao dono traz o texto apagado e o autor, para ele repostar se o robô errou.

**Fase 3: remover**

- [ ] **M13** Remover só na reincidência depois do aviso, ou com o `remove N` do dono. Nunca na primeira vez.
- [ ] **M14** Isenção também para clientes e leads do KoreOS e do Gorila.
- [ ] **M15** Lista de domínios permitidos editável pelo dono (hoje fixa: koreos.pro).

## 1. Por que em três fases

O pior erro de um moderador é punir alguém de verdade, e um grupo de comunidade é onde a marca é vista.
Cada fase só começa quando a anterior provou que acerta. O que o robô faz sozinho cresce do mais barato
de desfazer (avisar) para o mais caro (remover).

## 2. Contrato de aviso (fase 1)

- **O que avisa:** mensagem suspeita num grupo moderado.
- **Para quem:** só o dono, pelo `avisar` (central de avisos, Telegram ou chat consigo mesmo).
- **Deduplicação:** uma ocorrência por mensagem (chave única no id).
- **Texto:** grupo, autor, trecho de até 200 caracteres, motivos, número da ocorrência e "não apaguei nada".
- **Horário:** sai na hora; spam não espera expediente, e o aviso não fala com ninguém além do dono.
- **Não avisa:** mensagem do dono, de admin, de quem é conhecido ou veterano.

## 3. Regras (fase 1)

Sinais fortes (um basta): convite `chat.whatsapp.com`, canal `whatsapp.com/channel`, `wa.me` ou
`api.whatsapp.com`, link para domínio fora da lista permitida, telefone com DDD.
Sinais fracos (precisa de dois): "chama no privado/pv", "link na bio", "teste grátis", "cupom",
"desconto", "promoção", "% off", "clique", "conheça o/a", "ganhe", "renda extra".
