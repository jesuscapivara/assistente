-- Endereço de encaminhamento de cada assistente (28/11/2026): a pessoa encaminha a caixa do
-- Gmail para <endereco>@mail.koreos.pro e o Teo recebe pelo Resend (ver caixa_email.ts).
-- Aleatório de propósito: quem souber o endereço consegue pôr e-mail na caixa do Teo.
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS email_entrada TEXT UNIQUE;
