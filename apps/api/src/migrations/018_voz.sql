-- Como o Teo fala com o dono (Lucas, 29/11/2026: "o usuário precisa configurar o tom e a voz do
-- Teo, conhecer mais o usuário"). Uma linha só, com as respostas do onboarding em JSON (voz.ts).
-- É diferente do `perfil`: lá fica o jeito de o dono escrever aos outros; aqui, como ele quer
-- ser respondido pelo Teo e pelo agente.
CREATE TABLE IF NOT EXISTS voz (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  dados JSONB NOT NULL,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
