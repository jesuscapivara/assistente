"use client";

import { createAuthClient } from "better-auth/react";

/** Cliente do login no navegador: chama /api/auth no mesmo endereço do app. */
export const authCliente = createAuthClient();

/** Erros do Better Auth em português, sem dizer mais do que o necessário. */
export function mensagemDeErro(erro: { code?: string; status?: number; message?: string } | null | undefined): string {
  if (!erro) return "";
  if (erro.status === 429) return "Muitas tentativas seguidas. Espere um minuto e tente de novo.";
  switch (erro.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "E-mail ou senha não conferem.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "Já existe uma conta com esse e-mail. Tente entrar ou recuperar a senha.";
    case "INVALID_TOKEN":
      return "Esse link expirou ou já foi usado. Peça um novo.";
    case "INVALID_EMAIL":
      return "Esse e-mail não parece válido.";
  }
  // As mensagens da API do Teo (senha fraca, beta fechado) já vêm em português.
  if (erro.status === 400 || erro.status === 403) return erro.message ?? "Não deu certo.";
  return "Não deu certo agora. Tente de novo em instantes.";
}
