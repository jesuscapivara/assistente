"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Button, Input, PasswordInput } from "ui";
import { Aviso, TelaDeAcesso } from "@/componentes/TelaDeAcesso";
import { authCliente, mensagemDeErro } from "@/lib/auth-cliente";
import { MARCA } from "@/lib/marca";
import { avisarLogin } from "@/lib/sinaisDoLogin";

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
    // O botão fica sempre aceso (apagado parecia quebrado): a conferência é aqui.
    if (!email.trim() || !senha) return setErro("Preencha o e-mail e a senha.");
    setEnviando(true);
    const { error } = await authCliente.signIn.email({ email: email.trim(), password: senha });
    setEnviando(false);
    // o Teo da entrada escuta: treme e sua no erro, é fatiado ao entrar
    if (error) {
      avisarLogin("erro");
      return setErro(mensagemDeErro(error));
    }
    avisarLogin("entrando");
    router.replace(destino);
    router.refresh();
  }

  return (
    <form onSubmit={entrar} className="flex flex-col gap-4" noValidate>
      {redefinida ? <Aviso tipo="ok">Senha nova salva. Entre com ela.</Aviso> : null}
      <Input label="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} fullWidth />
      <PasswordInput label="Senha" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} fullWidth />
      <div className="-mt-1 flex justify-end">
        <Link href="/esqueci-senha" className="text-xs font-medium text-[var(--accent-text)] no-underline hover:underline">
          Esqueci minha senha
        </Link>
      </div>
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      <Button type="submit" variant="primary" className="w-full" loading={enviando}>
        Entrar
      </Button>
      <p className="m-0 text-center text-sm text-[var(--text-muted)]">
        Não tem conta?{" "}
        <Link href="/cadastro" className="font-semibold text-[var(--accent-text)] no-underline hover:underline">
          Criar conta
        </Link>
      </p>
    </form>
  );
}

export default function Entrar() {
  return (
    <TelaDeAcesso titulo={`Entre no seu ${MARCA.nome}`} subtitulo="Seu assistente no WhatsApp.">
      <Suspense>
        <Formulario />
      </Suspense>
    </TelaDeAcesso>
  );
}
