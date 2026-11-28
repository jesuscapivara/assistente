"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Input } from "ui";
import { Aviso, TelaDeAcesso } from "@/componentes/TelaDeAcesso";
import { authCliente, mensagemDeErro } from "@/lib/auth-cliente";

export default function Cadastro() {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function cadastrar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    const { error } = await authCliente.signUp.email({ name: nome.trim(), email: email.trim(), password: senha });
    setEnviando(false);
    if (error) return setErro(mensagemDeErro(error));
    router.replace("/inicio");
    router.refresh();
  }

  return (
    <TelaDeAcesso titulo="Criar conta" subtitulo="O Teo está em beta fechado: use o e-mail do seu convite.">
      <form onSubmit={cadastrar} className="flex flex-col gap-4" noValidate>
        <Input label="Seu nome" autoComplete="name" required value={nome} onChange={(e) => setNome(e.target.value)} fullWidth />
        <Input label="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} fullWidth />
        <Input
          label="Senha"
          type="password"
          autoComplete="new-password"
          required
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          helperText="8 ou mais caracteres, com maiúscula, minúscula, número e símbolo."
          fullWidth
        />
        {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
        <Button type="submit" loading={enviando} disabled={!nome || !email || !senha}>
          Criar conta
        </Button>
        <p className="text-center text-sm text-[var(--color-text-secondary)]">
          Já tem conta?{" "}
          <Link href="/entrar" className="font-medium text-[var(--color-text-primary)] hover:underline">
            Entrar
          </Link>
        </p>
      </form>
    </TelaDeAcesso>
  );
}
