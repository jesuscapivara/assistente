-- Quem escreveu a ficha: o Teo (IA do servidor) ou o agente da pessoa pelo MCP (gravar_estudo).
-- Planos Solo e Duo do KoreOS Teo: o Teo estuda 3 conversas escolhidas no onboarding e o agente
-- estuda o resto (Lucas, 29/11/2026). A tela mostra o progresso.
ALTER TABLE contatos ADD COLUMN IF NOT EXISTS ficha_por TEXT CHECK (ficha_por IN ('teo', 'agente'));
