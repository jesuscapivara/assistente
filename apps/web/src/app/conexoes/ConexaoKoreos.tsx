"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, CardSubtitle, CardTitle, Input } from "ui";
import { Aviso } from "@/componentes/TelaDeAcesso";
import { MARCA } from "@/lib/marca";

/** KoreOS: o token MCP (kore_mcp_…) para o Teo consultar projetos, tarefas e contas. */
export function ConexaoKoreos({ ligado, habilitado }: { ligado: boolean; habilitado: boolean }) {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function salvar(valor: string) {
    setErro("");
    setEnviando(true);
    const r = await fetch("/api/teo/conexoes/koreos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: valor }),
    }).catch(() => null);
    setEnviando(false);
    const j = (await r?.json().catch(() => null)) as { erro?: string } | null;
    if (!r?.ok) return setErro(j?.erro ?? "Não deu certo agora.");
    setToken("");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>KoreOS</CardTitle>
          <CardSubtitle>Projetos, tarefas, clientes e as contas do dia no resumo e nas perguntas ao {MARCA.nome}.</CardSubtitle>
        </div>
        {ligado ? <Badge>Ligado</Badge> : null}
      </CardHeader>
      <CardBody>
        {!habilitado ? (
          <p className="text-sm text-[var(--color-text-secondary)]">Conecte o WhatsApp primeiro.</p>
        ) : ligado ? (
          <Button variant="ghost" size="sm" loading={enviando} onClick={() => salvar("")}>
            Desligar o KoreOS
          </Button>
        ) : (
          <form
            className="flex flex-col gap-2"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void salvar(token.trim());
            }}
          >
            <Input
              label="Token MCP do KoreOS"
              placeholder="kore_mcp_…"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              helperText="Gere no KoreOS, na integração MCP (o token começa com kore_mcp_)."
              fullWidth
            />
            {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
            <Button type="submit" variant="secondary" size="sm" loading={enviando} disabled={!token.trim()}>
              Ligar o KoreOS
            </Button>
          </form>
        )}
      </CardBody>
    </Card>
  );
}
