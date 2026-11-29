-- E-mail por encaminhamento (28/11/2026): o Teo não pede mais o Gmail ao Google (escopo
-- restrito exige avaliação paga). A pessoa encaminha a caixa de entrada para o endereço dela
-- em mail.koreos.pro; o produto recebe pelo Resend e entrega aqui. Ler, procurar e responder
-- e-mail é com o conector do Gmail do próprio agente; o Teo só lembra e avisa.
CREATE TABLE IF NOT EXISTS emails_recebidos (
  id          TEXT PRIMARY KEY,
  message_id  TEXT NOT NULL DEFAULT '',
  em_resposta TEXT NOT NULL DEFAULT '',
  referencias TEXT NOT NULL DEFAULT '',
  de          TEXT NOT NULL DEFAULT '',
  para        TEXT NOT NULL DEFAULT '',
  assunto     TEXT NOT NULL DEFAULT '',
  texto       TEXT NOT NULL DEFAULT '',
  data        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS emails_recebidos_data ON emails_recebidos (data DESC);
