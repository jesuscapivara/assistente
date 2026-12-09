-- Horário de silêncio por perfil (Multi WhatsApp F3, 09/12/2026). Uma linha só, no schema do
-- assistente: o número da empresa pode responder sozinho das 8h às 18h nos dias úteis e o
-- pessoal até as 21h. Sem linha, vale 8h às 21h todos os dias. A janela só estreita a regra
-- fixa das 21h às 8h (conferida no mesmo UPDATE do envio em repo.reservarEnvio), nunca a abre.
CREATE TABLE IF NOT EXISTS janela_envio (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  hora_inicio SMALLINT NOT NULL CHECK (hora_inicio BETWEEN 8 AND 20),
  hora_fim SMALLINT NOT NULL CHECK (hora_fim BETWEEN 9 AND 21),
  -- 0 = domingo … 6 = sábado (extract(dow)).
  dias SMALLINT[] NOT NULL CHECK (cardinality(dias) BETWEEN 1 AND 7 AND dias <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::SMALLINT[]),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (hora_inicio < hora_fim)
);
