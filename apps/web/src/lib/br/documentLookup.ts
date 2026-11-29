/** Utilitários de consulta pública (ViaCEP + Brasil API CNPJ). CPF não tem API pública legal. */

import { onlyDigits } from "./cpfCnpjFormat";

export {
  formatCnpjDisplay,
  formatCpfDisplay,
  onlyDigits,
} from "./cpfCnpjFormat";

export type ViaCepAddress = {
  logradouro: string;
  bairro: string;
  municipio: string;
  uf: string;
  /** Código IBGE do município (CP-11): o ViaCEP devolve, e ele fecha a cidade sem ambiguidade. */
  municipioIbge: number | null;
};

export async function fetchAddressByCep(cep: string): Promise<ViaCepAddress | null> {
  const digits = onlyDigits(cep);
  if (digits.length !== 8) return null;

  const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    erro?: boolean;
    logradouro?: string;
    bairro?: string;
    localidade?: string;
    uf?: string;
    ibge?: string;
  };

  if (data.erro || !data.localidade) return null;

  return {
    logradouro: data.logradouro?.trim() || "",
    bairro: data.bairro?.trim() || "",
    municipio: data.localidade.trim(),
    uf: (data.uf || "").trim().toUpperCase().slice(0, 2),
    municipioIbge: Number(data.ibge) > 0 ? Number(data.ibge) : null,
  };
}

export type BrasilApiCnpj = {
  razaoSocial: string;
  nomeFantasia: string;
  municipio: string;
  uf: string;
  cep: string;
  logradouro: string;
  numero: string;
  bairro: string;
  complemento: string;
};

export async function fetchCompanyByCnpj(cnpj: string): Promise<BrasilApiCnpj | null> {
  const digits = onlyDigits(cnpj);
  if (digits.length !== 14) return null;

  const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digits}`, {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    razao_social?: string;
    nome_fantasia?: string;
    municipio?: string;
    uf?: string;
    cep?: string;
    logradouro?: string;
    numero?: string;
    bairro?: string;
    complemento?: string;
  };

  if (!data.razao_social) return null;

  return {
    razaoSocial: data.razao_social.trim(),
    nomeFantasia: (data.nome_fantasia || "").trim(),
    municipio: (data.municipio || "").trim(),
    uf: (data.uf || "").trim().toUpperCase().slice(0, 2),
    cep: onlyDigits(data.cep || ""),
    logradouro: (data.logradouro || "").trim(),
    numero: (data.numero || "").trim(),
    bairro: (data.bairro || "").trim(),
    complemento: (data.complemento || "").trim(),
  };
}

export function formatCepDisplay(digits: string): string {
  const d = onlyDigits(digits).slice(0, 8);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}
