// Cópia de apps/web/src/lib/br/telefoneBr.ts (que veio do frontend do KoreOS): a mesma regra do celular na tela e aqui.
/**
 * Telefone brasileiro: validade e normalização, espelho de
 * `backend/utils/telefoneBr.js` (os mesmos casos de teste nos dois lados).
 *
 * RD-36 (auditoria de regras duplicadas, 16/10/2026): havia cinco regras de
 * "telefone válido" — 11 dígitos com DDD conferido no setup; "10 ou mais
 * dígitos" no perfil, nos avisos, no suporte e no painel de propostas. Um fixo
 * ou um DDD inexistente passava num lugar e era recusado no outro.
 *
 * A máscara de digitação continua em `telefoneFormat.ts` (`formatTelefoneDisplay`),
 * a mesma regra de `formatarTelefoneBr` no servidor (RD-60).
 *
 * Duas validades:
 * - `validarCelularBr`: celular de pessoa (DDD + 9 + 8 dígitos).
 * - `validarTelefoneBr`: número brasileiro discável, fixo (10) ou celular (11).
 */

export const VALID_DDDS_BR: ReadonlySet<number> = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19,
  21, 22, 24, 27, 28,
  31, 32, 33, 34, 35, 37, 38,
  41, 42, 43, 44, 45, 46, 47, 48, 49,
  51, 53, 54, 55,
  61, 62, 63, 64, 65, 66, 67, 68, 69,
  71, 73, 74, 75, 77, 79,
  81, 82, 83, 84, 85, 86, 87, 88, 89,
  91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

function soDigitos(valor: unknown): string {
  return String(valor ?? "").replace(/\D/g, "");
}

export function dddValido(ddd: string | number): boolean {
  return VALID_DDDS_BR.has(Number.parseInt(String(ddd), 10));
}

/** DDD + número, sem o `+55`/`55` do país e sem o `0` de discagem. Não valida. */
export function digitosNacionais(valor: unknown): string {
  let d = soDigitos(valor);
  if (d.startsWith("00")) d = d.slice(2);
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) return d.slice(2);
  if ((d.length === 11 || d.length === 12) && d.startsWith("0")) return d.slice(1);
  return d;
}

/** Celular de pessoa. Devolve a mensagem do problema, ou `null`. */
export function validarCelularBr(valor: unknown): string | null {
  const d = digitosNacionais(valor);
  if (!d) return "Informe o celular com DDD.";
  if (d.length < 11) return "Número incompleto: use DDD + 9 + 8 dígitos, ex.: (65) 99999-0000.";
  if (d.length > 11) return "Número com dígitos demais: use DDD + número, sem o código do país.";
  if (!dddValido(d.slice(0, 2))) return `DDD ${d.slice(0, 2)} não existe. Confira o código de área.`;
  if (d[2] !== "9") return "Celular deve começar com 9 depois do DDD.";
  if (/^(\d)\1{8}$/.test(d.slice(2))) return "Número inválido.";
  return null;
}

/** Número brasileiro discável, fixo (10) ou celular (11). Mensagem do problema, ou `null`. */
export function validarTelefoneBr(valor: unknown): string | null {
  const d = digitosNacionais(valor);
  if (!d) return "Informe o telefone com DDD.";
  if (d.length < 10) return "Número incompleto: use DDD + número, ex.: (65) 99999-0000.";
  if (d.length > 11) return "Número com dígitos demais: use DDD + número, sem o código do país.";
  if (!dddValido(d.slice(0, 2))) return `DDD ${d.slice(0, 2)} não existe. Confira o código de área.`;
  if (d.length === 11) return validarCelularBr(d);
  if (d[2] === "0" || d[2] === "1") return "Número inválido.";
  if (/^(\d)\1{7}$/.test(d.slice(2))) return "Número inválido.";
  return null;
}

/** `true` quando o número é brasileiro e discável (fixo ou celular). */
export function telefoneBrValido(valor: unknown): boolean {
  return validarTelefoneBr(valor) === null;
}

/**
 * Dígitos E.164 sem o `+`: `55` + DDD + número para o Brasil, ou o número
 * internacional como veio (12 a 15 dígitos sem o 55). `null` quando não dá
 * para chamar.
 */
export function normalizarTelefoneE164(valor: unknown): string | null {
  const bruto = soDigitos(valor);
  if (!bruto) return null;
  const nacional = digitosNacionais(valor);
  if (nacional.length === 10 || nacional.length === 11) {
    if (!dddValido(nacional.slice(0, 2))) return null;
    if (nacional.length === 11 && nacional[2] !== "9") return null;
    if (nacional.length === 10 && (nacional[2] === "0" || nacional[2] === "1")) return null;
    return `55${nacional}`;
  }
  const d = bruto.startsWith("00") ? bruto.slice(2) : bruto;
  if (d.length >= 12 && d.length <= 15 && !(d.startsWith("55") && d.length <= 13)) return d;
  return null;
}
