import Link from "next/link";
import { CreditCard, ShieldCheck } from "lucide-react";
import { buttonVariants } from "ui/lib/button-variants";
import { Panel, PanelBody } from "@/componentes/casca";
import { LadrilhoIcone } from "@/componentes/marca/Logos";

/**
 * Card de quem ainda não tem acesso (não pagou, ou a assinatura acabou): diz o que falta e leva
 * direto à assinatura, em vez do "o assistente não respondeu" que não explicava nada.
 */
export function AssineParaLigar({ compacto = false }: { compacto?: boolean }) {
  return (
    <Panel className="border-[var(--state-warn-text)]/30">
      <PanelBody>
        <div className="flex items-start gap-3">
          <LadrilhoIcone icone={CreditCard} tom="alerta" tamanho={compacto ? "sm" : "lg"} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[var(--color-text-primary)]">Assine para o Teo ligar</p>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
              Sem a assinatura ativa, o Teo fica parado: não lê as conversas nem avisa você. A sua memória fica guardada e volta assim que o pagamento
              for confirmado.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Link href="/ajustes#assinatura" className={buttonVariants({ variant: "primary", size: "sm" })}>
                <CreditCard size={15} aria-hidden /> Assinar agora
              </Link>
              <span className="inline-flex items-center gap-1 text-caption text-[var(--color-text-tertiary)]">
                <ShieldCheck size={14} aria-hidden /> Pix, boleto ou cartão, com garantia
              </span>
            </div>
          </div>
        </div>
      </PanelBody>
    </Panel>
  );
}

/** O aviso de sempre quando o assistente não respondeu, com um jeito de tentar de novo. */
export function SemResposta() {
  return (
    <p className="text-sm text-[var(--color-text-secondary)]">
      O seu assistente não respondeu agora.{" "}
      <a href="" className="underline">
        Tentar de novo
      </a>
    </p>
  );
}
