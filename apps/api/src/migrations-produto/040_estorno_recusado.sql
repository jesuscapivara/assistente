-- Sétima auditoria do dinheiro (29/11/2026): o motivo de o Asaas recusar um estorno da garantia,
-- para a conciliação avisar a equipe quando a recusa continuar.
ALTER TABLE estornos ADD COLUMN IF NOT EXISTS ultimo_erro TEXT;
