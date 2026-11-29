/**
 * Cartão de crédito no checkout do Asaas (migração da Stripe): bandeira, máscara do
 * número, verificação (Luhn), validade e código de segurança. Só formata e confere na
 * tela; quem aprova é o Asaas. Nada aqui guarda o cartão.
 */

export type Bandeira = "visa" | "mastercard" | "amex" | "elo" | "hipercard" | "diners" | "desconhecida";

export const NOME_DA_BANDEIRA: Record<Bandeira, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  elo: "Elo",
  hipercard: "Hipercard",
  diners: "Diners",
  desconhecida: "",
};

function digitos(v: string): string {
  return String(v ?? "").replace(/\D/g, "");
}

// Faixas da Elo (BIN) mais usadas; vêm antes de Visa e Master porque algumas começam com 4 ou 5.
const ELO = /^(401178|401179|431274|438935|451416|457393|457631|457632|504175|506(699|7[0-6]\d|77[0-8])|509\d{3}|627780|636297|636368|650(0[3-9]|[1-4]\d|5[0-1])|6504(0[5-9]|[1-3]\d)|6505(4[0-9]|5\d|[6-9]\d)|6507(0\d|1[0-8])|65072[0-7]|6509(0[1-9]|[1-6]\d|7[0-8])|6516(5[2-9]|[6-7]\d)|6550([0-1]\d|2[0-1])|6550(2[1-9]|[3-4]\d|5[0-8]))/;

export function bandeiraDoCartao(numero: string): Bandeira {
  const d = digitos(numero);
  if (!d) return "desconhecida";
  if (ELO.test(d)) return "elo";
  if (/^(606282|3841)/.test(d)) return "hipercard";
  if (/^3[47]/.test(d)) return "amex";
  if (/^3(0[0-5]|[68])/.test(d)) return "diners";
  if (/^4/.test(d)) return "visa";
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(d)) return "mastercard";
  return "desconhecida";
}

/** Quantidade de dígitos do número, pela bandeira. */
export function digitosDoNumero(bandeira: Bandeira): number {
  if (bandeira === "amex") return 15;
  if (bandeira === "diners") return 14;
  if (bandeira === "hipercard") return 19;
  return 16;
}

export function digitosDoCvv(bandeira: Bandeira): number {
  return bandeira === "amex" ? 4 : 3;
}

/** "4444444444444444" → "4444 4444 4444 4444"; Amex 4-6-5; Diners 4-6-4. */
export function formatarNumeroDoCartao(raw: string): string {
  const b = bandeiraDoCartao(raw);
  const d = digitos(raw).slice(0, digitosDoNumero(b));
  if (b === "amex" || b === "diners") {
    return [d.slice(0, 4), d.slice(4, 10), d.slice(10)].filter(Boolean).join(" ");
  }
  return d.replace(/(\d{4})(?=\d)/g, "$1 ");
}

/**
 * Cartão de teste documentado pelo sandbox do Asaas (docs.asaas.com, "Testando pagamento
 * com cartão de crédito"). Não passa no Luhn; em produção o próprio Asaas recusa.
 */
const CARTAO_DE_TESTE_DO_SANDBOX = "4444444444444444";

/** Algoritmo de Luhn: pega número digitado errado antes de ir ao Asaas. */
export function numeroDoCartaoValido(raw: string): boolean {
  const d = digitos(raw);
  if (d === CARTAO_DE_TESTE_DO_SANDBOX) return true;
  const b = bandeiraDoCartao(d);
  const esperado = digitosDoNumero(b);
  if (b === "hipercard" ? d.length < 13 || d.length > 19 : d.length !== esperado) return false;
  let soma = 0;
  for (let i = 0; i < d.length; i += 1) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    soma += n;
  }
  return soma % 10 === 0;
}

/** "0530" → "05/30"; "5" → "05" só quando já não cabe outro dígito no mês. */
export function formatarValidade(raw: string, anterior = ""): string {
  let d = digitos(raw).slice(0, 4);
  if (d.length === 1 && Number(d) > 1) d = `0${d}`;
  // Apagando a barra, apaga também o último dígito do mês.
  if (anterior.length === 3 && raw.length === 2 && anterior.endsWith("/")) return d.slice(0, 1);
  if (d.length >= 3) return `${d.slice(0, 2)}/${d.slice(2)}`;
  if (d.length === 2) return `${d}/`;
  return d;
}

/** Mês válido e cartão não vencido (vale até o último dia do mês). */
export function validadeValida(mmaa: string, agora: Date = new Date()): boolean {
  const d = digitos(mmaa);
  if (d.length !== 4) return false;
  const mes = Number(d.slice(0, 2));
  const ano = 2000 + Number(d.slice(2));
  if (mes < 1 || mes > 12) return false;
  const fimDoMes = new Date(ano, mes, 1);
  return fimDoMes.getTime() > agora.getTime() && ano <= agora.getFullYear() + 20;
}

export function partesDaValidade(mmaa: string): { mes: string; ano: string } {
  const d = digitos(mmaa);
  return { mes: d.slice(0, 2), ano: d.length === 4 ? `20${d.slice(2)}` : "" };
}

/** Nome impresso: só letras e espaços, em maiúsculas, como no cartão. */
export function formatarNomeNoCartao(raw: string): string {
  return String(raw ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z ]/g, "")
    .replace(/\s{2,}/g, " ")
    .toUpperCase()
    .slice(0, 50);
}
