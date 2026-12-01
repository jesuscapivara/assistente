-- Preço, promoção, cupom e direitos do plano, como no KoreOS (Lucas, 29/11/2026: "no admin do KoreOS
-- ... ofertas, valores, cupons, tudo é definido por lá"). O preço base e os recursos de cada plano
-- ficam no código (planos.ts); o admin põe por cima a promoção, os cupons e o ajuste de cada conta.

-- Promoção de catálogo: uma por plano (LandingPromotion do KoreOS). Vale só se for mais barata que o cheio.
CREATE TABLE IF NOT EXISTS promocoes (
  plano           TEXT PRIMARY KEY,
  ativo           BOOLEAN NOT NULL DEFAULT false,
  mensal_centavos INTEGER,
  anual_centavos  INTEGER,
  rotulo          TEXT,
  expira_em       TIMESTAMPTZ,
  atualizado_por  TEXT,
  atualizado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Cupom (Cupom do KoreOS): percentual ou valor, por plano e ciclo, na 1ª cobrança, nas N primeiras ou sempre.
CREATE TABLE IF NOT EXISTS cupons (
  codigo      TEXT PRIMARY KEY,
  descricao   TEXT,
  tipo        TEXT NOT NULL CHECK (tipo IN ('percentual', 'valor')),
  -- Percentual de 1 a 100, ou valor em centavos descontado de cada cobrança com desconto.
  valor       INTEGER NOT NULL CHECK (valor > 0),
  planos      TEXT[] NOT NULL DEFAULT '{}',
  ciclos      TEXT[] NOT NULL DEFAULT '{mensal,anual}',
  duracao     TEXT NOT NULL DEFAULT 'primeira' CHECK (duracao IN ('primeira', 'cobrancas', 'sempre')),
  cobrancas   INTEGER,
  valido_ate  TIMESTAMPTZ,
  limite_usos INTEGER,
  usos        INTEGER NOT NULL DEFAULT 0,
  ativo       BOOLEAN NOT NULL DEFAULT true,
  criado_por  TEXT,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Reserva de um uso enquanto a cobrança não é paga (com limite de usos, duas compras juntas não passam dele).
CREATE TABLE IF NOT EXISTS cupons_reservas (
  codigo     TEXT NOT NULL REFERENCES cupons (codigo) ON DELETE CASCADE,
  usuario_id TEXT NOT NULL,
  ate        TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (codigo, usuario_id)
);

-- Quem já usou cada cupom: a conta e o CPF (em hash), para não usar duas vezes nem com conta nova.
CREATE TABLE IF NOT EXISTS cupons_usados (
  codigo   TEXT NOT NULL,
  chave    TEXT NOT NULL,
  usado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (codigo, chave)
);

-- O cupom da assinatura atual ({codigo, assinatura_id, cheio, cobrancas, contados, encerrado}) e o valor
-- que o Asaas cobra hoje (com promoção e cupom), base do proporcional das trocas.
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS cupom JSONB;
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS valor_centavos INTEGER;

-- Ajuste por conta (TenantEntitlement do KoreOS): recursos ligados ou desligados e limites de IA por cima do plano.
CREATE TABLE IF NOT EXISTS direitos_conta (
  usuario_id     TEXT PRIMARY KEY,
  recursos       JSONB NOT NULL DEFAULT '{}',
  limites        JSONB NOT NULL DEFAULT '{}',
  nota           TEXT,
  atualizado_por TEXT,
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);
