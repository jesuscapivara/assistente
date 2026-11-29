# Mascote (o Teo)

Cópia fiel do mascote do KoreOS (pedido do Lucas, 29/11/2026: "copiar tudo dele, principalmente os trejeitos").
Origem: `ro7/vm/frontend/src/components/assistant/mascote/` (branch main) e `lib/assistente/crescimento.ts`.

- Arquivos iguais aos do KoreOS para dar para sincronizar de novo: só mudaram os imports
  (`./crescimento` no `motor.ts`) e o `// @vitest-environment jsdom` no teste.
- Ficaram de fora os hooks que dependem do app do KoreOS (API, organização, permissões,
  satélites do escritório). Satélites do Teo: passar `satelites` ao `MascoteKore`.
- A entrada usa `componentes/entrada/LimaoDaEntrada.tsx` (também copiado) e os sinais de
  `lib/sinaisDoLogin.ts`, que o formulário de entrar e o de cadastro disparam.
- Os SVGs estáticos (ícone do app, favicon) saem de `docs/marca/teo/gerar_teo.py`.
