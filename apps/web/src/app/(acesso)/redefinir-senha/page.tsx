"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Button, PasswordInput, PasswordRequirements } from "ui";
import { Aviso, TelaDeAcesso } from "@/componentes/TelaDeAcesso";
import { authCliente, mensagemDeErro } from "@/lib/auth-cliente";

function Formulario() {
  const router = useRouter();
  const consulta = useSearchParams();
  const token = consulta.get("token") ?? "";
  const linkRuim = consulta.get("error") === "INVALID_TOKEN" || !token;
  const [senha, setSenha] = useState("");
  const [repetir, setRepetir] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (linkRuim) {
    return (
      <div className="flex flex-col gap-4">
        <Aviso tipo="erro">Esse link expirou ou já foi usado. Peça um novo.</Aviso>
        <Link href="/esqueci-senha" className="text-center text-sm font-semibold text-[var(--accent-text)] no-underline hover:underline">
          Pedir outro link
        </Link>
      </div>
    );
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (senha !== repetir) return setErro("As duas senhas não são iguais.");
    setErro("");
    setEnviando(true);
    const { error } = await authCliente.resetPassword({ newPassword: senha, token });
    setEnviando(false);
    if (error) return setErro(mensagemDeErro(error));
    router.replace("/entrar?redefinida=1");
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-2">
        <PasswordInput label="Senha nova" autoComplete="new-password" required value={senha} onChange={(e) => setSenha(e.target.value)} fullWidth />
        <PasswordRequirements password={senha} />
      </div>
      <PasswordInput label="Repita a senha" autoComplete="new-password" required value={repetir} onChange={(e) => setRepetir(e.target.value)} fullWidth />
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      <Button type="submit" variant="primary" className="w-full" loading={enviando} disabled={!senha || !repetir}>
        Salvar a senha nova
      </Button>
    </form>
  );
}

export default function RedefinirSenha() {
  return (
    <TelaDeAcesso titulo="Senha nova" subtitulo="Ao salvar, as outras sessões abertas saem.">
      <Suspense>
        <Formulario />
      </Suspense>
    </TelaDeAcesso>
  );
}
