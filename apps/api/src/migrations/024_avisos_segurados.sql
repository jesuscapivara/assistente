-- Horário de silêncio também nos avisos ao dono (Multi WhatsApp F4, 09/12/2026): fora do horário
-- que o dono deu a este número (janela_envio), o aviso espera aqui e sai num resumo só quando o
-- horário abre. Resposta ao que o dono acabou de pedir não espera (janela_envio.ts).
CREATE TABLE IF NOT EXISTS avisos_segurados (
  id SERIAL PRIMARY KEY,
  texto TEXT NOT NULL,
  refs TEXT NOT NULL DEFAULT '',
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
