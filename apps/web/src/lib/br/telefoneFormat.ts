/**
 * Máscara progressiva de telefone brasileiro enquanto a pessoa digita.
 *
 * Mesma convenção de `cpfCnpjFormat`: só dígitos entram, a pontuação é
 * reaplicada a cada tecla, e o campo trava no comprimento máximo.
 *
 * ─── Fixo e celular no mesmo campo ───────────────────────────────────────────
 *
 * O 11º dígito é o que decide: até 10 é fixo `(19) 3232-1010`, no 11º vira
 * celular `(19) 99888-7766`. Nunca o contrário — um fixo completo não vira
 * celular porque alguém colou um espaço a mais.
 *
 * Fazer dois campos separados seria pedir a quem anota um telefone no meio de
 * uma ligação que classifique a linha antes de escrever. Ninguém sabe de
 * antemão se o cliente vai passar o fixo do escritório ou o WhatsApp.
 *
 * ─── O que **não** faz ───────────────────────────────────────────────────────
 *
 * Não valida DDD, não adivinha o 9 que falta e não recusa número incompleto.
 * Um contato pode entrar com o telefone pela metade — a alternativa é o lead
 * continuar no papel, que é o problema que o módulo comercial existe para
 * resolver. Validação de verdade pertence a quem vai discar, não a quem anota.
 *
 * ─── O país ──────────────────────────────────────────────────────────────────
 *
 * Número colado com `+55` chega com 12 ou 13 dígitos, e o país sai antes da
 * máscara (`digitosNacionais`, a regra do servidor). Sem isso o 55 virava DDD e
 * os 2 últimos dígitos caíam (U-809).
 */

import { onlyDigits } from "@/lib/br/cpfCnpjFormat";
import { digitosNacionais } from "@/lib/br/telefoneBr";

/** 11 dígitos: DDD + 9 do celular. Fixo cabe nos mesmos 10. */
const MAX_DIGITOS = 11;

/**
 * Celular de DDD 55 já mascarado: o campo cheio, mais uma tecla, chega aqui com
 * 12 dígitos começando em 55, igual a um fixo colado com o país. O 9 depois do
 * parêntese desempata: é a tecla a mais de quem digita, e o campo só trava.
 */
const CELULAR_DDD_55_MASCARADO = /^\(55\)\s*9/;

/** Os dígitos do número, sem o país e sem passar do que o campo comporta. */
function digitosDoNumero(valor: string): string {
  const todos = onlyDigits(valor);
  const teclaAMais = todos.length === MAX_DIGITOS + 1 && CELULAR_DDD_55_MASCARADO.test(valor);
  return (teclaAMais ? todos : digitosNacionais(valor)).slice(0, MAX_DIGITOS);
}

/**
 * `(19) 99888-7766` a partir dos dígitos, aplicando parênteses e hífen só
 * quando já há dígito suficiente para eles fazerem sentido.
 */
export function formatTelefoneDisplay(valor: string): string {
  const d = digitosDoNumero(valor);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  // Fixo: 4 dígitos antes do hífen. Celular (11): 5.
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Para o `onChange` do input: o que a pessoa digitou, já mascarado. */
export function formatTelefoneInput(raw: string): string {
  return formatTelefoneDisplay(raw);
}

/**
 * Só os dígitos — para comparar, buscar ou discar.
 *
 * **Não use para gravar.** O `Client.celular` já existe na base com a
 * pontuação (`"(19) 99888-7766"`), e passar a gravar dígitos crus deixaria dois
 * formatos para o mesmo campo, conforme a tela por onde o contato entrou. A
 * limpeza de formato é uma migração, não um efeito colateral de um input novo.
 */
export function telefoneDigitos(valor: string): string {
  return digitosDoNumero(valor);
}
