"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card, CardBody, Input } from "ui";
import { Aviso } from "@/componentes/TelaDeAcesso";
import { MARCA } from "@/lib/marca";

/** Excluir a conta: some tudo (conversas, fichas, conexões). Pede a palavra EXCLUIR. */
export function ExcluirConta() {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function excluir() {
    setErro("");
    setEnviando(true);
    const r = await fetch("/api/teo/conta/excluir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmacao }),
    }).catch(() => null);
    setEnviando(false);
    if (!r?.ok) return setErro(((await r?.json().catch(() => null)) as { erro?: string } | null)?.erro ?? "Não deu certo agora.");
    router.replace("/entrar");
    router.refresh();
  }

  return (
    <Card>
      <CardBody>
        {aberto ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-[var(--color-text-primary)]">
              Isso desconecta o seu WhatsApp do {MARCA.nome} e apaga para sempre as conversas, as fichas das pessoas, o que ele aprendeu
              sobre você e as conexões com agentes. Não dá para desfazer.
            </p>
            <Input label="Digite EXCLUIR para confirmar" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} fullWidth />
            {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
            <div className="flex gap-2">
              <Button variant="danger" loading={enviando} disabled={confirmacao !== "EXCLUIR"} onClick={excluir}>
                Excluir tudo
              </Button>
              <Button variant="ghost" onClick={() => setAberto(false)}>
                Cancelar
              </Button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setAberto(true)} className="text-sm text-[var(--color-text-secondary)] hover:underline">
            Excluir minha conta e os meus dados
          </button>
        )}
      </CardBody>
    </Card>
  );
}
