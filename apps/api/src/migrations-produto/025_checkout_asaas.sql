-- Checkout dentro do Teo, como o do KoreOS (29/11/2026): cartão, Pix ou boleto pelo Asaas,
-- sem mandar a pessoa para a fatura. O cartão vai ao Asaas e não é guardado aqui.
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS documento TEXT;
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS forma TEXT;
-- CEP, número e celular do titular do cartão: o banco pede contra fraude, e não se pede duas vezes.
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS titular JSONB;
-- Trava de um checkout por vez (dois cliques, duas abas) e a marca da tentativa sem resposta do
-- Asaas, que manda conferir pela referência antes de criar outra assinatura.
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS checkout_ate TIMESTAMPTZ;
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS checkout_incerto_em TIMESTAMPTZ;
