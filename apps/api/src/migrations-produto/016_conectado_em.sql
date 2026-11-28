-- Quando o número foi conectado: o aquecimento do teto de envios (teto_envio.ts) conta daqui.
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS conectado_em TIMESTAMPTZ;
