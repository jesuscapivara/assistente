/**
 * Espelho da política de senha do servidor, só para MOSTRAR os requisitos enquanto a
 * pessoa digita (copiado de ro7/vm/frontend/src/lib/passwordPolicy.ts).
 *
 * Fonte de verdade no Teo: `conferirSenha` em `apps/api/src/auth.ts`, a mesma regra do
 * KoreOS. Se mudar lá, muda aqui: divergir faz o formulário dizer que está tudo certo e a
 * API recusar no envio, sem a pessoa saber o que corrigir.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export type PasswordRequirementId =
  | "length"
  | "lowercase"
  | "uppercase"
  | "number"
  | "special";

export type PasswordRequirement = {
  id: PasswordRequirementId;
  label: string;
  test: (password: string) => boolean;
};

export const PASSWORD_REQUIREMENTS: PasswordRequirement[] = [
  {
    id: "length",
    label: `No mínimo ${PASSWORD_MIN_LENGTH} caracteres`,
    test: (p) => p.length >= PASSWORD_MIN_LENGTH && p.length <= PASSWORD_MAX_LENGTH,
  },
  { id: "lowercase", label: "Uma letra minúscula", test: (p) => /[a-z]/.test(p) },
  { id: "uppercase", label: "Uma letra maiúscula", test: (p) => /[A-Z]/.test(p) },
  { id: "number", label: "Um número", test: (p) => /[0-9]/.test(p) },
  { id: "special", label: "Um caractere especial", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export type PasswordRequirementState = {
  id: PasswordRequirementId;
  label: string;
  ok: boolean;
};

export function checkPasswordRequirements(password: string): PasswordRequirementState[] {
  const p = String(password ?? "");
  return PASSWORD_REQUIREMENTS.map(({ id, label, test }) => ({ id, label, ok: test(p) }));
}

export function passwordMeetsPolicy(password: string): boolean {
  const p = String(password ?? "");
  return PASSWORD_REQUIREMENTS.every(({ test }) => test(p));
}
