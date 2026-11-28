"use client";
import { useRef } from "react";
import { cn } from "./lib/utils";
import { buttonVariants } from "./lib/button-variants";
import { Loader2 } from "lucide-react";

export { buttonVariants } from "./lib/button-variants";

export function Button({
  variant,
  size,
  loading = false,
  className,
  children,
  disabled,
  onClick,
  title,
  ...props
}) {
  /*
    F-vendas-24: `disabled={loading}` só vale depois do novo render. O segundo clique
    de um duplo clique chega antes dele e roda o handler de novo (dois negócios, dois
    e-mails, um 409 mostrado como erro). A trava aqui é síncrona e dura enquanto a
    promessa do onClick corre: handler que devolve promessa não roda em paralelo
    consigo mesmo; handler síncrono (stepper, abrir menu) nunca trava. Quem dispara
    gravação no onClick precisa devolver a promessa.
  */
  const emAndamento = useRef(false);
  function aoClicar(e) {
    if (!onClick) return;
    if (emAndamento.current) {
      e?.preventDefault?.();
      return;
    }
    const retorno = onClick(e);
    if (retorno && typeof retorno.then === "function") {
      emAndamento.current = true;
      const liberar = () => {
        emAndamento.current = false;
      };
      retorno.then(liberar, (erro) => {
        liberar();
        // Não engole a falha: o handler já foi chamado e quem o escreveu a trata ou ela aparece no console.
        console.error(erro);
      });
    }
  }

  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={loading || disabled}
      // Carregando não é desabilitado: no Kore mantém o desenho da variante
      data-carregando={loading ? "" : undefined}
      aria-busy={loading || undefined}
      onClick={aoClicar}
      title={title}
      {...props}
    >
      {loading && <Loader2 size={14} className="animate-spin" />}
      {children}
    </button>
  );
}

// Named export alias para compatibilidade
export default Button;

