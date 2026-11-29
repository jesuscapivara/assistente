/**
 * Marcas das bandeiras aceitas, como nos checkouts conhecidos (Stripe, Mercado Pago):
 * a fileira mostra o que é aceito e, com o número digitado, acende a bandeira dele.
 * Os desenhos ficam em `public/bandeiras/` porque usam as cores das próprias marcas,
 * que não seguem o tema do escritório.
 */
import type { Bandeira } from "@/lib/br/cartaoFormat";
import { cn } from "ui";

type Marca = Exclude<Bandeira, "desconhecida">;

const ACEITAS: Marca[] = ["visa", "mastercard", "elo", "amex", "hipercard"];

export function MarcaDaBandeira({ marca, className }: { marca: Marca; className?: string }) {
  return (
    <span className={cn("inline-block h-5 w-[30px] overflow-hidden rounded-[3px] border border-[var(--color-border)]", className)}>
      {/* SVG estático pequeno: não passa pelo otimizador de imagem do Next. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/bandeiras/${marca}.svg`} alt="" aria-hidden className="h-full w-full" />
    </span>
  );
}

/** Fileira das aceitas; com uma bandeira reconhecida, as outras ficam apagadas. */
export function BandeirasAceitas({ atual }: { atual: Bandeira }) {
  return (
    <span className="flex items-center gap-1" aria-label="Bandeiras aceitas: Visa, Mastercard, Elo, American Express e Hipercard">
      {ACEITAS.map((m) => (
        <MarcaDaBandeira key={m} marca={m} className={cn("transition-opacity", atual !== "desconhecida" && atual !== m && "opacity-30")} />
      ))}
    </span>
  );
}
