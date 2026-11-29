/**
 * Máscara progressiva de CPF/CNPJ enquanto a pessoa digita, e a validação com
 * dígito verificador. Espelho de `backend/utils/brDocuments.js` (RD-16), com os
 * mesmos casos de teste (`cpfCnpjFormat.test.ts` × `cpfCnpjFonteUnica.test.js`).
 *
 * CPF: só dígitos. CNPJ: desde julho de 2026 pode ser **alfanumérico** (IN RFB
 * 2.229/2024, AD-04): as 12 primeiras posições aceitam letra ou número e os dois
 * dígitos verificadores continuam números (`12.ABC.345/01DE-35`). Pontuação
 * colada é reaplicada. Num campo dual, o 12º caractere, ou qualquer letra, troca
 * a máscara de CPF para CNPJ.
 */

export function onlyDigits(value: string): string {
  return String(value ?? "").replace(/\D/g, "");
}

/** CPF/CNPJ sem pontuação: dígitos e letras maiúsculas. */
export function normalizarDocumento(value: string | null | undefined): string {
  return String(value ?? "")
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "");
}

/** "cpf", "cnpj" ou null, pelo formato. */
export function tipoDoDocumento(value: string | null | undefined): "cpf" | "cnpj" | null {
  const d = normalizarDocumento(value);
  if (/^\d{11}$/.test(d)) return "cpf";
  if (/^[0-9A-Z]{12}\d{2}$/.test(d)) return "cnpj";
  return null;
}

export function validarCpf(value: string | null | undefined): boolean {
  const d = onlyDigits(value ?? "");
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const dv = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i += 1) soma += Number(d[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

/** DV do CNPJ numérico ou alfanumérico: módulo 11 com o valor ASCII − 48. */
function dvDoCnpj(base: string): number {
  const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let soma = 0;
  for (let i = 0; i < base.length; i += 1) soma += (base.charCodeAt(i) - 48) * pesos[i];
  const r = soma % 11;
  return r < 2 ? 0 : 11 - r;
}

export function validarCnpj(value: string | null | undefined): boolean {
  const d = normalizarDocumento(value);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(d) || /^(.)\1+$/.test(d)) return false;
  const d1 = dvDoCnpj(d.slice(0, 12));
  const d2 = dvDoCnpj(d.slice(0, 12) + d1);
  return d1 === Number(d[12]) && d2 === Number(d[13]);
}

export function validarCpfOuCnpj(value: string | null | undefined): boolean {
  const tipo = tipoDoDocumento(value);
  if (tipo === "cpf") return validarCpf(value);
  if (tipo === "cnpj") return validarCnpj(value);
  return false;
}

/** O que o campo de CNPJ aceita: letra ou número nas 12 primeiras, número nos DVs. */
function caracteresDoCnpj(raw: string): string {
  let out = "";
  for (const c of String(raw ?? "").toUpperCase()) {
    if (out.length >= 14) break;
    if (out.length < 12 ? /[0-9A-Z]/.test(c) : /\d/.test(c)) out += c;
  }
  return out;
}

export function formatCpfDisplay(digits: string): string {
  const d = onlyDigits(digits).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function formatCnpjDisplay(digits: string): string {
  const d = caracteresDoCnpj(digits);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

/** Campo só de CPF: trava no 11º dígito. */
export function formatCpfInput(raw: string): string {
  return formatCpfDisplay(raw);
}

/** Campo só de CNPJ: trava no 14º dígito. */
export function formatCnpjInput(raw: string): string {
  return formatCnpjDisplay(raw);
}

/**
 * Campo que aceita os dois. Até 11 dígitos usa máscara de CPF; do 12º em
 * diante, máscara de CNPJ. Nunca o contrário: um CPF completo não vira CNPJ
 * só porque o usuário colou pontuação extra.
 */
export function formatCpfOrCnpjInput(raw: string): string {
  // Letra só existe no CNPJ (alfanumérico): com ela, a máscara já é de CNPJ.
  if (/[A-Za-z]/.test(String(raw ?? ""))) return formatCnpjDisplay(raw);
  const d = onlyDigits(raw).slice(0, 14);
  if (d.length <= 11) return formatCpfDisplay(d);
  return formatCnpjDisplay(d);
}

const CPF_FIELDS = new Set(["cpf", "cpfTitular", "representanteCpf"]);
const CNPJ_FIELDS = new Set(["cnpj"]);
const DUAL_FIELDS = new Set([
  "cpfCnpj",
  "cpfCnpjTitular",
  "documento",
  "documentoTitular",
  "cadastroDocumento",
]);

/**
 * Aplica a máscara pelo nome do campo do formulário. Campos que não são
 * documento voltam o valor cru. Use `formatCpfInput`/`formatCnpjInput` quando
 * o mesmo campo `documento` muda de máscara conforme PF/PJ.
 */
export function formatDocFieldValue(fieldName: string, raw: string): string {
  if (CPF_FIELDS.has(fieldName)) return formatCpfInput(raw);
  if (CNPJ_FIELDS.has(fieldName)) return formatCnpjInput(raw);
  if (DUAL_FIELDS.has(fieldName)) return formatCpfOrCnpjInput(raw);
  return raw;
}
