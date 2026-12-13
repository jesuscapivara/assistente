# Teo no diretório de plugins do ChatGPT

Preparado em 13/12/2026, a pedido do Lucas ("prepara a publicação na loja"). Base: a documentação da OpenAI
em developers.openai.com/plugins (submissão, revisão de MCP remoto, autenticação, diretrizes).

Publicar não é obrigatório: qualquer pessoa já liga o Teo no ChatGPT por **Plugins › + › Add custom MCP server**
(é o que a tela Conexões ensina). A loja serve para o cliente achar o Teo pelo nome, sem colar endereço nem
aceitar o aviso de risco de servidor personalizado.

## O pacote (`pacote/`)

| Arquivo | O que é |
|---|---|
| `plugin.json` | Identidade, listagem (`interface`) e revisão (`review`: 5 casos positivos, 3 negativos, sem comércio) |
| `mcp.json` | O servidor `https://teo.koreos.pro/mcp`, OAuth com registro dinâmico (DCR), PKCE S256 |
| `skills/usar-o-teo/SKILL.md` | Como o ChatGPT deve usar o Teo (as mesmas regras do servidor) |
| `assets/icon.png` | O rosto do Teo, 512×512 (cópia de `apps/web/public/icone-512.png`) |

Para enviar: compactar o **conteúdo** de `pacote/` (os arquivos na raiz do ZIP, sem a pasta).

## O que já está pronto no servidor

- **Anotações** `readOnlyHint`, `destructiveHint` e `openWorldHint` explícitas em todas as ferramentas
  (`anotacoesDe` em `apps/api/src/mcp.ts`, com teste em `test/mcp.test.ts`).
- **Verificação de domínio**: `GET /.well-known/openai-apps-challenge` devolve `OPENAI_APPS_CHALLENGE` do `.env` da VM.
  Quando o painel da OpenAI mostrar o token, grave no `.env` e reinicie só a api; não precisa de deploy.
- **OAuth**: metadados RFC 8414 e 9728, DCR, PKCE S256, `resource` no `/mcp`, 401 com `WWW-Authenticate`.
- **Páginas**: site, `/suporte` (nova), `/privacidade` (já cobre o agente de IA, ChatGPT incluído), `/termos`.

## O que falta, e de quem

1. **Lucas: verificação na OpenAI.** Em platform.openai.com › Organization settings, verificar a identidade
   (pessoa ou a KoreOS Tecnologia LTDA). O `developerName` vem dessa identidade.
2. **Conta de demonstração** (código, a fazer). O revisor precisa de login e senha de uma conta cheia de dados,
   sem MFA nem código por e-mail. **Não pode ser uma conta com conversas reais.** Plano: um assistente marcado como
   demonstração, com conversas inventadas (Marina Souza, Carlos Pereira e os outros dos casos de teste), fora da vigia
   do WhatsApp, da frota e dos lembretes, e com o envio respondendo "conta de demonstração, nada foi enviado".
3. **Lucas: vídeo de demonstração.** Gravação de tela do ChatGPT usando o Teo nos casos positivos. O
   `demo_recording_url` em `plugin.json` é provisório: trocar pelo endereço do vídeo.
4. **Notas da versão** (campo do painel): "Primeira versão: consulta às conversas, pendências e resumo do
   WhatsApp; rascunhos que só saem com a aprovação do dono."
5. **Credenciais do revisor**: vão no painel ("Review details"), nunca no ZIP.

## Riscos antes de gastar tempo

- **Regra 3.5(b) das diretrizes**: a OpenAI não aprova plugin que funcione "principalmente como conector não oficial
  a serviço de terceiro". O Teo conecta ao WhatsApp por um caminho que não é a API oficial. O argumento a favor:
  o Teo é um serviço próprio (memória, fichas, pendências, travas de envio), não um repasse da API do WhatsApp. Ainda
  assim, a recusa é possível. Vale perguntar ao suporte de desenvolvedores da OpenAI antes de montar a conta de
  demonstração.
- **Listagem sem preço**: as diretrizes proíbem preço, assinatura, teste grátis e desconto na listagem. O texto de
  `plugin.json` não fala de preço; manter assim.
- **Nome**: sem "MCP", "Plugin" ou "oficial" no nome. Está "Teo".
- **Prazo de revisão**: a OpenAI não dá prazo.
- **Depois de publicado**: a OpenAI reescaneia as ferramentas todo dia. Ferramenta nova só aparece depois de passar.
  Mudar a origem (`teo.koreos.pro`) exige um plugin novo.

## Fólio

O Fólio (folio.mdpadv.com) é outro domínio e outra marca: se o Douglas quiser estar na loja, é outro plugin,
com outra verificação e outro pacote.
