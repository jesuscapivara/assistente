"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Checkbox, Input, PasswordInput, PasswordRequirements, passwordMeetsPolicy } from "ui";
import { Aviso, TelaDeAcesso } from "@/componentes/TelaDeAcesso";
import { authCliente, mensagemDeErro } from "@/lib/auth-cliente";
import { MARCA } from "@/lib/marca";
import { avisarLogin } from "@/lib/sinaisDoLogin";
import { cadastroExterno, medir } from "@/lib/medicao";
import { Medicao } from "@/componentes/site/Medicao";

export default function Cadastro() {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [aceite, setAceite] = useState(false);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function cadastrar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    // O botão fica sempre aceso (apagado parecia quebrado): a conferência é aqui.
    if (!nome.trim() || !email.trim() || !senha) return setErro("Preencha o nome, o e-mail e a senha.");
    if (!passwordMeetsPolicy(senha)) return setErro("A senha ainda não cumpre os requisitos abaixo dela.");
    if (!aceite) return setErro("Para criar a conta, aceite os termos e a política de privacidade.");
    setEnviando(true);
    const { error } = await authCliente.signUp.email({ name: nome.trim(), email: email.trim(), password: senha });
    setEnviando(false);
    // o Teo da entrada escuta: treme e sua no erro, é fatiado ao entrar
    if (error) {
      avisarLogin("erro");
      return setErro(mensagemDeErro(error));
    }
    // O funil do site (medicao.ts): a sessão acabou de nascer, então a API liga o cadastro à conta.
    medir("cadastro");
    cadastroExterno();
    avisarLogin("entrando");
    router.replace("/inicio");
    router.refresh();
  }

  return (
    <TelaDeAcesso titulo="Criar conta" subtitulo="Crie a conta e assine em seguida, por Pix, boleto ou cartão.">
      <Medicao />
      <form onSubmit={cadastrar} className="flex flex-col gap-4" noValidate>
        <Input label="Seu nome" autoComplete="name" required value={nome} onChange={(e) => setNome(e.target.value)} fullWidth />
        <Input label="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} fullWidth />
        <div className="flex flex-col gap-2">
          <PasswordInput label="Senha" autoComplete="new-password" required value={senha} onChange={(e) => setSenha(e.target.value)} fullWidth />
          <PasswordRequirements password={senha} />
        </div>
        <label className="flex items-start gap-2 text-sm text-[var(--color-text-secondary)]">
          <Checkbox checked={aceite} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAceite(e.target.checked)} />
          {/* Sem site (MARCA_SITE=0), não há páginas de termos: fica só o aviso do risco do WhatsApp. */}
          {MARCA.site ? (
            <span>
              Li e aceito os{" "}
              <Link href="/termos" target="_blank" className="underline">
                termos
              </Link>{" "}
              e a{" "}
              <Link href="/privacidade" target="_blank" className="underline">
                política de privacidade
              </Link>
              , e entendo que a conexão com o WhatsApp não é oficial e o número pode ser bloqueado.
            </span>
          ) : (
            <span>Entendo que a conexão com o WhatsApp não é oficial e o número pode ser bloqueado.</span>
          )}
        </label>
        {erro ? (
          <Aviso tipo="erro">
            {erro}
            {/beta fechado|convite/i.test(erro) && MARCA.koreos ? (
              <>
                {" "}
                <a className="font-medium underline" href={`mailto:teo@mail.koreos.pro?subject=Convite%20para%20o%20Teo&body=${encodeURIComponent(`Quero testar o Teo. Meu e-mail: ${email}`)}`}>
                  Pedir convite por e-mail
                </a>
              </>
            ) : null}
          </Aviso>
        ) : null}
        <Button type="submit" variant="primary" className="w-full" loading={enviando}>
          Criar conta
        </Button>
        <p className="m-0 text-center text-sm text-[var(--text-muted)]">
          Já tem conta?{" "}
          <Link href="/entrar" className="font-semibold text-[var(--accent-text)] no-underline hover:underline">
            Entrar
          </Link>
        </p>
      </form>
    </TelaDeAcesso>
  );
}
