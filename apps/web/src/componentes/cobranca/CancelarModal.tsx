"use client";

/**
 * Cancelar a assinatura do Teo. Quem cancela usa até o fim do período pago e nada mais é cobrado.
 * Nos primeiros dias (a garantia), a pessoa escolhe (Lucas, 29/11/2026): só cancelar e seguir usando
 * até o fim do período, ou parar na hora e receber o dinheiro de volta.
 */
import { useState, type FormEvent } from "react";
import { AlertTriangle, CalendarCheck, Undo2 } from "lucide-react";
import { Alert, Button, Modal, ModalBody, ModalFooter, ModalHeader } from "ui";
import { MARCA } from "@/lib/marca";

type Props = {
  open: boolean;
  onClose: () => void;
  naGarantia: boolean;
  garantiaDias: number;
  /** Fim do período pago, já formatado. */
  pagoAte: string | null;
  onCancelado: (r: { garantia: boolean; manual: unknown[] }) => void;
};

export function CancelarModal({ open, onClose, naGarantia, garantiaDias, pagoAte, onCancelado }: Props) {
  const [motivo, setMotivo] = useState("");
  const [reembolso, setReembolso] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const devolve = naGarantia && reembolso;
  const ate = pagoAte ? `até ${pagoAte}` : "até o fim do período já pago";

  const confirmar = async (e: FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      const r = await fetch("/api/teo/assinatura/cancelar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motivo: motivo.trim().slice(0, 500), reembolso: devolve }),
      });
      const j = (await r.json().catch(() => null)) as { garantia?: boolean; manual?: unknown[]; erro?: string } | null;
      if (!r.ok) throw new Error(j?.erro || "Não foi possível cancelar agora.");
      onCancelado({ garantia: Boolean(j?.garantia), manual: j?.manual ?? [] });
      onClose();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível cancelar agora.");
    } finally {
      setEnviando(false);
    }
  };

  const opcao = (ativo: boolean, Icone: typeof CalendarCheck, titulo: string, texto: string, escolher: () => void) => (
    <button
      type="button"
      role="radio"
      aria-checked={ativo}
      onClick={escolher}
      className={`flex w-full gap-3 rounded-xl border-2 p-3 text-left transition-colors ${
        ativo ? "border-[var(--color-primary)] bg-[var(--color-surface-hover)]" : "border-[var(--color-border)] hover:border-[var(--color-border-strong)]"
      }`}
    >
      <Icone size={20} className="mt-0.5 shrink-0 text-[var(--color-text-secondary)]" aria-hidden />
      <span>
        <strong className="block text-sm text-[var(--color-text-primary)]">{titulo}</strong>
        <span className="text-[13px] text-[var(--color-text-secondary)]">{texto}</span>
      </span>
    </button>
  );

  return (
    <Modal open={open} onClose={onClose} size="md" closeOnOverlayClick={!enviando}>
      <ModalHeader onClose={onClose} descricao={`O motivo é opcional, mas ajuda a melhorar o ${MARCA.nome}.`}>
        Cancelar assinatura
      </ModalHeader>
      <form onSubmit={confirmar}>
        <ModalBody className="space-y-4">
          {naGarantia ? (
            <div role="radiogroup" aria-label="Como cancelar" className="space-y-2">
              <p className="m-0 text-sm text-[var(--color-text-secondary)]">
                Você está nos {garantiaDias} primeiros dias da assinatura. Escolha como prefere:
              </p>
              {opcao(!reembolso, CalendarCheck, "📅 Cancelar e usar até o fim", `O ${MARCA.nome} segue ${ate}. Depois disso, nada mais é cobrado.`, () => setReembolso(false))}
              {opcao(
                reembolso,
                Undo2,
                "↩️ Parar agora e receber o dinheiro de volta",
                `O ${MARCA.nome} para na hora e o valor volta inteiro. A sua memória fica guardada se você voltar.`,
                () => setReembolso(true),
              )}
            </div>
          ) : null}
          <div className="flex gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-hover)] p-4 text-sm text-[var(--color-text-secondary)]">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[var(--kore-warning)]" />
            <div className="space-y-2">
              <div>
                <strong className="block text-[var(--color-text-primary)]">Acesso</strong>
                <span>{devolve ? `O ${MARCA.nome} para de ler e avisar na hora.` : `Você mantém o ${MARCA.nome} ${ate}. Não haverá novas cobranças.`}</span>
              </div>
              <div>
                <strong className="block text-[var(--color-text-primary)]">Reembolso</strong>
                <span>
                  {devolve
                    ? "O valor volta inteiro: no cartão e no Pix, o estorno é automático pelo Asaas; no boleto, a equipe pede a sua chave Pix por e-mail e devolve em até 5 dias úteis."
                    : "Sem reembolso do período já pago, que você continua usando."}
                </span>
              </div>
            </div>
          </div>
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium text-[var(--color-text-primary)]">Motivo do cancelamento (opcional)</span>
            <textarea
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              rows={3}
              maxLength={500}
              className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-primary)]"
              placeholder="O que faltou ou não funcionou?"
            />
          </label>
          {erro ? <Alert variant="error">{erro}</Alert> : null}
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={enviando}>
            Voltar
          </Button>
          <Button type="submit" variant="danger" size="sm" loading={enviando} disabled={enviando}>
            {devolve ? "Cancelar e pedir o reembolso" : "Confirmar cancelamento"}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
