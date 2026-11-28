"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Input } from "ui";
import { Aviso, TelaDeAcesso } from "@/componentes/TelaDeAcesso";
import { authCliente, mensagemDeErro } from "@/lib/auth-cliente";

export default function EsqueciSenha() {
  const [email, setEmail] = useState("");
  const [erro, setErro] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function pedir(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    const { error } = await authCliente.requestPasswordReset({
      email: email.trim(),
      redirectTo: `${window.location.origin}/redefinir-senha`,
    });
    setEnviando(false);
    if (error) return setErro(mensagemDeErro(error));
    setEnviado(true);
  }

  // Depois de pedir, a mesma resposta exista ou não a conta: a tela não confirma quem tem cadastro.
  return (
    <TelaDeAcesso titulo="Recuperar a senha" subtitulo="Mandamos um link para criar uma senha nova.">
      {enviado ? (
        <div className="flex flex-col gap-4">
          <Aviso tipo="ok">Se houver uma conta com esse e-mail, o link chega em instantes. Ele vale por 1 hora.</Aviso>
          <Link href="/entrar" className="text-center text-sm font-semibold text-[var(--accent-text)] no-underline hover:underline">
            Voltar para entrar
          </Link>
        </div>
      ) : (
        <form onSubmit={pedir} className="flex flex-col gap-4" noValidate>
          <Input label="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} fullWidth />
          {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
          <Button type="submit" variant="primary" className="w-full" loading={enviando} disabled={!email}>
            Mandar o link
          </Button>
          <Link href="/entrar" className="text-center text-sm text-[var(--text-muted)] hover:underline">
            Voltar
          </Link>
        </form>
      )}
    </TelaDeAcesso>
  );
}
