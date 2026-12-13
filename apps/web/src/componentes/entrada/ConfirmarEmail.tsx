"use client";

import { useState } from "react";
import { authCliente } from "@/lib/auth-cliente";

/**
 * Convidado do beta só fica isento depois de confirmar o e-mail (senão qualquer um se cadastraria
 * com o endereço dele). Sem este aviso, ele caía em "Assinar o Teo" sem saber por quê: 9 de 10
 * cadastros nunca confirmaram (13/12/2026).
 */
export function ConfirmarEmail({ email }: { email: string }) {
  const [estado, setEstado] = useState<"" | "enviando" | "enviado" | "erro">("");
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-hover)] p-3 text-sm">
      <p className="m-0">
        📧 <strong>Recebeu convite para o beta?</strong> Confirme o seu e-mail ({email}) pelo link que mandamos: o acesso libera na hora,
        sem pagar.
      </p>
      <button
        type="button"
        disabled={estado === "enviando" || estado === "enviado"}
        className="self-start text-sm font-medium text-[var(--color-primary)] underline disabled:no-underline disabled:opacity-60"
        onClick={() => {
          setEstado("enviando");
          void authCliente
            .sendVerificationEmail({ email, callbackURL: "/comecar" })
            .then((r) => setEstado(r.error ? "erro" : "enviado"))
            .catch(() => setEstado("erro"));
        }}
      >
        {estado === "enviado" ? "Mandamos de novo. Veja também o spam." : estado === "erro" ? "Não deu agora. Tente em instantes." : "Reenviar o link de confirmação"}
      </button>
    </div>
  );
}
