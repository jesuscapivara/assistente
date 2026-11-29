-- A caixa de onde o e-mail foi encaminhado (cabeçalho X-Forwarded-For ou Delivered-To): é
-- assim que a tela de e-mail mostra "caixas que já encaminham" quando a pessoa liga várias.
ALTER TABLE emails_recebidos ADD COLUMN IF NOT EXISTS caixa TEXT NOT NULL DEFAULT '';
