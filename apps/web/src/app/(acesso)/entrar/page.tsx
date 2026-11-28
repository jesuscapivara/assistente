"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Button, Input } from "ui";
import { Aviso, TelaDeAcesso } from "@/componentes/TelaDeAcesso";
import { authCliente, mensagemDeErro } from "@/lib/auth-cliente";

function Formulario() {
  const router = useRouter();
  const consulta = useSearchParams();
  const redefinida = consulta.get("redefinida") === "1";
  // Volta para onde a pessoa estava (a tela de autorizar um agente, por exemplo). Só
  // caminho deste site: "//outro.com" ou "https://..." viraria redirecionamento aberto.
  const volta = consulta.get("volta") ?? "";
  // "/\outro.com" também vale como "//outro.com" no navegador.
  const destino = /^\/(?![/\\])/.test(volta) ? volta : "/inicio";
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    const { error } = await authCliente.signIn.email({ email: email.trim(), password: senha });
    setEnviando(false);
    if (error) return setErro(mensagemDeErro(error));
    router.replace(destino);
    router.refresh();
  }

  return (
    <form onSubmit={entrar} className="flex flex-col gap-4" noValidate>
      {redefinida ? <Aviso tipo="ok">Senha nova salva. Entre com ela.</Aviso> : null}
      <Input label="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} fullWidth />
      <Input label="Senha" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} fullWidth />
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      <Button type="submit" loading={enviando} disabled={!email || !senha}>
        Entrar
      </Button>
      <div className="flex justify-between text-sm">
        <Link href="/esqueci-senha" className="text-[var(--color-text-secondary)] hover:underline">
          Esqueci a senha
        </Link>
        <Link href="/cadastro" className="font-medium text-[var(--color-text-primary)] hover:underline">
          Criar conta
        </Link>
      </div>
    </form>
  );
}

export default function Entrar() {
  return (
    <TelaDeAcesso titulo="Entrar" subtitulo="Seu assistente no WhatsApp.">
      <Suspense>
        <Formulario />
      </Suspense>
    </TelaDeAcesso>
  );
}
