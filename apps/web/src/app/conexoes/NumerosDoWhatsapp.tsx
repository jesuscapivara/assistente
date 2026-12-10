"use client";

/**
 * Os WhatsApps da conta na tela Conectar (Multi WhatsApp F8): um cartão por número, cada um com a
 * cor e a letra dele, e o "Adicionar outro WhatsApp" quando o principal já está ligado. Sem espaço no
 * plano, o mesmo lugar mostra a oferta do número extra. Com um número só, fica como sempre foi.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Building2, Plus, Trash2 } from "lucide-react";
import { Button, Input } from "ui";
import { buttonVariants } from "ui/lib/button-variants";
import { LadrilhoIcone } from "@/componentes/marca/Logos";
import { Aviso } from "@/componentes/TelaDeAcesso";
import type { Perfil, SituacaoWhatsApp } from "@/lib/tipos";
import { ConexaoWhatsApp } from "./ConexaoWhatsApp";

export function NumerosDoWhatsapp({ inicial, assistente }: { inicial: SituacaoWhatsApp; assistente: SituacaoWhatsApp | null }) {
  const perfis = assistente?.perfis ?? [];
  const pronto = inicial.whatsappPronto;
  if (perfis.length <= 1) {
    const principal = perfis[0];
    return (
      <>
        <ConexaoWhatsApp inicial={inicial} />
        {principal?.estado === "conectado" ? <AdicionarNumero pode={Boolean(assistente?.podeAdicionar)} limite={assistente?.limite ?? 1} /> : null}
      </>
    );
  }
  return (
    <>
      {perfis.map((p) => (
        <div key={p.id} className="flex flex-col gap-1.5">
          <ConexaoWhatsApp inicial={{ estado: p.estado, numero: p.numero, whatsappPronto: pronto }} perfil={p} multi />
          {!p.principal ? <RemoverNumero perfil={p} /> : null}
        </div>
      ))}
      <AdicionarNumero pode={Boolean(assistente?.podeAdicionar)} limite={assistente?.limite ?? perfis.length} />
    </>
  );
}

function AdicionarNumero({ pode, limite }: { pode: boolean; limite: number }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("Empresa");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  // A oferta segue o limite que a página traz a cada atualização (o useState com `!pode` ficava com o
  // valor de quando o cartão montou: com o segundo número já ligado, o botão continuava aparecendo).
  const [recusou, setOferta] = useState(false);
  const oferta = !pode || recusou;

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    const r = await fetch("/api/teo/perfis", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome }) }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { erro?: string } | null;
    setEnviando(false);
    if (r?.status === 402) return setOferta(true);
    if (!r?.ok) return setErro(j?.erro ?? "Não deu certo agora. Tente de novo em instantes.");
    setAberto(false);
    // O cartão do número novo aparece com o pareamento (código ou QR), como o primeiro.
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="flex items-start gap-3">
        <LadrilhoIcone icone={Building2} tom="info" />
        <div className="min-w-0 flex-1">
          <p className="m-0 text-sm font-semibold text-[var(--color-text-primary)]">Tem outro WhatsApp? O da empresa, por exemplo.</p>
          <p className="m-0 text-caption text-[var(--color-text-secondary)]">
            O Teo cuida dos dois, cada um com a sua cor e a sua memória. Os avisos e o grupo 🤖 Teo continuam num lugar só.
          </p>
        </div>
      </div>
      {oferta ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--state-info-soft)] px-3 py-2.5">
          <span className="text-sm text-[var(--state-info-text)]">
            O seu plano tem {limite} {limite === 1 ? "WhatsApp" : "WhatsApps"}. Para mais um, adicione um número extra na assinatura.
          </span>
          <Link href="/ajustes#assinatura" className={buttonVariants({ variant: "primary", size: "sm" })}>
            Adicionar número
          </Link>
        </div>
      ) : aberto ? (
        <form onSubmit={criar} className="flex flex-col gap-3 sm:flex-row sm:items-end" noValidate>
          <div className="flex-1">
            <Input label="Como chamar este número" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={30} helperText="Aparece nos avisos, como [Empresa]." fullWidth />
          </div>
          <div className="flex gap-2">
            <Button type="submit" loading={enviando} disabled={!nome.trim()}>
              Continuar
            </Button>
            <Button type="button" variant="ghost" onClick={() => setAberto(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      ) : (
        <div>
          <Button variant="secondary" size="sm" onClick={() => setAberto(true)}>
            <Plus size={15} aria-hidden /> Adicionar outro WhatsApp
          </Button>
        </div>
      )}
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
    </div>
  );
}

function RemoverNumero({ perfil }: { perfil: Perfil }) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  async function remover() {
    setEnviando(true);
    setErro("");
    const r = await fetch(`/api/teo/perfis/${perfil.id}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmacao: texto.trim() }) }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { message?: string } | null;
    setEnviando(false);
    if (!r?.ok) return setErro(j?.message ?? "Não deu certo agora. Tente de novo em instantes.");
    router.refresh();
  }

  if (!confirmando)
    return (
      <button type="button" onClick={() => setConfirmando(true)} className="inline-flex items-center gap-1.5 self-end px-1 text-caption text-[var(--color-text-tertiary)] hover:text-[var(--state-bad-text)]">
        <Trash2 size={13} aria-hidden /> Apagar o WhatsApp {perfil.nome}
      </button>
    );
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-[var(--state-bad-soft)] p-3">
      <p className="m-0 text-sm text-[var(--color-text-primary)]">
        Apaga o número {perfil.nome} do Teo e tudo que ele guarda: conversas, fichas e memória. Não dá para desfazer. Digite <strong>EXCLUIR</strong> para confirmar.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <Input label="Confirmação" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <Button variant="danger" size="sm" loading={enviando} disabled={texto.trim() !== "EXCLUIR"} onClick={() => void remover()}>
          Apagar
        </Button>
        <Button variant="ghost" size="sm" onClick={() => (setConfirmando(false), setTexto(""))}>
          Cancelar
        </Button>
      </div>
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
    </div>
  );
}
