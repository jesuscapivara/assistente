-- Envio agendado pelo dono (pedido do Lucas, 06/12/2026): "ok 12 amanhã 7h". É o ok dele, adiado;
-- fica separado de `enviar_em` (janela de veto da autonomia), que tem as travas do envio automático
-- e nunca chega a grupo. Sai por executarEnvio sem `auto`, como um ok comum.
ALTER TABLE rascunhos ADD COLUMN IF NOT EXISTS envio_dono_em TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS rascunhos_envio_dono_em ON rascunhos (envio_dono_em) WHERE envio_dono_em IS NOT NULL;
