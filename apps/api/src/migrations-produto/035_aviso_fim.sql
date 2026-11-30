-- O Teo avisa no grupo antes de parar (Lucas, 29/11/2026): o dia do último aviso, um por dia.
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS aviso_fim_em DATE;
